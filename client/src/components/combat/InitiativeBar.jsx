import { motion } from 'framer-motion';
import { Swords, SkipForward, FlagOff, ChevronRight } from 'lucide-react';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from '../character/CharacterAvatar.jsx';

function resolveVisual(entry) {
  const bp =
    (entry?.characterId && getCharacterBlueprint(entry.characterId)) ||
    CHARACTER_LIST.find((c) => c.nameTh === entry?.name || c.name === entry?.name) ||
    null;

  if (bp) {
    return {
      avatar: bp.avatar,
      color: bp.color,
      palette: bp.palette,
    };
  }
  if (entry?.role === 'monster') {
    return {
      avatar: '',
      color: '#FB7185',
      palette: ['#881337', '#FB7185', '#4C0519'],
    };
  }
  return {
    avatar: '',
    color: entry?.color || '#F2C679',
    palette: [entry?.color || '#F2C679', '#FFF3D1', '#3B3F58'],
  };
}

export default function InitiativeBar({ isGM, myTokenId }) {
  const room = useRoomStore((s) => s.room);
  const selectToken = useRoomStore((s) => s.selectToken);
  const tokens = useMapStore((s) => s.tokens);

  const phase = useCombatStore((s) => s.phase);
  const round = useCombatStore((s) => s.round);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const order = useCombatStore((s) => s.order);

  if (phase !== 'active' || order.length === 0) return null;

  const currentEntry = order[turnIndex];
  const currentVisual = resolveVisual(currentEntry);
  const isMyTurn = Boolean(myTokenId && currentEntry?.tokenId === myTokenId);
  const canAdvance = isGM || isMyTurn;
  const shouldPulseEndTurn = isMyTurn && Boolean(currentEntry?.actionUsed);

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
        padding: '7px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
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
          padding: '2px 0',
          scrollbarWidth: 'none',
        }}
      >
        {rotatedQueue.map(({ entry, isCurrent, isNextRoundStart }, pos) => {
          const live = tokens.find((t) => t.id === entry.tokenId);
          const isDead = (live?.hp ?? 0) <= 0;
          const visual = resolveVisual(entry);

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
                    gap: 8,
                    padding: '4px 11px 4px 5px',
                    borderRadius: 999,
                    cursor: 'pointer',
                    fontFamily: 'var(--font-body)',
                    fontSize: '0.8rem',
                    fontWeight: 700,
                    color: '#FFFBEB',
                    background: `linear-gradient(135deg, ${visual.palette[0]}66 0%, rgba(18, 20, 30, 0.92) 100%)`,
                    border: `2px solid ${visual.color}`,
                    boxShadow: `0 0 18px ${visual.color}66`,
                    opacity: isDead ? 0.45 : 1,
                  }}
                >
                  <CharacterAvatar
                    src={visual.avatar}
                    icon={entry.icon}
                    alt={entry.name}
                    palette={visual.palette}
                    size={30}
                    dead={isDead}
                    glow={!isDead}
                  />
                  <span>{entry.name}</span>
                  <span
                    className="font-display"
                    style={{
                      fontSize: '0.72rem',
                      padding: '1px 6px',
                      borderRadius: 999,
                      background: 'rgba(0,0,0,0.45)',
                      color: visual.color,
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
                  title={`${entry.name} (Initiative ${entry.total})${isDead ? ' — สิ้นชีพ' : ''}`}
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
                    alt={entry.name}
                    palette={visual.palette}
                    size={34}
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
            onClick={() => socketActions.nextTurn(room.code)}
            title="จบเทิร์นนี้และส่งต่อคิวถัดไป"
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
            style={{ padding: '6px 10px', fontSize: '0.76rem' }}
          >
            <SkipForward size={14} />
            <span>จบเทิร์น</span>
          </motion.button>
        )}

        {isGM && (
          <button
            type="button"
            className="btn-ghost hud-icon-btn"
            onClick={() => socketActions.endCombat(room.code)}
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