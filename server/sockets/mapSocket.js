import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { BOARD_CONFIG, getGridDistanceFt } from '../../shared/gameRules.js';
import {
  MAP_LIMITS,
  MAP_PRESET_MAP,
  MAP_SCENE_EVENTS,
  SCENE_EVENTS,
  getSceneSocketRoom,
  isTileBlocked,
  parseTileKey,
  tileKey,
} from '../../shared/mapPresets.js';
import { MapScene } from '../models/MapScene.js';
import { CombatSession } from '../models/CombatSession.js';
import { rollD20 } from '../engines/diceEngine.js';
import { appendLogs, createLogEntry } from '../engines/combatEngine.js';
import {
  findFreeSpawnTile,
  getActiveSceneDoc,
  getSceneSummaries,
  getTargetSceneForSocket,
} from '../utils/sceneHelper.js';

const movingTokenLocks = new Set();

function isTokenOwnedBySocket(token, socket) {
  if (socket.data.isGM) return true;
  if (!token) return false;
  if (socket.data.characterId && token.characterId) {
    return token.characterId === socket.data.characterId;
  }
  return Boolean(socket.data.playerName) && token.name === socket.data.playerName;
}

function validateBackgroundUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed) return { ok: true, value: '' };

  if (trimmed.startsWith('data:image/')) {
    if (trimmed.length > MAP_LIMITS.MAX_BG_DATA_URL_LENGTH) {
      return {
        ok: false,
        message: 'ขนาดไฟล์ภาพใหญ่เกินกำหนด กรุณาใช้ภาพ WebP/JPG ที่บีบอัดขนาดเล็กลง',
      };
    }
    return { ok: true, value: trimmed };
  }

  if (/^https?:\/\//i.test(trimmed)) {
    if (trimmed.length > 2048) {
      return { ok: false, message: 'ลิงก์รูปภาพยาวเกินไป' };
    }
    return { ok: true, value: trimmed };
  }

  return {
    ok: false,
    message: 'รองรับเฉพาะลิงก์ https:// หรือไฟล์ภาพที่อัปโหลดจากเครื่องเท่านั้น',
  };
}

function pruneOutOfBoundsKeys(tileKeys = [], cols, rows) {
  const next = new Set();
  for (const key of tileKeys || []) {
    const parsed = parseTileKey(key);
    if (!parsed) continue;
    if (parsed.col >= 0 && parsed.col < cols && parsed.row >= 0 && parsed.row < rows) {
      next.add(tileKey(parsed.col, parsed.row));
    }
  }
  return Array.from(next);
}

async function emitSceneListUpdate(io, code) {
  const [summaries, activeDoc] = await Promise.all([
    getSceneSummaries(code),
    getActiveSceneDoc(code),
  ]);
  io.to(code).emit(SCENE_EVENTS.LIST_UPDATE, {
    scenes: summaries,
    activeSceneId: activeDoc?.sceneId || '',
  });
}

