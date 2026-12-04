import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';

export default function TurnEdgeGlow({
  active,
  color = '#F2C679',
  palette = null,
  characterName = '',
  round = 1,
}) {
  const [showBanner, setShowBanner] = useState(false);

  useEffect(() => {
    if (!active) {
      setShowBanner(false);
      return;
    }
    setShowBanner(true);
    const timer = setTimeout(() => setShowBanner(false), 2300);
    return () => clearTimeout(timer);
  }, [active, round]);

  if (!active) return null;

  const [c1, c2, c3] =
    Array.isArray(palette) && palette.length >= 3
      ? palette
      : [color, color, color];

  const edgeGradient = `linear-gradient(125deg, ${c1} 0%, ${c2} 50%, ${c3} 100%)`;

  return (
    <>
      {/* แสงฟุ้งขอบหน้าจอไล่เฉด 3 สีประจำตัว */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          pointerEvents: 'none',
          zIndex: 18,
          background: edgeGradient,
          maskImage:
            'radial-gradient(ellipse 84% 80% at 50% 50%, transparent 58%, rgba(0, 0, 0, 0.36) 82%, rgba(0, 0, 0, 0.88) 100%)',
          WebkitMaskImage:
            'radial-gradient(ellipse 84% 80% at 50% 50%, transparent 58%, rgba(0, 0, 0, 0.36) 82%, rgba(0, 0, 0, 0.88) 100%)',
          animation: 'turnEdgePulse 2.4s ease-in-out infinite',
        }}
      />

      {/* เส้นขอบเรืองแสงบางไล่เฉด 3 สีชิดขอบจอ */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          inset: 0,
          padding: 3,
          pointerEvents: 'none',
          zIndex: 18,
          background: edgeGradient,
          WebkitMask:
            'linear-gradient(#fff 0 0) content-box, linear-gradient(#fff 0 0)',
          WebkitMaskComposite: 'xor',
          maskComposite: 'exclude',
          opacity: 0.78,
        }}
      />

      {/* แบนเนอร์แจ้งเตือนเปิดเทิร์น */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.96 }}
            className="glass-panel"
            style={{
              position: 'fixed',
              top: 'calc(110px + var(--safe-top))',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 42,
              pointerEvents: 'none',
              padding: '8px 18px',
              background: `linear-gradient(125deg, ${c1}2C 0%, ${c2}22 50%, ${c3}30 100%), rgba(16, 19, 31, 0.92)`,
              boxShadow: `0 0 28px ${color}55`,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              color: '#FFFBEB',
              fontWeight: 700,
              fontSize: '0.88rem',
              whiteSpace: 'nowrap',
            }}
          >
            <Sparkles size={15} color={color} />
            <span>ถึงเทิร์นของคุณ {characterName}</span>
            <Sparkles size={15} color={color} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}