import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { Room } from '../models/Room.js';
import { CombatSession } from '../models/CombatSession.js';
import { TokenPreset } from '../models/TokenPreset.js';
import {
  ensureRoomScenes,
  joinSocketToSceneRoom,
} from '../utils/sceneHelper.js';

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

        const [{ activeScene, scenes }, existingCombat, presets] = await Promise.all([
          ensureRoomScenes(code),
          CombatSession.findOne({ roomCode: code }).lean(),
          TokenPreset.find({ roomCode: code }).sort({ updatedAt: -1 }).lean(),
        ]);

        let combat = existingCombat;
        if (!combat) {
          combat = (await CombatSession.create({ roomCode: code })).toObject();
        }

        socket.join(code);
        joinSocketToSceneRoom(socket, code, activeScene.sceneId);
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

        socket.emit(SOCKET_EVENTS.ROOM_STATE, {
          room,
          map: activeScene,
          scenes,
          activeSceneId: activeScene.sceneId,
          presets,
          players,
          combat,
        });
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