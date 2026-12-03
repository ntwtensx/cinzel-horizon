import { registerRoomSocket } from './roomSocket.js';
import { registerMapSocket } from './mapSocket.js';
import { registerSceneSocket } from './sceneSocket.js';
import { registerCombatSocket } from './combatSocket.js';

export function setupSockets(io) {
  const context = {
    roomPlayers: new Map(),
  };

  io.on('connection', (socket) => {
    registerRoomSocket(io, socket, context);
    registerMapSocket(io, socket);
    registerSceneSocket(io, socket);
    registerCombatSocket(io, socket);
  });
}