import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Dices,
  Sparkles,
  Skull,
  CheckCircle2,
  XCircle,
  X,
  Shield,
  Clock,
  EyeOff,
  Megaphone,
} from 'lucide-react';
import { resolveRollOption } from '@shared/statTheme.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from '../character/CharacterAvatar.jsx';
import {
  FacetedD20,
  RAINBOW_CONIC,
  RAINBOW_LINEAR,
} from './DiceSpotlightOverlay.jsx';

const RAINBOW_RAY_COLORS = [
  '#F87171',
  '#FB923C',
  '#FACC15',
  '#4ADE80',
  '#2DD4BF',
  '#38BDF8',
  '#C084FC',
  '#F472B6',
];

// ประกายระเบิดแสง 8 ทิศ + วงแหวน Shockwave คู่ (อัปเกรดเป็นสายรุ้ง 8 สี + ดาวประกายเมื่อออก Nat 20)
function LightBurstFX({ color, secondary, rainbow = false }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        display: 'grid',
        placeItems: 'center',
        overflow: 'visible',
      }}
    >
      <motion.div
        initial={{ scale: 0.35, opacity: 0.95, rotate: 0 }}
        animate={{ scale: rainbow ? 2.6 : 2.3, opacity: 0, rotate: rainbow ? 140 : 0 }}
        transition={{ duration: 0.7, ease: 'easeOut' }}
        style={
          rainbow
            ? {
                position: 'absolute',
                width: 82,
                height: 82,
                borderRadius: '50%',
                padding: 4,
                background: RAINBOW_CONIC,
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
                boxShadow: '0 0 32px rgba(192, 132, 252, 0.85)',
              }
            : {
                position: 'absolute',
                width: 78,
                height: 78,
                borderRadius: '50%',
                border: `3px solid ${color}`,
                boxShadow: `0 0 28px ${color}, inset 0 0 18px ${secondary}`,
              }
        }
      />
      <motion.div
        initial={{ scale: 0.5, opacity: 0.88, rotate: 0 }}
        animate={{ scale: rainbow ? 3.1 : 2.8, opacity: 0, rotate: rainbow ? -120 : 0 }}
        transition={{ duration: 0.84, delay: 0.06, ease: 'easeOut' }}
        style={
          rainbow
            ? {
                position: 'absolute',
                width: 82,
                height: 82,
                borderRadius: '50%',
                padding: 2.5,
                background: RAINBOW_CONIC,
                WebkitMask:
                  'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                WebkitMaskComposite: 'xor',
                maskComposite: 'exclude',
              }
            : {
                position: 'absolute',
                width: 78,
                height: 78,
                borderRadius: '50%',
                border: `1.5px solid ${secondary}`,
              }
        }
      />
      {Array.from({ length: 8 }).map((_, i) => {
        const deg = i * 45;
        const rayColor = rainbow ? RAINBOW_RAY_COLORS[i % RAINBOW_RAY_COLORS.length] : color;
        const rayHead = rainbow ? '#FFFBEB' : secondary;
        return (
          <motion.span
            key={i}
            initial={{ opacity: 1, scaleX: 0.25, x: 0 }}
            animate={{ opacity: 0, scaleX: rainbow ? 1.75 : 1.45, x: rainbow ? 54 : 46 }}
            transition={{ duration: rainbow ? 0.66 : 0.56, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              width: rainbow ? 28 : 24,
              height: rainbow ? 3.8 : 3,
              borderRadius: 999,
              background: `linear-gradient(90deg, ${rayHead}, ${rayColor})`,
              boxShadow: `0 0 12px ${rayColor}`,
              transformOrigin: 'left center',
              rotate: `${deg}deg`,
            }}
          />
        );
      })}
      {/* ละอองดาวสีสายรุ้งพุ่งกระจายเฉพาะ Nat 20 */}
      {rainbow &&
        RAINBOW_RAY_COLORS.map((starHex, i) => {
          const rad = ((i * 45 + 22.5) * Math.PI) / 180;
          return (
            <motion.span
              key={`star-${i}`}
              initial={{ opacity: 1, x: 0, y: 0, scale: 0.4, rotate: 0 }}
              animate={{
                opacity: 0,
                x: Math.cos(rad) * 62,
                y: Math.sin(rad) * 62,
                scale: 1.35,
                rotate: 180,
              }}
              transition={{ duration: 0.78, delay: 0.04, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                fontSize: '0.8rem',
                color: starHex,
                textShadow: `0 0 10px ${starHex}`,
                lineHeight: 1,
              }}
            >
              ✦
            </motion.span>
          );
        })}
    </div>
  );
}

