import crypto from 'node:crypto';
import { BOARD_CONFIG } from '../../shared/gameRules.js';
import {
  getMapPreset,
  getSceneSocketRoom,
  resolveSceneLocationIcon,
  tileKey,
} from '../../shared/mapPresets.js';
import { buildMovementBlockedSet } from '../../shared/visionEngine.js';
import { MapScene } from '../models/MapScene.js';

export function createStarterTokens() {
  return [
    {
      id: crypto.randomUUID(),
      name: 'แม่ค้าโคมไฟ',
      role: 'npc',
      icon: '🏮',
      color: '#6EE7B7',
      col: 7,
      row: 4,
      hp: 12,
      maxHp: 12,
      ac: 10,
      speedFt: 5,
      dexMod: 0,
      lightRadiusFt: 3,
      lightColor: '#F59E0B',
    },
    {
      id: crypto.randomUUID(),
      name: 'สไลม์เงาจันทร์',
      role: 'monster',
      icon: '👾',
      color: '#FB7185',
      col: 11,
      row: 6,
      hp: 22,
      maxHp: 22,
      ac: 12,
      speedFt: 5,
      dexMod: 1,
    },
  ];
}

// แปลงข้อมูลฉากเป็นรายการสั้นๆ (ไม่ดึงภาพ backgroundUrl WebP เพื่อประหยัด RAM และเน็ตมือถือ)
export function toSceneSummary(doc) {
  const preset = getMapPreset(doc.presetId);
  const tokens = doc.tokens || [];
  let heroCount = 0;
  let npcCount = 0;
  let monsterCount = 0;

  for (const tok of tokens) {
    if (tok.role === 'hero') heroCount += 1;
    else if (tok.role === 'npc') npcCount += 1;
    else if (tok.role === 'monster') monsterCount += 1;
  }

  return {
    sceneId: doc.sceneId,
    name: doc.name || preset.nameTh,
    presetId: preset.id,
    icon: preset.icon,
    locationIcon: resolveSceneLocationIcon(doc.locationIcon, preset.id),
    cols: Number(doc.cols || BOARD_CONFIG.DEFAULT_COLS),
    rows: Number(doc.rows || BOARD_CONFIG.DEFAULT_ROWS),
    isActive: Boolean(doc.isActive),
    order: Number(doc.order || 0),
    hasBackground: Boolean(doc.hasBackground || doc.backgroundUrl),
    fogEnabled: Boolean(doc.fogEnabled),
    visionMode: doc.visionMode || 'manual',
    ambientLight: doc.ambientLight || 'bright',
    doorCount: (doc.doors || []).length,
    spawnPoint: {
      col: Number(doc.spawnPoint?.col ?? 3),
      row: Number(doc.spawnPoint?.row ?? 5),
    },
    portalCount: (doc.portals || []).length,
    heroCount,
    npcCount,
    monsterCount,
  };
}

// ตรวจสอบและอัปเกรดฉากเดิมในห้องให้อัตโนมัติ (รองรับห้องที่สร้างก่อน Patch 3.15/3.16)
export async function ensureRoomScenes(roomCode) {
  const code = String(roomCode || '').trim().toUpperCase();
  let docs = await MapScene.find({ roomCode: code }).sort({ order: 1, createdAt: 1 });

  if (docs.length === 0) {
    const starter = await MapScene.create({
      roomCode: code,
      sceneId: crypto.randomUUID(),
      isActive: true,
      order: 0,
      spawnPoint: { col: 3, row: 5 },
      tokens: createStarterTokens(),
    });
    return {
      activeScene: starter.toObject(),
      scenes: [toSceneSummary(starter)],
    };
  }

  let activeIdx = docs.findIndex((d) => d.isActive);
  if (activeIdx === -1) activeIdx = 0;

  const saves = [];
  for (let i = 0; i < docs.length; i++) {
    const doc = docs[i];
    let dirty = false;

    if (!doc.sceneId) {
      doc.sceneId = crypto.randomUUID();
      dirty = true;
    }
    const shouldBeActive = i === activeIdx;
    if (Boolean(doc.isActive) !== shouldBeActive) {
      doc.isActive = shouldBeActive;
      dirty = true;
    }
    if (!doc.spawnPoint || doc.spawnPoint.col === undefined || doc.spawnPoint.row === undefined) {
      doc.spawnPoint = {
        col: Math.min(3, Math.max(0, (doc.cols || BOARD_CONFIG.DEFAULT_COLS) - 1)),
        row: Math.min(5, Math.max(0, (doc.rows || BOARD_CONFIG.DEFAULT_ROWS) - 1)),
      };
      dirty = true;
    }
    const nextHasBg = Boolean(doc.backgroundUrl);
    if (Boolean(doc.hasBackground) !== nextHasBg) {
      doc.hasBackground = nextHasBg;
      dirty = true;
    }
    if (dirty) {
      saves.push(doc.save());
    }
  }
  if (saves.length > 0) {
    await Promise.all(saves);
  }

  const activeDoc = docs[activeIdx];
  return {
    activeScene: activeDoc.toObject(),
    scenes: docs.map(toSceneSummary),
  };
}

