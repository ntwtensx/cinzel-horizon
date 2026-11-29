import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';

export default function TurnEdgeGlow({ active, color = '#F2C679', characterName = '', round = 1 }) {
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

  return (
    <>
      {/* แสงสีประจำตัวฟุ้งรอบขอบจอตลอดช่วงที่เป็นเทิร์นตัวเอง */}
      <div
        className="turn-edge-glow"
        style={{
          '--turn-glow-color': `${color}BB`,
          '--turn-glow-soft': `${color}45`,
        }}
      />

      {/* แบนเนอร์ส่งซิกสั้นๆ ตอนเปิดเทิร์นตัวเอง */}
      <AnimatePresence>
        {showBanner && (
          <motion.div
            initial={{ opacity: 0, y: -16, scale: 0.92 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.95 }}
            className="glass-panel"
            style={{
              position: 'fixed',
              top: 'calc(112px + var(--safe-top))',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 42,
              pointerEvents: 'none',
              padding: '8px 18px',
              borderColor: color,
              boxShadow: `0 0 28px ${color}66`,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              color: '#FFFBEB',
              fontWeight: 700,
              fontSize: '0.9rem',
              whiteSpace: 'nowrap',
            }}
          >
            <Sparkles size={16} color={color} />
            <span>ถึงเทิร์นของคุณแล้ว! ({characterName})</span>
            <Sparkles size={16} color={color} />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}