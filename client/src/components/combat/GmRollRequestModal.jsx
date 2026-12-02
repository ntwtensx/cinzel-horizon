import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Megaphone,
  X,
  Check,
  Eye,
  EyeOff,
  Users,
  Sparkles,
  Shield,
} from 'lucide-react';
import {
  SKILLS_18,
  STAT_KEYS,
  STAT_THEMES,
  resolveRollOption,
} from '@shared/statTheme.js';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from '../character/CharacterAvatar.jsx';

const QUICK_ACTIONS = [
  { label: 'สังเกตการณ์รอบตัว', checks: ['perception'], ac: 13 },
  { label: 'ลอบเร้น / ซ่อนตัว', checks: ['stealth'], ac: 14 },
  { label: 'เจรจาโน้มน้าว', checks: ['persuasion'], ac: 13 },
  { label: 'สำรวจร่องรอย', checks: ['investigation'], ac: 14 },
  { label: 'งัด / ปีนป่าย', checks: ['athletics', 'STR'], ac: 14 },
  { label: 'รับรู้จิตใจ / จับโกหก', checks: ['insight'], ac: 13 },
  { label: 'ตรวจสอบรูนเวท', checks: ['arcana'], ac: 14 },
];

const SKILL_FILTER_KEYS = ['ALL', 'STR', 'DEX', 'INT', 'WIS', 'CHA'];

const ROLL_MODES = [
  { id: 'normal', label: 'ปกติ', color: 'var(--gold)' },
  { id: 'avs', label: 'AVS (ได้เปรียบ)', color: '#4ADE80' },
  { id: 'dis', label: 'DIS (เสียเปรียบ)', color: '#F87171' },
];

function resolveHeroVisual(token) {
  const bp =
    (token.characterId && getCharacterBlueprint(token.characterId)) ||
    CHARACTER_LIST.find((c) => c.nameTh === token.name || c.name === token.name) ||
    null;
  return {
    avatar: bp?.avatar || '',
    palette: bp?.palette || [token.color || '#F2C679', '#FFF3D1', '#3B3F58'],
    color: bp?.color || token.color || '#F2C679',
  };
}

