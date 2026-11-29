import { useState } from 'react';
import { Crosshair, Unlock, Flame } from 'lucide-react';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const CAT_STYLE = {
  basic: { tag: 'Basic', border: '#94A3B8' },
  skill: { tag: 'Skill', border: '#38BDF8' },
  reaction: { tag: 'React', border: '#FB923C' },
  burst: { tag: 'Burst', border: '#FACC15' },
};

export default function ActionHotbar({ character }) {
  const [rollMode, setRollMode] = useState('normal');
  const room = useRoomStore((s) => s.room);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const tokens = useMapStore((s) => s.tokens);

  if (!character || !room?.code) return null;

  const { blueprint } = character;
  const myToken = tokens.find(
    (t) => t.characterId === blueprint.id || t.name === blueprint.nameTh
  );
  if (!myToken) return null;

  const targetToken =
    tokens.find((t) => t.id === selectedTokenId && t.id !== myToken.id) || null;
  const escapeStatuses = (myToken.statuses || []).filter((s) => s.escapeStat);

  const handleCast = (ability) => {
    const shape = ability.targeting?.shape || 'single';
    const needsTarget = shape === 'single' || shape === 'circle' || shape === 'chain';

    if (needsTarget && !targetToken) {
      useRoomStore
        .getState()
        .setError(`กรุณาแตะเลือกเป้าหมายบนกระดานก่อนใช้ท่า "${ability.nameTh}"`);
      return;
    }

    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: myToken.id,
      abilityId: ability.id,
      targetTokenId: targetToken?.id || myToken.id,
      rollMode,
    });
  };

  return (
    <div
      className="glass-panel hud-interactive"
      style={{
        padding: '7px 10px',
        display: 'grid',
        gap: 6,
        maxWidth: '100%',
      }}
    >
      {/* แถบสถานะเป้าหมาย + ปุ่มสลัดสถานะ + โหมด AVS */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.74rem' }}>
          <Crosshair size={13} color={targetToken ? '#6EE7B7' : 'var(--text-muted)'} />
          {targetToken ? (
            <span>
              เป้า: <strong style={{ color: targetToken.color }}>{targetToken.icon} {targetToken.name}</strong>
            </span>
          ) : (
            <span style={{ color: 'var(--text-muted)' }}>แตะตัวละครบนแมพเพื่อล็อกเป้าหมาย</span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {escapeStatuses.map((st) => (
            <button
              key={st.id}
              type="button"
              className="btn-gold"
              onClick={() =>
                socketActions.escapeStatus({
                  roomCode: room.code,
                  tokenId: myToken.id,
                  statusId: st.id,
                })
              }
              style={{ padding: '4px 8px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 4 }}
            >
              <Unlock size={12} /> สลัด {st.icon} ({st.escapeStat})
            </button>
          ))}

          <button
            type="button"
            className="btn-ghost"
            onClick={() =>
              setRollMode((m) => (m === 'normal' ? 'avs' : m === 'avs' ? 'dis' : 'normal'))
            }
            style={{
              padding: '3px 8px',
              fontSize: '0.72rem',
              fontWeight: 700,
              color:
                rollMode === 'avs'
                  ? '#6EE7B7'
                  : rollMode === 'dis'
                    ? '#FB7185'
                    : 'var(--text-muted)',
              borderColor:
                rollMode === 'avs'
                  ? '#6EE7B7'
                  : rollMode === 'dis'
                    ? '#FB7185'
                    : 'var(--border-subtle)',
            }}
            title="สลับโหมดทอย ปกติ / AVS / DIS"
          >
            {rollMode === 'normal' ? 'ทอยปกติ' : rollMode.toUpperCase()}
          </button>
        </div>
      </div>

      {/* แถบการ์ดท่า 4 หมวด เลื่อนแนวนอนลื่นบนมือถือ */}
      <div
        style={{
          display: 'flex',
          gap: 6,
          overflowX: 'auto',
          paddingBottom: 2,
          scrollbarWidth: 'none',
        }}
      >
        {blueprint.abilities.map((ab) => {
          const style = CAT_STYLE[ab.category] || CAT_STYLE.skill;
          const cost = ab.cost || { type: 'free', amount: 0 };

          let costLabel = 'ฟรี';
          let disabled = false;

          if (cost.type === 'energy') {
            costLabel = `⚡${cost.amount}`;
            disabled = (myToken.energy ?? 0) < cost.amount;
          } else if (cost.type === 'burst') {
            costLabel = `${myToken.burstGauge ?? 0}%`;
            disabled = (myToken.burstGauge ?? 0) < 100;
          } else if (cost.type === 'per_combat' || cost.type === 'short_rest') {
            const left = myToken.usesRemaining?.[ab.id] ?? cost.amount;
            costLabel = `${left}/${cost.amount}`;
            disabled = left <= 0;
          }

          const isBurstReady = cost.type === 'burst' && !disabled;

          return (
            <button
              key={ab.id}
              type="button"
              disabled={disabled}
              onClick={() => handleCast(ab)}
              title={ab.desc}
              style={{
                flexShrink: 0,
                padding: '7px 10px',
                borderRadius: 11,
                textAlign: 'left',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.42 : 1,
                background: isBurstReady
                  ? 'linear-gradient(135deg, rgba(250,204,21,0.28), rgba(224,150,82,0.28))'
                  : 'rgba(12, 14, 22, 0.78)',
                border: `1.5px solid ${isBurstReady ? '#FACC15' : ab.vfxColor || style.border}`,
                boxShadow: isBurstReady ? '0 0 16px rgba(250, 204, 21, 0.4)' : 'none',
                color: 'var(--text-main)',
                fontFamily: 'var(--font-body)',
                minWidth: 118,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: '0.68rem' }}>
                <span style={{ color: ab.vfxColor || style.border, fontWeight: 700 }}>
                  {isBurstReady && <Flame size={11} style={{ marginRight: 2 }} />}
                  {style.tag} {ab.tier}
                </span>
                <span className="font-display" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  {costLabel}
                </span>
              </div>
              <div style={{ fontSize: '0.78rem', fontWeight: 600, marginTop: 2, whiteSpace: 'nowrap' }}>
                {ab.nameTh}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}