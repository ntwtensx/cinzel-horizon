import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  LocateFixed,
  Copy,
  Check,
  Crown,
  Flame,
  LogOut,
  ZoomIn,
  ZoomOut,
  X,
  Swords,
  Tent,
  Unlock,
  ShieldCheck,
  ShieldOff,
  Footprints,
  Zap,
  Ban,
  Volume1,
  Volume2,
  VolumeX,
  Sparkles,
} from 'lucide-react';
import { BOARD_CONFIG, getGridDistanceFt } from '@shared/gameRules.js';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';
import { useAuthStore } from './store/useAuthStore.js';
import { useRoomStore } from './store/useRoomStore.js';
import { useMapStore, applyVfxOverrides } from './store/useMapStore.js';
import { useCombatStore } from './store/useCombatStore.js';
import { useSocketSync, socketActions } from './hooks/useSocketSync.js';
import {
  getSfxMuted,
  setSfxMuted,
  getSfxVolume,
  setSfxVolume,
  playSfx,
  unlockAudio,
} from './utils/sfxEngine.js';
import BattleCanvas from './components/map/BattleCanvas.jsx';
import PixiVfxOverlay from './components/map/PixiVfxOverlay.jsx';
import CharacterLogin from './components/auth/CharacterLogin.jsx';
import CharacterDock from './components/character/CharacterDock.jsx';
import CharacterAvatar from './components/character/CharacterAvatar.jsx';
import InitiativeBar from './components/combat/InitiativeBar.jsx';
import InitiativeRollModal from './components/combat/InitiativeRollModal.jsx';
import ReactionPromptModal from './components/combat/ReactionPromptModal.jsx';
import BurstCutInOverlay from './components/combat/BurstCutInOverlay.jsx';
import TurnEdgeGlow from './components/combat/TurnEdgeGlow.jsx';
import DiceTray from './components/combat/DiceTray.jsx';
import ActionHotbar from './components/combat/ActionHotbar.jsx';

const GM_QUICK_SPAWNS = [
  { label: 'มอนสเตอร์', role: 'monster', icon: '🐉', color: '#FB7185', hp: 24, ac: 13, speedFt: 6, dexMod: 2 },
  { label: 'ชาวบ้าน', role: 'npc', icon: '🏮', color: '#6EE7B7', hp: 10, ac: 10, speedFt: 5, dexMod: 0 },
];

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
    return { avatar: bp.avatar, palette: bp.palette, color: bp.color };
  }
  if (token.role === 'monster') {
    return { avatar: '', palette: ['#881337', '#FB7185', '#4C0519'], color: '#FB7185' };
  }
  if (token.role === 'npc') {
    return { avatar: '', palette: ['#0F766E', '#A7F3D0', '#134E4A'], color: '#6EE7B7' };
  }
  return {
    avatar: '',
    palette: [token.color || '#F2C679', '#FFF3D1', '#3B3F58'],
    color: token.color || '#F2C679',
  };
}

