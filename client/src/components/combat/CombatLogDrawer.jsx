import { createPortal } from 'react-dom';
import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ScrollText, X } from 'lucide-react';
import { useCombatStore } from '../../store/useCombatStore.js';

export default function CombatLogDrawer({ isOpen, onToggle, onClose }) {
  const logs = useCombatStore((s) => s.logs);
  const [unreadCount, setUnreadCount] = useState(0);
  const lastSeenIdRef = useRef(logs[logs.length - 1]?.id || '');

  // นับจำนวนบันทึกใหม่ที่เข้ามาตอนพับลิ้นชักอยู่ และเคลียร์ทันทีเมื่อเปิดอ่าน
  useEffect(() => {
    const latestId = logs[logs.length - 1]?.id || '';
    if (isOpen) {
      lastSeenIdRef.current = latestId;
      setUnreadCount(0);
      return;
    }
    if (!latestId || latestId === lastSeenIdRef.current) return;

    const prevIdx = logs.findIndex((item) => item.id === lastSeenIdRef.current);
    const added = prevIdx === -1 ? logs.length : logs.length - 1 - prevIdx;
    if (added > 0) {
      setUnreadCount(Math.min(99, added));
    }
  }, [logs, isOpen]);

  return (
    <>
      <button
        type="button"
        className={isOpen ? 'btn-gold hud-icon-btn' : 'btn-ghost hud-icon-btn'}
        onClick={onToggle}
        title="บันทึกการต่อสู้ (Combat Log)"
        style={{ position: 'relative' }}
      >
        <ScrollText size={15} color={isOpen ? '#191510' : 'var(--gold)'} />
        <span className="hide-mobile" style={{ fontSize: '0.76rem' }}>
          บันทึก
        </span>
        {/* unread-badge-removed */}
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, x: 24, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 24, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="glass-panel hud-interactive hud-top-popover"
            style={{
              position: 'fixed',
              right: 12,
              top: 'calc(58px + var(--safe-top))',
              width: 'min(350px, calc(100vw - 24px))',
              maxHeight: '72dvh',
              display: 'flex',
              flexDirection: 'column',
              padding: 13,
              zIndex: 42,
              gap: 9,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)', fontWeight: 700, fontSize: '0.88rem' }}>
                <ScrollText size={16} /> บันทึกการต่อสู้ ({logs.length})
              </div>
              <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>

            <div
              style={{
                overflowY: 'auto',
                display: 'grid',
                gap: 6,
                paddingRight: 2,
              }}
            >
              {logs.length === 0 && (
                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', textAlign: 'center', padding: '18px 8px' }}>
                  ยังไม่มีการทอยเต๋าหรือร่ายสกิลในห้องนี้
                </div>
              )}

              {[...logs].reverse().map((item) => {
                const hasActorInTitle = Boolean(
                  item.actorName && String(item.title || '').includes(item.actorName)
                );
                return (
                <div
                  key={item.id}
                  style={{
                    padding: '7px 9px',
                    borderRadius: 9,
                    background: 'rgba(12, 14, 22, 0.76)',
                    borderLeft: `3px solid ${
                      item.isNat20
                        ? '#FACC15'
                        : item.isNat1
                          ? '#FB7185'
                          : item.actorColor || 'var(--gold)'
                    }`,
                    fontSize: '0.76rem',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 6 }}>
                    <div style={{ minWidth: 0 }}>
                      {item.actorName && !hasActorInTitle && (
                        <div
                          style={{
                            fontSize: '0.68rem',
                            fontWeight: 700,
                            color: item.actorColor || 'var(--gold)',
                            lineHeight: 1.25,
                            marginBottom: 1,
                          }}
                        >
                          {item.actorName}
                        </div>
                      )}
                      <strong style={{ color: item.actorColor || 'var(--text-main)' }}>
                        {item.title}
                      </strong>
                    </div>
                    {item.total !== null && item.total !== undefined && (
                      <span
                        className="font-display"
                        style={{
                          fontWeight: 800,
                          color: item.isNat20
                            ? '#FACC15'
                            : item.isNat1
                              ? '#FB7185'
                              : 'var(--gold)',
                        }}
                      >
                        {item.total}
                      </span>
                    )}
                  </div>
                  {item.detail && (
                    <div style={{ color: 'var(--text-muted)', marginTop: 2, lineHeight: 1.38 }}>
                      {item.detail}
                    </div>
                  )}
                </div>
                );
              })}
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </>
  );
}