import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { BOARD_CONFIG, getGridDistanceFt } from '../../shared/gameRules.js';
import { MapScene } from '../models/MapScene.js';
import { CombatSession } from '../models/CombatSession.js';
import { rollD20 } from '../engines/diceEngine.js';
import { appendLogs, createLogEntry } from '../engines/combatEngine.js';

const movingTokenLocks = new Set();

function isTokenOwnedBySocket(token, socket) {
  if (socket.data.isGM) return true;
  if (!token) return false;
  if (socket.data.characterId && token.characterId) {
    return token.characterId === socket.data.characterId;
  }
  return Boolean(socket.data.playerName) && token.name === socket.data.playerName;
}

export function registerMapSocket(io, socket) {
  // 1. ระหว่างลาก: ส่งพิกัดสดผ่าน RAM
  socket.on(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, ({ roomCode, tokenId, x, y, characterId }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId) return;

    if (!socket.data.isGM && characterId && socket.data.characterId && characterId !== socket.data.characterId) {
      return;
    }

    socket.to(code).emit(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, { tokenId, x, y });
  });

  // 2. เมื่อปล่อยเมาส์วาง Token: บังคับกติกาทั้งผู้เล่นและ GM ในฉากต่อสู้ (ยกเว้นเปิด gmBypass)
  socket.on(
    SOCKET_EVENTS.TOKEN_MOVE_COMMIT,
    async ({ roomCode, tokenId, col, row, gmBypass = false }) => {
      const code = roomCode || socket.data.roomCode;
      if (!code || !tokenId || movingTokenLocks.has(tokenId)) return;

      const bypass = Boolean(socket.data.isGM && gmBypass);
      movingTokenLocks.add(tokenId);

      try {
        const [map, combat] = await Promise.all([
          MapScene.findOne({ roomCode: code, 'tokens.id': tokenId }, { 'tokens.$': 1 }).lean(),
          CombatSession.findOne({ roomCode: code }),
        ]);

        const existing = map?.tokens?.[0];
        if (!existing) return;

        const snapBack = (message) => {
          if (message) socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message });
          io.to(code).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
            tokenId,
            col: existing.col,
            row: existing.row,
          });
        };

        if (!isTokenOwnedBySocket(existing, socket)) {
          return snapBack('คุณสามารถขยับได้เฉพาะตัวละครของตัวเองเท่านั้น');
        }

        const safeCol = Math.max(0, Math.round(Number(col) || 0));
        const safeRow = Math.max(0, Math.round(Number(row) || 0));
        const distFt = getGridDistanceFt(existing.col, existing.row, safeCol, safeRow);

        let updatedCombatState = null;
        const inCombatPhase = combat?.phase === 'active' || combat?.phase === 'rolling';

        // นอกฉากต่อสู้ GM จัดฉากได้อิสระ แต่ในฉากต่อสู้จะบังคับกติกาจริง (เว้นเปิดปุ่ม Bypass)
        if (!bypass && (!socket.data.isGM || inCombatPhase)) {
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
          { roomCode: code, 'tokens.id': tokenId },
          { $set: { 'tokens.$.col': safeCol, 'tokens.$.row': safeRow } }
        );

        io.to(code).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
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

  // 3. เพิ่มโทเคนลงกระดาน + แทรกเข้าคิว Initiative อัตโนมัติหากกำลังต่อสู้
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
      if (token.characterId) {
        const dup = await MapScene.findOne({
          roomCode: code,
          'tokens.characterId': token.characterId,
        }).lean();
        if (dup) return;
      }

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
        col: Math.max(0, Number(token.col ?? 3)),
        row: Math.max(0, Number(token.row ?? 3)),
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

      await MapScene.updateOne({ roomCode: code }, { $push: { tokens: newToken } });
      io.to(code).emit(SOCKET_EVENTS.TOKEN_ADD, newToken);

      // ซิงค์เข้าคิว Initiative หากกำลังทอยเต๋าหรือสู้กันอยู่
      if (newToken.role !== 'npc' && newToken.hp > 0) {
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

          // หาตำแหน่งแทรกตามลำดับ Initiative โดยไม่ทำให้เจ้าของเทิร์นปัจจุบันเปลี่ยนคน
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
    } catch (error) {
      console.error('TOKEN_ADD error:', error);
    }
  });

  // 4. ลบโทเคนออกจากกระดาน (เฉพาะ GM) + ถอดออกจากคิว Initiative ทันทีไม่ให้เหลือชื่อผี
  socket.on(SOCKET_EVENTS.TOKEN_DELETE, async ({ roomCode, tokenId }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId || !socket.data.isGM) return;

    try {
      await MapScene.updateOne({ roomCode: code }, { $pull: { tokens: { id: tokenId } } });
      io.to(code).emit(SOCKET_EVENTS.TOKEN_DELETE, { tokenId });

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
    } catch (error) {
      console.error('TOKEN_DELETE error:', error);
    }
  });

  // 5. ปักหมุดแสงบนแผนที่
  socket.on(SOCKET_EVENTS.MAP_PING, ({ roomCode, x, y, color }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code) return;

    io.to(code).emit(SOCKET_EVENTS.MAP_PING, {
      id: crypto.randomUUID(),
      x,
      y,
      color: color || '#F2C679',
      playerName: socket.data.playerName || 'ผู้เล่น',
    });
  });
}