// ดึงรายชื่อฉากทั้งหมดในห้องแบบเบาสุดๆ (Projection ตัด backgroundUrl และ exploredTiles ออก)
export async function getSceneSummaries(roomCode) {
  const code = String(roomCode || '').trim().toUpperCase();
  const rows = await MapScene.find(
    { roomCode: code },
    {
      sceneId: 1,
      name: 1,
      presetId: 1,
      locationIcon: 1,
      cols: 1,
      rows: 1,
      isActive: 1,
      order: 1,
      hasBackground: 1,
      fogEnabled: 1,
      visionMode: 1,
      ambientLight: 1,
      doors: 1,
      spawnPoint: 1,
      portals: 1,
      'tokens.role': 1,
    }
  )
    .sort({ order: 1, createdAt: 1 })
    .lean();

  return rows.map(toSceneSummary);
}

export async function getActiveSceneDoc(roomCode) {
  const code = String(roomCode || '').trim().toUpperCase();
  let doc = await MapScene.findOne({ roomCode: code, isActive: true });
  if (!doc) {
    doc = await MapScene.findOne({ roomCode: code }).sort({ order: 1, createdAt: 1 });
    if (doc) {
      if (!doc.sceneId) doc.sceneId = crypto.randomUUID();
      doc.isActive = true;
      await doc.save();
    }
  }
  return doc;
}

export async function getActiveSceneLean(roomCode) {
  const code = String(roomCode || '').trim().toUpperCase();
  let doc = await MapScene.findOne({ roomCode: code, isActive: true }).lean();
  if (!doc) {
    doc = await MapScene.findOne({ roomCode: code }).sort({ order: 1, createdAt: 1 }).lean();
  }
  return doc;
}

export async function getTargetSceneForSocket(socket, roomCode) {
  const code = String(roomCode || socket?.data?.roomCode || '').trim().toUpperCase();
  if (!code) return null;

  if (socket?.data?.isGM && socket.data.viewingSceneId) {
    const viewing = await MapScene.findOne({
      roomCode: code,
      sceneId: socket.data.viewingSceneId,
    });
    if (viewing) return viewing;
  }

  return getActiveSceneDoc(code);
}

export function joinSocketToSceneRoom(socket, roomCode, sceneId) {
  const code = String(roomCode || '').trim().toUpperCase();
  const prefix = `scene:${code}:`;
  for (const roomName of socket.rooms) {
    if (roomName.startsWith(prefix)) {
      socket.leave(roomName);
    }
  }
  const targetRoom = getSceneSocketRoom(code, sceneId);
  socket.join(targetRoom);
  socket.data.viewingSceneId = sceneId;
  return targetRoom;
}

// หาช่องว่างที่ใกล้จุดทางเข้า (Spawn Point) ที่สุด โดยหลบกำแพง, สิ่งกีดขวางเตี้ย, ประตูปิด และโทเคนอื่น
export function findFreeSpawnTile(scene, occupiedSet = new Set(), preferredCol, preferredRow) {
  const cols = Number(scene?.cols || BOARD_CONFIG.DEFAULT_COLS);
  const rows = Number(scene?.rows || BOARD_CONFIG.DEFAULT_ROWS);
  const blocked = buildMovementBlockedSet(scene);

  const originCol = Math.max(
    0,
    Math.min(cols - 1, Math.round(Number(preferredCol ?? scene?.spawnPoint?.col ?? 3)))
  );
  const originRow = Math.max(
    0,
    Math.min(rows - 1, Math.round(Number(preferredRow ?? scene?.spawnPoint?.row ?? 5)))
  );

  const maxRadius = Math.max(cols, rows);
  for (let r = 0; r <= maxRadius; r++) {
    for (let dr = -r; dr <= r; dr++) {
      for (let dc = -r; dc <= r; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== r) continue;
        const c = originCol + dc;
        const row = originRow + dr;
        if (c < 0 || c >= cols || row < 0 || row >= rows) continue;
        const key = tileKey(c, row);
        if (blocked.has(key) || occupiedSet.has(key)) continue;
        occupiedSet.add(key);
        return { col: c, row };
      }
    }
  }

  return { col: originCol, row: originRow };
}