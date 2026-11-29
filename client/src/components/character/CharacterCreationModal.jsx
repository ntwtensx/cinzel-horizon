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
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 50,
        background: 'rgba(8, 10, 16, 0.84)',
        backdropFilter: 'blur(8px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        overflowY: 'auto',
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: 960,
          maxHeight: '92vh',
          overflowY: 'auto',
          padding: 24,
        }}
      >
        {/* ส่วนหัวข้อมูลตัวละคร & เผ่าพันธุ์ */}
        <div
          style={{
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'flex-start',
            gap: 12,
            borderBottom: '1px solid var(--border-subtle)',
            paddingBottom: 16,
            marginBottom: 18,
          }}
        >
          <div style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <div
              style={{
                width: 58,
                height: 58,
                borderRadius: 16,
                display: 'grid',
                placeItems: 'center',
                fontSize: '1.9rem',
                background: 'rgba(255,255,255,0.04)',
                border: `2px solid ${blueprint.color}`,
                boxShadow: `0 0 18px ${blueprint.color}44`,
              }}
            >
              {blueprint.icon}
            </div>
            <div>
              <h2 className="font-display" style={{ color: blueprint.color, fontSize: '1.35rem' }}>
                {blueprint.name}{' '}
                <span style={{ fontFamily: 'var(--font-body)', fontSize: '1rem', color: 'var(--text-main)' }}>
                  ({blueprint.nameTh})
                </span>
              </h2>
              <div style={{ fontSize: '0.86rem', color: 'var(--text-muted)', marginTop: 2 }}>
                เผ่าพันธุ์: <strong style={{ color: 'var(--text-main)' }}>{blueprint.race.nameTh}</strong> · อาชีพ:{' '}
                <strong style={{ color: 'var(--gold)' }}>{blueprint.className}</strong> ({blueprint.title})
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                {blueprint.race.traits.map((t) => (
                  <span
                    key={t.id}
                    className="badge-pill"
                    title={t.desc}
                    style={{ fontSize: '0.75rem', borderColor: `${blueprint.color}55` }}
                  >
                    ✦ {t.name}: <span style={{ color: 'var(--text-muted)' }}>{t.desc}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>

          <button className="btn-ghost" onClick={onClose} style={{ padding: 8 }} title="ยกเลิก">
            <X size={18} />
          </button>
        </div>

        {/* แถบสรุปค่าสถิติสุทธิแบบเรียลไทม์ */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
            gap: 10,
            marginBottom: 20,
          }}
        >
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '10px 12px' }}>
            <Heart size={15} color="#6EE7B7" /> HP สูงสุด: <strong>{computed.maxHp}</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '10px 12px' }}>
            <Shield size={15} color="#38BDF8" /> เกราะ AC: <strong>{computed.ac}</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '10px 12px' }}>
            <Zap size={15} color="#FACC15" /> Initiative: <strong>{formatMod(computed.initiative)}</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '10px 12px' }}>
            <Footprints size={15} color="#F2C679" /> ระยะเดิน: <strong>{computed.speedFt} ft</strong>
          </div>
          <div className="badge-pill" style={{ justifyContent: 'center', padding: '10px 12px' }}>
            <Sparkles size={15} color={blueprint.resource.color} /> {blueprint.resource.nameTh}:{' '}
            <strong>{computed.maxEnergy}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 22 }}>
          {/* ส่วนที่ 1: Status Ability Scores (6 สี + ช่องค่าหลักเรืองแสง) */}
          <section>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                marginBottom: 12,
              }}
            >
              <div>
                <h3 style={{ fontSize: '1rem', color: 'var(--gold)' }}>
                  1. จัดแต้ม Status Ability Scores (Point Buy 27 แต้ม)
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  ช่องที่เรืองแสงคือค่าพลังหลักของอาชีพนี้ · ค่า 8–13 ใช้ช่องละ 1 แต้ม, 14–15 ใช้ช่องละ 2 แต้ม
                </p>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span
                  className="badge-pill"
                  style={{
                    borderColor: remaining === 0 ? '#6EE7B7' : '#F2C679',
                    color: remaining === 0 ? '#6EE7B7' : '#F2C679',
                    fontWeight: 700,
                  }}
                >
                  แต้มคงเหลือ: {remaining} / {POINT_BUY_RULES.BUDGET}
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setBaseStats({ ...blueprint.quickPreset })}
                  style={{ padding: '6px 10px', fontSize: '0.78rem', display: 'flex', gap: 5, alignItems: 'center' }}
                >
                  <Wand2 size={14} color="var(--gold)" /> จัดแต้มแนะนำ
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setBaseStats(createDefaultBaseStats())}
                  style={{ padding: '6px 10px', fontSize: '0.78rem', display: 'flex', gap: 5, alignItems: 'center' }}
                >
                  <RotateCcw size={14} /> รีเซ็ต
                </button>
              </div>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(138px, 1fr))',
                gap: 12,
              }}
            >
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
                      padding: 12,
                      borderRadius: 14,
                      background: isPrimary ? `${meta.color}16` : 'rgba(12, 14, 22, 0.72)',
                      border: `1.5px solid ${isPrimary ? meta.color : `${meta.color}44`}`,
                      boxShadow: isPrimary ? `0 0 20px ${meta.glow}` : 'none',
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
                          fontSize: '0.68rem',
                          fontWeight: 800,
                          padding: '1px 8px',
                          borderRadius: 999,
                          whiteSpace: 'nowrap',
                        }}
                      >
                        ★ ค่าหลัก
                      </div>
                    )}

                    <div className="font-display" style={{ color: meta.color, fontWeight: 800, fontSize: '1rem' }}>
                      {meta.label}
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                      {meta.th}
                    </div>

                    {/* Modifier เด่นชัด */}
                    <div
                      className="font-display"
                      style={{
                        fontSize: '1.65rem',
                        fontWeight: 800,
                        color: meta.color,
                        lineHeight: 1.1,
                      }}
                    >
                      {formatMod(mod)}
                    </div>
                    <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                      รวมสุทธิ <strong style={{ color: 'var(--text-main)' }}>{total}</strong>
                      {racial > 0 && (
                        <span style={{ color: '#6EE7B7', marginLeft: 4 }}>(เผ่า +{racial})</span>
                      )}
                    </div>

                    {/* ปุ่มกด +/- แต้มพื้นฐาน */}
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={!canDec}
                        onClick={() => adjustStat(key, -1)}
                        style={{ width: 28, height: 28, display: 'grid', placeItems: 'center', opacity: canDec ? 1 : 0.35 }}
                      >
                        <Minus size={14} />
                      </button>
                      <span className="font-display" style={{ minWidth: 24, fontWeight: 700 }}>
                        {base}
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={!canInc}
                        onClick={() => adjustStat(key, 1)}
                        style={{ width: 28, height: 28, display: 'grid', placeItems: 'center', opacity: canInc ? 1 : 0.35 }}
                      >
                        <Plus size={14} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* ส่วนที่ 2: ทักษะพิเศษ 18 รายการตามกติกาคลาส */}
          <section>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <h3 style={{ fontSize: '1rem', color: 'var(--gold)' }}>
                  2. เลือกทักษะพิเศษ (18 รายการตามกติกา DnD 5e)
                </h3>
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  {blueprint.skillRules.note} (ชำนาญจะได้รับโบนัส +2)
                </p>
              </div>
              <span
                className="badge-pill"
                style={{
                  borderColor: skillCheck.complete ? '#6EE7B7' : '#F2C679',
                  color: skillCheck.complete ? '#6EE7B7' : '#F2C679',
                  fontWeight: 700,
                }}
              >
                เลือกแล้ว: {skillCheck.chosenCount} / {skillCheck.totalRequired} ทักษะ
              </span>
            </div>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))',
                gap: 8,
              }}
            >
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
                      padding: '9px 12px',
                      borderRadius: 11,
                      textAlign: 'left',
                      cursor: canToggle ? 'pointer' : 'default',
                      background:
                        isChosen || isFree
                          ? `${statMeta.color}1C`
                          : 'rgba(12, 14, 22, 0.55)',
                      border: `1px solid ${
                        isChosen || isFree ? statMeta.color : 'var(--border-subtle)'
                      }`,
                      opacity: !canToggle && !isFree ? 0.42 : 1,
                      color: 'var(--text-main)',
                      fontFamily: 'var(--font-body)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 5,
                          flexShrink: 0,
                          display: 'grid',
                          placeItems: 'center',
                          background: isChosen || isFree ? statMeta.color : 'transparent',
                          border: `1.5px solid ${statMeta.color}`,
                          color: '#11131B',
                        }}
                      >
                        {(isChosen || isFree) && <Check size={12} strokeWidth={3} />}
                      </span>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.84rem', fontWeight: 600 }}>
                          {skill.name}{' '}
                          <span style={{ fontSize: '0.72rem', color: statMeta.color }}>({skill.stat})</span>
                          {isFree && (
                            <span
                              style={{
                                marginLeft: 6,
                                fontSize: '0.68rem',
                                padding: '1px 6px',
                                borderRadius: 999,
                                background: 'rgba(110, 231, 183, 0.2)',
                                color: '#6EE7B7',
                              }}
                            >
                              เผ่าพันธุ์
                            </span>
                          )}
                        </div>
                        <div
                          style={{
                            fontSize: '0.73rem',
                            color: 'var(--text-muted)',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}
                        >
                          {skill.th}
                        </div>
                      </div>
                    </div>

                    <span
                      className="font-display"
                      style={{
                        fontWeight: 700,
                        fontSize: '0.95rem',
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

          {/* ส่วนที่ 3: ตั้งรหัส PIN 4 หลักล็อกตัวละคร */}
          <section
            style={{
              padding: 16,
              borderRadius: 14,
              background: 'rgba(242, 198, 121, 0.06)',
              border: '1px solid var(--border-warm)',
            }}
          >
            <h3 style={{ fontSize: '1rem', color: 'var(--gold)', marginBottom: 4, display: 'flex', gap: 7, alignItems: 'center' }}>
              <Lock size={16} /> 3. ตั้งรหัส PIN 4 หลักประจำตัวละคร
            </h3>
            <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 12 }}>
              หลังยืนยันแล้ว ตัวละครนี้จะถูกล็อกเป็นของคุณ ผู้อื่นจะไม่สามารถเข้าเล่นได้หากไม่มีรหัส 4 หลักนี้
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12 }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 5 }}>
                  รหัส PIN 4 หลัก (ตัวเลขเท่านั้น)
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
                fontSize: '0.86rem',
              }}
            >
              {error}
            </div>
          )}

          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: '11px 18px' }}>
              ยกเลิก
            </button>
            <button
              type="submit"
              className="btn-gold"
              disabled={submitting}
              style={{ padding: '11px 22px', display: 'flex', alignItems: 'center', gap: 8 }}
            >
              <Sparkles size={17} />
              {submitting ? 'กำลังบันทึกลงทะเบียน...' : 'ยืนยันปลุกตัวละคร & เข้าสู่กระดาน'}
            </button>
          </div>
        </form>
      </motion.div>
    </div>
  );
}