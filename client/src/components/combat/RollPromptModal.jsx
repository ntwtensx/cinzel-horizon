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
import { STAT_THEMES, getStatTheme } from '@shared/statTheme.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from '../character/CharacterAvatar.jsx';
import { FacetedD20 } from './DiceSpotlightOverlay.jsx';

// ประกายระเบิดแสง 8 ทิศ + วงแหวน Shockwave คู่ สำหรับจังหวะที่ 3 (แปลงเป็นผลลัพธ์สุทธิ)
function LightBurstFX({ color, secondary }) {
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
        initial={{ scale: 0.35, opacity: 0.95 }}
        animate={{ scale: 2.3, opacity: 0 }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
        style={{
          position: 'absolute',
          width: 78,
          height: 78,
          borderRadius: '50%',
          border: `3px solid ${color}`,
          boxShadow: `0 0 28px ${color}, inset 0 0 18px ${secondary}`,
        }}
      />
      <motion.div
        initial={{ scale: 0.5, opacity: 0.85 }}
        animate={{ scale: 2.8, opacity: 0 }}
        transition={{ duration: 0.78, delay: 0.06, ease: 'easeOut' }}
        style={{
          position: 'absolute',
          width: 78,
          height: 78,
          borderRadius: '50%',
          border: `1.5px solid ${secondary}`,
        }}
      />
      {/* แฉกแสง 8 ทิศพุ่งกระจาย */}
      {Array.from({ length: 8 }).map((_, i) => {
        const deg = i * 45;
        return (
          <motion.span
            key={i}
            initial={{ opacity: 1, scaleX: 0.25, x: 0 }}
            animate={{ opacity: 0, scaleX: 1.45, x: 46 }}
            transition={{ duration: 0.56, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              width: 24,
              height: 3,
              borderRadius: 999,
              background: `linear-gradient(90deg, ${secondary}, ${color})`,
              boxShadow: `0 0 10px ${color}`,
              transformOrigin: 'left center',
              rotate: `${deg}deg`,
            }}
          />
        );
      })}
    </div>
  );
}

