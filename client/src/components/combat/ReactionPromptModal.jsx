import { useEffect, useMemo, useState } from 'react';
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
  FastForward,
  Clock,
} from 'lucide-react';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import { getTokenDistanceFt } from '@shared/gameRules.js';
import { getDisplayTokenName } from '@shared/tokenForge.js';
import {
  formatAbilityCost,
  getAbilityRoleMeta,
  getAbilityShortSummary,
} from '../../utils/abilityMeta.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore, applyVfxOverrides } from '../../store/useMapStore.js';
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

export default function ReactionPromptModal({ myCharacterId, myTokenId, isGM: isGMProp }) {
  const sessionMode = useAuthStore((s) => s.session?.mode);
  const isGM = isGMProp ?? sessionMode === 'gm';

  const room = useRoomStore((s) => s.room);
  const rawTokens = useMapStore((s) => s.tokens);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const targetingAbility = useCombatStore((s) => s.targetingAbility);
  const clearReactionPrompt = useCombatStore((s) => s.clearReactionPrompt);
  const setTargetingAbility = useCombatStore((s) => s.setTargetingAbility);
  const clearTargeting = useCombatStore((s) => s.clearTargeting);

  const tokens = useMemo(
    () => applyVfxOverrides(rawTokens, vfxOverrides),
    [rawTokens, vfxOverrides]
  );

  const [remainMs, setRemainMs] = useState(0);
  const [confirmAbility, setConfirmAbility] = useState(null);

  useEffect(() => {
    setConfirmAbility(null);
  }, [reactionPrompt?.id]);

  // นับถอยหลังตามเวลาจริงของเซิร์ฟเวอร์เสมอ (ไม่หยุดหลอกตอนเปิดหน้ายืนยัน)
  useEffect(() => {
    if (!reactionPrompt) {
      setRemainMs(0);
      return;
    }

    const duration = reactionPrompt.durationMs || 9500;
    const startAt = reactionPrompt.receivedAt || Date.now();
    const autoClearGrace = reactionPrompt.pendingAttack ? 350 : 0;

    const tick = () => {
      const elapsed = Date.now() - startAt;
      const left = Math.max(0, duration - elapsed);
      setRemainMs(left);
      if (elapsed >= duration + autoClearGrace) {
        clearReactionPrompt(reactionPrompt.id);
      }
    };

    tick();
    const timer = setInterval(tick, 80);
    return () => clearInterval(timer);
  }, [reactionPrompt, clearReactionPrompt]);

  const durationMs = reactionPrompt?.durationMs || 9500;
  const remainRatio = Math.max(0, Math.min(1, remainMs / durationMs));
  const remainSec = (remainMs / 1000).toFixed(1);

  const hasAttackTotal =
    reactionPrompt?.attackTotal !== null && reactionPrompt?.attackTotal !== undefined;

  const isActivePrompt = Boolean(combatPhase === 'active' && reactionPrompt && room?.code);

  // ==================== โหมด GM: แสดงสถานะรอ Reaction + ปุ่มปล่อยโจมตีทันที ====================
  if (isGM) {
    const showGmBanner = Boolean(isActivePrompt && reactionPrompt.pendingAttack);
    const waitingNames = (reactionPrompt?.candidates || []).map((c) => c.name).join(', ');

    return (
      <AnimatePresence>
        {showGmBanner && (
          <motion.div
            key={`gm-${reactionPrompt.id}`}
            initial={{ opacity: 0, y: 10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.96 }}
            className="glass-panel hud-interactive"
            style={{
              position: 'relative',
              width: 'min(420px, 100%)',
              alignSelf: 'center',
              padding: '9px 11px',
              borderRadius: 13,
              borderColor: 'rgba(251, 146, 60, 0.85)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.52), 0 0 18px rgba(251, 146, 60, 0.22)',
              overflow: 'hidden',
            }}
          >
            <div
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                height: 3,
                width: `${Math.round(remainRatio * 100)}%`,
                background: 'linear-gradient(90deg, #FB923C, #FACC15)',
                transition: 'width 0.08s linear',
              }}
            />

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'grid', gap: 3, minWidth: 0, flex: '1 1 200px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.67rem', fontWeight: 800, color: '#FB923C' }}>
                    <ShieldAlert size={12} /> รอ REACTION ผู้เล่น
                  </span>
                  <span className="font-display" style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: '0.69rem', fontWeight: 700, color: '#FDE68A' }}>
                    <Clock size={11} /> {remainSec}s
                  </span>
                  {hasAttackTotal && (
                    <span
                      className="badge-pill font-display"
                      style={{
                        padding: '1px 7px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: '#FFFBEB',
                        borderColor: 'rgba(251, 113, 133, 0.7)',
                        background: 'rgba(225, 29, 72, 0.28)',
                      }}
                    >
                      ⚔️ แต้มโจมตี {reactionPrompt.attackTotal}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '0.74rem', color: '#FFFBEB', lineHeight: 1.35, whiteSpace: 'normal' }}>
                  {reactionPrompt.actorIcon} <strong>{reactionPrompt.actorName}</strong> กำลังง้างมือโจมตี
                  {reactionPrompt.targetName ? ` ${reactionPrompt.targetName}` : ''}
                </div>

                {waitingNames && (
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', lineHeight: 1.35, whiteSpace: 'normal' }}>
                    รอตัดสินใจ: <strong style={{ color: '#FDBA74' }}>{waitingNames}</strong>
                  </div>
                )}
              </div>

              <button
                type="button"
                className="btn-gold"
                onClick={() => {
                  socketActions.passReaction({
                    roomCode: room.code,
                    promptId: reactionPrompt.id,
                    forceResolve: true,
                  });
                  clearReactionPrompt(reactionPrompt.id);
                }}
                style={{
                  minHeight: 38,
                  padding: '6px 11px',
                  fontSize: '0.73rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  flexShrink: 0,
                }}
                title="ปิดหน้าต่าง Reaction และให้มอนสเตอร์โจมตีทันที"
              >
                <FastForward size={13} /> ปล่อยโจมตีทันที
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  // ==================== โหมดผู้เล่น ====================
  const candidate = isActivePrompt && myCharacterId
    ? (reactionPrompt.candidates || []).find((c) => c.characterId === myCharacterId) || null
    : null;
  const liveToken = candidate
    ? tokens.find((t) => t.id === (myTokenId || candidate.tokenId)) || null
    : null;
  const myEntry = liveToken ? order.find((o) => o.tokenId === liveToken.id) || null : null;
  const isVisible = Boolean(
    candidate &&
      candidate.abilities?.length &&
      liveToken &&
      (liveToken.hp ?? 0) > 0 &&
      !myEntry?.reactionUsed
  );

  const blueprint = myCharacterId ? getCharacterBlueprint(myCharacterId) : null;
  const maxEnergy = Math.max(1, Number(liveToken?.maxEnergy ?? blueprint?.resource?.max ?? 6));

  const isPickingReactionTile = Boolean(
    isVisible &&
      targetingAbility &&
      targetingAbility.casterTokenId === liveToken?.id &&
      targetingAbility.ability?.category === 'reaction' &&
      targetingAbility.ability?.targeting?.shape === 'tile'
  );

  const actorToken = reactionPrompt?.actorTokenId
    ? tokens.find((t) => t.id === reactionPrompt.actorTokenId) || null
    : null;
  const displayActorName = actorToken
    ? getDisplayTokenName(actorToken, false)
    : reactionPrompt?.actorName || 'ศัตรู';

  const resolveFullAbility = (abSummary) =>
    blueprint?.abilities?.find((a) => a.id === abSummary.id) || abSummary;

  const resolveReactionTarget = (abSummary, fullAbility) => {
    const shape = abSummary.shape || fullAbility?.targeting?.shape || 'single';
    const affects = abSummary.affects || fullAbility?.targeting?.affects || 'enemies';
    const rangeFt = Number(fullAbility?.targeting?.rangeFt ?? 0);

    if (shape === 'self_aura' || shape === 'self') {
      return { tokenId: liveToken.id, name: liveToken.name };
    }

    if (affects === 'allies') {
      const preferredId = candidate?.suggestedTargetId || reactionPrompt.targetTokenId || liveToken.id;
      const preferredTok = tokens.find((t) => t.id === preferredId && (t.hp ?? 0) > 0) || null;
      if (
        preferredTok &&
        preferredTok.role === liveToken.role &&
        (rangeFt <= 0 || getTokenDistanceFt(liveToken, preferredTok) <= rangeFt)
      ) {
        return { tokenId: preferredTok.id, name: preferredTok.name };
      }
      // หากเป้าหมายแรกใน AoE อยู่นอกระยะ ให้หาเพื่อนร่วมทีมในระยะที่ใกล้ที่สุดแทน
      const fallbackAlly = tokens
        .filter(
          (t) =>
            t.role === liveToken.role &&
            (t.hp ?? 0) > 0 &&
            (rangeFt <= 0 || getTokenDistanceFt(liveToken, t) <= rangeFt)
        )
        .sort((a, b) => getTokenDistanceFt(liveToken, a) - getTokenDistanceFt(liveToken, b))[0];

      const chosen = fallbackAlly || liveToken;
      return { tokenId: chosen.id, name: chosen.name };
    }

    return {
      tokenId: reactionPrompt.actorTokenId || liveToken.id,
      name: displayActorName,
    };
  };

  const handlePassReaction = () => {
    if (isPickingReactionTile) {
      clearTargeting();
    }
    if (reactionPrompt?.pendingAttack && room?.code && liveToken?.id) {
      socketActions.passReaction({
        roomCode: room.code,
        promptId: reactionPrompt.id,
        tokenId: liveToken.id,
      });
    }
    setConfirmAbility(null);
    clearReactionPrompt(reactionPrompt?.id);
  };

  const handleConfirmExecute = () => {
    if (!confirmAbility || !liveToken || !room?.code) return;
    const fullAbility = resolveFullAbility(confirmAbility);

    if (confirmAbility.shape === 'tile') {
      setTargetingAbility({
        ability: fullAbility,
        casterTokenId: liveToken.id,
        rollMode: 'normal',
        fromReactionPromptId: reactionPrompt.id,
      });
      setConfirmAbility(null);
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
    clearReactionPrompt(reactionPrompt.id);
  };

  const confirmFull = confirmAbility ? resolveFullAbility(confirmAbility) : null;
  const confirmCost = confirmFull && liveToken ? formatAbilityCost(confirmFull, liveToken) : null;
  const confirmTarget =
    confirmAbility && confirmFull && liveToken
      ? resolveReactionTarget(confirmAbility, confirmFull)
      : null;

  const displayHeadline = reactionPrompt
    ? reactionPrompt.trigger === 'ON_ENEMY_ATTACK'
      ? `${reactionPrompt.actorIcon || '🐉'} ${displayActorName} กำลังจู่โจม${reactionPrompt.targetName ? ` ${reactionPrompt.targetName}` : ''}!`
      : `${reactionPrompt.actorIcon || '🐉'} เข้าสู่เทิร์นของ ${displayActorName} — จังหวะชิงลงมือ Reaction!`
    : '';

  return (
    <AnimatePresence>
      {isVisible && (
        <motion.div
          key={reactionPrompt.id}
          initial={{ opacity: 0, x: -14, y: 10, scale: 0.96 }}
          animate={{ opacity: 1, x: 0, y: 0, scale: 1 }}
          exit={{ opacity: 0, x: -12, y: 8, scale: 0.96 }}
          className="glass-panel hud-interactive"
          style={{
            position: 'relative',
            width: isPickingReactionTile ? 'min(360px, 100%)' : 'min(368px, 100%)',
            alignSelf: 'flex-start',
            padding: isPickingReactionTile ? '7px 10px' : '9px 11px',
            borderRadius: 13,
            borderColor: isPickingReactionTile ? '#CFF0FE' : 'rgba(251, 146, 60, 0.88)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.54), 0 0 18px rgba(251, 146, 60, 0.25)',
            overflow: 'hidden',
          }}
        >
          {/* แถบเวลานับถอยหลังจริงด้านบน */}
          <div
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              height: 3,
              width: `${Math.round(remainRatio * 100)}%`,
              background: remainRatio < 0.3
                ? 'linear-gradient(90deg, #FB7185, #FACC15)'
                : 'linear-gradient(90deg, #FB923C, #FACC15)',
              transition: 'width 0.08s linear',
            }}
          />

          {isPickingReactionTile ? (
            /* แถบย่อระหว่างเลือกช่องวาร์ป (Blink Step) เพื่อไม่บังกระดานบนมือถือแต่ยังเห็นเวลานับถอยหลัง */
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, fontSize: '0.74rem', color: '#CFF0FE', fontWeight: 700 }}>
                <Wind size={14} color="#CFF0FE" style={{ flexShrink: 0 }} />
                <span style={{ whiteSpace: 'normal', lineHeight: 1.3 }}>
                  แตะช่องพื้นสว่างเพื่อวาร์ป ({remainSec}s)
                </span>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => clearTargeting()}
                style={{ minHeight: 34, padding: '4px 9px', fontSize: '0.71rem', color: '#FDE68A', flexShrink: 0 }}
              >
                กลับ
              </button>
            </div>
          ) : confirmAbility && confirmFull && confirmCost ? (
            /* ขั้นที่ 2: ยืนยันต้นทุนพลังงาน เป้าหมาย และโควต้า Reaction */
            <div style={{ display: 'grid', gap: 7 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, color: '#FDBA74', fontSize: '0.76rem', fontWeight: 700, minWidth: 0 }}>
                  <AlertTriangle size={14} color="#FB923C" style={{ flexShrink: 0 }} />
                  <span style={{ whiteSpace: 'normal', lineHeight: 1.3 }}>
                    ยืนยัน: {confirmFull.nameTh}
                  </span>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                  <span className="font-display" style={{ fontSize: '0.7rem', fontWeight: 700, color: remainRatio < 0.3 ? '#FDA4AF' : '#FDE68A' }}>
                    {remainSec}s
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setConfirmAbility(null)}
                    style={{ minHeight: 32, padding: '3px 8px', fontSize: '0.7rem', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                  >
                    <ArrowLeft size={12} /> กลับ
                  </button>
                </div>
              </div>

              <div
                style={{
                  padding: '7px 9px',
                  borderRadius: 9,
                  background: 'rgba(251, 146, 60, 0.14)',
                  border: '1px solid rgba(251, 146, 60, 0.45)',
                  display: 'grid',
                  gap: 4,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                  {confirmAbility.shape !== 'tile' && confirmTarget && (
                    <span style={{ fontSize: '0.71rem', color: '#6EE7B7', fontWeight: 700 }}>
                      เป้าหมาย: {confirmTarget.name}
                    </span>
                  )}
                  {hasAttackTotal && (
                    <span
                      className="badge-pill font-display"
                      style={{
                        padding: '1px 7px',
                        fontSize: '0.67rem',
                        fontWeight: 800,
                        color: '#FFFBEB',
                        borderColor: 'rgba(251, 113, 133, 0.65)',
                        background: 'rgba(225, 29, 72, 0.28)',
                      }}
                    >
                      ⚔️ แต้มโจมตี {reactionPrompt.attackTotal}
                    </span>
                  )}
                </div>

                <div style={{ fontSize: '0.71rem', color: '#FFFBEB', lineHeight: 1.4, whiteSpace: 'normal' }}>
                  {getAbilityShortSummary(confirmFull)}
                </div>
                <div style={{ fontSize: '0.7rem', color: '#FDE68A', lineHeight: 1.35, whiteSpace: 'normal' }}>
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

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setConfirmAbility(null)}
                  style={{ minHeight: 36, padding: '5px 11px', fontSize: '0.73rem', color: '#FDA4AF' }}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={handleConfirmExecute}
                  style={{
                    minHeight: 36,
                    padding: '5px 12px',
                    fontSize: '0.74rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <ShieldAlert size={13} />
                  {confirmAbility.shape === 'tile' ? 'เลือกช่องวาร์ป' : 'ยืนยันใช้'}
                </button>
              </div>
            </div>
          ) : (
            /* ขั้นที่ 1: รายการท่า Reaction (รองรับข้อความเต็มไม่ตัดหาง + ปุ่มข้ามแจ้งเซิร์ฟเวอร์) */
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        fontSize: '0.66rem',
                        fontWeight: 800,
                        color: '#FB923C',
                        letterSpacing: '0.04em',
                      }}
                    >
                      <ShieldAlert size={12} /> REACTION
                    </span>
                    <span
                      className="font-display"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        color: remainRatio < 0.3 ? '#FDA4AF' : '#FDE68A',
                      }}
                    >
                      <Clock size={10} /> {remainSec}s
                    </span>
                    {hasAttackTotal && (
                      <span
                        className="badge-pill font-display"
                        style={{
                          padding: '1px 7px',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          color: '#FFFBEB',
                          borderColor: 'rgba(251, 113, 133, 0.72)',
                          background: 'rgba(225, 29, 72, 0.3)',
                        }}
                      >
                        ⚔️ แต้มโจมตี {reactionPrompt.attackTotal}
                      </span>
                    )}
                  </div>
                  <div
                    style={{
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      marginTop: 3,
                      color: '#FFFBEB',
                      lineHeight: 1.35,
                      whiteSpace: 'normal',
                    }}
                  >
                    {displayHeadline}
                  </div>
                </div>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handlePassReaction}
                  style={{
                    minHeight: 32,
                    padding: '4px 8px',
                    fontSize: '0.7rem',
                    color: '#CBD5E1',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    flexShrink: 0,
                  }}
                  title="ข้าม Reaction นี้ทันที"
                >
                  <span>ข้าม</span>
                  <X size={13} />
                </button>
              </div>

              <div style={{ display: 'grid', gap: 6, marginTop: 7 }}>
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
                        minHeight: 44,
                        display: 'flex',
                        alignItems: 'flex-start',
                        justifyContent: 'space-between',
                        gap: 8,
                        padding: '7px 9px',
                        borderRadius: 10,
                        cursor: 'pointer',
                        textAlign: 'left',
                        fontFamily: 'var(--font-body)',
                        color: '#FFFBEB',
                        background: `linear-gradient(135deg, ${accent}2B 0%, rgba(14, 16, 26, 0.94) 100%)`,
                        border: `1px solid ${accent}CC`,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 7, minWidth: 0, flex: 1 }}>
                        <span
                          style={{
                            width: 24,
                            height: 24,
                            marginTop: 1,
                            borderRadius: 7,
                            flexShrink: 0,
                            display: 'grid',
                            placeItems: 'center',
                            background: `${accent}24`,
                            border: `1px solid ${accent}80`,
                          }}
                        >
                          <ReactionRoleIcon roleKey={roleMeta.key} size={13} color={accent} />
                        </span>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              lineHeight: 1.3,
                              whiteSpace: 'normal',
                            }}
                          >
                            {ab.nameTh}
                          </div>
                          <div
                            style={{
                              fontSize: '0.67rem',
                              color: 'rgba(226, 232, 240, 0.8)',
                              lineHeight: 1.35,
                              marginTop: 2,
                              whiteSpace: 'normal',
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
                          marginTop: 1,
                          padding: '2px 7px',
                          fontSize: '0.67rem',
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
      )}
    </AnimatePresence>
  );
}