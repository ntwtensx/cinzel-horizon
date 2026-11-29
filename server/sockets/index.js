import { registerRoomSocket } from './roomSocket.js';
import { registerMapSocket } from './mapSocket.js';
import { registerCombatSocket } from './combatSocket.js';

export function setupSockets(io) {
  // เก็บรายชื่อผู้เล่นที่ออนไลน์แยกตามห้องใน RAM
  const context = {
    roomPlayers: new Map(),
  };

  io.on('connection', (socket) => {
    registerRoomSocket(io, socket, context);
    registerMapSocket(io, socket, context);
    registerCombatSocket(io, socket, context);
  });
}