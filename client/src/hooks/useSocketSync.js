import { useEffect } from 'react';
import { SOCKET_EVENTS } from '@shared/socketEvents.js';
import { socket } from '../services/socket.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { useRoomStore } from '../store/useRoomStore.js';
import { useMapStore } from '../store/useMapStore.js';
import { useCombatStore } from '../store/useCombatStore.js';
import { playSfx } from '../utils/sfxEngine.js';

const BURST_STYLES = new Set([
  'grand_finale',
  'wrath_of_the_ancient_tree',
  'phantom_eclipse',
  'cataclysmic_horizon',
]);

let spotlightTimer = null;
let errorTimer = null;
let reactionTimer = null;
let lastActiveTurnKey = '';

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
        const cur = combat.order?.[combat.turnIndex];
        lastActiveTurnKey =
          combat.phase === 'active' && cur ? `${combat.round}:${cur.tokenId}` : '';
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

      if (combat?.phase !== 'active') {
        lastActiveTurnKey = '';
        return;
      }

      const activeEntry = combat.order?.[combat.turnIndex];
      const nextKey = activeEntry ? `${combat.round}:${activeEntry.tokenId}` : '';

      if (nextKey && nextKey !== lastActiveTurnKey) {
        lastActiveTurnKey = nextKey;

        if (activeEntry?.role === 'hero') {
          useCombatStore.getState().clearReactionPrompt();
        }

        const session = useAuthStore.getState().session;
        const myCharId = session?.character?.blueprint?.id;
        if (session?.mode === 'player' && myCharId && activeEntry?.characterId === myCharId) {
          playSfx('turn');
        }
      }
    };

    const onInitRollEvent = (payload) => {
      playSfx('dice');
      if (payload?.isNat20) {
        setTimeout(() => playSfx('nat20'), 700);
      } else if (payload?.isNat1) {
        setTimeout(() => playSfx('nat1'), 700);
      }
      useCombatStore.getState().setInitRollEvent({
        ...payload,
        receivedAt: Date.now(),
      });
    };

    const onDiceResult = (result) => {
      playSfx('dice');
      if (result?.isNat20) {
        setTimeout(() => playSfx('nat20'), 280);
      } else if (result?.isNat1) {
        setTimeout(() => playSfx('nat1'), 280);
      }

      useCombatStore.getState().setSpotlightRoll(result);
      clearTimeout(spotlightTimer);
      spotlightTimer = setTimeout(() => {
        useCombatStore.getState().setSpotlightRoll(null);
      }, 3600);
    };

    const onCombatVfx = (vfx) => {
      useMapStore.getState().addVfx(vfx);

      const styleKey = vfx?.abilityId || vfx?.style || '';
      const isBurst = BURST_STYLES.has(styleKey);
      const hasRollSpin = Boolean(vfx?.casterRoll && !vfx.casterRoll.auto);

      if (isBurst) {
        // เล่นเสียงเปิดคัตอินตอนแบนเนอร์เข้า แล้วค่อยระเบิดเสียงสกิลหลักหลังคัตอินหาย
        playSfx('warp');
        if (hasRollSpin) {
          setTimeout(() => playSfx('dice'), 850);
        }
        if (vfx?.sfx && vfx.sfx !== 'dice') {
          setTimeout(() => playSfx(vfx.sfx), 1320);
        }
        if (vfx?.casterRoll?.isNat20) {
          setTimeout(() => playSfx('nat20'), 1520);
        } else if (vfx?.casterRoll?.isNat1) {
          setTimeout(() => playSfx('nat1'), 1520);
        }
      } else {
        if (hasRollSpin) {
          playSfx('dice');
        }
        const impactDelay = hasRollSpin ? 180 : 0;
        if (vfx?.sfx && vfx.sfx !== 'dice') {
          setTimeout(() => playSfx(vfx.sfx), impactDelay);
        }
        if (vfx?.casterRoll?.isNat20) {
          setTimeout(() => playSfx('nat20'), 540);
        } else if (vfx?.casterRoll?.isNat1) {
          setTimeout(() => playSfx('nat1'), 540);
        }
      }

      setTimeout(() => {
        useMapStore.getState().removeVfx(vfx.id);
      }, isBurst ? 4200 : 2800);
    };

    const onReactionPrompt = (prompt) => {
      if (!prompt) return;
      useCombatStore.getState().setReactionPrompt(prompt);

      const session = useAuthStore.getState().session;
      const myCharId = session?.character?.blueprint?.id;
      const isCandidate =
        session?.mode === 'player' &&
        Boolean(myCharId) &&
        (prompt.candidates || []).some((c) => c.characterId === myCharId);

      if (isCandidate) {
        playSfx('reaction');
      }

      clearTimeout(reactionTimer);
      reactionTimer = setTimeout(() => {
        const current = useCombatStore.getState().reactionPrompt;
        if (current?.id === prompt.id) {
          useCombatStore.getState().clearReactionPrompt();
        }
      }, prompt.durationMs || 9500);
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
    socket.on(SOCKET_EVENTS.COMBAT_REACTION_PROMPT, onReactionPrompt);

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
      socket.off(SOCKET_EVENTS.COMBAT_REACTION_PROMPT, onReactionPrompt);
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