import { useEffect } from 'react';
import { SOCKET_EVENTS } from '@shared/socketEvents.js';
import { DICE_PROMPT_EVENTS } from '@shared/statTheme.js';
import {
  MAP_SCENE_EVENTS,
  SCENE_EVENTS,
  VISION_EVENTS,
} from '@shared/mapPresets.js';
import {
  DIALOGUE_EVENTS,
  TOKEN_FORGE_EVENTS,
} from '@shared/tokenForge.js';
import { INVENTORY_EVENTS } from '@shared/inventory.js';
import { HANDOUT_EVENTS } from '@shared/handout.js';
import { EVENT_CHOICE_EVENTS } from '@shared/eventChoices.js';
import { CREWPOINT_EVENTS } from '@shared/crewpoints.js';
import { socket } from '../services/socket.js';
import { useAuthStore } from '../store/useAuthStore.js';
import { useRoomStore } from '../store/useRoomStore.js';
import { useMapStore } from '../store/useMapStore.js';
import { useCombatStore } from '../store/useCombatStore.js';
import { useInventoryStore } from '../store/useInventoryStore.js';
import { useHandoutStore } from '../store/useHandoutStore.js';
import { useEventChoiceStore } from '../store/useEventChoiceStore.js';
import { useCrewpointStore } from '../store/useCrewpointStore.js';
import { playSfx } from '../utils/sfxEngine.js';
import { getVfxTimeline } from '../utils/vfxTimeline.js';

const REACTION_PASS_EVENT = 'combat:reaction_pass';

const HERO_SFX_STYLE_MAP = {
  // นาเดีย
  thorn_whip: 'nadia',
  natures_wrath: 'nadia',
  vine_ensnarement: 'nadia',
  sylvan_shield: 'nadia',
  blossom_of_benevolence: 'nadia',
  wrath_of_the_ancient_tree: 'nadia',
  // เอลิเซีย
  starfall_bolts: 'elysia',
  celestial_aegis_dome: 'elysia',
  supernova_detonation: 'elysia',
  starlight_mend: 'elysia',
  astral_stasis: 'elysia',
  astral_dragons_breath: 'elysia',
  // เอลรันโด
  luminous_bolt: 'elrando',
  forked_lightning: 'elrando',
  lightning_shackles: 'elrando',
  wrath_of_lightning: 'elrando',
  cataclysmic_horizon: 'elrando',
  // เดเมียน
  vicious_chord: 'demian',
  symphony_of_healing: 'demian',
  ballad_of_valor: 'demian',
  melody_of_mesmerism: 'demian',
  epic_tale_of_resilience: 'demian',
  grand_finale: 'demian',
  // เมเปิ้ล
  razor_dash: 'maple',
  vanish_strike: 'maple',
  shadow_evasion: 'maple',
  blink_step: 'maple',
  phantom_eclipse: 'maple',
};

const VALID_HERO_SFX_PROFILES = new Set(['nadia', 'elysia', 'elrando', 'demian', 'maple']);

function resolveHeroSfxProfile(style, casterCharacterId = '') {
  if (style && HERO_SFX_STYLE_MAP[style]) {
    return HERO_SFX_STYLE_MAP[style];
  }
  const cid = String(casterCharacterId || '').toLowerCase();
  if (VALID_HERO_SFX_PROFILES.has(cid)) return cid;
  return '';
}

// กันกรณีเซิร์ฟเวอร์ส่ง style/sfx สำรองสำหรับท่า custom ของมอนสเตอร์ 2 โหมด
function normalizeVfxPayload(vfx) {
  if (!vfx) return vfx;
  if (vfx.abilityId === 'monster_blast') {
    return {
      ...vfx,
      style: 'monster_blast',
      sfx: 'monster_blast',
      color: vfx.color || '#A855F7',
    };
  }
  if (vfx.abilityId === 'monster_strike') {
    return {
      ...vfx,
      style: 'monster_strike',
      sfx: 'monster_strike',
    };
  }
  return vfx;
}

let errorTimer = null;
let transitionTimer = null;
let warpSwapTimer = null;
let pendingWarpSceneId = '';
let bufferedWarpMap = null;
let showcaseTimer = null;
let lastActiveTurnKey = '';

