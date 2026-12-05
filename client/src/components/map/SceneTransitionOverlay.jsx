import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { getMapPreset, resolveSceneLocationIcon } from '@shared/mapPresets.js';
import { useMapStore } from '../../store/useMapStore.js';
import SceneLocationIcon from './SceneLocationIcon.jsx';

const RUNE_GLYPHS = ['ᚠ', 'ᚢ', 'ᚦ', 'ᚨ', 'ᚱ', 'ᚲ', 'ᚷ', 'ᚹ', 'ᚺ', 'ᚾ', 'ᛁ', 'ᛃ'];

const EDGE_FLAME_EMBERS = Array.from({ length: 24 }, (_, i) => {
  const edge = i % 4;
  const spread = ((i * 37) % 88) + 6;
  const size = 4 + ((i * 7) % 7);
  const delay = ((i * 13) % 18) * 0.14;
  const dur = 1.15 + ((i * 11) % 9) * 0.12;
  return { id: i, edge, spread, size, delay, dur };
});

const INWARD_MOTES = Array.from({ length: 16 }, (_, i) => {
  const angle = (i / 16) * Math.PI * 2;
  const dist = 210 + (i % 3) * 58;
  return {
    id: i,
    sx: Math.cos(angle) * dist,
    sy: Math.sin(angle) * dist,
    size: 4 + (i % 3) * 2,
    delay: 0.8 + (i % 6) * 0.32,
  };
});

const BURST_SPARKS = Array.from({ length: 18 }, (_, i) => {
  const angle = (i / 18) * Math.PI * 2 + (i % 2) * 0.08;
  const dist = 340 + (i % 4) * 120;
  return {
    id: i,
    tx: Math.cos(angle) * dist,
    ty: Math.sin(angle) * dist,
    rot: (angle * 180) / Math.PI,
    len: 46 + (i % 3) * 28,
    delay: (i % 4) * 0.035,
  };
});

function buildStarPolygonPoints(points, outerR, innerR, rotDeg = -90) {
  const coords = [];
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const rad = ((i * 180) / points + rotDeg) * (Math.PI / 180);
    coords.push(`${(Math.cos(rad) * r).toFixed(1)},${(Math.sin(rad) * r).toFixed(1)}`);
  }
  return coords.join(' ');
}

function buildFlameCrownPath(petals = 16, outerR = 135, innerR = 96) {
  const pts = [];
  for (let i = 0; i < petals * 2; i++) {
    const rad = (i / (petals * 2)) * Math.PI * 2;
    const wobble = i % 2 === 0 ? outerR + (i % 4 === 0 ? 14 : 0) : innerR - (i % 3 === 0 ? 6 : 0);
    pts.push({ x: Math.cos(rad) * wobble, y: Math.sin(rad) * wobble });
  }
  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length; i++) {
    const cur = pts[i];
    const next = pts[(i + 1) % pts.length];
    const midX = (cur.x + next.x) / 2;
    const midY = (cur.y + next.y) / 2;
    d += ` Q ${cur.x.toFixed(1)} ${cur.y.toFixed(1)} ${midX.toFixed(1)} ${midY.toFixed(1)}`;
  }
  return d + ' Z';
}

const FLAME_CROWN_OUTER = buildFlameCrownPath(18, 146, 100);
const FLAME_CROWN_INNER = buildFlameCrownPath(12, 120, 82);
const HEX_TRI_A = buildStarPolygonPoints(3, 128, 64, -90);
const HEX_TRI_B = buildStarPolygonPoints(3, 128, 64, 90);
const OCTA_STAR = buildStarPolygonPoints(8, 178, 134, -90);

function TopLocationCrest({ iconId, presetId, accent, bg, size = 28 }) {
  return (
    <div
      style={{
        width: size + 24,
        height: size + 24,
        borderRadius: '50%',
        display: 'grid',
        placeItems: 'center',
        background: bg || `radial-gradient(circle, ${accent}30 0%, rgba(10, 14, 22, 0.72) 72%)`,
        border: `1.5px solid ${accent}99`,
        boxShadow: `0 0 22px ${accent}55, inset 0 0 12px ${accent}26`,
      }}
    >
      <SceneLocationIcon iconId={iconId} presetId={presetId} size={size} color={accent} strokeWidth={1.9} />
    </div>
  );
}

