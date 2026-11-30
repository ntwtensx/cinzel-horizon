import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Sparkles,
  RotateCcw,
  Wand2,
  Lock,
  Check,
  X,
  Plus,
  Minus,
  Heart,
  Shield,
  Zap,
  Footprints,
} from 'lucide-react';
import {
  STAT_KEYS,
  ABILITY_META,
  SKILLS_18,
  POINT_BUY_RULES,
  createDefaultBaseStats,
  getPointBuySpent,
  validateSkillSelection,
  computeCharacterStats,
} from '@shared/skillsAndStats.js';
import { formatMod } from '@shared/gameRules.js';
import { characterApi } from '../../services/api.js';
import CharacterAvatar from './CharacterAvatar.jsx';

export default function CharacterCreationModal({ blueprint, onClose, onCreated }) {
  const [baseStats, setBaseStats] = useState(() => ({ ...blueprint.quickPreset }));
  const [chosenSkills, setChosenSkills] = useState([]);
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const spent = useMemo(() => getPointBuySpent(baseStats), [baseStats]);
  const remaining = POINT_BUY_RULES.BUDGET - spent;

  const skillCheck = useMemo(
    () => validateSkillSelection(blueprint, chosenSkills),
    [blueprint, chosenSkills]
  );

  const computed = useMemo(
    () => computeCharacterStats(blueprint, baseStats, chosenSkills),
    [blueprint, baseStats, chosenSkills]
  );

  const adjustStat = (key, delta) => {
    const nextVal = baseStats[key] + delta;
    if (nextVal < POINT_BUY_RULES.MIN_SCORE || nextVal > POINT_BUY_RULES.MAX_SCORE) return;
    const candidate = { ...baseStats, [key]: nextVal };
    if (getPointBuySpent(candidate) > POINT_BUY_RULES.BUDGET) return;
    setBaseStats(candidate);
  };

  const toggleSkill = (skillId) => {
    const isFree = (blueprint.skillRules.freeSkills || []).includes(skillId);
    if (isFree) return;

    if (chosenSkills.includes(skillId)) {
      setChosenSkills(chosenSkills.filter((id) => id !== skillId));
      return;
    }

    const next = [...chosenSkills, skillId];
    if (validateSkillSelection(blueprint, next).valid) {
      setChosenSkills(next);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (remaining !== 0) {
      setError(`กรุณาใช้แต้มสเตตัสให้ครบ 27 แต้ม (ยังเหลืออีก ${remaining} แต้ม)`);
      return;
    }
    if (!skillCheck.complete) {
      setError(`กรุณาเลือกทักษะพิเศษให้ครบ ${skillCheck.totalRequired} รายการ`);
      return;
    }
    if (!/^\d{4}$/.test(pin)) {
      setError('กรุณาตั้งรหัส PIN เป็นตัวเลข 4 หลัก');
      return;
    }
    if (pin !== confirmPin) {
      setError('รหัส PIN ทั้งสองช่องไม่ตรงกัน');
      return;
    }

    try {
      setSubmitting(true);
      const res = await characterApi.claimCharacter(blueprint.id, {
        pin,
        confirmPin,
        baseStats,
        chosenSkills,
        playerAlias: blueprint.nameTh,
      });
      onCreated(res.character);
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const freeSkillSet = new Set(blueprint.skillRules.freeSkills || []);

  return (
    <div className="creation-overlay">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass-panel creation-modal"
      >
        {/* แถบสรุปติดขอบบนเวลาเลื่อนหน้าจอบนมือถือ */}
        <div className="creation-sticky-bar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
            <CharacterAvatar
              src={blueprint.avatar}
              icon={blueprint.icon}
              alt={blueprint.nameTh}
              palette={blueprint.palette}
              size={30}
            />
            <strong
              style={{
                color: blueprint.color,
                fontSize: '0.92rem',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {blueprint.nameTh}
            </strong>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
            <span
              className="badge-pill"
              style={{
                fontSize: '0.75rem',
                borderColor: remaining === 0 ? '#6EE7B7' : '#F2C679',
                color: remaining === 0 ? '#6EE7B7' : '#F2C679',
                fontWeight: 700,
              }}
            >
              แต้ม: {remaining}/27
            </span>
            <span
              className="badge-pill"
              style={{
                fontSize: '0.75rem',
                borderColor: skillCheck.complete ? '#6EE7B7' : '#F2C679',
                color: skillCheck.complete ? '#6EE7B7' : '#F2C679',
                fontWeight: 700,
              }}
            >
              ทักษะ: {skillCheck.chosenCount}/{skillCheck.totalRequired}
            </span>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 6 }} title="ปิด">
              <X size={17} />
            </button>
          </div>
        </div>

        {/* ส่วนหัวรูปตัวละคร & เผ่าพันธุ์ */}
        <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 16 }}>
          <CharacterAvatar
            src={blueprint.avatar}
            icon={blueprint.icon}
            alt={blueprint.nameTh}
            palette={blueprint.palette}
            size={66}
            glow
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <h2 className="font-display" style={{ color: blueprint.color, fontSize: 'clamp(1.1rem, 4vw, 1.35rem)' }}>
              {blueprint.name}
            </h2>
            <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 2 }}>
              เผ่าพันธุ์: <strong style={{ color: 'var(--text-main)' }}>{blueprint.race.nameTh}</strong> · อาชีพ:{' '}
              <strong style={{ color: 'var(--gold)' }}>{blueprint.className}</strong> ({blueprint.title})
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
              {blueprint.race.traits.map((t) => (
                <span
                  key={t.id}
                  style={{
                    fontSize: '0.74rem',
                    padding: '5px 10px',
                    borderRadius: 10,
                    background: 'rgba(255,255,255,0.04)',
                    border: `1px solid ${blueprint.color}44`,
                    lineHeight: 1.35,
                  }}
                >
                  ✦ <strong>{t.name}:</strong> <span style={{ color: 'var(--text-muted)' }}>{t.desc}</span>
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* แถบสถิติสุทธิ */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(110px, 1fr))',
            gap: 8,
            marginBottom: 18,
          }}
        >
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '8px 10px' }}>
            <Heart size={14} color="#6EE7B7" /> HP <strong>{computed.maxHp}</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '8px 10px' }}>
            <Shield size={14} color="#38BDF8" /> AC <strong>{computed.ac}</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '8px 10px' }}>
            <Zap size={14} color="#FACC15" /> Init <strong>{formatMod(computed.initiative)}</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '8px 10px' }}>
            <Footprints size={14} color="#F2C679" /> <strong>{computed.speedFt} ft</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '8px 10px' }}>
            <Sparkles size={14} color={blueprint.resource.color} /> พลัง <strong>{computed.maxEnergy}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 20 }}>
          {/* ส่วนที่ 1: Status Ability Scores 6 สี */}
          <section>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                marginBottom: 12,
              }}
            >
              <div>
                <h3 style={{ fontSize: '0.96rem', color: 'var(--gold)' }}>
                  1. Status Ability Scores (Point Buy 27 แต้ม)
                </h3>
                <p style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>
                  ช่องเรืองแสงคือค่าหลัก · ค่า 8–13 ใช้ 1 แต้ม, 14–15 ใช้ 2 แต้ม
                </p>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setBaseStats({ ...blueprint.quickPreset })}
                  style={{ padding: '7px 10px', fontSize: '0.76rem', display: 'flex', gap: 5, alignItems: 'center' }}
                >
                  <Wand2 size={14} color="var(--gold)" /> จัดแนะนำ
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setBaseStats(createDefaultBaseStats())}
                  style={{ padding: '7px 10px', fontSize: '0.76rem', display: 'flex', gap: 5, alignItems: 'center' }}
                >
                  <RotateCcw size={14} /> รีเซ็ต
                </button>
              </div>
            </div>

            <div className="stat-grid-6">
              {STAT_KEYS.map((key) => {
                const meta = ABILITY_META[key];
                const isPrimary = blueprint.primaryStats.includes(key);
                const base = baseStats[key];
                const racial = blueprint.race.statBonuses[key] || 0;
                const total = computed.finalStats[key];
                const mod = computed.modifiers[key];

                const canDec = base > POINT_BUY_RULES.MIN_SCORE;
                const canInc =
                  base < POINT_BUY_RULES.MAX_SCORE &&
                  getPointBuySpent({ ...baseStats, [key]: base + 1 }) <= POINT_BUY_RULES.BUDGET;

                return (
                  <div
                    key={key}
                    style={{
                      padding: '12px 10px',
                      borderRadius: 14,
                      background: isPrimary ? `${meta.color}18` : 'rgba(12, 14, 22, 0.72)',
                      border: `1.5px solid ${isPrimary ? meta.color : `${meta.color}44`}`,
                      boxShadow: isPrimary ? `0 0 18px ${meta.glow}` : 'none',
                      textAlign: 'center',
                      position: 'relative',
                    }}
                  >
                    {isPrimary && (
                      <div
                        style={{
                          position: 'absolute',
                          top: -9,
                          left: '50%',
                          transform: 'translateX(-50%)',
                          background: meta.color,
                          color: '#11131B',
                          fontSize: '0.66rem',
                          fontWeight: 800,
                          padding: '1px 7px',
                          borderRadius: 999,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ★ ค่าหลัก
                      </div>
                    )}

                    <div className="font-display" style={{ color: meta.color, fontWeight: 800, fontSize: '0.95rem' }}>
                      {meta.label}
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                      {meta.th}
                    </div>

                    <div
                      className="font-display"
                      style={{ fontSize: '1.55rem', fontWeight: 800, color: meta.color, lineHeight: 1.1 }}
                    >
                      {formatMod(mod)}
                    </div>
                    <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                      รวม <strong style={{ color: 'var(--text-main)' }}>{total}</strong>
                      {racial > 0 && <span style={{ color: '#6EE7B7', marginLeft: 3 }}>(+{racial})</span>}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={!canDec}
                        onClick={() => adjustStat(key, -1)}
                        style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', opacity: canDec ? 1 : 0.3 }}
                      >
                        <Minus size={15} />
                      </button>
                      <span className="font-display" style={{ minWidth: 22, fontWeight: 700, fontSize: '1rem' }}>
                        {base}
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={!canInc}
                        onClick={() => adjustStat(key, 1)}
                        style={{ width: 34, height: 34, display: 'grid', placeItems: 'center', opacity: canInc ? 1 : 0.3 }}
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ส่วนที่ 2: 18 ทักษะพิเศษ */}
          <section>
            <div style={{ marginBottom: 10 }}>
              <h3 style={{ fontSize: '0.96rem', color: 'var(--gold)' }}>
                2. เลือกทักษะพิเศษ ({skillCheck.chosenCount} / {skillCheck.totalRequired} รายการ)
              </h3>
              <p style={{ fontSize: '0.77rem', color: 'var(--text-muted)' }}>
                {blueprint.skillRules.note} (ชำนาญ +2)
              </p>
            </div>

            <div className="skill-grid-18">
              {SKILLS_18.map((skill) => {
                const statMeta = ABILITY_META[skill.stat];
                const bonus = computed.skillBonuses[skill.id];
                const isFree = freeSkillSet.has(skill.id);
                const isChosen = chosenSkills.includes(skill.id);
                const canToggle =
                  !isFree &&
                  (isChosen || validateSkillSelection(blueprint, [...chosenSkills, skill.id]).valid);

                return (
                  <button
                    key={skill.id}
                    type="button"
                    disabled={!canToggle && !isFree}
                    onClick={() => toggleSkill(skill.id)}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 8,
                      padding: '10px 12px',
                      minHeight: 48,
                      borderRadius: 11,
                      textAlign: 'left',
                      cursor: canToggle ? 'pointer' : 'default',
                      background: isChosen || isFree ? `${statMeta.color}1C` : 'rgba(12, 14, 22, 0.55)',
                      border: `1px solid ${isChosen || isFree ? statMeta.color : 'var(--border-subtle)'}`,
                      opacity: !canToggle && !isFree ? 0.4 : 1,
                      color: 'var(--text-main)',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                      <span
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: 6,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          background: isChosen || isFree ? statMeta.color : 'transparent',
                          border: `1.5px solid ${statMeta.color}`,
                          color: '#11131B',
                        }}
                      >
                        {(isChosen || isFree) && <Check size={13} strokeWidth={3} />}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                          {skill.name}{' '}
                          <span style={{ fontSize: '0.72rem', color: statMeta.color }}>({skill.stat})</span>
                          {isFree && (
                            <span
                              style={{
                                marginLeft: 5,
                                fontSize: '0.66rem',
                                padding: '1px 6px',
                                borderRadius: 999,
                                background: 'rgba(110, 231, 183, 0.2)',
                                color: '#6EE7B7',
                              }}
                            >
                              เผ่า
                            </span>
                          )}
                        </div>
                        <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>{skill.th}</div>
                      </div>
                    </div>

                    <span
                      className="font-display"
                      style={{
                        fontWeight: 700,
                        fontSize: '0.95rem',
                        flexShrink: 0,
                        color: bonus.proficient ? statMeta.color : 'var(--text-muted)',
                      }}
                    >
                      {formatMod(bonus.mod)}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* ส่วนที่ 3: ตั้งรหัส PIN 4 หลัก */}
          <section
            style={{
              padding: 14,
              borderRadius: 14,
              background: 'rgba(242, 198, 121, 0.06)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <h3 style={{ fontSize: '0.96rem', color: 'var(--gold)', marginBottom: 4, display: 'flex', gap: 6, alignItems: 'center' }}>
              <Lock size={16} /> 3. ตั้งรหัส PIN 4 หลักประจำตัวละคร
            </h3>
            <p style={{ fontSize: '0.77rem', color: 'var(--text-muted)', marginBottom: 12 }}>
              หลังยืนยันแล้วผู้อื่นจะไม่สามารถเข้าตัวละครนี้ได้หากไม่มีรหัส 4 หลักนี้
            </p>

            <div className="pin-grid">
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 5 }}>
                  รหัส PIN 4 หลัก
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  className="input-cozy font-display"
                  placeholder="เช่น 1234"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  style={{ letterSpacing: '0.35em', textAlign: 'center', fontSize: '1.1rem' }}
                  required
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 5 }}>
                  ยืนยันรหัส PIN อีกครั้ง
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  className="input-cozy font-display"
                  placeholder="กรอกซ้ำ 4 หลัก"
                  value={confirmPin}
                  onChange={(e) => setConfirmPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  style={{ letterSpacing: '0.35em', textAlign: 'center', fontSize: '1.1rem' }}
                  required
                />
              </div>
            </div>
          </section>

          {error && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 10,
                background: 'rgba(251, 113, 133, 0.14)',
                border: '1px solid rgba(251, 113, 133, 0.45)',
                color: '#FDA4AF',
                fontSize: '0.85rem',
              }}
            >
              {error}
            </div>
          )}

          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 10 }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              style={{ padding: '12px 18px', minHeight: 46 }}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="btn-gold"
              disabled={submitting}
              style={{
                flex: '1 1 220px',
                padding: '12px 20px',
                minHeight: 46,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              <Sparkles size={17} />
              {submitting ? 'กำลังบันทึก...' : 'ยืนยันปลุกตัวละคร & เข้ากระดาน'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}