import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Skull, Lock } from 'lucide-react';
import { resolveRollOption } from '@shared/statTheme.js';
import { useCombatStore } from '../../store/useCombatStore.js';

export const RAINBOW_CONIC =
  'conic-gradient(from 0deg, #F87171, #FB923C, #FACC15, #4ADE80, #38BDF8, #C084FC, #F472B6, #F87171)';

export const RAINBOW_LINEAR =
  'linear-gradient(135deg, #F87171 0%, #FB923C 18%, #FACC15 36%, #4ADE80 54%, #38BDF8 74%, #C084FC 90%, #F472B6 100%)';

// รูปทรงลูกเต๋า 20 หน้าแบบเหลี่ยมอัญมณี (รองรับโหมดสายรุ้งเมื่อออก Nat 20)
export function FacetedD20({
  value,
  color = '#F2C679',
  secondary = '#FFFBEB',
  size = 64,
  spinning = false,
  burst = false,
  cracked = false,
  rainbow = false,
}) {
  const uid = useId().replace(/:/g, '');
  const bgGradId = `d20-bg-${uid}`;
  const strokeGradId = `d20-rb-stroke-${uid}`;
  const facetGradId = `d20-rb-facet-${uid}`;

  return (
    <div
      style={{
        position: 'relative',
        width: size,
        height: size,
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
      }}
    >
      {/* ออร่าสายรุ้งหมุนวนด้านหลังลูกเต๋าเฉพาะ Nat 20 */}
      {rainbow && (
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2.6, repeat: Infinity, ease: 'linear' }}
          style={{
            position: 'absolute',
            inset: -6,
            borderRadius: '50%',
            background: RAINBOW_CONIC,
            filter: 'blur(9px)',
            opacity: 0.72,
            pointerEvents: 'none',
          }}
        />
      )}

      {/* วงแหวนระเบิดแสงเมื่อปิดผลลัพธ์ */}
      {burst && (
        <motion.div
          initial={{ scale: 0.6, opacity: 0.95 }}
          animate={{ scale: 2.05, opacity: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          style={
            rainbow
              ? {
                  position: 'absolute',
                  inset: -2,
                  borderRadius: '50%',
                  padding: 3,
                  background: RAINBOW_CONIC,
                  WebkitMask:
                    'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
                  WebkitMaskComposite: 'xor',
                  maskComposite: 'exclude',
                  boxShadow: '0 0 26px rgba(192, 132, 252, 0.85)',
                  pointerEvents: 'none',
                }
              : {
                  position: 'absolute',
                  inset: 0,
                  borderRadius: '50%',
                  border: `2.5px solid ${color}`,
                  boxShadow: `0 0 24px ${color}, inset 0 0 14px ${secondary}`,
                  pointerEvents: 'none',
                }
          }
        />
      )}

      <motion.div
        animate={
          spinning
            ? { rotate: [0, 120, 240, 360], scale: [0.94, 1.07, 0.96, 1.04] }
            : burst
              ? { rotate: 0, scale: [1.28, 0.95, 1] }
              : { rotate: 0, scale: 1 }
        }
        transition={
          spinning
            ? { duration: 0.34, repeat: Infinity, ease: 'linear' }
            : { duration: 0.34, ease: 'easeOut' }
        }
        style={{
          width: size,
          height: size,
          position: 'relative',
          display: 'grid',
          placeItems: 'center',
          filter: rainbow
            ? 'drop-shadow(0 0 12px rgba(56, 189, 248, 0.75)) drop-shadow(0 0 18px rgba(244, 114, 182, 0.65))'
            : `drop-shadow(0 0 ${burst ? 14 : 8}px ${color}99)`,
        }}
      >
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
          <defs>
            {rainbow ? (
              <>
                <linearGradient id={strokeGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#F87171" />
                  <stop offset="20%" stopColor="#FB923C" />
                  <stop offset="40%" stopColor="#FACC15" />
                  <stop offset="60%" stopColor="#4ADE80" />
                  <stop offset="80%" stopColor="#38BDF8" />
                  <stop offset="100%" stopColor="#C084FC" />
                </linearGradient>
                <linearGradient id={facetGradId} x1="100%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#F472B6" stopOpacity="0.42" />
                  <stop offset="35%" stopColor="#FACC15" stopOpacity="0.34" />
                  <stop offset="70%" stopColor="#38BDF8" stopOpacity="0.36" />
                  <stop offset="100%" stopColor="#C084FC" stopOpacity="0.42" />
                </linearGradient>
                <linearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#201638" />
                  <stop offset="50%" stopColor="#121629" />
                  <stop offset="100%" stopColor="#1B2A3E" />
                </linearGradient>
              </>
            ) : (
              <linearGradient id={bgGradId} x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#1B1F34" />
                <stop offset="55%" stopColor="#0D101D" />
                <stop offset="100%" stopColor={color} stopOpacity="0.34" />
              </linearGradient>
            )}
          </defs>
          <polygon
            points="50,4 92,27 92,73 50,96 8,73 8,27"
            fill={`url(#${bgGradId})`}
            stroke={rainbow ? `url(#${strokeGradId})` : color}
            strokeWidth={rainbow ? '4.2' : '3.4'}
            strokeLinejoin="round"
          />
          <polygon
            points="50,18 80,68 20,68"
            fill={rainbow ? `url(#${facetGradId})` : color}
            fillOpacity={rainbow ? '1' : '0.14'}
            stroke={rainbow ? `url(#${strokeGradId})` : secondary}
            strokeOpacity={rainbow ? '0.9' : '0.6'}
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
          <line x1="50" y1="4" x2="50" y2="18" stroke={rainbow ? '#FACC15' : color} strokeWidth="1.5" strokeOpacity="0.8" />
          <line x1="92" y1="27" x2="50" y2="18" stroke={rainbow ? '#FB923C' : color} strokeWidth="1.4" strokeOpacity="0.65" />
          <line x1="8" y1="27" x2="50" y2="18" stroke={rainbow ? '#F87171' : color} strokeWidth="1.4" strokeOpacity="0.65" />
          <line x1="92" y1="73" x2="80" y2="68" stroke={rainbow ? '#4ADE80' : color} strokeWidth="1.5" strokeOpacity="0.75" />
          <line x1="8" y1="73" x2="20" y2="68" stroke={rainbow ? '#C084FC' : color} strokeWidth="1.5" strokeOpacity="0.75" />
          <line x1="50" y1="96" x2="80" y2="68" stroke={rainbow ? '#38BDF8' : color} strokeWidth="1.4" strokeOpacity="0.7" />
          <line x1="50" y1="96" x2="20" y2="68" stroke={rainbow ? '#F472B6' : color} strokeWidth="1.4" strokeOpacity="0.7" />
          {cracked && (
            <polyline
              points="26,28 44,46 38,56 62,74"
              fill="none"
              stroke="#FB7185"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
          )}
        </svg>

        <span
          className="font-display"
          style={{
            position: 'absolute',
            fontSize: size * 0.34,
            fontWeight: 800,
            color: '#FFFBEB',
            textShadow: rainbow
              ? '0 0 10px #FACC15, 0 0 18px #38BDF8, 0 2px 4px rgba(0,0,0,0.95)'
              : `0 0 10px ${color}, 0 2px 4px rgba(0,0,0,0.9)`,
            lineHeight: 1,
            userSelect: 'none',
          }}
        >
          {value}
        </span>
      </motion.div>
    </div>
  );
}

function SpotlightCard({ item }) {
  const opt = resolveRollOption(item.skillId || item.statKey || 'D20');
  const maxSides = Number(item.sides || 20);
  const hasBonusStep =
    Number(item.mod || 0) !== 0 &&
    item.chosen !== null &&
    item.chosen !== undefined;

  const [phase, setPhase] = useState('spin');
  const [spinVal, setSpinVal] = useState(() => Math.floor(Math.random() * maxSides) + 1);

  useEffect(() => {
    const iv = setInterval(() => {
      setSpinVal(Math.floor(Math.random() * maxSides) + 1);
    }, 45);

    const t1 = setTimeout(() => {
      clearInterval(iv);
      setPhase(hasBonusStep ? 'bonus' : 'done');
    }, 560);

    let t2 = null;
    if (hasBonusStep) {
      t2 = setTimeout(() => {
        setPhase('done');
      }, 960);
    }

    return () => {
      clearInterval(iv);
      clearTimeout(t1);
      if (t2) clearTimeout(t2);
    };
  }, [item.id, maxSides, hasBonusStep]);

  const isDone = phase === 'done';
  const isRainbowCrit = isDone && Boolean(item.isNat20);
  const activeColor = isDone
    ? item.isNat20
      ? '#FACC15'
      : item.isNat1
        ? '#FB7185'
        : opt.color
    : opt.color;
  const activeSecondary = isDone && item.isNat20 ? '#FFFBEB' : opt.secondary;

  const displayNum =
    phase === 'spin'
      ? spinVal
      : phase === 'bonus'
        ? item.chosen
        : item.total;

  const modNum = Number(item.mod || 0);
  const modText = modNum > 0 ? `+${modNum}` : `${modNum}`;
  const isPairRoll = Array.isArray(item.rolls) && item.rolls.length === 2 && (item.mode === 'avs' || item.mode === 'dis');

  let keptIdx = 0;
  if (isPairRoll) {
    keptIdx = item.rolls[0] === item.chosen ? 0 : 1;
  }

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -16, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.94 }}
      transition={{ duration: 0.2 }}
      className="glass-panel"
      style={{
        position: 'relative',
        padding: '9px 14px',
        minWidth: 248,
        maxWidth: 'min(370px, calc(100vw - 24px))',
        border: isRainbowCrit ? '2px solid transparent' : undefined,
        borderColor: isRainbowCrit ? undefined : activeColor,
        background: isRainbowCrit
          ? `linear-gradient(rgba(14, 15, 28, 0.95), rgba(14, 15, 28, 0.95)) padding-box, ${RAINBOW_LINEAR} border-box`
          : 'rgba(12, 14, 24, 0.94)',
        boxShadow: isRainbowCrit
          ? '0 0 26px rgba(56, 189, 248, 0.45), 0 0 42px rgba(192, 132, 252, 0.4), 0 0 20px rgba(250, 204, 21, 0.4)'
          : isDone && item.isNat1
            ? '0 0 30px rgba(251, 113, 133, 0.48)'
            : `0 8px 28px rgba(0, 0, 0, 0.55), 0 0 22px ${activeColor}33`,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
      }}
    >
      <FacetedD20
        value={displayNum}
        color={activeColor}
        secondary={activeSecondary}
        size={56}
        spinning={phase === 'spin'}
        burst={isDone}
        cracked={isDone && item.isNat1}
        rainbow={isRainbowCrit}
      />

      <div style={{ display: 'grid', gap: 2, minWidth: 0, flex: 1, textAlign: 'left' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
          {item.secret && (
            <span
              className="badge-pill"
              style={{
                padding: '1px 6px',
                fontSize: '0.62rem',
                fontWeight: 800,
                color: '#E879F9',
                borderColor: 'rgba(232, 121, 249, 0.55)',
                background: 'rgba(168, 85, 247, 0.2)',
              }}
            >
              <Lock size={9} /> ทอยลับ GM
            </span>
          )}
          {opt.kind === 'skill' ? (
            <span
              className="badge-pill"
              style={{
                padding: '1px 6px',
                fontSize: '0.62rem',
                fontWeight: 800,
                color: opt.color,
                borderColor: opt.border,
                background: opt.bg,
              }}
            >
              {opt.label} ({opt.statKey})
            </span>
          ) : (
            opt.statKey !== 'D20' && (
              <span
                className="badge-pill"
                style={{
                  padding: '1px 6px',
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  color: opt.color,
                  borderColor: opt.border,
                  background: opt.bg,
                }}
              >
                {opt.label} · {opt.labelTh}
              </span>
            )
          )}
          {isRainbowCrit && (
            <span
              className="badge-pill"
              style={{
                padding: '1px 7px',
                fontSize: '0.65rem',
                fontWeight: 800,
                color: '#0D101B',
                background: RAINBOW_LINEAR,
                borderColor: 'rgba(255, 255, 255, 0.75)',
                boxShadow: '0 0 14px rgba(56, 189, 248, 0.65)',
              }}
            >
              <Sparkles size={10} /> NAT 20!
            </span>
          )}
          {isDone && item.isNat1 && (
            <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#FB7185', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Skull size={11} /> NAT 1!
            </span>
          )}
        </div>

        <div
          style={{
            fontSize: '0.77rem',
            fontWeight: 700,
            color: item.actorColor || opt.color,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.actorName} · {item.label}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          {phase === 'spin' ? (
            <span style={{ color: opt.secondary }}>กำลังทอย {item.formula}...</span>
          ) : phase === 'bonus' ? (
            <motion.span
              initial={{ x: 18, opacity: 0, scale: 1.2 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              transition={{ duration: 0.24 }}
              style={{
                fontWeight: 800,
                color: modNum >= 0 ? opt.color : '#FB7185',
                background: modNum >= 0 ? opt.bg : 'rgba(251, 113, 133, 0.16)',
                border: `1px solid ${modNum >= 0 ? opt.border : 'rgba(251, 113, 133, 0.5)'}`,
                padding: '1px 7px',
                borderRadius: 999,
              }}
            >
              หน้าเต๋า {item.chosen} {modText} ({opt.kind === 'skill' ? opt.label : opt.statKey || 'Mod'})
            </motion.span>
          ) : (
            <>
              {isPairRoll && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: '0.64rem', fontWeight: 800, color: item.mode === 'avs' ? '#4ADE80' : '#F87171' }}>
                    {item.mode.toUpperCase()}
                  </span>
                  {item.rolls.map((val, idx) => (
                    <span
                      key={idx}
                      className="font-display"
                      style={{
                        padding: '0 5px',
                        borderRadius: 5,
                        fontWeight: 800,
                        fontSize: '0.72rem',
                        color: idx === keptIdx ? '#FFFBEB' : 'var(--text-muted)',
                        background: idx === keptIdx ? opt.bg : 'rgba(255,255,255,0.05)',
                        border: idx === keptIdx ? `1px solid ${opt.border}` : '1px solid transparent',
                        textDecoration: idx === keptIdx ? 'none' : 'line-through',
                        opacity: idx === keptIdx ? 1 : 0.45,
                      }}
                    >
                      {val}
                    </span>
                  ))}
                </span>
              )}
              <span>{item.breakdown}</span>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}

export default function DiceSpotlightOverlay() {
  const spotlightRolls = useCombatStore((s) => s.spotlightRolls);

  if (typeof document === 'undefined' || spotlightRolls.length === 0) return null;

  return createPortal(
    <div
      style={{
        position: 'fixed',
        top: 'calc(58px + var(--safe-top))',
        left: 0,
        right: 0,
        zIndex: 62,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 7,
        padding: '0 12px',
        pointerEvents: 'none',
      }}
    >
      <AnimatePresence>
        {spotlightRolls.map((item) => (
          <SpotlightCard key={item.id} item={item} />
        ))}
      </AnimatePresence>
    </div>,
    document.body
  );
}