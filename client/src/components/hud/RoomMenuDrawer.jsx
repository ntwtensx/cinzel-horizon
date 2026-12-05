import { createPortal } from 'react-dom';
import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Flame, Copy, Check, Users, Crown, LogOut, ChevronDown, X } from 'lucide-react';

export default function RoomMenuDrawer({
  roomCode,
  players = [],
  isOpen,
  onToggle,
  onClose,
  onLogout,
}) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(roomCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div style={{ position: 'relative', flexShrink: 0 }}>
      {/* ปุ่มเม็ดยาซ้ายบนความสูง 38px เท่ากล่องขวา อยู่ระนาบเดียวกันเป๊ะบนมือถือ */}
      <button
        type="button"
        className="glass-panel hud-interactive hud-room-pill"
        onClick={onToggle}
        title="เปิดเมนูห้อง, รายชื่อผู้เล่น และสลับตัวละคร"
        style={{
          height: 38,
          padding: '0 10px',
          display: 'inline-flex',
          alignItems: 'center',
          gap: 5,
          cursor: 'pointer',
          color: 'var(--gold)',
          whiteSpace: 'nowrap',
          pointerEvents: 'auto',
          borderColor: isOpen ? 'var(--gold)' : undefined,
        }}
      >
        <Flame size={15} color="var(--gold)" />
        <span className="font-display" style={{ fontWeight: 700, fontSize: '0.82rem', letterSpacing: '0.04em' }}>
          {roomCode}
        </span>
        <ChevronDown
          size={14}
          style={{
            color: 'var(--text-muted)',
            transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
            transition: 'transform 0.18s ease',
          }}
        />
      </button>

      {/* ลิ้นชักเมนูห้องซ้ายบน */}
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
              left: 12,
              top: 'calc(54px + var(--safe-top))',
              width: 'min(278px, calc(100vw - 24px))',
              padding: 13,
              zIndex: 48,
              pointerEvents: 'auto',
              display: 'grid',
              gap: 11,
            }}
          >
            {/* หัวแบรนด์ + ปุ่มปิด */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Flame size={17} color="var(--gold)" />
                <div>
                  <div className="font-display" style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.86rem', lineHeight: 1.1 }}>
                    CINZEL HORIZON
                  </div>
                  <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                    โต๊ะผจญภัย Dark Fantasy
                  </div>
                </div>
              </div>
              <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>

            {/* รหัสห้อง + คัดลอก */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 10,
                background: 'rgba(10, 12, 20, 0.72)',
                border: '1px solid var(--border-subtle)',
              }}
            >
              <div>
                <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>รหัสห้องปัจจุบัน</div>
                <div className="font-display" style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--gold)' }}>
                  {roomCode}
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={handleCopy}
                style={{
                  padding: '5px 9px',
                  fontSize: '0.73rem',
                  color: copied ? '#6EE7B7' : 'var(--gold)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                {copied ? <Check size={13} /> : <Copy size={13} />}
                <span>{copied ? 'คัดลอกแล้ว' : 'คัดลอก'}</span>
              </button>
            </div>

            {/* รายชื่อและจำนวนผู้เล่นออนไลน์ */}
            <div style={{ display: 'grid', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                <span style={{ color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Users size={13} color="var(--heal)" /> ผู้เล่นในห้อง
                </span>
                <span className="badge-pill" style={{ fontSize: '0.7rem', padding: '1px 7px', color: 'var(--heal)' }}>
                  {players.length} คน
                </span>
              </div>

              <div
                style={{
                  display: 'grid',
                  gap: 5,
                  maxHeight: 160,
                  overflowY: 'auto',
                  padding: '6px 8px',
                  borderRadius: 9,
                  background: 'rgba(10, 12, 20, 0.55)',
                  border: '1px solid rgba(255, 255, 255, 0.06)',
                }}
              >
                {players.map((p) => (
                  <div
                    key={p.socketId}
                    style={{
                      fontSize: '0.78rem',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 6,
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                      <span>{p.isGM ? '👑' : '🕯️'}</span>
                      <span>{p.playerName}</span>
                    </span>
                    {p.isGM && <Crown size={12} color="var(--gold)" />}
                  </div>
                ))}
              </div>
            </div>

            {/* ปุ่มออกจากระบบ / สลับตัวละคร */}
            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 9 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onLogout();
                }}
                style={{
                  width: '100%',
                  padding: '7px 10px',
                  fontSize: '0.78rem',
                  color: '#FDA4AF',
                  borderColor: 'rgba(251, 113, 133, 0.35)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <LogOut size={14} />
                <span>สลับตัวละคร / ออกจากห้อง</span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </div>
  );
}