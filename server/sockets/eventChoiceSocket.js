import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  DEFAULT_EVENT_TEMPLATES,
  EVENT_CHOICE_EVENTS,
  EVENT_CHOICE_LIMITS,
  getChoiceSkillMeta,
  resolveOutcomeTier,
  sanitizeEventTemplateInput,
} from '../../shared/eventChoices.js';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { resolveRollOption } from '../../shared/statTheme.js';
import { getSceneSocketRoom } from '../../shared/mapPresets.js';
import { parseDialogueScript } from '../../shared/tokenForge.js';
import { getCharacterBlueprint } from '../../shared/characters/index.js';
import { computeCharacterStats } from '../../shared/skillsAndStats.js';
import { EventTemplate } from '../models/EventTemplate.js';
import { CharacterState } from '../models/CharacterState.js';
import { CombatSession } from '../models/CombatSession.js';
import { rollFormula } from '../engines/diceEngine.js';

// เก็บอีเวนต์ตัวเลือกที่กำลังเปิดใช้งานในแต่ละห้อง (in-memory)
const activeEventChoices = new Map();

function normalizeCode(roomCode, socket) {
  return String(roomCode || socket?.data?.roomCode || '').trim().toUpperCase();
}

async function computeCharStatsMap(characterIds = []) {
  const uniqueIds = [...new Set(characterIds.filter(Boolean))];
  const map = new Map();
  if (uniqueIds.length === 0) return map;

  const docs = await CharacterState.find({ characterId: { $in: uniqueIds } }).lean();
  const docById = new Map(docs.map((d) => [d.characterId, d]));

  for (const cid of uniqueIds) {
    const bp = getCharacterBlueprint(cid);
    if (!bp) continue;
    const doc = docById.get(cid);
    const computed = computeCharacterStats(
      bp,
      doc?.baseStats || bp.defaultStats,
      doc?.chosenSkills || []
    );
    map.set(cid, { bp, computed });
  }
  return map;
}

function getModFromComputed(computed, skillId) {
  if (!computed) return 0;
  const meta = getChoiceSkillMeta(skillId);
  if (meta.kind === 'stat') {
    return Number(computed.modifiers?.[meta.stat] ?? 0);
  }
  return Number(
    computed.skillBonuses?.[meta.id]?.mod ?? computed.modifiers?.[meta.stat] ?? 0
  );
}

async function findActiveSceneForRoom(code) {
  const RoomModel = mongoose.models.Room;
  const MapSceneModel = mongoose.models.MapScene;
  if (!MapSceneModel) return null;

  if (RoomModel) {
    const roomDoc = await RoomModel.findOne({ code }).lean();
    if (roomDoc?.activeSceneId) {
      const byActiveId = await MapSceneModel.findOne({
        roomCode: code,
        sceneId: roomDoc.activeSceneId,
      }).lean();
      if (byActiveId) return byActiveId;
    }
  }

  const byFlag = await MapSceneModel.findOne({ roomCode: code, isActive: true }).lean();
  if (byFlag) return byFlag;

  return MapSceneModel.findOne({ roomCode: code }).sort({ updatedAt: -1 }).lean();
}

