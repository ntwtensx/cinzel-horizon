import { useEffect } from 'react';
import { SOCKET_EVENTS } from '@shared/socketEvents.js';
import { socket } from '../services/socket.js';
import { useRoomStore } from '../store/useRoomStore.js';
import { useMapStore } from '../store/useMapStore.js';

export function useSocketSync() {
  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }

    const onConnect = () => useRoomStore.getState().setConnected(true);
    const onDisconnect = () => useRoomStore.getState().setConnected(false);

    const onRoomState = ({ room, map, players }) => {
      useRoomStore.getState().setRoomData({ room, players });
      useMapStore.getState().setMap(map);
    };

    const onPlayersUpdate = (players) => {
      useRoomStore.getState().setPlayers(players);
    };

    const onRoomError = ({ message }) => {
      useRoomStore.getState().setError(message || 'เกิดข้อผิดพลาดในการเชื่อมต่อ');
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

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on(SOCKET_EVENTS.ROOM_STATE, onRoomState);
    socket.on(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, onPlayersUpdate);
    socket.on(SOCKET_EVENTS.ROOM_ERROR, onRoomError);
    socket.on(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, onDragPreview);
    socket.on(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, onMoveCommit);
    socket.on(SOCKET_EVENTS.TOKEN_ADD, onTokenAdd);
    socket.on(SOCKET_EVENTS.TOKEN_DELETE, onTokenDelete);
    socket.on(SOCKET_EVENTS.MAP_PING, onMapPing);

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off(SOCKET_EVENTS.ROOM_STATE, onRoomState);
      socket.off(SOCKET_EVENTS.ROOM_PLAYERS_UPDATE, onPlayersUpdate);
      socket.off(SOCKET_EVENTS.ROOM_ERROR, onRoomError);
      socket.off(SOCKET_EVENTS.TOKEN_DRAG_PREVIEW, onDragPreview);
      socket.off(SOCKET_EVENTS.TOKEN_MOVE_COMMIT, onMoveCommit);
      socket.off(SOCKET_EVENTS.TOKEN_ADD, onTokenAdd);
      socket.off(SOCKET_EVENTS.TOKEN_DELETE, onTokenDelete);
      socket.off(SOCKET_EVENTS.MAP_PING, onMapPing);
    };
  }, []);
}

// ฟังก์ชันส่งคำสั่งขึ้น Server แบบสั้นและสะอาด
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
};