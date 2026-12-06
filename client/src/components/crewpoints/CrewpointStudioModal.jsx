import { memo, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Backpack,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Coins,
  Copy,
  Dices,
  DoorOpen,
  Eye,
  EyeOff,
  FileText,
  Upload,
  GitBranch,
  Heart,
  Layers,
  Link2,
  Lock,
  MapPin,
  Mic,
  Play,
  Plus,
  RotateCcw,
  Save,
  Sliders,
  Sparkles,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import {
  ABILITY_META,
  CREWPOINT_CHOICE_SCOPES,
  CREWPOINT_SPARKLE_LIST,
  CREWPOINT_SPARKLE_SCALES,
  ITEM_REQUIREMENT_MODES,
  SKILLS_18,
  STAT_KEYS,
  createEmptyCrewpointChoice,
  createEmptyOutcome,
  getChoiceSkillMeta,
  getCrewpointSparkleTheme,
  isOutcomeConfigured,
  resolveCrewpointTierOutcome,
  parseCrewpointScript,
  serializeCrewpointToScript,
  CREWPOINT_AI_SCRIPT_TEMPLATE,
  CREWPOINT_AI_PROMPT_GUIDE,
} from '@shared/crewpoints.js';
import { CURRENCY, ITEM_RARITY_LIST } from '@shared/inventory.js';
import { useCrewpointStore } from '../../store/useCrewpointStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const TIER_TABS = [
  { key: 'fail', label: '<10 ล้มเหลว', short: '<10', color: '#FDA4AF' },
  { key: 'pass', label: '10–13 ขั้นต้น', short: '10–13', color: '#6EE7B7' },
  { key: 'highPass', label: '14–17 ระดับสูง', short: '14–17', color: '#7DD3FC' },
  { key: 'exceptional', label: '18+ ยอดเยี่ยม', short: '18+', color: '#FDE68A' },
];

function createBlankDraft() {
  return {
    id: '',
    templateId: '',
    title: 'จุดประกายแสงใหม่',
    category: 'สำรวจ',
    sceneText: 'คุณสังเกตเห็นบางสิ่งส่องประกายอยู่เบื้องหน้า',
    sparkleTheme: 'gold',
    sparkleScale: 'md',
    visible: true,
    interactionRangeFt: 0,
    autoHideWhenExhausted: false,
    choices: [createEmptyCrewpointChoice(1)],
  };
}

function normalizeDraftFromSource(src, mode = 'new') {
  const base = createBlankDraft();
  if (!src) return base;
  const cloned = JSON.parse(JSON.stringify(src));
  return {
    ...base,
    ...cloned,
    id: mode === 'scene' ? cloned.id || '' : '',
    templateId: cloned.templateId || '',
    sparkleScale: ['sm', 'md', 'lg'].includes(cloned.sparkleScale) ? cloned.sparkleScale : 'md',
    sceneText: cloned.originalSceneText ?? cloned.sceneText ?? '',
    choices:
      Array.isArray(cloned.choices) && cloned.choices.length > 0
        ? cloned.choices.map((ch, idx) => ({
            ...createEmptyCrewpointChoice(idx + 1),
            ...ch,
            itemRequirement: {
              templateId: '',
              itemName: '',
              qty: 1,
              mode: 'keep',
              ...(ch.itemRequirement || {}),
            },
            plainOutcome: { ...createEmptyOutcome(''), ...(ch.plainOutcome || {}) },
            diceOutcomes: {
              fail: { ...createEmptyOutcome(''), ...(ch.diceOutcomes?.fail || {}) },
              pass: { ...createEmptyOutcome(''), ...(ch.diceOutcomes?.pass || {}) },
              highPass: { ...createEmptyOutcome(''), ...(ch.diceOutcomes?.highPass || {}) },
              exceptional: { ...createEmptyOutcome(''), ...(ch.diceOutcomes?.exceptional || {}) },
            },
          }))
        : [createEmptyCrewpointChoice(1)],
  };
}

// คำนวณชั้นของ Visual Flow Tree (ขั้น 1 -> ขั้น 2 -> ขั้น 3) + ตรวจจับตัวเลือกซ่อนที่ยังไม่มีข้อไหนปลดล็อก (Orphan)
function buildFlowTreeData(choices = [], externalSourcesById = new Map()) {
  const byId = new Map(choices.map((c) => [c.id, c]));
  const outgoingById = new Map();
  const incomingById = new Map();

  for (const c of choices) {
    outgoingById.set(c.id, []);
    incomingById.set(c.id, []);
  }

  for (const c of choices) {
    const pushEdge = (targetId, label, color, scope) => {
      if (!byId.has(targetId) || targetId === c.id) return;
      const edge = { fromId: c.id, fromLabel: c.label, toId: targetId, toLabel: byId.get(targetId).label, label, color, scope };
      outgoingById.get(c.id).push(edge);
      incomingById.get(targetId).push(edge);
    };

    if (c.actionType === 'plain') {
      for (const tid of c.plainOutcome?.unlockChoiceIds || []) {
        pushEdge(tid, 'ทำทันที', '#6EE7B7', c.plainOutcome?.unlockScope || 'shared');
      }
    } else {
      for (const t of TIER_TABS) {
        const out = c.diceOutcomes?.[t.key];
        for (const tid of out?.unlockChoiceIds || []) {
          pushEdge(tid, t.label, t.color, out?.unlockScope || 'shared');
        }
      }
    }
  }

  const depthById = new Map();
  const queue = [];
  for (const c of choices) {
    if (!c.hiddenByDefault || (externalSourcesById.get(c.id)?.length || 0) > 0) {
      depthById.set(c.id, 0);
      queue.push(c.id);
    }
  }

  while (queue.length > 0) {
    const curId = queue.shift();
    const curDepth = depthById.get(curId);
    for (const edge of outgoingById.get(curId) || []) {
      if (!depthById.has(edge.toId)) {
        depthById.set(edge.toId, curDepth + 1);
        queue.push(edge.toId);
      }
    }
  }

  const layerMap = new Map();
  const orphans = [];

  for (const c of choices) {
    if (depthById.has(c.id)) {
      const d = depthById.get(c.id);
      if (!layerMap.has(d)) layerMap.set(d, []);
      layerMap.get(d).push(c);
    } else {
      orphans.push(c);
    }
  }

  const layers = [...layerMap.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([depth, items]) => ({ depth, items }));

  return { layers, orphans, outgoingById, incomingById };
}

