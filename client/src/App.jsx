import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
  Backpack,
  Ban,
  Clock,
  Cloud,
  Crosshair,
  Crown,
  DoorOpen,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Heart,
  MessageSquare,
  Moon,
  Play,
  Search,
  Shield,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  BOARD_CONFIG,
  PVP_TEAM_MAP,
  PVP_TEAM_OPTIONS,
  areTokensAllies,
  areTokensEnemies,
  getEffectiveTokenTeam,
  getTokenDistanceFt,
  getTokenOccupiedTiles,
  getTokenSpan,
} from '@shared/gameRules.js';
import {
  LIGHT_PRESETS,
  isTileFogged,
  tileKey,
} from '@shared/mapPresets.js';
import {
  getDisplayTokenName,
  parseDialogueScript,
} from '@shared/tokenForge.js';
import { computeSceneVisibility } from '@shared/visionEngine.js';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';
import {
  getEffectiveMonsterAbilities,
  isMonsterBoardTargetShape,
  isMonsterSelfShape,
} from '@shared/monsterAbilities.js';
import { ENEMY_STATUS_MAP } from '@shared/statusCatalog.js';
import {
  INTERACT_RANGE_TILES,
  formatCincoin,
  getTokenLootSummary,
  getTokenTileDistance,
  isWithinInteractRange,
} from '@shared/inventory.js';
import { socket } from './services/socket.js';
import { useAuthStore } from './store/useAuthStore.js';
import { useRoomStore } from './store/useRoomStore.js';
import { useMapStore, applyVfxOverrides } from './store/useMapStore.js';
import { useCombatStore } from './store/useCombatStore.js';
import { useInventoryStore } from './store/useInventoryStore.js';
import { useSocketSync, socketActions } from './hooks/useSocketSync.js';
import { playSfx, unlockAudio } from './utils/sfxEngine.js';
import BattleCanvas from './components/map/BattleCanvas.jsx';
import PixiVfxOverlay from './components/map/PixiVfxOverlay.jsx';
import MapSettingsModal from './components/map/MapSettingsModal.jsx';
import SceneManagerDrawer, { GmPrepModeBanner } from './components/map/SceneManagerDrawer.jsx';
import SceneTransitionOverlay from './components/map/SceneTransitionOverlay.jsx';
import TokenForgeModal from './components/token/TokenForgeModal.jsx';
import ThoughtBubblePopover from './components/token/ThoughtBubblePopover.jsx';
import DialogueOverlay, { GmDialogueComposerModal } from './components/dialogue/DialogueOverlay.jsx';
import ActionChoiceBar from './components/events/ActionChoiceBar.jsx';
import DiceChoiceOverlay from './components/events/DiceChoiceOverlay.jsx';
import HandoutOverlay from './components/handout/HandoutOverlay.jsx';
import HandoutManagerModal from './components/handout/HandoutManagerModal.jsx';
import { useHandoutStore } from './store/useHandoutStore.js';
import { useEventChoiceStore } from './store/useEventChoiceStore.js';
import { useCrewpointStore } from './store/useCrewpointStore.js';
import CrewpointModal from './components/crewpoints/CrewpointModal.jsx';
import CrewpointStudioModal from './components/crewpoints/CrewpointStudioModal.jsx';
import GmScriptCueOverlay from './components/crewpoints/GmScriptCueOverlay.jsx';
import EventLibraryModal from './components/events/EventLibraryModal.jsx';
import CharacterLogin from './components/auth/CharacterLogin.jsx';
import CharacterDock from './components/character/CharacterDock.jsx';
import CharacterAvatar from './components/character/CharacterAvatar.jsx';
import InitiativeBar from './components/combat/InitiativeBar.jsx';
import InitiativeRollModal from './components/combat/InitiativeRollModal.jsx';
import ReactionPromptModal from './components/combat/ReactionPromptModal.jsx';
import BurstCutInOverlay from './components/combat/BurstCutInOverlay.jsx';
import TurnEdgeGlow from './components/combat/TurnEdgeGlow.jsx';
import DiceTray from './components/combat/DiceTray.jsx';
import CombatLogDrawer from './components/combat/CombatLogDrawer.jsx';
import ActionHotbar from './components/combat/ActionHotbar.jsx';
import GmRollRequestModal from './components/combat/GmRollRequestModal.jsx';
import RollPromptModal from './components/combat/RollPromptModal.jsx';
import RoomMenuDrawer from './components/hud/RoomMenuDrawer.jsx';
import SettingsPopover from './components/hud/SettingsPopover.jsx';
import GmToolsPopover from './components/hud/GmToolsPopover.jsx';
import GmMapToolbar from './components/hud/GmMapToolbar.jsx';
import InventoryModal from './components/inventory/InventoryModal.jsx';
import ItemForgeModal from './components/inventory/ItemForgeModal.jsx';
import LootModal from './components/inventory/LootModal.jsx';
import TradeModal from './components/inventory/TradeModal.jsx';
import EconomyOverlays from './components/inventory/EconomyOverlays.jsx';
import { CincoinIcon } from './components/inventory/ItemCard.jsx';

const GM_QUICK_SPAWNS = [
  { label: 'มอนสเตอร์', role: 'monster', icon: '🐉', color: '#FB7185', hp: 24, ac: 13, speedFt: 6, dexMod: 2 },
  { label: 'ชาวบ้าน', role: 'npc', icon: '🏮', color: '#6EE7B7', hp: 10, ac: 10, speedFt: 5, dexMod: 0 },
];

const DARKVISION_STEPS = [0, 4, 6, 8];

function getMonsterTargetingHint(ability) {
  const shape = ability?.targeting?.shape || 'single';
  const rangeFt = ability?.targeting?.rangeFt ?? 0;
  if (shape === 'circle') return 'แตะช่องพื้นหรือฮีโร่ในระยะ ' + rangeFt + ' ft เพื่อระเบิด 3×3';
  if (shape === 'tile') return 'แตะช่องพื้นว่างในระยะ ' + rangeFt + ' ft เพื่อวาร์ปและระเบิด 3×3';
  if (shape === 'box2x2') return 'แตะช่องด้านหน้าเพื่อเลือกทิศฟันกวาดพื้นที่ 2×2';
  if (shape === 'line') return 'แตะเลือกทิศทางบนกระดานเพื่อยิงลำแสงกว้าง 3 ช่องสุดขอบแมพ';
  return 'แตะเลือกเป้าหมายบนกระดาน';
}

function formatMonsterSkillMeta(ab) {
  const shape = ab?.targeting?.shape || 'single';
  const parts = [];
  if (ab?.roll?.effectDice) {
    const prefix = ab.roll.effectType === 'heal' ? 'ฮีล ' : ab.roll.effectType === 'shield' ? 'โล่ ' : 'ดาเมจ ';
    parts.push(prefix + ab.roll.effectDice);
  } else if (ab?.roll?.effectType === 'status_only') {
    parts.push('บังคับทอย Save');
  }
  if (shape === 'line') parts.push('ลำแสง 3 ช่องสุดแมพ');
  else if (shape === 'circle') parts.push((ab?.flags?.spawnHazardZone ? 'อาณาเขต 3×3' : 'ระเบิด 3×3') + ' · ' + (ab.targeting.rangeFt || 5) + 'ft');
  else if (shape === 'tile') parts.push('วาร์ประเบิด 3×3 · ' + (ab.targeting.rangeFt || 5) + 'ft');
  else if (shape === 'box2x2') parts.push('ฟันกวาด 2×2 ด้านหน้า');
  else if (shape === 'chain') parts.push('ชิ่งสูงสุด ' + (ab.targeting.maxTargets || 3) + ' เป้า · ' + (ab.targeting.rangeFt || 5) + 'ft');
  else if (shape === 'self_aura') parts.push('รอบตัว รัศมี ' + (ab.targeting.radiusFt ?? 1) + 'ft');
  else if (shape === 'self') parts.push('ใส่ตัวเอง');
  else parts.push('ระยะ ' + (ab?.targeting?.rangeFt ?? 2) + 'ft');
  if (ab?.flags?.hitCount > 1) parts.push('ตีต่อเนื่อง ' + ab.flags.hitCount + ' ที');
  if (ab?.flags?.movement === 'dash_to_target') parts.push('พุ่งประชิด');
  if (ab?.flags?.pullFt > 0) parts.push('กระชาก ' + ab.flags.pullFt + 'ft');
  if (ab?.flags?.lifestealRatio > 0) parts.push('สูบเลือด ' + Math.round(ab.flags.lifestealRatio * 100) + '%');
  if (ab?.onHitStatus?.id && ENEMY_STATUS_MAP[ab.onHitStatus.id]) {
    const stDef = ENEMY_STATUS_MAP[ab.onHitStatus.id];
    const dcTag = ab.onHitStatus.dc >= 8 ? 'DC ' + ab.onHitStatus.dc : 'DC ออโต้';
    parts.push(stDef.icon + ' ' + stDef.label + ' (' + stDef.saveStat + ' ' + dcTag + ')');
  }
  return parts.join(' · ');
}

