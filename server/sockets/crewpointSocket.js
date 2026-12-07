import crypto from 'node:crypto';
import { getGridDistanceFt } from '../../shared/gameRules.js';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { getSceneSocketRoom } from '../../shared/mapPresets.js';
import { parseDialogueScript } from '../../shared/tokenForge.js';
import { resolveRollOption } from '../../shared/statTheme.js';
import {
  EVENT_CHOICE_EVENTS,
  getChoiceSkillMeta,
  resolveOutcomeTier,
} from '../../shared/eventChoices.js';
import {
  CURRENCY,
  INVENTORY_EVENTS,
  sanitizeGold,
} from '../../shared/inventory.js';
import {
  CREWPOINT_EVENTS,
  CREWPOINT_LIMITS,
  DEFAULT_CREWPOINT_TEMPLATES,
  evaluateChoiceStateForActor,
  resolveCrewpointTierOutcome,
  sanitizeCrewpointInput,
} from '../../shared/crewpoints.js';
import { getCharacterBlueprint } from '../../shared/characters/index.js';
import { computeCharacterStats } from '../../shared/skillsAndStats.js';
import { MapScene } from '../models/MapScene.js';
import { CrewpointTemplate } from '../models/CrewpointTemplate.js';
import { ItemTemplate } from '../models/ItemTemplate.js';
import { CharacterState } from '../models/CharacterState.js';
import { CombatSession } from '../models/CombatSession.js';
import { rollFormula } from '../engines/diceEngine.js';
import { appendLogs, createLogEntry } from '../engines/combatEngine.js';
import { getTargetSceneForSocket } from '../utils/sceneHelper.js';

// ล็อกคิวต่อห้องเพื่อให้การกดหยิบของ / ขีดฆ่า / อัปเดตกระเป๋าเป็น Atomic 100%
const roomLocks = new Map();
function withRoomLock(roomCode, fn) {
  const prev = roomLocks.get(roomCode) || Promise.resolve();
  const next = prev.then(fn, fn);
  roomLocks.set(
    roomCode,
    next.finally(() => {
      if (roomLocks.get(roomCode) === next) {
        roomLocks.delete(roomCode);
      }
    })
  );
  return next;
}

function normalizeCode(roomCode, socket) {
  return String(roomCode || socket?.data?.roomCode || '').trim().toUpperCase();
}

function getActorKey(socket, actorToken = null) {
  if (socket?.data?.isGM && actorToken?.id) return actorToken.characterId || actorToken.id;
  return socket?.data?.characterId || actorToken?.characterId || actorToken?.id || socket?.id || '';
}

