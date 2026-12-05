import { createPortal } from 'react-dom';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Settings,
  Volume1,
  Volume2,
  VolumeX,
  ZoomIn,
  ZoomOut,
  LocateFixed,
  X,
} from 'lucide-react';
import {
  getSfxMuted,
  setSfxMuted,
  getSfxVolume,
  setSfxVolume,
  playSfx,
  unlockAudio,
} from '../../utils/sfxEngine.js';

export default function SettingsPopover({
  isOpen,
  onToggle,
  onClose,
  onZoomIn,
  onZoomOut,
  onResetCamera,
}) {
  const [muted, setMuted] = useState(() => getSfxMuted());
  const [volume, setVolume] = useState(() => getSfxVolume());

  const effectivePercent = muted ? 0 : Math.round(volume * 100);

  const handleToggleMute = () => {
    unlockAudio();
    const nextMuted = setSfxMuted(!muted);
    setMuted(nextMuted);
    setVolume(getSfxVolume());
  };

  const handleVolumeChange = (e) => {
    unlockAudio();
    const pct = Number(e.target.value);
    const nextVol = setSfxVolume(pct / 100);
    setVolume(nextVol);
    setMuted(getSfxMuted());
  };

  return (
    <>
      <button
        type="button"
        className={isOpen ? 'btn-gold hud-icon-btn' : 'btn-ghost hud-icon-btn'}
        onClick={() => {
          unlockAudio();
          onToggle();
        }}
        title="ตั้งค่าเสียง & มุมกล้อง"
        style={{ position: 'relative' }}
      >
        <Settings size={15} color={isOpen ? '#191510' : 'var(--gold)'} />
        {effectivePercent === 0 && !isOpen && (
          <span
            style={{
              position: 'absolute',
              top: 4,
              right: 4,
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: '#FB7185',
            }}
          />
        )}
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass-panel hud-interactive hud-top-popover"
            style={{
              position: 'fixed',
              right: 12,
              top: 'calc(58px + var(--safe-top))',
              width: 'min(260px, calc(100vw - 24px))',
              padding: 13,
              zIndex: 42,
              display: 'grid',
              gap: 12,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Settings size={15} /> ตั้งค่า & มุมกล้อง
              </span>
              <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>

            {/* หมวดปรับเสียง SFX */}
            <div style={{ display: 'grid', gap: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  {effectivePercent === 0 ? (
                    <VolumeX size={14} color="#FDA4AF" />
                  ) : effectivePercent <= 50 ? (
                    <Volume1 size={14} color="var(--gold)" />
                  ) : (
                    <Volume2 size={14} color="var(--gold)" />
                  )}
                  เสียงเอฟเฟกต์ (SFX)
                </span>
                <span
                  className="font-display"
                  style={{
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    color: effectivePercent === 0 ? '#FDA4AF' : '#FFFBEB',
                  }}
                >
                  {effectivePercent === 0 ? 'ปิดเสียง' : `${effectivePercent}%`}
                </span>
              </div>

              <input
                type="range"
                min={0}
                max={100}
                step={1}
                value={effectivePercent}
                onChange={handleVolumeChange}
                aria-label="ปรับระดับเสียง SFX"
                style={{ width: '100%', accentColor: '#F2C679', cursor: 'pointer' }}
              />

              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleToggleMute}
                  style={{
                    flex: 1,
                    padding: '6px 8px',
                    fontSize: '0.74rem',
                    color: effectivePercent === 0 ? '#6EE7B7' : '#FDA4AF',
                  }}
                >
                  {effectivePercent === 0 ? 'เปิดเสียง' : 'ปิดเสียง'}
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  disabled={effectivePercent === 0}
                  onClick={() => playSfx('turn')}
                  style={{ flex: 1, padding: '6px 8px', fontSize: '0.74rem' }}
                >
                  ทดสอบเสียง
                </button>
              </div>
            </div>

            {/* หมวดซูมและจัดกล้องกระดาน */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 10, display: 'grid', gap: 7 }}>
              <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                มุมกล้องกระดาน
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onZoomOut}
                  style={{ padding: '7px 6px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                >
                  <ZoomOut size={14} /> ซูมออก
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onResetCamera}
                  style={{ padding: '7px 6px', fontSize: '0.72rem', color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                >
                  <LocateFixed size={14} /> กลางจอ
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onZoomIn}
                  style={{ padding: '7px 6px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}
                >
                  <ZoomIn size={14} /> ซูมเข้า
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </>
  );
}