// 1. คัตเปลี่ยนธรรมดาสำหรับแมพที่เชื่อมกัน (เฟดดำนุ่มไว ~1.2 วิ สลับฉากกลางจังหวะมืดที่ 0.42s)
function QuickCutOverlay({ transition, iconId }) {
  return (
    <motion.div
      key={transition.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      exit={{ opacity: 0 }}
      transition={{ duration: 1.2, times: [0, 0.3, 0.58, 1], ease: 'easeInOut' }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 95,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        pointerEvents: 'none',
        background: 'rgba(5, 7, 13, 0.96)',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 6, scale: 0.96 }}
        animate={{ opacity: [0, 1, 1, 0], y: [6, 0, 0, -4], scale: [0.96, 1, 1, 1.02] }}
        transition={{ duration: 1.05, delay: 0.1, times: [0, 0.25, 0.72, 1], ease: 'easeOut' }}
        style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          textAlign: 'center',
          maxWidth: 'min(480px, 92vw)',
        }}
      >
        <TopLocationCrest
          iconId={iconId}
          presetId={transition.presetId}
          accent="#E2E8F0"
          bg="radial-gradient(circle, rgba(226, 232, 240, 0.16) 0%, rgba(15, 23, 42, 0.65) 75%)"
          size={24}
        />

        <div
          style={{
            fontSize: 'clamp(1.2rem, 3.4vw, 1.7rem)',
            fontWeight: 800,
            color: '#F8FAFC',
            letterSpacing: '0.03em',
            textShadow: '0 2px 14px rgba(0, 0, 0, 0.9)',
            lineHeight: 1.25,
          }}
        >
          {transition.name}
        </div>
      </motion.div>
    </motion.div>
  );
}

