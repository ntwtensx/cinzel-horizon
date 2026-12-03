import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Compass } from 'lucide-react';
import { getMapPreset } from '@shared/mapPresets.js';
import { useMapStore } from '../../store/useMapStore.js';

export default function SceneTransitionOverlay() {
  const transition = useMapStore((s) => s.sceneTransition);

  if (typeof document === 'undefined') return null;

  const preset = getMapPreset(transition?.presetId);
  const accent = preset.gridColor || '#F2C679';

  return createPortal(
    <AnimatePresence>
      {transition && (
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
              gap: 10,
              textAlign: 'center',
              maxWidth: 'min(520px, 100%)',
            }}
          >
            <span
              style={{
                fontSize: '0.72rem',
                fontWeight: 700,
                letterSpacing: '0.18em',
                textTransform: 'uppercase',
                color: accent,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                opacity: 0.92,
              }}
            >
              <Compass size={13} /> เดินทางสู่พื้นที่ใหม่
            </span>

            {/* เส้นประดับบน */}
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
              {transition.icon} {transition.name}
            </div>

            {/* เส้นประดับล่าง */}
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
      )}
    </AnimatePresence>,
    document.body
  );
}