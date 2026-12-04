import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { Swords, SkipForward, FlagOff, ChevronRight } from 'lucide-react';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';
import { getDisplayTokenName } from '@shared/tokenForge.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore, applyVfxOverrides } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from '../character/CharacterAvatar.jsx';

function resolveVisual(entry, liveToken = null) {
  const bp =
    (entry?.characterId && getCharacterBlueprint(entry.characterId)) ||
    CHARACTER_LIST.find((c) => c.nameTh === entry?.name || c.name === entry?.name) ||
    null;

  if (bp) {
    return {
      avatar: liveToken?.avatarUrl || bp.avatar,
      color: bp.color,
      palette: bp.palette,
    };
  }
  if (entry?.role === 'monster') {
    const accent = liveToken?.color || entry?.color || '#FB7185';
    return {
      avatar: liveToken?.avatarUrl || '',
      color: accent,
      palette: ['#881337', accent, '#4C0519'],
    };
  }
  const baseColor = liveToken?.color || entry?.color || '#F2C679';
  return {
    avatar: liveToken?.avatarUrl || '',
    color: baseColor,
    palette: [baseColor, '#FFF3D1', '#3B3F58'],
  };
}

export default function InitiativeBar({ isGM, myTokenId }) {
  const room = useRoomStore((s) => s.room);
  const selectToken = useRoomStore((s) => s.selectToken);
  const rawTokens = useMapStore((s) => s.tokens);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);

  const phase = useCombatStore((s) => s.phase);
  const round = useCombatStore((s) => s.round);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const order = useCombatStore((s) => s.order);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);

  const tokens = useMemo(
    () => applyVfxOverrides(rawTokens, vfxOverrides),
    [rawTokens, vfxOverrides]
  );

  if (phase !== 'active' || order.length === 0) return null;

  const currentEntry = order[turnIndex];
  const currentLive = tokens.find((t) => t.id === currentEntry?.tokenId) || null;
  const currentVisual = resolveVisual(currentEntry, currentLive);
  const isMyTurn = Boolean(myTokenId && currentEntry?.tokenId === myTokenId);
  const isPendingAttack = Boolean(reactionPrompt?.pendingAttack);
  const canAdvance = (isGM || isMyTurn) && Boolean(room?.code);
  const advanceBlocked = isPendingAttack;
  const shouldPulseEndTurn = isMyTurn && Boolean(currentEntry?.actionUsed) && !advanceBlocked;

  const rotatedQueue = order.map((_, offset) => {
    const idx = (turnIndex + offset) % order.length;
    return {
      entry: order[idx],
      isCurrent: offset === 0,
      isNextRoundStart: offset > 0 && idx === 0,
    };
  });

  return (
    <div
      className="glass-panel hud-interactive init-bar-track"
      style={{
        padding: '6px 9px',
        display: 'flex',
        alignItems: 'center',
        gap: 7,
        maxWidth: '100%',
        borderColor: `${currentVisual.color}88`,
      }}
    >
      <div
        className="badge-pill"
        style={{
          background: 'rgba(250, 204, 21, 0.16)',
          borderColor: 'rgba(250, 204, 21, 0.5)',
          color: '#FACC15',
          fontWeight: 700,
          padding: '4px 8px',
          flexShrink: 0,
        }}
      >
        <Swords size={13} />
        <span className="font-display">R{round}</span>
      </div>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 5,
          overflowX: 'auto',
          flex: 1,
          minWidth: 0,
          padding: '2px 0',
          scrollbarWidth: 'none',
          touchAction: 'pan-x',
        }}
      >
        {rotatedQueue.map(({ entry, isCurrent, isNextRoundStart }, pos) => {
          const live = tokens.find((t) => t.id === entry.tokenId) || null;
          const isDead = (live?.hp ?? 0) <= 0;
          const visual = resolveVisual(entry, live);
          const displayName = live ? getDisplayTokenName(live, isGM) : entry.name;

          return (
            <div key={entry.tokenId} style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
              {pos > 0 && (
                <ChevronRight
                  size={14}
                  color={isNextRoundStart ? '#FACC15' : 'rgba(242, 198, 121, 0.45)'}
                />
              )}

              {isNextRoundStart && (
                <span
                  className="font-display"
                  style={{
                    fontSize: '0.64rem',
                    color: '#FACC15',
                    padding: '1px 5px',
                    borderRadius: 6,
                    background: 'rgba(250, 204, 21, 0.14)',
                    marginRight: 2,
                  }}
                >
                  R{round + 1}
                </span>
              )}

              {isCurrent ? (
                <motion.button
                  layout
                  type="button"
                  onClick={() => selectToken(entry.tokenId)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    padding: '4px 10px 4px 5px',
                    borderRadius: 999,
                    cursor: 'pointer',
                    fontFamily: 'var(--font-body)',
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: '#FFFBEB',
                    background: `linear-gradient(135deg, ${visual.palette[0]}66 0%, rgba(18, 20, 30, 0.92) 100%)`,
                    border: `2px solid ${visual.color}`,
                    boxShadow: `0 0 18px ${visual.color}66`,
                    opacity: isDead ? 0.45 : 1,
                    maxWidth: '48vw',
                  }}
                >
                  <CharacterAvatar
                    src={visual.avatar}
                    icon={entry.icon}
                    alt={displayName}
                    palette={visual.palette}
                    size={28}
                    dead={isDead}
                    glow={!isDead}
                  />
                  <span
                    style={{
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      maxWidth: '28vw',
                    }}
                  >
                    {displayName}
                  </span>
                  <span
                    className="font-display"
                    style={{
                      fontSize: '0.7rem',
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: 'rgba(0,0,0,0.45)',
                      color: visual.color,
                      flexShrink: 0,
                    }}
                  >
                    {entry.total}
                  </span>
                </motion.button>
              ) : (
                <motion.button
                  layout
                  type="button"
                  onClick={() => selectToken(entry.tokenId)}
                  title={`${displayName} (Initiative ${entry.total})${isDead ? ' — สิ้นชีพ' : ''}`}
                  style={{
                    padding: 0,
                    border: 'none',
                    background: 'transparent',
                    cursor: 'pointer',
                    borderRadius: '50%',
                    opacity: isDead ? 0.35 : 0.92,
                  }}
                >
                  <CharacterAvatar
                    src={visual.avatar}
                    icon={entry.icon}
                    alt={displayName}
                    palette={visual.palette}
                    size={32}
                    dead={isDead}
                  />
                </motion.button>
              )}
            </div>
          );
        })}
      </div>

      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
        {canAdvance && (
          <motion.button
            type="button"
            className="btn-gold hud-icon-btn"
            disabled={advanceBlocked}
            onClick={() => {
              if (!room?.code || advanceBlocked) return;
              socketActions.nextTurn(room.code);
            }}
            title={
              advanceBlocked
                ? 'กำลังรอช่วง Reaction จบลง (กดปล่อยโจมตีทันทีก่อนข้ามเทิร์น)'
                : 'จบเทิร์นนี้และส่งต่อคิวถัดไป'
            }
            animate={
              shouldPulseEndTurn
                ? {
                    scale: [1, 1.07, 1],
                    boxShadow: [
                      '0 0 8px rgba(250,204,21,0.4)',
                      '0 0 24px rgba(250,204,21,0.95)',
                      '0 0 8px rgba(250,204,21,0.4)',
                    ],
                  }
                : { scale: 1 }
            }
            transition={
              shouldPulseEndTurn
                ? { duration: 1.25, repeat: Infinity, ease: 'easeInOut' }
                : undefined
            }
            style={{
              padding: '6px 10px',
              fontSize: '0.75rem',
              opacity: advanceBlocked ? 0.45 : 1,
            }}
          >
            <SkipForward size={14} />
            <span>{advanceBlocked ? 'รอ R...' : 'จบเทิร์น'}</span>
          </motion.button>
        )}

        {isGM && (
          <button
            type="button"
            className="btn-ghost hud-icon-btn"
            onClick={() => {
              if (!room?.code) return;
              socketActions.endCombat(room.code);
            }}
            title="จบฉากต่อสู้ (GM)"
            style={{ color: 'var(--danger)' }}
          >
            <FlagOff size={14} />
          </button>
        )}
      </div>
    </div>
  );
}