function PromptTargetCard({
  prompt,
  target,
  isGM,
  myCharacterId,
  roomCode,
  wasRolledOnMount,
}) {
  const [chosenStat, setChosenStat] = useState(() => prompt.allowedStats?.[0] || 'D20');
  const [submitting, setSubmitting] = useState(false);

  const rollResult = target.rollResult || null;
  const rollId = rollResult?.rollId || '';

  // เฟสของอนิเมชั่น: 'idle' | 'spin' (0-680ms) | 'bonus' (680-1180ms) | 'reveal' (1180ms+)
  const [stage, setStage] = useState(() => (rollId && wasRolledOnMount ? 'reveal' : 'idle'));
  const [showBurst, setShowBurst] = useState(false);
  const [spinFace, setSpinFace] = useState(14);
  const animatedRollIdRef = useRef(rollId && wasRolledOnMount ? rollId : '');

  // ซิงค์ค่าเริ่มต้นหาก GM เปลี่ยนคำขอใหม่
  useEffect(() => {
    setChosenStat(prompt.allowedStats?.[0] || 'D20');
    setSubmitting(false);
  }, [prompt.id, prompt.allowedStats]);

  // รันอนิเมชั่น 3 จังหวะ (ทอย -> +โบนัส -> ระเบิดแสงเป็นเลขสุทธิ) เมื่อมีผลทอยใหม่เข้ามา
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

  const activeStatKey = rollResult?.statKey || chosenStat || prompt.primaryStat || 'D20';
  const statTheme = getStatTheme(activeStatKey);

  const isReveal = stage === 'reveal' && Boolean(rollResult);
  const isBonus = stage === 'bonus' && Boolean(rollResult);
  const isSpin = stage === 'spin';

  const burstColor = isReveal
    ? rollResult.isNat20
      ? '#FACC15'
      : rollResult.isNat1
        ? '#E11D48'
        : statTheme.color
    : statTheme.color;

  const burstSecondary = isReveal && rollResult.isNat20 ? '#FFFBEB' : statTheme.secondary;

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
      statKey: chosenStat,
    });
  };

  const modNum = Number(rollResult?.mod || 0);
  const modSignText = modNum >= 0 ? `+${modNum}` : `${modNum}`;

  const isPairRoll =
    Array.isArray(rollResult?.rolls) &&
    rollResult.rolls.length === 2 &&
    (rollResult.mode === 'avs' || rollResult.mode === 'dis');
  const keptIdx = isPairRoll ? (rollResult.rolls[0] === rollResult.chosen ? 0 : 1) : 0;

  return (
    <div
      style={{
        position: 'relative',
        padding: '12px 13px',
        borderRadius: 14,
        background: isReveal
          ? `linear-gradient(145deg, rgba(14, 16, 28, 0.94), ${burstColor}1A)`
          : 'rgba(12, 14, 24, 0.86)',
        border: `1.5px solid ${
          isReveal
            ? burstColor
            : isOwner && !target.rolled
              ? statTheme.color
              : 'rgba(255, 255, 255, 0.12)'
        }`,
        boxShadow: isReveal
          ? `0 0 24px ${burstColor}38`
          : isOwner && !target.rolled
            ? `0 0 18px ${statTheme.glow}`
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
            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              {isReveal
                ? `${statTheme.label} (${statTheme.labelTh})${rollResult.rolledByGm ? ' · GM ทอยแทน' : ''}`
                : isSpin
                  ? `กำลังทอย ${statTheme.label}...`
                  : isBonus
                    ? `บวกโบนัส ${statTheme.label}...`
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
          >
            {rollResult.isNat20 ? (
              <span
                className="badge-pill"
                style={{
                  fontSize: '0.68rem',
                  fontWeight: 800,
                  color: '#141008',
                  background: 'linear-gradient(135deg, #FACC15, #FFFBEB)',
                  borderColor: '#FACC15',
                  boxShadow: '0 0 16px rgba(250, 204, 21, 0.7)',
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
                  color: '#6EE7B7',
                  background: 'rgba(16, 185, 129, 0.2)',
                  borderColor: '#34D399',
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
                  background: 'rgba(225, 29, 72, 0.2)',
                  borderColor: '#FB7185',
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
          {/* ถ้า GM เปิดให้เลือกได้หลายค่าพลัง และคนนี้กดทอยได้ -> โชว์ปุ่มเลือกค่าพร้อมโบนัสของตัวละคร */}
          {(isOwner || isGM) && (prompt.allowedStats?.length || 0) > 1 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {prompt.allowedStats.map((stKey) => {
                const st = STAT_THEMES[stKey] || STAT_THEMES.D20;
                const val = stKey === 'D20' ? 0 : Number(target.modifiers?.[stKey] ?? 0);
                const valStr = stKey === 'D20' ? '' : val >= 0 ? ` +${val}` : ` ${val}`;
                const active = chosenStat === stKey;
                return (
                  <button
                    key={stKey}
                    type="button"
                    onClick={() => setChosenStat(stKey)}
                    style={{
                      padding: '4px 8px',
                      borderRadius: 8,
                      cursor: 'pointer',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: active ? '#FFFBEB' : st.color,
                      background: active ? st.bg : 'rgba(255,255,255,0.04)',
                      border: `1.5px solid ${active ? st.color : `${st.color}44`}`,
                      boxShadow: active ? `0 0 12px ${st.glow}` : 'none',
                    }}
                  >
                    {st.label}
                    {valStr}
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
                border: `1.5px solid ${statTheme.secondary}`,
                cursor: canRoll ? 'pointer' : 'not-allowed',
                background: `linear-gradient(135deg, ${statTheme.color}, ${statTheme.secondary})`,
                color: '#100D08',
                fontWeight: 800,
                fontSize: '0.86rem',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                boxShadow: `0 0 22px ${statTheme.glow}`,
              }}
            >
              <Dices size={17} />
              <span>
                {submitting
                  ? 'กำลังส่งผลทอย...'
                  : chosenStat === 'D20'
                    ? 'กดทอยลูกเต๋า (1D20)'
                    : `กดทอย ${statTheme.label} (${Number(target.modifiers?.[chosenStat] ?? 0) >= 0 ? '+' : ''}${Number(target.modifiers?.[chosenStat] ?? 0)})`}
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
                <Clock size={14} color={statTheme.color} /> กำลังรอ {target.name} กดทอย...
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
                    color: statTheme.color,
                    borderColor: statTheme.border,
                    background: statTheme.bg,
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
            border: `1px solid ${burstColor}44`,
          }}
        >
          {/* ลูกเต๋า D20 + แสงระเบิด 8 ทิศ + แท็กโบนัสพุ่งเข้ารวมร่าง */}
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 76, height: 76 }}>
            {showBurst && <LightBurstFX color={burstColor} secondary={burstSecondary} />}

            <FacetedD20
              value={displayDieValue}
              color={burstColor}
              secondary={burstSecondary}
              size={68}
              spinning={isSpin}
              burst={showBurst}
              cracked={isReveal && rollResult?.isNat1}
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
                    fontSize: '0.84rem',
                    fontWeight: 800,
                    whiteSpace: 'nowrap',
                    color: '#0D101B',
                    background: `linear-gradient(135deg, ${statTheme.color}, ${statTheme.secondary})`,
                    boxShadow: `0 0 20px ${statTheme.color}`,
                  }}
                >
                  {modSignText} {statTheme.label}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* ฝั่งขวา: แสดงขั้นตอนตัวเลขแบบเรียลไทม์ */}
          <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 4 }}>
            {isSpin && (
              <>
                <div style={{ fontSize: '0.82rem', fontWeight: 700, color: statTheme.color }}>
                  กำลังทอยลูกเต๋า D20...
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
                <div style={{ fontSize: '0.82rem', fontWeight: 800, color: statTheme.color }}>
                  กำลังรวมโบนัส {modSignText} ({statTheme.labelTh})...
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
                    style={{
                      fontSize: '1.35rem',
                      fontWeight: 800,
                      color: burstColor,
                      lineHeight: 1,
                    }}
                  >
                    {rollResult.total}
                  </motion.span>
                </div>

                {/* แสดงลูกเต๋าคู่กรณี AVS / DIS */}
                {isPairRoll && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span
                      style={{
                        fontSize: '0.64rem',
                        fontWeight: 800,
                        color: rollResult.mode === 'avs' ? '#6EE7B7' : '#FB7185',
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
                          background: idx === keptIdx ? statTheme.bg : 'rgba(255,255,255,0.05)',
                          border: idx === keptIdx ? `1px solid ${statTheme.border}` : '1px solid transparent',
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

  // เก็บรายการ rollId ที่ทอยเสร็จอยู่ก่อนแล้วตอนเปิด Modal เพื่อไม่ให้เล่นอนิเมชั่นซ้ำตอนรีเฟรชหน้า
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

  const primaryTheme = getStatTheme(rollPrompt.primaryStat || 'D20');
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
            borderColor: primaryTheme.border,
            boxShadow: `0 20px 54px rgba(0, 0, 0, 0.78), 0 0 38px ${primaryTheme.glow}`,
            display: 'grid',
            gap: 13,
          }}
        >
          {/* หัวป๊อปอัป: ชื่อการกระทำ + ค่าสถานะ + ค่า AC */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
            <div style={{ display: 'grid', gap: 5, minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span
                  className="badge-pill"
                  style={{
                    fontSize: '0.67rem',
                    fontWeight: 800,
                    color: primaryTheme.color,
                    borderColor: primaryTheme.border,
                    background: primaryTheme.bg,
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
                      color: rollPrompt.mode === 'avs' ? '#6EE7B7' : '#FB7185',
                      borderColor: rollPrompt.mode === 'avs' ? '#34D399' : '#FB7185',
                      background: rollPrompt.mode === 'avs' ? 'rgba(16, 185, 129, 0.18)' : 'rgba(225, 29, 72, 0.18)',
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

              {/* แถบสีประจำค่าสถานะที่ GM อนุญาต */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                {(rollPrompt.allowedStats || []).map((stKey) => {
                  const st = STAT_THEMES[stKey] || STAT_THEMES.D20;
                  return (
                    <span
                      key={stKey}
                      className="badge-pill"
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: st.color,
                        borderColor: st.border,
                        background: st.bg,
                      }}
                    >
                      {st.label} · {st.labelTh}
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
            <span style={{ fontSize: '0.73rem', color: allDone ? '#6EE7B7' : 'var(--text-muted)' }}>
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