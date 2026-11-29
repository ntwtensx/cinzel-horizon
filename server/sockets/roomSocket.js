import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { Room } from '../models/Room.js';
import { MapScene } from '../models/MapScene.js';
import { CombatSession } from '../models/CombatSession.js';

function createStarterTokens() {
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

export function registerRoomSocket(io, socket, context) {
  const { roomPlayers } = context;

  socket.on(
    SOCKET_EVENTS.ROOM_JOIN,
    async ({ roomCode, playerName, isGM = false, characterId = '' }) => {
      try {
        const code = String(roomCode || '').trim().toUpperCase();
        const name = String(playerName || 'นักผจญภัย').trim().slice(0, 24);

        if (!code || code.length < 3) {
          socket.emit(SOCKET_EVENTS.ROOM_ERROR, {
            message: 'กรุณากรอกรหัสห้องอย่างน้อย 3 ตัวอักษร',
          });
          return;
        }

        let room = await Room.findOne({ code }).lean();
        if (!room) {
          room = (await Room.create({ code })).toObject();
        }

        let map = await MapScene.findOne({ roomCode: code }).lean();
        if (!map) {
          map = (
            await MapScene.create({
              roomCode: code,
              tokens: createStarterTokens(),
            })
          ).toObject();
        }

        let combat = await CombatSession.findOne({ roomCode: code }).lean();
        if (!combat) {
          combat = (await CombatSession.create({ roomCode: code })).toObject();
        }

        socket.join(code);
        socket.data.roomCode = code;
        socket.data.playerName = name;
        socket.data.isGM = Boolean(isGM);
        socket.data.characterId = String(characterId || '');

        if (!roomPlayers.has(code)) {
          roomPlayers.set(code, new Map());
        }
        roomPlayers.get(code).set(socket.id, {
          socketId: socket.id,
          playerName: name,
          isGM: Boolean(isGM),
          characterId: socket.data.characterId,
        });

        const players = Array.from(roomPlayers.get(code).values());

        socket.emit(SOCKET_EVENTS.ROOM_STATE, { room, map, players, combat });
        io.to(code).emit(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, players);
      } catch (error) {
        console.error('ROOM_JOIN error:', error);
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่สามารถเข้าห้องได้ กรุณาลองใหม่' });
      }
    }
  );

  socket.on('disconnect', () => {
    const code = socket.data.roomCode;
    if (!code || !roomPlayers.has(code)) return;

    const playersMap = roomPlayers.get(code);
    playersMap.delete(socket.id);

    if (playersMap.size === 0) {
      roomPlayers.delete(code);
    } else {
      io.to(code).emit(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, Array.from(playersMap.values()));
    }
  });
}