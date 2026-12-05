import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  EyeOff,
  Image as ImageIcon,
  Maximize2,
  Minimize2,
  ScrollText,
  Sparkles,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { HANDOUT_FRAME_MAP, normalizeHandoutFrame } from '@shared/handout.js';
import { useHandoutStore } from '../../store/useHandoutStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

function FrameIcon({ frameId, size = 15, color }) {
  if (frameId === 'parchment') return <ScrollText size={size} color={color} />;
  if (frameId === 'artifact') return <Sparkles size={size} color={color} />;
  return <ImageIcon size={size} color={color} />;
}

export default function HandoutOverlay({ isGM = false, roomCode = '' }) {
  const activeHandout = useHandoutStore((s) => s.activeHandout);
  const minimized = useHandoutStore((s) => s.minimized);
  const setMinimized = useHandoutStore((s) => s.setMinimized);
  const [zoomed, setZoomed] = useState(false);

  // ซิงค์สถานะภาพที่กำลังฉายอยู่เมื่อเข้าห้องหรือเปลี่ยนห้อง
  useEffect(() => {
    if (!roomCode) return;
    socketActions.syncHandouts(roomCode);
    return () => {
      useHandoutStore.getState().resetHandouts();
    };
  }, [roomCode]);

  // รีเซ็ตซูมเมื่อเปลี่ยนเป็นภาพใหม่
  useEffect(() => {
    setZoomed(false);
  }, [activeHandout?.id]);

  // กดปุ่ม Esc เพื่อพับเก็บชั่วคราว (ไม่ไปปิดภาพของเพื่อนคนอื่น)
  useEffect(() => {
    if (!activeHandout || minimized) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        setMinimized(true);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeHandout, minimized, setMinimized]);

  if (typeof document === 'undefined' || !activeHandout) return null;

  const frameId = normalizeHandoutFrame(activeHandout.frame);
  const frameTheme = HANDOUT_FRAME_MAP[frameId] || HANDOUT_FRAME_MAP.parchment;

  return createPortal(
    <AnimatePresence>
      {minimized ? (
        <motion.div
          key="handout-minimized"
          initial={{ opacity: 0, y: 18, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 14, scale: 0.94 }}
          transition={{ duration: 0.18 }}
          className="glass-panel hud-interactive handout-minimized-pill"
          style={{
            position: 'fixed',
            left: 'calc(14px + var(--safe-left))',
            top: 'calc(58px + var(--safe-top))',
            zIndex: 82,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 7,
            padding: '6px 10px',
            borderColor: frameTheme.border,
            background: frameTheme.bg,
            boxShadow: `0 10px 28px rgba(0, 0, 0, 0.72), 0 0 18px ${frameTheme.accent}33`,
            pointerEvents: 'auto',
            maxWidth: 'min(340px, calc(100vw - 28px))',
          }}
        >
          <button
            type="button"
            onClick={() => setMinimized(false)}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: 7,
              background: 'transparent',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              color: '#FFFBEB',
              minWidth: 0,
              flex: 1,
              textAlign: 'left',
            }}
            title="คลิกเพื่อขยายดูภาพอีกครั้ง"
          >
            <FrameIcon frameId={frameId} size={15} color={frameTheme.accent} />
            <span
              style={{
                fontSize: '0.78rem',
                fontWeight: 700,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {activeHandout.title || 'ภาพตัวอย่างจาก GM'}
            </span>
            <Maximize2 size={13} color={frameTheme.accent} style={{ flexShrink: 0 }} />
          </button>

          {isGM && (
            <button
              type="button"
              className="btn-ghost"
              onClick={() => socketActions.closeHandout(roomCode)}
              title="ปิดภาพนี้จากหน้าจอผู้เล่นทุกคน"
              style={{
                minHeight: 26,
                padding: '3px 7px',
                fontSize: '0.68rem',
                fontWeight: 700,
                color: '#FDA4AF',
                borderColor: 'rgba(251, 113, 133, 0.5)',
                background: 'rgba(225, 29, 72, 0.18)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: 3,
              }}
            >
              <X size={12} /> ปิดทุกจอ
            </button>
          )}
        </motion.div>
      ) : (
        <motion.div
          key={activeHandout.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={() => setMinimized(true)}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 92,
            background: 'rgba(4, 6, 12, 0.82)',
            backdropFilter: 'blur(7px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(14px, var(--safe-top)) max(14px, var(--safe-right)) max(14px, var(--safe-bottom)) max(14px, var(--safe-left))',
            pointerEvents: 'auto',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(920px, 100%)',
              maxHeight: '92dvh',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: frameId === 'parchment' ? 16 : 18,
              background: frameTheme.bg,
              border: `1.5px solid ${frameTheme.border}`,
              boxShadow: `0 26px 70px rgba(0, 0, 0, 0.85), 0 0 38px ${frameTheme.accent}2B`,
              overflow: 'hidden',
            }}
          >
            {/* แถบหัวข้อ + ปุ่มซูม + พับเก็บ + ปิดจากทุกจอ */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                padding: '11px 15px',
                borderBottom: `1px solid ${frameTheme.accent}2E`,
                background: 'rgba(0, 0, 0, 0.24)',
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0, flex: '1 1 200px' }}>
                <span
                  style={{
                    width: 30,
                    height: 30,
                    borderRadius: 9,
                    display: 'grid',
                    placeItems: 'center',
                    background: frameTheme.tagBg,
                    border: `1px solid ${frameTheme.border}`,
                    flexShrink: 0,
                  }}
                >
                  <FrameIcon frameId={frameId} size={15} color={frameTheme.accent} />
                </span>
                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.95rem',
                      fontWeight: 800,
                      color: '#FFFBEB',
                      lineHeight: 1.25,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {activeHandout.title || 'ภาพตัวอย่าง'}
                  </div>
                  <div style={{ fontSize: '0.67rem', color: frameTheme.accent, opacity: 0.88 }}>
                    {frameTheme.label} · แตะที่ภาพเพื่อซูมเข้า-ออก
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setZoomed((z) => !z)}
                  style={{
                    minHeight: 32,
                    padding: '4px 10px',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    color: zoomed ? frameTheme.accent : '#E2E8F0',
                    borderColor: zoomed ? frameTheme.border : 'rgba(255,255,255,0.16)',
                  }}
                >
                  {zoomed ? <ZoomOut size={14} /> : <ZoomIn size={14} />}
                  <span>{zoomed ? 'ย่อขนาด 1×' : 'ซูมดูชัด 1.75×'}</span>
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setMinimized(true)}
                  title="พับเก็บลงมุมจอไว้เปิดอ่านซ้ำทีหลัง (ไม่ปิดของเพื่อน)"
                  style={{
                    minHeight: 32,
                    padding: '4px 10px',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    color: '#CBD5E1',
                  }}
                >
                  <Minimize2 size={14} />
                  <span>พับเก็บ</span>
                </button>

                {isGM && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => socketActions.closeHandout(roomCode)}
                    style={{
                      minHeight: 32,
                      padding: '4px 11px',
                      fontSize: '0.73rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: '#FFE4E6',
                      borderColor: '#FB7185',
                      background: 'rgba(225, 29, 72, 0.34)',
                    }}
                  >
                    <EyeOff size={14} />
                    <span>ปิดภาพจากทุกจอ</span>
                  </button>
                )}
              </div>
            </div>

            {/* พื้นที่แสดงภาพ (รองรับการซูมและเลื่อนอ่านรายละเอียด) */}
            <div
              style={{
                flex: 1,
                minHeight: 180,
                overflow: 'auto',
                display: 'flex',
                alignItems: zoomed ? 'flex-start' : 'center',
                justifyContent: zoomed ? 'flex-start' : 'center',
                padding: frameId === 'immersive' ? 10 : 18,
                background:
                  frameId === 'parchment'
                    ? 'radial-gradient(circle at 50% 45%, rgba(230, 207, 160, 0.12) 0%, rgba(12, 9, 6, 0.72) 80%)'
                    : frameId === 'artifact'
                      ? 'radial-gradient(circle at 50% 45%, rgba(242, 198, 121, 0.13) 0%, rgba(6, 8, 16, 0.88) 76%)'
                      : 'rgba(4, 6, 12, 0.72)',
              }}
            >
              <img
                src={activeHandout.imageUrl}
                alt={activeHandout.title || 'Handout'}
                onClick={() => setZoomed((z) => !z)}
                style={{
                  display: 'block',
                  margin: 'auto',
                  cursor: zoomed ? 'zoom-out' : 'zoom-in',
                  borderRadius: frameId === 'parchment' ? 6 : 10,
                  boxShadow:
                    frameId === 'parchment'
                      ? '0 14px 36px rgba(0, 0, 0, 0.72), 0 0 0 1px rgba(230, 207, 160, 0.35)'
                      : frameId === 'artifact'
                        ? '0 16px 42px rgba(0, 0, 0, 0.78), 0 0 28px rgba(242, 198, 121, 0.2)'
                        : '0 14px 36px rgba(0, 0, 0, 0.7)',
                  transition: 'all 0.2s ease',
                  ...(zoomed
                    ? {
                        width: '175%',
                        maxWidth: 'none',
                        height: 'auto',
                      }
                    : {
                        maxWidth: '100%',
                        maxHeight: activeHandout.caption ? '62dvh' : '74dvh',
                        width: 'auto',
                        height: 'auto',
                        objectFit: 'contain',
                      }),
                }}
              />
            </div>

            {/* คำบรรยายประกอบใต้ภาพ (ถ้า GM ใส่ไว้) */}
            {activeHandout.caption && (
              <div
                style={{
                  padding: '12px 18px 14px',
                  borderTop: `1px solid ${frameTheme.accent}2B`,
                  background: 'rgba(0, 0, 0, 0.34)',
                  color: '#F1F5F9',
                  fontSize: '0.86rem',
                  lineHeight: 1.58,
                  whiteSpace: 'pre-wrap',
                  maxHeight: '22dvh',
                  overflowY: 'auto',
                }}
              >
                {activeHandout.caption}
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}