function serializeSessionForSocket(session, socket, charStatsMap = new Map()) {
  if (!session) return null;
  const isGM = Boolean(socket?.data?.isGM);

  if (session.type === 'action_choice') {
    return {
      id: session.id,
      templateId: session.templateId,
      type: 'action_choice',
      title: isGM ? session.title : '',
      selectionMode: session.selectionMode,
      options: session.options,
      lastPicked: session.lastPicked || null,
      closing: Boolean(session.closing),
      createdAt: session.createdAt,
    };
  }

  const charId = socket?.data?.characterId || '';
  const myParticipantKey = isGM ? '' : charId || socket?.id || '';
  const myComputed = charId ? charStatsMap.get(charId)?.computed : null;
  const myRollsMap = !isGM && myParticipantKey ? session.playerRolls?.[myParticipantKey] || {} : {};

  // โหมด dice_choice ส่วนตัว: ผู้เล่นเห็นเฉพาะประวัติการทอยและขีดฆ่าของตัวเอง (ซ่อน DC และผลของเพื่อน)
  return {
    id: session.id,
    templateId: session.templateId,
    type: 'dice_choice',
    title: session.title,
    sceneIntro: session.sceneIntro,
    status: session.status || 'active',
    myParticipantKey,
    participants: session.participants.map((p) => ({
      key: p.key,
      characterId: p.characterId,
      name: p.name,
      color: p.color,
      rolledCount: Object.keys(session.playerRolls?.[p.key] || {}).length,
    })),
    options: session.options.map((opt) =>
      isGM
        ? opt
        : {
            id: opt.id,
            skillId: opt.skillId,
            contextText: opt.contextText,
            myMod: getModFromComputed(myComputed, opt.skillId),
            myRoll: myRollsMap[opt.id] || null,
          }
    ),
    results: isGM ? session.results || [] : [],
    createdAt: session.createdAt,
  };
}

async function emitSessionToSocket(socket, session) {
  let charStatsMap = new Map();
  if (session?.type === 'dice_choice' && !socket?.data?.isGM && socket?.data?.characterId) {
    charStatsMap = await computeCharStatsMap([socket.data.characterId]);
  }
  socket.emit(EVENT_CHOICE_EVENTS.STATE, serializeSessionForSocket(session, socket, charStatsMap));
}

async function broadcastEventState(io, code, session) {
  const sockets = await io.in(code).fetchSockets();
  let charStatsMap = new Map();

  if (session?.type === 'dice_choice') {
    const charIds = sockets
      .filter((s) => !s.data?.isGM && s.data?.characterId)
      .map((s) => s.data.characterId);
    charStatsMap = await computeCharStatsMap(charIds);
  }

  for (const s of sockets) {
    s.emit(EVENT_CHOICE_EVENTS.STATE, serializeSessionForSocket(session, s, charStatsMap));
  }
}

async function fetchRoomTemplates(code) {
  return EventTemplate.find({ roomCode: code }).sort({ updatedAt: -1 }).lean();
}