// 2. คัตซีนวาร์ปตราประทับภารกิจโทนเขียว #758C42
function QuestSealWarpOverlay({ transition, iconId }) {
  return (
    <motion.div
      key={transition.id}
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      exit={{ opacity: 0 }}
      transition={{ duration: 6.3, times: [0, 0.05, 0.92, 1], ease: 'easeInOut' }}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 96,
        overflow: 'hidden',
        pointerEvents: 'none',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <style>{`
        @keyframes qswSpinCW {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }
        @keyframes qswSpinCCW {
          from { transform: rotate(360deg); }
          to { transform: rotate(0deg); }
        }
        @keyframes qswEdgeFlicker {
          0%, 100% { opacity: 0.72; transform: scaleY(1); }
          45% { opacity: 1; transform: scaleY(1.16); }
          75% { opacity: 0.82; transform: scaleY(0.94); }
        }
        @keyframes qswSideFlicker {
          0%, 100% { opacity: 0.68; transform: scaleX(1); }
          50% { opacity: 1; transform: scaleX(1.18); }
        }
      `}</style>

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.55, 0.88, 1, 0.96, 0] }}
        transition={{ duration: 6.2, times: [0, 0.14, 0.42, 0.62, 0.82, 1], ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          inset: 0,
          background:
            'radial-gradient(circle at 50% 50%, rgba(14, 22, 9, 0.18) 14%, rgba(12, 20, 7, 0.74) 56%, rgba(4, 8, 3, 0.97) 92%)',
        }}
      />

      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: [0, 0.55, 0.92, 1, 0] }}
        transition={{ duration: 4.5, times: [0, 0.22, 0.58, 0.78, 1], ease: 'easeInOut' }}
        style={{ position: 'absolute', inset: 0, mixBlendMode: 'screen' }}
      >
        <div
          style={{
            position: 'absolute',
            left: '-6%',
            right: '-6%',
            bottom: -10,
            height: '28vh',
            transformOrigin: 'bottom center',
            animation: 'qswEdgeFlicker 1.35s ease-in-out infinite',
            background:
              'radial-gradient(ellipse at 20% 100%, rgba(117,140,66,0.78) 0%, transparent 58%), radial-gradient(ellipse at 50% 100%, rgba(163,201,91,0.82) 0%, rgba(117,140,66,0.42) 38%, transparent 72%), radial-gradient(ellipse at 82% 100%, rgba(132,168,72,0.78) 0%, transparent 58%)',
            filter: 'blur(12px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            left: '-6%',
            right: '-6%',
            top: -10,
            height: '22vh',
            transformOrigin: 'top center',
            animation: 'qswEdgeFlicker 1.6s ease-in-out infinite reverse',
            background:
              'radial-gradient(ellipse at 28% 0%, rgba(117,140,66,0.68) 0%, transparent 56%), radial-gradient(ellipse at 72% 0%, rgba(154,184,86,0.72) 0%, transparent 60%)',
            filter: 'blur(14px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '-5%',
            bottom: '-5%',
            left: -10,
            width: '16vw',
            transformOrigin: 'left center',
            animation: 'qswSideFlicker 1.45s ease-in-out infinite',
            background:
              'radial-gradient(ellipse at 0% 35%, rgba(117,140,66,0.75) 0%, transparent 68%), radial-gradient(ellipse at 0% 72%, rgba(163,201,91,0.72) 0%, transparent 68%)',
            filter: 'blur(14px)',
          }}
        />
        <div
          style={{
            position: 'absolute',
            top: '-5%',
            bottom: '-5%',
            right: -10,
            width: '16vw',
            transformOrigin: 'right center',
            animation: 'qswSideFlicker 1.55s ease-in-out infinite reverse',
            background:
              'radial-gradient(ellipse at 100% 30%, rgba(154,184,86,0.72) 0%, transparent 68%), radial-gradient(ellipse at 100% 68%, rgba(117,140,66,0.78) 0%, transparent 68%)',
            filter: 'blur(14px)',
          }}
        />

        {EDGE_FLAME_EMBERS.map((em) => {
          const posStyle =
            em.edge === 0
              ? { bottom: '2%', left: `${em.spread}%` }
              : em.edge === 1
                ? { top: '2%', left: `${em.spread}%` }
                : em.edge === 2
                  ? { left: '2%', top: `${em.spread}%` }
                  : { right: '2%', top: `${em.spread}%` };
          const drift =
            em.edge === 0
              ? { y: [0, -78], x: [0, (em.id % 2 === 0 ? 1 : -1) * 18] }
              : em.edge === 1
                ? { y: [0, 62], x: [0, (em.id % 2 === 0 ? -1 : 1) * 16] }
                : em.edge === 2
                  ? { x: [0, 74], y: [0, -24] }
                  : { x: [0, -74], y: [0, -24] };
          return (
            <motion.span
              key={em.id}
              initial={{ opacity: 0, scale: 0.4 }}
              animate={{ opacity: [0, 0.95, 0], scale: [0.4, 1.15, 0.2], ...drift }}
              transition={{ duration: em.dur, delay: em.delay, repeat: 2, ease: 'easeOut' }}
              style={{
                position: 'absolute',
                width: em.size,
                height: em.size,
                borderRadius: '50%',
                background: em.id % 3 === 0 ? '#E4F7A3' : em.id % 2 === 0 ? '#A3C95B' : '#758C42',
                boxShadow: '0 0 12px #A3C95B, 0 0 22px #758C42',
                ...posStyle,
              }}
            />
          );
        })}
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.45 }}
        animate={{ opacity: [0, 0.35, 0.72, 1, 0], scale: [0.45, 0.82, 1.05, 1.28, 1.6] }}
        transition={{ duration: 4.1, times: [0, 0.25, 0.58, 0.85, 1], ease: 'easeInOut' }}
        style={{
          position: 'absolute',
          width: 'min(74vmin, 520px)',
          height: 'min(74vmin, 520px)',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, rgba(226, 247, 160, 0.62) 0%, rgba(163, 201, 91, 0.42) 32%, rgba(117, 140, 66, 0.24) 60%, transparent 78%)',
          filter: 'blur(20px)',
          mixBlendMode: 'screen',
        }}
      />

      <div style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, mixBlendMode: 'screen' }}>
        {INWARD_MOTES.map((m) => (
          <motion.span
            key={m.id}
            initial={{ x: m.sx, y: m.sy, opacity: 0, scale: 0.5 }}
            animate={{ x: 0, y: 0, opacity: [0, 0.95, 0], scale: [0.5, 1.2, 0.2] }}
            transition={{ duration: 1.15, delay: m.delay, ease: 'easeIn' }}
            style={{
              position: 'absolute',
              width: m.size,
              height: m.size,
              marginLeft: -m.size / 2,
              marginTop: -m.size / 2,
              borderRadius: '50%',
              background: m.id % 2 === 0 ? '#DDF39B' : '#95B952',
              boxShadow: '0 0 10px #A3C95B',
            }}
          />
        ))}
      </div>

      <motion.div
        initial={{ opacity: 0, scale: 0.72 }}
        animate={{ opacity: [0, 1, 1, 1, 0], scale: [0.72, 0.96, 1.02, 0.92, 1.38] }}
        transition={{ duration: 3.9, times: [0, 0.14, 0.76, 0.88, 1], ease: 'easeInOut' }}
        style={{
          position: 'relative',
          width: 'min(76vmin, 520px)',
          height: 'min(76vmin, 520px)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        <svg viewBox="-260 -260 520 520" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
          <defs>
            <filter id="qswGlowSoft" x="-35%" y="-35%" width="170%" height="170%">
              <feGaussianBlur stdDeviation="4" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <filter id="qswGlowStrong" x="-45%" y="-45%" width="190%" height="190%">
              <feGaussianBlur stdDeviation="8" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
            <radialGradient id="qswCoreGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#F5FDE4" stopOpacity="1" />
              <stop offset="42%" stopColor="#B9DA6B" stopOpacity="0.92" />
              <stop offset="78%" stopColor="#758C42" stopOpacity="0.65" />
              <stop offset="100%" stopColor="#758C42" stopOpacity="0" />
            </radialGradient>
          </defs>

          <motion.g
            initial={{ opacity: 0, scale: 0.78 }}
            animate={{ opacity: [0, 0.92, 1], scale: 1 }}
            transition={{ duration: 0.95, delay: 0.05, ease: 'easeOut' }}
            filter="url(#qswGlowSoft)"
          >
            <g style={{ animation: 'qswSpinCW 14s linear infinite' }}>
              <circle cx="0" cy="0" r="240" fill="none" stroke="#758C42" strokeWidth="3.2" opacity="0.95" />
              <circle cx="0" cy="0" r="228" fill="none" stroke="#A3C95B" strokeWidth="1.5" strokeDasharray="14 8" opacity="0.88" />
              <circle cx="0" cy="0" r="202" fill="none" stroke="#758C42" strokeWidth="2.2" opacity="0.9" />
              {Array.from({ length: 24 }, (_, idx) => {
                const a = (idx / 24) * Math.PI * 2;
                const r1 = idx % 2 === 0 ? 228 : 233;
                return (
                  <line
                    key={idx}
                    x1={(Math.cos(a) * r1).toFixed(1)}
                    y1={(Math.sin(a) * r1).toFixed(1)}
                    x2={(Math.cos(a) * 240).toFixed(1)}
                    y2={(Math.sin(a) * 240).toFixed(1)}
                    stroke={idx % 2 === 0 ? '#CBE87A' : '#758C42'}
                    strokeWidth={idx % 2 === 0 ? 2.2 : 1.3}
                  />
                );
              })}
              {RUNE_GLYPHS.map((glyph, idx) => {
                const deg = (idx / RUNE_GLYPHS.length) * 360;
                const rad = ((deg - 90) * Math.PI) / 180;
                const gx = Math.cos(rad) * 215;
                const gy = Math.sin(rad) * 215;
                return (
                  <text
                    key={idx}
                    x={gx.toFixed(1)}
                    y={gy.toFixed(1)}
                    textAnchor="middle"
                    dominantBaseline="central"
                    fill="#D4EE8B"
                    fontSize="15"
                    fontWeight="700"
                    transform={`rotate(${deg}, ${gx.toFixed(1)}, ${gy.toFixed(1)})`}
                  >
                    {glyph}
                  </text>
                );
              })}
            </g>
          </motion.g>

          <motion.g
            initial={{ opacity: 0, scale: 0.65 }}
            animate={{ opacity: [0, 0.95, 1], scale: 1 }}
            transition={{ duration: 0.85, delay: 0.85, ease: 'easeOut' }}
            filter="url(#qswGlowSoft)"
          >
            <g style={{ animation: 'qswSpinCCW 9.5s linear infinite' }}>
              <circle cx="0" cy="0" r="182" fill="none" stroke="#9AB856" strokeWidth="2.6" opacity="0.95" />
              <polygon points={OCTA_STAR} fill="rgba(117, 140, 66, 0.12)" stroke="#B9DA6B" strokeWidth="2.2" />
              <circle cx="0" cy="0" r="154" fill="none" stroke="#CBE87A" strokeWidth="1.5" strokeDasharray="6 10" />
              {Array.from({ length: 8 }, (_, idx) => {
                const a = (idx / 8) * Math.PI * 2;
                return (
                  <circle
                    key={idx}
                    cx={(Math.cos(a) * 182).toFixed(1)}
                    cy={(Math.sin(a) * 182).toFixed(1)}
                    r="5.5"
                    fill="#E6F8A8"
                    stroke="#758C42"
                    strokeWidth="2"
                  />
                );
              })}
            </g>
          </motion.g>

          <motion.g
            initial={{ opacity: 0, scale: 0.52 }}
            animate={{ opacity: [0, 1, 1], scale: 1 }}
            transition={{ duration: 0.78, delay: 1.65, ease: 'easeOut' }}
            filter="url(#qswGlowStrong)"
          >
            <g style={{ animation: 'qswSpinCW 5.6s linear infinite' }}>
              <circle cx="0" cy="0" r="130" fill="none" stroke="#C6E676" strokeWidth="3" />
              <polygon points={HEX_TRI_A} fill="none" stroke="#B9DA6B" strokeWidth="2.4" />
              <polygon points={HEX_TRI_B} fill="none" stroke="#E4F7A4" strokeWidth="2.2" />
              <circle cx="0" cy="0" r="98" fill="none" stroke="#F4FDE1" strokeWidth="1.6" strokeDasharray="24 12" />
            </g>
          </motion.g>

          <motion.g
            initial={{ opacity: 0, scale: 0.35 }}
            animate={{ opacity: [0, 1, 1], scale: [0.35, 1.08, 1.02] }}
            transition={{ duration: 0.85, delay: 2.35, ease: 'easeOut' }}
            filter="url(#qswGlowStrong)"
          >
            <g style={{ animation: 'qswSpinCCW 3.4s linear infinite' }}>
              <circle cx="0" cy="0" r="76" fill="url(#qswCoreGrad)" />
              <circle cx="0" cy="0" r="64" fill="none" stroke="#F4FDE1" strokeWidth="2.8" />
              <circle cx="0" cy="0" r="46" fill="none" stroke="#CBE87A" strokeWidth="1.8" strokeDasharray="8 6" />
              {Array.from({ length: 4 }, (_, idx) => {
                const a = (idx / 4) * Math.PI * 2;
                return (
                  <path
                    key={idx}
                    d="M 0 -62 L 10 -16 L 0 -6 L -10 -16 Z"
                    fill="#F4FDE1"
                    transform={`rotate(${(a * 180) / Math.PI})`}
                    opacity="0.95"
                  />
                );
              })}
              <circle cx="0" cy="0" r="14" fill="#F7FEE7" />
            </g>
          </motion.g>
        </svg>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: [0, 1, 1, 0], y: [12, 0, 0, -6] }}
        transition={{ duration: 2.95, delay: 0.55, times: [0, 0.16, 0.84, 1], ease: 'easeOut' }}
        style={{
          position: 'absolute',
          bottom: '7vh',
          zIndex: 4,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 5,
          textAlign: 'center',
          padding: '10px 22px',
          borderRadius: 14,
          background: 'rgba(8, 14, 5, 0.8)',
          border: '1px solid rgba(163, 201, 91, 0.48)',
          boxShadow: '0 8px 28px rgba(0, 0, 0, 0.65), 0 0 22px rgba(117, 140, 66, 0.32)',
          backdropFilter: 'blur(6px)',
          maxWidth: 'min(90vw, 480px)',
        }}
      >
        <SceneLocationIcon iconId={iconId} presetId={transition.presetId} size={20} color="#CBE87A" />
        <span style={{ fontSize: '0.7rem', fontWeight: 800, letterSpacing: '0.16em', color: '#CBE87A' }}>
          ตราประทับภารกิจทำงาน · กำลังเคลื่อนย้าย
        </span>
        <div
          style={{
            fontSize: 'clamp(1.02rem, 2.6vw, 1.32rem)',
            fontWeight: 800,
            color: '#F5FDE4',
            textShadow: '0 0 18px rgba(163, 201, 91, 0.85), 0 2px 8px rgba(0, 0, 0, 0.9)',
          }}
        >
          {transition.name}
        </div>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.04, rotate: 0 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.04, 1.6, 5.2, 6.2], rotate: [0, 28, 72, 95] }}
        transition={{ duration: 1.55, delay: 3.55, times: [0, 0.24, 0.56, 1], ease: [0.16, 1, 0.3, 1] }}
        style={{
          position: 'absolute',
          width: 'min(62vmin, 420px)',
          height: 'min(62vmin, 420px)',
          display: 'grid',
          placeItems: 'center',
          mixBlendMode: 'screen',
        }}
      >
        <svg viewBox="-165 -165 330 330" style={{ width: '100%', height: '100%', overflow: 'visible' }}>
          <path d={FLAME_CROWN_OUTER} fill="#758C42" opacity="0.92" />
          <path d={FLAME_CROWN_INNER} fill="#B9DA6B" opacity="0.96" />
          <circle cx="0" cy="0" r="72" fill="#F4FDE1" opacity="0.98" />
        </svg>
      </motion.div>

      <motion.div
        initial={{ opacity: 0, scale: 0.08 }}
        animate={{ opacity: [0, 0.98, 1, 0.82, 0], scale: [0.08, 1.45, 2.4, 2.8, 3.1] }}
        transition={{ duration: 1.32, delay: 3.58, times: [0, 0.22, 0.4, 0.65, 1], ease: [0.18, 0.9, 0.26, 1] }}
        style={{
          position: 'absolute',
          width: '125vmax',
          height: '125vmax',
          borderRadius: '50%',
          background:
            'radial-gradient(circle, #F5FDE4 0%, #CBE87A 18%, #9AB856 38%, #758C42 62%, #394A1C 84%, rgba(12, 20, 7, 0.96) 100%)',
          boxShadow: '0 0 120px 40px rgba(117, 140, 66, 0.95)',
        }}
      />

      <div style={{ position: 'absolute', left: '50%', top: '50%', width: 0, height: 0, mixBlendMode: 'screen' }}>
        {BURST_SPARKS.map((sp) => (
          <motion.span
            key={sp.id}
            initial={{ x: 0, y: 0, opacity: 0, scaleX: 0.2 }}
            animate={{ x: sp.tx, y: sp.ty, opacity: [0, 1, 0.9, 0], scaleX: [0.2, 1.35, 0.8, 0.1] }}
            transition={{ duration: 0.95, delay: 3.62 + sp.delay, ease: 'easeOut' }}
            style={{
              position: 'absolute',
              width: sp.len,
              height: 5,
              marginLeft: -sp.len / 2,
              marginTop: -2.5,
              borderRadius: 999,
              transform: `rotate(${sp.rot}deg)`,
              background: 'linear-gradient(90deg, rgba(117,140,66,0), #A3C95B 45%, #F5FDE4 100%)',
              boxShadow: '0 0 14px #B9DA6B',
            }}
          />
        ))}
      </div>

      {/* ป้ายชื่อฉากใหม่กลางจอ (ไอคอนบรรทัดบนสุดตรงกลางเหนือชื่อสถานที่) */}
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 10 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.92, 1, 1, 1.03], y: [10, 0, 0, -6] }}
        transition={{ duration: 2.05, delay: 4.15, times: [0, 0.16, 0.78, 1], ease: 'easeOut' }}
        style={{
          position: 'absolute',
          zIndex: 8,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 10,
          textAlign: 'center',
          padding: '22px 38px',
          borderRadius: 18,
          background:
            'radial-gradient(ellipse at center, rgba(10, 18, 6, 0.9) 0%, rgba(16, 28, 9, 0.8) 70%, rgba(10, 18, 6, 0.6) 100%)',
          border: '1.5px solid rgba(163, 201, 91, 0.68)',
          boxShadow: '0 14px 48px rgba(0, 0, 0, 0.8), 0 0 38px rgba(117, 140, 66, 0.55)',
          backdropFilter: 'blur(8px)',
          maxWidth: 'min(92vw, 560px)',
        }}
      >
        <TopLocationCrest
          iconId={iconId}
          presetId={transition.presetId}
          accent="#D8F092"
          bg="radial-gradient(circle, rgba(163, 201, 91, 0.34) 0%, rgba(14, 24, 8, 0.82) 72%)"
          size={30}
        />

        <span style={{ fontSize: '0.73rem', fontWeight: 800, letterSpacing: '0.18em', color: '#CBE87A' }}>
          เดินทางมาถึงพื้นที่ใหม่
        </span>

        <div style={{ width: 170, height: 1.5, background: 'linear-gradient(90deg, transparent, #A3C95B, transparent)' }} />

        <div
          style={{
            fontSize: 'clamp(1.5rem, 4.4vw, 2.35rem)',
            fontWeight: 900,
            color: '#F7FEE7',
            textShadow: '0 0 26px rgba(163, 201, 91, 0.95), 0 4px 16px rgba(0, 0, 0, 0.95)',
            lineHeight: 1.25,
          }}
        >
          {transition.name}
        </div>

        <div style={{ width: 110, height: 1.5, background: 'linear-gradient(90deg, transparent, #758C42, transparent)' }} />

        {transition.carriedCount > 0 && (
          <div style={{ fontSize: '0.84rem', fontWeight: 700, color: '#E6F8A8', textShadow: '0 2px 10px rgba(0, 0, 0, 0.9)' }}>
            ปาร์ตี้ {transition.carriedCount} คนเคลื่อนย้ายมาถึงแล้ว
          </div>
        )}
      </motion.div>
    </motion.div>
  );
}

