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

function ReactionRoleIcon({ roleKey, size = 14, color }) {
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

  // รีเซ็ตขั้นยืนยันเมื่อมีป๊อปอัป Reaction รอบใหม่เข้ามา
  useEffect(() => {
    setConfirmAbility(null);
  }, [reactionPrompt?.id]);

  // แถบนับถอยหลัง (หยุดเวลาชั่วคราวขณะผู้เล่นเปิดหน้ายืนยันอ่านต้นทุน เพื่อไม่ให้ป๊อปอัปหายคาตา)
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

    const targetTokenId =
      confirmAbility.shape === 'self_aura'
        ? liveToken.id
        : reactionPrompt.actorTokenId || liveToken.id;

    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: liveToken.id,
      abilityId: confirmAbility.id,
      targetTokenId,
      rollMode: 'normal',
    });
    setConfirmAbility(null);
    clearReactionPrompt();
  };

  const confirmFull = confirmAbility ? resolveFullAbility(confirmAbility) : null;
  const confirmCost = confirmFull ? formatAbilityCost(confirmFull, liveToken) : null;

  return (
    <AnimatePresence>
      <motion.div
        key={reactionPrompt.id}
        initial={{ opacity: 0, y: 16, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        className="glass-panel hud-interactive"
        style={{
          position: 'relative',
          width: 'min(540px, 100%)',
          alignSelf: 'center',
          padding: '10px 12px',
          borderColor: '#FB923C',
          boxShadow: '0 0 30px rgba(251, 146, 60, 0.36)',
          overflow: 'hidden',
        }}
      >
        {/* แถบเวลานับถอยหลังด้านบนสุด */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: 3.5,
            width: `${Math.round(remainRatio * 100)}%`,
            background: 'linear-gradient(90deg, #FB923C, #FACC15)',
            transition: 'width 0.08s linear',
          }}
        />

        {confirmAbility && confirmFull && confirmCost ? (
          /* ขั้นที่ 2: แจ้งเตือนยืนยันต้นทุนพลังงานและโควต้า Reaction ก่อนร่ายจริง */
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#FDBA74', fontSize: '0.82rem', fontWeight: 700 }}>
                <AlertTriangle size={16} color="#FB923C" />
                <span>ยืนยันใช้ Reaction: {confirmFull.nameTh}</span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmAbility(null)}
                style={{ padding: '3px 7px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 3 }}
              >
                <ArrowLeft size={12} /> กลับ
              </button>
            </div>

            <div
              style={{
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(251, 146, 60, 0.14)',
                border: '1px solid rgba(251, 146, 60, 0.5)',
                display: 'grid',
                gap: 4,
              }}
            >
              <div style={{ fontSize: '0.75rem', color: '#FFFBEB', lineHeight: 1.4 }}>
                {getAbilityShortSummary(confirmFull)}
              </div>
              <div style={{ fontSize: '0.73rem', color: '#FDE68A' }}>
                จะเสีย{' '}
                <strong>
                  {confirmCost.type === 'energy'
                    ? `พลังงาน ⚡${confirmCost.amount} ช่อง (เหลือ ${confirmCost.afterEnergy}/${maxEnergy})`
                    : confirmCost.type === 'per_combat' || confirmCost.type === 'short_rest'
                      ? `โควต้าท่านี้ 1 ครั้ง (เหลือ ${Math.max(0, (confirmCost.remainingUses ?? 1) - 1)}/${confirmCost.maxUses})`
                      : 'ไม่เสียพลังงาน'}
                </strong>{' '}
                และเสียโควต้า <strong>Reaction (1/1)</strong> ของรอบนี้ — ต้องการใช้จริงหรือไม่?
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setConfirmAbility(null)}
                style={{ padding: '6px 12px', fontSize: '0.75rem', color: '#FDA4AF' }}
              >
                ยกเลิก
              </button>
              <button
                type="button"
                className="btn-gold"
                onClick={handleConfirmExecute}
                style={{
                  padding: '6px 14px',
                  fontSize: '0.76rem',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <ShieldAlert size={13} />
                {confirmAbility.shape === 'tile'
                  ? 'ยืนยัน · เปิดช่องวาร์ป'
                  : 'ยืนยันใช้ Reaction'}
              </button>
            </div>
          </div>
        ) : (
          /* ขั้นที่ 1: รายการท่า Reaction ที่พร้อมสวนกลับ */
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
              <div>
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    fontSize: '0.71rem',
                    fontWeight: 800,
                    color: '#FB923C',
                    letterSpacing: '0.04em',
                  }}
                >
                  <ShieldAlert size={13} /> REACTION WINDOW · เลือกท่าเพื่อตรวจสอบต้นทุนก่อนร่าย
                </div>
                <div style={{ fontSize: '0.84rem', fontWeight: 700, marginTop: 2, color: '#FFFBEB' }}>
                  {reactionPrompt.headline}
                </div>
              </div>

              <button
                type="button"
                className="btn-ghost"
                onClick={clearReactionPrompt}
                style={{ padding: 5, color: 'var(--text-muted)' }}
                title="ข้าม Reaction นี้"
              >
                <X size={15} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 6, marginTop: 8 }}>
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
                      gap: 10,
                      padding: '8px 11px',
                      borderRadius: 11,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      color: '#FFFBEB',
                      background: `linear-gradient(135deg, ${accent}2E 0%, rgba(16, 18, 28, 0.92) 100%)`,
                      border: `1.5px solid ${accent}`,
                      boxShadow: `0 0 12px ${accent}2E`,
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <span
                        style={{
                          width: 26,
                          height: 26,
                          borderRadius: 7,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          background: `${accent}26`,
                          border: `1px solid ${accent}88`,
                        }}
                      >
                        <ReactionRoleIcon roleKey={roleMeta.key} size={14} color={accent} />
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.82rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                          <span>{ab.nameTh}</span>
                          <span
                            style={{
                              fontSize: '0.62rem',
                              padding: '1px 5px',
                              borderRadius: 5,
                              color: '#FB923C',
                              background: 'rgba(251, 146, 60, 0.16)',
                              border: '1px solid rgba(251, 146, 60, 0.5)',
                            }}
                          >
                            Reaction
                          </span>
                        </div>
                        <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', marginTop: 2 }}>
                          {getAbilityShortSummary(fullAb)}
                        </div>
                      </div>
                    </div>

                    <span
                      className="badge-pill font-display"
                      style={{
                        flexShrink: 0,
                        fontSize: '0.72rem',
                        color: '#FACC15',
                        borderColor: 'rgba(250, 204, 21, 0.5)',
                        fontWeight: 700,
                      }}
                    >
                      <Zap size={11} /> {costMeta.shortText}
                    </span>
                  </button>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={clearReactionPrompt}
                style={{ padding: '4px 10px', fontSize: '0.72rem', color: 'var(--text-muted)' }}
              >
                ข้าม (เก็บ Reaction ไว้)
              </button>
            </div>
          </>
        )}
      </motion.div>
    </AnimatePresence>
  );
}