// ดึงโบนัสจริงและความชำนาญของตัวละครสำหรับทั้ง 6 ค่าสถานะ, D20 และ 18 ความสามารถพิเศษ
function getTargetBonusForOption(target, opt) {
  if (opt.kind === 'skill') {
    const sb = target.skillBonuses?.[opt.key];
    return {
      mod: Number(sb?.mod ?? target.modifiers?.[opt.statKey] ?? 0),
      proficient: Boolean(sb?.proficient),
    };
  }
  if (opt.kind === 'stat') {
    return {
      mod: Number(target.modifiers?.[opt.statKey] ?? 0),
      proficient: false,
    };
  }
  return { mod: 0, proficient: false };
}

function PromptTargetCard({
  prompt,
  target,
  isGM,
  myCharacterId,
  roomCode,
  wasRolledOnMount,
}) {
  const [chosenKey, setChosenKey] = useState(() => prompt.allowedStats?.[0] || 'D20');
  const [submitting, setSubmitting] = useState(false);

  const rollResult = target.rollResult || null;
  const rollId = rollResult?.rollId || '';

  // เฟสของอนิเมชั่น: 'idle' | 'spin' (0-680ms) | 'bonus' (680-1180ms) | 'reveal' (1180ms+)
  const [stage, setStage] = useState(() => (rollId && wasRolledOnMount ? 'reveal' : 'idle'));
  const [showBurst, setShowBurst] = useState(false);
  const [spinFace, setSpinFace] = useState(14);
  const animatedRollIdRef = useRef(rollId && wasRolledOnMount ? rollId : '');

  useEffect(() => {
    setChosenKey(prompt.allowedStats?.[0] || 'D20');
    setSubmitting(false);
  }, [prompt.id, prompt.allowedStats]);

  useEffect(() => {
    if (!rollId) {
      animatedRollIdRef.current = '';
      setStage('idle');
      setShowBurst(false);
      return;
    }

    if (animatedRollIdRef.current === rollId) return;
    animatedRollIdRef.current = rollId;
    setSubmitting(false);

    const hasBonusStep = Number(rollResult?.mod || 0) !== 0;
    setStage('spin');
    setShowBurst(false);

    const iv = setInterval(() => {
      setSpinFace(Math.floor(Math.random() * 20) + 1);
    }, 45);

    let t1 = null;
    let t2 = null;

    if (hasBonusStep) {
      t1 = setTimeout(() => {
        clearInterval(iv);
        setStage('bonus');
      }, 680);

      t2 = setTimeout(() => {
        setStage('reveal');
        setShowBurst(true);
      }, 1180);
    } else {
      t1 = setTimeout(() => {
        clearInterval(iv);
        setStage('reveal');
        setShowBurst(true);
      }, 760);
    }

    return () => {
      clearInterval(iv);
      if (t1) clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, [rollId, rollResult?.mod]);

  const isOwner = Boolean(!isGM && myCharacterId && target.characterId === myCharacterId);
  const canRoll = !target.rolled && !submitting && (isOwner || isGM);

  const activeKey = rollResult?.checkKey || chosenKey || prompt.primaryKey || prompt.primaryStat || 'D20';
  const activeOpt = resolveRollOption(activeKey);
  const chosenOpt = resolveRollOption(chosenKey);
  const chosenBonus = getTargetBonusForOption(target, chosenOpt);

  const isReveal = stage === 'reveal' && Boolean(rollResult);
  const isBonus = stage === 'bonus' && Boolean(rollResult);
  const isSpin = stage === 'spin';
  const isRainbowCrit = isReveal && Boolean(rollResult?.isNat20);

  const burstColor = isReveal
    ? rollResult.isNat20
      ? '#FACC15'
      : rollResult.isNat1
        ? '#E11D48'
        : activeOpt.color
    : activeOpt.color;

  const burstSecondary = isReveal && rollResult.isNat20 ? '#FFFBEB' : activeOpt.secondary;

  const displayDieValue = isSpin
    ? spinFace
    : isBonus
      ? rollResult.chosen
      : isReveal
        ? rollResult.total
        : '?';

  const handleRollClick = () => {
    if (!canRoll || !roomCode) return;
    setSubmitting(true);
    socketActions.submitRollPrompt({
      roomCode,
      promptId: prompt.id,
      tokenId: target.tokenId,
      statKey: chosenKey,
    });
  };

  const modNum = Number(rollResult?.mod || 0);
  const modSignText = modNum >= 0 ? `+${modNum}` : `${modNum}`;

  const isPairRoll =
    Array.isArray(rollResult?.rolls) &&
    rollResult.rolls.length === 2 &&
    (rollResult.mode === 'avs' || rollResult.mode === 'dis');
  const keptIdx = isPairRoll ? (rollResult.rolls[0] === rollResult.chosen ? 0 : 1) : 0;

  const chosenBonusText = chosenBonus.mod >= 0 ? `+${chosenBonus.mod}` : `${chosenBonus.mod}`;
  const activeSubtitle =
    activeOpt.kind === 'skill'
      ? `${activeOpt.label} (${activeOpt.labelTh} · ${activeOpt.statKey}${rollResult?.proficient ? ' ★ชำนาญ' : ''})`
      : `${activeOpt.label} (${activeOpt.labelTh})`;

  return (
    <div
      style={{
        position: 'relative',
        padding: '12px 13px',
        borderRadius: 14,
        background: isRainbowCrit
          ? `linear-gradient(145deg, rgba(16, 17, 32, 0.95), rgba(28, 20, 48, 0.94)) padding-box, ${RAINBOW_LINEAR} border-box`
          : isReveal
            ? `linear-gradient(145deg, rgba(14, 16, 28, 0.94), ${burstColor}1A)`
            : 'rgba(12, 14, 24, 0.86)',
        border: isRainbowCrit
          ? '2px solid transparent'
          : `1.5px solid ${
              isReveal
                ? burstColor
                : isOwner && !target.rolled
                  ? activeOpt.color
                  : 'rgba(255, 255, 255, 0.12)'
            }`,
        boxShadow: isRainbowCrit
          ? '0 0 26px rgba(56, 189, 248, 0.35), 0 0 38px rgba(192, 132, 252, 0.38)'
          : isReveal
            ? `0 0 24px ${burstColor}38`
            : isOwner && !target.rolled
              ? `0 0 18px ${activeOpt.glow}`
              : 'none',
        display: 'grid',
        gap: 10,
        transition: 'border-color 0.25s ease, box-shadow 0.25s ease',
      }}
    >
      {/* หัวการ์ด: รูปตัวละคร + ชื่อ + ป้ายสถานะ */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
          <CharacterAvatar
            src={target.avatar}
            icon={target.icon}
            alt={target.name}
            palette={target.palette}
            size={38}
          />
          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontSize: '0.88rem',
                fontWeight: 700,
                color: target.color || '#FFFBEB',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {target.name}
            </div>
            <div
              style={{
                fontSize: '0.68rem',
                color: 'var(--text-muted)',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {isReveal
                ? `${activeSubtitle}${rollResult.rolledByGm ? ' · GM ทอยแทน' : ''}`
                : isSpin
                  ? `กำลังทอย ${activeOpt.label}...`
                  : isBonus
                    ? `บวกโบนัส ${activeOpt.label}...`
                    : isOwner
                      ? 'ตาคุณกดทอยลูกเต๋า!'
                      : 'รอผู้เล่นกดทอย...'}
            </div>
          </div>
        </div>

        {/* ตราประทับผลลัพธ์ (ขึ้นตอนจังหวะ 3 ระเบิดแสงแล้วเท่านั้น) */}
        {isReveal && (
          <motion.div
            initial={{ scale: 1.5, opacity: 0, rotate: -10 }}
            animate={{ scale: 1, opacity: 1, rotate: 0 }}
            transition={{ type: 'spring', stiffness: 360, damping: 20 }}
            style={{ flexShrink: 0 }}
          >
            {rollResult.isNat20 ? (
              <span
                className="badge-pill"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: '#0D101B',
                  background: RAINBOW_LINEAR,
                  borderColor: 'rgba(255, 255, 255, 0.85)',
                  boxShadow: '0 0 18px rgba(56, 189, 248, 0.65), 0 0 24px rgba(244, 114, 182, 0.5)',
                }}
              >
                <Sparkles size={11} /> NAT 20!
              </span>
            ) : rollResult.isNat1 ? (
              <span
                className="badge-pill"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: '#FFF1F2',
                  background: 'linear-gradient(135deg, #E11D48, #881337)',
                  borderColor: '#FB7185',
                }}
              >
                <Skull size={11} /> NAT 1!
              </span>
            ) : rollResult.passed === true ? (
              <span
                className="badge-pill"
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  color: '#4ADE80',
                  background: 'rgba(74, 222, 128, 0.18)',
                  borderColor: '#4ADE80',
                }}
              >
                <CheckCircle2 size={12} /> สำเร็จ!
              </span>
            ) : rollResult.passed === false ? (
              <span
                className="badge-pill"
                style={{
                  fontSize: '0.7rem',
                  fontWeight: 800,
                  color: '#FDA4AF',
                  background: 'rgba(248, 113, 113, 0.2)',
                  borderColor: '#F87171',
                }}
              >
                <XCircle size={12} /> ไม่ผ่าน
              </span>
            ) : null}
          </motion.div>
        )}
      </div>

      {/* โซนกลางการ์ด: สถานะรอทอย vs อนิเมชั่นลูกเต๋า 3 จังหวะ */}
      {!target.rolled ? (
        <div style={{ display: 'grid', gap: 8 }}>
          {(isOwner || isGM) && (prompt.allowedStats?.length || 0) > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {prompt.allowedStats.map((optKey) => {
                const opt = resolveRollOption(optKey);
                const bonus = getTargetBonusForOption(target, opt);
                const valStr = opt.kind === 'raw' ? '' : bonus.mod >= 0 ? ` +${bonus.mod}` : ` ${bonus.mod}`;
                const active = chosenKey === optKey;
                return (
                  <button
                    key={optKey}
                    type="button"
                    onClick={() => setChosenKey(optKey)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: active ? '#FFFBEB' : opt.color,
                      background: active ? opt.bg : 'rgba(255,255,255,0.04)',
                      border: `1.5px solid ${active ? opt.color : opt.border}`,
                      boxShadow: active ? `0 0 12px ${opt.glow}` : 'none',
                    }}
                  >
                    {opt.label}
                    {valStr}
                    {bonus.proficient ? ' ★' : ''}
                  </button>
                );
              })}
            </div>
          )}

          {isOwner ? (
            <button
              type="button"
              disabled={!canRoll}
              onClick={handleRollClick}
              style={{
                width: '100%',
                padding: '10px 14px',
                borderRadius: 11,
                border: `1.5px solid ${chosenOpt.secondary}`,
                cursor: canRoll ? 'pointer' : 'not-allowed',
                background: `linear-gradient(135deg, ${chosenOpt.color}, ${chosenOpt.secondary})`,
                color: '#100D08',
                fontWeight: 800,
                fontSize: '0.85rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                boxShadow: `0 0 22px ${chosenOpt.glow}`,
              }}
            >
              <Dices size={17} />
              <span>
                {submitting
                  ? 'กำลังส่งผลทอย...'
                  : chosenOpt.kind === 'raw'
                    ? 'กดทอยลูกเต๋า (1D20)'
                    : `กดทอย ${chosenOpt.label} (${chosenBonusText}${chosenBonus.proficient ? ' ★' : ''})`}
              </span>
            </button>
          ) : (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '9px 11px',
                borderRadius: 10,
                background: 'rgba(255, 255, 255, 0.04)',
                border: '1px dashed rgba(255, 255, 255, 0.14)',
              }}
            >
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Clock size={14} color={chosenOpt.color} /> กำลังรอ {target.name} กดทอย...
              </span>

              {isGM && (
                <button
                  type="button"
                  disabled={!canRoll}
                  onClick={handleRollClick}
                  className="btn-ghost"
                  style={{
                    padding: '4px 9px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: chosenOpt.color,
                    borderColor: chosenOpt.border,
                    background: chosenOpt.bg,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Dices size={13} /> ทอยแทน
                </button>
              )}
            </div>
          )}
        </div>
      ) : (
        /* เวทีอนิเมชั่นลูกเต๋า 3 จังหวะ (ทุกคนเห็นพร้อมกัน) */
        <div
          style={{
            position: 'relative',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            padding: '8px 10px',
            borderRadius: 12,
            background: 'rgba(8, 10, 18, 0.72)',
            border: isRainbowCrit ? '1px solid rgba(192, 132, 252, 0.55)' : `1px solid ${burstColor}44`,
          }}
        >
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 76, height: 76 }}>
            {showBurst && (
              <LightBurstFX
                color={burstColor}
                secondary={burstSecondary}
                rainbow={isRainbowCrit}
              />
            )}

            <FacetedD20
              value={displayDieValue}
              color={burstColor}
              secondary={burstSecondary}
              size={68}
              spinning={isSpin}
              burst={showBurst}
              cracked={isReveal && rollResult?.isNat1}
              rainbow={isRainbowCrit}
            />

            {/* จังหวะ 2: แท็ก +โบนัส เด้งสว่างแล้วพุ่งสไลด์เข้ามารวมกลางลูกเต๋า */}
            <AnimatePresence>
              {isBonus && (
                <motion.div
                  key="bonus-merge"
                  initial={{ x: 54, opacity: 0, scale: 1.3 }}
                  animate={{ x: [54, 42, 0], opacity: [0, 1, 0.95], scale: [1.28, 1.12, 0.65] }}
                  exit={{ opacity: 0, scale: 0.4 }}
                  transition={{ duration: 0.46, times: [0, 0.45, 1], ease: 'easeInOut' }}
                  className="font-display"
                  style={{
                    position: 'absolute',
                    zIndex: 5,
                    padding: '3px 9px',
                    borderRadius: 999,
                    fontSize: '0.8rem',
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    color: '#0D101B',
                    background: `linear-gradient(135deg, ${activeOpt.color}, ${activeOpt.secondary})`,
                    boxShadow: `0 0 20px ${activeOpt.color}`,
                  }}
                >
                  {modSignText} {activeOpt.shortLabel}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 4 }}>
            {isSpin && (
              <>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: activeOpt.color }}>
                  กำลังทอย {activeOpt.label}...
                </div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  โหมด {prompt.mode === 'avs' ? 'AVS (ทอย 2 เลือกสูง)' : prompt.mode === 'dis' ? 'DIS (ทอย 2 เลือกต่ำ)' : 'ปกติ'}
                </div>
              </>
            )}

            {isBonus && (
              <>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  หน้าเต๋าออก{' '}
                  <strong className="font-display" style={{ color: '#FFFBEB', fontSize: '0.94rem' }}>
                    {rollResult.chosen}
                  </strong>
                </div>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: activeOpt.color }}>
                  กำลังรวมโบนัส {modSignText} ({activeOpt.labelTh})...
                </div>
              </>
            )}

            {isReveal && (
              <>
                <div style={{ display: 'flex', alignItems: 'baseline', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ผลลัพธ์สุทธิ</span>
                  <motion.span
                    initial={{ scale: 1.45, opacity: 0.4 }}
                    animate={{ scale: 1, opacity: 1 }}
                    transition={{ duration: 0.28 }}
                    className="font-display"
                    style={
                      isRainbowCrit
                        ? {
                            fontSize: '1.48rem',
                            fontWeight: 800,
                            lineHeight: 1,
                            background: RAINBOW_LINEAR,
                            WebkitBackgroundClip: 'text',
                            backgroundClip: 'text',
                            color: 'transparent',
                            filter: 'drop-shadow(0 0 10px rgba(56, 189, 248, 0.55))',
                          }
                        : {
                            fontSize: '1.35rem',
                            fontWeight: 800,
                            color: burstColor,
                            lineHeight: 1,
                          }
                    }
                  >
                    {rollResult.total}
                  </motion.span>
                </div>

                {isPairRoll && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span
                      style={{
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        color: rollResult.mode === 'avs' ? '#4ADE80' : '#F87171',
                      }}
                    >
                      {rollResult.mode.toUpperCase()}
                    </span>
                    {rollResult.rolls.map((val, idx) => (
                      <span
                        key={idx}
                        className="font-display"
                        style={{
                          padding: '1px 6px',
                          borderRadius: 5,
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: idx === keptIdx ? '#FFFBEB' : 'var(--text-muted)',
                          background: idx === keptIdx ? activeOpt.bg : 'rgba(255,255,255,0.05)',
                          border: idx === keptIdx ? `1px solid ${activeOpt.border}` : '1px solid transparent',
                          textDecoration: idx === keptIdx ? 'none' : 'line-through',
                          opacity: idx === keptIdx ? 1 : 0.45,
                        }}
                      >
                        {val}
                      </span>
                    ))}
                  </div>
                )}

                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {rollResult.breakdown}
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function RollPromptModal({ isGM, myCharacterId, roomCode }) {
  const rollPrompt = useCombatStore((s) => s.rollPrompt);

  const mountedPromptIdRef = useRef('');
  const initialRolledIdsRef = useRef(new Set());

  if (rollPrompt && mountedPromptIdRef.current !== rollPrompt.id) {
    mountedPromptIdRef.current = rollPrompt.id;
    initialRolledIdsRef.current = new Set(
      (rollPrompt.targets || [])
        .map((t) => t.rollResult?.rollId)
        .filter(Boolean)
    );
  } else if (!rollPrompt && mountedPromptIdRef.current) {
    mountedPromptIdRef.current = '';
    initialRolledIdsRef.current = new Set();
  }

  if (typeof document === 'undefined' || !rollPrompt) return null;

  const primaryOpt = resolveRollOption(rollPrompt.primaryKey || rollPrompt.primaryStat || 'D20');
  const rolledCount = (rollPrompt.targets || []).filter((t) => t.rolled).length;
  const totalCount = (rollPrompt.targets || []).length;
  const allDone = totalCount > 0 && rolledCount === totalCount;

  return createPortal(
    <AnimatePresence>
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 68,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14,
          background: 'rgba(5, 7, 14, 0.72)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.div
          key={rollPrompt.id}
          initial={{ opacity: 0, y: 20, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.96 }}
          transition={{ duration: 0.2 }}
          className="glass-panel hud-interactive"
          style={{
            width: rollPrompt.targets.length === 1 ? 'min(420px, 100%)' : 'min(680px, 100%)',
            maxHeight: '88dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: primaryOpt.border,
            boxShadow: `0 20px 54px rgba(0, 0, 0, 0.78), 0 0 38px ${primaryOpt.glow}`,
            display: 'grid',
            gap: 13,
          }}
        >
          {/* หัวป๊อปอัป: ชื่อการกระทำ + ค่าสถานะ/ทักษะ + ค่า AC */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ display: 'grid', gap: 5, minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span
                  className="badge-pill"
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    color: primaryOpt.color,
                    borderColor: primaryOpt.border,
                    background: primaryOpt.bg,
                  }}
                >
                  <Megaphone size={11} /> GM เรียกทอยลูกเต๋า
                </span>

                {rollPrompt.mode !== 'normal' && (
                  <span
                    className="badge-pill"
                    style={{
                      fontSize: '0.67rem',
                      fontWeight: 800,
                      color: rollPrompt.mode === 'avs' ? '#4ADE80' : '#F87171',
                      borderColor: rollPrompt.mode === 'avs' ? '#4ADE80' : '#F87171',
                      background: rollPrompt.mode === 'avs' ? 'rgba(74, 222, 128, 0.16)' : 'rgba(248, 113, 113, 0.18)',
                    }}
                  >
                    {rollPrompt.mode === 'avs' ? 'AVS ได้เปรียบ' : 'DIS เสียเปรียบ'}
                  </span>
                )}

                {rollPrompt.ac !== null && rollPrompt.ac !== undefined && (
                  <span
                    className="badge-pill font-display"
                    style={{
                      fontSize: '0.7rem',
                      fontWeight: 800,
                      color: '#FDE68A',
                      borderColor: 'rgba(242, 198, 121, 0.58)',
                      background: 'rgba(242, 198, 121, 0.16)',
                    }}
                  >
                    {rollPrompt.hideAc && !isGM ? (
                      <>
                        <EyeOff size={11} /> AC ???
                      </>
                    ) : (
                      <>
                        <Shield size={11} /> AC {rollPrompt.ac}
                        {rollPrompt.hideAc && isGM ? ' (ซ่อน)' : ''}
                      </>
                    )}
                  </span>
                )}
              </div>

              <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.3 }}>
                {rollPrompt.actionTitle}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {(rollPrompt.allowedStats || []).map((optKey) => {
                  const opt = resolveRollOption(optKey);
                  return (
                    <span
                      key={optKey}
                      className="badge-pill"
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: opt.color,
                        borderColor: opt.border,
                        background: opt.bg,
                      }}
                    >
                      {opt.kind === 'skill'
                        ? `${opt.label} · ${opt.labelTh} (${opt.statKey})`
                        : `${opt.label} · ${opt.labelTh}`}
                    </span>
                  );
                })}
              </div>
            </div>

            {isGM && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => socketActions.closeRollPrompt(roomCode)}
                title="ปิดหน้าต่างคำขอทอยสำหรับทุกคน"
                style={{ padding: 6, flexShrink: 0 }}
              >
                <X size={16} />
              </button>
            )}
          </div>

          {/* รายชื่อการ์ดผู้เล่นที่ถูกเรียกทอย */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns:
                rollPrompt.targets.length === 1
                  ? '1fr'
                  : 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: 10,
            }}
          >
            {rollPrompt.targets.map((target) => (
              <PromptTargetCard
                key={target.tokenId}
                prompt={rollPrompt}
                target={target}
                isGM={isGM}
                myCharacterId={myCharacterId}
                roomCode={roomCode}
                wasRolledOnMount={Boolean(
                  target.rollResult?.rollId &&
                    initialRolledIdsRef.current.has(target.rollResult.rollId)
                )}
              />
            ))}
          </div>

          {/* แถบท้ายหน้าต่าง */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              borderTop: '1px solid var(--border-subtle)',
              paddingTop: 10,
            }}
          >
            <span style={{ fontSize: '0.73rem', color: allDone ? '#4ADE80' : 'var(--text-muted)' }}>
              {allDone
                ? `✓ ทอยครบทุกคนแล้ว (${rolledCount}/${totalCount})`
                : `ความคืบหน้า: ทอยแล้ว ${rolledCount}/${totalCount} คน (ทุกคนในห้องรับชมสดพร้อมกัน)`}
            </span>

            {isGM && (
              <button
                type="button"
                className={allDone ? 'btn-gold' : 'btn-ghost'}
                onClick={() => socketActions.closeRollPrompt(roomCode)}
                style={{
                  padding: '6px 13px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                }}
              >
                {allDone ? 'เสร็จสิ้น · ปิดหน้าต่างให้ทุกคน' : 'ปิดคำขอทอย'}
              </button>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}