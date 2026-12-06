import { memo, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Mic,
  Minimize2,
  Type,
  X,
} from 'lucide-react';
import { useCrewpointStore } from '../../store/useCrewpointStore.js';

const PANEL_INITIAL = { opacity: 0, y: -14, scale: 0.98 };
const PANEL_ANIMATE = { opacity: 1, y: 0, scale: 1 };
const PANEL_EXIT = { opacity: 0, y: -10, scale: 0.98 };
const PANEL_TRANSITION = { duration: 0.2, ease: 'easeOut' };

function GmScriptCueOverlay() {
  const queue = useCrewpointStore((s) => s.gmScriptQueue);
  const dismissCue = useCrewpointStore((s) => s.dismissGmScriptCue);
  const clearAll = useCrewpointStore((s) => s.clearGmScriptCues);

  const [activeIdx, setActiveIdx] = useState(0);
  const [minimized, setMinimized] = useState(false);
  const [largeFont, setLargeFont] = useState(false);

  const topId = queue[0]?.id || '';

  // เมื่อมีบทพูดใหม่เด้งเข้ามา ให้กางหน้าต่างและชี้ไปที่รายการล่าสุดทันที
  useEffect(() => {
    if (topId) {
      setActiveIdx(0);
      setMinimized(false);
    }
  }, [topId]);

  useEffect(() => {
    if (activeIdx >= queue.length && queue.length > 0) {
      setActiveIdx(queue.length - 1);
    }
  }, [activeIdx, queue.length]);

  if (typeof document === 'undefined' || queue.length === 0) return null;

  const cue = queue[Math.min(activeIdx, queue.length - 1)];
  if (!cue) return null;

  if (minimized) {
    return createPortal(
      <div
        style={{
          position: 'fixed',
          top: 'calc(60px + var(--safe-top))',
          right: 'calc(14px + var(--safe-right))',
          zIndex: 76,
          pointerEvents: 'auto',
        }}
      >
        <div
          className="glass-panel"
          style={{
            padding: '7px 12px',
            borderRadius: 999,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            borderColor: 'rgba(253, 230, 138, 0.65)',
            background: 'rgba(15, 20, 36, 0.94)',
            boxShadow: '0 10px 28px rgba(0, 0, 0, 0.65), 0 0 18px rgba(253, 230, 138, 0.2)',
          }}
        >
          <Mic size={14} color="#FDE68A" />
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#FFFBEB' }}>
            บทพูด GM ({queue.length}): {cue.gmSpeakerName || cue.choiceLabel}
          </span>
          <button
            type="button"
            className="btn-gold"
            onClick={() => setMinimized(false)}
            style={{ minHeight: 24, padding: '2px 9px', fontSize: '0.69rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <Maximize2 size={11} /> เปิดอ่าน
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => dismissCue(cue.id)}
            title="ปิดบทพูดนี้"
            style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FECDD3' }}
          >
            <X size={13} />
          </button>
        </div>
      </div>,
      document.body
    );
  }

  return createPortal(
    <AnimatePresence>
      <div
        key="gm-script-cue-wrapper"
        style={{
          position: 'fixed',
          top: 'calc(60px + var(--safe-top))',
          right: 'calc(14px + var(--safe-right))',
          width: 'min(480px, calc(100vw - 24px))',
          maxHeight: 'calc(100dvh - 110px - var(--safe-top) - var(--safe-bottom))',
          zIndex: 76,
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <motion.div
          key={cue.id}
          initial={PANEL_INITIAL}
          animate={PANEL_ANIMATE}
          exit={PANEL_EXIT}
          transition={PANEL_TRANSITION}
          className="hud-interactive crewpoint-liquid-glass"
          style={{
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            maxHeight: '100%',
            borderRadius: 18,
            border: '1.5px solid rgba(253, 230, 138, 0.55)',
            background:
              'linear-gradient(155deg, rgba(253, 230, 138, 0.16) 0%, rgba(16, 22, 38, 0.92) 34%, rgba(10, 14, 26, 0.96) 100%)',
            boxShadow:
              '0 24px 60px rgba(0, 0, 0, 0.78), 0 0 34px rgba(253, 230, 138, 0.2), inset 0 1px 0 rgba(255, 255, 255, 0.28)',
          }}
        >
          {/* แถบหัว: บทพูดสำหรับ GM อ่านออกเสียง (ผู้เล่นไม่เห็น) */}
          <div
            style={{
              flexShrink: 0,
              padding: '11px 14px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.12)',
              background: 'rgba(10, 14, 24, 0.64)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(253, 230, 138, 0.2)',
                  border: '1.25px solid rgba(253, 230, 138, 0.65)',
                }}
              >
                <Mic size={16} color="#FEF9C3" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <strong style={{ fontSize: '0.86rem', color: '#FEF9C3' }}>
                    บทพูดสำหรับ GM อ่านออกเสียง
                  </strong>
                  <span
                    className="badge-pill"
                    style={{
                      padding: '1px 7px',
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      color: '#FFE4E6',
                      borderColor: 'rgba(254, 205, 211, 0.45)',
                      background: 'rgba(254, 205, 211, 0.14)',
                    }}
                  >
                    เฉพาะหน้าจอ GM
                  </span>
                </div>
                <div
                  style={{
                    fontSize: '0.69rem',
                    color: '#CBD5E1',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <strong style={{ color: cue.actorColor || '#FDE68A' }}>{cue.actorName}</strong> เลือก "{cue.choiceLabel}" · {cue.crewpointTitle}
                </div>
              </div>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setLargeFont((v) => !v)}
                title={largeFont ? 'ขนาดตัวอักษรปกติ' : 'ขยายตัวอักษรให้อ่านง่ายขึ้น'}
                style={{
                  width: 28,
                  height: 28,
                  padding: 0,
                  display: 'grid',
                  placeItems: 'center',
                  color: largeFont ? '#FDE68A' : '#CBD5E1',
                  borderColor: largeFont ? 'rgba(253, 230, 138, 0.5)' : undefined,
                }}
              >
                <Type size={13} />
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setMinimized(true)}
                title="ย่อเก็บชั่วคราว"
                style={{ width: 28, height: 28, padding: 0, display: 'grid', placeItems: 'center' }}
              >
                <Minimize2 size={13} />
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => dismissCue(cue.id)}
                title="ปิดบทพูดนี้"
                style={{ width: 28, height: 28, padding: 0, display: 'grid', placeItems: 'center', color: '#FECDD3' }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* แถบข้อมูลบริบท (ผลทอยเต๋า + ระดับ DC + ผลรางวัลที่เกิดแล้ว) */}
          {(cue.rollTotal !== null && cue.rollTotal !== undefined) || (cue.rewardNotes && cue.rewardNotes.length > 0) ? (
            <div
              style={{
                flexShrink: 0,
                padding: '7px 14px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(12, 16, 28, 0.55)',
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                gap: 6,
                fontSize: '0.71rem',
              }}
            >
              {cue.rollTotal !== null && cue.rollTotal !== undefined && (
                <span
                  className="badge-pill font-display"
                  style={{
                    padding: '2px 8px',
                    fontWeight: 800,
                    color: cue.tierColor || '#FDE68A',
                    borderColor: `${cue.tierColor || '#FDE68A'}66`,
                    background: `${cue.tierColor || '#FDE68A'}1A`,
                  }}
                >
                  🎲 {cue.rollBreakdown || cue.rollTotal} · {cue.tierLabel}
                </span>
              )}
              {(cue.rewardNotes || []).map((note, i) => (
                <span key={i} style={{ color: '#D1FAE5', fontSize: '0.69rem' }}>
                  {note}
                </span>
              ))}
            </div>
          ) : null}

          {/* เนื้อหาบทพูด NPC / สคริปต์สำหรับอ่านออกเสียง */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '14px 16px',
              display: 'grid',
              gap: 9,
              alignContent: 'start',
            }}
          >
            {cue.gmSpeakerName && (
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  justifySelf: 'start',
                  padding: '3px 10px',
                  borderRadius: 999,
                  background: 'rgba(253, 230, 138, 0.16)',
                  border: '1px solid rgba(253, 230, 138, 0.45)',
                  color: '#FEF08A',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                }}
              >
                <span>🗣️ {cue.gmSpeakerName}</span>
              </div>
            )}

            <div
              style={{
                padding: '12px 14px',
                borderRadius: 12,
                background: 'rgba(255, 255, 255, 0.06)',
                border: '1px solid rgba(255, 255, 255, 0.12)',
                borderLeft: '3.5px solid #FDE68A',
                color: '#FFFFFF',
                fontSize: largeFont ? '1.12rem' : '0.94rem',
                lineHeight: 1.72,
                whiteSpace: 'pre-wrap',
                wordBreak: 'break-word',
              }}
            >
              {cue.gmScript}
            </div>
          </div>

          {/* แถบควบคุมด้านล่าง (เลื่อนคิว + อ่านจบแล้ว) */}
          <div
            style={{
              flexShrink: 0,
              padding: '9px 14px',
              borderTop: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(10, 14, 24, 0.72)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            {queue.length > 1 ? (
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={activeIdx <= 0}
                  onClick={() => setActiveIdx((i) => Math.max(0, i - 1))}
                  style={{ width: 26, height: 26, padding: 0, display: 'grid', placeItems: 'center' }}
                >
                  <ChevronLeft size={14} />
                </button>
                <span className="font-display" style={{ fontSize: '0.72rem', color: '#E2E8F0' }}>
                  {activeIdx + 1} / {queue.length}
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  disabled={activeIdx >= queue.length - 1}
                  onClick={() => setActiveIdx((i) => Math.min(queue.length - 1, i + 1))}
                  style={{ width: 26, height: 26, padding: 0, display: 'grid', placeItems: 'center' }}
                >
                  <ChevronRight size={14} />
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={clearAll}
                  style={{ minHeight: 26, padding: '2px 8px', fontSize: '0.67rem', color: '#FECDD3' }}
                >
                  ล้างทั้งหมด
                </button>
              </div>
            ) : (
              <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
                {cue.playerSawVn ? 'ผู้เล่นเห็นคำบรรยาย VN ด้วย' : 'ผู้เล่นไม่เห็นข้อความนี้ (อ่านออกเสียงได้เลย)'}
              </span>
            )}

            <button
              type="button"
              className="btn-gold"
              onClick={() => dismissCue(cue.id)}
              style={{
                minHeight: 30,
                padding: '4px 13px',
                fontSize: '0.75rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
              }}
            >
              <Check size={13} /> อ่านจบแล้ว
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}

export default memo(GmScriptCueOverlay);
