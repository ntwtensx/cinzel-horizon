import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Check, ListChecks, RotateCcw, X, Zap } from 'lucide-react';
import { useEventChoiceStore } from '../../store/useEventChoiceStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

export default function ActionChoiceBar({ isGM = false, roomCode = '' }) {
  const activeSession = useEventChoiceStore((s) => s.activeSession);
  const lastActionNotice = useEventChoiceStore((s) => s.lastActionNotice);
  const clearLastActionNotice = useEventChoiceStore((s) => s.clearLastActionNotice);
  const privateDialogue = useEventChoiceStore((s) => s.privateDialogue);
  const roomDialogue = useMapStore((s) => s.activeDialogue);

  const isActionActive =
    activeSession?.type === 'action_choice' && (activeSession.options || []).length > 0;
  const hasDialogueOpen = Boolean(privateDialogue || roomDialogue);

  // ปิดแถบสรุปเงียบๆ ฝั่ง GM อัตโนมัติหลัง One Selection หายไป 8 วินาที
  useEffect(() => {
    if (!isGM || isActionActive || !lastActionNotice) return undefined;
    const timer = setTimeout(() => {
      clearLastActionNotice();
    }, 8000);
    return () => clearTimeout(timer);
  }, [isGM, isActionActive, lastActionNotice, clearLastActionNotice]);

  if (typeof document === 'undefined') return null;

  const options = isActionActive ? activeSession.options || [] : [];
  const isChecklist = activeSession?.selectionMode !== 'single';
  const isClosing = Boolean(activeSession?.closing);
  const completedCount = options.filter((o) => o.completed).length;

  const handleSelectOption = (opt) => {
    if (!roomCode || isClosing) return;
    if (opt.completed && (!isGM || !isChecklist)) return;
    socketActions.triggerActionChoice(roomCode, opt.id);
  };

  return createPortal(
    <div
      style={{
        position: 'fixed',
        left: '50%',
        bottom: hasDialogueOpen
          ? 'calc(214px + var(--safe-bottom))'
          : 'calc(96px + var(--safe-bottom))',
        transform: 'translateX(-50%)',
        width: 'min(480px, calc(100vw - 24px))',
        zIndex: 52,
        pointerEvents: 'none',
        display: 'grid',
        gap: 6,
        transition: 'bottom 0.22s ease',
      }}
    >
      <AnimatePresence mode="wait">
        {isActionActive && (
          <motion.div
            key={activeSession.id}
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: isClosing ? 0.88 : 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.96 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            style={{
              pointerEvents: 'auto',
              display: 'grid',
              gap: 6,
            }}
          >
            {/* แถบควบคุมขนาดเล็กเฉพาะ GM (ผู้เล่นจะไม่เห็นหัวข้อหรือแถบนี้) */}
            {isGM && (
              <div
                className="glass-panel"
                style={{
                  justifySelf: 'center',
                  padding: '4px 9px',
                  borderRadius: 999,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: '0.67rem',
                  fontWeight: 700,
                  color: '#CBD5E1',
                  borderColor: isChecklist
                    ? 'rgba(52, 211, 153, 0.45)'
                    : 'rgba(56, 189, 248, 0.45)',
                  background: 'rgba(10, 14, 24, 0.86)',
                }}
              >
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: isChecklist ? '#6EE7B7' : '#7DD3FC',
                  }}
                >
                  {isChecklist ? <ListChecks size={12} /> : <Zap size={12} />}
                  <span>{isChecklist ? `Checklist (${completedCount}/${options.length})` : 'One Selection'}</span>
                </span>

                {isChecklist && completedCount > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => socketActions.resetActionChoice(roomCode)}
                    title="ล้างขีดฆ่าทั้งหมด"
                    style={{
                      minHeight: 22,
                      padding: '1px 7px',
                      fontSize: '0.65rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      color: '#FDE68A',
                    }}
                  >
                    <RotateCcw size={11} /> รีเซ็ต
                  </button>
                )}

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => socketActions.closeEventChoice(roomCode)}
                  title="ปิดชุดตัวเลือกนี้"
                  style={{
                    minWidth: 22,
                    minHeight: 22,
                    padding: 2,
                    display: 'grid',
                    placeItems: 'center',
                    color: '#FDA4AF',
                  }}
                >
                  <X size={12} />
                </button>
              </div>
            )}

            {/* รายการปุ่มตัวเลือกเพียวๆ ไม่มีหัวข้อ ไม่มีคำถาม */}
            <div
              style={{
                display: 'grid',
                gap: 6,
                maxHeight: '42dvh',
                overflowY: 'auto',
                padding: '2px 1px',
              }}
            >
              {options.map((opt, idx) => {
                const done = Boolean(opt.completed);
                const isPickedSingle = !isChecklist && done;
                const canClick = !isClosing && (!done || (isGM && isChecklist));

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    disabled={!canClick}
                    onClick={() => handleSelectOption(opt)}
                    whileHover={canClick ? { y: -1, scale: 1.008 } : undefined}
                    whileTap={canClick ? { scale: 0.985 } : undefined}
                    style={{
                      width: '100%',
                      minHeight: 42,
                      padding: '9px 13px',
                      borderRadius: 12,
                      cursor: canClick ? 'pointer' : 'default',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 10,
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                      border: isPickedSingle
                        ? '1.5px solid #F2C679'
                        : done
                          ? '1px solid rgba(255, 255, 255, 0.1)'
                          : '1.5px solid rgba(242, 198, 121, 0.42)',
                      background: isPickedSingle
                        ? 'linear-gradient(135deg, rgba(242, 198, 121, 0.28), rgba(20, 24, 38, 0.94))'
                        : done
                          ? 'rgba(12, 15, 24, 0.62)'
                          : 'linear-gradient(135deg, rgba(20, 25, 42, 0.92), rgba(11, 14, 24, 0.94))',
                      boxShadow: isPickedSingle
                        ? '0 0 20px rgba(242, 198, 121, 0.35)'
                        : done
                          ? 'none'
                          : '0 8px 24px rgba(0, 0, 0, 0.45)',
                      opacity: isPickedSingle ? 1 : done ? 0.52 : isClosing ? 0.4 : 1,
                      transition: 'opacity 0.2s ease, border-color 0.2s ease, background 0.2s ease',
                    }}
                  >
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 10,
                        minWidth: 0,
                        flex: 1,
                      }}
                    >
                      <span
                        className="font-display"
                        style={{
                          width: 22,
                          height: 22,
                          borderRadius: 7,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          fontSize: '0.72rem',
                          fontWeight: 800,
                          color: done ? '#6EE7B7' : '#F2C679',
                          background: done
                            ? 'rgba(110, 231, 183, 0.14)'
                            : 'rgba(242, 198, 121, 0.14)',
                          border: done
                            ? '1px solid rgba(110, 231, 183, 0.38)'
                            : '1px solid rgba(242, 198, 121, 0.38)',
                        }}
                      >
                        {done ? <Check size={12} strokeWidth={3} /> : idx + 1}
                      </span>

                      <span
                        style={{
                          fontSize: '0.84rem',
                          fontWeight: 600,
                          lineHeight: 1.35,
                          color: done ? '#94A3B8' : '#FFFBEB',
                          textDecoration: done && isChecklist ? 'line-through' : 'none',
                          textDecorationThickness: '1.5px',
                          textDecorationColor: 'rgba(148, 163, 184, 0.85)',
                          wordBreak: 'break-word',
                        }}
                      >
                        {opt.label}
                      </span>
                    </span>

                    {/* ป้ายชื่อตัวละครที่กด (แสดงเฉพาะฝั่ง GM เพื่อช่วยรับช่วงโรลเพลย์) */}
                    {isGM && done && opt.pickedBy?.name && (
                      <span
                        style={{
                          fontSize: '0.64rem',
                          fontWeight: 700,
                          padding: '2px 7px',
                          borderRadius: 999,
                          flexShrink: 0,
                          color: opt.pickedBy.color || '#E2E8F0',
                          background: `${opt.pickedBy.color || '#94A3B8'}1F`,
                          border: `1px solid ${opt.pickedBy.color || '#94A3B8'}55`,
                        }}
                      >
                        {opt.pickedBy.name}
                      </span>
                    )}
                  </motion.button>
                );
              })}
            </div>
          </motion.div>
        )}

        {/* แถบสรุปเงียบๆ เฉพาะ GM หลัง One Selection เลือกแล้วหายไป */}
        {isGM && !isActionActive && lastActionNotice && (
          <motion.div
            key={`gm-notice-${lastActionNotice.at || 'last'}`}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18 }}
            className="glass-panel"
            style={{
              pointerEvents: 'auto',
              justifySelf: 'center',
              padding: '6px 12px',
              borderRadius: 999,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              fontSize: '0.74rem',
              borderColor: 'rgba(56, 189, 248, 0.5)',
              background: 'rgba(12, 16, 28, 0.92)',
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.5)',
            }}
          >
            <Zap size={13} color="#38BDF8" style={{ flexShrink: 0 }} />
            <span style={{ color: '#E2E8F0' }}>
              เลือกแล้ว:{' '}
              <strong style={{ color: '#FFFBEB' }}>{lastActionNotice.label}</strong>
              {lastActionNotice.pickedBy?.name && (
                <span style={{ color: lastActionNotice.pickedBy.color || '#7DD3FC', marginLeft: 5 }}>
                  ({lastActionNotice.pickedBy.name})
                </span>
              )}
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={clearLastActionNotice}
              aria-label="ปิดแถบสรุป"
              style={{
                minWidth: 20,
                minHeight: 20,
                padding: 2,
                display: 'grid',
                placeItems: 'center',
                color: '#94A3B8',
              }}
            >
              <X size={12} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>,
    document.body
  );
}
