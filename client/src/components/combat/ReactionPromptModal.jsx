import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ShieldAlert,
  Zap,
  X,
  Sparkles,
  AlertTriangle,
  Swords,
  Shield,
  Heart,
  Lock,
  Wind,
  Flame,
  ArrowLeft,
} from 'lucide-react';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import {
  formatAbilityCost,
  getAbilityRoleMeta,
  getAbilityShortSummary,
} from '../../utils/abilityMeta.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

function ReactionRoleIcon({ roleKey, size = 13, color }) {
  switch (roleKey) {
    case 'shield':
      return <Shield size={size} color={color} />;
    case 'heal':
      return <Heart size={size} color={color} />;
    case 'buff':
      return <Sparkles size={size} color={color} />;
    case 'control':
      return <Lock size={size} color={color} />;
    case 'mobility':
      return <Wind size={size} color={color} />;
    case 'burst':
      return <Flame size={size} color={color} />;
    case 'attack':
    default:
      return <Swords size={size} color={color} />;
  }
}

export default function ReactionPromptModal({ myCharacterId, myTokenId }) {
  const room = useRoomStore((s) => s.room);
  const tokens = useMapStore((s) => s.tokens);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const clearReactionPrompt = useCombatStore((s) => s.clearReactionPrompt);
  const setTargetingAbility = useCombatStore((s) => s.setTargetingAbility);

  const [remainRatio, setRemainRatio] = useState(1);
  const [confirmAbility, setConfirmAbility] = useState(null);

  useEffect(() => {
    setConfirmAbility(null);
  }, [reactionPrompt?.id]);

  // หยุดนับถอยหลังชั่วคราวขณะผู้เล่นเปิดหน้ายืนยันต้นทุน
  useEffect(() => {
    if (!reactionPrompt) {
      setRemainRatio(1);
      return;
    }
    if (confirmAbility) return;

    const duration = reactionPrompt.durationMs || 9500;
    const startAt = reactionPrompt.receivedAt || Date.now();

    const timer = setInterval(() => {
      const elapsed = Date.now() - startAt;
      const ratio = Math.max(0, 1 - elapsed / duration);
      setRemainRatio(ratio);
      if (ratio <= 0) {
        clearInterval(timer);
        clearReactionPrompt();
      }
    }, 80);

    return () => clearInterval(timer);
  }, [reactionPrompt, confirmAbility, clearReactionPrompt]);

  if (combatPhase !== 'active' || !reactionPrompt || !myCharacterId || !room?.code) {
    return null;
  }

  const candidate = (reactionPrompt.candidates || []).find(
    (c) => c.characterId === myCharacterId
  );
  if (!candidate || !candidate.abilities?.length) return null;

  const liveToken = tokens.find((t) => t.id === (myTokenId || candidate.tokenId));
  const myEntry = order.find((o) => o.tokenId === liveToken?.id);
  if (!liveToken || (liveToken.hp ?? 0) <= 0 || myEntry?.reactionUsed) {
    return null;
  }

  const blueprint = getCharacterBlueprint(myCharacterId);
  const maxEnergy = Math.max(1, Number(liveToken.maxEnergy ?? blueprint?.resource?.max ?? 6));

  const resolveFullAbility = (abSummary) =>
    blueprint?.abilities?.find((a) => a.id === abSummary.id) || abSummary;

  const resolveReactionTarget = (abSummary, fullAbility) => {
    const shape = abSummary.shape || fullAbility?.targeting?.shape || 'single';
    const affects = abSummary.affects || fullAbility?.targeting?.affects || 'enemies';

    if (shape === 'self_aura' || shape === 'self') {
      return { tokenId: liveToken.id, name: liveToken.name };
    }
    if (affects === 'allies') {
      return {
        tokenId: reactionPrompt.targetTokenId || liveToken.id,
        name: reactionPrompt.targetName || liveToken.name,
      };
    }
    return {
      tokenId: reactionPrompt.actorTokenId || liveToken.id,
      name: reactionPrompt.actorName || 'ศัตรู',
    };
  };

  const handleConfirmExecute = () => {
    if (!confirmAbility) return;
    const fullAbility = resolveFullAbility(confirmAbility);

    if (confirmAbility.shape === 'tile') {
      setTargetingAbility({
        ability: fullAbility,
        casterTokenId: liveToken.id,
        rollMode: 'normal',
      });
      setConfirmAbility(null);
      clearReactionPrompt();
      return;
    }

    const targetInfo = resolveReactionTarget(confirmAbility, fullAbility);

    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: liveToken.id,
      abilityId: confirmAbility.id,
      targetTokenId: targetInfo.tokenId,
      rollMode: 'normal',
    });
    setConfirmAbility(null);
    clearReactionPrompt();
  };

  const confirmFull = confirmAbility ? resolveFullAbility(confirmAbility) : null;
  const confirmCost = confirmFull ? formatAbilityCost(confirmFull, liveToken) : null;
  const confirmTarget =
    confirmAbility && confirmFull ? resolveReactionTarget(confirmAbility, confirmFull) : null;

  return (
    <AnimatePresence>
      <motion.div
        key={reactionPrompt.id}
        initial={{ opacity: 0, x: -16, y: 10, scale: 0.96 }}
        animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
        exit={{ opacity: 0, x: -12, y: 8, scale: 0.96 }}
        className="glass-panel hud-interactive"
        style={{
          position: 'relative',
          width: 'min(324px, 100%)',
          alignSelf: 'flex-start',
          padding: '8px 10px',
          borderRadius: 13,
          borderColor: 'rgba(251, 146, 60, 0.85)',
          boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5), 0 0 18px rgba(251, 146, 60, 0.25)',
          overflow: 'hidden',
        }}
      >
        {/* แถบเวลานับถอยหลังบางๆ ด้านบน */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: 2.5,
            width: `${Math.round(remainRatio * 100)}%`,
            background: 'linear-gradient(90deg, #FB923C, #FACC15)',
            transition: 'width 0.08s linear',
          }}
        />

        {confirmAbility && confirmFull && confirmCost ? (
          /* ขั้นที่ 2: ยืนยันต้นทุนพลังงาน เป้าหมาย และโควต้า Reaction */
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#FDBA74', fontSize: '0.74rem', fontWeight: 700, minWidth: 0 }}>
                <AlertTriangle size={13} color="#FB923C" style={{ flexShrink: 0 }} />
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  ยืนยัน: {confirmFull.nameTh}
                </span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmAbility(null)}
                style={{ padding: '2px 6px', fontSize: '0.67rem', display: 'inline-flex', alignItems: 'center', gap: 3, flexShrink: 0 }}
              >
                <ArrowLeft size={11} /> กลับ
              </button>
            </div>

            <div
              style={{
                padding: '6px 8px',
                borderRadius: 8,
                background: 'rgba(251, 146, 60, 0.14)',
                border: '1px solid rgba(251, 146, 60, 0.45)',
                display: 'grid',
                gap: 3,
              }}
            >
              {confirmAbility.shape !== 'tile' && confirmTarget && (
                <div style={{ fontSize: '0.69rem', color: '#6EE7B7', fontWeight: 700 }}>
                  เป้าหมาย: {confirmTarget.name}
                </div>
              )}
              <div style={{ fontSize: '0.69rem', color: '#FFFBEB', lineHeight: 1.35 }}>
                {getAbilityShortSummary(confirmFull)}
              </div>
              <div style={{ fontSize: '0.68rem', color: '#FDE68A', lineHeight: 1.35 }}>
                เสีย{' '}
                <strong>
                  {confirmCost.type === 'energy'
                    ? `⚡${confirmCost.amount} (เหลือ ${confirmCost.afterEnergy}/${maxEnergy})`
                    : confirmCost.type === 'per_combat' || confirmCost.type === 'short_rest'
                      ? `โควต้า 1 ครั้ง (เหลือ ${Math.max(0, (confirmCost.remainingUses ?? 1) - 1)}/${confirmCost.maxUses})`
                      : 'ฟรี'}
                </strong>{' '}
                + <strong>Reaction (1/1)</strong>
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 5 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmAbility(null)}
                style={{ padding: '4px 9px', fontSize: '0.7rem', color: '#FDA4AF' }}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn-gold"
                onClick={handleConfirmExecute}
                style={{
                  padding: '4px 10px',
                  fontSize: '0.71rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <ShieldAlert size={12} />
                {confirmAbility.shape === 'tile' ? 'เลือกช่องวาร์ป' : 'ยืนยันใช้'}
              </button>
            </div>
          </div>
        ) : (
          /* ขั้นที่ 1: รายการท่า Reaction แบบกะทัดรัดชิดมุมล่างซ้าย */
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    fontSize: '0.64rem',
                    fontWeight: 800,
                    color: '#FB923C',
                    letterSpacing: '0.04em',
                  }}
                >
                  <ShieldAlert size={11} /> REACTION
                </div>
                <div
                  style={{
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    marginTop: 1,
                    color: '#FFFBEB',
                    lineHeight: 1.3,
                  }}
                >
                  {reactionPrompt.headline}
                </div>
              </div>

              <button
                type="button"
                className="btn-ghost"
                onClick={clearReactionPrompt}
                style={{ padding: 3, color: 'var(--text-muted)', flexShrink: 0 }}
                title="ข้าม Reaction นี้"
              >
                <X size={13} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 5, marginTop: 6 }}>
              {candidate.abilities.map((ab) => {
                const fullAb = resolveFullAbility(ab);
                const roleMeta = getAbilityRoleMeta(fullAb);
                const costMeta = formatAbilityCost(fullAb, liveToken);
                const accent = ab.vfxColor || roleMeta.color || '#FB923C';

                return (
                  <button
                    key={ab.id}
                    type="button"
                    onClick={() => setConfirmAbility(ab)}
                    style={{
                      width: '100%',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 7,
                      padding: '6px 8px',
                      borderRadius: 9,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      color: '#FFFBEB',
                      background: `linear-gradient(135deg, ${accent}2B 0%, rgba(14, 16, 26, 0.94) 100%)`,
                      border: `1px solid ${accent}CC`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                      <span
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 6,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          background: `${accent}24`,
                          border: `1px solid ${accent}80`,
                        }}
                      >
                        <ReactionRoleIcon roleKey={roleMeta.key} size={12} color={accent} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {ab.nameTh}
                        </div>
                        <div
                          style={{
                            fontSize: '0.65rem',
                            color: 'var(--text-muted)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {getAbilityShortSummary(fullAb)}
                        </div>
                      </div>
                    </div>

                    <span
                      className="badge-pill font-display"
                      style={{
                        flexShrink: 0,
                        padding: '2px 6px',
                        fontSize: '0.66rem',
                        color: '#FACC15',
                        borderColor: 'rgba(250, 204, 21, 0.45)',
                        fontWeight: 700,
                      }}
                    >
                      <Zap size={10} /> {costMeta.shortText}
                    </span>
                  </button>
                );
              })}
            </div>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}