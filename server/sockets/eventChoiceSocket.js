import crypto from 'node:crypto';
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
import { parseDialogueScript } from '../../shared/tokenForge.js';
import { getCharacterBlueprint } from '../../shared/characters/index.js';
import { computeCharacterStats } from '../../shared/skillsAndStats.js';
import { EventTemplate } from '../models/EventTemplate.js';
import { CharacterState } from '../models/CharacterState.js';
import { rollFormula } from '../engines/diceEngine.js';

// เก็บอีเวนต์ตัวเลือกที่กำลังเปิดใช้งานในแต่ละห้อง (in-memory)
const activeEventChoices = new Map();

function normalizeCode(roomCode, socket) {
  return String(roomCode || socket?.data?.roomCode || '').trim().toUpperCase();
}

function serializeSessionForClient(session, isGM = false) {
  if (!session) return null;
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

  // โหมด dice_choice: ซ่อน DC และข้อความผลลัพธ์จากผู้เล่นจนกว่าจะทอยเสร็จ
  return {
    id: session.id,
    templateId: session.templateId,
    type: 'dice_choice',
    title: session.title,
    sceneIntro: session.sceneIntro,
    status: session.status,
    participants: session.participants,
    selections: session.selections,
    options: session.options.map((opt) =>
      isGM
        ? opt
        : {
            id: opt.id,
            skillId: opt.skillId,
            contextText: opt.contextText,
          }
    ),
    results: isGM ? session.results || [] : [],
    createdAt: session.createdAt,
  };
}

async function broadcastEventState(io, code, session) {
  const sockets = await io.in(code).fetchSockets();
  for (const s of sockets) {
    s.emit(EVENT_CHOICE_EVENTS.STATE, serializeSessionForClient(session, Boolean(s.data?.isGM)));
  }
}

async function fetchRoomTemplates(code) {
  return EventTemplate.find({ roomCode: code }).sort({ updatedAt: -1 }).lean();
}

async function resolveDiceChoiceSession(io, code, session) {
  if (!session || session.type !== 'dice_choice' || session.status === 'resolved') return;
  session.status = 'resolved';

  const sockets = await io.in(code).fetchSockets();
  const results = [];

  for (const participant of session.participants) {
    const selectedOptionId = session.selections?.[participant.key];
    if (!selectedOptionId) continue;

    const opt = session.options.find((o) => o.id === selectedOptionId);
    if (!opt) continue;

    const skillMeta = getChoiceSkillMeta(opt.skillId);
    const rollOpt = resolveRollOption(skillMeta.id);

    // คำนวณโบนัสทักษะจริงจาก CharacterState + Blueprint
    let mod = 0;
    let actorName = participant.name || 'นักผจญภัย';
    let actorColor = participant.color || skillMeta.color;

    if (participant.characterId) {
      const bp = getCharacterBlueprint(participant.characterId);
      if (bp) {
        actorName = bp.nameTh || actorName;
        actorColor = bp.color || actorColor;
        const charDoc = await CharacterState.findOne({ characterId: participant.characterId }).lean();
        const computed = computeCharacterStats(
          bp,
          charDoc?.baseStats || bp.defaultStats,
          charDoc?.chosenSkills || []
        );
        if (skillMeta.kind === 'stat') {
          mod = Number(computed.modifiers?.[skillMeta.stat] ?? 0);
        } else {
          mod = Number(computed.skillBonuses?.[skillMeta.id]?.mod ?? computed.modifiers?.[skillMeta.stat] ?? 0);
        }
      }
    }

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
    const entry = {
      participantKey: participant.key,
      characterId: participant.characterId || '',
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
    };
    results.push(entry);

    // แจ้งผลลูกเต๋าปกติให้เห็นทั้งห้อง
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
    });

    // ส่งกล่องบรรยาย Visual Novel ส่วนตัวไปยัง Socket ของผู้เล่นคนนี้เท่านั้น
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
      const matchesChar = participant.characterId && s.data?.characterId === participant.characterId;
      const matchesSocket = s.id === participant.socketId;
      if (matchesChar || matchesSocket) {
        s.emit(EVENT_CHOICE_EVENTS.PRIVATE_DIALOGUE, privatePayload);
      }
    }
  }

  session.results = results;
  activeEventChoices.set(code, session);
  await broadcastEventState(io, code, session);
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
      socket.emit(EVENT_CHOICE_EVENTS.STATE, serializeSessionForClient(active, Boolean(socket.data?.isGM)));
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

  // 5. GM ส่งอีเวนต์ลงฉาก (รองรับทั้ง Action Choice และ Dice Choice)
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

      // เก็บรายชื่อผู้เล่นที่ออนไลน์อยู่ในห้อง (ไม่รวม GM)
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
        status: 'selecting',
        options: source.diceOptions || [],
        participants,
        selections: {},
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

  // 7. ผู้เล่นกดเลือก Action Choice (Checklist ขีดฆ่า หรือ One Selection หายไป)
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

    // โหมด One Selection: แจ้งตัวเลือกสั้นๆ แล้วเคลียร์หายไป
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

  // 9. ผู้เล่นเลือกตัวเลือกทักษะในโหมด Choice & Dice Selection
  socket.on(EVENT_CHOICE_EVENTS.DICE_SELECT, async ({ roomCode, optionId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !optionId || socket.data?.isGM) return;

    const session = activeEventChoices.get(code);
    if (!session || session.type !== 'dice_choice' || session.status !== 'selecting') return;

    const validOpt = session.options.some((o) => o.id === optionId);
    if (!validOpt) return;

    const charId = socket.data?.characterId || '';
    const key = charId || socket.id;

    if (!session.participants.some((p) => p.key === key)) {
      const bp = charId ? getCharacterBlueprint(charId) : null;
      session.participants.push({
        key,
        socketId: socket.id,
        characterId: charId,
        name: bp?.nameTh || socket.data?.characterName || socket.data?.playerName || 'นักผจญภัย',
        color: bp?.color || '#F2C679',
      });
    }

    session.selections[key] = optionId;
    activeEventChoices.set(code, session);

    const allSelected =
      session.participants.length > 0 &&
      session.participants.every((p) => Boolean(session.selections[p.key]));

    if (allSelected) {
      await resolveDiceChoiceSession(io, code, session);
    } else {
      await broadcastEventState(io, code, session);
    }
  });

  // 10. GM กดบังคับทอยทันที (กรณีมีผู้เล่นไม่อยู่หน้าจอ)
  socket.on(EVENT_CHOICE_EVENTS.DICE_FORCE_RESOLVE, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;

    const session = activeEventChoices.get(code);
    if (!session || session.type !== 'dice_choice' || session.status !== 'selecting') return;
    await resolveDiceChoiceSession(io, code, session);
  });
}