function NarrativeSubPanel({ outcome, onChange, accentColor = '#BAE6FD' }) {
  const patch = (partial) => onChange({ ...createEmptyOutcome(''), ...(outcome || {}), ...partial });
  return (
    <div style={{ display: 'grid', gap: 12 }}>
      {/* 1. กล่องบทพูด NPC / สคริปต์สำหรับ GM อ่านออกเสียง (ไม่แสดงฝั่งผู้เล่น) */}
      <div
        style={{
          display: 'grid',
          gap: 9,
          padding: 13,
          borderRadius: 12,
          background: 'linear-gradient(155deg, rgba(253, 230, 138, 0.1), rgba(10, 14, 26, 0.78))',
          border: '1px solid rgba(253, 230, 138, 0.42)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <label style={{ fontSize: '0.76rem', fontWeight: 800, color: '#FEF08A', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Mic size={14} color="#FDE68A" /> บทพูด NPC / คำบรรยายสำหรับ GM อ่านออกเสียง (ผู้เล่นไม่เห็น)
          </label>
          <span style={{ fontSize: '0.65rem', color: '#FECDD3', padding: '1px 7px', borderRadius: 999, background: 'rgba(254, 205, 211, 0.12)', border: '1px solid rgba(254, 205, 211, 0.35)' }}>
            แสดงเฉพาะหน้าเว็บ GM
          </span>
        </div>

        <div style={{ display: 'grid', gap: 4 }}>
          <label style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
            ชื่อผู้พูด / NPC (ไม่บังคับ)
          </label>
          <input
            className="input-cozy"
            placeholder="เช่น ลุงช่างตีเหล็ก / เจ้าของโรงเตี๊ยม / เสียงกระซิบปริศนา"
            value={outcome?.gmSpeakerName || ''}
            onChange={(e) => patch({ gmSpeakerName: e.target.value })}
            style={{ padding: '7px 10px', fontSize: '0.79rem', borderColor: 'rgba(253, 230, 138, 0.32)' }}
          />
        </div>

        <div style={{ display: 'grid', gap: 4 }}>
          <textarea
            className="input-cozy"
            rows={4}
            placeholder="พิมพ์บทพูดหรือโน้ตบรรยายสำหรับให้ GM อ่านออกเสียงสดให้ผู้เล่นฟังเมื่อเลือกข้อนี้...&#10;(หากกรอกเฉพาะช่องนี้แล้วเว้นช่องผู้เล่นด้านล่างว่างไว้ หน้าจอผู้เล่นจะไม่เด้งกล่องข้อความขึ้นมากวน)"
            value={outcome?.gmScript || ''}
            onChange={(e) => patch({ gmScript: e.target.value })}
            style={{ padding: '9px 11px', fontSize: '0.82rem', lineHeight: 1.56, borderColor: 'rgba(253, 230, 138, 0.35)' }}
          />
        </div>
      </div>

      {/* 2. กล่องคำบรรยายฝั่งผู้เล่น (Visual Novel) */}
      <div
        style={{
          display: 'grid',
          gap: 10,
          padding: 13,
          borderRadius: 12,
          background: 'rgba(10, 14, 26, 0.72)',
          border: `1px solid ${accentColor}44`,
        }}
      >
        <div style={{ display: 'grid', gap: 5 }}>
          <label style={{ fontSize: '0.74rem', fontWeight: 700, color: accentColor }}>
            ข้อความคำบรรยายในกล่อง VN ฝั่งผู้เล่น (เว้นว่างได้หากต้องการให้ GM พูดแทนทั้งหมด · ใช้ / คั่นแบ่งหน้าได้)
          </label>
          <textarea
            className="input-cozy"
            rows={3}
            placeholder="เช่น หินแตกออกเป็นสองซีก เผยให้เห็นอัญมณีสีฟ้าเรืองแสงอยู่ด้านใน..."
            value={outcome?.narrativeText || ''}
            onChange={(e) => patch({ narrativeText: e.target.value })}
            style={{ padding: '9px 11px', fontSize: '0.81rem', lineHeight: 1.52, borderColor: `${accentColor}44` }}
          />
        </div>

        <div style={{ display: 'grid', gap: 5 }}>
          <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            อัปเดตคำบรรยายหลักของจุดนี้หลังเกิดผล (เว้นว่าง = คงข้อความเดิม)
          </label>
          <input
            className="input-cozy"
            placeholder="เช่น เศษหินแตกกระจาย เผยให้เห็นอัญมณีส่องประกายอยู่ด้านใน..."
            value={outcome?.nextSceneText || ''}
            onChange={(e) => patch({ nextSceneText: e.target.value })}
            style={{ padding: '7px 10px', fontSize: '0.78rem' }}
          />
        </div>
      </div>
    </div>
  );
}

function RewardsAndHooksSubPanel({
  outcome,
  onChange,
  allChoices,
  currentChoiceId,
  itemTemplates,
  sceneDoors,
  sceneCrewpoints,
  allTemplates = [],
  editingSceneCpId,
  editingTemplateId = '',
  accentColor = '#A7F3D0',
}) {
  const [selectedTplId, setSelectedTplId] = useState('');
  const [rewardQty, setRewardQty] = useState(1);
  const [customItemName, setCustomItemName] = useState('');
  const [customRarity, setCustomRarity] = useState('common');
  const [crossTargetKey, setCrossTargetKey] = useState('');
  const [crossChoiceId, setCrossChoiceId] = useState('');

  const otherChoices = allChoices.filter((c) => c.id !== currentChoiceId);
  const otherCrewpoints = (sceneCrewpoints || []).filter((c) => c.id !== editingSceneCpId);
  const otherTemplates = (allTemplates || []).filter((t) => t.templateId && t.templateId !== editingTemplateId);
  const grantItems = Array.isArray(outcome?.grantItems) ? outcome.grantItems : [];
  const unlockIds = Array.isArray(outcome?.unlockChoiceIds) ? outcome.unlockChoiceIds : [];
  const crossUnlocks = Array.isArray(outcome?.crossUnlocks) ? outcome.crossUnlocks : [];

  const selectedCrossTarget = (() => {
    if (!crossTargetKey) return null;
    if (crossTargetKey.startsWith('scene:')) {
      const id = crossTargetKey.slice(6);
      const found = otherCrewpoints.find((c) => c.id === id);
      return found ? { crewpointId: found.id, crewpointTitle: found.title, choices: found.choices || [] } : null;
    }
    if (crossTargetKey.startsWith('tpl:')) {
      const tid = crossTargetKey.slice(4);
      const found = otherTemplates.find((t) => t.templateId === tid);
      return found ? { crewpointId: found.templateId, crewpointTitle: found.title, choices: found.choices || [] } : null;
    }
    return null;
  })();

  const patch = (partial) => onChange({ ...createEmptyOutcome(''), ...(outcome || {}), ...partial });

  const handleAddTemplateReward = () => {
    if (!selectedTplId) return;
    const tpl = (itemTemplates || []).find((t) => t.templateId === selectedTplId);
    if (!tpl) return;
    patch({
      grantItems: [
        ...grantItems,
        {
          templateId: tpl.templateId,
          name: tpl.name,
          qty: Math.max(1, Number(rewardQty || 1)),
          description: tpl.description || '',
          rarity: tpl.rarity || 'common',
          color: tpl.color || '#CBD5E1',
          icon: tpl.icon || 'bag',
        },
      ],
    });
    setSelectedTplId('');
    setRewardQty(1);
  };

  const handleAddCustomReward = () => {
    const clean = customItemName.trim();
    if (!clean) return;
    const rarityObj = ITEM_RARITY_LIST.find((r) => r.id === customRarity) || ITEM_RARITY_LIST[0];
    patch({
      grantItems: [
        ...grantItems,
        {
          templateId: '',
          name: clean,
          qty: Math.max(1, Number(rewardQty || 1)),
          description: '',
          rarity: rarityObj.id,
          color: rarityObj.color,
          icon: 'bag',
        },
      ],
    });
    setCustomItemName('');
    setRewardQty(1);
  };

  const toggleUnlockChoice = (id) => {
    const exists = unlockIds.includes(id);
    patch({
      unlockChoiceIds: exists ? unlockIds.filter((x) => x !== id) : [...unlockIds, id],
    });
  };

  return (
    <div
      style={{
        display: 'grid',
        gap: 11,
        padding: 13,
        borderRadius: 12,
        background: 'rgba(10, 14, 26, 0.72)',
        border: `1px solid ${accentColor}44`,
      }}
    >
      {/* 1. แตกแขนงโฟลว์ — ปลดล็อกตัวเลือกข้อไหนต่อ */}
      <div
        style={{
          display: 'grid',
          gap: 7,
          padding: 10,
          borderRadius: 10,
          background: 'rgba(221, 214, 254, 0.08)',
          border: '1px solid rgba(221, 214, 254, 0.28)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#EDE9FE', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <GitBranch size={13} color="#DDD6FE" /> ปลดล็อกตัวเลือกขั้นถัดไปเมื่อเกิดผลนี้
          </span>
          <select
            className="input-cozy"
            value={outcome?.unlockScope || 'shared'}
            onChange={(e) => patch({ unlockScope: e.target.value })}
            style={{ padding: '3px 8px', fontSize: '0.7rem', width: 'auto' }}
          >
            <option value="shared">ปลดล็อกให้เห็นทั้งห้อง</option>
            <option value="personal">ปลดล็อกให้เห็นเฉพาะคนที่ทำ</option>
          </select>
        </div>

        {otherChoices.length === 0 ? (
          <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
            เพิ่มตัวเลือกข้ออื่นทางแถบซ้าย (และติ๊ก "ซ่อนไว้ก่อน") เพื่อนำมาผูกเป็นขั้นถัดไปที่นี่
          </div>
        ) : (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {otherChoices.map((c) => {
              const checked = unlockIds.includes(c.id);
              return (
                <button
                  key={c.id}
                  type="button"
                  className="btn-ghost"
                  onClick={() => toggleUnlockChoice(c.id)}
                  style={{
                    minHeight: 28,
                    padding: '3px 9px',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    color: checked ? '#FFFFFF' : '#CBD5E1',
                    borderColor: checked ? '#DDD6FE' : 'rgba(255,255,255,0.14)',
                    background: checked ? 'rgba(221, 214, 254, 0.22)' : 'rgba(12, 16, 28, 0.6)',
                  }}
                >
                  {checked ? <Check size={12} color="#EDE9FE" /> : <Unlock size={11} color="#94A3B8" />}
                  <span>{c.label}</span>
                  {c.hiddenByDefault && <span style={{ fontSize: '0.62rem', color: '#FDE68A' }}>(ซ่อนอยู่)</span>}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 1.5 ปลดล็อกตัวเลือกข้ามกล่อง (Crewpoint อื่น) */}
      <div
        style={{
          display: 'grid',
          gap: 7,
          padding: 10,
          borderRadius: 10,
          background: 'rgba(186, 230, 253, 0.08)',
          border: '1px solid rgba(186, 230, 253, 0.3)',
        }}
      >
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#BAE6FD', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Link2 size={13} color="#7DD3FC" /> ปลดล็อกตัวเลือกข้ามกล่อง (Crewpoint อื่น)
        </span>

        {crossUnlocks.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {crossUnlocks.map((cu, idx) => (
              <span
                key={`${cu.crewpointId || cu.crewpointTitle}-${cu.choiceId || cu.choiceLabel}-${idx}`}
                className="badge-pill"
                style={{
                  padding: '3px 9px',
                  fontSize: '0.71rem',
                  fontWeight: 700,
                  color: '#E0F2FE',
                  borderColor: 'rgba(125, 211, 252, 0.5)',
                  background: 'rgba(10, 18, 32, 0.78)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>
                  {cu.crewpointTitle || cu.crewpointId} → {cu.choiceLabel || cu.choiceId}
                </span>
                <button
                  type="button"
                  onClick={() => patch({ crossUnlocks: crossUnlocks.filter((_, i) => i !== idx) })}
                  style={{ background: 'none', border: 'none', color: '#FECDD3', cursor: 'pointer', padding: 0, display: 'grid' }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr) auto', gap: 6 }}>
          <select
            className="input-cozy"
            value={crossTargetKey}
            onChange={(e) => {
              setCrossTargetKey(e.target.value);
              setCrossChoiceId('');
            }}
            style={{ padding: '6px 8px', fontSize: '0.73rem' }}
          >
            <option value="">-- เลือกกล่อง Crewpoint เป้าหมาย --</option>
            {otherCrewpoints.length > 0 && (
              <optgroup label="จุดบนฉากนี้">
                {otherCrewpoints.map((c) => (
                  <option key={c.id} value={`scene:${c.id}`}>
                    {c.title} ({c.choices?.length || 0} ข้อ)
                  </option>
                ))}
              </optgroup>
            )}
            {otherTemplates.length > 0 && (
              <optgroup label="จากคลังแม่แบบ (จับคู่ชื่อ/ID อัตโนมัติ)">
                {otherTemplates.map((t) => (
                  <option key={t.templateId} value={`tpl:${t.templateId}`}>
                    [แม่แบบ] {t.title} ({t.choices?.length || 0} ข้อ)
                  </option>
                ))}
              </optgroup>
            )}
          </select>

          <select
            className="input-cozy"
            disabled={!selectedCrossTarget}
            value={crossChoiceId}
            onChange={(e) => setCrossChoiceId(e.target.value)}
            style={{ padding: '6px 8px', fontSize: '0.73rem' }}
          >
            <option value="">-- เลือกตัวเลือกที่จะปลดล็อก --</option>
            {(selectedCrossTarget?.choices || []).map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
                {c.hiddenByDefault ? ' (ซ่อนอยู่)' : ''}
              </option>
            ))}
          </select>

          <button
            type="button"
            className="btn-ghost"
            disabled={!selectedCrossTarget || !crossChoiceId}
            onClick={() => {
              if (!selectedCrossTarget || !crossChoiceId) return;
              const ch = (selectedCrossTarget.choices || []).find((x) => x.id === crossChoiceId);
              if (!ch) return;
              const dup = crossUnlocks.some(
                (x) =>
                  (x.crewpointId === selectedCrossTarget.crewpointId ||
                    x.crewpointTitle === selectedCrossTarget.crewpointTitle) &&
                  x.choiceId === ch.id
              );
              if (!dup) {
                patch({
                  crossUnlocks: [
                    ...crossUnlocks,
                    {
                      crewpointId: selectedCrossTarget.crewpointId,
                      crewpointTitle: selectedCrossTarget.crewpointTitle,
                      choiceId: ch.id,
                      choiceLabel: ch.label,
                    },
                  ],
                });
              }
              setCrossChoiceId('');
            }}
            style={{
              minHeight: 32,
              padding: '4px 10px',
              fontSize: '0.72rem',
              fontWeight: 700,
              color: '#BAE6FD',
              borderColor: 'rgba(125, 211, 252, 0.5)',
            }}
          >
            + เพิ่มข้ามกล่อง
          </button>
        </div>

        <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
          ใช้ขอบเขตการปลดล็อกด้านบน ({outcome?.unlockScope === 'personal' ? 'เฉพาะผู้เล่นที่ทำ' : 'เห็นทั้งห้อง'}) · ใช้ได้ทั้งบนฉากเดียวกันและข้ามฉากในห้องเดียวกัน
        </div>
      </div>

      {/* 2. มอบไอเทมเข้ากระเป๋าจริง */}
      <div
        style={{
          display: 'grid',
          gap: 7,
          padding: 10,
          borderRadius: 10,
          background: 'rgba(167, 243, 208, 0.07)',
          border: '1px solid rgba(167, 243, 208, 0.28)',
        }}
      >
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#D1FAE5', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Backpack size={13} color="#A7F3D0" /> มอบไอเทมเข้ากระเป๋าจริง
        </span>

        {grantItems.length > 0 && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {grantItems.map((it, i) => (
              <span
                key={`${it.name}-${i}`}
                className="badge-pill"
                style={{
                  padding: '3px 9px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  color: it.color || '#D1FAE5',
                  borderColor: `${it.color || '#A7F3D0'}66`,
                  background: 'rgba(10, 15, 24, 0.75)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <span>{it.name} ×{it.qty || 1}</span>
                <button
                  type="button"
                  onClick={() => patch({ grantItems: grantItems.filter((_, idx) => idx !== i) })}
                  style={{ background: 'none', border: 'none', color: '#FECDD3', cursor: 'pointer', padding: 0, display: 'grid' }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 64px auto', gap: 6 }}>
          <select
            className="input-cozy"
            value={selectedTplId}
            onChange={(e) => setSelectedTplId(e.target.value)}
            style={{ padding: '6px 8px', fontSize: '0.75rem' }}
          >
            <option value="">-- เลือกไอเทมจากคลังไอเทม ({(itemTemplates || []).length} ชิ้น) --</option>
            {(itemTemplates || []).map((tpl) => (
              <option key={tpl.templateId} value={tpl.templateId}>
                {tpl.name} ({tpl.rarity})
              </option>
            ))}
          </select>
          <input
            type="number"
            min={1}
            max={999}
            className="input-cozy"
            value={rewardQty}
            onChange={(e) => setRewardQty(e.target.value)}
            style={{ padding: '6px 8px', fontSize: '0.75rem', textAlign: 'center' }}
          />
          <button
            type="button"
            className="btn-ghost"
            disabled={!selectedTplId}
            onClick={handleAddTemplateReward}
            style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.73rem', color: '#A7F3D0', borderColor: 'rgba(167, 243, 208, 0.45)' }}
          >
            + เพิ่มจากคลัง
          </button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 110px auto', gap: 6 }}>
          <input
            className="input-cozy"
            placeholder="หรือพิมพ์ชื่อไอเทมด่วน (เช่น อัญมณีผลึกดารา)"
            value={customItemName}
            onChange={(e) => setCustomItemName(e.target.value)}
            style={{ padding: '6px 8px', fontSize: '0.74rem' }}
          />
          <select
            className="input-cozy"
            value={customRarity}
            onChange={(e) => setCustomRarity(e.target.value)}
            style={{ padding: '6px 8px', fontSize: '0.73rem' }}
          >
            {ITEM_RARITY_LIST.map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
          <button
            type="button"
            className="btn-ghost"
            disabled={!customItemName.trim()}
            onClick={handleAddCustomReward}
            style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.73rem' }}
          >
            + เพิ่มด่วน
          </button>
        </div>
      </div>

      {/* 3. เงิน Cincoin + เอฟเฟกต์ HP */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div style={{ display: 'grid', gap: 4 }}>
          <label style={{ fontSize: '0.71rem', color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Coins size={12} /> เงิน {CURRENCY.nameTh} (+/-)
          </label>
          <input
            type="number"
            className="input-cozy"
            placeholder="0"
            value={outcome?.grantGold ?? 0}
            onChange={(e) => patch({ grantGold: Number(e.target.value || 0) })}
            style={{ padding: '6px 9px', fontSize: '0.78rem' }}
          />
        </div>
        <div style={{ display: 'grid', gap: 4 }}>
          <label style={{ fontSize: '0.71rem', color: '#FECDD3', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Heart size={12} /> เอฟเฟกต์ HP (เช่น -1d6 กับดัก / +1d8 ฮีล)
          </label>
          <input
            className="input-cozy"
            placeholder="เว้นว่าง = ไม่มีผล HP"
            value={outcome?.hpDice || ''}
            onChange={(e) => patch({ hpDice: e.target.value })}
            style={{ padding: '6px 9px', fontSize: '0.78rem' }}
          />
        </div>
      </div>

      {/* 4. World Hooks: เปิดประตู + เปิดเผย Crewpoint ลับ */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <div style={{ display: 'grid', gap: 4 }}>
          <label style={{ fontSize: '0.71rem', color: '#BAE6FD', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <DoorOpen size={12} /> ปลดล็อก/เปิดประตูบนฉาก
          </label>
          <select
            className="input-cozy"
            value={outcome?.openDoorId || ''}
            onChange={(e) => patch({ openDoorId: e.target.value })}
            style={{ padding: '6px 8px', fontSize: '0.74rem' }}
          >
            <option value="">-- ไม่เปิดประตู --</option>
            {(sceneDoors || []).map((d, i) => (
              <option key={d.id} value={d.id}>
                {d.label || `ประตู #${i + 1}`} ({d.col},{d.row})
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'grid', gap: 4 }}>
          <label style={{ fontSize: '0.71rem', color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Sparkles size={12} /> เปิดเผย Crewpoint ลับบนฉาก
          </label>
          <select
            className="input-cozy"
            value={outcome?.revealCrewpointId || ''}
            onChange={(e) => patch({ revealCrewpointId: e.target.value })}
            style={{ padding: '6px 8px', fontSize: '0.74rem' }}
          >
            <option value="">-- ไม่เปิดจุดลับ --</option>
            {otherCrewpoints.map((c) => (
              <option key={c.id} value={c.id}>
                {c.title} ({c.visible ? 'เปิดอยู่' : 'ซ่อนอยู่'})
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}

function CrewpointStudioModal({ roomCode = '' }) {
  const studioOpen = useCrewpointStore((s) => s.studioOpen);
  const editingCrewpointId = useCrewpointStore((s) => s.studioEditingCrewpointId);
  const editingTemplateId = useCrewpointStore((s) => s.studioEditingTemplateId);
  const closeStudio = useCrewpointStore((s) => s.closeStudio);
  const startPlacing = useCrewpointStore((s) => s.startPlacing);
  const crewpoints = useCrewpointStore((s) => s.crewpoints);
  const templates = useCrewpointStore((s) => s.templates);

  const itemTemplates = useInventoryStore((s) => s.templates || s.itemTemplates || []);
  const map = useMapStore((s) => s.map);
  const sceneDoors = map?.doors || [];

  const [editMode, setEditMode] = useState('new');
  const [draft, setDraft] = useState(() => createBlankDraft());
  const [selectedChoiceId, setSelectedChoiceId] = useState('');
  const [choiceSubTab, setChoiceSubTab] = useState('general'); // 'general' | 'narrative' | 'rewards'
  const [activeTierKey, setActiveTierKey] = useState('pass');
  const [rightTab, setRightTab] = useState('flow'); // 'flow' | 'sim'
  const [pointMetaExpanded, setPointMetaExpanded] = useState(true);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [compactPane, setCompactPane] = useState('editor'); // 'list' | 'editor' | 'flow' (เมื่อจอแคบกว่า 1100px)
  const [isCompact, setIsCompact] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth < 1180 : false
  );
  const [saveToast, setSaveToast] = useState('');
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [scriptText, setScriptText] = useState('');
  const parsedScriptPreview = useMemo(() => {
    if (!importModalOpen || !scriptText.trim()) return null;
    return parseCrewpointScript(scriptText, itemTemplates);
  }, [importModalOpen, scriptText, itemTemplates]);

  // สถานะ Live Simulator
  const [simCompletedIds, setSimCompletedIds] = useState([]);
  const [simUnlockedIds, setSimUnlockedIds] = useState([]);
  const [simSceneText, setSimSceneText] = useState('');
  const [simLastVn, setSimLastVn] = useState(null);

  const resetSim = () => {
    setSimCompletedIds([]);
    setSimUnlockedIds([]);
    setSimSceneText('');
    setSimLastVn(null);
  };

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const onResize = () => setIsCompact(window.innerWidth < 1180);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  useEffect(() => {
    if (!studioOpen) return;
    if (editingCrewpointId) {
      const found = crewpoints.find((c) => c.id === editingCrewpointId);
      if (found) {
        const next = normalizeDraftFromSource(found, 'scene');
        setEditMode('scene');
        setDraft(next);
        setSelectedChoiceId(next.choices[0]?.id || '');
        resetSim();
        return;
      }
    }
    if (editingTemplateId) {
      const found = templates.find((t) => t.templateId === editingTemplateId);
      if (found) {
        const next = normalizeDraftFromSource(found, 'template');
        setEditMode('template');
        setDraft(next);
        setSelectedChoiceId(next.choices[0]?.id || '');
        resetSim();
        return;
      }
    }
    const blank = createBlankDraft();
    setEditMode('new');
    setDraft(blank);
    setSelectedChoiceId(blank.choices[0]?.id || '');
    resetSim();
  }, [studioOpen, editingCrewpointId, editingTemplateId]);

  const choices = draft.choices || [];
  const externalCrossSources = useMemo(() => {
    const map = new Map();
    const curTitle = String(draft.title || '').trim().toLowerCase();
    const scanSource = (cp) => {
      if (!cp) return;
      if (draft.id && cp.id === draft.id) return;
      if (!draft.id && draft.templateId && cp.templateId === draft.templateId) return;
      for (const ch of cp.choices || []) {
        const outs = ch.actionType === 'plain' ? [ch.plainOutcome] : Object.values(ch.diceOutcomes || {});
        for (const out of outs) {
          for (const cu of out?.crossUnlocks || []) {
            const matchCp =
              (draft.id && cu.crewpointId === draft.id) ||
              (draft.templateId && cu.crewpointId === draft.templateId) ||
              (curTitle && String(cu.crewpointTitle || '').trim().toLowerCase() === curTitle);
            if (!matchCp) continue;
            const targetCh = (draft.choices || []).find(
              (x) =>
                x.id === cu.choiceId ||
                (cu.choiceLabel && x.label.trim().toLowerCase() === cu.choiceLabel.trim().toLowerCase())
            );
            if (!targetCh) continue;
            const arr = map.get(targetCh.id) || [];
            const srcText = `${cp.title} → ${ch.label}`;
            if (!arr.includes(srcText)) arr.push(srcText);
            map.set(targetCh.id, arr);
          }
        }
      }
    };
    for (const cp of crewpoints) scanSource(cp);
    for (const tpl of templates) scanSource(tpl);
    return map;
  }, [crewpoints, templates, draft.id, draft.templateId, draft.title, draft.choices]);

  const flowTree = useMemo(() => buildFlowTreeData(choices, externalCrossSources), [choices, externalCrossSources]);

  const showToast = (msg) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(''), 2400);
  };

  if (typeof document === 'undefined' || !studioOpen) return null;

  const activeChoice = choices.find((c) => c.id === selectedChoiceId) || choices[0] || null;
  const activeChoiceIdx = activeChoice ? choices.findIndex((c) => c.id === activeChoice.id) : -1;
  const theme = getCrewpointSparkleTheme(draft.sparkleTheme);

  const updateChoice = (choiceId, patch) => {
    setDraft((prev) => ({
      ...prev,
      choices: prev.choices.map((c) => (c.id === choiceId ? { ...c, ...patch } : c)),
    }));
  };

  const addChoice = (hidden = false) => {
    const ch = createEmptyCrewpointChoice(choices.length + 1);
    ch.hiddenByDefault = hidden;
    setDraft((prev) => ({ ...prev, choices: [...prev.choices, ch] }));
    setSelectedChoiceId(ch.id);
    if (isCompact) setCompactPane('editor');
  };

  const duplicateChoice = (ch) => {
    const copy = JSON.parse(JSON.stringify(ch));
    copy.id = `cp_ch_${Date.now().toString(36).slice(-5)}`;
    copy.label = `${copy.label} (สำเนา)`;
    setDraft((prev) => ({ ...prev, choices: [...prev.choices, copy] }));
    setSelectedChoiceId(copy.id);
  };

  const deleteChoice = (choiceId) => {
    if (choices.length <= 1) return;
    const next = choices.filter((c) => c.id !== choiceId);
    setDraft((prev) => ({ ...prev, choices: next }));
    if (selectedChoiceId === choiceId) setSelectedChoiceId(next[0]?.id || '');
  };

  const moveChoice = (idx, dir) => {
    const target = idx + dir;
    if (target < 0 || target >= choices.length) return;
    const arr = [...choices];
    const [item] = arr.splice(idx, 1);
    arr.splice(target, 0, item);
    setDraft((prev) => ({ ...prev, choices: arr }));
  };

  const handleSaveTemplate = () => {
    if (!roomCode) return;
    const nextTplId = draft.templateId || `cp_tpl_${Date.now().toString(36)}`;
    const payload = { ...draft, templateId: nextTplId };
    socketActions.saveCrewpointTemplate(roomCode, payload);
    if (!draft.templateId) {
      setDraft(payload);
      if (editMode === 'new') setEditMode('template');
    }
    showToast('บันทึกแม่แบบลงคลังเรียบร้อยแล้ว');
  };

  const handleSaveOnScene = () => {
    if (!roomCode || !draft.id) return;
    socketActions.updateCrewpoint(roomCode, draft.id, draft);
    showToast('อัปเดตจุดประกายแสงบนแผนที่แล้ว');
  };

  const handleStartPlaceOnMap = () => {
    startPlacing({
      title: draft.title || 'จุดประกายแสง',
      crewpoint: { ...draft, id: '' },
    });
  };

  const runSimChoice = (ch, simTierKey = 'pass') => {
    let outcome = ch.plainOutcome;
    let passed = true;

    if (ch.actionType === 'dice') {
      const tierMap = {
        fail: { tier: 'fail', label: 'ล้มเหลว (<10)', passed: false, color: '#FDA4AF' },
        pass: { tier: 'pass', label: 'สำเร็จขั้นต้น (10–13)', passed: true, color: '#6EE7B7' },
        highPass: { tier: 'highPass', label: 'สำเร็จระดับสูง (14–17)', passed: true, color: '#7DD3FC' },
        exceptional: { tier: 'exceptional', label: 'สำเร็จยอดเยี่ยม (18+)', passed: true, color: '#FDE68A' },
      };
      const tInfo = tierMap[simTierKey] || tierMap.pass;
      const res = resolveCrewpointTierOutcome(ch.diceOutcomes || {}, tInfo);
      outcome = res.outcome;
      passed = tInfo.passed;
      setSimLastVn({
        title: `${ch.label} · ${tInfo.label}`,
        color: tInfo.color,
        text: res.narrativeText,
        gmSpeakerName: res.gmSpeakerName || outcome?.gmSpeakerName || '',
        gmScript: res.gmScript || outcome?.gmScript || '',
        rewards: outcome.grantItems || [],
        gold: outcome.grantGold || 0,
        hpDice: outcome.hpDice || '',
      });
    } else {
      const gmScr = String(outcome?.gmScript || '').trim();
      const plTxt = String(outcome?.narrativeText || '').trim();
      setSimLastVn({
        title: ch.label,
        color: theme.primary,
        text: plTxt || (gmScr ? '' : `เลือก "${ch.label}" สำเร็จ`),
        gmSpeakerName: outcome?.gmSpeakerName || '',
        gmScript: gmScr,
        rewards: outcome?.grantItems || [],
        gold: outcome?.grantGold || 0,
        hpDice: outcome?.hpDice || '',
      });
    }

    if (ch.scope === 'shared_once' || ch.scope === 'personal_once' || (ch.scope === 'shared_until_success' && passed)) {
      setSimCompletedIds((prev) => (prev.includes(ch.id) ? prev : [...prev, ch.id]));
    }
    if (Array.isArray(outcome?.unlockChoiceIds) && outcome.unlockChoiceIds.length > 0) {
      setSimUnlockedIds((prev) => [...new Set([...prev, ...outcome.unlockChoiceIds])]);
    }
    if (outcome?.nextSceneText) {
      setSimSceneText(outcome.nextSceneText);
    }
  };

  const renderTierSelectorBar = (ch) => {
    if (!ch || ch.actionType !== 'dice') return null;
    return (
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
          {TIER_TABS.map((t) => {
            const active = activeTierKey === t.key;
            const filled = isOutcomeConfigured(ch.diceOutcomes?.[t.key]);
            return (
              <button
                key={t.key}
                type="button"
                className="btn-ghost"
                onClick={() => setActiveTierKey(t.key)}
                style={{
                  minHeight: 30,
                  padding: '3px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  color: active ? '#FFFFFF' : t.color,
                  borderColor: active ? t.color : `${t.color}44`,
                  background: active ? `${t.color}28` : 'rgba(10, 14, 24, 0.5)',
                }}
              >
                <span
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: filled ? t.color : 'rgba(148, 163, 184, 0.3)',
                  }}
                />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
        <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
          ช่องที่เว้นว่างจะอิงระดับ DC ที่มีอยู่ใกล้ที่สุดอัตโนมัติ
        </span>
      </div>
    );
  };

  const gridCols = isCompact
    ? 'minmax(0, 1fr)'
    : `${leftCollapsed ? '42px' : '292px'} minmax(0, 1fr) ${rightCollapsed ? '42px' : '340px'}`;

  const showLeftPane = !isCompact || compactPane === 'list';
  const showMiddlePane = !isCompact || compactPane === 'editor';
  const showRightPane = !isCompact || compactPane === 'flow';

  return createPortal(
    <div
      data-modal-layer="true"
      className="hud-interactive"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        boxSizing: 'border-box',
        zIndex: 120,
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(155deg, #0b1020 0%, #070a14 100%)',
        color: '#F8FAFC',
        overflow: 'hidden',
      }}
    >
      {/* ==================== แถบหัวด้านบนเต็มความกว้าง ==================== */}
      <div
        style={{
          flexShrink: 0,
          padding: '10px 16px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          background: 'rgba(10, 14, 26, 0.96)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 10,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: 10,
              display: 'grid',
              placeItems: 'center',
              background: theme.ambientTop,
              border: `1.5px solid ${theme.pastelBorder}`,
              boxShadow: `0 0 16px ${theme.glow}`,
            }}
          >
            <Sparkles size={17} color="#FFFFFF" />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <strong style={{ fontSize: '0.98rem', color: '#FFFFFF' }}>Crewpoint Flow Studio</strong>
              <span
                className="badge-pill"
                style={{
                  padding: '2px 8px',
                  fontSize: '0.65rem',
                  fontWeight: 700,
                  color: editMode === 'scene' ? '#A7F3D0' : '#FDE68A',
                  borderColor: editMode === 'scene' ? 'rgba(167, 243, 208, 0.5)' : 'rgba(253, 230, 138, 0.5)',
                }}
              >
                {editMode === 'scene'
                  ? 'กำลังแก้ไขจุดบนแผนที่'
                  : editMode === 'template'
                    ? 'กำลังแก้ไขแม่แบบ'
                    : 'สร้างจุดประกายแสงใหม่'}
              </span>
              {flowTree.orphans.length > 0 && (
                <span
                  className="badge-pill"
                  style={{
                    padding: '2px 8px',
                    fontSize: '0.65rem',
                    fontWeight: 700,
                    color: '#FECDD3',
                    borderColor: 'rgba(254, 205, 211, 0.55)',
                    background: 'rgba(254, 205, 211, 0.14)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <AlertTriangle size={11} /> มี {flowTree.orphans.length} ข้อซ่อนที่ยังไม่มีทางปลดล็อก
                </span>
              )}
              {saveToast && (
                <span style={{ fontSize: '0.74rem', color: '#A7F3D0', fontWeight: 700 }}>
                  ✓ {saveToast}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              วางแผนโฟลว์ตัวเลือก ทอยลูกเต๋า 4 ระดับ DC แจกไอเทมจริง และปักประกายแสงสีขาวลงแผนที่
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
          {!isCompact && (
            <>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setLeftCollapsed((v) => !v)}
                title={leftCollapsed ? 'กางแถบซ้าย' : 'ย่อแถบซ้าย'}
                style={{ minHeight: 32, padding: '4px 9px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                {leftCollapsed ? <ChevronRight size={13} /> : <ChevronLeft size={13} />} แถบซ้าย
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setRightCollapsed((v) => !v)}
                title={rightCollapsed ? 'กางแถบขวา' : 'ย่อแถบขวา'}
                style={{ minHeight: 32, padding: '4px 9px', fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
              >
                แถบขวา {rightCollapsed ? <ChevronLeft size={13} /> : <ChevronRight size={13} />}
              </button>
            </>
          )}

          <button
            type="button"
            className="btn-ghost"
            onClick={() => setImportModalOpen(true)}
            style={{ minHeight: 32, padding: '5px 11px', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5, color: '#BAE6FD', borderColor: 'rgba(186, 230, 253, 0.5)', background: 'rgba(186, 230, 253, 0.12)' }}
          >
            <FileText size={14} /> Import Script
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={handleSaveTemplate}
            style={{ minHeight: 32, padding: '5px 11px', fontSize: '0.75rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5, color: '#DDD6FE', borderColor: 'rgba(221, 214, 254, 0.45)' }}
          >
            <Save size={14} /> บันทึกแม่แบบ
          </button>

          {editMode === 'scene' && draft.id && (
            <button
              type="button"
              className="btn-gold"
              onClick={handleSaveOnScene}
              style={{ minHeight: 32, padding: '5px 12px', fontSize: '0.75rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Check size={14} /> บันทึกจุดนี้บนแมพ
            </button>
          )}

          <button
            type="button"
            className="btn-gold"
            onClick={handleStartPlaceOnMap}
            style={{ minHeight: 32, padding: '5px 13px', fontSize: '0.76rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}
          >
            <MapPin size={14} /> ปักลงแผนที่
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={closeStudio}
            style={{ width: 32, height: 32, padding: 0, display: 'grid', placeItems: 'center', color: '#FECDD3' }}
          >
            <X size={17} />
          </button>
        </div>
      </div>

      {/* แถบสลับหน้าสำหรับหน้าจอขนาดกลาง/แท็บเล็ต (<1100px) */}
      {isCompact && (
        <div
          style={{
            flexShrink: 0,
            padding: '7px 12px',
            borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(12, 16, 30, 0.92)',
            display: 'grid',
            gridTemplateColumns: 'repeat(3, 1fr)',
            gap: 6,
          }}
        >
          {[
            { id: 'list', label: `รายการ & คลัง (${choices.length})`, icon: <Layers size={13} /> },
            { id: 'editor', label: 'ตั้งค่าตัวเลือก', icon: <Sliders size={13} /> },
            { id: 'flow', label: `โฟลว์ & จำลอง${flowTree.orphans.length ? ` (!${flowTree.orphans.length})` : ''}`, icon: <GitBranch size={13} /> },
          ].map((t) => {
            const active = compactPane === t.id;
            return (
              <button
                key={t.id}
                type="button"
                className="btn-ghost"
                onClick={() => setCompactPane(t.id)}
                style={{
                  minHeight: 32,
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: active ? '#FFFFFF' : '#94A3B8',
                  borderColor: active ? theme.pastelBorder : 'rgba(255,255,255,0.1)',
                  background: active ? theme.ambientTop : 'transparent',
                }}
              >
                {t.icon} <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* ==================== พื้นที่ทำงานหลัก (3 คอลัมน์พับได้ / Responsive 1 คอลัมน์) ==================== */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: gridCols,
          overflow: 'hidden',
          transition: 'grid-template-columns 0.18s ease',
        }}
      >
        {/* ---------- คอลัมน์ซ้าย: ตัวเลือก + จุดบนฉาก + คลังแม่แบบ ---------- */}
        {showLeftPane && (
          !isCompact && leftCollapsed ? (
            <div
              style={{
                borderRight: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(11, 15, 28, 0.85)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingTop: 12,
                gap: 10,
              }}
            >
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setLeftCollapsed(false)}
                title="กางแถบซ้าย (ตัวเลือก & คลัง)"
                style={{ width: 30, height: 30, padding: 0, display: 'grid', placeItems: 'center', color: theme.primary }}
              >
                <ChevronRight size={15} />
              </button>
              <span
                style={{
                  writingMode: 'vertical-rl',
                  fontSize: '0.68rem',
                  color: 'var(--text-muted)',
                  letterSpacing: '0.08em',
                }}
              >
                ตัวเลือก &amp; คลัง ({choices.length})
              </span>
            </div>
          ) : (
            <div
              style={{
                borderRight: isCompact ? 'none' : '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(11, 15, 28, 0.96)',
                width: '100%',
                minWidth: 0,
                boxSizing: 'border-box',
                overflowX: 'hidden',
                overflowY: 'auto',
                position: 'relative',
                zIndex: 4,
                padding: 12,
                display: 'flex',
                flexDirection: 'column',
                gap: 14,
              }}
            >
              {/* ลิสต์ตัวเลือกในจุดนี้ */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0, width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, minWidth: 0 }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 800, color: theme.secondary, whiteSpace: 'nowrap' }}>
                    ตัวเลือกในจุดนี้ ({choices.length})
                  </span>
                  <div style={{ display: 'inline-flex', gap: 4, flexShrink: 0 }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => addChoice(false)}
                      style={{ minHeight: 26, padding: '2px 8px', fontSize: '0.68rem', color: '#A7F3D0', borderColor: 'rgba(167, 243, 208, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    >
                      <Plus size={12} /> เพิ่ม
                    </button>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => addChoice(true)}
                      style={{ minHeight: 26, padding: '2px 7px', fontSize: '0.68rem', color: '#DDD6FE', borderColor: 'rgba(221, 214, 254, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                    >
                      <Lock size={11} /> ขั้นต่อ
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7, minWidth: 0, width: '100%' }}>
                  {choices.map((ch, idx) => {
                    const isSelected = activeChoice?.id === ch.id;
                    const isDice = ch.actionType === 'dice';
                    const sm = isDice ? getChoiceSkillMeta(ch.skillId) : null;
                    const isOrphan = flowTree.orphans.some((o) => o.id === ch.id);
                    const outgoingCount = (flowTree.outgoingById.get(ch.id) || []).length;

                    return (
                      <div
                        key={ch.id}
                        onClick={() => {
                          setSelectedChoiceId(ch.id);
                          if (isCompact) setCompactPane('editor');
                        }}
                        style={{
                          width: '100%',
                          minWidth: 0,
                          boxSizing: 'border-box',
                          padding: '8px 10px',
                          borderRadius: 10,
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: 6,
                          border: isSelected
                            ? `1.5px solid ${theme.primary}`
                            : isOrphan
                              ? '1px solid rgba(254, 205, 211, 0.55)'
                              : '1px solid rgba(255, 255, 255, 0.1)',
                          background: isSelected ? theme.ambientTop : 'rgba(15, 20, 35, 0.78)',
                        }}
                      >
                        {/* แถวบน: ลำดับ + ชื่อตัวเลือกเต็ม (ตัดบรรทัดได้ ไม่ดันการ์ดล้น) */}
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 5, minWidth: 0, width: '100%' }}>
                          <span className="font-display" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', flexShrink: 0, marginTop: 1 }}>
                            #{idx + 1}
                          </span>
                          {isOrphan ? (
                            <AlertTriangle size={12} color="#FECDD3" title="ยังไม่มีตัวเลือกไหนปลดล็อกข้อนี้" style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : ch.hiddenByDefault ? (
                            <Lock size={11} color="#DDD6FE" title="ซ่อนไว้รอปลดล็อก" style={{ flexShrink: 0, marginTop: 2 }} />
                          ) : null}
                          <strong
                            style={{
                              fontSize: '0.78rem',
                              color: '#FFFFFF',
                              lineHeight: 1.32,
                              flex: '1 1 0%',
                              minWidth: 0,
                              wordBreak: 'break-word',
                            }}
                          >
                            {ch.label}
                          </strong>
                        </div>

                        {/* แถวล่าง: ป้ายสถานะ (ซ้าย) + ปุ่มเลื่อน/สำเนา/ลบ (ขวา — กดได้ครบ 100%) */}
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, minWidth: 0, width: '100%' }}>
                          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: '0.61rem', minWidth: 0, flex: '1 1 0%' }}>
                            <span style={{ padding: '1px 6px', borderRadius: 6, color: isDice ? '#BAE6FD' : '#A7F3D0', background: 'rgba(255,255,255,0.07)' }}>
                              {isDice ? `🎲 ${sm.name}` : '⚡ ทำทันที'}
                            </span>
                            <span style={{ padding: '1px 6px', borderRadius: 6, color: '#CBD5E1', background: 'rgba(255,255,255,0.06)' }}>
                              {ch.scope === 'personal_once' ? 'ส่วนตัว' : ch.scope === 'repeatable' ? 'ซ้ำได้' : 'ทั้งห้อง'}
                            </span>
                            {outgoingCount > 0 && (
                              <span style={{ padding: '1px 6px', borderRadius: 6, color: '#EDE9FE', background: 'rgba(221, 214, 254, 0.18)' }}>
                                → {outgoingCount}
                              </span>
                            )}
                          </div>

                          <div style={{ display: 'inline-flex', gap: 3, flexShrink: 0 }} onClick={(e) => e.stopPropagation()}>
                            <button type="button" className="btn-ghost" title="เลื่อนขึ้น" disabled={idx === 0} onClick={() => moveChoice(idx, -1)} style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center' }}>
                              <ArrowUp size={11} />
                            </button>
                            <button type="button" className="btn-ghost" title="เลื่อนลง" disabled={idx === choices.length - 1} onClick={() => moveChoice(idx, 1)} style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center' }}>
                              <ArrowDown size={11} />
                            </button>
                            <button type="button" className="btn-ghost" title="ทำสำเนา" onClick={() => duplicateChoice(ch)} style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center' }}>
                              <Copy size={11} />
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              title={choices.length <= 1 ? 'ต้องมีอย่างน้อย 1 ตัวเลือก' : 'ลบตัวเลือกนี้'}
                              disabled={choices.length <= 1}
                              onClick={() => deleteChoice(ch.id)}
                              style={{
                                width: 24,
                                height: 22,
                                padding: 0,
                                display: 'grid',
                                placeItems: 'center',
                                color: choices.length <= 1 ? '#64748B' : '#FDA4AF',
                                borderColor: choices.length <= 1 ? undefined : 'rgba(251, 113, 133, 0.4)',
                                background: choices.length <= 1 ? undefined : 'rgba(251, 113, 133, 0.12)',
                              }}
                            >
                              <Trash2 size={11} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', flexShrink: 0 }} />

              {/* จุด Crewpoint บนฉากนี้ */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#A7F3D0' }}>
                    จุดบนฉากนี้ ({crewpoints.length})
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      const blank = createBlankDraft();
                      setEditMode('new');
                      setDraft(blank);
                      setSelectedChoiceId(blank.choices[0].id);
                      resetSim();
                    }}
                    style={{ minHeight: 24, padding: '1px 7px', fontSize: '0.66rem', flexShrink: 0 }}
                  >
                    + สร้างใหม่
                  </button>
                </div>

                {crewpoints.length === 0 ? (
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    ยังไม่มีประกายแสงบนฉากนี้
                  </div>
                ) : (
                  crewpoints.map((cp) => {
                    const th = getCrewpointSparkleTheme(cp.sparkleTheme);
                    const isEditing = editMode === 'scene' && draft.id === cp.id;
                    return (
                      <div
                        key={cp.id}
                        style={{
                          width: '100%',
                          minWidth: 0,
                          boxSizing: 'border-box',
                          padding: '6px 8px',
                          borderRadius: 9,
                          background: isEditing ? 'rgba(167, 243, 208, 0.14)' : 'rgba(15, 20, 34, 0.6)',
                          border: `1px solid ${isEditing ? '#A7F3D0' : 'rgba(255,255,255,0.08)'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 6,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const next = normalizeDraftFromSource(cp, 'scene');
                            setEditMode('scene');
                            setDraft(next);
                            setSelectedChoiceId(next.choices[0]?.id || '');
                            resetSim();
                            if (isCompact) setCompactPane('editor');
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            textAlign: 'left',
                            flex: '1 1 0%',
                            minWidth: 0,
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            color: '#FFFFFF',
                            fontSize: '0.74rem',
                            fontWeight: 600,
                          }}
                        >
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: th.primary, flexShrink: 0 }} />
                          <span style={{ display: 'block', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{cp.title}</span>
                        </button>

                        <div style={{ display: 'inline-flex', gap: 3, flexShrink: 0 }}>
                          <button type="button" className="btn-ghost" title={cp.visible ? 'ซ่อนจากผู้เล่น' : 'เปิดให้ผู้เล่นเห็น'} onClick={() => socketActions.toggleCrewpointVisible(roomCode, cp.id, !cp.visible)} style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: cp.visible ? '#A7F3D0' : '#94A3B8' }}>
                            {cp.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                          </button>
                          <button type="button" className="btn-ghost" title="ลบจุดนี้" onClick={() => socketActions.deleteCrewpoint(roomCode, cp.id)} style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF', borderColor: 'rgba(251, 113, 133, 0.35)' }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              <div style={{ height: 1, background: 'rgba(255,255,255,0.08)', flexShrink: 0 }} />

              {/* คลังแม่แบบ */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0, width: '100%' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#FDE68A' }}>
                    คลังแม่แบบ ({templates.length})
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => socketActions.seedCrewpointTemplates(roomCode)}
                    style={{ minHeight: 24, padding: '1px 7px', fontSize: '0.66rem', color: '#FDE68A', borderColor: 'rgba(253, 230, 138, 0.45)', flexShrink: 0 }}
                  >
                    + โหลดตัวอย่าง
                  </button>
                </div>

                {templates.length === 0 ? (
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    กด "+ โหลดตัวอย่าง" เพื่อโหลดโฟลว์ก้อนหินซ่อนอัญมณีและหีบกับดักมาดูเป็นต้นแบบได้
                  </div>
                ) : (
                  templates.map((tpl) => {
                    const th = getCrewpointSparkleTheme(tpl.sparkleTheme);
                    const isEditing = editMode === 'template' && draft.templateId === tpl.templateId;
                    return (
                      <div
                        key={tpl.templateId}
                        style={{
                          width: '100%',
                          minWidth: 0,
                          boxSizing: 'border-box',
                          padding: '6px 8px',
                          borderRadius: 9,
                          background: isEditing ? 'rgba(253, 230, 138, 0.14)' : 'rgba(15, 20, 34, 0.6)',
                          border: `1px solid ${isEditing ? '#FDE68A' : 'rgba(255,255,255,0.08)'}`,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: 5,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            const next = normalizeDraftFromSource(tpl, 'template');
                            setEditMode('template');
                            setDraft(next);
                            setSelectedChoiceId(next.choices[0]?.id || '');
                            resetSim();
                            if (isCompact) setCompactPane('editor');
                          }}
                          style={{
                            background: 'none',
                            border: 'none',
                            padding: 0,
                            cursor: 'pointer',
                            textAlign: 'left',
                            flex: '1 1 0%',
                            minWidth: 0,
                            overflow: 'hidden',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            color: '#E2E8F0',
                            fontSize: '0.73rem',
                          }}
                        >
                          <span style={{ width: 8, height: 8, borderRadius: '50%', background: th.primary, flexShrink: 0 }} />
                          <span style={{ display: 'block', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{tpl.title}</span>
                        </button>

                        <div style={{ display: 'inline-flex', gap: 3, flexShrink: 0 }}>
                          <button type="button" className="btn-ghost" title="ปักแม่แบบนี้ลงแมพ" onClick={() => startPlacing({ templateId: tpl.templateId, title: tpl.title })} style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FDE68A' }}>
                            <MapPin size={12} />
                          </button>
                          <button type="button" className="btn-ghost" title="ลบแม่แบบ" onClick={() => socketActions.deleteCrewpointTemplate(roomCode, tpl.templateId)} style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF', borderColor: 'rgba(251, 113, 133, 0.35)' }}>
                            <Trash2 size={12} />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )
        )}

        {/* ---------- คอลัมน์กลาง: Accordion ตั้งค่าจุด + 3 Sub-Tabs ตั้งค่าตัวเลือก ---------- */}
        {showMiddlePane && (
          <div
            style={{
              minWidth: 0,
              overflowX: 'hidden',
              overflowY: 'auto',
              position: 'relative',
              zIndex: 1,
              boxSizing: 'border-box',
              padding: '14px 18px',
              display: 'grid',
              gridTemplateColumns: 'minmax(0, 1fr)',
              gap: 13,
              alignContent: 'start',
            }}
          >
            {/* Accordion ตั้งค่าพื้นฐานของ Crewpoint (พับเก็บได้เพื่อขยายพื้นที่ตั้งค่าตัวเลือก) */}
            <div
              style={{
                borderRadius: 14,
                background: 'rgba(16, 21, 36, 0.84)',
                border: '1px solid rgba(255, 255, 255, 0.1)',
                overflow: 'hidden',
              }}
            >
              <button
                type="button"
                onClick={() => setPointMetaExpanded((v) => !v)}
                style={{
                  width: '100%',
                  padding: '10px 14px',
                  background: 'rgba(255, 255, 255, 0.03)',
                  border: 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  color: '#FFFFFF',
                  fontFamily: 'var(--font-body)',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <Sparkles size={14} color="#FFFFFF" />
                  <strong style={{ fontSize: '0.84rem' }}>ตั้งค่าจุด: {draft.title || 'จุดประกายแสง'}</strong>
                  <span style={{ fontSize: '0.68rem', color: theme.primary }}>
                    · ธีม{theme.label.split(' ')[0]} · ขนาด {CREWPOINT_SPARKLE_SCALES.find((s) => s.id === draft.sparkleScale)?.label || 'กลาง'}
                  </span>
                </div>
                {pointMetaExpanded ? <ChevronUp size={15} color="#94A3B8" /> : <ChevronDown size={15} color="#94A3B8" />}
              </button>

              {pointMetaExpanded && (
                <div style={{ padding: '12px 14px', borderTop: '1px solid rgba(255,255,255,0.08)', display: 'grid', gap: 10 }}>
                  <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) 118px 118px', gap: 8 }}>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>ชื่อจุด Crewpoint</label>
                      <input
                        className="input-cozy"
                        value={draft.title}
                        onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                        placeholder="เช่น ก้อนหินแตกร้าวส่องประกาย"
                        style={{ padding: '7px 10px', fontSize: '0.82rem', fontWeight: 700 }}
                      />
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>ระยะเข้าถึง (0=ทั้งแมพ)</label>
                      <input
                        type="number"
                        min={0}
                        max={20}
                        className="input-cozy"
                        value={draft.interactionRangeFt}
                        onChange={(e) => setDraft((p) => ({ ...p, interactionRangeFt: Number(e.target.value || 0) }))}
                        style={{ padding: '7px 10px', fontSize: '0.8rem' }}
                      />
                    </div>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>การมองเห็นผู้เล่น</label>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setDraft((p) => ({ ...p, visible: !p.visible }))}
                        style={{
                          minHeight: 34,
                          fontSize: '0.74rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
                          color: draft.visible ? '#A7F3D0' : '#FECDD3',
                          borderColor: draft.visible ? 'rgba(167, 243, 208, 0.45)' : 'rgba(254, 205, 211, 0.45)',
                        }}
                      >
                        {draft.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                        <span>{draft.visible ? 'เปิดแสดง' : 'ซ่อนไว้'}</span>
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gap: 4 }}>
                    <label style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>คำบรรยายฉากเริ่มต้น (แสดงด้านบนเมื่อผู้เล่นคลิกประกายแสง)</label>
                    <textarea
                      className="input-cozy"
                      rows={2}
                      value={draft.sceneText}
                      onChange={(e) => setDraft((p) => ({ ...p, sceneText: e.target.value }))}
                      style={{ padding: '7px 10px', fontSize: '0.79rem' }}
                    />
                  </div>

                  {/* แถบเลือกขนาดประกายแสง (เล็ก/กลาง/ใหญ่) + ธีมสีการ์ดพาสเทล */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>ขนาดประกายแสงขาว:</span>
                      {CREWPOINT_SPARKLE_SCALES.map((sc) => {
                        const active = (draft.sparkleScale || 'md') === sc.id;
                        return (
                          <button
                            key={sc.id}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setDraft((p) => ({ ...p, sparkleScale: sc.id }))}
                            title={sc.desc}
                            style={{
                              minHeight: 26,
                              padding: '2px 9px',
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              color: active ? '#FFFFFF' : '#CBD5E1',
                              borderColor: active ? '#FFFFFF' : 'rgba(255,255,255,0.18)',
                              background: active ? 'rgba(255,255,255,0.16)' : 'transparent',
                            }}
                          >
                            {sc.label}
                          </button>
                        );
                      })}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>ธีมสีหน้าต่าง:</span>
                      {CREWPOINT_SPARKLE_LIST.map((sp) => {
                        const active = draft.sparkleTheme === sp.id;
                        return (
                          <button
                            key={sp.id}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setDraft((p) => ({ ...p, sparkleTheme: sp.id }))}
                            style={{
                              minHeight: 26,
                              padding: '2px 8px',
                              fontSize: '0.67rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              color: active ? '#FFFFFF' : sp.primary,
                              borderColor: active ? sp.primary : `${sp.primary}44`,
                              background: active ? sp.ambientTop : 'transparent',
                            }}
                          >
                            <span style={{ width: 8, height: 8, borderRadius: '50%', background: sp.primary }} />
                            <span>{sp.label.split(' ')[0]}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.71rem', color: '#CBD5E1', cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.autoHideWhenExhausted)}
                      onChange={(e) => setDraft((p) => ({ ...p, autoHideWhenExhausted: e.target.checked }))}
                    />
                    <span>ซ่อนประกายแสงอัตโนมัติเมื่อทำตัวเลือกส่วนรวมครบหมดแล้ว</span>
                  </label>
                </div>
              )}
            </div>

            {/* การ์ดตั้งค่าตัวเลือกที่เลือกอยู่ (แยกเป็น 3 Sub-Tabs ลดการเลื่อนยาว) */}
            {activeChoice && (
              <div
                style={{
                  borderRadius: 14,
                  background: 'rgba(16, 21, 36, 0.88)',
                  border: `1.5px solid ${theme.pastelBorder}`,
                  overflow: 'hidden',
                  display: 'grid',
                }}
              >
                {/* หัวการ์ด + แถบ 3 Sub-Tabs */}
                <div
                  style={{
                    padding: '11px 14px 10px',
                    background: `linear-gradient(180deg, ${theme.ambientTop}, rgba(12, 16, 30, 0.5))`,
                    borderBottom: '1px solid rgba(255, 255, 255, 0.09)',
                    display: 'grid',
                    gap: 9,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.9rem', color: '#FFFFFF' }}>
                      ตัวเลือก #{activeChoiceIdx + 1}: {activeChoice.label}
                    </strong>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: '#EDE9FE', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={Boolean(activeChoice.hiddenByDefault)}
                          onChange={(e) => updateChoice(activeChoice.id, { hiddenByDefault: e.target.checked })}
                        />
                        <span>ซ่อนไว้ก่อน (รอปลดล็อกจากข้ออื่น)</span>
                      </label>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={choices.length <= 1}
                        onClick={() => deleteChoice(activeChoice.id)}
                        style={{
                          minHeight: 26,
                          padding: '2px 9px',
                          fontSize: '0.7rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          color: choices.length <= 1 ? '#64748B' : '#FDA4AF',
                          borderColor: choices.length <= 1 ? undefined : 'rgba(251, 113, 133, 0.45)',
                          background: choices.length <= 1 ? undefined : 'rgba(251, 113, 133, 0.12)',
                        }}
                      >
                        <Trash2 size={12} /> ลบข้อนี้
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {[
                      { id: 'general', label: '1. ข้อมูลทั่วไป & เงื่อนไขไอเทม', color: '#FDE68A' },
                      { id: 'narrative', label: activeChoice.actionType === 'dice' ? '2. คำบรรยาย / บทพูด NPC & 4 DC' : '2. คำบรรยาย / บทพูด NPC', color: '#BAE6FD' },
                      { id: 'rewards', label: '3. ของรางวัล & World Hooks', color: '#A7F3D0' },
                    ].map((st) => {
                      const active = choiceSubTab === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          className="btn-ghost"
                          onClick={() => setChoiceSubTab(st.id)}
                          style={{
                            minHeight: 33,
                            padding: '4px 8px',
                            fontSize: '0.73rem',
                            fontWeight: 800,
                            color: active ? '#FFFFFF' : '#CBD5E1',
                            borderColor: active ? st.color : 'rgba(255,255,255,0.12)',
                            background: active ? `${st.color}26` : 'rgba(10, 14, 24, 0.5)',
                          }}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* เนื้อหาของแต่ละ Sub-Tab */}
                <div style={{ padding: 14, display: 'grid', gap: 12 }}>
                  {choiceSubTab === 'general' && (
                    <>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div style={{ display: 'grid', gap: 4 }}>
                          <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ชื่อปุ่มตัวเลือก</label>
                          <input
                            className="input-cozy"
                            value={activeChoice.label}
                            onChange={(e) => updateChoice(activeChoice.id, { label: e.target.value })}
                            placeholder="เช่น ใช้ค้อนทุบหิน / ตรวจสอบ / หยิบ"
                            style={{ padding: '7px 10px', fontSize: '0.83rem', fontWeight: 700 }}
                          />
                        </div>
                        <div style={{ display: 'grid', gap: 4 }}>
                          <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>สิทธิ์การกดและการขีดฆ่า</label>
                          <select
                            className="input-cozy"
                            value={activeChoice.scope}
                            onChange={(e) => updateChoice(activeChoice.id, { scope: e.target.value })}
                            style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                          >
                            {CREWPOINT_CHOICE_SCOPES.map((sc) => (
                              <option key={sc.id} value={sc.id}>{sc.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>

                      <div style={{ display: 'grid', gap: 4 }}>
                        <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>คำอธิบายสั้นๆ ใต้ชื่อตัวเลือก (ไม่บังคับ)</label>
                        <input
                          className="input-cozy"
                          value={activeChoice.description || ''}
                          onChange={(e) => updateChoice(activeChoice.id, { description: e.target.value })}
                          placeholder="เช่น ออกแรงทุบก้อนหินเพื่อดูสิ่งที่อยู่ด้านใน..."
                          style={{ padding: '7px 10px', fontSize: '0.79rem' }}
                        />
                      </div>

                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                        <div style={{ display: 'grid', gap: 4 }}>
                          <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>รูปแบบการทำงาน</label>
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => updateChoice(activeChoice.id, { actionType: 'plain' })}
                              style={{
                                minHeight: 35,
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 5,
                                color: activeChoice.actionType === 'plain' ? '#FFFFFF' : '#94A3B8',
                                borderColor: activeChoice.actionType === 'plain' ? '#A7F3D0' : 'rgba(255,255,255,0.12)',
                                background: activeChoice.actionType === 'plain' ? 'rgba(167, 243, 208, 0.2)' : 'transparent',
                              }}
                            >
                              <Zap size={13} /> ทำทันที (เปล่าๆ)
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => updateChoice(activeChoice.id, { actionType: 'dice' })}
                              style={{
                                minHeight: 35,
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 5,
                                color: activeChoice.actionType === 'dice' ? '#FFFFFF' : '#94A3B8',
                                borderColor: activeChoice.actionType === 'dice' ? '#DDD6FE' : 'rgba(255,255,255,0.12)',
                                background: activeChoice.actionType === 'dice' ? 'rgba(221, 214, 254, 0.2)' : 'transparent',
                              }}
                            >
                              <Dices size={13} /> พ่วงทอยลูกเต๋า
                            </button>
                          </div>
                        </div>

                        {activeChoice.actionType === 'dice' && (
                          <div style={{ display: 'grid', gap: 4 }}>
                            <label style={{ fontSize: '0.72rem', color: '#EDE9FE' }}>ทักษะ / ค่าพลังที่ต้องทอย</label>
                            <select
                              className="input-cozy"
                              value={activeChoice.skillId || 'investigation'}
                              onChange={(e) => updateChoice(activeChoice.id, { skillId: e.target.value })}
                              style={{ padding: '7px 10px', fontSize: '0.78rem' }}
                            >
                              <optgroup label="ค่าพลังหลัก 6 ด้าน">
                                {STAT_KEYS.map((k) => (
                                  <option key={k} value={k}>
                                    {k} — {ABILITY_META[k].th}
                                  </option>
                                ))}
                              </optgroup>
                              <optgroup label="ทักษะพิเศษ 18 รายการ">
                                {SKILLS_18.map((sk) => (
                                  <option key={sk.id} value={sk.id}>
                                    {sk.name} — {sk.th} ({sk.stat})
                                  </option>
                                ))}
                              </optgroup>
                            </select>
                          </div>
                        )}
                      </div>

                      {/* เงื่อนไขไอเทมบังคับในกระเป๋า */}
                      <div
                        style={{
                          padding: 11,
                          borderRadius: 11,
                          background: 'rgba(253, 230, 138, 0.07)',
                          border: '1px solid rgba(253, 230, 138, 0.28)',
                          display: 'grid',
                          gap: 8,
                        }}
                      >
                        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <Backpack size={13} /> เงื่อนไขไอเทมบังคับในกระเป๋า (ไม่บังคับ — เว้นว่างได้)
                        </span>
                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 6 }}>
                          <select
                            className="input-cozy"
                            value={activeChoice.itemRequirement?.templateId || ''}
                            onChange={(e) => {
                              const tpl = itemTemplates.find((t) => t.templateId === e.target.value);
                              updateChoice(activeChoice.id, {
                                itemRequirement: {
                                  ...activeChoice.itemRequirement,
                                  templateId: tpl ? tpl.templateId : '',
                                  itemName: tpl ? tpl.name : activeChoice.itemRequirement?.itemName || '',
                                },
                              });
                            }}
                            style={{ padding: '6px 8px', fontSize: '0.73rem' }}
                          >
                            <option value="">-- จากคลังไอเทม --</option>
                            {itemTemplates.map((tpl) => (
                              <option key={tpl.templateId} value={tpl.templateId}>{tpl.name}</option>
                            ))}
                          </select>
                          <input
                            className="input-cozy"
                            placeholder="หรือชื่อไอเทม (เช่น ค้อนเหล็ก)"
                            value={activeChoice.itemRequirement?.itemName || ''}
                            onChange={(e) =>
                              updateChoice(activeChoice.id, {
                                itemRequirement: { ...activeChoice.itemRequirement, itemName: e.target.value },
                              })
                            }
                            style={{ padding: '6px 8px', fontSize: '0.74rem' }}
                          />
                          <input
                            type="number"
                            min={1}
                            max={99}
                            className="input-cozy"
                            value={activeChoice.itemRequirement?.qty || 1}
                            onChange={(e) =>
                              updateChoice(activeChoice.id, {
                                itemRequirement: { ...activeChoice.itemRequirement, qty: Number(e.target.value || 1) },
                              })
                            }
                            style={{ padding: '6px 8px', fontSize: '0.74rem', textAlign: 'center' }}
                          />
                          <select
                            className="input-cozy"
                            value={activeChoice.itemRequirement?.mode || 'keep'}
                            onChange={(e) =>
                              updateChoice(activeChoice.id, {
                                itemRequirement: { ...activeChoice.itemRequirement, mode: e.target.value },
                              })
                            }
                            style={{ padding: '6px 8px', fontSize: '0.72rem' }}
                          >
                            {ITEM_REQUIREMENT_MODES.map((m) => (
                              <option key={m.id} value={m.id}>{m.label}</option>
                            ))}
                          </select>
                        </div>
                      </div>
                    </>
                  )}

                  {choiceSubTab === 'narrative' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {renderTierSelectorBar(activeChoice)}
                      {activeChoice.actionType === 'plain' ? (
                        <NarrativeSubPanel
                          outcome={activeChoice.plainOutcome}
                          onChange={(nextOut) => updateChoice(activeChoice.id, { plainOutcome: nextOut })}
                          accentColor="#A7F3D0"
                        />
                      ) : (
                        <NarrativeSubPanel
                          outcome={activeChoice.diceOutcomes?.[activeTierKey]}
                          onChange={(nextOut) =>
                            updateChoice(activeChoice.id, {
                              diceOutcomes: { ...(activeChoice.diceOutcomes || {}), [activeTierKey]: nextOut },
                            })
                          }
                          accentColor={TIER_TABS.find((t) => t.key === activeTierKey)?.color || '#BAE6FD'}
                        />
                      )}
                    </div>
                  )}

                  {choiceSubTab === 'rewards' && (
                    <div style={{ display: 'grid', gap: 10 }}>
                      {renderTierSelectorBar(activeChoice)}
                      {activeChoice.actionType === 'plain' ? (
                        <RewardsAndHooksSubPanel
                          outcome={activeChoice.plainOutcome}
                          onChange={(nextOut) => updateChoice(activeChoice.id, { plainOutcome: nextOut })}
                          allChoices={choices}
                          currentChoiceId={activeChoice.id}
                          itemTemplates={itemTemplates}
                          sceneDoors={sceneDoors}
                          sceneCrewpoints={crewpoints}
                          allTemplates={templates}
                          editingSceneCpId={draft.id}
                          editingTemplateId={draft.templateId}
                          accentColor="#A7F3D0"
                        />
                      ) : (
                        <RewardsAndHooksSubPanel
                          outcome={activeChoice.diceOutcomes?.[activeTierKey]}
                          onChange={(nextOut) =>
                            updateChoice(activeChoice.id, {
                              diceOutcomes: { ...(activeChoice.diceOutcomes || {}), [activeTierKey]: nextOut },
                            })
                          }
                          allChoices={choices}
                          currentChoiceId={activeChoice.id}
                          itemTemplates={itemTemplates}
                          sceneDoors={sceneDoors}
                          sceneCrewpoints={crewpoints}
                          allTemplates={templates}
                          editingSceneCpId={draft.id}
                          editingTemplateId={draft.templateId}
                          accentColor={TIER_TABS.find((t) => t.key === activeTierKey)?.color || '#A7F3D0'}
                        />
                      )}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ---------- คอลัมน์ขวา: Visual Flow Tree แบบแบ่งชั้น + Orphan Warning + Live Simulator ---------- */}
        {showRightPane && (
          !isCompact && rightCollapsed ? (
            <div
              style={{
                borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(11, 15, 28, 0.85)',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                paddingTop: 12,
                gap: 10,
              }}
            >
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setRightCollapsed(false)}
                title="กางแถบขวา (Flow Tree & Simulator)"
                style={{ width: 30, height: 30, padding: 0, display: 'grid', placeItems: 'center', color: theme.primary }}
              >
                <ChevronLeft size={15} />
              </button>
              <span
                style={{
                  writingMode: 'vertical-rl',
                  fontSize: '0.68rem',
                  color: 'var(--text-muted)',
                  letterSpacing: '0.08em',
                }}
              >
                โฟลว์ &amp; จำลอง
              </span>
            </div>
          ) : (
            <div
              style={{
                borderLeft: isCompact ? 'none' : '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(11, 15, 28, 0.92)',
                minWidth: 0,
                position: 'relative',
                zIndex: 3,
                display: 'flex',
                flexDirection: 'column',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  flexShrink: 0,
                  padding: '10px 12px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                  display: 'grid',
                  gridTemplateColumns: '1fr 1fr',
                  gap: 6,
                }}
              >
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setRightTab('flow')}
                  style={{
                    minHeight: 32,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    color: rightTab === 'flow' ? '#FFFFFF' : '#94A3B8',
                    borderColor: rightTab === 'flow' ? theme.pastelBorder : 'rgba(255,255,255,0.12)',
                    background: rightTab === 'flow' ? theme.ambientTop : 'transparent',
                  }}
                >
                  <GitBranch size={13} /> แผนผังโฟลว์
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setRightTab('sim')}
                  style={{
                    minHeight: 32,
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    color: rightTab === 'sim' ? '#FFFFFF' : '#94A3B8',
                    borderColor: rightTab === 'sim' ? 'rgba(167, 243, 208, 0.55)' : 'rgba(255,255,255,0.12)',
                    background: rightTab === 'sim' ? 'rgba(167, 243, 208, 0.18)' : 'transparent',
                  }}
                >
                  <Play size={13} /> ทดลองกดจำลอง
                </button>
              </div>

              <div style={{ flex: 1, minHeight: 0, minWidth: 0, overflowX: 'hidden', overflowY: 'auto', boxSizing: 'border-box', padding: 12, display: 'flex', flexDirection: 'column', gap: 12 }}>
                {rightTab === 'flow' ? (
                  <>
                    {/* แจ้งเตือน Orphan Warning เมื่อมีตัวเลือกซ่อนที่ยังไม่มีข้อไหนปลดล็อก */}
                    {flowTree.orphans.length > 0 && (
                      <div
                        style={{
                          padding: 10,
                          borderRadius: 11,
                          background: 'rgba(254, 205, 211, 0.12)',
                          border: '1px solid rgba(254, 205, 211, 0.5)',
                          display: 'grid',
                          gap: 6,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.75rem', fontWeight: 800, color: '#FFE4E6' }}>
                          <AlertTriangle size={14} color="#FDA4AF" /> ตัวเลือกที่ยังเข้าไม่ถึง ({flowTree.orphans.length})
                        </div>
                        <div style={{ fontSize: '0.69rem', color: '#FECDD3', lineHeight: 1.42 }}>
                          ตัวเลือกด้านล่างติ๊ก "ซ่อนไว้ก่อน" แต่ยังไม่มีข้อไหนเชื่อมปลดล็อกมาหา:
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                          {flowTree.orphans.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                setSelectedChoiceId(o.id);
                                if (isCompact) setCompactPane('editor');
                              }}
                              style={{ minHeight: 24, padding: '2px 8px', fontSize: '0.68rem', color: '#FFFFFF', borderColor: 'rgba(254, 205, 211, 0.55)' }}
                            >
                              {o.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* แสดง Visual Flow Tree แยกชั้น ขั้นที่ 1 -> ขั้นที่ 2 -> ขั้นที่ 3 */}
                    {flowTree.layers.map((layerObj, layerIdx) => (
                      <div key={layerObj.depth} style={{ display: 'grid', gap: 7 }}>
                        {layerIdx > 0 && (
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6, opacity: 0.75 }}>
                            <div style={{ height: 1, flex: 1, background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.22))' }} />
                            <ArrowDown size={13} color={theme.primary} />
                            <div style={{ height: 1, flex: 1, background: 'linear-gradient(90deg, rgba(255,255,255,0.22), transparent)' }} />
                          </div>
                        )}

                        <div style={{ fontSize: '0.69rem', fontWeight: 800, color: layerObj.depth === 0 ? '#A7F3D0' : '#DDD6FE', letterSpacing: '0.03em' }}>
                          {layerObj.depth === 0
                            ? 'ขั้นที่ 1 · จุดเริ่มต้น (แสดงทันที)'
                            : `ขั้นที่ ${layerObj.depth + 1} · ปลดล็อกต่อเนื่อง`}
                        </div>

                        {layerObj.items.map((ch) => {
                          const isSelected = activeChoice?.id === ch.id;
                          const incoming = flowTree.incomingById.get(ch.id) || [];
                          const outgoing = flowTree.outgoingById.get(ch.id) || [];
                          const rewardBadges = [];
                          const checkOut = (out) => {
                            if (!out) return;
                            for (const it of out.grantItems || []) rewardBadges.push(`🎒 ${it.name}×${it.qty || 1}`);
                            if (Number(out.grantGold || 0) !== 0) rewardBadges.push(`🪙 ${out.grantGold > 0 ? `+${out.grantGold}` : out.grantGold}`);
                            if (out.hpDice) rewardBadges.push(`❤ ${out.hpDice}`);
                            if (out.openDoorId) rewardBadges.push('🚪 เปิดประตู');
                            if (out.revealCrewpointId) rewardBadges.push('✨ เปิดจุดลับ');
                            if (String(out.gmScript || '').trim()) rewardBadges.push('🎙️ บทพูด GM');
                            for (const cu of out.crossUnlocks || []) {
                              rewardBadges.push(`🔗 ข้ามกล่อง: ${cu.crewpointTitle || cu.crewpointId} → ${cu.choiceLabel || cu.choiceId}`);
                            }
                          };
                          if (ch.actionType === 'plain') checkOut(ch.plainOutcome);
                          else TIER_TABS.forEach((t) => checkOut(ch.diceOutcomes?.[t.key]));

                          return (
                            <div
                              key={ch.id}
                              onClick={() => {
                                setSelectedChoiceId(ch.id);
                                if (isCompact) setCompactPane('editor');
                              }}
                              style={{
                                padding: '9px 11px',
                                borderRadius: 11,
                                cursor: 'pointer',
                                background: isSelected ? theme.ambientTop : 'rgba(15, 20, 34, 0.82)',
                                border: `1.25px solid ${isSelected ? theme.primary : 'rgba(255,255,255,0.12)'}`,
                                borderLeft: `3.5px solid ${layerObj.depth === 0 ? '#A7F3D0' : '#DDD6FE'}`,
                                display: 'grid',
                                gap: 6,
                              }}
                            >
                              {/* ปลดล็อกข้ามมาจากกล่องอื่น */}
                              {(externalCrossSources.get(ch.id) || []).length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  {externalCrossSources.get(ch.id).map((srcTxt, i) => (
                                    <span
                                      key={i}
                                      style={{
                                        fontSize: '0.61rem',
                                        fontWeight: 700,
                                        padding: '1px 6px',
                                        borderRadius: 6,
                                        color: '#BAE6FD',
                                        background: 'rgba(56, 189, 248, 0.16)',
                                        border: '1px solid rgba(125, 211, 252, 0.45)',
                                      }}
                                    >
                                      🔗 ปลดล็อกจากกล่อง: {srcTxt}
                                    </span>
                                  ))}
                                </div>
                              )}

                              {/* เส้นเชื่อมขาเข้า (ปลดล็อกมาจากข้อไหน & ระดับ DC ไหน) */}
                              {incoming.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                                  {incoming.map((ed, i) => (
                                    <span
                                      key={i}
                                      style={{
                                        fontSize: '0.61rem',
                                        fontWeight: 700,
                                        padding: '1px 6px',
                                        borderRadius: 6,
                                        color: ed.color,
                                        background: `${ed.color}1C`,
                                        border: `1px solid ${ed.color}55`,
                                      }}
                                    >
                                      ↳ จาก "{ed.fromLabel}" ({ed.label})
                                    </span>
                                  ))}
                                </div>
                              )}

                              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                                <strong style={{ fontSize: '0.8rem', color: '#FFFFFF' }}>{ch.label}</strong>
                                <span style={{ fontSize: '0.62rem', color: ch.actionType === 'dice' ? '#BAE6FD' : '#A7F3D0' }}>
                                  {ch.actionType === 'dice' ? `🎲 ${getChoiceSkillMeta(ch.skillId).name}` : '⚡ ทำทันที'}
                                </span>
                              </div>

                              {/* เส้นเชื่อมขาออกแยกสีตามระดับ DC */}
                              {outgoing.length > 0 && (
                                <div style={{ display: 'grid', gap: 3 }}>
                                  {outgoing.map((ed, i) => (
                                    <div
                                      key={i}
                                      style={{
                                        padding: '3px 7px',
                                        borderRadius: 6,
                                        background: 'rgba(8, 11, 20, 0.72)',
                                        borderLeft: `2.5px solid ${ed.color}`,
                                        fontSize: '0.66rem',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: 4,
                                        flexWrap: 'wrap',
                                      }}
                                    >
                                      <span style={{ color: ed.color, fontWeight: 700 }}>{ed.label}</span>
                                      <ArrowRight size={10} color={ed.color} />
                                      <span style={{ color: '#FFFFFF' }}>{ed.toLabel}</span>
                                    </div>
                                  ))}
                                </div>
                              )}

                              {rewardBadges.length > 0 && (
                                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, fontSize: '0.64rem', color: '#CBD5E1' }}>
                                  {[...new Set(rewardBadges)].map((b, i) => (
                                    <span key={i}>{b}</span>
                                  ))}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    ))}
                  </>
                ) : (
                  /* แท็บ Live Simulator */
                  <>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#A7F3D0' }}>
                        มุมมองผู้เล่นจำลอง
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={resetSim}
                        style={{ minHeight: 24, padding: '2px 8px', fontSize: '0.67rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        <RotateCcw size={11} /> รีเซ็ตจำลอง
                      </button>
                    </div>

                    <div
                      style={{
                        padding: 10,
                        borderRadius: 11,
                        background: `linear-gradient(145deg, ${theme.ambientTop}, rgba(15, 20, 35, 0.85))`,
                        border: `1px solid ${theme.pastelBorder}`,
                        fontSize: '0.76rem',
                        color: '#F1F5F9',
                        lineHeight: 1.48,
                      }}
                    >
                      <div style={{ fontWeight: 800, color: '#FFFFFF', marginBottom: 4 }}>{draft.title}</div>
                      {simSceneText || draft.sceneText}
                    </div>

                    {simLastVn ? (
                      <div
                        style={{
                          padding: 11,
                          borderRadius: 11,
                          background: 'rgba(8, 11, 22, 0.94)',
                          border: `1.5px solid ${simLastVn.color}`,
                          display: 'grid',
                          gap: 7,
                        }}
                      >
                        <strong style={{ fontSize: '0.78rem', color: simLastVn.color }}>{simLastVn.title}</strong>
                        {simLastVn.gmScript && (
                          <div style={{ padding: '8px 10px', borderRadius: 9, background: 'rgba(253, 230, 138, 0.12)', border: '1px solid rgba(253, 230, 138, 0.45)', display: 'grid', gap: 4 }}>
                            <span style={{ fontSize: '0.66rem', fontWeight: 800, color: '#FEF08A' }}>
                              🎙️ จอ GM อ่านออกเสียง (ผู้เล่นไม่เห็น){simLastVn.gmSpeakerName ? ` · ${simLastVn.gmSpeakerName}` : ''}
                            </span>
                            <div style={{ fontSize: '0.78rem', color: '#FFFFFF', lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>
                              {simLastVn.gmScript}
                            </div>
                          </div>
                        )}
                        {simLastVn.text ? (
                          <div style={{ fontSize: '0.77rem', color: '#F1F5F9', lineHeight: 1.5 }}>{simLastVn.text}</div>
                        ) : simLastVn.gmScript ? (
                          <div style={{ fontSize: '0.68rem', color: '#94A3B8' }}>(ฝั่งผู้เล่นไม่เด้งกล่อง VN — รอฟัง GM พูด)</div>
                        ) : null}
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.68rem' }}>
                          {(simLastVn.rewards || []).map((it, i) => (
                            <span key={i} style={{ color: '#A7F3D0' }}>🎒 ได้รับ {it.name}×{it.qty || 1}</span>
                          ))}
                          {simLastVn.gold !== 0 && <span style={{ color: '#FDE68A' }}>🪙 {simLastVn.gold > 0 ? `+${simLastVn.gold}` : simLastVn.gold}</span>}
                          {simLastVn.hpDice && <span style={{ color: '#FECDD3' }}>❤ {simLastVn.hpDice}</span>}
                        </div>
                        <button
                          type="button"
                          className="btn-gold"
                          onClick={() => setSimLastVn(null)}
                          style={{ minHeight: 30, fontSize: '0.73rem', fontWeight: 800 }}
                        >
                          ปิดคำบรรยาย (กลับไปดูตัวเลือกต่อ)
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 7 }}>
                        {choices
                          .filter((c) => !c.hiddenByDefault || simUnlockedIds.includes(c.id))
                          .map((c) => {
                            const done = simCompletedIds.includes(c.id);
                            return (
                              <div
                                key={c.id}
                                style={{
                                  padding: '8px 10px',
                                  borderRadius: 10,
                                  background: done ? 'rgba(12, 15, 24, 0.5)' : 'rgba(17, 23, 40, 0.88)',
                                  border: `1px solid ${done ? 'rgba(255,255,255,0.08)' : theme.pastelBorder}`,
                                  opacity: done ? 0.56 : 1,
                                  display: 'grid',
                                  gap: 6,
                                }}
                              >
                                <div
                                  style={{
                                    fontSize: '0.79rem',
                                    fontWeight: 700,
                                    color: done ? '#94A3B8' : '#FFFFFF',
                                    textDecoration: done ? 'line-through' : 'none',
                                  }}
                                >
                                  {c.label}
                                </div>
                                {!done && (
                                  c.actionType === 'plain' ? (
                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() => runSimChoice(c, 'pass')}
                                      style={{ minHeight: 26, fontSize: '0.7rem', color: '#A7F3D0', borderColor: 'rgba(167, 243, 208, 0.45)' }}
                                    >
                                      กดทำทันที
                                    </button>
                                  ) : (
                                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 4 }}>
                                      {TIER_TABS.map((t) => (
                                        <button
                                          key={t.key}
                                          type="button"
                                          className="btn-ghost"
                                          onClick={() => runSimChoice(c, t.key)}
                                          style={{
                                            minHeight: 24,
                                            padding: '2px 4px',
                                            fontSize: '0.62rem',
                                            fontWeight: 700,
                                            color: t.color,
                                            borderColor: `${t.color}55`,
                                          }}
                                        >
                                          {t.short}
                                        </button>
                                      ))}
                                    </div>
                                  )
                                )}
                              </div>
                            );
                          })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )
        )}
      </div>
      {/* ==================== หน้าต่าง Import / Export Script Text ==================== */}
      {importModalOpen && (
        <div
          onClick={(e) => {
            if (e.target === e.currentTarget) setImportModalOpen(false);
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 130,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
            background: 'rgba(5, 8, 18, 0.78)',
            backdropFilter: 'blur(8px)',
          }}
        >
          <div
            className="crewpoint-liquid-glass"
            style={{
              width: 'min(920px, 100%)',
              maxHeight: '90dvh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderRadius: 18,
              border: '1.5px solid rgba(186, 230, 253, 0.45)',
              background: 'linear-gradient(155deg, rgba(17, 25, 44, 0.97), rgba(9, 13, 24, 0.99))',
            }}
          >
            {/* หัวหน้าต่าง Import */}
            <div
              style={{
                flexShrink: 0,
                padding: '12px 16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 10,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
                <FileText size={18} color="#BAE6FD" />
                <div>
                  <strong style={{ fontSize: '0.94rem', color: '#FFFFFF' }}>Import / Export Crewpoint Script</strong>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    วางข้อความ Script ที่สร้างเองหรือให้ AI เขียนกลับมา ระบบจะแปลงเข้าแบบฟอร์มและผูกคลังไอเทมให้อัตโนมัติ
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setImportModalOpen(false)}
                style={{ width: 30, height: 30, padding: 0, display: 'grid', placeItems: 'center' }}
              >
                <X size={16} />
              </button>
            </div>

            {/* แถบปุ่มช่วยคัดลอก Template / โหลดตัวอย่าง / Export */}
            <div
              style={{
                flexShrink: 0,
                padding: '9px 16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(12, 16, 28, 0.72)',
                display: 'flex',
                flexWrap: 'wrap',
                gap: 7,
                alignItems: 'center',
              }}
            >
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  navigator.clipboard?.writeText(CREWPOINT_AI_PROMPT_GUIDE);
                  showToast('คัดลอกคู่มือ + Template พร้อมส่งให้ AI แล้ว!');
                }}
                style={{ minHeight: 30, padding: '4px 11px', fontSize: '0.73rem', fontWeight: 700, color: '#FDE68A', borderColor: 'rgba(253, 230, 138, 0.5)', background: 'rgba(253, 230, 138, 0.12)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Copy size={13} /> คัดลอกคู่มือ + Template ให้ AI
              </button>

              <button
                type="button"
                className="btn-ghost"
                onClick={() => setScriptText(CREWPOINT_AI_SCRIPT_TEMPLATE)}
                style={{ minHeight: 30, padding: '4px 11px', fontSize: '0.73rem', fontWeight: 700, color: '#A7F3D0', borderColor: 'rgba(167, 243, 208, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Sparkles size={13} /> วาง Script ตัวอย่างเต็มรูปแบบ
              </button>

              <button
                type="button"
                className="btn-ghost"
                onClick={() => setScriptText(serializeCrewpointToScript(draft))}
                style={{ minHeight: 30, padding: '4px 11px', fontSize: '0.73rem', fontWeight: 700, color: '#DDD6FE', borderColor: 'rgba(221, 214, 254, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Upload size={13} /> แปลงจุดปัจจุบันเป็น Script
              </button>

              {scriptText && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setScriptText('')}
                  style={{ marginLeft: 'auto', minHeight: 28, padding: '3px 9px', fontSize: '0.7rem', color: '#FECDD3' }}
                >
                  ล้างช่องวาง
                </button>
              )}
            </div>

            {/* พื้นที่วางข้อความ + ผลวิเคราะห์สด */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                padding: '12px 16px',
                display: 'grid',
                gap: 10,
              }}
            >
              <textarea
                className="input-cozy"
                rows={13}
                value={scriptText}
                onChange={(e) => setScriptText(e.target.value)}
                placeholder="วางข้อความ Crewpoint Script ที่นี่... (กด 'วาง Script ตัวอย่างเต็มรูปแบบ' ด้านบนเพื่อดูรูปแบบ หรือกด 'คัดลอกคู่มือ + Template ให้ AI' เพื่อส่งให้ AI สร้างให้)"
                style={{
                  width: '100%',
                  minHeight: 260,
                  padding: '11px 13px',
                  fontSize: '0.8rem',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
                  lineHeight: 1.54,
                  borderColor: 'rgba(186, 230, 253, 0.35)',
                  background: 'rgba(7, 10, 20, 0.85)',
                }}
              />

              {/* กล่องสรุปผลอ่าน Script แบบเรียลไทม์ */}
              {parsedScriptPreview && (
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 11,
                    background: parsedScriptPreview.ok
                      ? 'rgba(167, 243, 208, 0.1)'
                      : 'rgba(254, 205, 211, 0.12)',
                    border: `1px solid ${
                      parsedScriptPreview.ok
                        ? 'rgba(167, 243, 208, 0.45)'
                        : 'rgba(254, 205, 211, 0.55)'
                    }`,
                    display: 'grid',
                    gap: 6,
                    fontSize: '0.75rem',
                  }}
                >
                  {parsedScriptPreview.ok ? (
                    <>
                      <div style={{ fontWeight: 800, color: '#A7F3D0', display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <Check size={14} />
                        <span>
                          อ่านสำเร็จ: "{parsedScriptPreview.crewpoint.title}" · พบ {parsedScriptPreview.crewpoint.choices.length} ตัวเลือก
                        </span>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {parsedScriptPreview.crewpoint.choices.map((c, idx) => (
                          <span
                            key={c.id}
                            style={{
                              padding: '2px 8px',
                              borderRadius: 999,
                              fontSize: '0.67rem',
                              color: '#F1F5F9',
                              background: 'rgba(255, 255, 255, 0.08)',
                              border: '1px solid rgba(255, 255, 255, 0.16)',
                            }}
                          >
                            #{idx + 1} {c.label} ({c.actionType === 'dice' ? `🎲 ${c.skillId}` : '⚡ ทันที'}{c.hiddenByDefault ? ' · ซ่อน' : ''})
                          </span>
                        ))}
                      </div>
                    </>
                  ) : (
                    <div style={{ fontWeight: 700, color: '#FECDD3', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <AlertTriangle size={14} /> {parsedScriptPreview.error}
                    </div>
                  )}

                  {parsedScriptPreview.warnings?.length > 0 && (
                    <div style={{ display: 'grid', gap: 2, color: '#FDE68A', fontSize: '0.7rem' }}>
                      {parsedScriptPreview.warnings.map((w, i) => (
                        <div key={i}>⚠ {w}</div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* ปุ่มยืนยัน Import */}
            <div
              style={{
                flexShrink: 0,
                padding: '10px 16px',
                borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(10, 14, 24, 0.85)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
              }}
            >
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                เมื่อนำเข้าแล้วสามารถตรวจแผนผังโฟลว์และทดลองกดจำลองฝั่งขวาได้ทันที
              </span>
              <div style={{ display: 'inline-flex', gap: 7 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setImportModalOpen(false)}
                  style={{ minHeight: 32, padding: '4px 12px', fontSize: '0.75rem' }}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  disabled={!parsedScriptPreview?.ok}
                  onClick={() => {
                    if (!parsedScriptPreview?.ok) return;
                    const imported = normalizeDraftFromSource(
                      {
                        ...parsedScriptPreview.crewpoint,
                        id: editMode === 'scene' ? draft.id : '',
                        templateId: editMode === 'template' ? draft.templateId : '',
                      },
                      editMode
                    );
                    setDraft(imported);
                    setSelectedChoiceId(imported.choices[0]?.id || '');
                    resetSim();
                    setImportModalOpen(false);
                    showToast(`นำเข้า Script สำเร็จ (${imported.choices.length} ตัวเลือก)!`);
                  }}
                  style={{ minHeight: 32, padding: '4px 15px', fontSize: '0.76rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <Check size={14} /> นำเข้าลงแบบฟอร์ม Studio
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}

export default memo(CrewpointStudioModal);
