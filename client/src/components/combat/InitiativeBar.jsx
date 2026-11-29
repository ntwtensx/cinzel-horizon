import { Swords, SkipForward, FlagOff } from 'lucide-react';
import { useCombatStore } from '../../store/useCombatStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

export default function InitiativeBar({ isGM, myTokenId }) {
  const room = useRoomStore((s) => s.room);
  const selectToken = useRoomStore((s) => s.selectToken);
  const tokens = useMapStore((s) => s.tokens);

  const active = useCombatStore((s) => s.active);
  const round = useCombatStore((s) => s.round);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const order = useCombatStore((s) => s.order);

  if (!active || order.length === 0) return null;

  const currentEntry = order[turnIndex];
  const canAdvance = isGM || (myTokenId && currentEntry?.tokenId === myTokenId);

  return (
    <div
      className="glass-panel hud-interactive"
      style={{
        padding: '7px 10px',
        display: 'flex',
        alignItems: 'center',
        gap: 8,
        maxWidth: '100%',
        borderColor: 'rgba(250, 204, 21, 0.42)',
      }}
    >
      {/* ป้ายรอบปัจจุบัน */}
      <div
        className="badge-pill"
        style={{
          background: 'rgba(250, 204, 21, 0.14)',
          borderColor: 'rgba(250, 204, 21, 0.5)',
          color: '#FACC15',
          fontWeight: 700,
          flexShrink: 0,
        }}
      >
        <Swords size={13} />
        <span className="font-display">R{round}</span>
      </div>

      {/* รายชื่อคิว Initiative เลื่อนแนวนอนได้บนมือถือ */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 6,
          overflowX: 'auto',
          flex: 1,
          paddingBottom: 2,
          scrollbarWidth: 'none',
        }}
      >
        {order.map((entry, idx) => {
          const isCurrent = idx === turnIndex;
          const live = tokens.find((t) => t.id === entry.tokenId);
          const hp = live?.hp ?? 0;

          return (
            <button
              key={entry.tokenId}
              type="button"
              onClick={() => selectToken(entry.tokenId)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                padding: '5px 10px',
                borderRadius: 999,
                flexShrink: 0,
                cursor: 'pointer',
                fontFamily: 'var(--font-body)',
                fontSize: '0.76rem',
                color: isCurrent ? '#12141E' : 'var(--text-main)',
                fontWeight: isCurrent ? 700 : 500,
                background: isCurrent
                  ? 'linear-gradient(135deg, #FACC15 0%, #F2C679 100%)'
                  : 'rgba(12, 14, 22, 0.68)',
                border: `1px solid ${isCurrent ? '#FACC15' : `${entry.color}55`}`,
                boxShadow: isCurrent ? '0 0 14px rgba(250, 204, 21, 0.4)' : 'none',
                opacity: hp <= 0 ? 0.45 : 1,
              }}
            >
              <span>{entry.icon}</span>
              <span>{entry.name}</span>
              <span
                className="font-display"
                style={{
                  fontSize: '0.72rem',
                  opacity: isCurrent ? 0.85 : 0.7,
                }}
              >
                {entry.total}
              </span>
            </button>
          );
        })}
      </div>

      {/* ปุ่มจบเทิร์น & จบไฟต์ */}
      <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
        {canAdvance && (
          <button
            type="button"
            className="btn-gold hud-icon-btn"
            onClick={() => socketActions.nextTurn(room.code)}
            title="จบเทิร์นนี้และส่งต่อคิวถัดไป"
            style={{ padding: '6px 10px', fontSize: '0.76rem' }}
          >
            <SkipForward size={14} />
            <span>จบเทิร์น</span>
          </button>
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