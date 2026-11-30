import { useEffect, useState } from 'react';
import {
  Crosshair,
  Unlock,
  Flame,
  Lock,
  ShieldAlert,
  Footprints,
  Zap,
  CheckCircle2,
  X,
  Sparkles,
} from 'lucide-react';
import { BOARD_CONFIG, getGridDistanceFt } from '@shared/gameRules.js';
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

function getTargetingHint(ability) {
  const spec = ability?.targeting || { shape: 'single' };
  const shape = spec.shape || 'single';
  const r = spec.rangeFt ?? 0;
  const rad = spec.radiusFt ?? 1;
  const dim = rad * 2 + 1;

  if (shape === 'tile') return `แตะช่องพื้นว่างในระยะ ${r} ft เพื่อวาร์ปทันที`;
  if (shape === 'circle') return `แตะช่องพื้นหรือเป้าหมายในระยะ ${r} ft เพื่อวางพื้นที่ ${dim}×${dim}`;
  if (shape === 'self_aura') return `พื้นที่รอบตัว ${dim}×${dim} (รัศมี ${rad} ft) — กดยืนยันเพื่อร่าย`;
  if (shape === 'self') return 'มีผลกับตัวเองทันที — กดยืนยันเพื่อร่าย';
  return `แตะศัตรูในกรอบระยะ ${r} ft เพื่อโจมตี`;
}

