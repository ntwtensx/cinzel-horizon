import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Dices, X, Send, Sparkles, Skull } from 'lucide-react';
import { useCombatStore } from '../../store/useCombatStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const QUICK_DICE = [4, 6, 8, 10, 12, 20];
const ROLL_MODES = [
  { id: 'normal', label: 'ปกติ', color: 'var(--gold)' },
  { id: 'avs', label: 'AVS', color: '#6EE7B7' },
  { id: 'dis', label: 'DIS', color: '#FB7185' },
];

export default function DiceTray({
  actorName,
  actorColor,
  statModifiers = {},
  isOpen,
  onToggle,
  onClose,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [mode, setMode] = useState('normal');
  const [mod, setMod] = useState(0);
  const [customFormula, setCustomFormula] = useState('');

  const open = isOpen !== undefined ? isOpen : internalOpen;
  const toggleOpen = onToggle || (() => setInternalOpen((v) => !v));
  const closePanel = onClose || (() => setInternalOpen(false));

  const room = useRoomStore((s) => s.room);
  const spotlightRoll = useCombatStore((s) => s.spotlightRoll);

  const rollQuick = (sides) => {
    if (!room?.code) return;
    const modStr = mod === 0 ? '' : mod > 0 ? `+${mod}` : `${mod}`;
    socketActions.rollDice({
      roomCode: room.code,
      formula: `1d${sides}${modStr}`,
      label: `ทอย 1D${sides}${modStr}`,
      mode: sides === 20 ? mode : 'normal',
      actorName,
      actorColor,
      statModifiers,
    });
  };

  const handleCustomSubmit = (e) => {
    e.preventDefault();
    const trimmed = customFormula.trim();
    if (!trimmed || !room?.code) return;
    socketActions.rollDice({
      roomCode: room.code,
      formula: trimmed,
      label: `สูตร ${trimmed}`,
      mode,
      actorName,
      actorColor,
      statModifiers,
    });
    setCustomFormula('');
  };

  return (
    <>
      {/* ป้ายประกาศผลทอยเต๋า & Nat 20 / Nat 1 Spotlight */}
      <AnimatePresence>
        {spotlightRoll && (
          <motion.div
            key={spotlightRoll.log?.id || spotlightRoll.total}
            initial={{ opacity: 0, y: -18, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.94 }}
            className="glass-panel"
            style={{
              position: 'fixed',
              top: 'calc(64px + var(--safe-top))',
              left: '50%',
              transform: 'translateX(-50%)',
              zIndex: 45,
              padding: '10px 18px',
              minWidth: 210,
              maxWidth: 'calc(100vw - 24px)',
              textAlign: 'center',
              pointerEvents: 'none',
              borderColor: spotlightRoll.isNat20
                ? '#FACC15'
                : spotlightRoll.isNat1
                  ? '#FB7185'
                  : spotlightRoll.actorColor || 'var(--gold)',
              boxShadow: spotlightRoll.isNat20
                ? '0 0 34px rgba(250, 204, 21, 0.55)'
                : spotlightRoll.isNat1
                  ? '0 0 30px rgba(251, 113, 133, 0.5)'
                  : 'var(--shadow-cozy)',
            }}
          >
            {spotlightRoll.isNat20 && (
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#FACC15', display: 'flex', justifyContent: 'center', gap: 4, alignItems: 'center' }}>
                <Sparkles size={13} /> CRITICAL NAT 20! <Sparkles size={13} />
              </div>
            )}
            {spotlightRoll.isNat1 && (
              <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#FB7185', display: 'flex', justifyContent: 'center', gap: 4, alignItems: 'center' }}>
                <Skull size={13} /> CRITICAL FAIL NAT 1!
              </div>
            )}
            <div style={{ fontSize: '0.78rem', color: spotlightRoll.actorColor || 'var(--gold)', fontWeight: 600 }}>
              {spotlightRoll.actorName} · {spotlightRoll.label}
            </div>
            <div
              className="font-display"
              style={{
                fontSize: '1.7rem',
                fontWeight: 800,
                color: spotlightRoll.isNat20 ? '#FACC15' : spotlightRoll.isNat1 ? '#FB7185' : 'var(--text-main)',
                lineHeight: 1.1,
              }}
            >
              {spotlightRoll.total}
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
              {spotlightRoll.breakdown}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* ปุ่มเปิดแผงทอยลูกเต๋า */}
      <button
        type="button"
        className={open ? 'btn-gold hud-icon-btn' : 'btn-ghost hud-icon-btn'}
        onClick={toggleOpen}
        title="แผงทอยลูกเต๋า 5e"
      >
        <Dices size={15} color={open ? '#191510' : 'var(--gold)'} />
        <span className="hide-mobile" style={{ fontSize: '0.76rem' }}>
          ลูกเต๋า
        </span>
      </button>

      {/* หน้าต่างทอยลูกเต๋าแบบกะทัดรัด (แยกขาดจากบันทึกการต่อสู้แล้ว) */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass-panel hud-interactive"
            style={{
              position: 'fixed',
              right: 12,
              top: 'calc(58px + var(--safe-top))',
              width: 'min(330px, calc(100vw - 24px))',
              display: 'flex',
              flexDirection: 'column',
              padding: 13,
              zIndex: 42,
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)', fontWeight: 700, fontSize: '0.88rem' }}>
                <Dices size={16} /> แผงทอยลูกเต๋า 5e
              </div>
              <button type="button" className="btn-ghost" onClick={closePanel} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>

            {/* โหมดปกติ / AVS / DIS + ค่าบวกลบ */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {ROLL_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setMode(m.id)}
                    className="btn-ghost"
                    style={{
                      padding: '5px 8px',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      borderColor: mode === m.id ? m.color : 'var(--border-subtle)',
                      color: mode === m.id ? m.color : 'var(--text-muted)',
                      background: mode === m.id ? 'rgba(255,255,255,0.09)' : 'transparent',
                    }}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Mod</span>
                <button type="button" className="btn-ghost" onClick={() => setMod((v) => v - 1)} style={{ width: 26, height: 26 }}>
                  -
                </button>
                <span className="font-display" style={{ minWidth: 24, textAlign: 'center', color: 'var(--gold)', fontWeight: 700 }}>
                  {mod >= 0 ? `+${mod}` : mod}
                </span>
                <button type="button" className="btn-ghost" onClick={() => setMod((v) => v + 1)} style={{ width: 26, height: 26 }}>
                  +
                </button>
              </div>
            </div>

            {/* ปุ่มลูกเต๋าด่วน d4 - d20 */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 5 }}>
              {QUICK_DICE.map((sides) => (
                <button
                  key={sides}
                  type="button"
                  className={sides === 20 ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => rollQuick(sides)}
                  style={{ padding: '8px 2px', fontSize: '0.78rem', fontWeight: 700 }}
                >
                  d{sides}
                </button>
              ))}
            </div>

            {/* สูตรเต๋าอิสระ */}
            <form onSubmit={handleCustomSubmit} style={{ display: 'flex', gap: 6 }}>
              <input
                className="input-cozy"
                placeholder="สูตรเต๋า เช่น 2d6+3 หรือ 1d20+CHA"
                value={customFormula}
                onChange={(e) => setCustomFormula(e.target.value)}
                style={{ padding: '8px 10px', fontSize: '0.82rem' }}
              />
              <button type="submit" className="btn-gold" style={{ padding: '0 12px', flexShrink: 0 }}>
                <Send size={15} />
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}