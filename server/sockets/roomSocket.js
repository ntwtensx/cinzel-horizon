import crypto from 'node:crypto';
import { SOCKET_EVENTS } from '../../shared/socketEvents.js';
import { Room } from '../models/Room.js';
import { MapScene } from '../models/MapScene.js';

// ตัวละครเริ่มต้นเมื่อเปิดห้องใหม่ เพื่อให้กระดานมีชีวิตพร้อมลองลากทันที
function createStarterTokens() {
  return [
    {
      id: crypto.randomUUID(),
      name: 'อัศวินแสงเทียน',
      role: 'hero',
      icon: '⚔️',
      color: '#F2C679',
      col: 4,
      row: 5,
      hp: 28,
      maxHp: 28,
      ac: 16,
      speedFt: 30,
    },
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
      speedFt: 30,
    },
    {
      id: crypto.randomUUID(),
      name: 'สไลม์เงาจันทร์',
      role: 'monster',
      icon: '👾',
      color: '#FB7185',
      col: 11,
      row: 6,
      hp: 18,
      maxHp: 18,
      ac: 12,
      speedFt: 25,
    },
  ];
}

export function registerRoomSocket(io, socket, context) {
  const { roomPlayers } = context;

  socket.on(SOCKET_EVENTS.ROOM_JOIN, async ({ roomCode, playerName, isGM = false }) => {
    try {
      const code = String(roomCode || '').trim().toUpperCase();
      const name = String(playerName || 'นักผจญภัย').trim().slice(0, 24);

      if (!code || code.length < 3) {
        socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'กรุณากรอกรหัสห้องอย่างน้อย 3 ตัวอักษร' });
        return;
      }

      // 1. ค้นหาหรือสร้างห้อง + กระดานเริ่มต้นอัตโนมัติ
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

      // 2. ผูก Socket เข้าห้องและบันทึกชื่อผู้เล่นใน RAM
      socket.join(code);
      socket.data.roomCode = code;
      socket.data.playerName = name;
      socket.data.isGM = Boolean(isGM);

      if (!roomPlayers.has(code)) {
        roomPlayers.set(code, new Map());
      }
      roomPlayers.get(code).set(socket.id, {
        socketId: socket.id,
        playerName: name,
        isGM: Boolean(isGM),
      });

      const players = Array.from(roomPlayers.get(code).values());

      // 3. ส่งสถานะห้องให้คนเพิ่งเข้า และแจ้งรายชื่อผู้เล่นให้ทุกคนในห้อง
      socket.emit(SOCKET_EVENTS.ROOM_STATE, { room, map, players });
      io.to(code).emit(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, players);
    } catch (error) {
      console.error('ROOM_JOIN error:', error);
      socket.emit(SOCKET_EVENTS.ROOM_ERROR, { message: 'ไม่สามารถเข้าห้องได้ กรุณาลองใหม่' });
    }
  });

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