export default function App() {
  useSocketSync();

  const stageRef = useRef(null);
  const audioMenuRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [playersOpen, setPlayersOpen] = useState(false);
  const [audioOpen, setAudioOpen] = useState(false);
  const [muted, setMuted] = useState(() => getSfxMuted());
  const [volume, setVolume] = useState(() => getSfxVolume());
  const [monsterAttackMode, setMonsterAttackMode] = useState('melee');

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
  const rawTokens = useMapStore((s) => s.tokens);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);

  const combatPhase = useCombatStore((s) => s.phase);
  const combatRound = useCombatStore((s) => s.round);
  const combatOrder = useCombatStore((s) => s.order);
  const combatTurnIndex = useCombatStore((s) => s.turnIndex);

  const tokens = useMemo(
    () => applyVfxOverrides(rawTokens, vfxOverrides),
    [rawTokens, vfxOverrides]
  );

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
    if (!audioOpen) return;
    const handleOutside = (e) => {
      if (audioMenuRef.current && !audioMenuRef.current.contains(e.target)) {
        setAudioOpen(false);
      }
    };
    window.addEventListener('pointerdown', handleOutside);
    return () => window.removeEventListener('pointerdown', handleOutside);
  }, [audioOpen]);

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
  const cachedBp = session.character?.blueprint || null;
  const freshBp = cachedBp?.id ? getCharacterBlueprint(cachedBp.id) : null;
  const myBlueprint = cachedBp ? { ...cachedBp, ...(freshBp || {}) } : null;
  const liveCharacter = session.character
    ? { ...session.character, blueprint: myBlueprint }
    : null;

  const myModifiers = session.character?.computed?.modifiers || {};
  const myToken = myBlueprint
    ? tokens.find((t) => t.characterId === myBlueprint.id || t.name === myBlueprint.nameTh)
    : null;
  const selectedToken = tokens.find((t) => t.id === selectedTokenId);
  const selectedVisual = resolveTokenVisual(selectedToken);

  const activeEntry = combatPhase === 'active' ? combatOrder[combatTurnIndex] : null;
  const isMyTurn = Boolean(myToken && activeEntry?.tokenId === myToken.id);
  const livingHeroes = tokens.filter((t) => t.role === 'hero' && (t.hp ?? 0) > 0);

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

  const activeMonsterAbility =
    monsterAttackMode === 'ranged' ? MONSTER_BLAST : MONSTER_STRIKE;

  const canGmAttackSelected =
    Boolean(selectedToken) &&
    selectedToken.role === 'monster' &&
    combatPhase === 'active' &&
    !selectedDead &&
    (gmBypass || (isSelectedTurn && !selectedActionUsed && !selectedActionLock));

  const effectivePercent = muted ? 0 : Math.round(volume * 100);

  const handleToggleMute = () => {
    unlockAudio();
    const nextMuted = setSfxMuted(!muted);
    setMuted(nextMuted);
    setVolume(getSfxVolume());
  };

  const handleVolumeChange = (e) => {
    unlockAudio();
    const pct = Number(e.target.value);
    const nextVol = setSfxVolume(pct / 100);
    setVolume(nextVol);
    setMuted(getSfxMuted());
  };

  const handleCopyCode = () => {
    navigator.clipboard?.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleQuickSpawn = (preset) => {
    const col = Math.floor(3 + Math.random() * 8);
    const row = Math.floor(3 + Math.random() * 6);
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
    logout();
    useRoomStore.getState().leaveRoom();
    useMapStore.getState().resetMap();
    useCombatStore.getState().resetCombat();
  };

  return (
    <div className="canvas-shell">
      <BattleCanvas stageRef={stageRef} />

      {/* แผ่น PixiJS WebGL VFX Overlay ซิงค์กล้อง 1:1 กับ Konva ครบทั้ง 5 ฝ่าย */}
      <PixiVfxOverlay stageRef={stageRef} />

      <div className="tabletop-vignette" />

      <BurstCutInOverlay />

      {!isGM && (
        <TurnEdgeGlow
          active={isMyTurn}
          color={myBlueprint?.color || '#F2C679'}
          characterName={myBlueprint?.nameTh || ''}
          round={combatRound}
        />
      )}

      <InitiativeRollModal isGM={isGM} myTokenId={myToken?.id} />

      <div className="hud-layer">
        {/* ส่วนบน: ข้อมูลห้อง + เครื่องมือ + แถบ Initiative Bar */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div className="hud-row">
            <div style={{ position: 'relative' }}>
              <div className="glass-panel hud-interactive hud-bar-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Flame size={18} color="var(--gold)" />
                  <span className="font-display hide-mobile" style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.9rem' }}>
                    CINZEL HORIZON
                  </span>
                </div>

                <button
                  className="badge-pill btn-ghost"
                  onClick={handleCopyCode}
                  title="คัดลอกรหัสโต๊ะให้เพื่อน"
                  style={{ color: 'var(--gold)' }}
                >
                  <span className="font-display">{room.code}</span>
                  {copied ? <Check size={13} /> : <Copy size={13} />}
                </button>

                <button
                  className="badge-pill btn-ghost"
                  onClick={() => setPlayersOpen(!playersOpen)}
                  title="ดูรายชื่อผู้เล่นในห้อง"
                >
                  <Users size={14} color="var(--heal)" />
                  <span>{players.length}</span>
                  {players.some((p) => p.isGM) && <Crown size={13} color="var(--gold)" />}
                </button>
              </div>

              {playersOpen && (
                <div
                  className="glass-panel hud-interactive"
                  style={{
                    position: 'absolute',
                    top: 'calc(100% + 6px)',
                    left: 0,
                    minWidth: 210,
                    padding: '10px 12px',
                    zIndex: 30,
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--gold)', marginBottom: 6 }}>
                    ผู้เล่นออนไลน์ ({players.length})
                  </div>
                  <div style={{ display: 'grid', gap: 5 }}>
                    {players.map((p) => (
                      <div key={p.socketId} style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{p.isGM ? '👑' : '🕯️'}</span>
                        <span>{p.playerName}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="glass-panel hud-interactive hud-bar-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                {isGM && combatPhase === 'idle' && (
                  <button
                    className="btn-gold hud-icon-btn"
                    onClick={() => socketActions.startCombat(room.code)}
                    title="เริ่มฉากต่อสู้ & เปิด Popup ทอย Initiative"
                  >
                    <Swords size={14} />
                    <span className="hide-mobile">เริ่มศึก</span>
                  </button>
                )}

                {isGM && (
                  <button
                    type="button"
                    className="btn-ghost hud-icon-btn"
                    onClick={toggleGmBypass}
                    title={
                      gmBypass
                        ? 'กำลังเปิดโหมดจัดฉาก Bypass (ข้ามล็อกเทิร์น/ล็อกขา/ระยะโจมตี)'
                        : 'กำลังใช้กติกาจริงบนมอนสเตอร์ (คลิกเพื่อสลับเป็นโหมดจัดฉาก Bypass)'
                    }
                    style={{
                      borderColor: gmBypass ? '#FB923C' : 'rgba(110, 231, 183, 0.45)',
                      background: gmBypass
                        ? 'rgba(251, 146, 60, 0.2)'
                        : 'rgba(110, 231, 183, 0.1)',
                      color: gmBypass ? '#FDBA74' : '#6EE7B7',
                      fontWeight: 700,
                    }}
                  >
                    {gmBypass ? <ShieldOff size={14} /> : <ShieldCheck size={14} />}
                    <span className="hide-mobile">{gmBypass ? 'Bypass' : 'กติกาจริง'}</span>
                  </button>
                )}

                {isGM && (
                  <button
                    className="btn-ghost hud-icon-btn"
                    onClick={() => socketActions.restParty(room.code, 'long')}
                    title="ตั้งแคมป์พักผ่อน (ฟื้น HP & พลังงานเต็ม)"
                  >
                    <Tent size={14} color="#6EE7B7" />
                  </button>
                )}

                {isGM &&
                  GM_QUICK_SPAWNS.map((preset) => (
                    <button
                      key={preset.role}
                      className="btn-ghost hud-icon-btn"
                      onClick={() => handleQuickSpawn(preset)}
                      title={`เสก${preset.label}`}
                    >
                      <Plus size={13} color={preset.color} />
                      <span>{preset.icon}</span>
                    </button>
                  ))}

                <DiceTray
                  actorName={isGM ? 'Game Master' : myBlueprint?.nameTh || 'นักผจญภัย'}
                  actorColor={isGM ? '#F2C679' : myBlueprint?.color || '#F2C679'}
                  statModifiers={myModifiers}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                <div ref={audioMenuRef} style={{ position: 'relative' }}>
                  <button
                    type="button"
                    className="btn-ghost hud-icon-btn"
                    onClick={() => {
                      unlockAudio();
                      setAudioOpen((prev) => !prev);
                    }}
                    title={`ปรับระดับเสียง SFX (${effectivePercent}%)`}
                    style={{
                      color: effectivePercent === 0 ? 'var(--text-muted)' : 'var(--gold)',
                      borderColor: audioOpen ? 'var(--gold)' : undefined,
                    }}
                  >
                    {effectivePercent === 0 ? (
                      <VolumeX size={15} />
                    ) : effectivePercent <= 50 ? (
                      <Volume1 size={15} />
                    ) : (
                      <Volume2 size={15} />
                    )}
                    <span className="hide-mobile font-display" style={{ fontSize: '0.72rem' }}>
                      {effectivePercent}%
                    </span>
                  </button>

                  {audioOpen && (
                    <div
                      className="glass-panel hud-interactive"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 8px)',
                        right: 0,
                        width: 224,
                        padding: '12px 13px',
                        zIndex: 38,
                        display: 'grid',
                        gap: 10,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <span style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold)' }}>
                          ระดับเสียง SFX
                        </span>
                        <span
                          className="font-display"
                          style={{
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: effectivePercent === 0 ? '#FDA4AF' : '#FFFBEB',
                          }}
                        >
                          {effectivePercent === 0 ? 'ปิดเสียง' : `${effectivePercent}%`}
                        </span>
                      </div>

                      <input
                        type="range"
                        min={0}
                        max={100}
                        step={1}
                        value={effectivePercent}
                        onChange={handleVolumeChange}
                        aria-label="ปรับระดับเสียง SFX"
                        style={{
                          width: '100%',
                          accentColor: '#F2C679',
                          cursor: 'pointer',
                        }}
                      />

                      <div style={{ display: 'flex', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={handleToggleMute}
                          style={{
                            flex: 1,
                            padding: '6px 8px',
                            fontSize: '0.74rem',
                            color: effectivePercent === 0 ? '#6EE7B7' : '#FDA4AF',
                          }}
                        >
                          {effectivePercent === 0 ? 'เปิดเสียง' : 'ปิดเสียง'}
                        </button>
                        <button
                          type="button"
                          className="btn-gold"
                          disabled={effectivePercent === 0}
                          onClick={() => playSfx('turn')}
                          style={{
                            flex: 1,
                            padding: '6px 8px',
                            fontSize: '0.74rem',
                          }}
                        >
                          ทดสอบ
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                <button className="btn-ghost hud-icon-btn" onClick={() => handleZoomBy(0.85)} title="ซูมออก">
                  <ZoomOut size={15} />
                </button>
                <button className="btn-ghost hud-icon-btn" onClick={() => handleZoomBy(1.18)} title="ซูมเข้า">
                  <ZoomIn size={15} />
                </button>
                <button className="btn-ghost hud-icon-btn" onClick={handleResetCamera} title="จัดกึ่งกลางกระดาน">
                  <LocateFixed size={15} color="var(--gold)" />
                </button>
                <button
                  className="btn-ghost hud-icon-btn"
                  onClick={handleLogout}
                  title="สลับตัวละคร"
                  style={{ color: 'var(--text-muted)' }}
                >
                  <LogOut size={15} />
                </button>
              </div>
            </div>
          </div>

          <InitiativeBar isGM={isGM} myTokenId={myToken?.id} />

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
              }}
            >
              {roomError}
            </div>
          )}
        </div>

        {/* ส่วนล่าง: แจ้งเตือน Reaction + แถบสกิล + การ์ดตัวละคร + การ์ดโทเคนที่เลือก */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {!isGM && (
            <ReactionPromptModal
              myCharacterId={myBlueprint?.id || ''}
              myTokenId={myToken?.id || ''}
            />
          )}

          {session.mode === 'player' && combatPhase === 'active' && (
            <ActionHotbar character={liveCharacter} />
          )}

          <div className="hud-bottom-row">
            {session.mode === 'player' ? (
              <CharacterDock character={liveCharacter} />
            ) : (
              <div
                className="glass-panel"
                style={{
                  padding: '8px 12px',
                  fontSize: '0.76rem',
                  color: gmBypass ? '#FDBA74' : 'var(--gold)',
                  borderColor: gmBypass ? 'rgba(251, 146, 60, 0.55)' : undefined,
                }}
              >
                {gmBypass
                  ? '🔓 โหมดจัดฉาก Bypass: ข้ามล็อกเทิร์น/ล็อกขา/ระยะโจมตีชั่วคราว'
                  : '👑 โหมด GM (กติกาจริง): มอนสเตอร์ติดล็อกขา/หมดระยะจะขยับไม่ได้ · แตะโทเคนเพื่อดูสถานะ'}
              </div>
            )}

            {selectedToken && (
              <div
                className="glass-panel hud-interactive"
                style={{
                  padding: '9px 12px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                  maxWidth: 'min(540px, 100%)',
                  borderColor: `${selectedVisual.color}66`,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                    <CharacterAvatar
                      src={selectedVisual.avatar}
                      icon={selectedToken.icon}
                      alt={selectedToken.name}
                      palette={selectedVisual.palette}
                      size={38}
                      dead={selectedDead}
                    />
                    <div style={{ minWidth: 0 }}>
                      <div
                        style={{
                          fontWeight: 700,
                          fontSize: '0.88rem',
                          color: selectedDead ? 'var(--text-muted)' : selectedVisual.color,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {selectedToken.name}
                      </div>
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        HP {selectedToken.hp}/{selectedToken.maxHp}
                        {(selectedToken.shield || 0) > 0 && ` · 🛡️${selectedToken.shield}`}
                        {selectedToken.role === 'hero' &&
                          ` · ⚡${selectedToken.energy ?? 0}/${selectedToken.maxEnergy ?? 6} · ★${selectedToken.burstGauge ?? 0}%`}
                        {isGM && ` · AC ${selectedToken.ac}`} · {selectedToken.speedFt} ft
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                    {isGM && (
                      <button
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
                    )}
                    <button
                      className="btn-ghost hud-icon-btn"
                      onClick={() => selectToken(null)}
                      title="ปิด"
                    >
                      <X size={14} />
                    </button>
                  </div>
                </div>

                {isGM && combatPhase === 'active' && selectedToken.role !== 'npc' && (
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
                      !selectedDead &&
                      selectedEscapeStatuses.map((st) => {
                        const escapeDisabled =
                          !gmBypass &&
                          combatPhase === 'active' &&
                          (!isSelectedTurn || selectedActionUsed);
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
                          style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#FB7185' }}
                        >
                          -5 HP
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() =>
                            socketActions.gmAdjustToken({ roomCode: room.code, tokenId: selectedToken.id, hpDelta: 5 })
                          }
                          style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#6EE7B7' }}
                        >
                          +5 HP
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
                              style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#94A3B8' }}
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
                              style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#38BDF8' }}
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
                              style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#E879F9' }}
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
                            style={{ padding: '4px 8px', fontSize: '0.72rem', color: '#FDE68A' }}
                            title="ล้างสถานะและโล่ทั้งหมดบนโทเคนนี้"
                          >
                            ล้างสถานะ
                          </button>
                        )}
                      </>
                    )}
                  </div>
                )}

                {/* แผงเลือกโหมดโจมตีมอนสเตอร์ 2 โหมดฝั่ง GM (ประชิดไร้กงล้อ 2 ft vs ยิงพลังทมิฬ 5 ft) */}
                {isGM &&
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
                          title="โจมตีระยะประชิด 2 ft (ไร้กงล้อ — ง้างกระโจนข่วนกรงเล็บ)"
                        >
                          <Swords size={12} /> ประชิด (2ft)
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => setMonsterAttackMode('ranged')}
                          style={{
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
                          title="ยิงพลังทมิฬระยะ 5 ft (กางตราผนึกอสูรแล้วยิงลูกพลังมืด)"
                        >
                          <Flame size={12} /> ยิงพลัง (5ft)
                        </button>
                      </div>

                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {livingHeroes.map((hero) => {
                          const distFt = getGridDistanceFt(
                            selectedToken.col,
                            selectedToken.row,
                            hero.col,
                            hero.row
                          );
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
                                  gmBypass,
                                })
                              }
                              title={
                                outOfRange
                                  ? `ไกลเกินระยะ${isRanged ? 'ยิงพลัง' : 'ประชิด'} (${distFt} ft / สูงสุด ${maxRange} ft)`
                                  : `สั่ง ${selectedToken.name} ใช้ ${activeMonsterAbility.nameTh} ใส่ ${hero.name} (ห่าง ${distFt} ft)`
                              }
                              style={{
                                padding: '4px 8px',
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