function findActorHeroToken(tokens = [], socket, requestedTokenId = '') {
  if (requestedTokenId) {
    const byId = tokens.find((t) => t.id === requestedTokenId);
    if (
      byId &&
      (socket?.data?.isGM ||
        (socket?.data?.characterId && byId.characterId === socket.data.characterId) ||
        (socket?.data?.playerName && byId.name === socket.data.playerName))
    ) {
      return byId;
    }
  }
  return (
    tokens.find(
      (t) =>
        t.role === 'hero' &&
        ((socket?.data?.characterId && t.characterId === socket.data.characterId) ||
          (socket?.data?.playerName && t.name === socket.data.playerName))
    ) || null
  );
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

function ensureRuntime(cp) {
  if (!cp.runtime || typeof cp.runtime !== 'object') {
    cp.runtime = {};
  }
  if (!cp.runtime.sharedCompleted || typeof cp.runtime.sharedCompleted !== 'object') {
    cp.runtime.sharedCompleted = {};
  }
  if (!cp.runtime.personalCompleted || typeof cp.runtime.personalCompleted !== 'object') {
    cp.runtime.personalCompleted = {};
  }
  if (!Array.isArray(cp.runtime.sharedUnlockedIds)) {
    cp.runtime.sharedUnlockedIds = [];
  }
  if (!cp.runtime.personalUnlockedIds || typeof cp.runtime.personalUnlockedIds !== 'object') {
    cp.runtime.personalUnlockedIds = {};
  }
  if (!Array.isArray(cp.runtime.history)) {
    cp.runtime.history = [];
  }
  return cp.runtime;
}

export function findMatchingInventoryItem(inventory = [], req = {}) {
  const list = Array.isArray(inventory) ? inventory : [];
  const tplId = String(req?.templateId || '').trim();
  const reqName = String(req?.itemName || '').trim().toLowerCase();
  if (!tplId && !reqName) return null;

  return (
    list.find((it) => {
      if (tplId && it.templateId && it.templateId === tplId) return true;
      if (reqName && String(it.name || '').trim().toLowerCase() === reqName) return true;
      return false;
    }) || null
  );
}

export function addItemToTokenInventory(token, itemData) {
  if (!token) return null;
  if (!Array.isArray(token.inventory)) token.inventory = [];
  const qty = Math.max(1, Math.round(Number(itemData?.qty || 1)));
  const cleanName = String(itemData?.name || '').trim();
  if (!cleanName) return null;

  const tplId = String(itemData?.templateId || '').trim();
  const existing = token.inventory.find(
    (it) =>
      (tplId && it.templateId && it.templateId === tplId) ||
      String(it.name || '').trim().toLowerCase() === cleanName.toLowerCase()
  );

  if (existing) {
    existing.qty = Math.min(9999, Number(existing.qty || 1) + qty);
    return { ...existing, addedQty: qty };
  }

  const created = {
    id: `itm_${crypto.randomUUID().slice(0, 10)}`,
    templateId: tplId,
    name: cleanName,
    qty,
    description: String(itemData?.description || '').trim(),
    rarity: itemData?.rarity || 'common',
    color: itemData?.color || '#CBD5E1',
    icon: itemData?.icon || 'bag',
  };
  token.inventory.push(created);
  return { ...created, addedQty: qty };
}

export function consumeItemFromTokenInventory(token, req = {}) {
  if (!token || !Array.isArray(token.inventory)) return null;
  const needQty = Math.max(1, Math.round(Number(req?.qty || 1)));
  const match = findMatchingInventoryItem(token.inventory, req);
  if (!match || Number(match.qty || 0) < needQty) return null;

  const nextQty = Number(match.qty || 0) - needQty;
  const consumedInfo = { name: match.name, qty: needQty };
  if (nextQty <= 0) {
    token.inventory = token.inventory.filter((it) => it.id !== match.id);
  } else {
    match.qty = nextQty;
  }
  return consumedInfo;
}

export function serializeCrewpointForSocket(cp, socket, charStatsMap = new Map()) {
  const isGM = Boolean(socket?.data?.isGM);
  const raw = typeof cp?.toObject === 'function' ? cp.toObject() : cp;
  if (!raw) return null;
  if (!isGM && !raw.visible) return null;

  const charId = socket?.data?.characterId || '';
  const actorKey = isGM ? '' : charId || socket?.id || '';
  const myComputed = charId ? charStatsMap.get(charId)?.computed : null;
  const runtime = raw.runtime || {};

  if (isGM) {
    return {
      ...raw,
      sceneText: runtime.overrideSceneText || raw.sceneText || '',
      originalSceneText: raw.sceneText || '',
      runtime: {
        sharedCompleted: runtime.sharedCompleted || {},
        personalCompleted: runtime.personalCompleted || {},
        sharedUnlockedIds: runtime.sharedUnlockedIds || [],
        personalUnlockedIds: runtime.personalUnlockedIds || {},
        overrideSceneText: runtime.overrideSceneText || '',
        history: runtime.history || [],
      },
    };
  }

  // มุมมองผู้เล่น: ซ่อนข้อความสปอยล์ DC ที่ยังไม่ได้ทอย และส่งเฉพาะสถานะของตัวเอง + ขีดฆ่าส่วนรวม
  const sanitizedChoices = (raw.choices || []).map((ch) => {
    const evalState = evaluateChoiceStateForActor(ch, runtime, actorKey);
    const hasReq = Boolean(ch.itemRequirement?.templateId || ch.itemRequirement?.itemName);
    return {
      id: ch.id,
      label: ch.label,
      description: ch.description || '',
      actionType: ch.actionType,
      scope: ch.scope,
      hiddenByDefault: Boolean(ch.hiddenByDefault),
      skillId: ch.skillId,
      myMod: ch.actionType === 'dice' ? getModFromComputed(myComputed, ch.skillId) : 0,
      itemRequirement: hasReq ? ch.itemRequirement : null,
      unlocked: evalState.unlocked,
      completed: evalState.completed,
      completionRecord: evalState.completionRecord
        ? {
            actorName: evalState.completionRecord.actorName || '',
            total: evalState.completionRecord.total ?? null,
            tierLabel: evalState.completionRecord.tierLabel || '',
            tierColor: evalState.completionRecord.tierColor || '',
            passed: evalState.completionRecord.passed,
            isNat20: Boolean(evalState.completionRecord.isNat20),
            isNat1: Boolean(evalState.completionRecord.isNat1),
          }
        : null,
    };
  });

  return {
    id: raw.id,
    templateId: raw.templateId || '',
    title: raw.title,
    category: raw.category || 'สำรวจ',
    sceneText: runtime.overrideSceneText || raw.sceneText || '',
    sparkleTheme: raw.sparkleTheme || 'gold',
    sparkleScale: raw.sparkleScale || 'md',
    col: raw.col,
    row: raw.row,
    visible: Boolean(raw.visible),
    interactionRangeFt: Number(raw.interactionRangeFt || 0),
    choices: sanitizedChoices,
    runtime: {
      sharedCompleted: runtime.sharedCompleted || {},
      personalCompleted: actorKey ? { [actorKey]: runtime.personalCompleted?.[actorKey] || {} } : {},
      sharedUnlockedIds: runtime.sharedUnlockedIds || [],
      personalUnlockedIds: actorKey ? { [actorKey]: runtime.personalUnlockedIds?.[actorKey] || [] } : {},
      overrideSceneText: runtime.overrideSceneText || '',
    },
  };
}

async function emitSceneCrewpointsToSocket(socket, map) {
  if (!map) return;
  const charIds = !socket?.data?.isGM && socket?.data?.characterId ? [socket.data.characterId] : [];
  const charStatsMap = await computeCharStatsMap(charIds);
  const list = (map.crewpoints || [])
    .map((cp) => serializeCrewpointForSocket(cp, socket, charStatsMap))
    .filter(Boolean);
  socket.emit(CREWPOINT_EVENTS.SCENE_STATE, {
    sceneId: map.sceneId,
    crewpoints: list,
  });
}

async function broadcastSceneCrewpoints(io, code, map) {
  if (!map) return;
  const sceneChannel = getSceneSocketRoom(code, map.sceneId);
  const sockets = await io.in(sceneChannel).fetchSockets();
  const charIds = sockets
    .filter((s) => !s.data?.isGM && s.data?.characterId)
    .map((s) => s.data.characterId);
  const charStatsMap = await computeCharStatsMap(charIds);

  for (const s of sockets) {
    const list = (map.crewpoints || [])
      .map((cp) => serializeCrewpointForSocket(cp, s, charStatsMap))
      .filter(Boolean);
    s.emit(CREWPOINT_EVENTS.SCENE_STATE, {
      sceneId: map.sceneId,
      crewpoints: list,
    });
  }
}

async function fetchTemplates(code) {
  return CrewpointTemplate.find({ roomCode: code }).sort({ updatedAt: -1 }).lean();
}

// ปลดล็อกตัวเลือกข้ามกล่อง Crewpoint (จับคู่ได้ทั้ง ID, templateId และชื่อกล่อง / choiceId และชื่อปุ่ม)
export function applyCrossUnlocksOnList(
  crossUnlocks = [],
  unlockScope = 'shared',
  actorKey = '',
  candidateCrewpoints = [],
  excludeCrewpointId = ''
) {
  const unlocked = [];
  const unresolved = [];
  if (!Array.isArray(crossUnlocks) || crossUnlocks.length === 0) {
    return { unlocked, unresolved, changed: false };
  }

  let changed = false;
  for (const ref of crossUnlocks) {
    const refCpId = String(ref?.crewpointId || '').trim();
    const refCpTitle = String(ref?.crewpointTitle || '').trim().toLowerCase();
    const refChId = String(ref?.choiceId || '').trim();
    const refChLabel = String(ref?.choiceLabel || '').trim().toLowerCase();

    const targetCp = (candidateCrewpoints || []).find((c) => {
      if (!c || (excludeCrewpointId && c.id === excludeCrewpointId)) return false;
      const cTitle = String(c.title || '').trim().toLowerCase();
      if (refCpId && (c.id === refCpId || c.templateId === refCpId)) return true;
      if (refCpTitle && cTitle === refCpTitle) return true;
      if (refCpId && cTitle === refCpId.toLowerCase()) return true;
      return false;
    });

    if (!targetCp) {
      unresolved.push(ref);
      continue;
    }

    const targetChoice = (targetCp.choices || []).find((ch) => {
      const chLabel = String(ch.label || '').trim().toLowerCase();
      if (refChId && ch.id === refChId) return true;
      if (refChLabel && chLabel === refChLabel) return true;
      if (refChId && chLabel === refChId.toLowerCase()) return true;
      return false;
    });

    if (!targetChoice) {
      unresolved.push(ref);
      continue;
    }

    const targetRuntime = ensureRuntime(targetCp);
    let added = false;
    if (unlockScope === 'personal' && actorKey) {
      if (!Array.isArray(targetRuntime.personalUnlockedIds[actorKey])) {
        targetRuntime.personalUnlockedIds[actorKey] = [];
      }
      if (!targetRuntime.personalUnlockedIds[actorKey].includes(targetChoice.id)) {
        targetRuntime.personalUnlockedIds[actorKey].push(targetChoice.id);
        added = true;
      }
    } else {
      if (!targetRuntime.sharedUnlockedIds.includes(targetChoice.id)) {
        targetRuntime.sharedUnlockedIds.push(targetChoice.id);
        added = true;
      }
    }

    if (added) {
      changed = true;
      unlocked.push({
        crewpointId: targetCp.id,
        crewpointTitle: targetCp.title,
        crewpointVisible: Boolean(targetCp.visible),
        choiceId: targetChoice.id,
        choiceLabel: targetChoice.label,
      });
    }
  }

  return { unlocked, unresolved, changed };
}

// ฟังก์ชันหลักประมวลผลการโต้ตอบ (Export เพื่อทำ Unit/Self-Test ได้ด้วย)
export async function executeCrewpointChoice({
  crewpoint,
  choice,
  actorToken,
  actorName,
  actorColor,
  actorKey,
  skillMod = 0,
  roomItemTemplates = [],
  mapDoors = [],
  allCrewpoints = [],
  preRoll = null,
}) {
  const runtime = ensureRuntime(crewpoint);
  const state = evaluateChoiceStateForActor(choice, runtime, actorKey);

  if (!state.unlocked) {
    return { error: 'ตัวเลือกนี้ยังไม่ถูกปลดล็อก' };
  }
  if (state.completed) {
    return { error: 'ตัวเลือกนี้ถูกดำเนินการไปแล้ว ไม่สามารถทำซ้ำได้' };
  }

  // 1. ตรวจเงื่อนไขไอเทมในกระเป๋า
  const req = choice.itemRequirement || {};
  const hasItemReq = Boolean(req.templateId || req.itemName);
  const reqQty = Math.max(1, Math.round(Number(req.qty || 1)));
  if (hasItemReq) {
    if (!actorToken) {
      return { error: `ต้องมีโทเคนตัวละครบนกระดานและมีไอเทม "${req.itemName || req.templateId}" ในกระเป๋าก่อน` };
    }
    const found = findMatchingInventoryItem(actorToken.inventory, req);
    if (!found || Number(found.qty || 0) < reqQty) {
      return {
        error: `ต้องมีไอเทม "${req.itemName || req.templateId}" จำนวน ${reqQty} ชิ้นในกระเป๋าจึงจะเลือกข้อนี้ได้`,
      };
    }
  }

  // 2. ทอยลูกเต๋า (ถ้าเป็นโหมด dice) หรือใช้ plainOutcome
  let rollResult = null;
  let tierInfo = null;
  let outcome = null;
  let narrativeText = '';
  let gmScript = '';
  let gmSpeakerName = '';
  let passed = true;
  let skillMeta = null;

  if (choice.actionType === 'dice') {
    skillMeta = getChoiceSkillMeta(choice.skillId);
    const modStr = skillMod === 0 ? '' : skillMod > 0 ? `+${skillMod}` : `${skillMod}`;
    rollResult = preRoll || rollFormula(`1d20${modStr}`, {}, 'normal');
    tierInfo = resolveOutcomeTier(rollResult.total);
    passed = Boolean(tierInfo.passed);
    const resolved = resolveCrewpointTierOutcome(choice.diceOutcomes || {}, tierInfo);
    outcome = resolved.outcome;
    narrativeText = resolved.narrativeText;
    gmScript = String(resolved.gmScript ?? outcome?.gmScript ?? '').trim();
    gmSpeakerName = String(resolved.gmSpeakerName ?? outcome?.gmSpeakerName ?? '').trim();
  } else {
    outcome = choice.plainOutcome || {};
    gmScript = String(outcome.gmScript || '').trim();
    gmSpeakerName = String(outcome.gmSpeakerName || '').trim();
    const playerPlainText = String(outcome.narrativeText || '').trim();
    narrativeText =
      playerPlainText ||
      (gmScript ? '' : `คุณเลือก "${choice.label}" เรียบร้อยแล้ว`);
    passed = true;
  }

  // 3. หักไอเทมเงื่อนไข (consume_on_use หรือ consume_on_fail)
  let consumedItem = null;
  if (hasItemReq && actorToken) {
    const shouldConsume =
      req.mode === 'consume_on_use' || (req.mode === 'consume_on_fail' && !passed);
    if (shouldConsume) {
      consumedItem = consumeItemFromTokenInventory(actorToken, req);
    }
  }

  // 4. แจกไอเทมจริงเข้ากระเป๋าตัวละคร
  const grantedItems = [];
  if (actorToken && Array.isArray(outcome.grantItems) && outcome.grantItems.length > 0) {
    const tplById = new Map((roomItemTemplates || []).map((t) => [t.templateId, t]));
    for (const reward of outcome.grantItems) {
      const tpl = reward.templateId ? tplById.get(reward.templateId) : null;
      const mergedData = tpl
        ? {
            templateId: tpl.templateId,
            name: tpl.name,
            qty: reward.qty || tpl.qty || 1,
            description: tpl.description || reward.description || '',
            rarity: tpl.rarity || reward.rarity || 'common',
            color: tpl.color || reward.color || '#CBD5E1',
            icon: tpl.icon || reward.icon || 'bag',
          }
        : reward;
      const added = addItemToTokenInventory(actorToken, mergedData);
      if (added) grantedItems.push(added);
    }
  }

  // 5. แจกหรือหักเงิน Cincoin
  let goldDelta = 0;
  if (actorToken && Number(outcome.grantGold || 0) !== 0) {
    const delta = Math.round(Number(outcome.grantGold));
    const before = sanitizeGold(actorToken.gold ?? 0);
    const after = sanitizeGold(before + delta);
    actorToken.gold = after;
    goldDelta = after - before;
  }

  // 6. เอฟเฟกต์ HP (กับดักดาเมจ หรือฟื้นฟู HP)
  let hpDelta = 0;
  let hpRollBreakdown = '';
  if (actorToken && String(outcome.hpDice || '').trim()) {
    const rawHp = String(outcome.hpDice).trim();
    const isNegative = rawHp.startsWith('-');
    const formula = rawHp.replace(/^[+-]/, '');
    try {
      const hpRoll = rollFormula(formula, {}, 'normal');
      const mag = Math.max(1, Math.abs(hpRoll.total));
      hpRollBreakdown = hpRoll.breakdown;
      const maxHp = Number(actorToken.maxHp ?? actorToken.hp ?? 20);
      const beforeHp = Number(actorToken.hp ?? 0);
      const nextHp = isNegative
        ? Math.max(0, beforeHp - mag)
        : Math.min(maxHp, beforeHp + mag);
      actorToken.hp = nextHp;
      hpDelta = nextHp - beforeHp;
    } catch {
      // สูตรเต๋าไม่ถูกต้อง ข้ามอย่างปลอดภัย
    }
  }

  // 7. ปลดล็อกตัวเลือกขั้นถัดไป (Shared หรือ Personal)
  const unlockedNow = [];
  if (Array.isArray(outcome.unlockChoiceIds) && outcome.unlockChoiceIds.length > 0) {
    const validIds = new Set((crewpoint.choices || []).map((c) => c.id));
    for (const targetChoiceId of outcome.unlockChoiceIds) {
      if (!validIds.has(targetChoiceId)) continue;
      if (outcome.unlockScope === 'personal' && actorKey) {
        if (!Array.isArray(runtime.personalUnlockedIds[actorKey])) {
          runtime.personalUnlockedIds[actorKey] = [];
        }
        if (!runtime.personalUnlockedIds[actorKey].includes(targetChoiceId)) {
          runtime.personalUnlockedIds[actorKey].push(targetChoiceId);
          unlockedNow.push(targetChoiceId);
        }
      } else {
        if (!runtime.sharedUnlockedIds.includes(targetChoiceId)) {
          runtime.sharedUnlockedIds.push(targetChoiceId);
          unlockedNow.push(targetChoiceId);
        }
      }
    }
  }

  // 7.5 ปลดล็อกตัวเลือกข้ามกล่อง Crewpoint (บนฉากปัจจุบัน + ส่งรายการที่เหลือไปค้นข้ามฉาก)
  const crossUnlockRes = applyCrossUnlocksOnList(
    outcome.crossUnlocks || [],
    outcome.unlockScope || 'shared',
    actorKey,
    allCrewpoints,
    crewpoint.id
  );

  // 8. เปลี่ยนข้อความคำบรรยายหลักของ Crewpoint (ถ้าตั้งไว้)
  if (String(outcome.nextSceneText || '').trim()) {
    runtime.overrideSceneText = String(outcome.nextSceneText).trim();
  }

  // 9. World Hooks: เปิดประตูบนฉาก / เปิดการมองเห็น Crewpoint ลับจุดอื่น
  let openedDoor = null;
  if (outcome.openDoorId && Array.isArray(mapDoors)) {
    const door = mapDoors.find((d) => d.id === outcome.openDoorId);
    if (door && !door.open) {
      door.open = true;
      openedDoor = { id: door.id, label: door.label || 'ประตู' };
    }
  }

  let revealedCrewpoint = null;
  if (outcome.revealCrewpointId && Array.isArray(allCrewpoints)) {
    const hiddenCp = allCrewpoints.find((c) => c.id === outcome.revealCrewpointId);
    if (hiddenCp && !hiddenCp.visible) {
      hiddenCp.visible = true;
      revealedCrewpoint = { id: hiddenCp.id, title: hiddenCp.title };
    }
  }

  // 10. บันทึกสถานะขีดฆ่าตาม Scope
  const record = {
    choiceId: choice.id,
    choiceLabel: choice.label,
    actorKey,
    actorName,
    actorColor,
    actionType: choice.actionType,
    total: rollResult?.total ?? null,
    breakdown: rollResult?.breakdown || '',
    tierLabel: tierInfo?.label || '',
    tierColor: tierInfo?.color || '#34D399',
    passed,
    isNat20: Boolean(rollResult?.isNat20),
    isNat1: Boolean(rollResult?.isNat1),
    grantedItems: grantedItems.map((it) => ({ name: it.name, qty: it.addedQty })),
    consumedItem,
    goldDelta,
    hpDelta,
    at: Date.now(),
  };

  if (choice.scope === 'shared_once') {
    runtime.sharedCompleted[choice.id] = record;
  } else if (choice.scope === 'shared_until_success') {
    if (passed) {
      runtime.sharedCompleted[choice.id] = record;
    } else if (actorKey) {
      if (!runtime.personalCompleted[actorKey]) runtime.personalCompleted[actorKey] = {};
      runtime.personalCompleted[actorKey][choice.id] = record;
    }
  } else if (choice.scope === 'personal_once' && actorKey) {
    if (!runtime.personalCompleted[actorKey]) runtime.personalCompleted[actorKey] = {};
    runtime.personalCompleted[actorKey][choice.id] = record;
  }

  runtime.history.unshift({
    id: `cph_${crypto.randomUUID().slice(0, 8)}`,
    ...record,
    narrativeText,
    gmSpeakerName,
    gmScript,
  });
  if (runtime.history.length > CREWPOINT_LIMITS.MAX_HISTORY_ENTRIES) {
    runtime.history = runtime.history.slice(0, CREWPOINT_LIMITS.MAX_HISTORY_ENTRIES);
  }

  // 11. ซ่อนประกายแสงอัตโนมัติถ้าตั้ง autoHideWhenExhausted และทุกข้อที่ปลดล็อกเป็น shared หมดแล้ว
  if (crewpoint.autoHideWhenExhausted) {
    const visibleChoices = (crewpoint.choices || []).filter(
      (c) => !c.hiddenByDefault || runtime.sharedUnlockedIds.includes(c.id)
    );
    const allSharedExhausted =
      visibleChoices.length > 0 &&
      visibleChoices.every(
        (c) =>
          (c.scope === 'shared_once' && Boolean(runtime.sharedCompleted[c.id])) ||
          (c.scope === 'shared_until_success' && Boolean(runtime.sharedCompleted[c.id]?.passed))
      );
    if (allSharedExhausted) {
      crewpoint.visible = false;
    }
  }

  return {
    ok: true,
    rollResult,
    tierInfo,
    skillMeta,
    passed,
    narrativeText,
    gmScript,
    gmSpeakerName,
    shouldSendPlayerVn: Boolean(narrativeText),
    grantedItems,
    consumedItem,
    goldDelta,
    hpDelta,
    hpRollBreakdown,
    unlockedNow,
    crossUnlockedNow: crossUnlockRes.unlocked,
    unresolvedCrossUnlocks: crossUnlockRes.unresolved,
    unlockScope: outcome.unlockScope || 'shared',
    openedDoor,
    revealedCrewpoint,
    tokenChanged: Boolean(grantedItems.length > 0 || consumedItem || goldDelta !== 0 || hpDelta !== 0),
    doorChanged: Boolean(openedDoor),
  };
}

export function registerCrewpointSocket(io, socket) {
  // 1. ซิงค์คลังแม่แบบ + Crewpoints บนฉากปัจจุบัน
  socket.on(CREWPOINT_EVENTS.SYNC, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code) return;
    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (map) {
        await emitSceneCrewpointsToSocket(socket, map);
      }
      if (socket.data?.isGM) {
        const templates = await fetchTemplates(code);
        socket.emit(CREWPOINT_EVENTS.TEMPLATE_LIST, { templates });
      }
    } catch (error) {
      console.error('CREWPOINT SYNC error:', error);
    }
  });

  // 2. GM บันทึกแม่แบบ Crewpoint ลงคลัง
  socket.on(CREWPOINT_EVENTS.TEMPLATE_SAVE, async ({ roomCode, template } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;
    try {
      const fallbackId = `cp_tpl_${crypto.randomUUID().slice(0, 8)}`;
      const clean = sanitizeCrewpointInput(template, fallbackId);
      const exists = await CrewpointTemplate.exists({ roomCode: code, templateId: clean.templateId });
      const total = await CrewpointTemplate.countDocuments({ roomCode: code });
      if (!exists && total >= CREWPOINT_LIMITS.MAX_TEMPLATES_PER_ROOM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: `คลัง Crewpoint เต็มแล้ว (สูงสุด ${CREWPOINT_LIMITS.MAX_TEMPLATES_PER_ROOM} รายการ)`,
        });
        return;
      }

      await CrewpointTemplate.findOneAndUpdate(
        { roomCode: code, templateId: clean.templateId },
        {
          $set: {
            roomCode: code,
            templateId: clean.templateId,
            title: clean.title,
            category: clean.category,
            sceneText: clean.sceneText,
            sparkleTheme: clean.sparkleTheme,
            sparkleScale: clean.sparkleScale,
            visible: clean.visible,
            interactionRangeFt: clean.interactionRangeFt,
            autoHideWhenExhausted: clean.autoHideWhenExhausted,
            choices: clean.choices,
          },
        },
        { upsert: true, new: true }
      );

      const templates = await fetchTemplates(code);
      io.to(code).emit(CREWPOINT_EVENTS.TEMPLATE_LIST, { templates });
    } catch (error) {
      console.error('CREWPOINT TEMPLATE_SAVE error:', error);
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'บันทึกแม่แบบ Crewpoint ไม่สำเร็จ' });
    }
  });

  // 3. GM โหลดแม่แบบตัวอย่างเริ่มต้น (ก้อนหินซ่อนอัญมณี + หีบติดกับดัก)
  socket.on(CREWPOINT_EVENTS.TEMPLATE_SEED_DEFAULTS, async ({ roomCode } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;
    try {
      for (const sample of DEFAULT_CREWPOINT_TEMPLATES) {
        const clean = sanitizeCrewpointInput(sample, sample.templateId);
        await CrewpointTemplate.findOneAndUpdate(
          { roomCode: code, templateId: clean.templateId },
          {
            $setOnInsert: {
              roomCode: code,
              templateId: clean.templateId,
              title: clean.title,
              category: clean.category,
              sceneText: clean.sceneText,
              sparkleTheme: clean.sparkleTheme,
              visible: clean.visible,
              interactionRangeFt: clean.interactionRangeFt,
              autoHideWhenExhausted: clean.autoHideWhenExhausted,
              choices: clean.choices,
            },
          },
          { upsert: true }
        );
      }
      const templates = await fetchTemplates(code);
      io.to(code).emit(CREWPOINT_EVENTS.TEMPLATE_LIST, { templates });
    } catch (error) {
      console.error('CREWPOINT SEED_DEFAULTS error:', error);
    }
  });

  // 4. GM ลบแม่แบบออกจากคลัง
  socket.on(CREWPOINT_EVENTS.TEMPLATE_DELETE, async ({ roomCode, templateId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !templateId) return;
    try {
      await CrewpointTemplate.deleteOne({ roomCode: code, templateId: String(templateId) });
      const templates = await fetchTemplates(code);
      io.to(code).emit(CREWPOINT_EVENTS.TEMPLATE_LIST, { templates });
    } catch (error) {
      console.error('CREWPOINT TEMPLATE_DELETE error:', error);
    }
  });

  // 5. GM วาง Crewpoint ลงบนแผนที่ (จากแม่แบบหรือข้อมูลใหม่)
  socket.on(CREWPOINT_EVENTS.PLACE, async ({ roomCode, col, row, templateId, crewpoint } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        if ((map.crewpoints || []).length >= CREWPOINT_LIMITS.MAX_PER_SCENE) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: `ฉากนี้มี Crewpoint ครบสูงสุด ${CREWPOINT_LIMITS.MAX_PER_SCENE} จุดแล้ว`,
          });
          return;
        }

        let source = crewpoint || null;
        if (!source && templateId) {
          source = await CrewpointTemplate.findOne({ roomCode: code, templateId: String(templateId) }).lean();
        }
        if (!source) return;

        const newId = `cp_${crypto.randomUUID().slice(0, 8)}`;
        const clean = sanitizeCrewpointInput(source, newId);
        const safeCol = Math.max(0, Math.min((map.cols || 20) - 1, Math.round(Number(col ?? 5))));
        const safeRow = Math.max(0, Math.min((map.rows || 14) - 1, Math.round(Number(row ?? 5))));

        const node = {
          id: newId,
          templateId: clean.templateId || '',
          title: clean.title,
          category: clean.category,
          sceneText: clean.sceneText,
          sparkleTheme: clean.sparkleTheme,
          sparkleScale: clean.sparkleScale,
          col: safeCol,
          row: safeRow,
          visible: clean.visible,
          interactionRangeFt: clean.interactionRangeFt,
          autoHideWhenExhausted: clean.autoHideWhenExhausted,
          choices: clean.choices,
          runtime: {
            sharedCompleted: {},
            personalCompleted: {},
            sharedUnlockedIds: [],
            personalUnlockedIds: {},
            overrideSceneText: '',
            history: [],
          },
        };

        map.crewpoints.push(node);
        map.markModified('crewpoints');
        await map.save();
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT PLACE error:', error);
      }
    });
  });

  // 6. GM แก้ไขรายละเอียดของ Crewpoint ที่วางอยู่บนฉาก
  socket.on(CREWPOINT_EVENTS.UPDATE, async ({ roomCode, crewpointId, patch } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !crewpointId || !patch) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;
        const target = (map.crewpoints || []).find((c) => c.id === crewpointId);
        if (!target) return;

        const clean = sanitizeCrewpointInput({ ...target.toObject(), ...patch, id: target.id }, target.id);
        target.title = clean.title;
        target.category = clean.category;
        target.sceneText = clean.sceneText;
        target.sparkleTheme = clean.sparkleTheme;
        target.sparkleScale = clean.sparkleScale;
        target.visible = clean.visible;
        target.interactionRangeFt = clean.interactionRangeFt;
        target.autoHideWhenExhausted = clean.autoHideWhenExhausted;
        target.choices = clean.choices;
        if (patch.col !== undefined) {
          target.col = Math.max(0, Math.min((map.cols || 20) - 1, Math.round(Number(patch.col))));
        }
        if (patch.row !== undefined) {
          target.row = Math.max(0, Math.min((map.rows || 14) - 1, Math.round(Number(patch.row))));
        }

        map.markModified('crewpoints');
        await map.save();
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT UPDATE error:', error);
      }
    });
  });

  // 7. GM ลากย้ายตำแหน่งประกายแสงบนแผนที่
  socket.on(CREWPOINT_EVENTS.MOVE, async ({ roomCode, crewpointId, col, row } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !crewpointId) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;
        const target = (map.crewpoints || []).find((c) => c.id === crewpointId);
        if (!target) return;

        target.col = Math.max(0, Math.min((map.cols || 20) - 1, Math.round(Number(col))));
        target.row = Math.max(0, Math.min((map.rows || 14) - 1, Math.round(Number(row))));
        map.markModified('crewpoints');
        await map.save();
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT MOVE error:', error);
      }
    });
  });

  // 8. GM เปิด/ปิดการมองเห็น Crewpoint ให้ผู้เล่นแบบเรียลไทม์
  socket.on(CREWPOINT_EVENTS.TOGGLE_VISIBLE, async ({ roomCode, crewpointId, visible } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !crewpointId) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;
        const target = (map.crewpoints || []).find((c) => c.id === crewpointId);
        if (!target) return;

        target.visible = typeof visible === 'boolean' ? visible : !target.visible;
        map.markModified('crewpoints');
        await map.save();
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT TOGGLE_VISIBLE error:', error);
      }
    });
  });

  // 9. GM ลบ Crewpoint ออกจากฉาก
  socket.on(CREWPOINT_EVENTS.DELETE, async ({ roomCode, crewpointId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !crewpointId) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;
        map.crewpoints = (map.crewpoints || []).filter((c) => c.id !== crewpointId);
        map.markModified('crewpoints');
        await map.save();
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT DELETE error:', error);
      }
    });
  });

  // 10. GM รีเซ็ตสถานะขีดฆ่าและปลดล็อกทั้งหมดของจุดนี้
  socket.on(CREWPOINT_EVENTS.RESET_STATE, async ({ roomCode, crewpointId } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !socket.data?.isGM || !crewpointId) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;
        const target = (map.crewpoints || []).find((c) => c.id === crewpointId);
        if (!target) return;

        target.runtime = {
          sharedCompleted: {},
          personalCompleted: {},
          sharedUnlockedIds: [],
          personalUnlockedIds: {},
          overrideSceneText: '',
          history: [],
        };
        map.markModified('crewpoints');
        await map.save();
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT RESET_STATE error:', error);
      }
    });
  });

  // 11. ผู้เล่น (หรือ GM ทดสอบ) กดเลือกตัวเลือกภายใน Crewpoint
  socket.on(CREWPOINT_EVENTS.INTERACT, async ({ roomCode, crewpointId, choiceId, actorTokenId = '' } = {}) => {
    const code = normalizeCode(roomCode, socket);
    if (!code || !crewpointId || !choiceId) return;

    await withRoomLock(code, async () => {
      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const cp = (map.crewpoints || []).find((c) => c.id === crewpointId);
        if (!cp) return;
        if (!socket.data?.isGM && !cp.visible) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'จุดนี้ถูกซ่อนไว้ชั่วคราว' });
          return;
        }

        const choice = (cp.choices || []).find((ch) => ch.id === choiceId);
        if (!choice) return;

        const actorToken = findActorHeroToken(map.tokens || [], socket, actorTokenId);

        // เช็กระยะเข้าถึง (ถ้าตั้ง interactionRangeFt > 0 และไม่ใช่ GM)
        const reqRange = Number(cp.interactionRangeFt || 0);
        if (!socket.data?.isGM && reqRange > 0) {
          if (!actorToken) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: 'กรุณาส่งตัวละครลงกระดานและเดินเข้าใกล้ประกายแสงก่อนโต้ตอบ',
            });
            return;
          }
          const dist = getGridDistanceFt(
            Math.round(actorToken.col),
            Math.round(actorToken.row),
            Math.round(cp.col),
            Math.round(cp.row)
          );
          if (dist > reqRange) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
              message: `อยู่ไกลเกินไป! ต้องเดินเข้าใกล้ในระยะ ${reqRange} ช่อง (ปัจจุบันห่าง ${dist} ช่อง)`,
            });
            return;
          }
        }

        const charId = actorToken?.characterId || socket.data?.characterId || '';
        const [charStatsMap, roomItemTemplates] = await Promise.all([
          computeCharStatsMap(charId ? [charId] : []),
          ItemTemplate.find({ roomCode: code }).lean(),
        ]);

        const bundle = charId ? charStatsMap.get(charId) : null;
        const bp = bundle?.bp || (charId ? getCharacterBlueprint(charId) : null);
        const actorName = socket.data?.isGM && !actorToken
          ? 'GM'
          : actorToken?.name || bp?.nameTh || socket.data?.playerName || 'นักผจญภัย';
        const actorColor = actorToken?.color || bp?.color || '#FACC15';
        const actorKey = getActorKey(socket, actorToken);
        const skillMod = choice.actionType === 'dice' ? getModFromComputed(bundle?.computed, choice.skillId) : 0;

        const res = await executeCrewpointChoice({
          crewpoint: cp,
          choice,
          actorToken,
          actorName,
          actorColor,
          actorKey,
          skillMod,
          roomItemTemplates,
          mapDoors: map.doors || [],
          allCrewpoints: map.crewpoints || [],
        });

        if (res.error) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: res.error });
          return;
        }

        map.markModified('crewpoints');
        if (res.tokenChanged) map.markModified('tokens');
        if (res.doorChanged) map.markModified('doors');
        await map.save();

        // หากมีปลดล็อกข้ามกล่องที่อยู่คนละฉากในห้องเดียวกัน ให้ตามไปอัปเดตและซิงค์ฉากนั้นด้วย
        const allCrossUnlocked = [...(res.crossUnlockedNow || [])];
        if (Array.isArray(res.unresolvedCrossUnlocks) && res.unresolvedCrossUnlocks.length > 0) {
          const otherMaps = await MapScene.find({ roomCode: code, sceneId: { $ne: map.sceneId } });
          let pending = res.unresolvedCrossUnlocks;
          for (const otherMap of otherMaps) {
            if (pending.length === 0) break;
            const xRes = applyCrossUnlocksOnList(
              pending,
              res.unlockScope,
              actorKey,
              otherMap.crewpoints || [],
              ''
            );
            if (xRes.changed) {
              otherMap.markModified('crewpoints');
              await otherMap.save();
              await broadcastSceneCrewpoints(io, code, otherMap);
              allCrossUnlocked.push(...xRes.unlocked);
            }
            pending = xRes.unresolved;
          }
        }

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);

        // 1. กรณีทอยเต๋า -> ยิง DICE_RESULT, Overhead VFX และบันทึก Combat Log
        if (res.rollResult && res.skillMeta) {
          const rollOpt = resolveRollOption(res.skillMeta.id);
          const logEntry = createLogEntry({
            type: 'dice',
            actorName,
            actorColor,
            title: `✦ ${actorName} · ${cp.title}: ${choice.label}`,
            detail: `${res.rollResult.formula} → ${res.rollResult.breakdown} · ${res.tierInfo.label}`,
            total: res.rollResult.total,
            isNat20: Boolean(res.rollResult.isNat20),
            isNat1: Boolean(res.rollResult.isNat1),
          });

          io.to(code).emit(SOCKET_EVENTS.DICE_RESULT, {
            id: crypto.randomUUID(),
            ...res.rollResult,
            skillId: rollOpt.kind === 'skill' ? rollOpt.key : '',
            skillName: rollOpt.kind === 'skill' ? rollOpt.label : '',
            skillNameTh: rollOpt.kind === 'skill' ? rollOpt.labelTh : '',
            statKey: rollOpt.statKey,
            statColor: rollOpt.color,
            statSecondary: rollOpt.secondary,
            secret: false,
            label: `${res.skillMeta.name} (${res.skillMeta.th})`,
            actorName,
            actorColor,
            log: logEntry,
          });

          if (actorToken) {
            io.to(sceneChannel).emit(SOCKET_EVENTS.COMBAT_VFX, {
              id: crypto.randomUUID(),
              casterId: actorToken.id,
              color: rollOpt.color,
              style: 'none',
              sfx: res.rollResult.isNat20 ? 'nat20' : res.rollResult.isNat1 ? 'nat1' : 'dice',
              casterRoll: {
                base: res.rollResult.chosen ?? res.rollResult.total,
                rolls: res.rollResult.rolls || [],
                mode: res.rollResult.mode || 'normal',
                mod: res.rollResult.mod ?? 0,
                total: res.rollResult.total,
                statKey: rollOpt.statKey,
                statColor: rollOpt.color,
                skillId: rollOpt.kind === 'skill' ? rollOpt.key : '',
                isNat20: Boolean(res.rollResult.isNat20),
                isNat1: Boolean(res.rollResult.isNat1),
                auto: false,
                outcome: res.rollResult.isNat20 ? 'crit' : res.rollResult.isNat1 ? 'fumble' : null,
              },
              targets:
                res.hpDelta !== 0
                  ? [
                      {
                        tokenId: actorToken.id,
                        text: res.hpDelta < 0 ? `${res.hpDelta} HP` : `+${res.hpDelta} HP`,
                        color: res.hpDelta < 0 ? '#FB7185' : '#6EE7B7',
                        kind: res.hpDelta < 0 ? 'damage' : 'heal',
                      },
                    ]
                  : [],
            });
          }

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
            console.error('CREWPOINT log save warning:', logErr);
          }
        } else if (res.hpDelta !== 0 && actorToken) {
          io.to(sceneChannel).emit(SOCKET_EVENTS.COMBAT_VFX, {
            id: crypto.randomUUID(),
            casterId: actorToken.id,
            color: res.hpDelta < 0 ? '#FB7185' : '#6EE7B7',
            style: 'none',
            sfx: res.hpDelta < 0 ? 'hit' : 'heal',
            casterRoll: null,
            targets: [
              {
                tokenId: actorToken.id,
                text: res.hpDelta < 0 ? `${res.hpDelta} HP` : `+${res.hpDelta} HP`,
                color: res.hpDelta < 0 ? '#FB7185' : '#6EE7B7',
                kind: res.hpDelta < 0 ? 'damage' : 'heal',
              },
            ],
          });
        }

        // 2. แจ้ง Loot Feed & อัปเดตโทเคนเมื่อได้รับ/เสียของ เงิน หรือ HP
        if (res.tokenChanged) {
          io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_UPDATE, {
            tokens: map.tokens,
            zones: map.zones || [],
          });

          const rewardParts = [];
          for (const it of res.grantedItems) {
            rewardParts.push(`${it.name} ×${it.addedQty}`);
          }
          if (res.goldDelta > 0) rewardParts.push(`+${res.goldDelta} ${CURRENCY.short}`);
          if (res.goldDelta < 0) rewardParts.push(`${res.goldDelta} ${CURRENCY.short}`);
          if (res.consumedItem) rewardParts.push(`เสีย ${res.consumedItem.name} ×${res.consumedItem.qty}`);

          if (rewardParts.length > 0) {
            io.to(code).emit(INVENTORY_EVENTS.LOOT_FEED, {
              id: crypto.randomUUID(),
              actorName,
              actorColor,
              text: `${actorName} · ${cp.title}: ${rewardParts.join(', ')}`,
              createdAt: Date.now(),
            });
          }
        }

        if (res.doorChanged) {
          io.to(sceneChannel).emit(SOCKET_EVENTS.MAP_STATE, map.toObject());
        }

        // 3. สรุปผลรางวัล/เหตุการณ์ + ส่ง VN ให้ผู้เล่น (เฉพาะเมื่อมี narrativeText) + ส่งบทพูด NPC ให้หน้าจอ GM เท่านั้น
        const rewardNotes = [];
        for (const it of res.grantedItems) rewardNotes.push(`🎒 ได้รับ ${it.name} ×${it.addedQty}`);
        if (res.goldDelta > 0) rewardNotes.push(`🪙 ได้รับ +${res.goldDelta} ${CURRENCY.nameTh}`);
        if (res.goldDelta < 0) rewardNotes.push(`🪙 จ่าย ${Math.abs(res.goldDelta)} ${CURRENCY.nameTh}`);
        if (res.consumedItem) rewardNotes.push(`💔 สูญเสีย ${res.consumedItem.name} ×${res.consumedItem.qty}`);
        if (res.hpDelta < 0) rewardNotes.push(`🩸 เสียพลังชีวิต ${res.hpDelta} HP`);
        if (res.hpDelta > 0) rewardNotes.push(`💚 ฟื้นฟูพลังชีวิต +${res.hpDelta} HP`);
        if (res.openedDoor) rewardNotes.push(`🚪 ปลดล็อกประตู "${res.openedDoor.label}"`);
        if (res.revealedCrewpoint) rewardNotes.push(`✨ ค้นพบจุดประกายแสงใหม่: ${res.revealedCrewpoint.title}`);
        for (const cu of allCrossUnlocked) {
          if (cu.crewpointVisible) {
            rewardNotes.push(`🔓 ปลดล็อกทางเลือกใหม่ที่ "${cu.crewpointTitle}"`);
          }
        }

        if (res.shouldSendPlayerVn) {
          const isPlayerSpeech = Boolean(res.gmScript);
          const lines = parseDialogueScript(res.narrativeText);
          socket.emit(EVENT_CHOICE_EVENTS.PRIVATE_DIALOGUE, {
            id: `cp_vn_${crypto.randomUUID()}`,
            isPrivate: true,
            isPlayerSpeech,
            isNarrator: !isPlayerSpeech,
            crewpointReturnId: cp.id,
            speakerName: isPlayerSpeech
              ? actorName
              : res.skillMeta
                ? `${cp.title} · ${res.skillMeta.name}`
                : `${cp.title}`,
            speakerTitle: isPlayerSpeech
              ? cp.title
              : res.rollResult
                ? `${actorName} ทอยได้ ${res.rollResult.total}`
                : choice.label,
            hidePortrait: true,
            speakerIcon: '',
            speakerColor: '#E2E8F0',
            tier: res.tierInfo?.tier || '',
            privateBadge: '',
            privateContext: rewardNotes.join('  ·  '),
            rollBreakdown: res.rollResult ? `${res.rollResult.formula} → ${res.rollResult.breakdown}` : '',
            lines: lines.length > 0 ? lines : [res.narrativeText],
            index: 0,
            forceReveal: false,
            revealNonce: 0,
          });
        }

        if (res.gmScript) {
          const gmCuePayload = {
            id: `gm_cue_${crypto.randomUUID()}`,
            crewpointId: cp.id,
            crewpointTitle: cp.title,
            choiceId: choice.id,
            choiceLabel: choice.label,
            actorName,
            actorColor,
            gmSpeakerName: res.gmSpeakerName,
            gmScript: res.gmScript,
            rollTotal: res.rollResult?.total ?? null,
            rollBreakdown: res.rollResult ? `${res.rollResult.formula} → ${res.rollResult.breakdown}` : '',
            tierLabel: res.tierInfo?.label || '',
            tierColor: res.tierInfo?.color || '#FDE68A',
            rewardNotes,
            playerSawVn: Boolean(res.shouldSendPlayerVn),
            createdAt: Date.now(),
          };
          const [roomSockets, sceneSockets] = await Promise.all([
            io.in(code).fetchSockets(),
            io.in(sceneChannel).fetchSockets(),
          ]);
          const gmRecipients = new Map();
          for (const rs of [...roomSockets, ...sceneSockets]) {
            if (rs.data?.isGM) gmRecipients.set(rs.id, rs);
          }
          if (socket.data?.isGM) gmRecipients.set(socket.id, socket);
          for (const gmSock of gmRecipients.values()) {
            gmSock.emit(CREWPOINT_EVENTS.GM_SCRIPT_CUE, gmCuePayload);
          }
        }

        // 4. ซิงค์สถานะ Crewpoint (ขีดฆ่า + ตัวเลือกที่เพิ่งปลดล็อก) ให้ทั้งห้อง
        await broadcastSceneCrewpoints(io, code, map);
      } catch (error) {
        console.error('CREWPOINT INTERACT error:', error);
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่สามารถโต้ตอบกับจุดนี้ได้' });
      }
    });
  });
}
