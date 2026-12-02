import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, Skull, Lock } from 'lucide-react';
import { getStatTheme } from '@shared/statTheme.js';
import { useCombatStore } from '../../store/useCombatStore.js';

// รูปทรงลูกเต๋า 20 หน้าแบบเหลี่ยมอัญมณี (ใช้ซ้ำได้ทั้ง Spotlight และป๊อปอัป GM เรียกทอย)
export function FacetedD20({
  value,
  color = '#F2C679',
  secondary = '#FFFBEB',
  size = 64,
  spinning = false,
  burst = false,
  cracked = false,
}) {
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
      {/* วงแหวนระเบิดแสงเมื่อปิดผลลัพธ์ */}
      {burst && (
        <motion.div
          initial={{ scale: 0.6, opacity: 0.95 }}
          animate={{ scale: 1.95, opacity: 0 }}
          transition={{ duration: 0.55, ease: 'easeOut' }}
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: '50%',
            border: `2.5px solid ${color}`,
            boxShadow: `0 0 24px ${color}, inset 0 0 14px ${secondary}`,
            pointerEvents: 'none',
          }}
        />
      )}

      <motion.div
        animate={
          spinning
            ? { rotate: [0, 120, 240, 360], scale: [0.94, 1.07, 0.96, 1.04] }
            : burst
              ? { rotate: 0, scale: [1.26, 0.96, 1] }
              : { rotate: 0, scale: 1 }
        }
        transition={
          spinning
            ? { duration: 0.34, repeat: Infinity, ease: 'linear' }
            : { duration: 0.32, ease: 'easeOut' }
        }
        style={{
          width: size,
          height: size,
          position: 'relative',
          display: 'grid',
          placeItems: 'center',
          filter: `drop-shadow(0 0 ${burst ? 14 : 8}px ${color}99)`,
        }}
      >
        <svg viewBox="0 0 100 100" width={size} height={size} style={{ display: 'block' }}>
          <defs>
            <linearGradient id={`d20-bg-${color.replace('#', '')}`} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#1B1F34" />
              <stop offset="55%" stopColor="#0D101D" />
              <stop offset="100%" stopColor={color} stopOpacity="0.34" />
            </linearGradient>
          </defs>
          {/* กรอบหกเหลี่ยมภายนอกของ D20 */}
          <polygon
            points="50,4 92,27 92,73 50,96 8,73 8,27"
            fill={`url(#d20-bg-${color.replace('#', '')})`}
            stroke={color}
            strokeWidth="3.4"
            strokeLinejoin="round"
          />
          {/* เส้นเหลี่ยมหน้าสามเหลี่ยมภายใน */}
          <polygon
            points="50,18 80,68 20,68"
            fill={color}
            fillOpacity="0.14"
            stroke={secondary}
            strokeOpacity="0.6"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <line x1="50" y1="4" x2="50" y2="18" stroke={color} strokeWidth="1.5" strokeOpacity="0.72" />
          <line x1="92" y1="27" x2="50" y2="18" stroke={color} strokeWidth="1.3" strokeOpacity="0.45" />
          <line x1="8" y1="27" x2="50" y2="18" stroke={color} strokeWidth="1.3" strokeOpacity="0.45" />
          <line x1="92" y1="73" x2="80" y2="68" stroke={color} strokeWidth="1.5" strokeOpacity="0.65" />
          <line x1="8" y1="73" x2="20" y2="68" stroke={color} strokeWidth="1.5" strokeOpacity="0.65" />
          <line x1="50" y1="96" x2="80" y2="68" stroke={color} strokeWidth="1.3" strokeOpacity="0.5" />
          <line x1="50" y1="96" x2="20" y2="68" stroke={color} strokeWidth="1.3" strokeOpacity="0.5" />
          {/* รอยร้าวเมื่อออก Nat 1 */}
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
            textShadow: `0 0 10px ${color}, 0 2px 4px rgba(0,0,0,0.9)`,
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
  const theme = getStatTheme(item.statKey || 'D20');
  const maxSides = Number(item.sides || 20);
  const hasBonusStep =
    Number(item.mod || 0) !== 0 &&
    item.chosen !== null &&
    item.chosen !== undefined;

  // เฟส: 'spin' (0-560ms) -> 'bonus' (560-960ms ถ้ามี Mod) -> 'done' (960ms+)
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
  const activeColor = isDone
    ? item.isNat20
      ? '#FACC15'
      : item.isNat1
        ? '#FB7185'
        : theme.color
    : theme.color;
  const activeSecondary = isDone && item.isNat20 ? '#FFFBEB' : theme.secondary;

  const displayNum =
    phase === 'spin'
      ? spinVal
      : phase === 'bonus'
        ? item.chosen
        : item.total;

  const modNum = Number(item.mod || 0);
  const modText = modNum > 0 ? `+${modNum}` : `${modNum}`;
  const isPairRoll = Array.isArray(item.rolls) && item.rolls.length === 2 && (item.mode === 'avs' || item.mode === 'dis');

  // หาตำแหน่งลูกที่ถูกเลือกกรณี AVS / DIS เพื่อขีดฆ่าลูกที่ถูกทิ้ง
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
        padding: '9px 14px',
        minWidth: 248,
        maxWidth: 'min(360px, calc(100vw - 24px))',
        borderColor: activeColor,
        background: 'rgba(12, 14, 24, 0.94)',
        boxShadow: isDone && item.isNat20
          ? '0 0 36px rgba(250, 204, 21, 0.55)'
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
          {item.statKey && item.statKey !== 'D20' && (
            <span
              className="badge-pill"
              style={{
                padding: '1px 6px',
                fontSize: '0.62rem',
                fontWeight: 800,
                color: theme.color,
                borderColor: theme.border,
                background: theme.bg,
              }}
            >
              {theme.label} · {theme.labelTh}
            </span>
          )}
          {isDone && item.isNat20 && (
            <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#FACC15', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
              <Sparkles size={11} /> NAT 20!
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
            color: item.actorColor || theme.color,
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {item.actorName} · {item.label}
        </div>

        {/* แถวรายละเอียด / อนิเมชั่นโบนัสพุ่งเข้ารวมร่าง / ลูกเต๋าคู่ AVS-DIS */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
          {phase === 'spin' ? (
            <span style={{ color: theme.secondary }}>กำลังทอย {item.formula}...</span>
          ) : phase === 'bonus' ? (
            <motion.span
              initial={{ x: 18, opacity: 0, scale: 1.2 }}
              animate={{ x: 0, opacity: 1, scale: 1 }}
              transition={{ duration: 0.24 }}
              style={{
                fontWeight: 800,
                color: modNum >= 0 ? theme.color : '#FB7185',
                background: modNum >= 0 ? theme.bg : 'rgba(251, 113, 133, 0.16)',
                border: `1px solid ${modNum >= 0 ? theme.border : 'rgba(251, 113, 133, 0.5)'}`,
                padding: '1px 7px',
                borderRadius: 999,
              }}
            >
              หน้าเต๋า {item.chosen} {modText} ({item.statKey || 'Mod'})
            </motion.span>
          ) : (
            <>
              {isPairRoll && (
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                  <span style={{ fontSize: '0.64rem', fontWeight: 800, color: item.mode === 'avs' ? '#6EE7B7' : '#FB7185' }}>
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
                        background: idx === keptIdx ? theme.bg : 'rgba(255,255,255,0.05)',
                        border: idx === keptIdx ? `1px solid ${theme.border}` : '1px solid transparent',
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