export function useSocketSync() {
  useEffect(() => {
    if (!socket.connected) {
      socket.connect();
    }

    // ตัวจัดการ Timer ของเสียงและ VFX เพื่อให้ยกเลิกได้หมดจดเมื่อสลับฉากหรือปิดหน้า
    const sceneTimers = new Set();
    const scheduleSceneTimer = (fn, delayMs) => {
      const id = setTimeout(() => {
        sceneTimers.delete(id);
        fn();
      }, delayMs);
      sceneTimers.add(id);
      return id;
    };
    const clearSceneTimers = () => {
      for (const id of sceneTimers) {
        clearTimeout(id);
      }
      sceneTimers.clear();
    };

    const onConnect = () => useRoomStore.getState().setConnected(true);
    const onDisconnect = () => useRoomStore.getState().setConnected(false);

    const onRoomState = ({ room, map, scenes, activeSceneId, presets, players, combat }) => {
      clearSceneTimers();
      useRoomStore.getState().setRoomData({ room, players });
      useMapStore.getState().setMap(map, scenes, activeSceneId, presets);
      if (combat) {
        useCombatStore.getState().setCombatState(combat);
        const cur = combat.order?.[combat.turnIndex];
        lastActiveTurnKey =
          combat.phase === 'active' && cur ? `${combat.round}:${cur.tokenId}` : '';
      }
      if (room?.code) {
        socket.emit(DICE_PROMPT_EVENTS.SYNC, { roomCode: room.code });
        socket.emit(DIALOGUE_EVENTS.SYNC, { roomCode: room.code });
        socket.emit(INVENTORY_EVENTS.TEMPLATE_SYNC, { roomCode: room.code });
        socket.emit(CREWPOINT_EVENTS.SYNC, { roomCode: room.code });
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

    const onTokenThoughtSet = ({ tokenId, thoughtText, thoughtType } = {}) => {
      if (!tokenId) return;
      useMapStore.getState().setTokenThought(tokenId, thoughtText, thoughtType);
    };

    const onMapPing = (ping) => {
      useMapStore.getState().addPing(ping);
      scheduleSceneTimer(() => {
        useMapStore.getState().removePing(ping.id);
      }, 1400);
    };

    const applyMapSceneUpdate = (nextMap) => {
      const prevSceneId = useMapStore.getState().map?.sceneId;
      if (nextMap?.sceneId && prevSceneId && nextMap.sceneId !== prevSceneId) {
        clearSceneTimers();
        useRoomStore.getState().selectToken(null);
        useCombatStore.getState().clearTargeting();
        useInventoryStore.getState().closeLoot();
      }
      useMapStore.getState().updateMapScene(nextMap);
    };

    const onMapSceneUpdate = (nextMap) => {
      if (pendingWarpSceneId && nextMap?.sceneId === pendingWarpSceneId) {
        bufferedWarpMap = nextMap;
        return;
      }
      applyMapSceneUpdate(nextMap);
    };

    const onVisionPatch = (patch) => {
      useMapStore.getState().patchMapVision(patch);
    };

    const onExploredUpdate = ({ sceneId, exploredTiles } = {}) => {
      useMapStore.getState().setExploredTiles(sceneId, exploredTiles);
    };

    const onSceneListUpdate = ({ scenes, activeSceneId } = {}) => {
      useMapStore.getState().setScenes(scenes, activeSceneId);
    };

    const onPresetList = (presets) => {
      useMapStore.getState().setPresets(presets);
    };

    const onDialogueState = (dialogue) => {
      useMapStore.getState().setActiveDialogue(dialogue);
    };

    const onHandoutState = (handout) => {
      const prevId = useHandoutStore.getState().activeHandout?.id;
      useHandoutStore.getState().setActiveHandout(handout || null);
      if (handout?.id && handout.id !== prevId) {
        playSfx('handout_open');
      }
    };

    const onHandoutList = (list) => {
      useHandoutStore.getState().setLibrary(list);
    };

    const onSceneTransition = (payload) => {
      if (!payload?.name) return;
      clearSceneTimers();
      clearTimeout(warpSwapTimer);
      if (bufferedWarpMap) {
        const flushMap = bufferedWarpMap;
        bufferedWarpMap = null;
        pendingWarpSceneId = '';
        applyMapSceneUpdate(flushMap);
      }
      const isSealWarp = payload.transitionType === 'seal_warp';
      const isQuickCut = payload.transitionType === 'quick_cut';
      const normalizedType = isSealWarp ? 'seal_warp' : isQuickCut ? 'quick_cut' : 'standard';
      playSfx(isSealWarp ? 'scene_seal_warp' : isQuickCut ? 'scene_quick_cut' : 'turn');
      useMapStore.getState().setSceneTransition({
        ...payload,
        transitionType: normalizedType,
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      });
      clearTimeout(transitionTimer);
      if (isSealWarp || isQuickCut) {
        pendingWarpSceneId = payload.sceneId || '';
        bufferedWarpMap = null;
        warpSwapTimer = setTimeout(() => {
          const toApply = bufferedWarpMap;
          bufferedWarpMap = null;
          pendingWarpSceneId = '';
          if (toApply) applyMapSceneUpdate(toApply);
        }, isSealWarp ? 3950 : 420);
        transitionTimer = setTimeout(() => {
          useMapStore.getState().clearSceneTransition();
        }, isSealWarp ? 6450 : 1260);
      } else {
        pendingWarpSceneId = '';
        bufferedWarpMap = null;
        transitionTimer = setTimeout(() => {
          useMapStore.getState().clearSceneTransition();
        }, 1700);
      }
    };

    // ==================== Inventory & Economy Listeners ====================
    const onItemTemplates = (list) => {
      useInventoryStore.getState().setTemplates(list);
    };

    const onItemShowcase = (payload) => {
      if (!payload?.item) return;
      playSfx('item_grab');
      useInventoryStore.getState().setShowcaseItem(payload);
      clearTimeout(showcaseTimer);
      showcaseTimer = setTimeout(() => {
        useInventoryStore.getState().clearShowcaseItem();
      }, 6500);
    };

    const onLootFeed = (entry) => {
      if (!entry?.text) return;
      if (entry.sfx) {
        playSfx(entry.sfx);
      }
      const id = entry.id || `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      useInventoryStore.getState().pushLootFeed({ ...entry, id });
      setTimeout(() => {
        useInventoryStore.getState().removeLootFeed(id);
      }, 4500);
    };

    const onTradeState = (trade) => {
      const invStore = useInventoryStore.getState();
      if (!trade) {
        invStore.setActiveTrade(null);
        return;
      }

      if (trade.status === 'completed' || trade.status === 'cancelled') {
        invStore.dismissTradeAlert(trade.id);
        if (invStore.activeTrade?.id === trade.id) {
          invStore.setActiveTrade(null);
        }
        return;
      }

      const isGM = useAuthStore.getState().session?.mode === 'gm';
      if (isGM) {
        // ฝั่ง GM ไม่บังคับเด้งหน้าต่างเองตอนคำขอยังรอรับ (ให้ GM กดเปิดจากแบนเนอร์เอง)
        if (trade.status === 'pending_gm' && !trade.forceFocus) {
          return;
        }
        // ล็อกโฟกัสหน้าจอ GM: ถ้ากำลังเปิดโต๊ะกับลูกค้ารายหนึ่งอยู่ ไม่ให้โต๊ะอื่นแย่งสลับหน้าจอ
        if (
          invStore.activeTrade &&
          invStore.activeTrade.id !== trade.id &&
          !trade.forceFocus
        ) {
          return;
        }
      }

      const { forceFocus: _ignored, ...cleanTrade } = trade;
      invStore.setActiveTrade(cleanTrade);
    };

    const onTradeAlertGm = (alert) => {
      if (!alert?.tradeId) return;
      playSfx('trade_alert');
      useInventoryStore.getState().pushTradeAlert(alert);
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
        scheduleSceneTimer(() => playSfx('nat20'), 700);
      } else if (payload?.isNat1) {
        scheduleSceneTimer(() => playSfx('nat1'), 700);
      }
      useCombatStore.getState().setInitRollEvent({
        ...payload,
        receivedAt: Date.now(),
      });
    };

    const onDiceResult = (result) => {
      const id = result?.id || `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      const entry = { ...result, id, receivedAt: Date.now() };

      playSfx('dice');
      const hasMod = Number(result?.mod || 0) !== 0 && result?.chosen !== null && result?.chosen !== undefined;
      if (hasMod) {
        scheduleSceneTimer(() => playSfx('roll_bonus'), 580);
      }

      const finalSfxDelay = hasMod ? 960 : 560;
      scheduleSceneTimer(() => {
        if (result?.isNat20) {
          playSfx('nat20');
        } else if (result?.isNat1) {
          playSfx('nat1');
        } else if (hasMod) {
          playSfx('roll_burst');
        }
      }, finalSfxDelay);

      useCombatStore.getState().pushSpotlightRoll(entry);
      setTimeout(() => {
        useCombatStore.getState().removeSpotlightRoll(id);
      }, 4500);
    };

    const onRollPromptState = (prompt) => {
      const prevId = useCombatStore.getState().rollPrompt?.id;
      useCombatStore.getState().setRollPrompt(prompt);
      if (prompt && prompt.id !== prevId) {
        playSfx('reaction');
      }
    };

    const onRollPromptResult = ({ tokenId, rollResult } = {}) => {
      if (!tokenId || !rollResult) return;
      useCombatStore.getState().recordPromptRollEvent(tokenId, rollResult);

      playSfx('dice');
      const hasBonusStep = Number(rollResult.mod || 0) !== 0;
      if (hasBonusStep) {
        scheduleSceneTimer(() => playSfx('roll_bonus'), 680);
      }

      const revealDelay = hasBonusStep ? 1180 : 760;
      scheduleSceneTimer(() => {
        if (rollResult.isNat20) {
          playSfx('nat20');
        } else if (rollResult.isNat1) {
          playSfx('nat1');
        } else if (rollResult.passed === true) {
          playSfx('roll_success');
        } else if (rollResult.passed === false) {
          playSfx('roll_fail');
        } else {
          playSfx('roll_burst');
        }
      }, revealDelay);
    };

    const onCombatVfx = (rawVfx) => {
      const vfx = normalizeVfxPayload(rawVfx);
      const tl = getVfxTimeline(vfx);
      const mapStore = useMapStore.getState();

      if (tl.hasSkillVfx && tl.impactMs > 0 && (vfx?.preSnapshots || vfx?.spawnedZoneId)) {
        mapStore.setVfxOverride(vfx.id, {
          casterMove: vfx.preSnapshots?.casterMove || null,
          targets: vfx.preSnapshots?.targets || [],
          hiddenZoneId: vfx.spawnedZoneId || '',
        });

        if (vfx.preSnapshots?.casterMove && !vfx.spawnedZoneId) {
          scheduleSceneTimer(() => {
            useMapStore.getState().releaseVfxLaunch(vfx.id);
          }, tl.launchMs);
        }

        scheduleSceneTimer(() => {
          const liveTokens = useMapStore.getState().tokens;
          const someoneDied = (vfx.preSnapshots?.targets || []).some((snap) => {
            if ((snap.hp ?? 0) <= 0) return false;
            const live = liveTokens.find((t) => t.id === snap.tokenId);
            return Boolean(live && (live.hp ?? 0) <= 0);
          });

          useMapStore.getState().clearVfxOverride(vfx.id);
          if (someoneDied) {
            playSfx('defeat');
          }
        }, tl.impactMs);
      }

      mapStore.addVfx(vfx);

      if (tl.hasSkillVfx) {
        const casterTok = (mapStore.tokens || []).find((t) => t.id === vfx?.casterId) || null;
        const heroProfile = resolveHeroSfxProfile(tl.style, casterTok?.characterId || vfx?.casterCharacterId);

        if (tl.hasRoll) {
          playSfx('dice');
          scheduleSceneTimer(() => {
            if (tl.outcome === 'crit') {
              playSfx('nat20');
            } else if (tl.outcome === 'fumble') {
              playSfx('nat1');
            } else if (tl.outcome === 'success') {
              playSfx('roll_success');
            } else if (tl.outcome === 'failed') {
              playSfx('roll_fail');
            }
          }, tl.diceLockMs);
        }

        if (tl.isBurst) {
          const cutInSfx = heroProfile ? `burst_cutin_${heroProfile}` : 'warp';
          scheduleSceneTimer(() => playSfx(cutInSfx), tl.cutInStartMs);
        }

        if (tl.castDurationMs > 0) {
          const isMonsterPhys =
            tl.style === 'monster_strike' ||
            tl.style === 'monster_tact_dread_howl' ||
            String(tl.style || '').startsWith('monster_phys_');
          const isMonsterMagic =
            tl.style === 'monster_blast' ||
            String(tl.style || '').startsWith('monster_magic_') ||
            (String(tl.style || '').startsWith('monster_tact_') && tl.style !== 'monster_tact_dread_howl');
          const chargeSfx = isMonsterPhys
            ? 'monster_growl'
            : isMonsterMagic
              ? 'monster_dark_charge'
              : heroProfile
                ? `charge_${heroProfile}`
                : 'cast_charge';
          scheduleSceneTimer(() => playSfx(chargeSfx), tl.castStartMs);
        }

        const isFailedMegaBeam =
          tl.style === 'monster_magic_mega_beam' && tl.outcome === 'failed';

        if (tl.outcome === 'fumble' || isFailedMegaBeam) {
          scheduleSceneTimer(() => playSfx('fumble_fizzle'), tl.launchMs);
        } else {
          const isMonsterSkill = String(tl.style || '').startsWith('monster_');
          const launchSfx = isMonsterSkill ? tl.style : vfx?.sfx;
          if (launchSfx && launchSfx !== 'dice') {
            scheduleSceneTimer(() => playSfx(launchSfx), tl.launchMs);
          }
        }
      }

      scheduleSceneTimer(() => {
        useMapStore.getState().removeVfx(vfx.id);
      }, tl.cleanupMs);
    };

    const onReactionPrompt = (prompt) => {
      if (!prompt) {
        useCombatStore.getState().clearReactionPrompt();
        return;
      }
      if (prompt.clear) {
        useCombatStore.getState().clearReactionPrompt(prompt.id);
        return;
      }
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
    socket.on(TOKEN_FORGE_EVENTS.TOKEN_THOUGHT_SET, onTokenThoughtSet);
    socket.on(SOCKET_EVENTS.MAP_PING, onMapPing);
    socket.on(MAP_SCENE_EVENTS.STATE_UPDATE, onMapSceneUpdate);
    socket.on(VISION_EVENTS.PATCH, onVisionPatch);
    socket.on(VISION_EVENTS.EXPLORED_UPDATE, onExploredUpdate);
    socket.on(SCENE_EVENTS.LIST_UPDATE, onSceneListUpdate);
    socket.on(SCENE_EVENTS.TRANSITION, onSceneTransition);
    socket.on(TOKEN_FORGE_EVENTS.PRESET_LIST, onPresetList);
    socket.on(DIALOGUE_EVENTS.STATE, onDialogueState);
    socket.on(HANDOUT_EVENTS.STATE, onHandoutState);
    const onEventChoiceList = ({ templates } = {}) => {
      useEventChoiceStore.getState().setTemplates(templates || []);
    };
    const onEventChoiceState = (session) => {
      useEventChoiceStore.getState().setActiveSession(session || null);
    };
    const onPrivateEventDialogue = (payload) => {
      useEventChoiceStore.getState().setPrivateDialogue(payload || null);
    };
    const onRoomDialogueClearPrivate = (dlg) => {
      if (dlg) useEventChoiceStore.getState().clearPrivateDialogue();
    };
    socket.on(HANDOUT_EVENTS.LIST, onHandoutList);
    socket.on(DIALOGUE_EVENTS.STATE, onRoomDialogueClearPrivate);
    const onCrewpointSceneState = ({ sceneId, crewpoints } = {}) => {
      useCrewpointStore.getState().setSceneCrewpoints(sceneId, crewpoints);
    };
    const onCrewpointTemplateList = ({ templates } = {}) => {
      useCrewpointStore.getState().setTemplates(templates);
    };
    const onGmScriptCue = (cue) => {
      useCrewpointStore.getState().pushGmScriptCue(cue);
    };

    socket.on(CREWPOINT_EVENTS.SCENE_STATE, onCrewpointSceneState);
    socket.on(CREWPOINT_EVENTS.TEMPLATE_LIST, onCrewpointTemplateList);
    socket.on(CREWPOINT_EVENTS.GM_SCRIPT_CUE, onGmScriptCue);
    socket.on(EVENT_CHOICE_EVENTS.LIST, onEventChoiceList);
    socket.on(EVENT_CHOICE_EVENTS.STATE, onEventChoiceState);
    socket.on(EVENT_CHOICE_EVENTS.PRIVATE_DIALOGUE, onPrivateEventDialogue);
    socket.on(INVENTORY_EVENTS.TEMPLATE_LIST, onItemTemplates);
    socket.on(INVENTORY_EVENTS.ITEM_SHOWCASE_BROADCAST, onItemShowcase);
    socket.on(INVENTORY_EVENTS.LOOT_FEED, onLootFeed);
    socket.on(INVENTORY_EVENTS.TRADE_STATE, onTradeState);
    socket.on(INVENTORY_EVENTS.TRADE_ALERT_GM, onTradeAlertGm);
    socket.on(SOCKET_EVENTS.COMBAT_STATE, onCombatState);
    socket.on(SOCKET_EVENTS.COMBAT_INIT_ROLL, onInitRollEvent);
    socket.on(SOCKET_EVENTS.DICE_RESULT, onDiceResult);
    socket.on(DICE_PROMPT_EVENTS.STATE, onRollPromptState);
    socket.on(DICE_PROMPT_EVENTS.RESULT, onRollPromptResult);
    socket.on(SOCKET_EVENTS.COMBAT_VFX, onCombatVfx);
    socket.on(SOCKET_EVENTS.COMBAT_REACTION_PROMPT, onReactionPrompt);

    return () => {
      clearSceneTimers();
      clearTimeout(errorTimer);
      clearTimeout(transitionTimer);
      clearTimeout(showcaseTimer);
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
      socket.off(TOKEN_FORGE_EVENTS.TOKEN_THOUGHT_SET, onTokenThoughtSet);
      socket.off(SOCKET_EVENTS.MAP_PING, onMapPing);
      socket.off(MAP_SCENE_EVENTS.STATE_UPDATE, onMapSceneUpdate);
      socket.off(VISION_EVENTS.PATCH, onVisionPatch);
      socket.off(VISION_EVENTS.EXPLORED_UPDATE, onExploredUpdate);
      socket.off(SCENE_EVENTS.LIST_UPDATE, onSceneListUpdate);
      socket.off(SCENE_EVENTS.TRANSITION, onSceneTransition);
      socket.off(TOKEN_FORGE_EVENTS.PRESET_LIST, onPresetList);
      socket.off(DIALOGUE_EVENTS.STATE, onDialogueState);
      socket.off(HANDOUT_EVENTS.STATE, onHandoutState);
      socket.off(HANDOUT_EVENTS.LIST, onHandoutList);
      socket.off(DIALOGUE_EVENTS.STATE, onRoomDialogueClearPrivate);
      socket.off(CREWPOINT_EVENTS.SCENE_STATE, onCrewpointSceneState);
      socket.off(CREWPOINT_EVENTS.TEMPLATE_LIST, onCrewpointTemplateList);
      socket.off(CREWPOINT_EVENTS.GM_SCRIPT_CUE, onGmScriptCue);
      socket.off(EVENT_CHOICE_EVENTS.LIST, onEventChoiceList);
      socket.off(EVENT_CHOICE_EVENTS.STATE, onEventChoiceState);
      socket.off(EVENT_CHOICE_EVENTS.PRIVATE_DIALOGUE, onPrivateEventDialogue);
      socket.off(INVENTORY_EVENTS.TEMPLATE_LIST, onItemTemplates);
      socket.off(INVENTORY_EVENTS.ITEM_SHOWCASE_BROADCAST, onItemShowcase);
      socket.off(INVENTORY_EVENTS.LOOT_FEED, onLootFeed);
      socket.off(INVENTORY_EVENTS.TRADE_STATE, onTradeState);
      socket.off(INVENTORY_EVENTS.TRADE_ALERT_GM, onTradeAlertGm);
      socket.off(SOCKET_EVENTS.COMBAT_STATE, onCombatState);
      socket.off(SOCKET_EVENTS.COMBAT_INIT_ROLL, onInitRollEvent);
      socket.off(SOCKET_EVENTS.DICE_RESULT, onDiceResult);
      socket.off(DICE_PROMPT_EVENTS.STATE, onRollPromptState);
      socket.off(DICE_PROMPT_EVENTS.RESULT, onRollPromptResult);
      socket.off(SOCKET_EVENTS.COMBAT_VFX, onCombatVfx);
      socket.off(SOCKET_EVENTS.COMBAT_REACTION_PROMPT, onReactionPrompt);
    };
  }, []);
}

export const socketActions = {
  syncCrewpoints(roomCode) {
    socket.emit(CREWPOINT_EVENTS.SYNC, { roomCode });
  },
  saveCrewpointTemplate(roomCode, template) {
    socket.emit(CREWPOINT_EVENTS.TEMPLATE_SAVE, { roomCode, template });
  },
  seedCrewpointTemplates(roomCode) {
    socket.emit(CREWPOINT_EVENTS.TEMPLATE_SEED_DEFAULTS, { roomCode });
  },
  deleteCrewpointTemplate(roomCode, templateId) {
    socket.emit(CREWPOINT_EVENTS.TEMPLATE_DELETE, { roomCode, templateId });
  },
  placeCrewpoint(roomCode, payload) {
    socket.emit(CREWPOINT_EVENTS.PLACE, { roomCode, ...payload });
  },
  updateCrewpoint(roomCode, crewpointId, patch) {
    socket.emit(CREWPOINT_EVENTS.UPDATE, { roomCode, crewpointId, patch });
  },
  moveCrewpoint(roomCode, crewpointId, col, row) {
    socket.emit(CREWPOINT_EVENTS.MOVE, { roomCode, crewpointId, col, row });
  },
  toggleCrewpointVisible(roomCode, crewpointId, visible) {
    socket.emit(CREWPOINT_EVENTS.TOGGLE_VISIBLE, { roomCode, crewpointId, visible });
  },
  deleteCrewpoint(roomCode, crewpointId) {
    socket.emit(CREWPOINT_EVENTS.DELETE, { roomCode, crewpointId });
  },
  resetCrewpointState(roomCode, crewpointId) {
    socket.emit(CREWPOINT_EVENTS.RESET_STATE, { roomCode, crewpointId });
  },
  interactCrewpoint(roomCode, crewpointId, choiceId, actorTokenId = '') {
    socket.emit(CREWPOINT_EVENTS.INTERACT, { roomCode, crewpointId, choiceId, actorTokenId });
  },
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
  updateTokenMeta(roomCode, tokenId, patch) {
    socket.emit(TOKEN_FORGE_EVENTS.TOKEN_UPDATE_META, { roomCode, tokenId, patch });
  },
  setTokenThought(payload) {
    socket.emit(TOKEN_FORGE_EVENTS.TOKEN_THOUGHT_SET, payload);
  },
  upsertPreset(roomCode, preset) {
    socket.emit(TOKEN_FORGE_EVENTS.PRESET_UPSERT, { roomCode, preset });
  },
  deletePreset(roomCode, presetId) {
    socket.emit(TOKEN_FORGE_EVENTS.PRESET_DELETE, { roomCode, presetId });
  },
  spawnPreset(payload) {
    socket.emit(TOKEN_FORGE_EVENTS.PRESET_SPAWN, payload);
  },
  startDialogue(payload) {
    socket.emit(DIALOGUE_EVENTS.START, payload);
  },
  nextDialogue(roomCode, revealOnly = false) {
    socket.emit(DIALOGUE_EVENTS.NEXT, { roomCode, revealOnly });
  },
  prevDialogue(roomCode) {
    socket.emit(DIALOGUE_EVENTS.PREV, { roomCode });
  },
  appendDialogue(roomCode, script) {
    socket.emit(DIALOGUE_EVENTS.APPEND, { roomCode, script });
  },
  closeDialogue(roomCode) {
    socket.emit(DIALOGUE_EVENTS.CLOSE, { roomCode });
  },
  sendPing(payload) {
    socket.emit(SOCKET_EVENTS.MAP_PING, payload);
  },
  updateMapConfig(payload) {
    socket.emit(MAP_SCENE_EVENTS.UPDATE_CONFIG, payload);
  },
  toggleMapTiles(payload) {
    socket.emit(MAP_SCENE_EVENTS.TOGGLE_TILES, payload);
  },
  fillMapFog(roomCode) {
    socket.emit(MAP_SCENE_EVENTS.FOG_FILL_ALL, { roomCode });
  },
  clearMapFog(roomCode, disableFog = false) {
    socket.emit(MAP_SCENE_EVENTS.FOG_CLEAR_ALL, { roomCode, disableFog });
  },
  clearMapWalls(roomCode) {
    socket.emit(MAP_SCENE_EVENTS.WALLS_CLEAR_ALL, { roomCode });
  },
  upsertDoor(payload) {
    socket.emit(VISION_EVENTS.DOOR_UPSERT, payload);
  },
  toggleDoor(roomCode, doorId) {
    socket.emit(VISION_EVENTS.DOOR_TOGGLE, { roomCode, doorId });
  },
  deleteDoor(roomCode, doorId) {
    socket.emit(VISION_EVENTS.DOOR_DELETE, { roomCode, doorId });
  },
  toggleTokenLight(payload) {
    socket.emit(VISION_EVENTS.TOKEN_LIGHT_TOGGLE, payload);
  },
  updateTokenVision(payload) {
    socket.emit(VISION_EVENTS.TOKEN_VISION_UPDATE, payload);
  },
  resetExploredTiles(roomCode) {
    socket.emit(VISION_EVENTS.EXPLORED_RESET, { roomCode });
  },
  createScene(payload) {
    socket.emit(SCENE_EVENTS.CREATE, payload);
  },
  updateSceneMeta(roomCode, sceneId, patch = {}) {
    socket.emit(SCENE_EVENTS.UPDATE_META, { roomCode, sceneId, ...patch });
  },
  deleteScene(roomCode, sceneId) {
    socket.emit(SCENE_EVENTS.DELETE, { roomCode, sceneId });
  },
  previewScene(roomCode, sceneId) {
    socket.emit(SCENE_EVENTS.GM_PREVIEW, { roomCode, sceneId });
  },
  activateScene(roomCode, sceneId, carryHeroes = true, transitionType = 'standard') {
    socket.emit(SCENE_EVENTS.ACTIVATE, { roomCode, sceneId, carryHeroes, transitionType });
  },
  setSpawnPoint(roomCode, col, row) {
    socket.emit(SCENE_EVENTS.SET_SPAWN, { roomCode, col, row });
  },
  upsertPortal(payload) {
    socket.emit(SCENE_EVENTS.PORTAL_UPSERT, payload);
  },
  deletePortal(roomCode, portalId) {
    socket.emit(SCENE_EVENTS.PORTAL_DELETE, { roomCode, portalId });
  },
  triggerPortal(roomCode, portalId, carryHeroes = true, transitionType = 'quick_cut') {
    socket.emit(SCENE_EVENTS.TRIGGER_PORTAL, { roomCode, portalId, carryHeroes, transitionType });
  },
  rollDice(payload) {
    socket.emit(SOCKET_EVENTS.DICE_ROLL, payload);
  },
  createRollPrompt(payload) {
    socket.emit(DICE_PROMPT_EVENTS.CREATE, payload);
  },
  submitRollPrompt(payload) {
    socket.emit(DICE_PROMPT_EVENTS.ROLL, payload);
  },
  closeRollPrompt(roomCode) {
    socket.emit(DICE_PROMPT_EVENTS.CLOSE, { roomCode });
  },
  syncRollPrompt(roomCode) {
    socket.emit(DICE_PROMPT_EVENTS.SYNC, { roomCode });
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
  passReaction(payload) {
    socket.emit(REACTION_PASS_EVENT, payload);
  },
  escapeStatus(payload) {
    socket.emit(SOCKET_EVENTS.COMBAT_ESCAPE_ROLL, payload);
  },
  gmAdjustToken(payload) {
    socket.emit(SOCKET_EVENTS.COMBAT_GM_ADJUST, payload);
  },
  setPvpMode(roomCode, pvpMode) {
    socket.emit(SOCKET_EVENTS.COMBAT_SET_PVP_MODE, { roomCode, pvpMode });
  },
  restParty(roomCode, restType) {
    socket.emit(SOCKET_EVENTS.COMBAT_REST, { roomCode, restType });
  },
  // ==================== Inventory & Economy Actions ====================
  syncItemTemplates(roomCode) {
    socket.emit(INVENTORY_EVENTS.TEMPLATE_SYNC, { roomCode });
  },
  upsertItemTemplate(roomCode, template) {
    socket.emit(INVENTORY_EVENTS.TEMPLATE_UPSERT, { roomCode, template });
  },
  deleteItemTemplate(roomCode, templateId) {
    socket.emit(INVENTORY_EVENTS.TEMPLATE_DELETE, { roomCode, templateId });
  },
  gmUpsertBagItem(roomCode, tokenId, item) {
    socket.emit(INVENTORY_EVENTS.BAG_GM_UPSERT_ITEM, { roomCode, tokenId, item });
  },
  gmRemoveBagItem(roomCode, tokenId, itemId) {
    socket.emit(INVENTORY_EVENTS.BAG_GM_REMOVE_ITEM, { roomCode, tokenId, itemId });
  },
  // ==================== Handout Showcase Actions ====================
  syncHandouts(roomCode) {
    socket.emit(HANDOUT_EVENTS.SYNC, { roomCode });
  },
  saveHandout(payload) {
    socket.emit(HANDOUT_EVENTS.SAVE, payload);
  },
  showHandout(payload) {
    socket.emit(HANDOUT_EVENTS.SHOW, payload);
  },
  deleteHandout(roomCode, handoutId) {
    socket.emit(HANDOUT_EVENTS.DELETE, { roomCode, handoutId });
  },
  closeHandout(roomCode) {
    socket.emit(HANDOUT_EVENTS.CLOSE, { roomCode });
  },
  // ==================== Event Choice Engine Actions ====================
  syncEventChoices(roomCode) {
    socket.emit(EVENT_CHOICE_EVENTS.SYNC, { roomCode });
  },
  saveEventTemplate(roomCode, template) {
    socket.emit(EVENT_CHOICE_EVENTS.SAVE, { roomCode, template });
  },
  seedDefaultEventTemplates(roomCode) {
    socket.emit(EVENT_CHOICE_EVENTS.SEED_DEFAULTS, { roomCode });
  },
  deleteEventTemplate(roomCode, templateId) {
    socket.emit(EVENT_CHOICE_EVENTS.DELETE, { roomCode, templateId });
  },
  launchEventChoice(roomCode, payload = {}) {
    socket.emit(EVENT_CHOICE_EVENTS.LAUNCH, { roomCode, ...payload });
  },
  closeEventChoice(roomCode) {
    socket.emit(EVENT_CHOICE_EVENTS.CLOSE, { roomCode });
  },
  triggerActionChoice(roomCode, optionId) {
    socket.emit(EVENT_CHOICE_EVENTS.ACTION_TRIGGER, { roomCode, optionId });
  },
  resetActionChoice(roomCode) {
    socket.emit(EVENT_CHOICE_EVENTS.ACTION_RESET, { roomCode });
  },
  selectDiceChoice(roomCode, optionId) {
    socket.emit(EVENT_CHOICE_EVENTS.DICE_SELECT, { roomCode, optionId });
  },
  forceResolveDiceChoice(roomCode) {
    socket.emit(EVENT_CHOICE_EVENTS.DICE_FORCE_RESOLVE, { roomCode });
  },
  gmSetTokenGold(roomCode, tokenId, gold) {
    socket.emit(INVENTORY_EVENTS.BAG_GM_SET_GOLD, { roomCode, tokenId, gold });
  },
  consumeBagItem(roomCode, tokenId, itemId, qty = 1) {
    socket.emit(INVENTORY_EVENTS.BAG_CONSUME_ITEM, { roomCode, tokenId, itemId, qty });
  },
  giveToAlly(payload) {
    socket.emit(INVENTORY_EVENTS.BAG_GIVE_TO_ALLY, payload);
  },
  showcaseItem(roomCode, tokenId, itemId) {
    socket.emit(INVENTORY_EVENTS.ITEM_SHOWCASE, { roomCode, tokenId, itemId });
  },
  takeLootItem(payload) {
    socket.emit(INVENTORY_EVENTS.LOOT_TAKE_ITEM, payload);
  },
  takeLootGold(payload) {
    socket.emit(INVENTORY_EVENTS.LOOT_TAKE_GOLD, payload);
  },
  splitLootGold(payload) {
    socket.emit(INVENTORY_EVENTS.LOOT_SPLIT_GOLD, payload);
  },
  rollNeedLoot(payload) {
    socket.emit(INVENTORY_EVENTS.LOOT_ROLL_NEED, payload);
  },
  requestTrade(payload) {
    socket.emit(INVENTORY_EVENTS.TRADE_REQUEST, payload);
  },
  gmOpenTrade(roomCode, tradeId) {
    socket.emit(INVENTORY_EVENTS.TRADE_GM_OPEN, { roomCode, tradeId });
  },
  updateTradeOffer(payload) {
    socket.emit(INVENTORY_EVENTS.TRADE_UPDATE_OFFER, payload);
  },
  toggleTradeLock(roomCode, tradeId, side) {
    socket.emit(INVENTORY_EVENTS.TRADE_TOGGLE_LOCK, { roomCode, tradeId, side });
  },
  executeTrade(roomCode, tradeId) {
    socket.emit(INVENTORY_EVENTS.TRADE_EXECUTE, { roomCode, tradeId });
  },
  cancelTrade(roomCode, tradeId) {
    socket.emit(INVENTORY_EVENTS.TRADE_CANCEL, { roomCode, tradeId });
  },
};