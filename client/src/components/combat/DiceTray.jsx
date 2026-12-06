import { createPortal } from 'react-dom';
import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Megaphone, Dices, X, Send, Eye, EyeOff, Sparkles } from 'lucide-react';
import { SKILLS_18, STAT_KEYS, STAT_THEMES } from '@shared/statTheme.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import DiceSpotlightOverlay from './DiceSpotlightOverlay.jsx';

const QUICK_DICE = [4, 6, 8, 10, 12, 20, 100];
const DICE_COUNTS = [1, 2, 3, 4, 5];
const STAT_CHECK_KEYS = STAT_KEYS.filter((k) => k !== 'D20');
const SKILL_FILTER_KEYS = ['ALL', 'STR', 'DEX', 'INT', 'WIS', 'CHA'];
const ROLL_MODES = [
  { id: 'normal', label: 'ปกติ', color: 'var(--gold)' },
  { id: 'avs', label: 'AVS', color: '#4ADE80' },
  { id: 'dis', label: 'DIS', color: '#F87171' },
];

export default function DiceTray({
  actorName,
  actorColor,
  statModifiers = {},
  skillBonuses = {},
  isOpen,
  onToggle,
  onClose,
  onOpenRollRequest,
  hasActiveRollPrompt = false,
}) {
  const [internalOpen, setInternalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('dice'); // 'dice' | 'skills'
  const [skillFilter, setSkillFilter] = useState('ALL');
  const [mode, setMode] = useState('normal');
  const [diceCount, setDiceCount] = useState(1);
  const [mod, setMod] = useState(0);
  const [secretRoll, setSecretRoll] = useState(false);
  const [customFormula, setCustomFormula] = useState('');

  const open = isOpen !== undefined ? isOpen : internalOpen;
  const toggleOpen = onToggle || (() => setInternalOpen((v) => !v));
  const closePanel = onClose || (() => setInternalOpen(false));

  const isGM = useAuthStore((s) => s.session?.mode === 'gm');
  const room = useRoomStore((s) => s.room);

  const filteredSkills = useMemo(() => {
    if (skillFilter === 'ALL') return SKILLS_18;
    return SKILLS_18.filter((sk) => sk.stat === skillFilter);
  }, [skillFilter]);

  const autoCloseOnMobile = () => {
    if (typeof window !== 'undefined' && window.innerWidth <= 640) {
      closePanel();
    }
  };

  const rollStatCheck = (statKey) => {
    if (!room?.code) return;
    const theme = STAT_THEMES[statKey] || STAT_THEMES.D20;
    const totalMod = Number(statModifiers[statKey] ?? 0) + mod;
    const totalModStr = totalMod === 0 ? '' : totalMod > 0 ? `+${totalMod}` : `${totalMod}`;
    const extraTag = mod === 0 ? '' : mod > 0 ? ` (+${mod})` : ` (${mod})`;
    socketActions.rollDice({
      roomCode: room.code,
      formula: `1d20${totalModStr}`,
      label: `ตรวจ ${theme.labelTh} (${statKey})${extraTag}`,
      mode,
      actorName,
      actorColor, // dice-actor-color-synced
      statModifiers,
      statKey,
      secretRoll: isGM && secretRoll,
    });
    autoCloseOnMobile();
  };

  const rollSkillCheck = (skill) => {
    if (!room?.code) return;
    const theme = STAT_THEMES[skill.stat] || STAT_THEMES.D20;
    const sb = skillBonuses[skill.id];
    const baseBonus = Number(sb?.mod ?? statModifiers[skill.stat] ?? 0);
    const totalMod = baseBonus + mod;
    const totalModStr = totalMod === 0 ? '' : totalMod > 0 ? `+${totalMod}` : `${totalMod}`;
    const extraTag = mod === 0 ? '' : mod > 0 ? ` (+${mod})` : ` (${mod})`;
    socketActions.rollDice({
      roomCode: room.code,
      formula: `1d20${totalModStr}`,
      label: `${skill.name} (${skill.th})${extraTag}`,
      mode,
      actorName,
      actorColor, // dice-actor-color-synced
      statModifiers,
      statKey: skill.stat,
      skillId: skill.id,
      secretRoll: isGM && secretRoll,
    });
    autoCloseOnMobile();
  };

  const rollQuick = (sides) => {
    if (!room?.code) return;
    const modStr = mod === 0 ? '' : mod > 0 ? `+${mod}` : `${mod}`;
    const count = sides === 100 ? 1 : diceCount;
    socketActions.rollDice({
      roomCode: room.code,
      formula: `${count}d${sides}${modStr}`,
      label: `ทอย ${count}D${sides}${modStr}`,
      mode: count === 1 && sides === 20 ? mode : 'normal',
      actorName,
      actorColor,
      statModifiers,
      statKey: 'D20',
      secretRoll: isGM && secretRoll,
    });
    autoCloseOnMobile();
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
      secretRoll: isGM && secretRoll,
    });
    setCustomFormula('');
    autoCloseOnMobile();
  };

  return (
    <>
      <DiceSpotlightOverlay />

      <button
        type="button"
        className={open ? 'btn-gold hud-icon-btn' : 'btn-ghost hud-icon-btn'}
        onClick={toggleOpen}
        title="แผงทอยลูกเต๋า 5e และ 18 ความสามารถพิเศษ"
      >
        <Dices size={15} color={open ? '#191510' : 'var(--gold)'} />
        <span className="hide-mobile" style={{ fontSize: '0.76rem' }}>
          ลูกเต๋า
        </span>
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass-panel hud-interactive hud-top-popover"
            style={{
              position: 'fixed',
              right: 12,
              top: 'calc(54px + var(--safe-top))',
              width: 'min(362px, calc(100vw - 24px))',
              maxHeight: '80dvh',
              overflowY: 'auto',
              display: 'flex',
              flexDirection: 'column',
              padding: 13,
              zIndex: 48,
              pointerEvents: 'auto',
              gap: 10,
            }}
          >
            {/* หัวหน้าต่าง */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--gold)', fontWeight: 700, fontSize: '0.88rem' }}>
                <Dices size={16} /> แผงทอยลูกเต๋า 5e
              </div>
              <button type="button" className="btn-ghost" onClick={closePanel} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>

            {/* ปุ่มเรียกทอยลูกเต๋าเฉพาะ GM (ย้ายมาจากเมนูเครื่องมือ GM) */}
            {isGM && onOpenRollRequest && (
              <button
                type="button"
                className="btn-gold"
                onClick={() => {
                  closePanel();
                  onOpenRollRequest();
                }}
                style={{
                  minHeight: 36,
                  padding: '7px 10px',
                  fontSize: '0.76rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  background: 'linear-gradient(135deg, #7DD3FC, #C4B5FD)',
                  color: '#0D101B',
                }}
              >
                <Megaphone size={14} />
                <span>{hasActiveRollPrompt ? 'สร้างคำขอทอยใหม่' : 'เรียกทอยลูกเต๋า'}</span>
              </button>
            )}

            {/* สวิตช์ทอยลับเฉพาะ GM */}
            {isGM && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setSecretRoll((v) => !v)}
                style={{
                  padding: '6px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  borderColor: secretRoll ? '#C084FC' : 'var(--border-subtle)',
                  background: secretRoll ? 'rgba(192, 132, 252, 0.2)' : 'rgba(255,255,255,0.03)',
                  color: secretRoll ? '#E9D5FF' : 'var(--text-muted)',
                }}
              >
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {secretRoll ? <EyeOff size={14} /> : <Eye size={14} />}
                  {secretRoll ? 'โหมดทอยลับ GM (เห็นคนเดียว)' : 'โหมดเปิดเผยให้ทุกคนเห็น'}
                </span>
                <span style={{ fontSize: '0.66rem', opacity: 0.85 }}>สลับ</span>
              </button>
            )}

            {/* โหมดปกติ / AVS / DIS + ค่าบวกลบเพิ่มเติม (ใช้ร่วมได้ทั้ง 2 แท็บ) */}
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
                      fontSize: '0.73rem',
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

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.75rem' }}>
                <span style={{ color: 'var(--text-muted)' }}>Mod</span>
                <button type="button" className="btn-ghost" onClick={() => setMod((v) => v - 1)} style={{ width: 25, height: 25 }}>
                  -
                </button>
                <span className="font-display" style={{ minWidth: 24, textAlign: 'center', color: 'var(--gold)', fontWeight: 700 }}>
                  {mod >= 0 ? `+${mod}` : mod}
                </span>
                <button type="button" className="btn-ghost" onClick={() => setMod((v) => v + 1)} style={{ width: 25, height: 25 }}>
                  +
                </button>
              </div>
            </div>

            {/* แท็บสลับหมวด: ค่าสถานะ & เต๋า | 18 ความสามารถพิเศษ */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 5 }}>
              <button
                type="button"
                className={activeTab === 'dice' ? 'btn-gold' : 'btn-ghost'}
                onClick={() => setActiveTab('dice')}
                style={{
                  padding: '6px 8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                }}
              >
                <Dices size={13} /> ค่าสถานะ & เต๋า
              </button>
              <button
                type="button"
                className={activeTab === 'skills' ? 'btn-gold' : 'btn-ghost'}
                onClick={() => setActiveTab('skills')}
                style={{
                  padding: '6px 8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                }}
              >
                <Sparkles size={13} /> 18 ทักษะพิเศษ
              </button>
            </div>

            {activeTab === 'dice' ? (
              <>
                {/* ปุ่ม Stat Check 1 คลิกสีตรงตามชีทตัวละคร (STR - CHA) */}
                <div style={{ display: 'grid', gap: 5 }}>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', display: 'flex', justifyContent: 'space-between' }}>
                    <span>ทอย Stat Check ทันที (1D20 + ค่าพลัง)</span>
                    <span style={{ opacity: 0.75 }}>{mode.toUpperCase()}</span>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                    {STAT_CHECK_KEYS.map((key) => {
                      const theme = STAT_THEMES[key];
                      const val = Number(statModifiers[key] ?? 0) + mod;
                      const valText = val >= 0 ? `+${val}` : `${val}`;
                      return (
                        <button
                          key={key}
                          type="button"
                          className="btn-ghost"
                          onClick={() => rollStatCheck(key)}
                          title={`ทอย 1D20+${key} (${theme.labelTh} ${valText})`}
                          style={{
                            padding: '6px 7px',
                            borderColor: theme.border,
                            background: theme.bg,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 4,
                          }}
                        >
                          <span className="font-display" style={{ fontSize: '0.73rem', fontWeight: 800, color: theme.color }}>
                            {key}
                          </span>
                          <span className="font-display" style={{ fontSize: '0.74rem', fontWeight: 700, color: '#FFFBEB' }}>
                            {valText}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* ตัวคูณจำนวนลูกเต๋า (1x - 5x) + ปุ่มเต๋าด่วน d4 - d100 */}
                <div style={{ display: 'grid', gap: 6, borderTop: '1px solid var(--border-subtle)', paddingTop: 9 }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>จำนวนลูกเต๋า</span>
                    <div style={{ display: 'flex', gap: 4 }}>
                      {DICE_COUNTS.map((cnt) => (
                        <button
                          key={cnt}
                          type="button"
                          className="btn-ghost"
                          onClick={() => setDiceCount(cnt)}
                          style={{
                            padding: '2px 7px',
                            fontSize: '0.71rem',
                            fontWeight: 700,
                            borderColor: diceCount === cnt ? 'var(--gold)' : 'var(--border-subtle)',
                            color: diceCount === cnt ? 'var(--gold)' : 'var(--text-muted)',
                            background: diceCount === cnt ? 'rgba(242, 198, 121, 0.14)' : 'transparent',
                          }}
                        >
                          {cnt}x
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4 }}>
                    {QUICK_DICE.map((sides) => (
                      <button
                        key={sides}
                        type="button"
                        className={sides === 20 ? 'btn-gold' : 'btn-ghost'}
                        onClick={() => rollQuick(sides)}
                        style={{ padding: '7px 1px', fontSize: sides === 100 ? '0.67rem' : '0.74rem', fontWeight: 700 }}
                      >
                        d{sides}
                      </button>
                    ))}
                  </div>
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
              </>
            ) : (
              /* แท็บ 18 ความสามารถพิเศษ (กรองตามสีค่าพลังแม่ + กดทอย 1 คลิก) */
              <div style={{ display: 'grid', gap: 7 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {SKILL_FILTER_KEYS.map((key) => {
                    const active = skillFilter === key;
                    const theme = key === 'ALL' ? null : STAT_THEMES[key];
                    return (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setSkillFilter(key)}
                        className="btn-ghost"
                        style={{
                          padding: '3px 7px',
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          borderColor: active ? theme?.color || 'var(--gold)' : 'var(--border-subtle)',
                          color: active ? theme?.color || 'var(--gold)' : 'var(--text-muted)',
                          background: active ? theme?.bg || 'rgba(242, 198, 121, 0.14)' : 'transparent',
                        }}
                      >
                        {key === 'ALL' ? 'ทั้งหมด (18)' : key}
                      </button>
                    );
                  })}
                </div>

                <div
                  style={{
                    display: 'grid',
                    gap: 5,
                    maxHeight: 280,
                    overflowY: 'auto',
                    paddingRight: 2,
                  }}
                >
                  {filteredSkills.map((skill) => {
                    const theme = STAT_THEMES[skill.stat] || STAT_THEMES.D20;
                    const sb = skillBonuses[skill.id];
                    const proficient = Boolean(sb?.proficient);
                    const totalMod = Number(sb?.mod ?? statModifiers[skill.stat] ?? 0) + mod;
                    const modText = totalMod >= 0 ? `+${totalMod}` : `${totalMod}`;

                    return (
                      <button
                        key={skill.id}
                        type="button"
                        onClick={() => rollSkillCheck(skill)}
                        style={{
                          padding: '7px 9px',
                          borderRadius: 9,
                          cursor: 'pointer',
                          textAlign: 'left',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 8,
                          background: proficient ? theme.bg : 'rgba(12, 14, 24, 0.72)',
                          border: `1px solid ${proficient ? theme.border : 'rgba(255, 255, 255, 0.1)'}`,
                          color: 'var(--text-main)',
                        }}
                      >
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', fontWeight: 700 }}>
                            <span style={{ color: theme.color }}>●</span>
                            <span style={{ color: proficient ? '#FFFBEB' : 'var(--text-main)' }}>
                              {skill.name}
                            </span>
                            <span className="font-display" style={{ fontSize: '0.63rem', color: theme.color, opacity: 0.9 }}>
                              {skill.stat}
                            </span>
                            {proficient && (
                              <span style={{ fontSize: '0.65rem', color: theme.color }} title="ชำนาญ (+2)">
                                ★
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: '0.66rem',
                              color: 'var(--text-muted)',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              marginTop: 1,
                            }}
                          >
                            {skill.th}
                          </div>
                        </div>

                        <span
                          className="font-display"
                          style={{
                            fontSize: '0.8rem',
                            fontWeight: 800,
                            color: proficient ? theme.color : '#E2E8F0',
                            flexShrink: 0,
                          }}
                        >
                          {modText}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </>
  );
}