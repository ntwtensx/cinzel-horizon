import { useEffect } from 'react';
import { SOCKET_EVENTS } from '@shared/socketEvents.js';
import { socket } from '../services/socket.js';
import { useRoomStore } from '../store/useRoomStore.js';
import { useMapStore } from '../store/useMapStore.js';
import { useCombatStore } from '../store/useCombatStore.js';

let spotlightTimer = null;
let errorTimer = null;

export function useSocketSync() {
  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }

    const onConnect = () => useRoomStore.getState().setConnected(true);
    const onDisconnect = () => useRoomStore.getState().setConnected(false);

    const onRoomState = ({ room, map, players, combat }) => {
      useRoomStore.getState().setRoomData({ room, players });
      useMapStore.getState().setMap(map);
      if (combat) {
        useCombatStore.getState().setCombatState(combat);
      }
    };

    const onPlayersUpdate = (players) => {
      useRoomStore.getState().setPlayers(players);
    };

    const onRoomError = ({ message }) => {
      useRoomStore.getState().setError(message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
      clearTimeout(errorTimer);
      errorTimer = setTimeout(() => {
        useRoomStore.getState().setError('');
      }, 4000);
    };

    const onDragPreview = ({ tokenId, x, y }) => {
      useMapStore.getState().setDragPreview(tokenId, x, y);
    };

    const onMoveCommit = ({ tokenId, col, row }) => {
      useMapStore.getState().commitTokenMove(tokenId, col, row);
    };

    const onTokenAdd = (token) => {
      useMapStore.getState().addToken(token);
    };

    const onTokenUpdate = ({ tokens, zones }) => {
      useMapStore.getState().setTokens(tokens, zones);
    };

    const onTokenDelete = ({ tokenId }) => {
      useMapStore.getState().removeToken(tokenId);
      if (useRoomStore.getState().selectedTokenId === tokenId) {
        useRoomStore.getState().selectToken(null);
      }
    };

    const onMapPing = (ping) => {
      useMapStore.getState().addPing(ping);
      setTimeout(() => {
        useMapStore.getState().removePing(ping.id);
      }, 1400);
    };

    const onCombatState = (combat) => {
      useCombatStore.getState().setCombatState(combat);
    };

    const onInitRollEvent = (payload) => {
      useCombatStore.getState().setInitRollEvent({
        ...payload,
        receivedAt: Date.now(),
      });
    };

    const onDiceResult = (result) => {
      useCombatStore.getState().setSpotlightRoll(result);
      clearTimeout(spotlightTimer);
      spotlightTimer = setTimeout(() => {
        useCombatStore.getState().setSpotlightRoll(null);
      }, 3600);
    };

    const onCombatVfx = (vfx) => {
      useMapStore.getState().addVfx(vfx);
      setTimeout(() => {
        useMapStore.getState().removeVfx(vfx.id);
      }, 2400);
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(SOCKET_EVENTS.ROOM_STATE, onRoomState);
    socket.on(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, onPlayersUpdate);
    socket.on(SOCKET_EVENTS.ROOM_ERROR, onRoomError);
    socket.on(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, onDragPreview);
    socket.on(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, onMoveCommit);
    socket.on(SOCKET_EVENTS.TOKEN_ADD, onTokenAdd);
    socket.on(SOCKET_EVENTS.TOKEN_UPDATE, onTokenUpdate);
    socket.on(SOCKET_EVENTS.TOKEN_DELETE, onTokenDelete);
    socket.on(SOCKET_EVENTS.MAP_PING, onMapPing);
    socket.on(SOCKET_EVENTS.COMBAT_STATE, onCombatState);
    socket.on(SOCKET_EVENTS.COMBAT_INIT_ROLL, onInitRollEvent);
    socket.on(SOCKET_EVENTS.DICE_RESULT, onDiceResult);
    socket.on(SOCKET_EVENTS.COMBAT_VFX, onCombatVfx);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(SOCKET_EVENTS.ROOM_STATE, onRoomState);
      socket.off(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, onPlayersUpdate);
      socket.off(SOCKET_EVENTS.ROOM_ERROR, onRoomError);
      socket.off(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, onDragPreview);
      socket.off(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, onMoveCommit);
      socket.off(SOCKET_EVENTS.TOKEN_ADD, onTokenAdd);
      socket.off(SOCKET_EVENTS.TOKEN_UPDATE, onTokenUpdate);
      socket.off(SOCKET_EVENTS.TOKEN_DELETE, onTokenDelete);
      socket.off(SOCKET_EVENTS.MAP_PING, onMapPing);
      socket.off(SOCKET_EVENTS.COMBAT_STATE, onCombatState);
      socket.off(SOCKET_EVENTS.COMBAT_INIT_ROLL, onInitRollEvent);
      socket.off(SOCKET_EVENTS.DICE_RESULT, onDiceResult);
      socket.off(SOCKET_EVENTS.COMBAT_VFX, onCombatVfx);
    };
  }, []);
}

export const socketActions = {
  joinRoom(payload) {
    useRoomStore.getState().setIdentity({
      playerName: payload.playerName,
      isGM: payload.isGM,
    });
    socket.emit(SOCKET_EVENTS.ROOM_JOIN, payload);
  },
  dragPreview(payload) {
    socket.emit(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, payload);
  },
  moveCommit(payload) {
    socket.emit(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, payload);
  },
  addToken(payload) {
    socket.emit(SOCKET_EVENTS.TOKEN_ADD, payload);
  },
  deleteToken(payload) {
    socket.emit(SOCKET_EVENTS.TOKEN_DELETE, payload);
  },
  sendPing(payload) {
    socket.emit(SOCKET_EVENTS.MAP_PING, payload);
  },
  rollDice(payload) {
    socket.emit(SOCKET_EVENTS.DICE_ROLL, payload);
  },
  startCombat(roomCode) {
    socket.emit(SOCKET_EVENTS.COMBAT_START, { roomCode });
  },
  rollInitiative(roomCode, tokenId) {
    socket.emit(SOCKET_EVENTS.COMBAT_INIT_ROLL, { roomCode, tokenId });
  },
  forceStartInitiative(roomCode) {
    socket.emit(SOCKET_EVENTS.COMBAT_INIT_FORCE_START, { roomCode });
  },
  endCombat(roomCode) {
    socket.emit(SOCKET_EVENTS.COMBAT_END, { roomCode });
  },
  nextTurn(roomCode) {
    socket.emit(SOCKET_EVENTS.COMBAT_NEXT_TURN, { roomCode });
  },
  castAbility(payload) {
    socket.emit(SOCKET_EVENTS.COMBAT_CAST, payload);
  },
  escapeStatus(payload) {
    socket.emit(SOCKET_EVENTS.COMBAT_ESCAPE_ROLL, payload);
  },
  gmAdjustToken(payload) {
    socket.emit(SOCKET_EVENTS.COMBAT_GM_ADJUST, payload);
  },
  restParty(roomCode, restType) {
    socket.emit(SOCKET_EVENTS.COMBAT_REST, { roomCode, restType });
  },
};