// 3. ตัดฉากปกติ (ไอคอนบรรทัดบนสุดตรงกลางเหนือชื่อสถานที่ ไม่มีอิโมจิ)
export default function SceneTransitionOverlay() {
  const transition = useMapStore((s) => s.sceneTransition);

  if (typeof document === 'undefined') return null;

  const preset = getMapPreset(transition?.presetId);
  const accent = preset.gridColor || '#F2C679';
  const iconId = resolveSceneLocationIcon(transition?.locationIcon, transition?.presetId);
  const type = transition?.transitionType || 'standard';

  return createPortal(
    <AnimatePresence>
      {transition && type === 'seal_warp' ? (
        <QuestSealWarpOverlay key={transition.id} transition={transition} iconId={iconId} />
      ) : transition && type === 'quick_cut' ? (
        <QuickCutOverlay key={transition.id} transition={transition} iconId={iconId} />
      ) : transition ? (
        <motion.div
          key={transition.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: [0, 1, 1, 0] }}
          exit={{ opacity: 0 }}
          transition={{ duration: 1.65, times: [0, 0.16, 0.76, 1], ease: 'easeInOut' }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 95,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 24,
            pointerEvents: 'none',
            background: `radial-gradient(circle at 50% 48%, ${preset.accentColor}F0 0%, rgba(5, 7, 14, 0.96) 70%)`,
            backdropFilter: 'blur(8px)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.38, ease: 'easeOut' }}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: 11,
              textAlign: 'center',
              maxWidth: 'min(520px, 100%)',
            }}
          >
            <TopLocationCrest iconId={iconId} presetId={transition.presetId} accent={accent} size={30} />

            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: accent,
                opacity: 0.92,
              }}
            >
              เดินทางสู่พื้นที่ใหม่
            </span>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.45, delay: 0.08 }}
              style={{
                width: 180,
                height: 1.5,
                background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
              }}
            />

            <div
              style={{
                fontSize: 'clamp(1.45rem, 4.2vw, 2.2rem)',
                fontWeight: 800,
                color: '#FFFBEB',
                textShadow: `0 0 28px ${accent}99, 0 4px 16px rgba(0,0,0,0.85)`,
                lineHeight: 1.25,
              }}
            >
              {transition.name}
            </div>

            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: 0.45, delay: 0.12 }}
              style={{
                width: 120,
                height: 1.5,
                background: `linear-gradient(90deg, transparent, ${accent}, transparent)`,
              }}
            />

            {transition.carriedCount > 0 && (
              <div style={{ fontSize: '0.8rem', color: 'rgba(226, 232, 240, 0.85)', marginTop: 2 }}>
                ปาร์ตี้ {transition.carriedCount} คนมาถึงจุดทางเข้าแล้ว
              </div>
            )}
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>,
    document.body
  );
}