export function registerMapSocket(io, socket) {
  // 1. ระหว่างลาก: ส่งพิกัดสดผ่าน RAM เฉพาะคนที่ดูฉากเดียวกัน
  socket.on(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, ({ roomCode, tokenId, x, y, characterId }) => {
    const code = roomCode || socket.data.roomCode;
    const sceneId = socket.data.viewingSceneId;
    if (!code || !tokenId || !sceneId) return;

    if (!socket.data.isGM && characterId && socket.data.characterId && characterId !== socket.data.characterId) {
      return;
    }

    socket.to(getSceneSocketRoom(code, sceneId)).emit(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, {
      tokenId,
      x,
      y,
    });
  });

  // 2. เมื่อปล่อยเมาส์วาง Token: ทำงานบนฉากที่กำลังดูอยู่ + กันเดินทับกำแพง (GM ในโหมดแอบจัดฉากขยับอิสระ)
  socket.on(
    SOCKET_EVENTS.TOKEN_MOVE_COMMIT,
    async ({ roomCode, tokenId, col, row, gmBypass = false }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || movingTokenLocks.has(tokenId)) return;

      const bypass = Boolean(socket.data.isGM && gmBypass);
      movingTokenLocks.add(tokenId);

      try {
        const sceneFilter =
          socket.data.isGM && socket.data.viewingSceneId
            ? { roomCode: code, sceneId: socket.data.viewingSceneId, 'tokens.id': tokenId }
            : { roomCode: code, isActive: true, 'tokens.id': tokenId };

        const [map, combat] = await Promise.all([
          MapScene.findOne(sceneFilter, {
            sceneId: 1,
            isActive: 1,
            cols: 1,
            rows: 1,
            blockedTiles: 1,
            tokens: { $elemMatch: { id: tokenId } },
          }).lean(),
          CombatSession.findOne({ roomCode: code }),
        ]);

        const existing = map?.tokens?.[0];
        if (!existing || !map?.sceneId) return;

        const sceneChannel = getSceneSocketRoom(code, map.sceneId);
        const maxCols = Number(map.cols || BOARD_CONFIG.DEFAULT_COLS);
        const maxRows = Number(map.rows || BOARD_CONFIG.DEFAULT_ROWS);

        const snapBack = (message) => {
          if (message) socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message });
          io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
            tokenId,
            col: existing.col,
            row: existing.row,
          });
        };

        if (!isTokenOwnedBySocket(existing, socket)) {
          return snapBack('คุณสามารถขยับได้เฉพาะตัวละครของตัวเองเท่านั้น');
        }

        const safeCol = Math.max(0, Math.min(maxCols - 1, Math.round(Number(col) || 0)));
        const safeRow = Math.max(0, Math.min(maxRows - 1, Math.round(Number(row) || 0)));
        const distFt = getGridDistanceFt(existing.col, existing.row, safeCol, safeRow);

        const isPrepMode = Boolean(socket.data.isGM && !map.isActive);

        // เช็กช่องสิ่งกีดขวาง/กำแพง (ยกเว้น GM เปิดโหมด Bypass หรือกำลังแอบจัดฉาก)
        if (!bypass && !isPrepMode && distFt > 0 && isTileBlocked(map.blockedTiles, safeCol, safeRow)) {
          return snapBack('🧱 ช่องนั้นเป็นสิ่งกีดขวาง/กำแพง ไม่สามารถเดินทับได้');
        }

        let updatedCombatState = null;
        const inCombatPhase =
          Boolean(map.isActive) &&
          (combat?.phase === 'active' || combat?.phase === 'rolling');

        if (!bypass && !isPrepMode && (!socket.data.isGM || inCombatPhase)) {
          if ((existing.hp ?? 0) <= 0) {
            return snapBack(`${existing.name} สิ้นชีพแล้ว ไม่สามารถเคลื่อนที่ได้`);
          }

          if (combat?.phase === 'rolling') {
            return snapBack('กรุณาทอยเต๋า Initiative ให้ครบก่อนเริ่มขยับตัวละคร');
          }

          const moveLock = (existing.statuses || []).find((s) => s.lockMove);
          if (moveLock) {
            return snapBack(
              `⛓️ ${existing.name} ติด "${moveLock.label}" ขยับไม่ได้!${socket.data.isGM ? ' (ทอยสลัดหลุด หรือเปิดปุ่ม Bypass)' : ' กดปุ่มสลัดให้หลุดก่อน'}`
            );
          }

          if (combat?.phase === 'active' && existing.role !== 'npc') {
            const activeEntry = combat.order?.[combat.turnIndex];
            if (!activeEntry || activeEntry.tokenId !== existing.id) {
              return snapBack(
                socket.data.isGM
                  ? `ยังไม่ถึงเทิร์นของ ${existing.name} (เปิดปุ่ม "จัดฉาก Bypass" หากต้องการย้ายนอกเทิร์น)`
                  : 'ยังไม่ถึงเทิร์นของคุณ ไม่สามารถเคลื่อนที่ได้'
              );
            }

            if (distFt > 0) {
              const moveLeft = Number(
                activeEntry.movementLeftFt ?? existing.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT
              );
              if (distFt > moveLeft) {
                return snapBack(
                  `👣 ${existing.name} ระยะเดินไม่พอ! เหลืออีก ${moveLeft} ft ในเทิร์นนี้ (พยายามเดิน ${distFt} ft)`
                );
              }

              activeEntry.movementLeftFt = Math.max(0, moveLeft - distFt);
              combat.markModified('order');
              await combat.save();
              updatedCombatState = combat.toObject();
            }
          }
        }

        await MapScene.updateOne(
          { roomCode: code, sceneId: map.sceneId, 'tokens.id': tokenId },
          { $set: { 'tokens.$.col': safeCol, 'tokens.$.row': safeRow } }
        );

        io.to(sceneChannel).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
          tokenId,
          col: safeCol,
          row: safeRow,
        });

        if (updatedCombatState) {
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, updatedCombatState);
        }
      } catch (error) {
        console.error('TOKEN_MOVE_COMMIT error:', error);
      } finally {
        movingTokenLocks.delete(tokenId);
      }
    }
  );

  // 3. เพิ่มโทเคนลงฉากที่กำลังดูอยู่ (ฮีโร่ลงฉากหลัก / NPC และมอนสเตอร์ลงฉากที่ GM กำลังจัด)
  socket.on(SOCKET_EVENTS.TOKEN_ADD, async ({ roomCode, token }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !token?.name) return;

    if (!socket.data.isGM && token.characterId !== socket.data.characterId) {
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
        message: 'คุณสามารถส่งลงกระดานได้เฉพาะตัวละครของตัวเอง',
      });
      return;
    }

    try {
      const targetScene = socket.data.isGM
        ? await getTargetSceneForSocket(socket, code)
        : await getActiveSceneDoc(code);
      if (!targetScene) return;

      if (
        token.characterId &&
        (targetScene.tokens || []).some((t) => t.characterId === token.characterId)
      ) {
        return;
      }

      const occupied = new Set(
        (targetScene.tokens || []).map((t) => tileKey(t.col, t.row))
      );
      const isHeroDeploy = token.role === 'hero' && !socket.data.isGM;
      const slot = findFreeSpawnTile(
        targetScene,
        occupied,
        isHeroDeploy ? targetScene.spawnPoint?.col : token.col,
        isHeroDeploy ? targetScene.spawnPoint?.row : token.row
      );

      const maxHp = Number(token.maxHp ?? token.hp ?? 20);
      const maxEnergy = Number(token.maxEnergy ?? token.energy ?? 6);
      const speedFt = Number(token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);

      const newToken = {
        id: crypto.randomUUID(),
        characterId: String(token.characterId || ''),
        name: String(token.name).trim().slice(0, 32),
        role: ['hero', 'monster', 'npc'].includes(token.role) ? token.role : 'hero',
        icon: token.icon || '✨',
        color: token.color || '#A78BFA',
        col: slot.col,
        row: slot.row,
        hp: Number(token.hp ?? maxHp),
        maxHp,
        ac: Number(token.ac ?? 12),
        speedFt,
        dexMod: Number(token.dexMod ?? 1),
        energy: Number(token.energy ?? maxEnergy),
        maxEnergy,
        burstGauge: Number(token.burstGauge ?? 0),
        shield: 0,
        shieldCharges: 0,
        statuses: [],
        usesRemaining: token.usesRemaining || {},
        ownerName: socket.data.playerName || '',
      };

      await MapScene.updateOne(
        { roomCode: code, sceneId: targetScene.sceneId },
        { $push: { tokens: newToken } }
      );
      io.to(getSceneSocketRoom(code, targetScene.sceneId)).emit(
        SOCKET_EVENTS.TOKEN_ADD,
        newToken
      );

      // ซิงค์เข้าคิว Initiative เฉพาะเมื่อเสกลงในฉากหลักที่กำลังต่อสู้ (ไม่ยุ่งกับคิวถ้า GM แอบเตรียมฉากอื่น)
      if (targetScene.isActive && newToken.role !== 'npc' && newToken.hp > 0) {
        const combat = await CombatSession.findOne({ roomCode: code });
        if (combat && combat.phase === 'rolling') {
          combat.order.push({
            tokenId: newToken.id,
            characterId: newToken.characterId,
            name: newToken.name,
            icon: newToken.icon,
            color: newToken.color,
            role: newToken.role,
            rolled: false,
            roll: 0,
            dexMod: newToken.dexMod,
            total: 0,
            actionUsed: false,
            reactionUsed: false,
            movementLeftFt: speedFt,
            maxMovementFt: speedFt,
          });
          combat.markModified('order');
          await combat.save();
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
        } else if (combat && combat.phase === 'active') {
          const r = rollD20({ mod: newToken.dexMod });
          const newEntry = {
            tokenId: newToken.id,
            characterId: newToken.characterId,
            name: newToken.name,
            icon: newToken.icon,
            color: newToken.color,
            role: newToken.role,
            rolled: true,
            roll: r.chosen,
            dexMod: newToken.dexMod,
            total: r.total,
            actionUsed: false,
            reactionUsed: false,
            movementLeftFt: speedFt,
            maxMovementFt: speedFt,
          };

          let insertIdx = combat.order.findIndex(
            (o) =>
              newEntry.total > o.total ||
              (newEntry.total === o.total && newEntry.dexMod > o.dexMod)
          );
          if (insertIdx === -1) insertIdx = combat.order.length;

          combat.order.splice(insertIdx, 0, newEntry);
          if (insertIdx <= combat.turnIndex) {
            combat.turnIndex += 1;
          }

          appendLogs(
            combat,
            createLogEntry({
              type: 'turn',
              actorName: newToken.name,
              actorColor: newToken.color,
              title: `⚡ ${newToken.icon} ${newToken.name} เข้าสู่สนามรบกลางศึก!`,
              detail: `ทอย Initiative อัตโนมัติได้ ${r.breakdown}`,
              total: r.total,
            })
          );

          combat.markModified('order');
          combat.markModified('logs');
          await combat.save();
          io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
        }
      }

      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('TOKEN_ADD error:', error);
    }
  });

  // 4. ลบโทเคนออกจากฉากที่ GM กำลังดูอยู่ (+ ถอดออกจากคิว Initiative หากเป็นฉากหลัก)
  socket.on(SOCKET_EVENTS.TOKEN_DELETE, async ({ roomCode, tokenId }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId || !socket.data.isGM) return;

    try {
      const targetScene = await getTargetSceneForSocket(socket, code);
      if (!targetScene) return;

      await MapScene.updateOne(
        { roomCode: code, sceneId: targetScene.sceneId },
        { $pull: { tokens: { id: tokenId } } }
      );
      io.to(getSceneSocketRoom(code, targetScene.sceneId)).emit(
        SOCKET_EVENTS.TOKEN_DELETE,
        { tokenId }
      );

      if (targetScene.isActive) {
        const combat = await CombatSession.findOne({ roomCode: code });
        if (combat && combat.phase !== 'idle') {
          const removedIdx = combat.order.findIndex((o) => o.tokenId === tokenId);
          if (removedIdx !== -1) {
            combat.order.splice(removedIdx, 1);
            if (combat.order.length === 0) {
              combat.phase = 'idle';
              combat.active = false;
              combat.turnIndex = 0;
            } else {
              if (removedIdx < combat.turnIndex) {
                combat.turnIndex = Math.max(0, combat.turnIndex - 1);
              } else if (combat.turnIndex >= combat.order.length) {
                combat.turnIndex = 0;
              }
            }
            combat.markModified('order');
            await combat.save();
            io.to(code).emit(SOCKET_EVENTS.COMBAT_STATE, combat.toObject());
          }
        }
      }

      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('TOKEN_DELETE error:', error);
    }
  });

  // 5. ปักหมุดแสงบนแผนที่ (เห็นเฉพาะคนที่ดูฉากเดียวกัน)
  socket.on(SOCKET_EVENTS.MAP_PING, ({ roomCode, x, y, color }) => {
    const code = roomCode || socket.data.roomCode;
    const sceneId = socket.data.viewingSceneId;
    if (!code || !sceneId) return;

    io.to(getSceneSocketRoom(code, sceneId)).emit(SOCKET_EVENTS.MAP_PING, {
      id: crypto.randomUUID(),
      x,
      y,
      color: color || '#F2C679',
      playerName: socket.data.playerName || 'ผู้เล่น',
    });
  });

  // 6. GM อัปเดตการตั้งค่าฉากที่กำลังดูอยู่ (ชื่อ, พรีเซ็ต, ภาพพื้นหลัง WebP/URL, ขนาดตาราง, เส้นกริด, หมอก)
  socket.on(
    MAP_SCENE_EVENTS.UPDATE_CONFIG,
    async ({
      roomCode,
      name,
      presetId,
      backgroundUrl,
      backgroundFit,
      backgroundOpacity,
      gridOpacity,
      gridColor,
      cols,
      rows,
      fogEnabled,
    } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !socket.data.isGM) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        if (backgroundUrl !== undefined) {
          const check = validateBackgroundUrl(backgroundUrl);
          if (!check.ok) {
            socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: check.message });
            return;
          }
          map.backgroundUrl = check.value;
          map.hasBackground = Boolean(check.value);
        }

        if (name !== undefined) {
          const cleanName = String(name).trim().slice(0, 60);
          if (cleanName) map.name = cleanName;
        }

        if (presetId !== undefined && MAP_PRESET_MAP[presetId]) {
          map.presetId = presetId;
        }

        if (['cover', 'stretch', 'contain'].includes(backgroundFit)) {
          map.backgroundFit = backgroundFit;
        }

        if (backgroundOpacity !== undefined && !Number.isNaN(Number(backgroundOpacity))) {
          map.backgroundOpacity = Math.max(0.15, Math.min(1, Number(backgroundOpacity)));
        }

        if (gridOpacity !== undefined && !Number.isNaN(Number(gridOpacity))) {
          map.gridOpacity = Math.max(0, Math.min(0.65, Number(gridOpacity)));
        }

        if (gridColor !== undefined && /^#[0-9a-fA-F]{3,8}$/.test(String(gridColor).trim())) {
          map.gridColor = String(gridColor).trim();
        }

        if (fogEnabled !== undefined) {
          map.fogEnabled = Boolean(fogEnabled);
        }

        let resized = false;
        if (cols !== undefined && !Number.isNaN(Number(cols))) {
          const nextCols = Math.max(
            MAP_LIMITS.MIN_COLS,
            Math.min(MAP_LIMITS.MAX_COLS, Math.round(Number(cols)))
          );
          if (nextCols !== map.cols) {
            map.cols = nextCols;
            resized = true;
          }
        }

        if (rows !== undefined && !Number.isNaN(Number(rows))) {
          const nextRows = Math.max(
            MAP_LIMITS.MIN_ROWS,
            Math.min(MAP_LIMITS.MAX_ROWS, Math.round(Number(rows)))
          );
          if (nextRows !== map.rows) {
            map.rows = nextRows;
            resized = true;
          }
        }

        if (resized) {
          let tokensClamped = false;
          for (const tok of map.tokens || []) {
            const clampedCol = Math.max(0, Math.min(map.cols - 1, tok.col));
            const clampedRow = Math.max(0, Math.min(map.rows - 1, tok.row));
            if (clampedCol !== tok.col || clampedRow !== tok.row) {
              tok.col = clampedCol;
              tok.row = clampedRow;
              tokensClamped = true;
            }
          }
          if (tokensClamped) map.markModified('tokens');

          map.spawnPoint = {
            col: Math.max(0, Math.min(map.cols - 1, Number(map.spawnPoint?.col ?? 3))),
            row: Math.max(0, Math.min(map.rows - 1, Number(map.spawnPoint?.row ?? 5))),
          };
          map.markModified('spawnPoint');

          if (Array.isArray(map.portals) && map.portals.length > 0) {
            for (const p of map.portals) {
              p.col = Math.max(0, Math.min(map.cols - 1, p.col));
              p.row = Math.max(0, Math.min(map.rows - 1, p.row));
            }
            map.markModified('portals');
          }

          map.blockedTiles = pruneOutOfBoundsKeys(map.blockedTiles, map.cols, map.rows);
          map.fogTiles = pruneOutOfBoundsKeys(map.fogTiles, map.cols, map.rows);
          map.markModified('blockedTiles');
          map.markModified('fogTiles');
        }

        await map.save();
        io.to(getSceneSocketRoom(code, map.sceneId)).emit(
          MAP_SCENE_EVENTS.STATE_UPDATE,
          map.toObject()
        );
        await emitSceneListUpdate(io, code);
      } catch (error) {
        console.error('MAP_UPDATE_CONFIG error:', error);
      }
    }
  );

  // 7. GM วาดหรือลบช่องกำแพง / ช่องหมอกบังตาบนฉากที่กำลังดูอยู่
  socket.on(
    MAP_SCENE_EVENTS.TOGGLE_TILES,
    async ({ roomCode, layer = 'wall', action = 'toggle', tiles = [] } = {}) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !socket.data.isGM || !Array.isArray(tiles) || tiles.length === 0) return;

      try {
        const map = await getTargetSceneForSocket(socket, code);
        if (!map) return;

        const field = layer === 'fog' ? 'fogTiles' : 'blockedTiles';
        const set = new Set(map[field] || []);

        for (const t of tiles.slice(0, 120)) {
          const c = Math.round(Number(t?.col));
          const r = Math.round(Number(t?.row));
          if (
            !Number.isFinite(c) ||
            !Number.isFinite(r) ||
            c < 0 ||
            c >= map.cols ||
            r < 0 ||
            r >= map.rows
          ) {
            continue;
          }
          const key = tileKey(c, r);
          if (action === 'add') {
            set.add(key);
          } else if (action === 'remove') {
            set.delete(key);
          } else if (set.has(key)) {
            set.delete(key);
          } else {
            set.add(key);
          }
        }

        map[field] = Array.from(set);
        if (layer === 'fog' && action === 'add' && !map.fogEnabled) {
          map.fogEnabled = true;
        }
        map.markModified(field);
        await map.save();

        io.to(getSceneSocketRoom(code, map.sceneId)).emit(
          MAP_SCENE_EVENTS.STATE_UPDATE,
          map.toObject()
        );
      } catch (error) {
        console.error('MAP_TOGGLE_TILES error:', error);
      }
    }
  );

  // 8. GM ปูหมอกบังตาเต็มทั้งกระดาน
  socket.on(MAP_SCENE_EVENTS.FOG_FILL_ALL, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      const allKeys = [];
      for (let c = 0; c < map.cols; c++) {
        for (let r = 0; r < map.rows; r++) {
          allKeys.push(tileKey(c, r));
        }
      }
      map.fogEnabled = true;
      map.fogTiles = allKeys;
      map.markModified('fogTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        MAP_SCENE_EVENTS.STATE_UPDATE,
        map.toObject()
      );
      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('MAP_FOG_FILL_ALL error:', error);
    }
  });

  // 9. GM ล้างหมอกบังตาทั้งหมด
  socket.on(MAP_SCENE_EVENTS.FOG_CLEAR_ALL, async ({ roomCode, disableFog = false } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.fogTiles = [];
      if (disableFog) map.fogEnabled = false;
      map.markModified('fogTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        MAP_SCENE_EVENTS.STATE_UPDATE,
        map.toObject()
      );
      await emitSceneListUpdate(io, code);
    } catch (error) {
      console.error('MAP_FOG_CLEAR_ALL error:', error);
    }
  });

  // 10. GM ล้างช่องสิ่งกีดขวาง/กำแพงทั้งหมด
  socket.on(MAP_SCENE_EVENTS.WALLS_CLEAR_ALL, async ({ roomCode } = {}) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !socket.data.isGM) return;

    try {
      const map = await getTargetSceneForSocket(socket, code);
      if (!map) return;

      map.blockedTiles = [];
      map.markModified('blockedTiles');
      await map.save();

      io.to(getSceneSocketRoom(code, map.sceneId)).emit(
        MAP_SCENE_EVENTS.STATE_UPDATE,
        map.toObject()
      );
    } catch (error) {
      console.error('MAP_WALLS_CLEAR_ALL error:', error);
    }
  });
}