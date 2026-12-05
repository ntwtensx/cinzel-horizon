import { useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Backpack,
  BookOpen,
  Cloud,
  Dices,
  Eye,
  EyeOff,
  Flame,
  Footprints,
  Heart,
  HelpCircle,
  Lock,
  Shield,
  ShieldAlert,
  Sparkles,
  Star,
  Sun,
  Swords,
  UserPlus,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import { ABILITY_META, SKILLS_18, STAT_KEYS } from '@shared/skillsAndStats.js';
import { LIGHT_PRESETS } from '@shared/mapPresets.js';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import { formatMod } from '@shared/gameRules.js';
import { formatCincoin } from '@shared/inventory.js';
import {
  COMBAT_GLOSSARY,
  formatAbilityCost,
  formatAbilityRange,
  formatAbilityRoll,
  getAbilityActionType,
  getAbilityRoleMeta,
  getAbilitySpecialNotes,
} from '../../utils/abilityMeta.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore, applyVfxOverrides } from '../../store/useMapStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import CharacterAvatar from './CharacterAvatar.jsx';
import ThoughtBubblePopover from '../token/ThoughtBubblePopover.jsx';
import { CincoinBadge, CincoinIcon } from '../inventory/ItemCard.jsx';

const STAT_ROLE_DESC = {
  STR: 'เพิ่มพลังโจมตีกายภาพระยะประชิด และใช้ทอยสลัดสถานะตรึงขา',
  DEX: 'เพิ่มค่า AC ลำดับเทิร์น การลอบเร้น และความแม่นยำอาวุธคล่องแคล่ว',
  CON: 'เพิ่มพลังชีวิตสูงสุดและความอึดในการต้านทานเอฟเฟกต์กายภาพ',
  INT: 'เพิ่มความแม่นยำและดาเมจเวทสายปัญญา รวมถึงการสืบสวนและความรู้เวท',
  WIS: 'เพิ่มประสาทสัมผัส การหยั่งรู้ และต้านทานเวทสะกดจิต',
  CHA: 'เพิ่มพลังร่ายเวทและดาเมจสายเสน่ห์ ดนตรี พันธสัญญา รวมถึงการเจรจา',
};

function cleanLabelText(raw) {
  return String(raw || '')
    .replace(/[():;]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function stripParens(raw) {
  return String(raw || '')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/[:;]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

function SheetRoleIcon({ roleKey, size = 14, color }) {
  switch (roleKey) {
    case 'shield':
      return <Shield size={size} color={color} />;
    case 'heal':
      return <Heart size={size} color={color} />;
    case 'buff':
      return <Sparkles size={size} color={color} />;
    case 'control':
      return <Lock size={size} color={color} />;
    case 'mobility':
      return <Wind size={size} color={color} />;
    case 'burst':
      return <Flame size={size} color={color} />;
    case 'action':
      return <Zap size={size} color={color} />;
    case 'reaction':
      return <ShieldAlert size={size} color={color} />;
    case 'energy':
      return <Zap size={size} color={color} />;
    case 'attack':
    default:
      return <Swords size={size} color={color} />;
  }
}

function LightPresetIcon({ radiusFt, color }) {
  if (radiusFt <= 0) return <EyeOff size={12} color={color} />;
  if (radiusFt <= 3) return <Flame size={12} color={color} />;
  if (radiusFt <= 4) return <Sparkles size={12} color={color} />;
  return <Sun size={12} color={color} />;
}

function SegmentedEnergyBar({ current, max, color, compact = false }) {
  const safeMax = Math.max(1, Number(max || 1));
  const safeCur = Math.max(0, Math.min(safeMax, Number(current || 0)));

  return (
    <div style={{ display: 'inline-flex', alignItems: 'center', gap: compact ? 3 : 4 }}>
      {Array.from({ length: safeMax }).map((_, idx) => {
        const filled = idx < safeCur;
        return (
          <span
            key={idx}
            style={{
              width: compact ? (safeMax > 8 ? 6 : 9) : safeMax > 8 ? 10 : 14,
              height: compact ? 6 : 8,
              borderRadius: 3,
              background: filled ? color : 'rgba(255, 255, 255, 0.1)',
              border: filled ? `1px solid ${color}` : '1px solid rgba(255, 255, 255, 0.16)',
              boxShadow: filled ? `0 0 6px ${color}88` : 'none',
            }}
          />
        );
      })}
    </div>
  );
}

export default function CharacterDock({ character, isMobile = false, hideDockCard = false }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [thoughtOpen, setThoughtOpen] = useState(false);
  const [tab, setTab] = useState('skills');
  const [skillRollMode, setSkillRollMode] = useState('normal');

  const room = useRoomStore((s) => s.room);
  const rawTokens = useMapStore((s) => s.tokens);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);
  const openBag = useInventoryStore((s) => s.openBag);

  const tokens = useMemo(
    () => applyVfxOverrides(rawTokens, vfxOverrides),
    [rawTokens, vfxOverrides]
  );

  if (!character) return null;

  const liveBlueprint = getCharacterBlueprint(character.blueprint?.id) || character.blueprint;
  const blueprint = {
    ...character.blueprint,
    ...liveBlueprint,
    race: {
      ...(character.blueprint?.race || {}),
      ...(liveBlueprint?.race || {}),
    },
    resource: {
      ...(character.blueprint?.resource || {}),
      ...(liveBlueprint?.resource || {}),
    },
  };
  const { state, computed } = character;

  const primaryColor = blueprint.color || '#F2C679';
  const [p1, p2, p3] =
    Array.isArray(blueprint.palette) && blueprint.palette.length >= 3
      ? blueprint.palette
      : [primaryColor, primaryColor, '#1D2A43'];
  const themeSurfaceBg = `linear-gradient(125deg, ${p1}24 0%, ${p2}1C 52%, ${p3}2C 100%), rgba(18, 22, 34, 0.92)`;
  const cardSurfaceBg = `linear-gradient(135deg, ${p1}18 0%, ${p2}12 52%, ${p3}22 100%), rgba(12, 14, 24, 0.86)`;

  const displayTitle = stripParens(blueprint.title);
  const displayArchetype = stripParens(blueprint.classArchetype || blueprint.className);
  const displayRace = stripParens(blueprint.race?.nameTh || blueprint.race?.name);
  const archetypeRaceLine = [displayArchetype, displayRace].filter(Boolean).join(' · ');

  const liveToken = tokens.find(
    (t) => t.characterId === blueprint.id || t.name === blueprint.nameTh
  );
  const alreadyOnBoard = Boolean(liveToken);

  const maxHp = Math.max(1, Number(liveToken?.maxHp ?? computed.maxHp ?? 1));
  const curHp = liveToken ? liveToken.hp : state.currentHp ?? maxHp;
  const hpPct = Math.max(0, Math.min(100, Math.round((curHp / maxHp) * 100)));
  const hpColor = hpPct > 50 ? '#6EE7B7' : hpPct > 25 ? '#F2C679' : '#FB7185';
  const liveAc = Number(liveToken?.ac ?? computed.ac ?? 12);
  const liveSpeedFt = Number(liveToken?.speedFt ?? computed.speedFt ?? 6);
  const shieldVal = Number(liveToken?.shield || 0);
  const isSingleHitShield = Boolean(
    liveToken?.shieldBreakOnHit || liveToken?.shieldCharges === 1
  );

  const maxEnergy = Math.max(
    1,
    Number(liveToken?.maxEnergy ?? computed.maxEnergy ?? blueprint.resource?.max ?? 6)
  );
  const curEnergy = Math.max(
    0,
    Math.min(maxEnergy, Number(liveToken ? liveToken.energy : state.currentEnergy ?? maxEnergy))
  );
  const energyColor = primaryColor;
  const curBurst = Math.max(
    0,
    Math.min(100, Number(liveToken ? liveToken.burstGauge ?? 0 : state.burstGauge ?? 0))
  );

  const liveGold = Number(liveToken?.gold ?? 0);
  const liveItemCount = Array.isArray(liveToken?.inventory) ? liveToken.inventory.length : 0;

  const curLightRadius = Number(liveToken?.lightRadiusFt || 0);
  const curLightColor = liveToken?.lightColor || '#FB923C';
  const curDarkvision = Number(liveToken?.darkvisionFt ?? blueprint.race?.darkvisionFt ?? 0);
  const isLightOn = curLightRadius > 0;

  const curThought = String(liveToken?.thoughtText || '').trim();
  const isThoughtAction = liveToken?.thoughtType === 'action';
  const thoughtAccent = isThoughtAction ? '#F2C679' : '#C084FC';

  const raceStatBonuses = Object.entries(blueprint.race?.statBonuses || {}).filter(
    ([, val]) => Number(val) !== 0
  );
  const freeSkillNames = (blueprint.skillRules?.freeSkills || []).map((id) => {
    const sk = SKILLS_18.find((s) => s.id === id);
    return sk ? `${sk.name} ${sk.th}` : id;
  });
  const initBonus = Number(blueprint.combatBase?.initiativeBonus || 0);
  const totalInitMod = Number(computed.modifiers?.DEX || 0) + initBonus;
  const activeStatuses = liveToken?.statuses || [];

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
        title: displayTitle,
        role: 'hero',
        icon: blueprint.icon,
        color: primaryColor,
        hp: state.currentHp ?? computed.maxHp,
        maxHp: computed.maxHp,
        ac: computed.ac,
        speedFt: computed.speedFt,
        dexMod: computed.modifiers?.DEX ?? 0,
        energy: state.currentEnergy ?? computed.maxEnergy,
        maxEnergy: computed.maxEnergy,
        burstGauge: state.burstGauge ?? 0,
        darkvisionFt: Number(blueprint.race?.darkvisionFt || 0),
        usesRemaining: initialUses,
        col: 4 + Math.floor(Math.random() * 4),
        row: 4 + Math.floor(Math.random() * 4),
      },
    });
  };

  const handleQuickTorchToggle = () => {
    if (!room?.code || !liveToken || curHp <= 0) return;
    socketActions.toggleTokenLight({
      roomCode: room.code,
      tokenId: liveToken.id,
      lightRadiusFt: isLightOn ? 0 : 3,
      lightColor: '#FB923C',
    });
  };

  const handleSelectLightPreset = (preset) => {
    if (!room?.code || !liveToken || curHp <= 0) return;
    socketActions.toggleTokenLight({
      roomCode: room.code,
      tokenId: liveToken.id,
      lightRadiusFt: preset.radiusFt,
      lightColor: preset.color,
    });
  };

  const handleRollSkill = (skill, mod) => {
    if (!room?.code) return;
    const signStr = mod >= 0 ? `+${mod}` : `${mod}`;
    socketActions.rollDice({
      roomCode: room.code,
      formula: `1d20${signStr}`,
      label: `${skill.name} ${skill.th}`,
      mode: skillRollMode,
      actorName: blueprint.nameTh,
      actorColor: primaryColor,
      statModifiers: computed.modifiers,
      statKey: skill.stat,
      skillId: skill.id,
    });
  };

  const handleCycleSkillRollMode = () => {
    setSkillRollMode((prev) =>
      prev === 'normal' ? 'avs' : prev === 'avs' ? 'dis' : 'normal'
    );
  };

  return (
    <>
      {!hideDockCard && (
        <div
          className="glass-panel hud-interactive dock-card"
          style={{ background: themeSurfaceBg }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: isMobile ? 8 : 10, minWidth: 0, flex: 1 }}>
            <CharacterAvatar
              src={blueprint.avatar}
              icon={blueprint.icon}
              alt={blueprint.nameTh}
              palette={blueprint.palette}
              size={isMobile ? 36 : 44}
              dead={curHp <= 0}
              glow={curHp > 0}
            />

            <div style={{ minWidth: 0, flex: 1, display: 'grid', gap: 2 }}>
              {/* บรรทัดหลัก: ชื่อเต็ม - ฉายาอาชีพ */}
              <div
                style={{
                  fontWeight: 700,
                  fontSize: isMobile ? '0.78rem' : '0.88rem',
                  color: primaryColor,
                  lineHeight: 1.24,
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                }}
              >
                <span>{blueprint.nameTh}</span>
                {displayTitle && (
                  <span style={{ fontWeight: 600, color: '#F3ECE0', opacity: 0.9 }}>
                    {' - '}
                    {displayTitle}
                  </span>
                )}
              </div>

              {/* บรรทัดรอง: อาชีพ - เผ่าพันธุ์ */}
              {archetypeRaceLine && (
                <div
                  style={{
                    fontSize: isMobile ? '0.67rem' : '0.7rem',
                    color: 'var(--text-muted)',
                    lineHeight: 1.22,
                    whiteSpace: 'normal',
                    wordBreak: 'break-word',
                  }}
                >
                  {String(archetypeRaceLine).replace(/\s*[·•]\s*/g, ' - ')}
                </div>
              )}

              {/* แถบค่าพลัง HP / EP (แสดงเงินเฉพาะในกระเป๋า) */}
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: isMobile ? 7 : 9,
                  flexWrap: 'wrap',
                  fontSize: isMobile ? '0.69rem' : '0.72rem',
                  marginTop: 1,
                }}
              >
                <span
                  style={{
                    color: hpColor,
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <span>HP {curHp}/{maxHp}</span>
                  {shieldVal > 0 && (
                    <span
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 2,
                        color: '#6EE7B7',
                      }}
                    >
                      <Shield size={11} />
                      <span>
                        {shieldVal}
                        {isSingleHitShield ? '×1' : ''}
                      </span>
                    </span>
                  )}
                </span>

                <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: energyColor }}>
                  <Zap size={11} />
                  <SegmentedEnergyBar current={curEnergy} max={maxEnergy} color={energyColor} compact />
                  <span className="font-display" style={{ fontWeight: 700, color: '#FFFBEB' }}>
                    {curEnergy}/{maxEnergy}
                  </span>
                </span>
              </div>
            </div>
          </div>

          {/* กลุ่มปุ่มขวา: รวบเป็นตาราง 2×2 ชิดขอบขวา แสดงเฉพาะไอคอน */}
          {!alreadyOnBoard ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
              <button
                type="button"
                className="btn-gold dock-grid-btn"
                onClick={handleDeployToken}
                title="ส่งตัวละครลงกระดาน"
                aria-label="ส่งตัวละครลงกระดาน"
              >
                <UserPlus size={15} />
              </button>
              <button
                type="button"
                className="btn-ghost dock-grid-btn"
                onClick={() => setSheetOpen(!sheetOpen)}
                title="เปิดชีตตัวละคร"
                aria-label="เปิดชีตตัวละคร"
              >
                <BookOpen size={15} color={primaryColor} />
              </button>
            </div>
          ) : (
            <div className="dock-action-grid">
              <button
                type="button"
                className="btn-ghost dock-grid-btn"
                onClick={() => openBag(liveToken.id)}
                title={`เปิดกระเป๋า (${liveItemCount} รายการ)`}
                aria-label="เปิดกระเป๋า"
                style={{
                  borderColor: 'rgba(196, 146, 98, 0.55)',
                  background: 'rgba(110, 68, 38, 0.44)',
                  color: '#FEF3C7',
                }}
              >
                <Backpack size={14} color="#F5D08A" />
              </button>

              <button
                type="button"
                className="btn-ghost dock-grid-btn"
                onClick={() => setSheetOpen(!sheetOpen)}
                title="เปิดชีตตัวละคร"
                aria-label="เปิดชีตตัวละคร"
              >
                <BookOpen size={14} color={primaryColor} />
              </button>

              <button
                type="button"
                className="btn-ghost dock-grid-btn"
                disabled={curHp <= 0}
                onClick={handleQuickTorchToggle}
                title={isLightOn ? `ส่องสว่าง ${curLightRadius} ft แตะเพื่อดับไฟ` : 'จุดคบเพลิง 3 ft'}
                aria-label="จุดไฟหรือดับไฟ"
                style={{
                  borderColor: isLightOn ? curLightColor : undefined,
                  background: isLightOn ? `${curLightColor}26` : undefined,
                  color: isLightOn ? '#FDE68A' : 'var(--text-muted)',
                  boxShadow: isLightOn ? `0 0 10px ${curLightColor}55` : 'none',
                }}
              >
                <Flame size={14} color={isLightOn ? curLightColor : 'var(--text-muted)'} />
              </button>

              <button
                type="button"
                className="btn-ghost dock-grid-btn"
                disabled={curHp <= 0 && !curThought}
                onClick={() => setThoughtOpen(true)}
                title={curThought ? 'แก้ไขหรือซ่อนข้อความบนหัว' : 'ใส่ข้อความความคิดบนหัวตัวละคร'}
                aria-label="กล่องความคิด"
                style={{
                  borderColor: curThought ? thoughtAccent : undefined,
                  background: curThought ? `${thoughtAccent}24` : undefined,
                  color: curThought ? '#FFFBEB' : 'var(--text-muted)',
                  boxShadow: curThought ? `0 0 10px ${thoughtAccent}44` : 'none',
                }}
              >
                <Cloud size={14} color={curThought ? thoughtAccent : 'var(--text-muted)'} />
              </button>
            </div>
          )}
        </div>
      )}

      <ThoughtBubblePopover
        isOpen={thoughtOpen}
        onClose={() => setThoughtOpen(false)}
        roomCode={room?.code}
        token={liveToken}
      />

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
              transition={{ duration: 0.2 }}
              className="glass-panel hud-interactive sheet-drawer"
            >
              {/* หัวชีตตัวละคร ป้ายชื่อ 3 บรรทัด + พื้นหลังไล่เฉด 3 สี */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'flex-start',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: themeSurfaceBg,
                  border: `1px solid ${primaryColor}44`,
                  marginBottom: 12,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                  <CharacterAvatar
                    src={blueprint.avatar}
                    icon={blueprint.icon}
                    alt={blueprint.nameTh}
                    palette={blueprint.palette}
                    size={52}
                    dead={curHp <= 0}
                    glow
                  />
                  <div style={{ minWidth: 0, display: 'grid', gap: 2 }}>
                    <div
                      style={{
                        color: primaryColor,
                        fontWeight: 700,
                        fontSize: '0.94rem',
                        lineHeight: 1.25,
                      }}
                    >
                      <span>{blueprint.nameTh}</span>
                      {displayTitle && (
                        <span style={{ fontWeight: 600, color: '#F5EFE6', opacity: 0.92 }}>
                          {' - '}
                          {displayTitle}
                        </span>
                      )}
                    </div>
                    {archetypeRaceLine && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                        {String(archetypeRaceLine).replace(/\s*[·•]\s*/g, ' - ')}
                      </div>
                    )}
                    <div style={{ fontSize: '0.71rem', color: 'var(--gold)', marginTop: 2 }}>
                      AC {liveAc} · เดิน {liveSpeedFt} ft · Init {formatMod(totalInitMod)}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost hud-icon-btn"
                  onClick={() => setSheetOpen(false)}
                  aria-label="ปิดหน้าต่าง"
                >
                  <X size={16} />
                </button>
              </div>

              <div
                style={{
                  display: 'grid',
                  gap: 9,
                  padding: '10px 12px',
                  borderRadius: 12,
                  background: 'rgba(10, 12, 20, 0.72)',
                  border: '1px solid var(--border-subtle)',
                  marginBottom: 12,
                }}
              >
                <div style={{ display: 'grid', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.74rem' }}>
                    <span style={{ color: hpColor, fontWeight: 700 }}>พลังชีวิต</span>
                    <span
                      className="font-display"
                      style={{
                        fontWeight: 700,
                        color: '#FFFBEB',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <span>{curHp}/{maxHp}</span>
                      {shieldVal > 0 && (
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 2,
                            color: '#6EE7B7',
                          }}
                        >
                          <Shield size={11} />
                          <span>
                            {shieldVal}
                            {isSingleHitShield ? '×1' : ''}
                          </span>
                        </span>
                      )}
                    </span>
                  </div>
                  <div
                    style={{
                      width: '100%',
                      height: 6,
                      borderRadius: 999,
                      background: 'rgba(255,255,255,0.1)',
                      overflow: 'hidden',
                    }}
                  >
                    <div
                      style={{
                        width: `${hpPct}%`,
                        height: '100%',
                        borderRadius: 999,
                        background: hpColor,
                        transition: 'width 0.25s ease',
                      }}
                    />
                  </div>
                </div>

                <div
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <span
                    style={{
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      color: energyColor,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <Zap size={12} /> {blueprint.resource?.nameTh || 'พลังงาน'}
                  </span>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                    <SegmentedEnergyBar current={curEnergy} max={maxEnergy} color={energyColor} />
                    <span className="font-display" style={{ fontSize: '0.76rem', fontWeight: 700, color: '#FFFBEB' }}>
                      {curEnergy}/{maxEnergy}
                    </span>
                  </div>
                </div>

                {alreadyOnBoard && (
                  <div
                    style={{
                      borderTop: '1px solid rgba(255,255,255,0.08)',
                      paddingTop: 8,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
<button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        setSheetOpen(false);
                        openBag(liveToken.id);
                      }}
                      style={{
                        minHeight: 34,
                        padding: '5px 12px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        borderColor: 'rgba(196, 146, 98, 0.58)',
                        background: 'rgba(110, 68, 38, 0.48)',
                        color: '#FEF3C7',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6,
                      }}
                    >
                      <Backpack size={14} color="#F5D08A" />
                      <span>เปิดกระเป๋า {liveItemCount} รายการ</span>
                    </button>
                  </div>
                )}

                {alreadyOnBoard && (
                  <div
                    style={{
                      borderTop: '1px solid rgba(255,255,255,0.08)',
                      paddingTop: 8,
                      display: 'grid',
                      gap: 7,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 6,
                        flexWrap: 'wrap',
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: '#FDBA74',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Flame size={12} color="#FB923C" /> แหล่งแสงสว่าง
                      </span>
                      {curDarkvision > 0 && (
                        <span
                          className="badge-pill"
                          style={{
                            padding: '2px 8px',
                            fontSize: '0.67rem',
                            fontWeight: 700,
                            color: '#C084FC',
                            borderColor: 'rgba(192, 132, 252, 0.5)',
                            background: 'rgba(192, 132, 252, 0.16)',
                          }}
                        >
                          <Eye size={11} /> Darkvision {curDarkvision} ft
                        </span>
                      )}
                    </div>

                    <div className="sheet-light-grid">
                      {LIGHT_PRESETS.map((preset) => {
                        const chosen = curLightRadius === preset.radiusFt;
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            disabled={curHp <= 0}
                            onClick={() => handleSelectLightPreset(preset)}
                            className="btn-ghost"
                            style={{
                              minHeight: 34,
                              padding: '5px 6px',
                              fontSize: '0.7rem',
                              fontWeight: 700,
                              color: chosen ? '#FFFBEB' : 'var(--text-muted)',
                              borderColor: chosen ? preset.color : 'rgba(255,255,255,0.1)',
                              background: chosen ? `${preset.color}28` : 'rgba(255,255,255,0.03)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                              lineHeight: 1.25,
                            }}
                          >
                            <LightPresetIcon
                              radiusFt={preset.radiusFt}
                              color={chosen ? preset.color : 'var(--text-muted)'}
                            />
                            <span>{cleanLabelText(preset.label)}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                        paddingTop: 2,
                      }}
                    >
                      <span
                        style={{
                          fontSize: '0.72rem',
                          color: curThought ? thoughtAccent : 'var(--text-muted)',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          flex: 1,
                        }}
                      >
                        {isThoughtAction ? <Sparkles size={12} /> : <Cloud size={12} />}
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {curThought || 'ยังไม่ได้ใส่ข้อความบนหัว'}
                        </span>
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={curHp <= 0 && !curThought}
                        onClick={() => {
                          setSheetOpen(false);
                          setThoughtOpen(true);
                        }}
                        style={{
                          minHeight: 32,
                          padding: '4px 10px',
                          fontSize: '0.71rem',
                          fontWeight: 700,
                          color: thoughtAccent,
                          borderColor: `${thoughtAccent}55`,
                          background: `${thoughtAccent}18`,
                          flexShrink: 0,
                        }}
                      >
                        {curThought ? 'แก้ไข' : 'ใส่ข้อความ'}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              <div className="sheet-stats-mini">
                {STAT_KEYS.map((key) => {
                  const meta = ABILITY_META[key];
                  const isPrimary = blueprint.primaryStats.includes(key);
                  const raceBonus = Number(blueprint.race?.statBonuses?.[key] || 0);
                  return (
                    <div
                      key={key}
                      title={STAT_ROLE_DESC[key]}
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
                      {raceBonus !== 0 && (
                        <div style={{ fontSize: '0.6rem', color: '#6EE7B7', fontWeight: 700, marginTop: 1 }}>
                          +{raceBonus} เผ่า
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              <div className="sheet-tabs-grid" style={{ marginBottom: 12 }}>
                <button
                  type="button"
                  className={tab === 'skills' ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => setTab('skills')}
                  style={{
                    minHeight: 36,
                    padding: '7px 6px',
                    fontSize: '0.74rem',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 4,
                    alignItems: 'center',
                  }}
                >
                  <Dices size={13} /> ทักษะ
                </button>
                <button
                  type="button"
                  className={tab === 'passives' ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => setTab('passives')}
                  style={{
                    minHeight: 36,
                    padding: '7px 6px',
                    fontSize: '0.74rem',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 4,
                    alignItems: 'center',
                  }}
                >
                  <Sparkles size={13} /> บัฟเผ่า
                </button>
                <button
                  type="button"
                  className={tab === 'abilities' ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => setTab('abilities')}
                  style={{
                    minHeight: 36,
                    padding: '7px 6px',
                    fontSize: '0.74rem',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 4,
                    alignItems: 'center',
                  }}
                >
                  <Swords size={13} /> ท่า {blueprint.abilities.length}
                </button>
                <button
                  type="button"
                  className={tab === 'guide' ? 'btn-gold' : 'btn-ghost'}
                  onClick={() => setTab('guide')}
                  style={{
                    minHeight: 36,
                    padding: '7px 6px',
                    fontSize: '0.74rem',
                    display: 'flex',
                    justifyContent: 'center',
                    gap: 4,
                    alignItems: 'center',
                  }}
                >
                  <HelpCircle size={13} /> กติกา
                </button>
              </div>

              {tab === 'skills' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div
                      style={{
                        fontSize: '0.74rem',
                        color: primaryColor,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Dices size={13} /> แตะทักษะเพื่อทอยลูกเต๋า
                    </div>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={handleCycleSkillRollMode}
                      style={{
                        minHeight: 30,
                        padding: '3px 9px',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        color:
                          skillRollMode === 'avs'
                            ? '#6EE7B7'
                            : skillRollMode === 'dis'
                              ? '#FB7185'
                              : 'var(--text-muted)',
                        borderColor:
                          skillRollMode === 'avs'
                            ? '#6EE7B7'
                            : skillRollMode === 'dis'
                              ? '#FB7185'
                              : 'var(--border-subtle)',
                      }}
                      title="สลับโหมดทอยลูกเต๋า"
                    >
                      ทอย {skillRollMode === 'normal' ? 'ปกติ' : skillRollMode.toUpperCase()}
                    </button>
                  </div>

                  <div className="sheet-skills-grid">
                    {SKILLS_18.map((skill) => {
                      const meta = ABILITY_META[skill.stat];
                      const bonus = computed.skillBonuses[skill.id];
                      const isFree = (blueprint.skillRules?.freeSkills || []).includes(skill.id);
                      return (
                        <button
                          key={skill.id}
                          type="button"
                          onClick={() => handleRollSkill(skill, bonus.mod)}
                          style={{
                            minHeight: 38,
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
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              minWidth: 0,
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                borderRadius: '50%',
                                background: meta.color,
                                flexShrink: 0,
                              }}
                            />
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {skill.name}{' '}
                              <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                                {skill.th}
                              </span>
                            </span>
                            {isFree && <Star size={11} color="var(--gold)" fill="var(--gold)" style={{ flexShrink: 0 }} />}
                          </span>
                          <strong
                            className="font-display"
                            style={{
                              color: bonus.proficient ? meta.color : 'var(--text-muted)',
                              marginLeft: 6,
                              flexShrink: 0,
                            }}
                          >
                            {formatMod(bonus.mod)}
                          </strong>
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {tab === 'passives' && (
                <div style={{ display: 'grid', gap: 10 }}>
                  {activeStatuses.length > 0 && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 11,
                        background: 'rgba(167, 139, 250, 0.12)',
                        border: '1px solid rgba(167, 139, 250, 0.45)',
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ fontSize: '0.76rem', fontWeight: 700, color: '#C084FC' }}>
                        สถานะที่ส่งผลอยู่ {activeStatuses.length}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {activeStatuses.map((st) => (
                          <span
                            key={st.id}
                            className="badge-pill"
                            style={{ fontSize: '0.72rem', color: st.color, borderColor: `${st.color}66` }}
                          >
                            {st.label}
                            {!st.untilCasterNextTurn && st.remainingTurns > 0 && ` ${st.remainingTurns} เทิร์น`}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  <div
                    style={{
                      padding: '10px 12px',
                      borderRadius: 11,
                      background: 'rgba(10, 12, 20, 0.74)',
                      border: `1px solid ${primaryColor}44`,
                      display: 'grid',
                      gap: 7,
                    }}
                  >
                    <div style={{ fontSize: '0.78rem', fontWeight: 700, color: primaryColor }}>
                      โบนัสเผ่า {displayRace}
                    </div>
                    {raceStatBonuses.map(([statKey, val]) => {
                      const meta = ABILITY_META[statKey];
                      return (
                        <div
                          key={statKey}
                          style={{
                            padding: '7px 9px',
                            borderRadius: 8,
                            background: `${meta.color}14`,
                            border: `1px solid ${meta.color}44`,
                            fontSize: '0.75rem',
                            lineHeight: 1.45,
                          }}
                        >
                          <strong className="font-display" style={{ color: meta.color }}>
                            {statKey} +{val}
                          </strong>{' '}
                          <span style={{ color: '#FFFBEB', fontWeight: 600 }}>{meta.th}</span>
                          <div style={{ color: 'var(--text-muted)', fontSize: '0.72rem', marginTop: 2 }}>
                            {STAT_ROLE_DESC[statKey]}
                          </div>
                        </div>
                      );
                    })}

                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                        gap: 6,
                        marginTop: 2,
                      }}
                    >
                      <div style={{ padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.04)', fontSize: '0.73rem' }}>
                        <div style={{ color: '#6EE7B7', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Footprints size={12} /> ระยะเดิน {liveSpeedFt} ft
                        </div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: 2 }}>
                          เดินได้สูงสุด {liveSpeedFt} ช่องต่อเทิร์น
                        </div>
                      </div>
                      <div style={{ padding: '7px 9px', borderRadius: 8, background: 'rgba(255,255,255,0.04)', fontSize: '0.73rem' }}>
                        <div style={{ color: '#FACC15', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                          <Zap size={12} /> Init {formatMod(totalInitMod)}
                        </div>
                        <div style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: 2 }}>
                          DEX {formatMod(computed.modifiers.DEX)}
                          {initBonus > 0 ? ` และโบนัสเผ่า +${initBonus}` : ' ลำดับเปิดเทิร์น'}
                        </div>
                      </div>
                    </div>

                    {freeSkillNames.length > 0 && (
                      <div style={{ fontSize: '0.73rem', color: 'var(--text-muted)', paddingTop: 2 }}>
                        <strong style={{ color: primaryColor }}>ทักษะชำนาญติดตัว</strong>{' '}
                        {freeSkillNames.join(' · ')}
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'grid', gap: 6 }}>
                    <div
                      style={{
                        fontSize: '0.78rem',
                        fontWeight: 700,
                        color: primaryColor,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 5,
                      }}
                    >
                      <Sparkles size={13} /> พลังติดตัวประจำเผ่า
                    </div>
                    {(blueprint.race?.traits || []).map((t) => (
                      <div
                        key={t.id}
                        style={{
                          padding: '9px 11px',
                          borderRadius: 10,
                          background: `${primaryColor}12`,
                          border: `1px solid ${primaryColor}33`,
                          fontSize: '0.77rem',
                          lineHeight: 1.48,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            color: '#FFFBEB',
                            marginBottom: 2,
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Sparkles size={12} color={primaryColor} />
                          <span>{t.name}</span>
                        </div>
                        <div style={{ color: 'var(--text-muted)' }}>{cleanLabelText(t.desc)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {tab === 'abilities' && (
                <div style={{ display: 'grid', gap: 9 }}>
                  {blueprint.abilities.map((ab) => {
                    const roleMeta = getAbilityRoleMeta(ab);
                    const actionMeta = getAbilityActionType(ab);
                    const costMeta = formatAbilityCost(ab, liveToken);
                    const notes = getAbilitySpecialNotes(ab);
                    const accent = primaryColor;
                    const isBurst = costMeta.type === 'burst';

                    return (
                      <div
                        key={ab.id}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 11,
                          background: cardSurfaceBg,
                          border: `1px solid ${accent}52`,
                          borderLeft: `3.5px solid ${accent}`,
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                            <span
                              style={{
                                width: 28,
                                height: 28,
                                borderRadius: 8,
                                flexShrink: 0,
                                display: 'grid',
                                placeItems: 'center',
                                background: `${accent}24`,
                                border: `1px solid ${accent}66`,
                              }}
                            >
                              <SheetRoleIcon roleKey={roleMeta.key} size={14} color={accent} />
                            </span>
                            <div style={{ minWidth: 0 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span
                                  className="font-display"
                                  style={{
                                    fontSize: '0.64rem',
                                    fontWeight: 800,
                                    padding: '1px 6px',
                                    borderRadius: 6,
                                    background: `${accent}24`,
                                    color: accent,
                                  }}
                                >
                                  {ab.tier}
                                </span>
                                <strong style={{ fontSize: '0.85rem', color: '#FFFBEB' }}>
                                  {ab.nameTh}
                                </strong>
                              </div>
                              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                {ab.name} · {roleMeta.label}
                              </div>
                            </div>
                          </div>

                          <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 4, flexShrink: 0 }}>
                            <span
                              className="badge-pill"
                              style={{
                                padding: '2px 7px',
                                fontSize: '0.65rem',
                                fontWeight: 700,
                                color: actionMeta.color,
                                background: actionMeta.bg,
                                borderColor: actionMeta.border,
                              }}
                            >
                              {actionMeta.slot}
                            </span>
                            <span
                              className="badge-pill font-display"
                              style={{ padding: '2px 7px', fontSize: '0.66rem', color: accent }}
                            >
                              {isBurst ? `${curBurst}%` : costMeta.shortText}
                            </span>
                          </div>
                        </div>

                        {isBurst && (
                          <div style={{ display: 'grid', gap: 3 }}>
                            <div
                              style={{
                                width: '100%',
                                height: 6,
                                borderRadius: 999,
                                background: 'rgba(255,255,255,0.12)',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${curBurst}%`,
                                  height: '100%',
                                  borderRadius: 999,
                                  background:
                                    curBurst >= 100
                                      ? 'linear-gradient(90deg, #FACC15, #FFFBEB)'
                                      : `linear-gradient(90deg, ${accent}, #FACC15)`,
                                }}
                              />
                            </div>
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                fontSize: '0.68rem',
                                color: curBurst >= 100 ? '#FACC15' : 'var(--text-muted)',
                              }}
                            >
                              <span>เกจ Burst</span>
                              <strong className="font-display">{curBurst}/100%</strong>
                            </div>
                          </div>
                        )}

                        <div style={{ fontSize: '0.73rem', color: '#E2E8F0', display: 'grid', gap: 3 }}>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ color: 'var(--text-muted)' }}>ระยะ</span>
                            <span>{formatAbilityRange(ab)}</span>
                          </div>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ color: 'var(--text-muted)' }}>การทอย</span>
                            <span style={{ color: '#6EE7B7' }}>{formatAbilityRoll(ab)}</span>
                          </div>
                        </div>

                        <p style={{ fontSize: '0.76rem', color: 'var(--text-muted)', lineHeight: 1.48 }}>
                          {ab.desc}
                        </p>

                        {notes.length > 0 && (
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                            {notes.map((n, idx) => (
                              <span
                                key={idx}
                                className="badge-pill"
                                style={{
                                  fontSize: '0.67rem',
                                  padding: '2px 8px',
                                  borderColor: `${accent}44`,
                                  whiteSpace: 'normal',
                                }}
                              >
                                <Sparkles size={10} color={accent} style={{ flexShrink: 0 }} />
                                <span>{cleanLabelText(n)}</span>
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {tab === 'guide' && (
                <div style={{ display: 'grid', gap: 8 }}>
                  {COMBAT_GLOSSARY.map((item) => (
                    <div
                      key={item.id}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        background: 'rgba(10, 12, 20, 0.74)',
                        border: `1px solid ${item.color}44`,
                        display: 'grid',
                        gap: 3,
                      }}
                    >
                      <div
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          gap: 6,
                          fontSize: '0.8rem',
                          fontWeight: 700,
                          color: item.color,
                        }}
                      >
                        <SheetRoleIcon roleKey={item.iconKey} size={13} color={item.color} />
                        <span>{cleanLabelText(item.title)}</span>
                      </div>
                      <div style={{ fontSize: '0.74rem', fontWeight: 600, color: '#FFFBEB' }}>
                        {item.summary}
                      </div>
                      <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', lineHeight: 1.48 }}>
                        {item.details}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}