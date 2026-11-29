import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, UserPlus, X, Swords, Sparkles, Shield } from 'lucide-react';
import { ABILITY_META, SKILLS_18, STAT_KEYS } from '@shared/skillsAndStats.js';
import { formatMod } from '@shared/gameRules.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const CATEGORY_LABELS = {
  basic: { label: 'Basic', color: '#A5A8BC' },
  skill: { label: 'Skill', color: '#38BDF8' },
  reaction: { label: 'Reaction', color: '#FB923C' },
  burst: { label: 'Burst 100%', color: '#F2C679' },
};

export default function CharacterDock({ character }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState('abilities'); // abilities | skills

  const room = useRoomStore((s) => s.room);
  const tokens = useMapStore((s) => s.tokens);

  if (!character) return null;

  const { blueprint, state, computed } = character;
  const alreadyOnBoard = tokens.some(
    (t) => t.name === blueprint.nameTh || t.name === blueprint.name
  );

  const handleDeployToken = () => {
    if (!room?.code || alreadyOnBoard) return;
    socketActions.addToken({
      roomCode: room.code,
      token: {
        name: blueprint.nameTh,
        role: 'hero',
        icon: blueprint.icon,
        color: blueprint.color,
        hp: state.currentHp ?? computed.maxHp,
        maxHp: computed.maxHp,
        ac: computed.ac,
        speedFt: computed.speedFt,
        col: 4 + Math.floor(Math.random() * 4),
        row: 4 + Math.floor(Math.random() * 4),
      },
    });
  };

  return (
    <>
      {/* แถบการ์ดตัวละครมุมซ้ายล่าง */}
      <div
        className="glass-panel hud-interactive"
        style={{
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          borderColor: `${blueprint.color}66`,
        }}
      >
        <div
          style={{
            width: 42,
            height: 42,
            borderRadius: 12,
            display: 'grid',
            placeItems: 'center',
            fontSize: '1.45rem',
            border: `2px solid ${blueprint.color}`,
            background: `${blueprint.color}18`,
          }}
        >
          {blueprint.icon}
        </div>

        <div>
          <div style={{ fontWeight: 700, fontSize: '0.92rem', color: blueprint.color }}>
            {blueprint.nameTh}
          </div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
            HP {state.currentHp}/{computed.maxHp} · AC {computed.ac} · {blueprint.resource.nameTh}{' '}
            {state.currentEnergy}/{computed.maxEnergy} · Burst {state.burstGauge}%
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, marginLeft: 4 }}>
          <button
            className={alreadyOnBoard ? 'btn-ghost' : 'btn-gold'}
            disabled={alreadyOnBoard}
            onClick={handleDeployToken}
            style={{
              padding: '7px 11px',
              fontSize: '0.78rem',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
              opacity: alreadyOnBoard ? 0.65 : 1,
            }}
          >
            <UserPlus size={14} />
            {alreadyOnBoard ? 'อยู่บนแมพแล้ว' : 'ลงกระดาน'}
          </button>

          <button
            className="btn-ghost"
            onClick={() => setSheetOpen(!sheetOpen)}
            style={{
              padding: '7px 11px',
              fontSize: '0.78rem',
              display: 'flex',
              alignItems: 'center',
              gap: 5,
            }}
          >
            <BookOpen size={14} color="var(--gold)" />
            ชีต & คลังท่า
          </button>
        </div>
      </div>

      {/* ลิ้นชักชีตตัวละครและคลังท่า 4 หมวด */}
      <AnimatePresence>
        {sheetOpen && (
          <motion.div
            initial={{ opacity: 0, x: -24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            className="glass-panel hud-interactive"
            style={{
              position: 'fixed',
              left: 16,
              bottom: 86,
              width: 'min(440px, calc(100vw - 32px))',
              maxHeight: '72vh',
              overflowY: 'auto',
              padding: 18,
              zIndex: 35,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div>
                <div className="font-display" style={{ color: blueprint.color, fontWeight: 700 }}>
                  {blueprint.name}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  {blueprint.className} · เผ่า{blueprint.race.nameTh} · เดิน {computed.speedFt} ft
                </div>
              </div>
              <button className="btn-ghost" onClick={() => setSheetOpen(false)} style={{ padding: 6 }}>
                <X size={16} />
              </button>
            </div>

            {/* สเตตัส 6 สีขนาดกะทัดรัด */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6, marginBottom: 14 }}>
              {STAT_KEYS.map((key) => {
                const meta = ABILITY_META[key];
                const isPrimary = blueprint.primaryStats.includes(key);
                return (
                  <div
                    key={key}
                    style={{
                      padding: '6px 4px',
                      borderRadius: 10,
                      textAlign: 'center',
                      background: isPrimary ? `${meta.color}1C` : 'rgba(12,14,22,0.65)',
                      border: `1px solid ${isPrimary ? meta.color : `${meta.color}38`}`,
                    }}
                  >
                    <div className="font-display" style={{ fontSize: '0.68rem', color: meta.color }}>
                      {key}
                    </div>
                    <div className="font-display" style={{ fontSize: '0.95rem', fontWeight: 800, color: meta.color }}>
                      {formatMod(computed.modifiers[key])}
                    </div>
                    <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                      {computed.finalStats[key]}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* แท็บสลับ คลังท่า vs 18 ทักษะ & เผ่าพันธุ์ */}
            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <button
                className={tab === 'abilities' ? 'btn-gold' : 'btn-ghost'}
                onClick={() => setTab('abilities')}
                style={{ flex: 1, padding: '7px 10px', fontSize: '0.8rem', display: 'flex', justifyContent: 'center', gap: 5, alignItems: 'center' }}
              >
                <Swords size={14} /> คลังท่า ({blueprint.abilities.length})
              </button>
              <button
                className={tab === 'skills' ? 'btn-gold' : 'btn-ghost'}
                onClick={() => setTab('skills')}
                style={{ flex: 1, padding: '7px 10px', fontSize: '0.8rem', display: 'flex', justifyContent: 'center', gap: 5, alignItems: 'center' }}
              >
                <Shield size={14} /> 18 ทักษะ & เผ่า
              </button>
            </div>

            {tab === 'abilities' ? (
              <div style={{ display: 'grid', gap: 8 }}>
                {blueprint.abilities.map((ab) => {
                  const cat = CATEGORY_LABELS[ab.category] || CATEGORY_LABELS.skill;
                  return (
                    <div
                      key={ab.id}
                      style={{
                        padding: 10,
                        borderRadius: 11,
                        background: 'rgba(12, 14, 22, 0.72)',
                        borderLeft: `3px solid ${ab.vfxColor || cat.color}`,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: '0.86rem' }}>
                          [{ab.tier}] {ab.nameTh}{' '}
                          <span style={{ fontWeight: 400, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            ({ab.name})
                          </span>
                        </strong>
                        <span
                          className="badge-pill"
                          style={{ fontSize: '0.68rem', color: cat.color, borderColor: `${cat.color}55` }}
                        >
                          {cat.label}
                        </span>
                      </div>
                      <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.45 }}>
                        {ab.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 10 }}>
                <div style={{ display: 'grid', gap: 5 }}>
                  {blueprint.race.traits.map((t) => (
                    <div
                      key={t.id}
                      style={{
                        padding: '7px 10px',
                        borderRadius: 9,
                        background: 'rgba(242, 198, 121, 0.08)',
                        fontSize: '0.76rem',
                      }}
                    >
                      <Sparkles size={12} color="var(--gold)" style={{ marginRight: 5 }} />
                      <strong>{t.name}:</strong> <span style={{ color: 'var(--text-muted)' }}>{t.desc}</span>
                    </div>
                  ))}
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  {SKILLS_18.map((skill) => {
                    const meta = ABILITY_META[skill.stat];
                    const bonus = computed.skillBonuses[skill.id];
                    return (
                      <div
                        key={skill.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '5px 8px',
                          borderRadius: 8,
                          background: bonus.proficient ? `${meta.color}1A` : 'rgba(12,14,22,0.5)',
                          border: `1px solid ${bonus.proficient ? `${meta.color}66` : 'transparent'}`,
                          fontSize: '0.74rem',
                        }}
                      >
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          <span style={{ color: meta.color }}>●</span> {skill.name}
                        </span>
                        <strong className="font-display" style={{ color: bonus.proficient ? meta.color : 'var(--text-muted)' }}>
                          {formatMod(bonus.mod)}
                        </strong>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}