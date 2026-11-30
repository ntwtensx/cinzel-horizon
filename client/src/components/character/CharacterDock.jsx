import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { BookOpen, UserPlus, X, Swords, Sparkles, Shield, Dices } from 'lucide-react';
import { ABILITY_META, SKILLS_18, STAT_KEYS } from '@shared/skillsAndStats.js';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import { formatMod } from '@shared/gameRules.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from './CharacterAvatar.jsx';

const CATEGORY_LABELS = {
  basic: { label: 'Basic', color: '#A5A8BC' },
  skill: { label: 'Skill', color: '#38BDF8' },
  reaction: { label: 'Reaction', color: '#FB923C' },
  burst: { label: 'Burst 100%', color: '#F2C679' },
};

export default function CharacterDock({ character }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [tab, setTab] = useState('skills');

  const room = useRoomStore((s) => s.room);
  const tokens = useMapStore((s) => s.tokens);

  if (!character) return null;

  // ผสานข้อมูลสดจาก shared/characters เพื่อให้สี 3 เฉดและรูปอัปเดตทันทีแม้เซสชันเดิมยังค้างอยู่
  const liveBlueprint = getCharacterBlueprint(character.blueprint?.id) || character.blueprint;
  const blueprint = { ...character.blueprint, ...liveBlueprint };
  const { state, computed } = character;

  const liveToken = tokens.find(
    (t) => t.characterId === blueprint.id || t.name === blueprint.nameTh
  );
  const alreadyOnBoard = Boolean(liveToken);

  const curHp = liveToken ? liveToken.hp : state.currentHp ?? computed.maxHp;
  const curEnergy = liveToken ? liveToken.energy : state.currentEnergy ?? computed.maxEnergy;
  const curBurst = liveToken ? liveToken.burstGauge ?? 0 : state.burstGauge ?? 0;

  const handleDeployToken = () => {
    if (!room?.code || alreadyOnBoard) return;

    const initialUses = {};
    for (const ab of blueprint.abilities) {
      if (ab.cost?.type === 'per_combat' || ab.cost?.type === 'short_rest') {
        initialUses[ab.id] = ab.cost.amount;
      }
    }

    socketActions.addToken({
      roomCode: room.code,
      token: {
        characterId: blueprint.id,
        name: blueprint.nameTh,
        role: 'hero',
        icon: blueprint.icon,
        color: blueprint.color,
        hp: state.currentHp ?? computed.maxHp,
        maxHp: computed.maxHp,
        ac: computed.ac,
        speedFt: computed.speedFt,
        dexMod: computed.modifiers.DEX,
        energy: state.currentEnergy ?? computed.maxEnergy,
        maxEnergy: computed.maxEnergy,
        burstGauge: state.burstGauge ?? 0,
        usesRemaining: initialUses,
        col: 4 + Math.floor(Math.random() * 4),
        row: 4 + Math.floor(Math.random() * 4),
      },
    });
  };

  const handleRollSkill = (skill, mod) => {
    if (!room?.code) return;
    const signStr = mod >= 0 ? `+${mod}` : `${mod}`;
    socketActions.rollDice({
      roomCode: room.code,
      formula: `1d20${signStr}`,
      label: `ทักษะ ${skill.name} (${skill.th})`,
      mode: 'normal',
      actorName: blueprint.nameTh,
      actorColor: blueprint.color,
      statModifiers: computed.modifiers,
    });
  };

  return (
    <>
      <div
        className="glass-panel hud-interactive dock-card"
        style={{
          borderColor: `${blueprint.color}77`,
          background: `linear-gradient(120deg, ${(blueprint.palette?.[0] || blueprint.color)}22 0%, rgba(24, 27, 40, 0.9) 65%)`,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
          <CharacterAvatar
            src={blueprint.avatar}
            icon={blueprint.icon}
            alt={blueprint.nameTh}
            palette={blueprint.palette}
            size={44}
            dead={curHp <= 0}
            glow={curHp > 0}
          />

          <div style={{ minWidth: 0 }}>
            <div
              style={{
                fontWeight: 700,
                fontSize: '0.88rem',
                color: blueprint.color,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {blueprint.nameTh}
            </div>
            <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
              HP {curHp}/{computed.maxHp} · พลัง {curEnergy}/{computed.maxEnergy} · Burst {curBurst}%
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
          {!alreadyOnBoard && (
            <button
              className="btn-gold hud-icon-btn"
              onClick={handleDeployToken}
              title="ส่งตัวละครลงกระดาน"
            >
              <UserPlus size={15} />
              <span>ลงแมพ</span>
            </button>
          )}

          <button
            className="btn-ghost hud-icon-btn"
            onClick={() => setSheetOpen(!sheetOpen)}
            title="เปิดชีตทักษะ 18 ข้อ และคลังท่า"
          >
            <BookOpen size={15} color="var(--gold)" />
            <span>ชีต</span>
          </button>
        </div>
      </div>

      <AnimatePresence>
        {sheetOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="sheet-backdrop"
              onClick={() => setSheetOpen(false)}
            />

            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              transition={{ duration: 0.22 }}
              className="glass-panel hud-interactive sheet-drawer"
              style={{ borderColor: `${blueprint.color}66` }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <CharacterAvatar
                    src={blueprint.avatar}
                    icon={blueprint.icon}
                    alt={blueprint.nameTh}
                    palette={blueprint.palette}
                    size={48}
                    dead={curHp <= 0}
                    glow
                  />
                  <div style={{ minWidth: 0 }}>
                    <div className="font-display" style={{ color: blueprint.color, fontWeight: 700, fontSize: '1rem' }}>
                      {blueprint.name}
                    </div>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                      {blueprint.className} · AC {computed.ac} · เดิน {computed.speedFt} ft · Burst {curBurst}%
                    </div>
                  </div>
                </div>
                <button className="btn-ghost" onClick={() => setSheetOpen(false)} style={{ padding: 7 }}>
                  <X size={17} />
                </button>
              </div>

              <div className="sheet-stats-mini">
                {STAT_KEYS.map((key) => {
                  const meta = ABILITY_META[key];
                  const isPrimary = blueprint.primaryStats.includes(key);
                  return (
                    <div
                      key={key}
                      style={{
                        padding: '7px 4px',
                        borderRadius: 10,
                        textAlign: 'center',
                        background: isPrimary ? `${meta.color}1C` : 'rgba(12,14,22,0.65)',
                        border: `1px solid ${isPrimary ? meta.color : `${meta.color}38`}`,
                      }}
                    >
                      <div className="font-display" style={{ fontSize: '0.68rem', color: meta.color }}>
                        {key}
                      </div>
                      <div className="font-display" style={{ fontSize: '0.96rem', fontWeight: 800, color: meta.color }}>
                        {formatMod(computed.modifiers[key])}
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        {computed.finalStats[key]}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
                <button
                  className={tab === 'skills' ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => setTab('skills')}
                  style={{ flex: 1, padding: '9px 10px', fontSize: '0.82rem', display: 'flex', justifyContent: 'center', gap: 5, alignItems: 'center' }}
                >
                  <Shield size={14} /> ทอย 18 ทักษะ & เผ่า
                </button>
                <button
                  className={tab === 'abilities' ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => setTab('abilities')}
                  style={{ flex: 1, padding: '9px 10px', fontSize: '0.82rem', display: 'flex', justifyContent: 'center', gap: 5, alignItems: 'center' }}
                >
                  <Swords size={14} /> คลังท่า ({blueprint.abilities.length})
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
                          padding: 11,
                          borderRadius: 11,
                          background: 'rgba(12, 14, 22, 0.72)',
                          borderLeft: `3px solid ${ab.vfxColor || cat.color}`,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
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
                        <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: 4, lineHeight: 1.48 }}>
                          {ab.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div style={{ fontSize: '0.74rem', color: 'var(--gold)', display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Dices size={13} /> แตะทักษะใดก็ได้เพื่อทอย Skill Check (1D20) โชว์ทั้งห้องทันที
                  </div>

                  <div className="sheet-skills-grid">
                    {SKILLS_18.map((skill) => {
                      const meta = ABILITY_META[skill.stat];
                      const bonus = computed.skillBonuses[skill.id];
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={() => handleRollSkill(skill, bonus.mod)}
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            padding: '8px 10px',
                            borderRadius: 9,
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontFamily: 'var(--font-body)',
                            color: 'var(--text-main)',
                            background: bonus.proficient ? `${meta.color}1E` : 'rgba(12,14,22,0.58)',
                            border: `1px solid ${bonus.proficient ? `${meta.color}66` : 'var(--border-subtle)'}`,
                            fontSize: '0.78rem',
                          }}
                        >
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            <span style={{ color: meta.color }}>●</span> {skill.name}{' '}
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>{skill.th}</span>
                          </span>
                          <strong className="font-display" style={{ color: bonus.proficient ? meta.color : 'var(--text-muted)', marginLeft: 6, flexShrink: 0 }}>
                            {formatMod(bonus.mod)}
                          </strong>
                        </button>
                      );
                    })}
                  </div>

                  <div style={{ display: 'grid', gap: 5 }}>
                    {blueprint.race.traits.map((t) => (
                      <div
                        key={t.id}
                        style={{
                          padding: '8px 10px',
                          borderRadius: 9,
                          background: 'rgba(242, 198, 121, 0.08)',
                          fontSize: '0.76rem',
                          lineHeight: 1.4,
                        }}
                      >
                        <Sparkles size={12} color="var(--gold)" style={{ marginRight: 5 }} />
                        <strong>{t.name}:</strong> <span style={{ color: 'var(--text-muted)' }}>{t.desc}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}