export function registerEventChoiceSocket(io, socket) {
  // 1. ซิงค์คลังอีเวนต์และสถานะอีเวนต์ที่เปิดอยู่
  socket.on(EVENT_CHOICE_EVENTS.SYNC, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code) return;
    try {
      const templates = await fetchRoomTemplates(code);
      socket.emit(EVENT_CHOICE_EVENTS.LIST, { templates });
      const active = activeEventChoices.get(code) || null;
      await emitSessionToSocket(socket, active);
    } catch (error) {
      console.error('EVENT_CHOICE SYNC error:', error);
    }
  });

  // 2. GM บันทึก/แก้ไขแม่แบบอีเวนต์ลงคลัง
  socket.on(EVENT_CHOICE_EVENTS.SAVE, async ({ roomCode, template } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;

    try {
      const existingCount = await EventTemplate.countDocuments({ roomCode: code });
      const fallbackId = `evt_${crypto.randomUUID().slice(0, 8)}`;
      const clean = sanitizeEventTemplateInput(template, fallbackId);

      const exists = await EventTemplate.exists({ roomCode: code, templateId: clean.templateId });
      if (!exists && existingCount >= EVENT_CHOICE_LIMITS.MAX_TEMPLATES_PER_ROOM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: `คลังอีเวนต์เต็มแล้ว (สูงสุด ${EVENT_CHOICE_LIMITS.MAX_TEMPLATES_PER_ROOM} รายการ)`,
        });
        return;
      }

      if (clean.type === 'dice_choice' && clean.diceOptions.length === 0) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'กรุณาเพิ่มตัวเลือกทักษะอย่างน้อย 1 ข้อก่อนบันทึก',
        });
        return;
      }

      if (clean.type === 'action_choice' && clean.actionOptions.length === 0) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: 'กรุณาเพิ่มตัวเลือกการกระทำอย่างน้อย 1 ข้อก่อนบันทึก',
        });
        return;
      }

      await EventTemplate.findOneAndUpdate(
        { roomCode: code, templateId: clean.templateId },
        { $set: { ...clean, roomCode: code } },
        { upsert: true, new: true }
      );

      const templates = await fetchRoomTemplates(code);
      io.to(code).emit(EVENT_CHOICE_EVENTS.LIST, { templates });
    } catch (error) {
      console.error('EVENT_CHOICE SAVE error:', error);
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'บันทึกแม่แบบอีเวนต์ไม่สำเร็จ' });
    }
  });

  // 3. GM โหลดแม่แบบตัวอย่างเริ่มต้นเข้าคลัง
  socket.on(EVENT_CHOICE_EVENTS.SEED_DEFAULTS, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;

    try {
      for (const sample of DEFAULT_EVENT_TEMPLATES) {
        const clean = sanitizeEventTemplateInput(sample, sample.templateId);
        await EventTemplate.findOneAndUpdate(
          { roomCode: code, templateId: clean.templateId },
          { $setOnInsert: { ...clean, roomCode: code } },
          { upsert: true }
        );
      }
      const templates = await fetchRoomTemplates(code);
      io.to(code).emit(EVENT_CHOICE_EVENTS.LIST, { templates });
    } catch (error) {
      console.error('EVENT_CHOICE SEED_DEFAULTS error:', error);
    }
  });

  // 4. GM ลบแม่แบบออกจากคลัง
  socket.on(EVENT_CHOICE_EVENTS.DELETE, async ({ roomCode, templateId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !templateId) return;

    try {
      await EventTemplate.deleteOne({ roomCode: code, templateId: String(templateId) });
      const templates = await fetchRoomTemplates(code);
      io.to(code).emit(EVENT_CHOICE_EVENTS.LIST, { templates });
    } catch (error) {
      console.error('EVENT_CHOICE DELETE error:', error);
    }
  });

  // 5. GM ส่งอีเวนต์ลงฉาก (รองรับทั้ง Action Choice และ Dice Choice แบบส่วนตัว)
  socket.on(EVENT_CHOICE_EVENTS.LAUNCH, async ({ roomCode, templateId, template } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;

    try {
      let source = null;
      if (templateId) {
        source = await EventTemplate.findOne({ roomCode: code, templateId: String(templateId) }).lean();
      }
      if (!source && template) {
        source = sanitizeEventTemplateInput(template, `quick_${crypto.randomUUID().slice(0, 6)}`);
      }
      if (!source) return;

      if (source.type === 'action_choice') {
        const session = {
          id: `act_${crypto.randomUUID()}`,
          templateId: source.templateId || '',
          type: 'action_choice',
          title: source.title || '',
          selectionMode: source.selectionMode === 'single' ? 'single' : 'checklist',
          options: (source.actionOptions || []).map((o) => ({
            id: o.id,
            label: o.label,
            completed: false,
            pickedBy: null,
          })),
          lastPicked: null,
          closing: false,
          createdAt: Date.now(),
        };
        activeEventChoices.set(code, session);
        await broadcastEventState(io, code, session);
        return;
      }

      const sockets = await io.in(code).fetchSockets();
      const seen = new Set();
      const participants = [];
      for (const s of sockets) {
        if (s.data?.isGM) continue;
        const charId = s.data?.characterId || '';
        const key = charId || s.id;
        if (seen.has(key)) continue;
        seen.add(key);

        const bp = charId ? getCharacterBlueprint(charId) : null;
        participants.push({
          key,
          socketId: s.id,
          characterId: charId,
          name: bp?.nameTh || s.data?.characterName || s.data?.playerName || 'นักผจญภัย',
          color: bp?.color || '#F2C679',
        });
      }

      const session = {
        id: `dice_${crypto.randomUUID()}`,
        templateId: source.templateId || '',
        type: 'dice_choice',
        title: source.title || 'เลือกการตรวจสอบ',
        sceneIntro: source.sceneIntro || '',
        status: 'active',
        options: source.diceOptions || [],
        participants,
        playerRolls: {},
        results: [],
        createdAt: Date.now(),
      };
      activeEventChoices.set(code, session);
      await broadcastEventState(io, code, session);
    } catch (error) {
      console.error('EVENT_CHOICE LAUNCH error:', error);
    }
  });

  // 6. GM ปิดอีเวนต์ที่กำลังเปิดอยู่
  socket.on(EVENT_CHOICE_EVENTS.CLOSE, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;
    activeEventChoices.delete(code);
    await broadcastEventState(io, code, null);
  });

  // 7. ผู้เล่นกดเลือก Action Choice
  socket.on(EVENT_CHOICE_EVENTS.ACTION_TRIGGER, async ({ roomCode, optionId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !optionId) return;

    const session = activeEventChoices.get(code);
    if (!session || session.type !== 'action_choice' || session.closing) return;

    const opt = session.options.find((o) => o.id === optionId);
    if (!opt) return;

    const bp = socket.data?.characterId ? getCharacterBlueprint(socket.data.characterId) : null;
    const picker = {
      name: socket.data?.isGM
        ? 'GM'
        : bp?.nameTh || socket.data?.characterName || socket.data?.playerName || 'นักผจญภัย',
      color: socket.data?.isGM ? '#F2C679' : bp?.color || '#38BDF8',
    };

    if (session.selectionMode === 'checklist') {
      if (opt.completed && socket.data?.isGM) {
        opt.completed = false;
        opt.pickedBy = null;
      } else if (!opt.completed) {
        opt.completed = true;
        opt.pickedBy = picker;
      }
      session.lastPicked = { optionId: opt.id, label: opt.label, pickedBy: picker, at: Date.now() };
      activeEventChoices.set(code, session);
      await broadcastEventState(io, code, session);
      return;
    }

    opt.completed = true;
    opt.pickedBy = picker;
    session.closing = true;
    session.lastPicked = { optionId: opt.id, label: opt.label, pickedBy: picker, at: Date.now() };
    activeEventChoices.set(code, session);
    await broadcastEventState(io, code, session);

    const closingSessionId = session.id;
    setTimeout(async () => {
      const current = activeEventChoices.get(code);
      if (current && current.id === closingSessionId) {
        activeEventChoices.delete(code);
        await broadcastEventState(io, code, null);
      }
    }, 520);
  });

  // 8. GM รีเซ็ตขีดฆ่าในโหมด Checklist
  socket.on(EVENT_CHOICE_EVENTS.ACTION_RESET, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;

    const session = activeEventChoices.get(code);
    if (!session || session.type !== 'action_choice') return;
    session.options = session.options.map((o) => ({ ...o, completed: false, pickedBy: null }));
    session.lastPicked = null;
    activeEventChoices.set(code, session);
    await broadcastEventState(io, code, session);
  });

  // 9. ผู้เล่นกดทอยตัวเลือกแบบส่วนตัวทันที (ทอยได้ทุกอันจนกว่า GM จะปิด แต่ห้ามทอยข้อเดิมซ้ำ)
  socket.on(EVENT_CHOICE_EVENTS.DICE_SELECT, async ({ roomCode, optionId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !optionId || socket.data?.isGM) return;

    const session = activeEventChoices.get(code);
    if (!session || session.type !== 'dice_choice') return;

    const opt = session.options.find((o) => o.id === optionId);
    if (!opt) return;

    const charId = socket.data?.characterId || '';
    const key = charId || socket.id;

    // ล็อกห้ามทอยตัวเลือกเดิมซ้ำ (กันกดเบิ้ลก่อน async ทำงานเสร็จด้วย)
    if (!session.playerRolls) session.playerRolls = {};
    if (!session.playerRolls[key]) session.playerRolls[key] = {};
    if (session.playerRolls[key][optionId]) return;
    session.playerRolls[key][optionId] = { pending: true };

    try {
      const [sockets, activeMap, charStatsMap] = await Promise.all([
        io.in(code).fetchSockets(),
        findActiveSceneForRoom(code).catch(() => null),
        computeCharStatsMap(charId ? [charId] : []),
      ]);

      const charBundle = charId ? charStatsMap.get(charId) : null;
      const bp = charBundle?.bp || (charId ? getCharacterBlueprint(charId) : null);
      const computed = charBundle?.computed || null;

      let participant = session.participants.find((p) => p.key === key);
      if (!participant) {
        participant = {
          key,
          socketId: socket.id,
          characterId: charId,
          name: bp?.nameTh || socket.data?.characterName || socket.data?.playerName || 'นักผจญภัย',
          color: bp?.color || '#F2C679',
        };
        session.participants.push(participant);
      } else {
        participant.socketId = socket.id;
      }

      const skillMeta = getChoiceSkillMeta(opt.skillId);
      const rollOpt = resolveRollOption(skillMeta.id);

      const mod = getModFromComputed(computed, skillMeta.id);
      const actorName = bp?.nameTh || participant.name || 'นักผจญภัย';
      const actorColor = bp?.color || participant.color || skillMeta.color;

      const modStr = mod === 0 ? '' : mod > 0 ? `+${mod}` : `${mod}`;
      const rollResult = rollFormula(`1d20${modStr}`, {}, 'normal');
      const tierInfo = resolveOutcomeTier(rollResult.total, opt.dc, opt.highDc);

      const rawText =
        tierInfo.tier === 'highPass'
          ? opt.outcomes?.highPassText || opt.outcomes?.passText || ''
          : tierInfo.tier === 'pass'
            ? opt.outcomes?.passText || ''
            : opt.outcomes?.failText || '';

      const finalText =
        rawText.trim() ||
        (tierInfo.passed
          ? 'คุณสังเกตเห็นรายละเอียดสำคัญบางอย่างจากสิ่งที่เพิ่งตรวจสอบ'
          : 'คุณพยายามตรวจสอบแล้ว แต่ยังไม่พบเบาะแสเพิ่มเติมในตอนนี้');

      const lines = parseDialogueScript(finalText);
      const rolledAt = Date.now();

      // บันทึกสถานะขีดฆ่าเฉพาะของผู้เล่นคนนี้
      session.playerRolls[key][optionId] = {
        total: rollResult.total,
        tier: tierInfo.tier,
        tierLabel: tierInfo.label,
        tierColor: tierInfo.color,
        passed: tierInfo.passed,
        isNat20: Boolean(rollResult.isNat20),
        isNat1: Boolean(rollResult.isNat1),
        rolledAt,
      };

      const entry = {
        id: `dres_${crypto.randomUUID()}`,
        participantKey: key,
        characterId: charId,
        actorName,
        actorColor,
        optionId: opt.id,
        skillId: skillMeta.id,
        skillName: skillMeta.name,
        skillTh: skillMeta.th,
        contextText: opt.contextText,
        dc: opt.dc,
        highDc: opt.highDc || 0,
        formula: rollResult.formula,
        breakdown: rollResult.breakdown,
        total: rollResult.total,
        isNat20: Boolean(rollResult.isNat20),
        isNat1: Boolean(rollResult.isNat1),
        tier: tierInfo.tier,
        tierLabel: tierInfo.label,
        tierColor: tierInfo.color,
        passed: tierInfo.passed,
        narrativeText: finalText,
        rolledAt,
      };
      session.results.push(entry);

      const logEntry = {
        id: crypto.randomUUID(),
        type: 'dice',
        actorName,
        actorColor,
        title: `🎲 ${actorName} · ${skillMeta.name} (${skillMeta.th})`,
        detail: `${rollResult.formula} → ${rollResult.breakdown} · ${tierInfo.label}`,
        total: rollResult.total,
        isNat20: Boolean(rollResult.isNat20),
        isNat1: Boolean(rollResult.isNat1),
        createdAt: rolledAt,
      };

      // 1. แจ้งผลลูกเต๋าให้เห็นทั้งห้อง
      io.to(code).emit(SOCKET_EVENTS.DICE_RESULT, {
        id: crypto.randomUUID(),
        ...rollResult,
        skillId: rollOpt.kind === 'skill' ? rollOpt.key : '',
        skillName: rollOpt.kind === 'skill' ? rollOpt.label : '',
        skillNameTh: rollOpt.kind === 'skill' ? rollOpt.labelTh : '',
        statKey: rollOpt.statKey,
        statColor: rollOpt.color,
        statSecondary: rollOpt.secondary,
        secret: false,
        label: `${skillMeta.name} (${skillMeta.th})`,
        actorName,
        actorColor,
        log: logEntry,
      });

      // 2. ยิง VFX ผลลูกเต๋าบนหัวโทเคนของผู้เล่นคนนี้
      const casterToken = (activeMap?.tokens || []).find(
        (t) => (charId && t.characterId === charId) || t.name === actorName
      );
      if (casterToken && activeMap?.sceneId) {
        io.to(getSceneSocketRoom(code, activeMap.sceneId)).emit(SOCKET_EVENTS.COMBAT_VFX, {
          id: crypto.randomUUID(),
          casterId: casterToken.id,
          color: rollOpt.color,
          style: 'none',
          sfx: rollResult.isNat20 ? 'nat20' : rollResult.isNat1 ? 'nat1' : 'dice',
          casterRoll: {
            base: rollResult.chosen ?? rollResult.total,
            rolls: rollResult.rolls || [],
            mode: rollResult.mode || 'normal',
            mod: rollResult.mod ?? 0,
            total: rollResult.total,
            statKey: rollOpt.statKey,
            statColor: rollOpt.color,
            skillId: rollOpt.kind === 'skill' ? rollOpt.key : '',
            isNat20: Boolean(rollResult.isNat20),
            isNat1: Boolean(rollResult.isNat1),
            auto: false,
            outcome: rollResult.isNat20 ? 'crit' : rollResult.isNat1 ? 'fumble' : null,
          },
          targets: [],
        });
      }

      // 3. ส่งกล่องบรรยาย Visual Novel ส่วนตัวให้ผู้เล่นคนนี้ทันที
      const privatePayload = {
        id: `evt_vn_${crypto.randomUUID()}`,
        isPrivate: true,
        isNarrator: true,
        speakerName: `${skillMeta.name} · ${skillMeta.th}`,
        speakerTitle: `${actorName} ทอยได้ ${rollResult.total}`,
        speakerIcon: tierInfo.passed ? '✦' : '❖',
        speakerColor: tierInfo.color,
        privateBadge: tierInfo.label,
        privateContext: opt.contextText,
        rollBreakdown: `${rollResult.formula} → ${rollResult.breakdown}`,
        lines: lines.length > 0 ? lines : [finalText],
        index: 0,
        forceReveal: false,
        revealNonce: 0,
      };

      for (const s of sockets) {
        if (s.data?.isGM) continue;
        const matchesChar = charId && s.data?.characterId === charId;
        const matchesSocket = s.id === socket.id;
        if (matchesChar || matchesSocket) {
          s.emit(EVENT_CHOICE_EVENTS.PRIVATE_DIALOGUE, privatePayload);
        }
      }

      // 4. บันทึก Log แบบ Atomic กันชนกันเมื่อหลายคนทอยพร้อมกัน
      try {
        const updatedCombat = await CombatSession.findOneAndUpdate(
          { roomCode: code },
          { $push: { logs: { $each: [logEntry], $slice: -120 } } },
          { upsert: true, new: true }
        ).lean();
        if (updatedCombat) {
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, updatedCombat);
        }
      } catch (logErr) {
        console.error('EVENT_CHOICE combat log save warning:', logErr);
      }

      // 5. อัปเดตสถานะขีดฆ่าให้เจ้าตัว และอัปเดตแดชบอร์ดให้ฝั่ง GM
      activeEventChoices.set(code, session);
      for (const s of sockets) {
        const isTargetPlayer =
          !s.data?.isGM && (s.id === socket.id || (charId && s.data?.characterId === charId));
        if (s.data?.isGM || isTargetPlayer) {
          s.emit(EVENT_CHOICE_EVENTS.STATE, serializeSessionForSocket(session, s, charStatsMap));
        }
      }
    } catch (error) {
      delete session.playerRolls[key][optionId];
      console.error('EVENT_CHOICE DICE_SELECT error:', error);
    }
  });
}
