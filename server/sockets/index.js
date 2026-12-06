import { registerRoomSocket } from './roomSocket.js';
import { registerMapSocket } from './mapSocket.js';
import { registerSceneSocket } from './sceneSocket.js';
import { registerTokenForgeSocket } from './tokenForgeSocket.js';
import { registerCombatSocket } from './combatSocket.js';
import { registerInventorySocket } from './inventorySocket.js';
import { registerHandoutSocket } from './handoutSocket.js';
import { registerEventChoiceSocket } from './eventChoiceSocket.js';
import { registerCrewpointSocket } from './crewpointSocket.js';

export function setupSockets(io) {
  const context = {
    roomPlayers: new Map(),
  };

  io.on('connection', (socket) => {
    registerRoomSocket(io, socket, context);
    registerMapSocket(io, socket);
    registerSceneSocket(io, socket);
    registerTokenForgeSocket(io, socket);
    registerCombatSocket(io, socket);
    registerInventorySocket(io, socket);
    registerHandoutSocket(io, socket);
    registerEventChoiceSocket(io, socket);
    registerCrewpointSocket(io, socket);
  });
}