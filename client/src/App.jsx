import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Trash2,
  Flame,
  X,
  Swords,
  Unlock,
  Footprints,
  Zap,
  Ban,
  Sparkles,
  DoorOpen,
  Play,
  Eye,
  EyeOff,
  Edit3,
  MessageSquare,
  Cloud,
  Package,
  Search,
  Store,
} from 'lucide-react';
import {
  BOARD_CONFIG,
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

const GM_QUICK_SPAWNS = [
  { label: 'มอนสเตอร์', role: 'monster', icon: '🐉', color: '#FB7185', hp: 24, ac: 13, speedFt: 6, dexMod: 2 },
  { label: 'ชาวบ้าน', role: 'npc', icon: '🏮', color: '#6EE7B7', hp: 10, ac: 10, speedFt: 5, dexMod: 0 },
];

const DARKVISION_STEPS = [0, 4, 6, 8];

const MONSTER_STRIKE = {
  id: 'monster_strike',
  name: 'Monster Strike',
  nameTh: 'กรงเล็บจู่โจม',
  category: 'basic',
  tier: 'M',
  cost: { type: 'free', amount: 0 },
  targeting: { shape: 'single', rangeFt: 2, affects: 'enemies' },
  roll: { casterStat: 'STR', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
  vfxColor: '#FB7185',
  vfxStyle: 'monster_strike',
  sfx: 'monster_strike',
  desc: 'มอนสเตอร์กระโจนตีประชิดระยะ 2 ft (ไร้กงล้อ) ทอย 1D20+STR ดาเมจ 1D8+2',
};

const MONSTER_BLAST = {
  id: 'monster_blast',
  name: 'Dark Blast',
  nameTh: 'พลังทมิฬทำลายล้าง',
  category: 'basic',
  tier: 'M',
  cost: { type: 'free', amount: 0 },
  targeting: { shape: 'single', rangeFt: 5, affects: 'enemies' },
  roll: { casterStat: 'INT', contestedStat: null, effectDice: '1d8+2', effectType: 'damage' },
  vfxColor: '#A855F7',
  vfxStyle: 'monster_blast',
  sfx: 'monster_blast',
  desc: 'มอนสเตอร์กางตราผนึกอสูรยิงพลังทมิฬระยะ 5 ft ทอย 1D20+INT ดาเมจ 1D8+2',
};

function resolveTokenVisual(token) {
  if (!token) return { avatar: '', palette: ['#F2C679', '#FFF3D1', '#3B3F58'], color: '#F2C679' };
  const bp =
    (token.characterId && getCharacterBlueprint(token.characterId)) ||
    CHARACTER_LIST.find((c) => c.nameTh === token.name || c.name === token.name) ||
    null;

  if (bp) {
    return { avatar: token.avatarUrl || bp.avatar, palette: bp.palette, color: bp.color };
  }
  if (token.role === 'monster') {
    return {
      avatar: token.avatarUrl || '',
      palette: ['#881337', token.color || '#FB7185', '#4C0519'],
      color: token.color || '#FB7185',
    };
  }
  if (token.role === 'npc') {
    return {
      avatar: token.avatarUrl || '',
      palette: ['#0F766E', token.color || '#A7F3D0', '#134E4A'],
      color: token.color || '#6EE7B7',
    };
  }
  return {
    avatar: token.avatarUrl || '',
    palette: [token.color || '#F2C679', '#FFF3D1', '#3B3F58'],
    color: token.color || '#F2C679',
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
  const [dialogueComposer, setDialogueComposer] = useState({
    open: false,
    token: null,
    isNarrator: false,
  });
  const [thoughtTokenId, setThoughtTokenId] = useState(null);
  const [selectedPortalId, setSelectedPortalId] = useState(null);
  const [monsterAttackMode, setMonsterAttackMode] = useState('melee');
  const [monsterRollMode, setMonsterRollMode] = useState('normal');

  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const isConnected = useRoomStore((s) => s.isConnected);
  const room = useRoomStore((s) => s.room);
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
  const combatRound = useCombatStore((s) => s.round);
  const combatOrder = useCombatStore((s) => s.order);
  const combatTurnIndex = useCombatStore((s) => s.turnIndex);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const rollPrompt = useCombatStore((s) => s.rollPrompt);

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
        <div className="glass-panel" style={{ padding: '20px 28px', textAlign: 'center' }}>
          <Flame size={26} style={{ marginBottom: 8 }} />
          <div>กำลังเปิดโต๊ะผจญภัย {session.roomCode}...</div>
        </div>
      </div>
    );
  }

  const isGM = session.mode === 'gm';
  const isPrepMode = Boolean(isGM && map?.sceneId && activeSceneId && map.sceneId !== activeSceneId);
  const cachedBp = session.character?.blueprint || null;
  const freshBp = cachedBp?.id ? getCharacterBlueprint(cachedBp.id) : null;
  const myBlueprint = cachedBp ? { ...cachedBp, ...(freshBp || {}) } : null;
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
  const canEditSelectedThought = Boolean(
    selectedToken && (isGM || (myToken && selectedToken.id === myToken.id))
  );
  const canOpenSelectedBag = Boolean(
    selectedToken &&
      selectedToken.role === 'hero' &&
      (isGM || (myToken && selectedToken.id === myToken.id))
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

  // ข้อมูล Loot, พ่อค้า NPC และระยะเข้าใกล้ (ไม่เกิน 2 ช่อง)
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

  const activeMonsterAbility =
    monsterAttackMode === 'ranged' ? MONSTER_BLAST : MONSTER_STRIKE;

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

        {/* ส่วนบนแบบ Smart Clean */}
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
              className="glass-panel hud-interactive"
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
              {isGM && (
                <GmToolsPopover
                  isOpen={activeTopMenu === 'gm'}
                  onToggle={() => toggleTopMenu('gm')}
                  onClose={() => setActiveTopMenu(null)}
                  combatPhase={combatPhase}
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
                borderColor: 'rgba(251, 113, 133, 0.5)',
                background: 'rgba(30, 14, 22, 0.92)',
                maxWidth: '94vw',
                textAlign: 'center',
              }}
            >
              {roomError}
            </div>
          )}
        </div>

        {/* ส่วนล่าง */}
        <div className="hud-bottom-stack">
          {!isGM && isPlayerInDarkness && myToken && !isPlayerReactionOpen && (
            <div
              className="glass-panel hud-interactive"
              style={{
                alignSelf: 'center',
                padding: '6px 11px',
                display: 'flex',
                alignItems: 'center',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: 8,
                fontSize: '0.74rem',
                color: '#E9D5FF',
                borderColor: 'rgba(167, 139, 250, 0.55)',
                background: 'rgba(18, 13, 34, 0.92)',
                pointerEvents: 'auto',
              }}
            >
              <span>🌑 อยู่ในความมืดสนิท (มองไม่เห็นพื้นที่รอบนอก · จุดคบเพลิงหรือเข้าใกล้แสงไฟ)</span>
              <button
                type="button"
                className="btn-gold"
                onClick={() =>
                  socketActions.toggleTokenLight({
                    roomCode: room.code,
                    tokenId: myToken.id,
                    lightRadiusFt: 3,
                    lightColor: '#FB923C',
                  })
                }
                style={{
                  minHeight: 32,
                  padding: '4px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Flame size={13} /> จุดคบเพลิง (3ft)
              </button>
            </div>
          )}

          {isGM && (
            <GmMapToolbar
              roomCode={room.code}
              map={map}
              onOpenSceneManager={() => setSceneManagerOpen(true)}
            />
          )}

          <ReactionPromptModal
            isGM={isGM}
            myCharacterId={myBlueprint?.id || ''}
            myTokenId={myToken?.id || ''}
          />

          {session.mode === 'player' && combatPhase === 'active' && (
            <ActionHotbar character={liveCharacter} />
          )}

          <div className="hud-bottom-row">
            {session.mode === 'player' ? (
              <CharacterDock character={liveCharacter} />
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
                  borderColor: isPrepMode
                    ? 'rgba(192, 132, 252, 0.55)'
                    : gmBypass
                      ? 'rgba(251, 146, 60, 0.55)'
                      : undefined,
                }}
              >
                <span>
                  {isPrepMode
                    ? `👁️ แอบจัดฉาก: ${map?.name} (ไม่กระทบจอผู้เล่น)`
                    : gmBypass
                      ? '🔓 โหมดจัดฉาก Bypass: ข้ามล็อกเทิร์น/ล็อกขา/กำแพง/ระยะโจมตีชั่วคราว'
                      : `👑 โหมด GM · ฉาก: ${map?.name || 'ลานคบเพลิงแห่งฮอไรซอน'}${combatPhase === 'idle' ? ' · วางโทเคนอิสระ' : ''}`}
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
                    title="พักผ่อนระยะสั้น (ฟื้นพลังงานเต็ม + รีเซ็ตสกิลพักสั้น เช่น Blink Step)"
                  >
                    <Flame size={12} /> พักสั้น
                  </button>
                )}
              </div>
            )}

            {/* การ์ดควบคุมหมุดประตูวาร์ปเมื่อ GM แตะหมุดประตูบนกระดาน */}
            {isGM && selectedPortal && !selectedToken && (
              <div
                className="glass-panel hud-interactive"
                style={{
                  padding: '10px 13px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxWidth: 'min(440px, 100%)',
                  borderColor: 'rgba(56, 189, 248, 0.6)',
                  boxShadow: '0 8px 28px rgba(0, 0, 0, 0.55), 0 0 18px rgba(56, 189, 248, 0.2)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                    <DoorOpen size={18} color="#38BDF8" />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.86rem', fontWeight: 700, color: '#E0F2FE', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {selectedPortal.icon || '🚪'} ประตูสู่ {selectedPortalDest?.name || selectedPortal.label}
                      </div>
                      <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        พิกัดช่อง ({selectedPortal.col}, {selectedPortal.row})
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn-ghost hud-icon-btn"
                    onClick={() => setSelectedPortalId(null)}
                    title="ปิด"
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
                      opacity: combatPhase !== 'idle' ? 0.45 : 1,
                    }}
                  >
                    <Play size={12} /> เข้าฉากนี้ (พาปาร์ตี้ไป)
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
                    <Eye size={13} /> แอบดูฉากปลายทาง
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

            {selectedToken && !isPlayerReactionOpen && (
              <div
                className="glass-panel hud-interactive selected-token-card"
                style={{
                  padding: '9px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxWidth: 'min(560px, 100%)',
                  borderColor: `${selectedVisual.color}66`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                    <CharacterAvatar
                      src={selectedVisual.avatar}
                      icon={selectedToken.icon}
                      alt={selectedDisplayName}
                      palette={selectedVisual.palette}
                      size={40}
                      dead={selectedDead}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <span
                          style={{
                            fontWeight: 700,
                            fontSize: '0.88rem',
                            color: selectedDead ? 'var(--text-muted)' : selectedVisual.color,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {selectedDisplayName}
                        </span>
                        {getTokenSpan(selectedToken) === 2 && (
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '0 6px',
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
                              padding: '0 7px',
                              fontSize: '0.64rem',
                              color: '#A7F3D0',
                              borderColor: 'rgba(52, 211, 153, 0.55)',
                              background: 'rgba(16, 185, 129, 0.2)',
                            }}
                          >
                            🏪 {selectedToken.merchantTitle || 'พ่อค้า'}
                          </span>
                        )}
                        {isGM && selectedToken.hideName && (
                          <span style={{ fontSize: '0.66rem', color: '#C084FC' }}>
                            (ซ่อนเป็น "{selectedToken.hiddenName || '???'}")
                          </span>
                        )}
                      </div>

                      {selectedToken.title && (!selectedToken.hideName || isGM) && (
                        <div style={{ fontSize: '0.7rem', color: '#E2E8F0', opacity: 0.85 }}>
                          {selectedToken.title}
                        </div>
                      )}

                      {selectedToken.thoughtText && !selectedDead && (
                        <div
                          style={{
                            fontSize: '0.71rem',
                            color: selectedToken.thoughtType === 'action' ? '#FDE68A' : '#E9D5FF',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {selectedToken.thoughtType === 'action' ? '✨' : '💭'} {selectedToken.thoughtText}
                        </div>
                      )}

                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        HP {selectedToken.hp}/{selectedToken.maxHp}
                        {(selectedToken.shield || 0) > 0 &&
                          ` · 🛡️${selectedToken.shield}${selectedSingleHitShield ? '×1' : ''}`}
                        {selectedToken.role === 'hero' &&
                          ` · ⚡${selectedToken.energy ?? 0}/${selectedToken.maxEnergy ?? 6} · ★${selectedToken.burstGauge ?? 0}%`}
                        {selectedToken.role === 'hero' &&
                          ` · 🪙${formatCincoin(selectedToken.gold ?? 0)}`}
                        {isGM && ` · AC ${selectedToken.ac}`} · {selectedToken.speedFt} ft
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                    {canOpenSelectedBag && (
                      <button
                        type="button"
                        className="btn-ghost hud-icon-btn"
                        onClick={() => openBag(selectedToken.id)}
                        title={`เปิดกระเป๋าของ ${selectedToken.name}`}
                        style={{
                          color: '#FEF08A',
                          borderColor: 'rgba(250, 204, 21, 0.48)',
                          background: 'rgba(250, 204, 21, 0.14)',
                        }}
                      >
                        <Package size={14} color="#FACC15" />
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
                            ? 'แก้ไขหรือซ่อนกล่องความคิดบนหัวโทเคน'
                            : 'ใส่กล่องความคิด / บริบทลอยบนหัวโทเคน'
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
                          opacity: selectedDead && !selectedToken.thoughtText ? 0.45 : 1,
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
                              ? `เปิดกล่องบทสนทนา (${selectedScriptLines.length} ประโยคที่เตรียมไว้)`
                              : 'เปิดกล่องบทสนทนาให้ตัวละครนี้พูด'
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
                          title="แก้ไขรูป, ขนาด 2×2, ค่าพลัง, ของดรอป, พ่อค้า และบทพูด"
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
                          title="ลบออกจากแมพ (GM)"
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
                      title="ปิด"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {/* ปุ่ม "⚖️ แลกเปลี่ยน" สำหรับพ่อค้า NPC (ผู้เล่นเช็กระยะ ≤ 2 ช่อง / GM เปิดโต๊ะกับฮีโร่ได้ทันที) */}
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
                          opacity: selectedInInteractRange && myToken ? 1 : 0.48,
                        }}
                        title={
                          selectedInInteractRange
                            ? 'ส่งคำขอแลกเปลี่ยนสินค้าไปยัง GM เพื่อเปิดโต๊ะค้าขาย'
                            : `ต้องเดินเข้าใกล้พ่อค้าในระยะไม่เกิน ${INTERACT_RANGE_TILES} ช่องจึงจะแลกเปลี่ยนได้`
                        }
                      >
                        <Store size={14} />
                        <span>
                          {selectedInInteractRange
                            ? '⚖️ แลกเปลี่ยนสินค้า'
                            : `เข้าใกล้ ≤${INTERACT_RANGE_TILES} ช่องเพื่อแลกเปลี่ยน (${Number.isFinite(selectedDistTiles) ? `${selectedDistTiles} ช่อง` : 'ยังไม่ได้ลงแมพ'})`}
                        </span>
                      </button>
                    ) : (
                      <>
                        <span
                          style={{
                            fontSize: '0.72rem',
                            color: '#A7F3D0',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Store size={13} /> เปิดโต๊ะแลกเปลี่ยนกับ:
                        </span>
                        {heroTokens.length === 0 ? (
                          <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                            ยังไม่มีฮีโร่บนกระดาน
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
                                padding: '4px 9px',
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                color: '#FEF08A',
                                borderColor: 'rgba(250, 204, 21, 0.45)',
                                background: 'rgba(250, 204, 21, 0.12)',
                              }}
                            >
                              ⚖️ {h.icon || '🛡️'} {h.name}
                            </button>
                          ))
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* ปุ่ม "🔍 สืบค้น" สำหรับศพมอนสเตอร์/ศัตรู (เช็กระยะไม่เกิน 2 ช่องสำหรับผู้เล่น) */}
                {showSearchCorpseBtn && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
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
                        opacity: selectedInInteractRange ? 1 : 0.48,
                        borderColor: !selectedLootSummary.hasLoot
                          ? 'rgba(244, 221, 167, 0.38)'
                          : undefined,
                      }}
                      title={
                        selectedInInteractRange
                          ? 'เปิดหน้าต่างสืบค้นสิ่งของและซินคอยน์ร่วมกัน'
                          : `ต้องเดินเข้าใกล้ไม่เกิน ${INTERACT_RANGE_TILES} ช่องจึงจะสืบค้นได้`
                      }
                    >
                      <Search size={14} />
                      <span>
                        {selectedInInteractRange
                          ? selectedLootSummary.hasLoot
                            ? 'สืบค้น (พบสมบัติ!)'
                            : 'สืบค้นศพ'
                          : `เข้าใกล้ ≤${INTERACT_RANGE_TILES} ช่องเพื่อสืบค้น (${Number.isFinite(selectedDistTiles) ? `${selectedDistTiles} ช่อง` : 'ยังไม่ได้ลงแมพ'})`}
                      </span>
                    </button>

                    {selectedLootSummary.hasLoot && (
                      <span style={{ fontSize: '0.72rem', color: '#FEF08A', fontWeight: 700 }}>
                        {selectedLootSummary.gold > 0 && `🪙 ${formatCincoin(selectedLootSummary.gold)}`}
                        {selectedLootSummary.gold > 0 && selectedLootSummary.itemCount > 0 && ' · '}
                        {selectedLootSummary.itemCount > 0 && `🎒 ${selectedLootSummary.itemCount} ชิ้น`}
                      </span>
                    )}
                  </div>
                )}

                {/* ปุ่มลัดสำหรับ GM ใส่/ดูของดรอปสดได้แม้ศัตรูยังมีชีวิต */}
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
                        color: '#FEF08A',
                        borderColor: 'rgba(250, 204, 21, 0.42)',
                        background: 'rgba(250, 204, 21, 0.1)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Package size={13} color="#FACC15" />
                      <span>
                        ของดรอป/ติดตัว (
                        {selectedLootSummary.hasLoot
                          ? `${selectedLootSummary.gold > 0 ? `🪙${formatCincoin(selectedLootSummary.gold)}` : ''}${selectedLootSummary.gold > 0 && selectedLootSummary.itemCount > 0 ? ' · ' : ''}${selectedLootSummary.itemCount > 0 ? `${selectedLootSummary.itemCount} ชิ้น` : ''}`
                          : 'ว่าง'}
                        )
                      </span>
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
                      <MessageSquare size={13} /> พูดตามสคริปต์ ({selectedScriptLines.length} ประโยค)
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
                      ปรับคำพูดก่อนส่ง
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
                        💀 สิ้นชีพแล้ว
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
                            <Ban size={11} /> ห้ามเดิน ({selectedMoveLock.label})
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
                            ⏳ ยังไม่ถึงเทิร์น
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
                            <Ban size={11} /> ห้ามตี ({selectedActionLock.label})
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
                        {st.icon} {st.label}
                        {!st.untilCasterNextTurn && st.remainingTurns > 0 && ` (${st.remainingTurns}T)`}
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
                              opacity: escapeDisabled ? 0.45 : 1,
                            }}
                            title={`ทอย 1D20+${st.escapeStat} เพื่อสลัด ${st.label} (ใช้ 1 Action)`}
                          >
                            <Unlock size={11} /> สลัด {st.icon} ({st.escapeStat})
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
                            title="สลับซ่อน/เปิดเผยชื่อจริงให้ผู้เล่นเห็น"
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
                          title="แตะวนระดับแสงไฟ (ดับไฟ → คบเพลิง 3ft → เวทแสง 4ft → ตะเกียง 5ft)"
                        >
                          🔥 {(selectedToken.lightRadiusFt || 0) > 0 ? `${selectedToken.lightRadiusFt}ft` : 'ปิดไฟ'}
                        </button>

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleCycleTokenDarkvision(selectedToken)}
                          style={{
                            minHeight: 30,
                            padding: '4px 8px',
                            fontSize: '0.72rem',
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
                          title="แตะวนระยะมองเห็นในที่มืด Darkvision (0 → 4 → 6 → 8 ft)"
                        >
                          👁️ DV {(selectedToken.darkvisionFt || 0) > 0 ? `${selectedToken.darkvisionFt}ft` : '0'}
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
                              style={{ minHeight: 30, padding: '4px 8px', fontSize: '0.72rem', color: '#94A3B8' }}
                              title="ลดพลังงาน 1 ช่อง"
                            >
                              -1 ⚡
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
                              style={{ minHeight: 30, padding: '4px 8px', fontSize: '0.72rem', color: '#38BDF8' }}
                              title="เติมพลังงาน +1 ช่อง"
                            >
                              +1 ⚡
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
                              style={{ minHeight: 30, padding: '4px 8px', fontSize: '0.72rem', color: '#E879F9' }}
                              title="เพิ่มเกจ Burst +25%"
                            >
                              +25% ★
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
                              title="เติมเกจ Burst เต็ม 100% ทันที"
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
                            title="ล้างสถานะและโล่ทั้งหมดบนโทเคนนี้"
                          >
                            ล้างสถานะ
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}

                {isGM &&
                  !isPrepMode &&
                  selectedToken.role === 'monster' &&
                  combatPhase === 'active' &&
                  !selectedDead && (
                    <div
                      style={{
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 6,
                        paddingTop: 6,
                        borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginRight: 2 }}>
                          โหมดโจมตี:
                        </span>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => setMonsterAttackMode('melee')}
                          style={{
                            minHeight: 30,
                            padding: '3px 9px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: monsterAttackMode === 'melee' ? '#FFE4E6' : 'var(--text-muted)',
                            borderColor:
                              monsterAttackMode === 'melee'
                                ? '#FB7185'
                                : 'rgba(255, 255, 255, 0.14)',
                            background:
                              monsterAttackMode === 'melee'
                                ? 'rgba(225, 29, 72, 0.28)'
                                : 'transparent',
                          }}
                        >
                          <Swords size={12} /> ประชิด (2ft)
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => setMonsterAttackMode('ranged')}
                          style={{
                            minHeight: 30,
                            padding: '3px 9px',
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: monsterAttackMode === 'ranged' ? '#F3E8FF' : 'var(--text-muted)',
                            borderColor:
                              monsterAttackMode === 'ranged'
                                ? '#A855F7'
                                : 'rgba(255, 255, 255, 0.14)',
                            background:
                              monsterAttackMode === 'ranged'
                                ? 'rgba(168, 85, 247, 0.28)'
                                : 'transparent',
                          }}
                        >
                          <Flame size={12} /> ยิงพลัง (5ft)
                        </button>

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={handleCycleMonsterRollMode}
                          style={{
                            minHeight: 30,
                            padding: '3px 9px',
                            fontSize: '0.71rem',
                            fontWeight: 700,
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
                          title="สลับโหมดทอยโจมตีของมอนสเตอร์ (ปกติ / AVS / DIS)"
                        >
                          ทอย: {monsterRollMode === 'normal' ? 'ปกติ' : monsterRollMode.toUpperCase()}
                        </button>
                      </div>

                      {isPendingAttackActive && (
                        <div style={{ fontSize: '0.71rem', color: '#FDBA74', fontWeight: 600 }}>
                          ⏳ กำลังรอผู้เล่นตัดสินใจ Reaction (กดปุ่ม &quot;ปล่อยโจมตีทันที&quot; ด้านบนได้)
                        </div>
                      )}

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {livingHeroes.map((hero) => {
                          const distFt = getTokenDistanceFt(selectedToken, hero);
                          const maxRange = activeMonsterAbility.targeting.rangeFt;
                          const outOfRange = !gmBypass && distFt > maxRange;
                          const disabled = !canGmAttackSelected || outOfRange;
                          const isRanged = monsterAttackMode === 'ranged';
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
                                  targetTokenId: hero.id,
                                  customAbility: activeMonsterAbility,
                                  rollMode: monsterRollMode,
                                  gmBypass,
                                })
                              }
                              style={{
                                minHeight: 34,
                                padding: '5px 9px',
                                fontSize: '0.72rem',
                                opacity: disabled ? 0.38 : 1,
                                background: isRanged
                                  ? 'linear-gradient(135deg, #9333EA, #E11D48)'
                                  : undefined,
                                color: isRanged ? '#FFFBEB' : undefined,
                              }}
                            >
                              {isRanged ? '🔥 ยิง' : '⚔️ ตี'} {hero.icon} {hero.name} ({distFt}ft)
                            </button>
                          );
                        })}
                      </div>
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