function stripParens(raw) {
  return String(raw || '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[:;]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function getInjuryStatus(hp, maxHp) {
  const safeMax = Math.max(1, Number(maxHp || 1));
  const safeHp = Math.max(0, Number(hp ?? 0));
  const pct = Math.max(0, Math.min(100, Math.round((safeHp / safeMax) * 100)));
  if (safeHp <= 0) return { label: 'หมดสติ', color: '#FB7185', pct: 0 };
  if (pct <= 25) return { label: 'บาดเจ็บวิกฤต', color: '#FB7185', pct };
  if (pct <= 50) return { label: 'บาดเจ็บหนัก', color: '#FB923C', pct };
  if (pct <= 85) return { label: 'บาดเจ็บเล็กน้อย', color: '#FACC15', pct };
  return { label: 'แข็งแรงดี', color: '#6EE7B7', pct };
}

function resolveTokenVisual(token) {
  if (!token) {
    return {
      avatar: '',
      palette: ['#F2C679', '#FFF3D1', '#3B3F58'],
      color: '#F2C679',
      blueprint: null,
    };
  }
  const bp =
    (token.characterId && getCharacterBlueprint(token.characterId)) ||
    CHARACTER_LIST.find((c) => c.nameTh === token.name || c.name === token.name) ||
    null;

  if (bp) {
    return {
      avatar: token.avatarUrl || bp.avatar,
      palette: bp.palette,
      color: bp.color,
      blueprint: bp,
    };
  }
  if (token.role === 'monster') {
    return {
      avatar: token.avatarUrl || '',
      palette: ['#881337', token.color || '#FB7185', '#4C0519'],
      color: token.color || '#FB7185',
      blueprint: null,
    };
  }
  if (token.role === 'npc') {
    return {
      avatar: token.avatarUrl || '',
      palette: ['#0F766E', token.color || '#A7F3D0', '#134E4A'],
      color: token.color || '#6EE7B7',
      blueprint: null,
    };
  }
  return {
    avatar: token.avatarUrl || '',
    palette: [token.color || '#F2C679', '#FFF3D1', '#3B3F58'],
    color: token.color || '#F2C679',
    blueprint: null,
  };
}

export default function App() {
  useSocketSync();

  const stageRef = useRef(null);
  const [activeTopMenu, setActiveTopMenu] = useState(null);
  const [rollRequestOpen, setRollRequestOpen] = useState(false);
  const [mapSettingsOpen, setMapSettingsOpen] = useState(false);
  const [sceneManagerOpen, setSceneManagerOpen] = useState(false);
  const [tokenForgeState, setTokenForgeState] = useState({
    open: false,
    editingToken: null,
    initialTab: 'forge',
  });
  const [handoutManagerOpen, setHandoutManagerOpen] = useState(false);
  const [hotbarExpanded, setHotbarExpanded] = useState(false);
  const [isMobileViewport, setIsMobileViewport] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(max-width: 640px)').matches
  );

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const mq = window.matchMedia('(max-width: 640px)');
    const onChange = (e) => setIsMobileViewport(e.matches);
    setIsMobileViewport(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);
  const activeHandout = useHandoutStore((s) => s.activeHandout);
  const [dialogueComposer, setDialogueComposer] = useState({
    open: false,
    token: null,
    isNarrator: false,
  });
  const [thoughtTokenId, setThoughtTokenId] = useState(null);
  const [selectedPortalId, setSelectedPortalId] = useState(null);
  const [selectedMonsterAbilityId, setSelectedMonsterAbilityId] = useState('');
  const [monsterRollMode, setMonsterRollMode] = useState('normal');

  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const isConnected = useRoomStore((s) => s.isConnected);
  const room = useRoomStore((s) => s.room);
  const [eventLibraryOpen, setEventLibraryOpen] = useState(false);
  const eventTemplates = useEventChoiceStore((s) => s.templates);
  const activeEventChoice = useEventChoiceStore((s) => s.activeSession);
  const sceneCrewpoints = useCrewpointStore((s) => s.crewpoints);
  const placingCrewpoint = useCrewpointStore((s) => s.placingPayload);
  const openCrewpointStudio = useCrewpointStore((s) => s.openStudio);
  const cancelPlacingCrewpoint = useCrewpointStore((s) => s.cancelPlacing);
  const activeSceneIdForCp = useMapStore((s) => s.map?.sceneId || s.activeSceneId || '');
  useEffect(() => {
    if (room?.code && activeSceneIdForCp) {
      socketActions.syncCrewpoints(room.code);
    }
  }, [room?.code, activeSceneIdForCp]);
  useEffect(() => {
    if (room?.code) {
      socketActions.syncEventChoices(room.code);
    }
  }, [room?.code]);
  const roomError = useRoomStore((s) => s.error);
  const players = useRoomStore((s) => s.players);
  const gmBypass = useRoomStore((s) => s.gmBypass);
  const toggleGmBypass = useRoomStore((s) => s.toggleGmBypass);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const selectToken = useRoomStore((s) => s.selectToken);

  const map = useMapStore((s) => s.map);
  const scenes = useMapStore((s) => s.scenes);
  const activeSceneId = useMapStore((s) => s.activeSceneId);
  const presets = useMapStore((s) => s.presets);
  const rawTokens = useMapStore((s) => s.tokens);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);
  const mapToolMode = useMapStore((s) => s.mapToolMode);
  const setMapToolMode = useMapStore((s) => s.setMapToolMode);

  const combatPhase = useCombatStore((s) => s.phase);
  useEffect(() => {
    if (combatPhase !== 'active') setHotbarExpanded(false);
  }, [combatPhase]);
  const pvpMode = useCombatStore((s) => s.pvpMode);
  const combatRound = useCombatStore((s) => s.round);
  const combatOrder = useCombatStore((s) => s.order);
  const combatTurnIndex = useCombatStore((s) => s.turnIndex);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const rollPrompt = useCombatStore((s) => s.rollPrompt);
  const targetingAbility = useCombatStore((s) => s.targetingAbility);
  const hoverTile = useCombatStore((s) => s.hoverTile);
  const setTargetingAbility = useCombatStore((s) => s.setTargetingAbility);
  const clearTargeting = useCombatStore((s) => s.clearTargeting);

  const itemTemplates = useInventoryStore((s) => s.templates);
  const openBag = useInventoryStore((s) => s.openBag);
  const openLoot = useInventoryStore((s) => s.openLoot);
  const setGmMasterBagOpen = useInventoryStore((s) => s.setGmMasterBagOpen);
  const setForgeOpen = useInventoryStore((s) => s.setForgeOpen);

  const tokens = useMemo(
    () => applyVfxOverrides(rawTokens, vfxOverrides),
    [rawTokens, vfxOverrides]
  );

  const isGMSession = session?.mode === 'gm';

  const playerVisibility = useMemo(() => {
    if (!session || isGMSession || !map || map.visionMode !== 'dynamic') return null;

    const myId = session.character?.blueprint?.id || '';
    const myName = session.character?.blueprint?.nameTh || '';
    const myHero = tokens.find(
      (t) => (myId && t.characterId === myId) || (myName && t.name === myName)
    );
    const viewers =
      myHero && (myHero.hp ?? 0) > 0
        ? [myHero]
        : tokens.filter((t) => t.role === 'hero' && (t.hp ?? 0) > 0);

    return computeSceneVisibility(map, tokens, viewers);
  }, [session, isGMSession, map, tokens]);

  const isPlayerInDarkness = Boolean(
    !isGMSession && map?.ambientLight === 'dark' && playerVisibility?.isInDarkness
  );

  const isSelectedTokenHidden = useMemo(() => {
    if (isGMSession || !selectedTokenId) return false;
    const tok = tokens.find((t) => t.id === selectedTokenId);
    if (!tok || tok.role === 'hero') return false;

    const cells = getTokenOccupiedTiles(tok);
    if (map?.fogEnabled && map?.fogTiles?.length > 0) {
      const anyOutsideFog = cells.some(
        (cell) => !isTileFogged(map.fogEnabled, map.fogTiles, cell.col, cell.row)
      );
      if (!anyOutsideFog) return true;
    }
    if (map?.visionMode === 'dynamic' && playerVisibility) {
      const anyVisible = cells.some((cell) =>
        playerVisibility.visibleKeys.has(tileKey(cell.col, cell.row))
      );
      if (!anyVisible) return true;
    }
    return false;
  }, [isGMSession, selectedTokenId, tokens, map, playerVisibility]);

  useEffect(() => {
    if (isSelectedTokenHidden) {
      selectToken(null);
    }
  }, [isSelectedTokenHidden, selectToken]);

  useEffect(() => {
    const handleFirstInteract = () => unlockAudio();
    window.addEventListener('pointerdown', handleFirstInteract, { once: true });
    window.addEventListener('keydown', handleFirstInteract, { once: true });
    return () => {
      window.removeEventListener('pointerdown', handleFirstInteract);
      window.removeEventListener('keydown', handleFirstInteract);
    };
  }, []);

  useEffect(() => {
    if (!activeTopMenu) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setActiveTopMenu(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeTopMenu]);

  useEffect(() => {
    setSelectedPortalId(null);
    setThoughtTokenId(null);
  }, [map?.sceneId]);

  useEffect(() => {
    if (!isGMSession || !targetingAbility) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') clearTargeting();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isGMSession, targetingAbility, clearTargeting]);

  useEffect(() => {
    if (combatPhase !== 'active') clearTargeting();
  }, [combatPhase, clearTargeting]);

  const lastAutoMonsterTurnRef = useRef('');

  useEffect(() => {
    if (!isGMSession || combatPhase !== 'active') {
      lastAutoMonsterTurnRef.current = '';
      return;
    }
    const entry = combatOrder?.[combatTurnIndex];
    const activeId = entry?.tokenId || entry?.id || '';
    if (!activeId) return;

    const turnKey = `${combatRound}:${combatTurnIndex}:${activeId}`;
    if (lastAutoMonsterTurnRef.current === turnKey) return;

    const activeTok = tokens.find((t) => t.id === activeId);
    if (!activeTok) return;

    lastAutoMonsterTurnRef.current = turnKey;
    if (activeTok.role !== 'monster' || (activeTok.hp ?? 0) <= 0) return;

    clearTargeting();
    selectToken(activeTok.id);
    const firstAb = getEffectiveMonsterAbilities(activeTok)[0];
    setSelectedMonsterAbilityId(firstAb?.id || '');
  }, [
    isGMSession,
    combatPhase,
    combatRound,
    combatTurnIndex,
    combatOrder,
    tokens,
    selectToken,
    clearTargeting,
  ]);

  useEffect(() => {
    if (!session || !isConnected) return;
    if (room?.code === session.roomCode) return;

    const playerName =
      session.mode === 'gm'
        ? 'Game Master'
        : session.character?.blueprint?.nameTh || 'นักผจญภัย';

    socketActions.joinRoom({
      roomCode: session.roomCode,
      playerName,
      isGM: session.mode === 'gm',
      characterId: session.character?.blueprint?.id || '',
    });
  }, [session, isConnected, room?.code]);

  if (!session) {
    return <CharacterLogin />;
  }

  if (!room) {
    return (
      <div className="auth-page" style={{ color: 'var(--gold)' }}>
        <div
          className="glass-panel"
          style={{
            padding: '20px 28px',
            display: 'grid',
            justifyItems: 'center',
            gap: 8,
            textAlign: 'center',
          }}
        >
          <Flame size={26} />
          <div>กำลังเปิดโต๊ะผจญภัย {session.roomCode}</div>
        </div>
      </div>
    );
  }

  const isGM = session.mode === 'gm';
  const isPrepMode = Boolean(isGM && map?.sceneId && activeSceneId && map.sceneId !== activeSceneId);
  const cachedBp = session.character?.blueprint || null;
  const freshBp = cachedBp?.id ? getCharacterBlueprint(cachedBp.id) : null;
  const myBlueprint = cachedBp
    ? {
        ...cachedBp,
        ...(freshBp || {}),
        race: {
          ...(cachedBp.race || {}),
          ...(freshBp?.race || {}),
        },
        resource: {
          ...(cachedBp.resource || {}),
          ...(freshBp?.resource || {}),
        },
      }
    : null;
  const liveCharacter = session.character
    ? { ...session.character, blueprint: myBlueprint }
    : null;

  const myModifiers = session.character?.computed?.modifiers || {};
  const mySkillBonuses = session.character?.computed?.skillBonuses || {};
  const myToken = myBlueprint
    ? tokens.find((t) => t.characterId === myBlueprint.id || t.name === myBlueprint.nameTh)
    : null;

  const selectedToken = !isSelectedTokenHidden
    ? tokens.find((t) => t.id === selectedTokenId) || null
    : null;
  const selectedVisual = resolveTokenVisual(selectedToken);
  const selectedDisplayName = getDisplayTokenName(selectedToken, isGM);
  const selectedScriptLines = parseDialogueScript(selectedToken?.dialogueScript);

  // ป้ายชื่อ 3 บรรทัด + พื้นหลัง 3 สี + ตัวกรองความเป็นส่วนตัวสำหรับโทเคนฮีโร่
  const selectedHeroBp = selectedToken?.role === 'hero' ? selectedVisual.blueprint : null;
  const selectedHeroTitle = stripParens(selectedHeroBp?.title || selectedToken?.title);
  const selectedHeroArchetype = stripParens(
    selectedHeroBp?.classArchetype || selectedHeroBp?.className
  );
  const selectedHeroRace = stripParens(
    selectedHeroBp?.race?.nameTh || selectedHeroBp?.race?.name
  );
  const selectedHeroMetaLine = [selectedHeroArchetype, selectedHeroRace]
    .filter(Boolean)
    .join(' · ');

  const isViewingOwnHero = Boolean(
    selectedToken && myToken && selectedToken.id === myToken.id
  );
  const isViewingOtherHero = Boolean(
    !isGM && selectedToken?.role === 'hero' && !isViewingOwnHero
  );
  const selectedInjury = selectedToken
    ? getInjuryStatus(selectedToken.hp, selectedToken.maxHp)
    : null;

  const selectedHeroCardBg =
    selectedHeroBp && Array.isArray(selectedVisual.palette) && selectedVisual.palette.length >= 3
      ? `linear-gradient(125deg, ${selectedVisual.palette[0]}24 0%, ${selectedVisual.palette[1]}1C 52%, ${selectedVisual.palette[2]}2C 100%), rgba(18, 22, 34, 0.92)`
      : undefined;

  const canEditSelectedThought = Boolean(
    selectedToken && (isGM || isViewingOwnHero)
  );
  const canOpenSelectedBag = Boolean(
    selectedToken && selectedToken.role === 'hero' && (isGM || isViewingOwnHero)
  );
  const thoughtTargetToken = thoughtTokenId
    ? tokens.find((t) => t.id === thoughtTokenId) || null
    : null;

  const selectedPortal =
    isGM && selectedPortalId
      ? (map?.portals || []).find((p) => p.id === selectedPortalId) || null
      : null;
  const selectedPortalDest = selectedPortal
    ? scenes.find((s) => s.sceneId === selectedPortal.targetSceneId) || null
    : null;

  const activeEntry = combatPhase === 'active' ? combatOrder[combatTurnIndex] : null;
  const isMyTurn = Boolean(myToken && activeEntry?.tokenId === myToken.id);
  const heroTokens = tokens.filter((t) => t.role === 'hero');
  const livingHeroes = heroTokens.filter((t) => (t.hp ?? 0) > 0);
  const isPendingAttackActive = Boolean(reactionPrompt?.pendingAttack);

  const selectedEntry = selectedToken
    ? combatOrder.find((o) => o.tokenId === selectedToken.id)
    : null;
  const isSelectedTurn = Boolean(selectedToken && activeEntry?.tokenId === selectedToken.id);
  const selectedDead = Boolean(selectedToken && (selectedToken.hp ?? 0) <= 0);
  const selectedMoveLock = (selectedToken?.statuses || []).find((s) => s.lockMove) || null;
  const selectedActionLock = (selectedToken?.statuses || []).find((s) => s.lockAction) || null;
  const selectedMaxMove = Number(
    selectedEntry?.maxMovementFt ?? selectedToken?.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT
  );
  const selectedMoveLeft = Number(selectedEntry?.movementLeftFt ?? selectedMaxMove);
  const selectedActionUsed = Boolean(selectedEntry?.actionUsed);
  const selectedEscapeStatuses = (selectedToken?.statuses || []).filter((s) => s.escapeStat);
  const selectedSingleHitShield = Boolean(
    selectedToken?.shieldBreakOnHit || selectedToken?.shieldCharges === 1
  );

  const selectedLootSummary = getTokenLootSummary(selectedToken);
  const selectedDistTiles =
    myToken && selectedToken ? getTokenTileDistance(myToken, selectedToken) : Infinity;
  const selectedInInteractRange =
    isGM ||
    Boolean(
      myToken &&
        (myToken.hp ?? 0) > 0 &&
        selectedToken &&
        isWithinInteractRange(myToken, selectedToken, INTERACT_RANGE_TILES)
    );
  const showSearchCorpseBtn = Boolean(
    selectedToken && selectedToken.role !== 'hero' && selectedDead
  );
  const showGmQuickLootBtn = Boolean(
    isGM && selectedToken && selectedToken.role !== 'hero' && !selectedDead
  );
  const showMerchantTradeSection = Boolean(
    selectedToken &&
      selectedToken.role === 'npc' &&
      !selectedDead &&
      selectedToken.isMerchant
  );

  const livingMonsters = tokens.filter((t) => t.role === 'monster' && (t.hp ?? 0) > 0);
  const selectedMonsterAbilities =
    selectedToken?.role === 'monster' ? getEffectiveMonsterAbilities(selectedToken) : [];
  const activeMonsterAbility =
    selectedMonsterAbilities.find((a) => a.id === selectedMonsterAbilityId) ||
    selectedMonsterAbilities[0] ||
    null;
  const activeMonsterUsesLeft =
    selectedToken && activeMonsterAbility?.cost?.type === 'per_combat'
      ? Number(selectedToken.usesRemaining?.[activeMonsterAbility.id] ?? activeMonsterAbility.cost.amount)
      : null;
  const isActiveMonsterOutOfUses =
    activeMonsterUsesLeft !== null && activeMonsterUsesLeft <= 0 && !gmBypass;
  const isActiveMonsterBoardTarget = isMonsterBoardTargetShape(
    activeMonsterAbility?.targeting?.shape
  );
  const isActiveMonsterSelfShape = isMonsterSelfShape(
    activeMonsterAbility?.targeting?.shape
  );
  const isArmedThisMonsterAbility = Boolean(
    targetingAbility &&
      selectedToken &&
      targetingAbility.casterTokenId === selectedToken.id &&
      targetingAbility.ability?.id === activeMonsterAbility?.id
  );

  const canGmAttackSelected =
    Boolean(selectedToken) &&
    !isPrepMode &&
    !isPendingAttackActive &&
    selectedToken.role === 'monster' &&
    combatPhase === 'active' &&
    !selectedDead &&
    (gmBypass || (isSelectedTurn && !selectedActionUsed && !selectedActionLock));

  const isPlayerReactionOpen = Boolean(
    !isGM &&
      combatPhase === 'active' &&
      reactionPrompt &&
      myBlueprint?.id &&
      (reactionPrompt.candidates || []).some((c) => c.characterId === myBlueprint.id)
  );

  const toggleTopMenu = (menuId) => {
    setActiveTopMenu((prev) => (prev === menuId ? null : menuId));
  };

  const handleSelectPortal = (portal) => {
    if (!portal) {
      setSelectedPortalId(null);
      return;
    }
    selectToken(null);
    setSelectedPortalId(portal.id);
  };

  const handleCycleTokenLight = (tok) => {
    if (!tok || !room?.code) return;
    const curR = Number(tok.lightRadiusFt || 0);
    const curIdx = LIGHT_PRESETS.findIndex((p) => p.radiusFt === curR);
    const nextPreset = LIGHT_PRESETS[(curIdx + 1) % LIGHT_PRESETS.length];
    socketActions.updateTokenVision({
      roomCode: room.code,
      tokenId: tok.id,
      lightRadiusFt: nextPreset.radiusFt,
      lightColor: nextPreset.color,
    });
  };

  const handleCycleTokenDarkvision = (tok) => {
    if (!tok || !room?.code) return;
    const curDv = Number(tok.darkvisionFt || 0);
    const curIdx = DARKVISION_STEPS.indexOf(curDv);
    const nextDv = DARKVISION_STEPS[(curIdx + 1) % DARKVISION_STEPS.length];
    socketActions.updateTokenVision({
      roomCode: room.code,
      tokenId: tok.id,
      darkvisionFt: nextDv,
    });
  };

  const handleCycleMonsterRollMode = () => {
    setMonsterRollMode((prev) =>
      prev === 'normal' ? 'avs' : prev === 'avs' ? 'dis' : 'normal'
    );
  };

  const handleQuickSpawn = (preset) => {
    const maxCols = map?.cols || BOARD_CONFIG.DEFAULT_COLS;
    const maxRows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS;
    const col = Math.floor(Math.min(maxCols - 1, 2 + Math.random() * Math.max(1, maxCols - 4)));
    const row = Math.floor(Math.min(maxRows - 1, 2 + Math.random() * Math.max(1, maxRows - 4)));
    socketActions.addToken({
      roomCode: room.code,
      token: {
        name: `${preset.label} #${rawTokens.length + 1}`,
        role: preset.role,
        icon: preset.icon,
        color: preset.color,
        hp: preset.hp,
        maxHp: preset.hp,
        ac: preset.ac,
        speedFt: preset.speedFt,
        dexMod: preset.dexMod,
        col,
        row,
      },
    });
  };

  const handleZoomBy = (factor) => {
    const stage = stageRef.current;
    if (!stage) return;
    const oldScale = stage.scaleX();
    const newScale = Math.max(0.38, Math.min(2.2, oldScale * factor));
    const center = { x: stage.width() / 2, y: stage.height() / 2 };
    const pointTo = {
      x: (center.x - stage.x()) / oldScale,
      y: (center.y - stage.y()) / oldScale,
    };
    stage.scale({ x: newScale, y: newScale });
    stage.position({
      x: center.x - pointTo.x * newScale,
      y: center.y - pointTo.y * newScale,
    });
  };

  const handleResetCamera = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const isMobile = window.innerWidth <= 640;
    const targetScale = isMobile ? 0.68 : 1;
    const boardW = (map?.cols || BOARD_CONFIG.DEFAULT_COLS) * BOARD_CONFIG.TILE_SIZE;
    const boardH = (map?.rows || BOARD_CONFIG.DEFAULT_ROWS) * BOARD_CONFIG.TILE_SIZE;
    stage.scale({ x: targetScale, y: targetScale });
    stage.position({
      x: Math.round((stage.width() - boardW * targetScale) / 2),
      y: Math.round((stage.height() - boardH * targetScale) / 2),
    });
  };

  const handleLogout = () => {
    setActiveTopMenu(null);
    setRollRequestOpen(false);
    setMapSettingsOpen(false);
    setSceneManagerOpen(false);
    setTokenForgeState({ open: false, editingToken: null, initialTab: 'forge' });
    setDialogueComposer({ open: false, token: null, isNarrator: false });
    setThoughtTokenId(null);
    setSelectedPortalId(null);
    logout();
    useRoomStore.getState().leaveRoom();
    useMapStore.getState().resetMap();
    useCombatStore.getState().resetCombat();
    useInventoryStore.getState().resetInventoryUi();
    if (socket.connected) {
      socket.disconnect();
      setTimeout(() => {
        if (!socket.connected) socket.connect();
      }, 120);
    }
  };

  return (
    <div className="canvas-shell">
      <BattleCanvas
        stageRef={stageRef}
        selectedPortalId={selectedPortalId}
        onSelectPortal={handleSelectPortal}
      />

      <PixiVfxOverlay stageRef={stageRef} />

      <div className="tabletop-vignette" />

      <BurstCutInOverlay />

      <SceneTransitionOverlay />

      <DialogueOverlay isGM={isGM} roomCode={room.code} />
      {isGM && (
        <EventLibraryModal
          isOpen={eventLibraryOpen}
          onClose={() => setEventLibraryOpen(false)}
          roomCode={room.code}
        />
      )}
      <ActionChoiceBar isGM={isGM} roomCode={room.code} />
      <DiceChoiceOverlay isGM={isGM} roomCode={room.code} />
      <CrewpointModal isGM={isGM} roomCode={room.code} />
      {isGM && <CrewpointStudioModal roomCode={room.code} />}
      {isGM && <GmScriptCueOverlay />}
      {isGM && placingCrewpoint && (
        <div
          className="glass-panel hud-interactive"
          style={{
            position: 'fixed',
            top: 'calc(62px + var(--safe-top))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 75,
            padding: '8px 14px',
            borderRadius: 999,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 10,
            borderColor: '#FACC15',
            background: 'rgba(12, 16, 30, 0.96)',
            boxShadow: '0 10px 30px rgba(0,0,0,0.65), 0 0 20px rgba(250, 204, 21, 0.28)',
          }}
        >
          <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#FEF08A' }}>
            ✨ คลิกช่องบนแผนที่เพื่อปัก Crewpoint: {placingCrewpoint.title}
          </span>
          <button
            type="button"
            className="btn-ghost"
            onClick={cancelPlacingCrewpoint}
            style={{ minHeight: 26, padding: '2px 10px', fontSize: '0.7rem', color: '#FDA4AF' }}
          >
            ยกเลิก
          </button>
        </div>
      )}
      <HandoutOverlay isGM={isGM} roomCode={room.code} />
      {isGM && (
        <HandoutManagerModal
          isOpen={handoutManagerOpen}
          onClose={() => setHandoutManagerOpen(false)}
          roomCode={room.code}
        />
      )}

      <EconomyOverlays />

      <InventoryModal />

      <LootModal />

      <TradeModal />

      {isGM && <ItemForgeModal />}

      <ThoughtBubblePopover
        isOpen={Boolean(thoughtTargetToken)}
        onClose={() => setThoughtTokenId(null)}
        roomCode={room.code}
        token={thoughtTargetToken}
      />

      {!isGM && (
        <TurnEdgeGlow
          active={isMyTurn}
          color={myBlueprint?.color || '#F2C679'}
          palette={myBlueprint?.palette || null}
          characterName={myBlueprint?.nameTh || ''}
          round={combatRound}
        />
      )}

      <InitiativeRollModal isGM={isGM} myTokenId={myToken?.id} />

      {isGM && (
        <SceneManagerDrawer
          isOpen={sceneManagerOpen}
          onClose={() => setSceneManagerOpen(false)}
          roomCode={room.code}
          onOpenMapSettings={() => setMapSettingsOpen(true)}
        />
      )}

      {isGM && (
        <MapSettingsModal
          isOpen={mapSettingsOpen}
          onClose={() => setMapSettingsOpen(false)}
          roomCode={room.code}
          map={map}
        />
      )}

      {isGM && (
        <TokenForgeModal
          isOpen={tokenForgeState.open}
          onClose={() =>
            setTokenForgeState({ open: false, editingToken: null, initialTab: 'forge' })
          }
          roomCode={room.code}
          editingToken={tokenForgeState.editingToken}
          initialTab={tokenForgeState.initialTab}
        />
      )}

      {isGM && (
        <GmDialogueComposerModal
          isOpen={dialogueComposer.open}
          onClose={() =>
            setDialogueComposer({ open: false, token: null, isNarrator: false })
          }
          roomCode={room.code}
          token={dialogueComposer.token}
          initialNarrator={dialogueComposer.isNarrator}
        />
      )}

      {isGM && (
        <GmRollRequestModal
          isOpen={rollRequestOpen}
          onClose={() => setRollRequestOpen(false)}
          roomCode={room.code}
          tokens={tokens}
        />
      )}

      <RollPromptModal
        isGM={isGM}
        myCharacterId={myBlueprint?.id || ''}
        roomCode={room.code}
      />

      <div className="hud-layer">
        {activeTopMenu && (
          <div
            aria-hidden="true"
            onClick={() => setActiveTopMenu(null)}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 34,
              pointerEvents: 'auto',
            }}
          />
        )}

        {/* แถบด้านบน */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div
            className="hud-row"
            style={{
              position: 'relative',
              zIndex: 45,
              display: 'flex',
              flexDirection: 'row',
              flexWrap: 'nowrap',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              width: '100%',
            }}
          >
            <RoomMenuDrawer
              roomCode={room.code}
              players={players}
              isOpen={activeTopMenu === 'room'}
              onToggle={() => toggleTopMenu('room')}
              onClose={() => setActiveTopMenu(null)}
              onLogout={handleLogout}
            />

            <div
              className="glass-panel hud-interactive hud-top-actions"
              style={{
                display: 'inline-flex',
                flexDirection: 'row',
                flexWrap: 'nowrap',
                alignItems: 'center',
                gap: 4,
                height: 38,
                padding: '0 6px',
                width: 'auto',
                flexShrink: 0,
                pointerEvents: 'auto',
              }}
            >
              {pvpMode !== 'coop' && (
                <span
                  className="badge-pill"
                  title={pvpMode === 'ffa' ? 'โหมด PVP ดวลเดี่ยว: ทุกคนโจมตีและโต้ตอบกันได้' : 'โหมด PVP แบ่งทีม: ต่อสู้ตามสีทีม'}
                  style={{
                    padding: '3px 8px',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: pvpMode === 'ffa' ? '#FDA4AF' : '#7DD3FC',
                    borderColor: pvpMode === 'ffa' ? 'rgba(244, 63, 94, 0.6)' : 'rgba(56, 189, 248, 0.6)',
                    background: pvpMode === 'ffa' ? 'rgba(244, 63, 94, 0.18)' : 'rgba(56, 189, 248, 0.18)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {pvpMode === 'ffa' ? '⚔️ PVP FFA' : '🚩 PVP ทีม'}
                </span>
              )}

              {isGM && (
                <GmToolsPopover
                  isOpen={activeTopMenu === 'gm'}
                  onToggle={() => toggleTopMenu('gm')}
                  onClose={() => setActiveTopMenu(null)}
                  combatPhase={combatPhase}
                  pvpMode={pvpMode}
                  onChangePvpMode={(mode) => socketActions.setPvpMode(room.code, mode)}
                  gmBypass={gmBypass}
                  onToggleBypass={toggleGmBypass}
                  onStartCombat={() => socketActions.startCombat(room.code)}
                  onRestParty={() => socketActions.restParty(room.code, 'long')}
                  onOpenRollRequest={() => setRollRequestOpen(true)}
                  onOpenSceneManager={() => setSceneManagerOpen(true)}
                  onOpenMapSettings={() => setMapSettingsOpen(true)}
                  onToggleMapBrush={() =>
                    setMapToolMode(mapToolMode === 'none' ? 'wall_add' : 'none')
                  }
                  onOpenTokenForge={() =>
                    setTokenForgeState({
                      open: true,
                      editingToken: null,
                      initialTab: presets.length > 0 ? 'presets' : 'forge',
                    })
                  }
                  onOpenNarratorDialogue={() =>
                    setDialogueComposer({ open: true, token: null, isNarrator: true })
                  }
                  onOpenHandoutManager={() => setHandoutManagerOpen(true)}
                  hasActiveHandout={Boolean(activeHandout)}
                  onOpenEventLibrary={() => setEventLibraryOpen(true)}
                  eventTemplateCount={eventTemplates.length}
                  hasActiveEventChoice={Boolean(activeEventChoice)}
            onOpenCrewpointStudio={() => openCrewpointStudio()}
            crewpointCount={sceneCrewpoints.length}
                  onOpenMasterBag={() => {
                    openBag(null);
                    setGmMasterBagOpen(true);
                  }}
                  onOpenItemForge={() => setForgeOpen(true)}
                  sceneCount={scenes.length || 1}
                  presetCount={presets.length || 0}
                  itemTemplateCount={itemTemplates.length || 0}
                  isPrepMode={isPrepMode}
                  isMapBrushActive={mapToolMode !== 'none'}
                  hasActiveRollPrompt={Boolean(rollPrompt)}
                  quickSpawns={GM_QUICK_SPAWNS}
                  onQuickSpawn={handleQuickSpawn}
                />
              )}

              <DiceTray
                actorName={isGM ? 'Game Master' : myBlueprint?.nameTh || 'นักผจญภัย'}
                onOpenRollRequest={() => setRollRequestOpen(true)}
                hasActiveRollPrompt={Boolean(rollPrompt)}
                actorColor={isGM ? '#F2C679' : myBlueprint?.color || '#F2C679'}
                statModifiers={myModifiers}
                skillBonuses={mySkillBonuses}
                isOpen={activeTopMenu === 'dice'}
                onToggle={() => toggleTopMenu('dice')}
                onClose={() => setActiveTopMenu(null)}
              />

              <CombatLogDrawer
                isOpen={activeTopMenu === 'log'}
                onToggle={() => toggleTopMenu('log')}
                onClose={() => setActiveTopMenu(null)}
              />

              <SettingsPopover
                isOpen={activeTopMenu === 'settings'}
                onToggle={() => toggleTopMenu('settings')}
                onClose={() => setActiveTopMenu(null)}
                onZoomIn={() => handleZoomBy(1.18)}
                onZoomOut={() => handleZoomBy(0.85)}
                onResetCamera={handleResetCamera}
              />
            </div>
          </div>

          <InitiativeBar isGM={isGM} myTokenId={myToken?.id} />

          {isGM && (
            <GmPrepModeBanner
              roomCode={room.code}
              onOpenSceneManager={() => setSceneManagerOpen(true)}
            />
          )}

          {roomError && (
            <div
              className="glass-panel"
              style={{
                alignSelf: 'center',
                padding: '7px 14px',
                fontSize: '0.8rem',
                color: '#FDA4AF',
                background: 'rgba(30, 14, 22, 0.92)',
                maxWidth: '94vw',
                textAlign: 'center',
              }}
            >
              {roomError}
            </div>
          )}
        </div>

        {/* แถบด้านล่าง */}
        <div className="hud-bottom-stack">
          {!isGM && isPlayerInDarkness && myToken && !isPlayerReactionOpen && (
            <div
              className="glass-panel hud-interactive"
              style={{
                alignSelf: 'center',
                padding: '7px 12px',
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 8,
                fontSize: '0.74rem',
                color: '#E9D5FF',
                background: 'rgba(18, 13, 34, 0.92)',
                pointerEvents: 'auto',
              }}
            >
              <Moon size={14} color="#C4B5FD" />
              <span>อยู่ในความมืดสนิท — แจ้ง GM หากจุดคบเพลิงหรือร่ายเวทแสง</span>
            </div>
          )}

          {isGM && (
            <GmMapToolbar
              roomCode={room.code}
              map={map}
              onOpenSceneManager={() => setSceneManagerOpen(true)}
            />
          )}

          {isGM && combatPhase === 'active' && targetingAbility && (() => {
            const armedAb = targetingAbility.ability;
            const armedCaster = tokens.find((t) => t.id === targetingAbility.casterTokenId);
            const accent = armedAb?.vfxColor || '#FB7185';
            return (
              <div
                data-banner="gm-targeting-banner"
                className="glass-panel hud-interactive"
                style={{
                  alignSelf: 'center',
                  padding: '8px 12px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  flexWrap: 'wrap',
                  maxWidth: 'min(640px, 100%)',
                  background: `${accent}22`,
                  border: `1.5px solid ${accent}`,
                  boxShadow: `0 0 22px ${accent}44`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', fontSize: '0.76rem' }}>
                  <Crosshair size={15} color={accent} />
                  <strong style={{ color: '#FFFBEB' }}>
                    {armedCaster?.name || "มอนสเตอร์"} · {armedAb?.nameTh}
                  </strong>
                  <span style={{ color: '#E2E8F0', fontSize: '0.72rem' }}>
                    {getMonsterTargetingHint(armedAb)}
                  </span>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  {hoverTile && (
                    <button
                      type="button"
                      className="btn-gold"
                      onClick={() => {
                        socketActions.castAbility({
                          roomCode: room.code,
                          casterTokenId: targetingAbility.casterTokenId,
                          abilityId: armedAb.id,
                          targetTokenId: targetingAbility.casterTokenId,
                          targetTile: hoverTile,
                          customAbility: targetingAbility.customAbility || armedAb,
                          rollMode: targetingAbility.rollMode || monsterRollMode,
                          gmBypass: Boolean(targetingAbility.gmBypass),
                        });
                        clearTargeting();
                      }}
                      style={{
                        minHeight: 32,
                        padding: '4px 10px',
                        fontSize: '0.72rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Sparkles size={12} /> ยืนยันช่อง {hoverTile.col} · {hoverTile.row}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={clearTargeting}
                    style={{
                      minHeight: 32,
                      padding: '4px 9px',
                      fontSize: '0.72rem',
                      color: '#FDA4AF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <X size={13} /> ยกเลิก
                  </button>
                </div>
              </div>
            );
          })()}

          <ReactionPromptModal
            isGM={isGM}
            myCharacterId={myBlueprint?.id || ''}
            myTokenId={myToken?.id || ''}
          />

          {session.mode === 'player' && combatPhase === 'active' && (
            <ActionHotbar
              character={liveCharacter}
              isMobile={isMobileViewport}
              onExpandedChange={setHotbarExpanded}
            />
          )}

          <div className="hud-bottom-row">
            {session.mode === 'player' ? (
              <CharacterDock
                character={liveCharacter}
                isMobile={isMobileViewport}
                hideDockCard={Boolean(
                  isMobileViewport &&
                    ((selectedToken && !isPlayerReactionOpen) ||
                      (combatPhase === 'active' && hotbarExpanded))
                )}
              />
            ) : (
              <div
                className="glass-panel hud-interactive hide-mobile"
                style={{
                  padding: '6px 11px',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 8,
                  fontSize: '0.74rem',
                  color: isPrepMode ? '#E9D5FF' : gmBypass ? '#FDBA74' : 'var(--gold)',
                }}
              >
                {isPrepMode ? (
                  <Eye size={14} color="#C4B5FD" />
                ) : gmBypass ? (
                  <Unlock size={14} color="#FB923C" />
                ) : (
                  <Crown size={14} color="var(--gold)" />
                )}
                <span>
                  {isPrepMode
                    ? `แอบจัดฉาก ${map?.name}`
                    : gmBypass
                      ? 'โหมดจัดฉาก ข้ามเงื่อนไขชั่วคราว'
                      : `ฉาก ${map?.name || 'ลานคบเพลิงแห่งฮอไรซอน'}`}
                </span>
                {!isPrepMode && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => socketActions.restParty(room.code, 'short')}
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.7rem',
                      color: '#FDBA74',
                      borderColor: 'rgba(251, 146, 60, 0.45)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                    title="พักผ่อนระยะสั้น ฟื้นพลังงานเต็มและรีเซ็ตสกิลพักสั้น"
                  >
                    <Flame size={12} /> พักสั้น
                  </button>
                )}
              </div>
            )}

            {/* การ์ดควบคุมหมุดประตูวาร์ป */}
            {isGM && selectedPortal && !selectedToken && (
              <div
                className="glass-panel hud-interactive"
                style={{
                  padding: '10px 13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxWidth: 'min(440px, 100%)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <DoorOpen size={18} color="#38BDF8" style={{ flexShrink: 0 }} />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontSize: '0.86rem',
                          fontWeight: 700,
                          color: '#E0F2FE',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ประตูสู่ {selectedPortalDest?.name || selectedPortal.label}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        พิกัดช่อง {selectedPortal.col} · {selectedPortal.row}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost hud-icon-btn"
                    onClick={() => setSelectedPortalId(null)}
                    aria-label="ปิดหน้าต่าง"
                  >
                    <X size={14} />
                  </button>
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={combatPhase !== 'idle'}
                    onClick={() => {
                      socketActions.triggerPortal(room.code, selectedPortal.id, true);
                      setSelectedPortalId(null);
                    }}
                    style={{
                      minHeight: 34,
                      padding: '6px 11px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <Play size={12} /> เข้าฉากนี้
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      socketActions.previewScene(room.code, selectedPortal.targetSceneId);
                      setSelectedPortalId(null);
                    }}
                    style={{
                      minHeight: 34,
                      padding: '6px 9px',
                      fontSize: '0.73rem',
                      color: '#E9D5FF',
                      borderColor: 'rgba(192, 132, 252, 0.45)',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Eye size={13} /> ดูฉากปลายทาง
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      socketActions.deletePortal(room.code, selectedPortal.id);
                      setSelectedPortalId(null);
                    }}
                    style={{
                      minHeight: 34,
                      padding: '6px 9px',
                      fontSize: '0.73rem',
                      color: '#FDA4AF',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Trash2 size={13} /> ลบหมุด
                  </button>
                </div>
              </div>
            )}

            {/* การ์ดควบคุมโทเคนที่เลือก */}
            {selectedToken && !isPlayerReactionOpen && (
              <div
                className="glass-panel hud-interactive selected-token-card"
                style={{
                  padding: '10px 13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxWidth: 'min(560px, 100%)',
                  background: selectedHeroCardBg,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                    <CharacterAvatar
                      src={selectedVisual.avatar}
                      icon={selectedToken.icon}
                      alt={selectedDisplayName}
                      palette={selectedVisual.palette}
                      size={isMobileViewport ? 36 : 42}
                      dead={selectedDead}
                    />
                    <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 2 }}>
                      {/* บรรทัดหลัก: ชื่อเต็ม - ฉายาอาชีพ */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: isMobileViewport ? '0.8rem' : '0.9rem',
                            lineHeight: 1.25,
                            color: selectedDead ? 'var(--text-muted)' : selectedVisual.color,
                            whiteSpace: 'normal',
                            wordBreak: 'break-word',
                          }}
                        >
                          <span>{selectedDisplayName}</span>
                          {selectedToken.role === 'hero' && selectedHeroTitle && (
                            <span style={{ fontWeight: 600, color: '#F3ECE0', opacity: 0.9 }}>
                              {' - '}
                              {selectedHeroTitle}
                            </span>
                          )}
                          {selectedToken.role !== 'hero' &&
                            selectedToken.title &&
                            (!selectedToken.hideName || isGM) && (
                              <span style={{ fontWeight: 500, color: '#E2E8F0', opacity: 0.86 }}>
                                {' - '}
                                {selectedToken.title}
                              </span>
                            )}
                        </span>
                        {getTokenSpan(selectedToken) === 2 && (
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '1px 6px',
                              fontSize: '0.62rem',
                              color: '#FDE68A',
                              borderColor: '#F59E0B',
                              background: 'rgba(245, 158, 11, 0.2)',
                            }}
                          >
                            2×2
                          </span>
                        )}
                        {!selectedDead && selectedToken.role === 'npc' && selectedToken.isMerchant && (
                          <span
                            className="badge-pill"
                            style={{
                              padding: '1px 7px',
                              fontSize: '0.64rem',
                              color: '#FEF08A',
                              borderColor: 'rgba(245, 208, 116, 0.52)',
                              background: 'rgba(161, 98, 7, 0.28)',
                            }}
                          >
                            <ArrowLeftRight size={10} />
                            <span>{selectedToken.merchantTitle || 'แลกเปลี่ยนซื้อขาย'}</span>
                          </span>
                        )}
                        {isGM && selectedToken.hideName && (
                          <span
                            style={{
                              fontSize: '0.66rem',
                              color: '#C084FC',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <EyeOff size={11} />
                            <span>{selectedToken.hiddenName || '???'}</span>
                          </span>
                        )}
                      </div>

                      {/* บรรทัดรอง: อาชีพ - เผ่าพันธุ์ */}
                      {selectedToken.role === 'hero' && selectedHeroMetaLine && (
                        <div
                          style={{
                            fontSize: isMobileViewport ? '0.67rem' : '0.7rem',
                            color: 'var(--text-muted)',
                            lineHeight: 1.22,
                            whiteSpace: 'normal',
                            wordBreak: 'break-word',
                          }}
                        >
                          {String(selectedHeroMetaLine).replace(/\s*[·•]\s*/g, ' - ')}
                        </div>
                      )}

                      {selectedToken.thoughtText && !selectedDead && (
                        <div
                          style={{
                            fontSize: '0.71rem',
                            color: selectedToken.thoughtType === 'action' ? '#FDE68A' : '#E9D5FF',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            marginTop: 1,
                          }}
                        >
                          {selectedToken.thoughtType === 'action' ? (
                            <Sparkles size={11} style={{ flexShrink: 0 }} />
                          ) : (
                            <Cloud size={11} style={{ flexShrink: 0 }} />
                          )}
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {selectedToken.thoughtText}
                          </span>
                        </div>
                      )}

                      {/* ค่าพลัง: เพื่อนร่วมทีมดูโทเคนฮีโร่คนอื่นจะเห็นเฉพาะแถบสภาพบาดเจ็บ ซ่อนข้อมูลส่วนตัวทั้งหมด */}
                      {isViewingOtherHero && selectedInjury ? (
                        <div style={{ display: 'grid', gap: 4, marginTop: 4, maxWidth: 230 }}>
                          <div
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 8,
                              fontSize: '0.71rem',
                              fontWeight: 700,
                            }}
                          >
                            <span
                              style={{
                                color: selectedInjury.color,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              {selectedDead ? <Skull size={12} /> : <Heart size={11} />}
                              <span>{selectedInjury.label}</span>
                            </span>
                            {(selectedToken.shield || 0) > 0 && (
                              <span
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 3,
                                  color: '#6EE7B7',
                                  fontSize: '0.68rem',
                                }}
                              >
                                <Shield size={11} />
                                <span>มีโล่ป้องกัน</span>
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              width: '100%',
                              height: 6,
                              borderRadius: 999,
                              background: 'rgba(255, 255, 255, 0.12)',
                              overflow: 'hidden',
                            }}
                          >
                            <div
                              style={{
                                width: `${selectedInjury.pct}%`,
                                height: '100%',
                                borderRadius: 999,
                                background: selectedInjury.color,
                                transition: 'width 0.25s ease',
                              }}
                            />
                          </div>
                        </div>
                      ) : (
                        <div
                          style={{
                            fontSize: '0.72rem',
                            color: 'var(--text-muted)',
                            display: 'flex',
                            flexWrap: 'wrap',
                            alignItems: 'center',
                            gap: 7,
                            marginTop: 2,
                          }}
                        >
                          <span>
                            HP {selectedToken.hp}/{selectedToken.maxHp}
                          </span>
                          {(selectedToken.shield || 0) > 0 && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#6EE7B7' }}>
                              <Shield size={11} />
                              <span>
                                {selectedToken.shield}
                                {selectedSingleHitShield ? '×1' : ''}
                              </span>
                            </span>
                          )}
                          {selectedToken.role === 'hero' && (
                            <>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: selectedVisual.color }}>
                                <Zap size={11} />
                                <span>
                                  {selectedToken.energy ?? 0}/{selectedToken.maxEnergy ?? 6}
                                </span>
                              </span>
                              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 2, color: '#E879F9' }}>
                                <Star size={11} />
                                <span>{selectedToken.burstGauge ?? 0}%</span>
                              </span>
                            </>
                          )}
                          {isGM && <span>AC {selectedToken.ac}</span>}
                          <span>{selectedToken.speedFt} ft</span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                    {canOpenSelectedBag && (
                      <button
                        type="button"
                        className="btn-ghost hud-icon-btn"
                        onClick={() => openBag(selectedToken.id)}
                        title={`เปิดกระเป๋า ${selectedToken.name}`}
                        style={{
                          color: '#FEF3C7',
                          borderColor: 'rgba(196, 146, 98, 0.56)',
                          background: 'rgba(110, 68, 38, 0.44)',
                        }}
                      >
                        <Backpack size={14} color="#F5D08A" />
                      </button>
                    )}

                    {canEditSelectedThought && (
                      <button
                        type="button"
                        className="btn-ghost hud-icon-btn"
                        disabled={selectedDead && !selectedToken.thoughtText}
                        onClick={() => setThoughtTokenId(selectedToken.id)}
                        title={
                          selectedToken.thoughtText
                            ? 'แก้ไขหรือซ่อนข้อความบนหัว'
                            : 'ใส่ข้อความความคิดบนหัวตัวละคร'
                        }
                        style={{
                          color: selectedToken.thoughtText
                            ? selectedToken.thoughtType === 'action'
                              ? '#FDE68A'
                              : '#E9D5FF'
                            : '#C084FC',
                          borderColor: selectedToken.thoughtText
                            ? selectedToken.thoughtType === 'action'
                              ? 'rgba(242, 198, 121, 0.55)'
                              : 'rgba(192, 132, 252, 0.55)'
                            : undefined,
                          background: selectedToken.thoughtText
                            ? selectedToken.thoughtType === 'action'
                              ? 'rgba(242, 198, 121, 0.14)'
                              : 'rgba(192, 132, 252, 0.16)'
                            : undefined,
                        }}
                      >
                        <Cloud size={14} />
                      </button>
                    )}

                    {isGM && (
                      <>
                        <button
                          type="button"
                          className="btn-ghost hud-icon-btn"
                          onClick={() =>
                            setDialogueComposer({
                              open: true,
                              token: selectedToken,
                              isNarrator: false,
                            })
                          }
                          title={
                            selectedScriptLines.length > 0
                              ? `เปิดกล่องบทสนทนา ${selectedScriptLines.length} ประโยค`
                              : 'เปิดกล่องบทสนทนา'
                          }
                          style={{
                            color: '#6EE7B7',
                            borderColor:
                              selectedScriptLines.length > 0
                                ? 'rgba(110, 231, 183, 0.55)'
                                : undefined,
                            background:
                              selectedScriptLines.length > 0
                                ? 'rgba(110, 231, 183, 0.14)'
                                : undefined,
                          }}
                        >
                          <MessageSquare size={14} />
                        </button>

                        <button
                          type="button"
                          className="btn-ghost hud-icon-btn"
                          onClick={() =>
                            setTokenForgeState({
                              open: true,
                              editingToken: selectedToken,
                              initialTab: 'forge',
                            })
                          }
                          title="แก้ไขข้อมูลโทเคน"
                          style={{ color: '#7DD3FC' }}
                        >
                          <Edit3 size={14} />
                        </button>

                        <button
                          type="button"
                          className="btn-ghost hud-icon-btn"
                          onClick={() =>
                            socketActions.deleteToken({
                              roomCode: room.code,
                              tokenId: selectedToken.id,
                            })
                          }
                          title="ลบออกจากกระดาน"
                          style={{ color: 'var(--danger)' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="btn-ghost hud-icon-btn"
                      onClick={() => selectToken(null)}
                      aria-label="ปิดหน้าต่าง"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {/* ปุ่มแลกเปลี่ยนซื้อขาย */}
                {showMerchantTradeSection && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    {!isGM ? (
                      <button
                        type="button"
                        className="btn-gold"
                        disabled={!selectedInInteractRange || !myToken}
                        onClick={() =>
                          socketActions.requestTrade({
                            roomCode: room.code,
                            playerTokenId: myToken.id,
                            npcTokenId: selectedToken.id,
                          })
                        }
                        style={{
                          minHeight: 36,
                          padding: '6px 13px',
                          fontSize: '0.76rem',
                          fontWeight: 800,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                        title={
                          selectedInInteractRange
                            ? 'เปิดหน้าต่างแลกเปลี่ยนซื้อขาย'
                            : `เดินเข้าใกล้ไม่เกิน ${INTERACT_RANGE_TILES} ช่องเพื่อแลกเปลี่ยนซื้อขาย`
                        }
                      >
                        <ArrowLeftRight size={14} />
                        <span>
                          {selectedInInteractRange
                            ? 'แลกเปลี่ยนซื้อขาย'
                            : Number.isFinite(selectedDistTiles)
                              ? `เข้าใกล้ไม่เกิน ${INTERACT_RANGE_TILES} ช่องเพื่อแลกเปลี่ยน ห่าง ${selectedDistTiles} ช่อง`
                              : 'ส่งตัวละครลงแมพเพื่อแลกเปลี่ยน'}
                        </span>
                      </button>
                    ) : (
                      <>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: '#FEF08A',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <ArrowLeftRight size={13} /> แลกเปลี่ยนซื้อขายกับ
                        </span>
                        {heroTokens.length === 0 ? (
                          <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                            ยังไม่มีตัวละครในฉาก
                          </span>
                        ) : (
                          heroTokens.map((h) => (
                            <button
                              key={h.id}
                              type="button"
                              className="btn-ghost"
                              onClick={() =>
                                socketActions.requestTrade({
                                  roomCode: room.code,
                                  playerTokenId: h.id,
                                  npcTokenId: selectedToken.id,
                                })
                              }
                              style={{
                                minHeight: 30,
                                padding: '4px 10px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: '#FEF08A',
                                borderColor: 'rgba(245, 208, 116, 0.48)',
                                background: 'rgba(110, 74, 28, 0.34)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <ArrowLeftRight size={11} />
                              <span>{h.name}</span>
                            </button>
                          ))
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* ปุ่มสืบค้นศพ */}
                {showSearchCorpseBtn && (
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className={selectedLootSummary.hasLoot ? 'btn-gold' : 'btn-ghost'}
                      disabled={!selectedInInteractRange}
                      onClick={() => {
                        playSfx('loot_open');
                        openLoot(selectedToken.id);
                      }}
                      style={{
                        minHeight: 36,
                        padding: '6px 12px',
                        fontSize: '0.76rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                        borderColor: !selectedLootSummary.hasLoot
                          ? 'rgba(244, 221, 167, 0.38)'
                          : undefined,
                      }}
                      title={
                        selectedInInteractRange
                          ? 'เปิดหน้าต่างสืบค้นสิ่งของและซินคอยน์'
                          : `เดินเข้าใกล้ไม่เกิน ${INTERACT_RANGE_TILES} ช่องเพื่อสืบค้น`
                      }
                    >
                      <Search size={14} />
                      <span>
                        {selectedInInteractRange
                          ? selectedLootSummary.hasLoot
                            ? 'สืบค้นพบสมบัติ'
                            : 'สืบค้น'
                          : Number.isFinite(selectedDistTiles)
                            ? `เข้าใกล้ไม่เกิน ${INTERACT_RANGE_TILES} ช่องเพื่อสืบค้น ห่าง ${selectedDistTiles} ช่อง`
                            : 'ส่งตัวละครลงแมพเพื่อสืบค้น'}
                      </span>
                    </button>

                    {selectedLootSummary.hasLoot && (
                      <div
                        style={{
                          fontSize: '0.72rem',
                          color: '#FEF08A',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 8,
                        }}
                      >
                        {selectedLootSummary.gold > 0 && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <CincoinIcon size={13} />
                            <span>{formatCincoin(selectedLootSummary.gold)}</span>
                          </span>
                        )}
                        {selectedLootSummary.itemCount > 0 && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Backpack size={13} color="#F5D08A" />
                            <span>{selectedLootSummary.itemCount} ชิ้น</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* ปุ่มดูและใส่สิ่งของติดตัวบนมอนสเตอร์หรือ NPC */}
                {showGmQuickLootBtn && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        playSfx('loot_open');
                        openLoot(selectedToken.id);
                      }}
                      style={{
                        minHeight: 32,
                        padding: '4px 10px',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        color: '#FEF3C7',
                        borderColor: 'rgba(196, 146, 98, 0.5)',
                        background: 'rgba(110, 68, 38, 0.36)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Backpack size={13} color="#F5D08A" />
                      <span>สิ่งของติดตัว</span>
                      {selectedLootSummary.hasLoot ? (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#FEF08A' }}>
                          {selectedLootSummary.gold > 0 && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                              <CincoinIcon size={12} />
                              <span>{formatCincoin(selectedLootSummary.gold)}</span>
                            </span>
                          )}
                          {selectedLootSummary.itemCount > 0 && (
                            <span>{selectedLootSummary.itemCount} ชิ้น</span>
                          )}
                        </span>
                      ) : (
                        <span style={{ opacity: 0.72 }}>ว่าง</span>
                      )}
                    </button>
                  </div>
                )}

                {isGM && selectedScriptLines.length > 0 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                    <button
                      type="button"
                      className="btn-gold"
                      onClick={() =>
                        socketActions.startDialogue({
                          roomCode: room.code,
                          tokenId: selectedToken.id,
                          speakerName: selectedToken.hideName
                            ? getDisplayTokenName(selectedToken, false)
                            : selectedToken.name,
                          speakerTitle: selectedToken.title || '',
                          speakerIcon: selectedToken.icon || '💬',
                          speakerAvatar: selectedToken.avatarUrl || '',
                          speakerColor: selectedToken.color || '#6EE7B7',
                          script: selectedToken.dialogueScript,
                        })
                      }
                      style={{
                        minHeight: 34,
                        padding: '5px 10px',
                        fontSize: '0.73rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <MessageSquare size={13} /> พูดตามบท {selectedScriptLines.length} ประโยค
                    </button>

                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() =>
                        setDialogueComposer({
                          open: true,
                          token: selectedToken,
                          isNarrator: false,
                        })
                      }
                      style={{ minHeight: 34, padding: '5px 9px', fontSize: '0.71rem', color: '#E2E8F0' }}
                    >
                      แก้ไขก่อนส่ง
                    </button>
                  </div>
                )}

                {isGM && !isPrepMode && combatPhase === 'active' && selectedToken.role !== 'npc' && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                    {selectedDead ? (
                      <span
                        className="badge-pill"
                        style={{ fontSize: '0.7rem', color: '#FDA4AF', borderColor: 'rgba(251,113,133,0.45)' }}
                      >
                        <Skull size={11} /> สิ้นชีพ
                      </span>
                    ) : (
                      <>
                        {selectedMoveLock ? (
                          <span
                            className="badge-pill"
                            style={{
                              fontSize: '0.7rem',
                              color: '#FACC15',
                              borderColor: 'rgba(250,204,21,0.55)',
                              background: 'rgba(250,204,21,0.14)',
                              fontWeight: 700,
                            }}
                          >
                            <Ban size={11} /> ห้ามเดิน {selectedMoveLock.label}
                          </span>
                        ) : isSelectedTurn ? (
                          <span
                            className="badge-pill"
                            style={{
                              fontSize: '0.7rem',
                              color: selectedMoveLeft > 0 ? '#6EE7B7' : '#FDA4AF',
                              borderColor:
                                selectedMoveLeft > 0
                                  ? 'rgba(110,231,183,0.45)'
                                  : 'rgba(251,113,133,0.45)',
                              fontWeight: 700,
                            }}
                          >
                            <Footprints size={11} /> เดินได้ {selectedMoveLeft}/{selectedMaxMove} ft
                          </span>
                        ) : (
                          <span className="badge-pill" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                            <Clock size={11} /> รอเทิร์น
                          </span>
                        )}

                        {selectedActionLock ? (
                          <span
                            className="badge-pill"
                            style={{
                              fontSize: '0.7rem',
                              color: '#FDA4AF',
                              borderColor: 'rgba(251,113,133,0.55)',
                              background: 'rgba(251,113,133,0.14)',
                              fontWeight: 700,
                            }}
                          >
                            <Ban size={11} /> ห้ามโจมตี {selectedActionLock.label}
                          </span>
                        ) : (
                          isSelectedTurn && (
                            <span
                              className="badge-pill"
                              style={{
                                fontSize: '0.7rem',
                                color: selectedActionUsed ? 'var(--text-muted)' : '#FACC15',
                                borderColor: selectedActionUsed
                                  ? 'var(--border-subtle)'
                                  : 'rgba(250,204,21,0.5)',
                                fontWeight: 700,
                              }}
                            >
                              <Zap size={11} /> Action {selectedActionUsed ? '0/1' : '1/1'}
                            </span>
                          )
                        )}
                      </>
                    )}
                  </div>
                )}

                {(selectedToken.statuses?.length > 0 || isGM) && (
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                    {(selectedToken.statuses || []).map((st) => (
                      <span
                        key={st.id}
                        className="badge-pill"
                        style={{ fontSize: '0.7rem', borderColor: `${st.color}66`, color: st.color }}
                      >
                        {st.label}
                        {!st.untilCasterNextTurn && st.remainingTurns > 0 && ` ${st.remainingTurns}T`}
                      </span>
                    ))}

                    {isGM &&
                      !isPrepMode &&
                      !selectedDead &&
                      selectedEscapeStatuses.map((st) => {
                        const escapeDisabled =
                          !gmBypass &&
                          combatPhase === 'active' &&
                          (!isSelectedTurn || selectedActionUsed || Boolean(selectedActionLock));
                        return (
                          <button
                            key={`esc-${st.id}`}
                            type="button"
                            className="btn-gold"
                            disabled={escapeDisabled}
                            onClick={() =>
                              socketActions.escapeStatus({
                                roomCode: room.code,
                                tokenId: selectedToken.id,
                                statusId: st.id,
                                gmBypass,
                              })
                            }
                            style={{
                              minHeight: 30,
                              padding: '4px 8px',
                              fontSize: '0.72rem',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                            title={`ทอย 1D20+${st.escapeStat} เพื่อสลัด ${st.label} ใช้ 1 Action`}
                          >
                            <Unlock size={11} /> สลัด {st.label} {st.escapeStat}
                          </button>
                        );
                      })}

                    {isGM && (
                      <>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() =>
                            socketActions.gmAdjustToken({ roomCode: room.code, tokenId: selectedToken.id, hpDelta: -5 })
                          }
                          style={{ minHeight: 30, padding: '4px 8px', fontSize: '0.72rem', color: '#FB7185' }}
                        >
                          -5 HP
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() =>
                            socketActions.gmAdjustToken({ roomCode: room.code, tokenId: selectedToken.id, hpDelta: 5 })
                          }
                          style={{ minHeight: 30, padding: '4px 8px', fontSize: '0.72rem', color: '#6EE7B7' }}
                        >
                          +5 HP
                        </button>

                        {selectedToken.role !== 'hero' && (
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() =>
                              socketActions.updateTokenMeta(room.code, selectedToken.id, {
                                hideName: !selectedToken.hideName,
                              })
                            }
                            style={{
                              minHeight: 30,
                              padding: '4px 8px',
                              fontSize: '0.72rem',
                              color: selectedToken.hideName ? '#E9D5FF' : 'var(--text-muted)',
                              borderColor: selectedToken.hideName
                                ? 'rgba(192, 132, 252, 0.55)'
                                : undefined,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                            title="สลับซ่อนหรือเปิดเผยชื่อจริง"
                          >
                            {selectedToken.hideName ? <EyeOff size={12} /> : <Eye size={12} />}
                            <span>{selectedToken.hideName ? 'เผยชื่อจริง' : 'ซ่อนชื่อ'}</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleCycleTokenLight(selectedToken)}
                          style={{
                            minHeight: 30,
                            padding: '4px 8px',
                            fontSize: '0.72rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: (selectedToken.lightRadiusFt || 0) > 0 ? '#FDBA74' : 'var(--text-muted)',
                            borderColor:
                              (selectedToken.lightRadiusFt || 0) > 0
                                ? 'rgba(251, 146, 60, 0.55)'
                                : undefined,
                            background:
                              (selectedToken.lightRadiusFt || 0) > 0
                                ? 'rgba(251, 146, 60, 0.16)'
                                : undefined,
                          }}
                          title="แตะเพื่อสลับระดับแสงไฟ"
                        >
                          <Flame size={12} />
                          <span>
                            {(selectedToken.lightRadiusFt || 0) > 0
                              ? `${selectedToken.lightRadiusFt}ft`
                              : 'ปิดไฟ'}
                          </span>
                        </button>

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleCycleTokenDarkvision(selectedToken)}
                          style={{
                            minHeight: 30,
                            padding: '4px 8px',
                            fontSize: '0.72rem',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: (selectedToken.darkvisionFt || 0) > 0 ? '#E9D5FF' : 'var(--text-muted)',
                            borderColor:
                              (selectedToken.darkvisionFt || 0) > 0
                                ? 'rgba(192, 132, 252, 0.55)'
                                : undefined,
                            background:
                              (selectedToken.darkvisionFt || 0) > 0
                                ? 'rgba(192, 132, 252, 0.16)'
                                : undefined,
                          }}
                          title="แตะเพื่อสลับระยะมองเห็นในความมืด"
                        >
                          <Eye size={12} />
                          <span>
                            DV {(selectedToken.darkvisionFt || 0) > 0 ? `${selectedToken.darkvisionFt}ft` : 'ปิด'}
                          </span>
                        </button>

                        {selectedToken.role === 'hero' && (
                          <>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() =>
                                socketActions.gmAdjustToken({
                                  roomCode: room.code,
                                  tokenId: selectedToken.id,
                                  energyDelta: -1,
                                })
                              }
                              style={{
                                minHeight: 30,
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                color: '#94A3B8',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                              title="ลดพลังงาน 1 ช่อง"
                            >
                              <span>-1</span>
                              <Zap size={11} />
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() =>
                                socketActions.gmAdjustToken({
                                  roomCode: room.code,
                                  tokenId: selectedToken.id,
                                  energyDelta: 1,
                                })
                              }
                              style={{
                                minHeight: 30,
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                color: selectedVisual.color,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                              title="เติมพลังงาน 1 ช่อง"
                            >
                              <span>+1</span>
                              <Zap size={11} />
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() =>
                                socketActions.gmAdjustToken({
                                  roomCode: room.code,
                                  tokenId: selectedToken.id,
                                  burstDelta: 25,
                                })
                              }
                              style={{
                                minHeight: 30,
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                color: '#E879F9',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                              title="เพิ่มเกจ Burst 25%"
                            >
                              <span>+25%</span>
                              <Star size={11} />
                            </button>
                            <button
                              type="button"
                              className="btn-gold"
                              onClick={() =>
                                socketActions.gmAdjustToken({
                                  roomCode: room.code,
                                  tokenId: selectedToken.id,
                                  burstDelta: 100,
                                })
                              }
                              style={{
                                minHeight: 30,
                                padding: '4px 8px',
                                fontSize: '0.72rem',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 3,
                              }}
                              title="เติมเกจ Burst เต็มทันที"
                            >
                              <Sparkles size={11} /> Burst 100%
                            </button>
                          </>
                        )}

                        {((selectedToken.statuses?.length || 0) > 0 || (selectedToken.shield || 0) > 0) && (
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() =>
                              socketActions.gmAdjustToken({
                                roomCode: room.code,
                                tokenId: selectedToken.id,
                                clearStatuses: true,
                              })
                            }
                            style={{ minHeight: 30, padding: '4px 8px', fontSize: '0.72rem', color: '#FDE68A' }}
                            title="ล้างสถานะและโล่ทั้งหมด"
                          >
                            ล้างสถานะ
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}

                {isGM && pvpMode === 'team' && selectedToken.role !== 'npc' && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      สังกัดทีม:
                    </span>
                    {PVP_TEAM_OPTIONS.map((tm) => {
                      const isCurrentTeam = getEffectiveTokenTeam(selectedToken) === tm.id;
                      return (
                        <button
                          key={tm.id}
                          type="button"
                          className="btn-ghost"
                          onClick={() =>
                            socketActions.gmAdjustToken({
                              roomCode: room.code,
                              tokenId: selectedToken.id,
                              team: tm.id,
                            })
                          }
                          style={{
                            minHeight: 28,
                            padding: '2px 8px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: isCurrentTeam ? '#FFFBEB' : 'var(--text-muted)',
                            borderColor: isCurrentTeam ? tm.color : `${tm.color}44`,
                            background: isCurrentTeam ? `${tm.color}30` : 'rgba(10, 12, 22, 0.5)',
                          }}
                        >
                          <span
                            style={{
                              width: 7,
                              height: 7,
                              borderRadius: '50%',
                              background: tm.color,
                            }}
                          />
                          <span>{tm.shortLabel}</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                {isGM &&
                  !isPrepMode &&
                  selectedToken.role === 'monster' &&
                  combatPhase === 'active' &&
                  !selectedDead &&
                  activeMonsterAbility && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 7,
                        paddingTop: 7,
                        borderTop: '1px solid rgba(255, 255, 255, 0.09)',
                      }}
                    >
                      {/* แถบเลือกสกิลของมอนสเตอร์ + ปุ่มสลับโหมดทอย */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        {selectedMonsterAbilities.map((ab) => {
                          const isSelected = activeMonsterAbility.id === ab.id;
                          const abColor = ab.vfxColor || '#FB7185';
                          const isHeal = ab.roll?.effectType === 'heal';
                          const isMagic = ab.categoryGroup === 'magic';
                          const usesLeft =
                            ab.cost?.type === 'per_combat'
                              ? Number(selectedToken.usesRemaining?.[ab.id] ?? ab.cost.amount)
                              : null;
                          const spent = usesLeft !== null && usesLeft <= 0 && !gmBypass;

                          return (
                            <button
                              key={ab.id}
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                setSelectedMonsterAbilityId(ab.id);
                                if (
                                  targetingAbility &&
                                  (targetingAbility.casterTokenId !== selectedToken.id ||
                                    targetingAbility.ability?.id !== ab.id)
                                ) {
                                  clearTargeting();
                                }
                              }}
                              style={{
                                minHeight: 30,
                                padding: '3px 9px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                                opacity: spent ? 0.42 : 1,
                                color: isSelected ? '#FFFBEB' : 'var(--text-muted)',
                                borderColor: isSelected ? abColor : `${abColor}55`,
                                background: isSelected ? `${abColor}32` : 'rgba(12, 14, 24, 0.55)',
                                boxShadow: isSelected ? `0 0 12px ${abColor}44` : 'none',
                              }}
                            >
                              {isHeal ? (
                                <Heart size={12} color={abColor} />
                              ) : ab.categoryGroup === 'tactical' ? (
                                <Shield size={12} color={abColor} />
                              ) : isMagic ? (
                                <Sparkles size={12} color={abColor} />
                              ) : (
                                <Swords size={12} color={abColor} />
                              )}
                              <span>{ab.nameTh}</span>
                              {ab.onHitStatus?.id && ENEMY_STATUS_MAP[ab.onHitStatus.id] && (
                                <span title={`Auto Save: ${ENEMY_STATUS_MAP[ab.onHitStatus.id].label}`} style={{ fontSize: '0.68rem' }}>
                                  {ENEMY_STATUS_MAP[ab.onHitStatus.id].icon}
                                </span>
                              )}
                              {usesLeft !== null && (
                                <span className="font-display" style={{ fontSize: '0.64rem', color: '#FDE68A' }}>
                                  {usesLeft}/{ab.cost.amount}
                                </span>
                              )}
                            </button>
                          );
                        })}

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={handleCycleMonsterRollMode}
                          style={{
                            minHeight: 30,
                            padding: '3px 9px',
                            fontSize: '0.71rem',
                            fontWeight: 700,
                            marginLeft: 'auto',
                            color:
                              monsterRollMode === 'avs'
                                ? '#6EE7B7'
                                : monsterRollMode === 'dis'
                                  ? '#FB7185'
                                  : 'var(--text-muted)',
                            borderColor:
                              monsterRollMode === 'avs'
                                ? '#6EE7B7'
                                : monsterRollMode === 'dis'
                                  ? '#FB7185'
                                  : 'rgba(255, 255, 255, 0.14)',
                          }}
                          title="สลับโหมดทอย ปกติ AVS หรือ DIS"
                        >
                          ทอย {monsterRollMode === 'normal' ? 'ปกติ' : monsterRollMode.toUpperCase()}
                        </button>
                      </div>

                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            width: 8,
                            height: 8,
                            borderRadius: '50%',
                            background: activeMonsterAbility.vfxColor || '#FB7185',
                            flexShrink: 0,
                          }}
                        />
                        <span>{formatMonsterSkillMeta(activeMonsterAbility)}</span>
                      </div>

                      {isPendingAttackActive && (
                        <div
                          style={{
                            fontSize: '0.71rem',
                            color: '#FDBA74',
                            fontWeight: 600,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Clock size={12} />
                          <span>รอการตอบสนองจากผู้เล่น</span>
                        </div>
                      )}

                      {/* กลุ่มสั่งใช้งาน: โหมดเล็งบนกระดาน (3×3 / วาร์ประเบิด / กวาด 2×2 / ลำแสง 3 ช่อง) หรือจิ้มเป้าหมายเดี่ยว */}
                      {isActiveMonsterBoardTarget ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                          <button
                            type="button"
                            className={isArmedThisMonsterAbility ? 'btn-ghost' : 'btn-gold'}
                            disabled={!canGmAttackSelected || isActiveMonsterOutOfUses}
                            onClick={() => {
                              if (isArmedThisMonsterAbility) {
                                clearTargeting();
                                return;
                              }
                              setTargetingAbility({
                                ability: activeMonsterAbility,
                                casterTokenId: selectedToken.id,
                                rollMode: monsterRollMode,
                                customAbility: activeMonsterAbility,
                                gmBypass,
                              });
                            }}
                            style={{
                              minHeight: 36,
                              padding: '6px 13px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              opacity: !canGmAttackSelected || isActiveMonsterOutOfUses ? 0.42 : 1,
                              ...(isArmedThisMonsterAbility
                                ? {
                                    color: '#FDA4AF',
                                    borderColor: '#FB7185',
                                    background: 'rgba(225, 29, 72, 0.2)',
                                  }
                                : {
                                    background: `linear-gradient(135deg, ${activeMonsterAbility.vfxColor || '#E11D48'}, #1E1B2E)`,
                                    borderColor: activeMonsterAbility.vfxColor || '#FB7185',
                                    color: '#FFFBEB',
                                  }),
                            }}
                          >
                            {isArmedThisMonsterAbility ? <X size={14} /> : <Crosshair size={14} />}
                            <span>
                              {isActiveMonsterOutOfUses
                                ? 'ใช้ครบโควต้าแล้ว'
                                : isArmedThisMonsterAbility
                                  ? 'ยกเลิกการเล็งบนกระดาน'
                                  : `เล็ง ${activeMonsterAbility.nameTh} บนกระดาน`}
                            </span>
                          </button>
                        </div>
                      ) : isActiveMonsterSelfShape ? (
                        (() => {
                          const isAura = activeMonsterAbility.targeting?.shape === 'self_aura';
                          const auraR = activeMonsterAbility.targeting?.radiusFt ?? 1;
                          const heroesInAura = isAura
                            ? tokens.filter((t) => (t.hp ?? 0) > 0 && areTokensEnemies(selectedToken, t, pvpMode) && getTokenDistanceFt(selectedToken, t) <= auraR)
                            : [];
                          const noTargetsInAura = isAura && heroesInAura.length === 0;
                          const disabled = !canGmAttackSelected || isActiveMonsterOutOfUses || noTargetsInAura;
                          const abColor = activeMonsterAbility.vfxColor || '#38BDF8';
                          return (
                            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
                              <button
                                type="button"
                                className="btn-gold"
                                disabled={disabled}
                                onClick={() =>
                                  socketActions.castAbility({
                                    roomCode: room.code,
                                    casterTokenId: selectedToken.id,
                                    abilityId: activeMonsterAbility.id,
                                    targetTokenId: selectedToken.id,
                                    customAbility: activeMonsterAbility,
                                    rollMode: monsterRollMode,
                                    gmBypass,
                                  })
                                }
                                style={{
                                  minHeight: 36,
                                  padding: '6px 13px',
                                  fontSize: '0.75rem',
                                  fontWeight: 800,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  opacity: disabled ? 0.42 : 1,
                                  background: `linear-gradient(135deg, ${abColor}, #1E1B2E)`,
                                  borderColor: abColor,
                                  color: '#FFFBEB',
                                }}
                              >
                                {activeMonsterAbility.categoryGroup === 'tactical' ? <Shield size={14} /> : <Swords size={14} />}
                                <span>
                                  {isActiveMonsterOutOfUses
                                    ? 'ใช้ครบโควต้าแล้ว'
                                    : noTargetsInAura
                                      ? `ไม่มีฮีโร่ในรัศมี ${auraR}ft`
                                      : isAura
                                        ? `ใช้ ${activeMonsterAbility.nameTh} (โดน ${heroesInAura.length} เป้าในระยะ ${auraR}ft)`
                                        : `ใช้ ${activeMonsterAbility.nameTh} ใส่ตัวเอง`}
                                </span>
                              </button>
                            </div>
                          );
                        })()
                      ) : activeMonsterAbility.targeting?.affects === 'allies' ? (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {[
                            selectedToken,
                            ...tokens.filter((t) => t.id !== selectedToken.id && (t.hp ?? 0) > 0 && areTokensAllies(selectedToken, t, pvpMode)),
                          ].map((ally) => {
                            const distFt =
                              ally.id === selectedToken.id
                                ? 0
                                : getTokenDistanceFt(selectedToken, ally);
                            const maxRange = activeMonsterAbility.targeting?.rangeFt ?? 5;
                            const outOfRange = !gmBypass && maxRange > 0 && distFt > maxRange;
                            const disabled =
                              !canGmAttackSelected || outOfRange || isActiveMonsterOutOfUses;
                            const abColor = activeMonsterAbility.vfxColor || '#4ADE80';
                            return (
                              <button
                                key={ally.id}
                                type="button"
                                className="btn-gold"
                                disabled={disabled}
                                onClick={() =>
                                  socketActions.castAbility({
                                    roomCode: room.code,
                                    casterTokenId: selectedToken.id,
                                    abilityId: activeMonsterAbility.id,
                                    targetTokenId: ally.id,
                                    customAbility: activeMonsterAbility,
                                    rollMode: monsterRollMode,
                                    gmBypass,
                                  })
                                }
                                style={{
                                  minHeight: 34,
                                  padding: '5px 10px',
                                  fontSize: '0.72rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  opacity: disabled ? 0.38 : 1,
                                  background: `linear-gradient(135deg, ${abColor}, #065F46)`,
                                  color: '#FFFBEB',
                                }}
                              >
                                <Heart size={12} />
                                <span>
                                  {ally.id === selectedToken.id ? 'ตัวเอง' : ally.name} {ally.hp}/{ally.maxHp}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {tokens.filter((t) => (t.hp ?? 0) > 0 && areTokensEnemies(selectedToken, t, pvpMode)).map((hero) => {
                            const distFt = getTokenDistanceFt(selectedToken, hero);
                            const maxRange = activeMonsterAbility.targeting?.rangeFt ?? 2;
                            const outOfRange = !gmBypass && maxRange > 0 && distFt > maxRange;
                            const disabled =
                              !canGmAttackSelected || outOfRange || isActiveMonsterOutOfUses;
                            const abColor = activeMonsterAbility.vfxColor || '#FB7185';
                            const isMagic = activeMonsterAbility.categoryGroup === 'magic';
                            return (
                              <button
                                key={hero.id}
                                type="button"
                                className="btn-gold"
                                disabled={disabled}
                                onClick={() =>
                                  socketActions.castAbility({
                                    roomCode: room.code,
                                    casterTokenId: selectedToken.id,
                                    abilityId: activeMonsterAbility.id,
                                    targetTokenId: hero.id,
                                    customAbility: activeMonsterAbility,
                                    rollMode: monsterRollMode,
                                    gmBypass,
                                  })
                                }
                                style={{
                                  minHeight: 34,
                                  padding: '5px 10px',
                                  fontSize: '0.72rem',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  opacity: disabled ? 0.38 : 1,
                                  background: `linear-gradient(135deg, ${abColor}, #1E1B2E)`,
                                  color: '#FFFBEB',
                                }}
                              >
                                {isMagic ? <Sparkles size={12} /> : <Swords size={12} />}
                                <span>
                                  {hero.name} {distFt}ft
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}