export default function GmRollRequestModal({ isOpen, onClose, roomCode, tokens = [] }) {
  const [actionTitle, setActionTitle] = useState('');
  const [allowedStats, setAllowedStats] = useState(['perception']);
  const [skillFilter, setSkillFilter] = useState('ALL');
  const [acInput, setAcInput] = useState('13');
  const [hideAc, setHideAc] = useState(false);
  const [mode, setMode] = useState('normal');
  const [selectedIds, setSelectedIds] = useState([]);
  const [showOtherTokens, setShowOtherTokens] = useState(false);

  const heroTokens = useMemo(
    () => tokens.filter((t) => t.role === 'hero'),
    [tokens]
  );

  const otherTokens = useMemo(
    () => tokens.filter((t) => t.role !== 'hero' && (t.hp ?? 0) > 0),
    [tokens]
  );

  const filteredSkills = useMemo(() => {
    if (skillFilter === 'ALL') return SKILLS_18;
    return SKILLS_18.filter((sk) => sk.stat === skillFilter);
  }, [skillFilter]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  useEffect(() => {
    if (isOpen && selectedIds.length === 0 && heroTokens.length > 0) {
      setSelectedIds(
        heroTokens.filter((t) => (t.hp ?? 0) > 0).map((t) => t.id)
      );
    }
  }, [isOpen, heroTokens, selectedIds.length]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const primaryOpt = resolveRollOption(allowedStats[0] || 'D20');

  const toggleCheck = (key) => {
    setAllowedStats((prev) => {
      if (prev.includes(key)) {
        if (prev.length === 1) return prev;
        return prev.filter((item) => item !== key);
      }
      return [...prev, key];
    });
  };

  const toggleToken = (id) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const selectAllHeroes = () => {
    const aliveIds = heroTokens.filter((t) => (t.hp ?? 0) > 0).map((t) => t.id);
    setSelectedIds(aliveIds.length > 0 ? aliveIds : heroTokens.map((t) => t.id));
  };

  const applyPreset = (preset) => {
    setActionTitle(preset.label);
    setAllowedStats(preset.checks);
    setAcInput(String(preset.ac));
  };

  const canSubmit = Boolean(actionTitle.trim() && allowedStats.length > 0 && selectedIds.length > 0);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!canSubmit || !roomCode) return;

    const trimmedAc = String(acInput).trim();
    const parsedAc = trimmedAc === '' ? null : Math.max(1, Math.min(40, Math.round(Number(trimmedAc) || 10)));

    socketActions.createRollPrompt({
      roomCode,
      actionTitle: actionTitle.trim(),
      allowedStats,
      ac: parsedAc,
      hideAc,
      mode,
      targetTokenIds: selectedIds,
    });
    onClose();
  };

  const visibleTokenList = showOtherTokens ? [...heroTokens, ...otherTokens] : heroTokens;

  return createPortal(
    <AnimatePresence>
      <div
        className="sheet-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 70,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14,
          background: 'rgba(5, 7, 14, 0.72)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="glass-panel hud-interactive"
          style={{
            width: 'min(540px, 100%)',
            maxHeight: '90dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: primaryOpt.border,
            boxShadow: `0 18px 50px rgba(0, 0, 0, 0.72), 0 0 32px ${primaryOpt.glow}`,
            display: 'grid',
            gap: 13,
          }}
        >
          {/* หัวหน้าต่าง */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  display: 'grid',
                  placeItems: 'center',
                  background: primaryOpt.bg,
                  border: `1.5px solid ${primaryOpt.color}`,
                }}
              >
                <Megaphone size={17} color={primaryOpt.color} />
              </div>
              <div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#FFFBEB' }}>
                  เรียกทอยลูกเต๋า (GM Skill Check)
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                  เลือกได้ทั้ง 6 ค่าสถานะหลักและ 18 ความสามารถพิเศษ
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* 1. ชื่อการกระทำ + ปุ่มลัดสถานการณ์ */}
          <div style={{ display: 'grid', gap: 6 }}>
            <label style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--gold)' }}>
              1. การกระทำนี้คืออะไร
            </label>
            <input
              className="input-cozy"
              placeholder="เช่น งัดประตูเหล็กโบราณ, สังเกตกับดัก, เจรจาขอผ่านทาง..."
              value={actionTitle}
              onChange={(e) => setActionTitle(e.target.value)}
              maxLength={120}
              style={{ padding: '9px 11px', fontSize: '0.84rem' }}
            />
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {QUICK_ACTIONS.map((preset) => {
                const opt = resolveRollOption(preset.checks[0]);
                return (
                  <button
                    key={preset.label}
                    type="button"
                    className="btn-ghost"
                    onClick={() => applyPreset(preset)}
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.68rem',
                      color: opt.color,
                      borderColor: opt.border,
                      background: opt.bg,
                    }}
                  >
                    {preset.label} ({opt.shortLabel})
                  </button>
                );
              })}
            </div>
          </div>

          {/* 2. ช่องติ๊กเลือกค่าสถานะ + 18 ความสามารถพิเศษ (สีตรงตามชีทตัวละคร) */}
          <div style={{ display: 'grid', gap: 8 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--gold)' }}>
                2. ขอทอยค่าอะไรบ้าง (ติ๊กได้มากกว่า 1 อย่าง)
              </span>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                เลือกแล้ว {allowedStats.length} รายการ
              </span>
            </div>

            {/* ชิปสรุปรายการที่ติ๊กเลือกไว้แล้ว */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {allowedStats.map((key) => {
                const opt = resolveRollOption(key);
                return (
                  <button
                    key={`sel-${key}`}
                    type="button"
                    onClick={() => toggleCheck(key)}
                    title={allowedStats.length > 1 ? 'แตะเพื่อเอาออก' : 'ต้องเลือกอย่างน้อย 1 รายการ'}
                    className="badge-pill"
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.68rem',
                      fontWeight: 800,
                      color: opt.color,
                      borderColor: opt.color,
                      background: opt.bg,
                      cursor: allowedStats.length > 1 ? 'pointer' : 'default',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <span>
                      {opt.kind === 'skill' ? `${opt.label} (${opt.statKey})` : `${opt.label} · ${opt.labelTh}`}
                    </span>
                    {allowedStats.length > 1 && <X size={11} />}
                  </button>
                );
              })}
            </div>

            {/* กลุ่ม A: 6 ค่าสถานะหลัก + D20 */}
            <div style={{ display: 'grid', gap: 5 }}>
              <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                ค่าสถานะหลัก (Ability Checks) & ทอยเปล่า
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(112px, 1fr))', gap: 5 }}>
                {STAT_KEYS.map((key) => {
                  const theme = STAT_THEMES[key];
                  const checked = allowedStats.includes(key);
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => toggleCheck(key)}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 9,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 5,
                        background: checked ? theme.bg : 'rgba(12, 14, 24, 0.72)',
                        border: `1.5px solid ${checked ? theme.color : 'rgba(255, 255, 255, 0.12)'}`,
                        boxShadow: checked ? `0 0 12px ${theme.glow}` : 'none',
                        color: checked ? '#FFFBEB' : 'var(--text-muted)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ textAlign: 'left', lineHeight: 1.15 }}>
                        <div className="font-display" style={{ fontSize: '0.74rem', fontWeight: 800, color: checked ? theme.color : 'var(--text-main)' }}>
                          {theme.label}
                        </div>
                        <div style={{ fontSize: '0.63rem', opacity: 0.85 }}>
                          {theme.labelTh}
                        </div>
                      </div>
                      <span
                        style={{
                          width: 17,
                          height: 17,
                          borderRadius: 5,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                          background: checked ? theme.color : 'rgba(255,255,255,0.06)',
                          color: '#0D101B',
                        }}
                      >
                        {checked && <Check size={11} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* กลุ่ม B: 18 ความสามารถพิเศษ (กรองตามสีค่าพลังแม่ได้) */}
            <div style={{ display: 'grid', gap: 6, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 8 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)', fontWeight: 600 }}>
                  ความสามารถพิเศษ 18 ทักษะ (Skill Checks)
                </span>
                <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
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
                          padding: '2px 7px',
                          fontSize: '0.65rem',
                          fontWeight: 800,
                          borderColor: active ? theme?.color || 'var(--gold)' : 'var(--border-subtle)',
                          color: active ? theme?.color || 'var(--gold)' : 'var(--text-muted)',
                          background: active ? theme?.bg || 'rgba(242, 198, 121, 0.14)' : 'transparent',
                        }}
                      >
                        {key === 'ALL' ? 'ทั้งหมด' : key}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fill, minmax(152px, 1fr))',
                  gap: 5,
                  maxHeight: 178,
                  overflowY: 'auto',
                  paddingRight: 2,
                }}
              >
                {filteredSkills.map((skill) => {
                  const theme = STAT_THEMES[skill.stat] || STAT_THEMES.D20;
                  const checked = allowedStats.includes(skill.id);
                  return (
                    <button
                      key={skill.id}
                      type="button"
                      onClick={() => toggleCheck(skill.id)}
                      style={{
                        padding: '6px 8px',
                        borderRadius: 9,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                        background: checked ? theme.bg : 'rgba(12, 14, 24, 0.72)',
                        border: `1.5px solid ${checked ? theme.color : 'rgba(255, 255, 255, 0.1)'}`,
                        boxShadow: checked ? `0 0 12px ${theme.glow}` : 'none',
                        color: checked ? '#FFFBEB' : 'var(--text-muted)',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ textAlign: 'left', minWidth: 0, lineHeight: 1.18 }}>
                        <div
                          style={{
                            fontSize: '0.72rem',
                            fontWeight: 800,
                            color: checked ? theme.color : 'var(--text-main)',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          <span style={{ color: theme.color }}>●</span> {skill.name}{' '}
                          <span className="font-display" style={{ fontSize: '0.6rem', opacity: 0.85 }}>
                            {skill.stat}
                          </span>
                        </div>
                        <div
                          style={{
                            fontSize: '0.63rem',
                            opacity: 0.85,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {skill.th}
                        </div>
                      </div>
                      <span
                        style={{
                          width: 17,
                          height: 17,
                          borderRadius: 5,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                          background: checked ? theme.color : 'rgba(255,255,255,0.06)',
                          color: '#0D101B',
                        }}
                      >
                        {checked && <Check size={11} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          {/* 3. ค่า AC เป้าหมาย + สวิตช์ซ่อน AC + โหมดทอย */}
          <div
            style={{
              display: 'grid',
              gap: 9,
              padding: '10px 11px',
              borderRadius: 11,
              background: 'rgba(10, 12, 22, 0.68)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Shield size={15} color="var(--gold)" />
                <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#FFFBEB' }}>
                  3. ค่าเป้าหมาย AC / DC
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setAcInput((v) => String(Math.max(1, (Number(v) || 10) - 1)))}
                  style={{ width: 28, height: 28 }}
                >
                  -
                </button>
                <input
                  type="number"
                  min={1}
                  max={40}
                  placeholder="ไม่ระบุ"
                  value={acInput}
                  onChange={(e) => setAcInput(e.target.value)}
                  className="input-cozy font-display"
                  style={{
                    width: 68,
                    padding: '5px 6px',
                    textAlign: 'center',
                    fontSize: '0.92rem',
                    fontWeight: 800,
                    color: 'var(--gold)',
                  }}
                />
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setAcInput((v) => String(Math.min(40, (Number(v) || 10) + 1)))}
                  style={{ width: 28, height: 28 }}
                >
                  +
                </button>
                {acInput !== '' && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setAcInput('')}
                    style={{ padding: '4px 7px', fontSize: '0.68rem', color: 'var(--text-muted)' }}
                    title="ไม่กำหนดค่า AC (ทอยดูผลลัพธ์อย่างเดียว)"
                  >
                    ไม่ตั้ง AC
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', gap: 4 }}>
                {ROLL_MODES.map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    className="btn-ghost"
                    onClick={() => setMode(m.id)}
                    style={{
                      padding: '4px 8px',
                      fontSize: '0.7rem',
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

              <button
                type="button"
                className="btn-ghost"
                onClick={() => setHideAc((v) => !v)}
                disabled={acInput === ''}
                style={{
                  padding: '4px 9px',
                  fontSize: '0.7rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  opacity: acInput === '' ? 0.4 : 1,
                  borderColor: hideAc ? '#C084FC' : 'var(--border-subtle)',
                  color: hideAc ? '#E9D5FF' : 'var(--text-muted)',
                  background: hideAc ? 'rgba(192, 132, 252, 0.2)' : 'transparent',
                }}
              >
                {hideAc ? <EyeOff size={12} /> : <Eye size={12} />}
                <span>{hideAc ? 'ซ่อนเลข AC (AC ???)' : 'แสดงเลข AC'}</span>
              </button>
            </div>
          </div>

          {/* 4. เลือกผู้เล่นที่ต้องทอย (เลือกได้หลายคน) */}
          <div style={{ display: 'grid', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <Users size={14} /> 4. เลือกผู้เล่นที่ต้องทอย ({selectedIds.length} คน)
              </span>
              <div style={{ display: 'flex', gap: 5 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={selectAllHeroes}
                  style={{ padding: '3px 8px', fontSize: '0.68rem', color: '#4ADE80' }}
                >
                  เลือกทุกคน
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setSelectedIds([])}
                  style={{ padding: '3px 8px', fontSize: '0.68rem', color: 'var(--text-muted)' }}
                >
                  ล้าง
                </button>
                {otherTokens.length > 0 && (
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setShowOtherTokens((v) => !v)}
                    style={{ padding: '3px 8px', fontSize: '0.68rem', color: 'var(--gold)' }}
                  >
                    {showOtherTokens ? 'ซ่อน NPC/มอน' : '+ NPC/มอน'}
                  </button>
                )}
              </div>
            </div>

            {visibleTokenList.length === 0 ? (
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textAlign: 'center', padding: 14, borderRadius: 10, background: 'rgba(10,12,20,0.5)' }}>
                ยังไม่มีโทเคนตัวละครผู้เล่นอยู่บนกระดาน
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))', gap: 6 }}>
                {visibleTokenList.map((token) => {
                  const vis = resolveHeroVisual(token);
                  const checked = selectedIds.includes(token.id);
                  const isDead = (token.hp ?? 0) <= 0;
                  return (
                    <button
                      key={token.id}
                      type="button"
                      onClick={() => toggleToken(token.id)}
                      style={{
                        padding: '7px 9px',
                        borderRadius: 11,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        background: checked ? `${vis.color}24` : 'rgba(12, 14, 24, 0.72)',
                        border: `1.5px solid ${checked ? vis.color : 'rgba(255, 255, 255, 0.12)'}`,
                        boxShadow: checked ? `0 0 14px ${vis.color}33` : 'none',
                        opacity: isDead ? 0.55 : 1,
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                        <CharacterAvatar
                          src={vis.avatar}
                          icon={token.icon}
                          alt={token.name}
                          palette={vis.palette}
                          size={32}
                          dead={isDead}
                        />
                        <div style={{ textAlign: 'left', minWidth: 0 }}>
                          <div
                            style={{
                              fontSize: '0.79rem',
                              fontWeight: 700,
                              color: checked ? '#FFFBEB' : vis.color,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                            }}
                          >
                            {token.name}
                          </div>
                          <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                            HP {token.hp}/{token.maxHp}
                          </div>
                        </div>
                      </div>

                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                          background: checked ? vis.color : 'rgba(255,255,255,0.06)',
                          color: '#0B0E17',
                        }}
                      >
                        {checked && <Check size={13} strokeWidth={3} />}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* ปุ่มส่งคำขอ */}
          <div style={{ display: 'flex', gap: 8, paddingTop: 4 }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              style={{ padding: '9px 14px', fontSize: '0.8rem' }}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={!canSubmit}
              className="btn-gold"
              style={{
                flex: 1,
                padding: '10px 14px',
                fontSize: '0.84rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 7,
                opacity: canSubmit ? 1 : 0.45,
                background: canSubmit
                  ? `linear-gradient(135deg, ${primaryOpt.color}, ${primaryOpt.secondary})`
                  : undefined,
                color: '#110E0A',
              }}
            >
              <Sparkles size={16} />
              <span>ส่งคำขอทอยให้ทั้งห้อง ({selectedIds.length} คน)</span>
            </button>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>,
    document.body
  );
}