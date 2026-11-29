import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { BOARD_CONFIG } from '../../shared/gameRules.js';
import { MapScene } from '../models/MapScene.js';

export function registerMapSocket(io, socket) {
  // 1. ระหว่างลาก: ส่งต่อพิกัดสดผ่าน RAM ล้วนๆ ไม่แตะ MongoDB
  socket.on(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, ({ roomCode, tokenId, x, y }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId) return;

    socket.to(code).emit(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, { tokenId, x, y });
  });

  // 2. เมื่อปล่อยเมาส์วาง Token: ตรวจสถานะล็อกขา ก่อนบันทึกลง MongoDB
  socket.on(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, async ({ roomCode, tokenId, col, row }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId) return;

    try {
      const map = await MapScene.findOne(
        { roomCode: code, 'tokens.id': tokenId },
        { 'tokens.$': 1 }
      ).lean();

      const existing = map?.tokens?.[0];
      if (!existing) return;

      // หากติดเถาวัลย์พันธนาการ / อัสนีจองจำ / มึนงง ห้ามผู้เล่นลากขยับ (ยกเว้น GM)
      const moveLock = (existing.statuses || []).find((s) => s.lockMove);
      if (moveLock && !socket.data.isGM) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
          message: `⛓️ ${existing.name} ติด "${moveLock.label}" ขยับไม่ได้! กดปุ่มสลัดให้หลุดก่อน`,
        });
        // ดีดตำแหน่งบนหน้าจอกลับช่องเดิมทันที
        io.to(code).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
          tokenId,
          col: existing.col,
          row: existing.row,
        });
        return;
      }

      const safeCol = Math.max(0, Math.round(Number(col) || 0));
      const safeRow = Math.max(0, Math.round(Number(row) || 0));

      await MapScene.updateOne(
        { roomCode: code, 'tokens.id': tokenId },
        { $set: { 'tokens.$.col': safeCol, 'tokens.$.row': safeRow } }
      );

      io.to(code).emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, {
        tokenId,
        col: safeCol,
        row: safeRow,
      });
    } catch (error) {
      console.error('TOKEN_MOVE_COMMIT error:', error);
    }
  });

  // 3. เพิ่มตัวละครใหม่ลงกระดาน (รองรับ characterId, พลังงาน, เกจ Burst และ dexMod)
  socket.on(SOCKET_EVENTS.TOKEN_ADD, async ({ roomCode, token }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !token?.name) return;

    try {
      // กันส่งฮีโร่ตัวเดียวกันซ้ำลงกระดาน
      if (token.characterId) {
        const dup = await MapScene.findOne({
          roomCode: code,
          'tokens.characterId': token.characterId,
        }).lean();
        if (dup) return;
      }

      const maxHp = Number(token.maxHp ?? token.hp ?? 20);
      const maxEnergy = Number(token.maxEnergy ?? token.energy ?? 6);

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
        speedFt: Number(token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT),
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
    } catch (error) {
      console.error('TOKEN_ADD error:', error);
    }
  });

  // 4. ลบตัวละครออกจากกระดาน
  socket.on(SOCKET_EVENTS.TOKEN_DELETE, async ({ roomCode, tokenId }) => {
    const code = roomCode || socket.data.roomCode;
    if (!code || !tokenId) return;

    try {
      await MapScene.updateOne({ roomCode: code }, { $pull: { tokens: { id: tokenId } } });
      io.to(code).emit(SOCKET_EVENTS.TOKEN_DELETE, { tokenId });
    } catch (error) {
      console.error('TOKEN_DELETE error:', error);
    }
  });

  // 5. ปักหมุดแสงส่งสัญญาณบนแผนที่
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