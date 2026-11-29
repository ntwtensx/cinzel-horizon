import { useState } from 'react';
import { Crosshair, Unlock, Flame, Lock, ShieldAlert } from 'lucide-react';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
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

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);

  // หากไม่ใช่ฉากต่อสู้ ซ่อนแถบท่าต่อสู้หายไปเลย
  if (combatPhase !== 'active' || !character || !room?.code) return null;

  const { blueprint } = character;
  const myToken = tokens.find(
    (t) => t.characterId === blueprint.id || t.name === blueprint.nameTh
  );
  if (!myToken) return null;

  const isSelfDead = (myToken.hp ?? 0) <= 0;
  const currentEntry = order[turnIndex];
  const myEntry = order.find((o) => o.tokenId === myToken.id);
  const isMyTurn = currentEntry?.tokenId === myToken.id;

  // ต้องกดคลิกเลือกโทเคนบนกระดานก่อนเสมอ (เลือกตัวเอง, เพื่อน หรือศัตรูก็ได้ตามประเภทสกิล)
  const selectedToken = tokens.find((t) => t.id === selectedTokenId) || null;
  const isTargetDead = Boolean(selectedToken && (selectedToken.hp ?? 0) <= 0);
  const escapeStatuses = (myToken.statuses || []).filter((s) => s.escapeStat);

  const handleCast = (ability) => {
    if (isSelfDead) {
      useRoomStore.getState().setError('ตัวละครของคุณสิ้นชีพแล้ว ไม่สามารถออกแอ็กชันได้');
      return;
    }

    if (!isMyTurn && ability.category !== 'reaction') {
      useRoomStore.getState().setError('ยังไม่ถึงเทิร์นของคุณ (นอกเทิร์นใช้ได้เฉพาะท่า Reaction)');
      return;
    }

    if (!selectedToken) {
      useRoomStore
        .getState()
        .setError(`กรุณาคลิกเลือกโทเคนบนกระดานก่อนใช้ท่า "${ability.nameTh}"`);
      return;
    }

    if (isTargetDead) {
      useRoomStore
        .getState()
        .setError(`${selectedToken.name} สิ้นชีพไปแล้ว ห้ามใช้สกิลใส่เป้าหมายที่ตายแล้ว`);
      return;
    }

    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: myToken.id,
      abilityId: ability.id,
      targetTokenId: selectedToken.id,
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
        borderColor: isMyTurn ? `${blueprint.color}88` : 'var(--border-subtle)',
      }}
    >
      {/* แถบสถานะเทิร์น & เป้าหมายที่คลิกเลือก */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.74rem' }}>
          {isSelfDead ? (
            <span style={{ color: '#FDA4AF', fontWeight: 700 }}>💀 ตัวละครของคุณสิ้นชีพแล้ว</span>
          ) : !isMyTurn ? (
            <span style={{ color: '#FB923C', display: 'flex', alignItems: 'center', gap: 4 }}>
              <ShieldAlert size={13} /> รอเทิร์น ({currentEntry?.name}) · ใช้ได้เฉพาะ Reaction
            </span>
          ) : isTargetDead ? (
            <span style={{ color: '#FDA4AF', fontWeight: 600 }}>
              💀 {selectedToken.name} สิ้นชีพแล้ว (ห้ามใช้สกิลใส่)
            </span>
          ) : selectedToken ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Crosshair size={13} color="#6EE7B7" />
              เป้า: <strong style={{ color: selectedToken.color }}>{selectedToken.icon} {selectedToken.name}</strong>
            </span>
          ) : (
            <span style={{ color: 'var(--gold)', display: 'flex', alignItems: 'center', gap: 5 }}>
              <Crosshair size={13} /> คลิกที่ตัวโทเคนบนกระดานก่อนใช้สกิล
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
          {isMyTurn &&
            !isSelfDead &&
            escapeStatuses.map((st) => (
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

      {/* แถบการ์ดสกิล 4 หมวด */}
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
          let insufficient = false;

          if (cost.type === 'energy') {
            costLabel = `⚡${cost.amount}`;
            insufficient = (myToken.energy ?? 0) < cost.amount;
          } else if (cost.type === 'burst') {
            costLabel = `${myToken.burstGauge ?? 0}%`;
            insufficient = (myToken.burstGauge ?? 0) < 100;
          } else if (cost.type === 'per_combat' || cost.type === 'short_rest') {
            const left = myToken.usesRemaining?.[ab.id] ?? cost.amount;
            costLabel = `${left}/${cost.amount}`;
            insufficient = left <= 0;
          }

          const lockedByTurn = !isMyTurn && ab.category !== 'reaction';
          const reactionSpent = !isMyTurn && ab.category === 'reaction' && Boolean(myEntry?.reactionUsed);
          const blockedByDeadTarget = isTargetDead;
          const disabled = isSelfDead || insufficient || lockedByTurn || reactionSpent || blockedByDeadTarget;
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
                opacity: disabled ? 0.34 : selectedToken ? 1 : 0.78,
                background: isBurstReady
                  ? 'linear-gradient(135deg, rgba(250,204,21,0.28), rgba(224,150,82,0.28))'
                  : 'rgba(12, 14, 22, 0.8)',
                border: `1.5px solid ${isBurstReady ? '#FACC15' : ab.vfxColor || style.border}`,
                boxShadow: isBurstReady ? '0 0 16px rgba(250, 204, 21, 0.4)' : 'none',
                color: 'var(--text-main)',
                fontFamily: 'var(--font-body)',
                minWidth: 118,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: '0.68rem' }}>
                <span style={{ color: ab.vfxColor || style.border, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  {lockedByTurn && <Lock size={10} />}
                  {isBurstReady && <Flame size={11} />}
                  {style.tag} {ab.tier}
                </span>
                <span className="font-display" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  {reactionSpent ? 'ใช้แล้ว' : costLabel}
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