export default function ActionHotbar({ character }) {
  const [rollMode, setRollMode] = useState('normal');
  const [castCooldown, setCastCooldown] = useState(false);

  const room = useRoomStore((s) => s.room);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const tokens = useMapStore((s) => s.tokens);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const targetingAbility = useCombatStore((s) => s.targetingAbility);
  const setTargetingAbility = useCombatStore((s) => s.setTargetingAbility);
  const updateTargetingRollMode = useCombatStore((s) => s.updateTargetingRollMode);
  const clearTargeting = useCombatStore((s) => s.clearTargeting);

  // กดปุ่ม ESC เพื่อยกเลิกโหมดเล็งสกิล
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') clearTargeting();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearTargeting]);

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

  const actionUsed = Boolean(myEntry?.actionUsed);
  const reactionUsed = Boolean(myEntry?.reactionUsed);
  const maxMoveFt = Number(
    myEntry?.maxMovementFt ?? myToken.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT
  );
  const moveLeftFt = Number(myEntry?.movementLeftFt ?? maxMoveFt);

  const selectedToken = tokens.find((t) => t.id === selectedTokenId) || null;
  const isTargetDead = Boolean(selectedToken && (selectedToken.hp ?? 0) <= 0);
  const escapeStatuses = (myToken.statuses || []).filter((s) => s.escapeStat);

  const triggerCooldown = () => {
    setCastCooldown(true);
    setTimeout(() => setCastCooldown(false), 380);
  };

  const executeCast = (ability, targetId, targetTile = null) => {
    triggerCooldown();
    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: myToken.id,
      abilityId: ability.id,
      targetTokenId: targetId,
      targetTile,
      rollMode,
    });
    clearTargeting();
  };

  const handleSkillClick = (ability) => {
    if (castCooldown) return;
    if (isSelfDead) {
      useRoomStore.getState().setError('ตัวละครของคุณสิ้นชีพแล้ว ไม่สามารถออกแอ็กชันได้');
      return;
    }

    const isReaction = ability.category === 'reaction';
    if (isReaction) {
      if (reactionUsed) {
        useRoomStore.getState().setError('ใช้ Reaction ในรอบนี้ไปแล้ว (รีเซ็ตเมื่อถึงเทิร์นหน้า)');
        return;
      }
    } else {
      if (!isMyTurn) {
        useRoomStore.getState().setError('ยังไม่ถึงเทิร์นของคุณ (นอกเทิร์นใช้ได้เฉพาะท่า Reaction)');
        return;
      }
      if (actionUsed) {
        useRoomStore
          .getState()
          .setError('ใช้ Main Action ในเทิร์นนี้ไปแล้ว! กรุณาเดินต่อให้ครบระยะ หรือกด "จบเทิร์น"');
        return;
      }
    }

    const shape = ability.targeting?.shape || 'single';
    const isAlreadyArmed = targetingAbility?.ability?.id === ability.id;

    // หากกดซ้ำที่ท่าเดิม: ท่ารอบตัว/ตัวเองให้ร่ายทันที ส่วนท่าเล็งเป้าให้ยกเลิก
    if (isAlreadyArmed) {
      if (shape === 'self' || shape === 'self_aura') {
        executeCast(ability, myToken.id);
      } else {
        clearTargeting();
      }
      return;
    }

    // เข้าสู่โหมดเล็งสกิลบนกระดาน (ไฮไลต์ระยะ / ช่องวาร์ป / วง AoE ทันที)
    setTargetingAbility({
      ability,
      casterTokenId: myToken.id,
      rollMode,
    });
  };

  // เช็กว่าสกิลที่กำลังเล็งสามารถกดปุ่ม "ยืนยันร่าย" จากแถบได้ทันทีหรือไม่
  const armedAbility = targetingAbility?.ability || null;
  const armedShape = armedAbility?.targeting?.shape || '';
  const armedRange = armedAbility?.targeting?.rangeFt ?? 0;

  let canQuickConfirm = false;
  let quickConfirmLabel = '';

  if (armedAbility) {
    if (armedShape === 'self' || armedShape === 'self_aura') {
      canQuickConfirm = true;
      quickConfirmLabel = `ยืนยันร่าย ${armedAbility.nameTh}`;
    } else if (
      ['single', 'chain', 'circle'].includes(armedShape) &&
      selectedToken &&
      !isTargetDead
    ) {
      const dist = getGridDistanceFt(myToken.col, myToken.row, selectedToken.col, selectedToken.row);
      const validSide =
        armedAbility.targeting?.affects !== 'enemies' || selectedToken.role !== myToken.role;
      const inRange = armedRange <= 0 || selectedToken.id === myToken.id || dist <= armedRange;
      if (validSide && inRange) {
        canQuickConfirm = true;
        quickConfirmLabel = `ร่ายใส่ ${selectedToken.icon} ${selectedToken.name}`;
      }
    }
  }

  const handleQuickConfirm = () => {
    if (!armedAbility || !canQuickConfirm) return;
    if (armedShape === 'self' || armedShape === 'self_aura') {
      executeCast(armedAbility, myToken.id);
    } else if (armedShape === 'circle' && selectedToken) {
      executeCast(armedAbility, selectedToken.id, {
        col: selectedToken.col,
        row: selectedToken.row,
      });
    } else if (selectedToken) {
      executeCast(armedAbility, selectedToken.id);
    }
  };

  const handleCycleRollMode = () => {
    const next = rollMode === 'normal' ? 'avs' : rollMode === 'avs' ? 'dis' : 'normal';
    setRollMode(next);
    updateTargetingRollMode(next);
  };

  return (
    <div
      className="glass-panel hud-interactive"
      style={{
        padding: '7px 10px',
        display: 'grid',
        gap: 6,
        maxWidth: '100%',
        borderColor: armedAbility
          ? armedAbility.vfxColor || '#FACC15'
          : isMyTurn
            ? `${blueprint.color}88`
            : 'var(--border-subtle)',
      }}
    >
      {/* แถบโหมดเล็งสกิล (แสดงเมื่อกดเลือกท่าแล้ว) */}
      {armedAbility && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 8,
            flexWrap: 'wrap',
            padding: '6px 9px',
            borderRadius: 10,
            background: `${armedAbility.vfxColor || '#F2C679'}1E`,
            border: `1px solid ${armedAbility.vfxColor || '#F2C679'}77`,
            fontSize: '0.75rem',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <Crosshair size={14} color={armedAbility.vfxColor || '#FACC15'} />
            <strong style={{ color: armedAbility.vfxColor || '#FACC15' }}>
              เล็ง [{armedAbility.nameTh}]:
            </strong>
            <span style={{ color: 'var(--text-main)' }}>{getTargetingHint(armedAbility)}</span>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
            {canQuickConfirm && (
              <button
                type="button"
                className="btn-gold"
                disabled={castCooldown}
                onClick={handleQuickConfirm}
                style={{
                  padding: '5px 10px',
                  fontSize: '0.74rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Sparkles size={12} /> {quickConfirmLabel}
              </button>
            )}
            <button
              type="button"
              className="btn-ghost"
              onClick={clearTargeting}
              style={{
                padding: '4px 8px',
                fontSize: '0.73rem',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
                color: '#FDA4AF',
              }}
            >
              <X size={13} /> ยกเลิก
            </button>
          </div>
        </div>
      )}

      {/* แถบไฟสถานะ Action Economy (1 Action + 1 Reaction + ระยะเดินคงเหลือ) */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 6,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          {isMyTurn && (
            <>
              <span
                className="badge-pill"
                style={{
                  padding: '3px 8px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: actionUsed ? 'var(--text-muted)' : '#FACC15',
                  borderColor: actionUsed ? 'var(--border-subtle)' : 'rgba(250, 204, 21, 0.55)',
                  background: actionUsed ? 'rgba(255,255,255,0.03)' : 'rgba(250, 204, 21, 0.14)',
                }}
              >
                {actionUsed ? <CheckCircle2 size={11} /> : <Zap size={11} />}
                Action {actionUsed ? '0/1' : '1/1'}
              </span>

              <span
                className="badge-pill"
                style={{
                  padding: '3px 8px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  color: moveLeftFt > 0 ? '#6EE7B7' : 'var(--text-muted)',
                  borderColor: moveLeftFt > 0 ? 'rgba(110, 231, 183, 0.45)' : 'var(--border-subtle)',
                  background: moveLeftFt > 0 ? 'rgba(110, 231, 183, 0.12)' : 'rgba(255,255,255,0.03)',
                }}
              >
                <Footprints size={11} /> เดิน {moveLeftFt}/{maxMoveFt} ft
              </span>
            </>
          )}

          <span
            className="badge-pill"
            style={{
              padding: '3px 8px',
              fontSize: '0.7rem',
              fontWeight: 700,
              color: reactionUsed ? 'var(--text-muted)' : '#FB923C',
              borderColor: reactionUsed ? 'var(--border-subtle)' : 'rgba(251, 146, 60, 0.5)',
              background: reactionUsed ? 'rgba(255,255,255,0.03)' : 'rgba(251, 146, 60, 0.14)',
            }}
          >
            <ShieldAlert size={11} /> Reaction {reactionUsed ? '0/1' : '1/1'}
          </span>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.73rem' }}>
          {isSelfDead ? (
            <span style={{ color: '#FDA4AF', fontWeight: 700 }}>💀 สิ้นชีพ</span>
          ) : !isMyTurn ? (
            <span style={{ color: '#FB923C' }}>รอคิว ({currentEntry?.name})</span>
          ) : actionUsed ? (
            <span style={{ color: '#FACC15', fontWeight: 600 }}>ใช้ Action แล้ว · กดจบเทิร์นได้เลย</span>
          ) : selectedToken && !isTargetDead ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
              <Crosshair size={12} color="#6EE7B7" />
              <strong style={{ color: selectedToken.color }}>
                {selectedToken.icon} {selectedToken.name}
              </strong>
            </span>
          ) : (
            <span style={{ color: 'var(--gold)', display: 'flex', alignItems: 'center', gap: 4 }}>
              <Crosshair size={12} /> แตะสกิลเพื่อเปิดกรอบเล็งบนกระดาน
            </span>
          )}

          {isMyTurn &&
            !isSelfDead &&
            !actionUsed &&
            escapeStatuses.map((st) => (
              <button
                key={st.id}
                type="button"
                className="btn-gold"
                disabled={castCooldown}
                onClick={() => {
                  clearTargeting();
                  triggerCooldown();
                  socketActions.escapeStatus({
                    roomCode: room.code,
                    tokenId: myToken.id,
                    statusId: st.id,
                  });
                }}
                style={{ padding: '4px 8px', fontSize: '0.72rem', display: 'flex', alignItems: 'center', gap: 4 }}
              >
                <Unlock size={12} /> สลัด {st.icon}
              </button>
            ))}

          <button
            type="button"
            className="btn-ghost"
            onClick={handleCycleRollMode}
            style={{
              padding: '3px 8px',
              fontSize: '0.71rem',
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
            {rollMode === 'normal' ? 'ปกติ' : rollMode.toUpperCase()}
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
          const isReaction = ab.category === 'reaction';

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

          const lockedByTurn = !isReaction && !isMyTurn;
          const spentSlot = isReaction ? reactionUsed : actionUsed;
          const disabled = castCooldown || isSelfDead || insufficient || lockedByTurn || spentSlot;
          const isArmed = armedAbility?.id === ab.id;
          const isBurstReady = cost.type === 'burst' && !disabled;

          return (
            <button
              key={ab.id}
              type="button"
              disabled={disabled}
              onClick={() => handleSkillClick(ab)}
              title={ab.desc}
              style={{
                flexShrink: 0,
                padding: '7px 10px',
                borderRadius: 11,
                textAlign: 'left',
                cursor: disabled ? 'not-allowed' : 'pointer',
                opacity: disabled ? 0.32 : 1,
                background: isArmed
                  ? `${ab.vfxColor || style.border}36`
                  : isBurstReady
                    ? 'linear-gradient(135deg, rgba(250,204,21,0.28), rgba(224,150,82,0.28))'
                    : 'rgba(12, 14, 22, 0.8)',
                border: `1.5px solid ${
                  isArmed ? '#FFFBEB' : isBurstReady ? '#FACC15' : ab.vfxColor || style.border
                }`,
                boxShadow: isArmed
                  ? `0 0 18px ${ab.vfxColor || style.border}`
                  : isBurstReady
                    ? '0 0 16px rgba(250, 204, 21, 0.4)'
                    : 'none',
                color: 'var(--text-main)',
                fontFamily: 'var(--font-body)',
                minWidth: 118,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, fontSize: '0.68rem' }}>
                <span style={{ color: ab.vfxColor || style.border, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                  {(lockedByTurn || spentSlot) && <Lock size={10} />}
                  {isBurstReady && <Flame size={11} />}
                  {style.tag} {ab.tier}
                </span>
                <span className="font-display" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                  {spentSlot ? 'ใช้แล้ว' : costLabel}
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