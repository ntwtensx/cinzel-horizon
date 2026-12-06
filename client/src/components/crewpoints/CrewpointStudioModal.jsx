import { memo, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  Backpack,
  Check,
  Coins,
  Copy,
  Dices,
  DoorOpen,
  Eye,
  EyeOff,
  GitBranch,
  Heart,
  Lock,
  MapPin,
  Play,
  Plus,
  RotateCcw,
  Save,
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
  DC_TIER_BANDS,
  ITEM_REQUIREMENT_MODES,
  SKILLS_18,
  STAT_KEYS,
  createEmptyCrewpointChoice,
  createEmptyOutcome,
  getChoiceSkillMeta,
  getCrewpointSparkleTheme,
  isOutcomeConfigured,
  resolveCrewpointTierOutcome,
} from '@shared/crewpoints.js';
import { CURRENCY, ITEM_RARITY_LIST } from '@shared/inventory.js';
import { useCrewpointStore } from '../../store/useCrewpointStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const TIER_TABS = [
  { key: 'fail', label: '<10 ล้มเหลว', color: '#FB7185' },
  { key: 'pass', label: '10–13 ขั้นต้น', color: '#4ADE80' },
  { key: 'highPass', label: '14–17 ระดับสูง', color: '#38BDF8' },
  { key: 'exceptional', label: '18+ ยอดเยี่ยม', color: '#FACC15' },
];

function createBlankDraft() {
  return {
    id: '',
    templateId: '',
    title: 'จุดประกายแสงใหม่',
    category: 'สำรวจ',
    sceneText: 'คุณสังเกตเห็นบางสิ่งส่องประกายอยู่เบื้องหน้า',
    sparkleTheme: 'gold',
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

function OutcomeEditor({
  outcome,
  onChange,
  allChoices,
  currentChoiceId,
  itemTemplates,
  sceneDoors,
  sceneCrewpoints,
  editingSceneCpId,
  accentColor = '#FACC15',
}) {
  const [selectedTplId, setSelectedTplId] = useState('');
  const [rewardQty, setRewardQty] = useState(1);
  const [customItemName, setCustomItemName] = useState('');
  const [customRarity, setCustomRarity] = useState('common');

  const otherChoices = allChoices.filter((c) => c.id !== currentChoiceId);
  const otherCrewpoints = (sceneCrewpoints || []).filter((c) => c.id !== editingSceneCpId);
  const grantItems = Array.isArray(outcome?.grantItems) ? outcome.grantItems : [];
  const unlockIds = Array.isArray(outcome?.unlockChoiceIds) ? outcome.unlockChoiceIds : [];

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
        gap: 12,
        padding: 12,
        borderRadius: 12,
        background: 'rgba(10, 14, 26, 0.72)',
        border: `1px solid ${accentColor}44`,
      }}
    >
      {/* 1. ข้อความบรรยาย VN */}
      <div style={{ display: 'grid', gap: 4 }}>
        <label style={{ fontSize: '0.73rem', fontWeight: 700, color: accentColor }}>
          ข้อความคำบรรยายที่จะเด้งขึ้นในกล่อง VN (ใช้ / คั่นแบ่งหน้าได้)
        </label>
        <textarea
          className="input-cozy"
          rows={3}
          placeholder="เช่น หินแตกออกเป็นสองซีก เผยให้เห็นอัญมณีสีฟ้าเรืองแสงอยู่ด้านใน..."
          value={outcome?.narrativeText || ''}
          onChange={(e) => patch({ narrativeText: e.target.value })}
          style={{ padding: '8px 10px', fontSize: '0.8rem', borderColor: `${accentColor}44` }}
        />
      </div>

      {/* 2. แตกแขนงโฟลว์ — ปลดล็อกตัวเลือกข้อไหนต่อ */}
      <div
        style={{
          display: 'grid',
          gap: 7,
          padding: 10,
          borderRadius: 10,
          background: 'rgba(192, 132, 252, 0.08)',
          border: '1px solid rgba(192, 132, 252, 0.28)',
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#E9D5FF', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
            <GitBranch size={13} color="#C084FC" /> ปลดล็อกตัวเลือกขั้นถัดไปเมื่อเกิดผลนี้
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
                    color: checked ? '#FFFBEB' : '#CBD5E1',
                    borderColor: checked ? '#C084FC' : 'rgba(255,255,255,0.14)',
                    background: checked ? 'rgba(192, 132, 252, 0.26)' : 'rgba(12, 16, 28, 0.6)',
                  }}
                >
                  {checked ? <Check size={12} color="#E9D5FF" /> : <Unlock size={11} color="#94A3B8" />}
                  <span>{c.label}</span>
                  {c.hiddenByDefault && (
                    <span style={{ fontSize: '0.62rem', color: '#FDE68A' }}>(ซ่อนอยู่)</span>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* 3. รางวัลไอเทมจริงเข้าระบบกระเป๋า */}
      <div
        style={{
          display: 'grid',
          gap: 7,
          padding: 10,
          borderRadius: 10,
          background: 'rgba(52, 211, 153, 0.07)',
          border: '1px solid rgba(52, 211, 153, 0.28)',
        }}
      >
        <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#A7F3D0', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
          <Backpack size={13} color="#34D399" /> มอบไอเทมเข้ากระเป๋าจริง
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
                  color: it.color || '#A7F3D0',
                  borderColor: `${it.color || '#34D399'}66`,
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
                  style={{ background: 'none', border: 'none', color: '#FDA4AF', cursor: 'pointer', padding: 0, display: 'grid' }}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* เลือกจากคลังไอเทมจริงของห้อง */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 64px auto', gap: 6 }}>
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
            style={{ minHeight: 32, padding: '4px 10px', fontSize: '0.73rem', color: '#6EE7B7', borderColor: 'rgba(52, 211, 153, 0.5)' }}
          >
            + เพิ่มจากคลัง
          </button>
        </div>

        {/* หรือพิมพ์ไอเทมด่วน */}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 110px auto', gap: 6 }}>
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

      {/* 4. เงิน Cincoin + เอฟเฟกต์ HP */}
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
          <label style={{ fontSize: '0.71rem', color: '#FDA4AF', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            <Heart size={12} /> เอฟเฟกต์ HP (เช่น -1d6 กับดัก หรือ +1d8 ฮีล)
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

      {/* 5. World Hooks: เปลี่ยนคำบรรยายจุด + เปิดประตู + ปลดซ่อน Crewpoint ลับ */}
      <div style={{ display: 'grid', gap: 8 }}>
        <div style={{ display: 'grid', gap: 4 }}>
          <label style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
            เปลี่ยนคำบรรยายหลักของจุดนี้หลังเกิดผล (เว้นว่าง = คงข้อความเดิม)
          </label>
          <input
            className="input-cozy"
            placeholder="เช่น เศษหินแตกกระจาย เผยให้เห็นอัญมณีอยู่ด้านใน..."
            value={outcome?.nextSceneText || ''}
            onChange={(e) => patch({ nextSceneText: e.target.value })}
            style={{ padding: '6px 9px', fontSize: '0.76rem' }}
          />
        </div>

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

  const [editMode, setEditMode] = useState('new'); // 'new' | 'template' | 'scene'
  const [draft, setDraft] = useState(() => createBlankDraft());
  const [selectedChoiceId, setSelectedChoiceId] = useState('');
  const [activeTierKey, setActiveTierKey] = useState('pass');
  const [rightTab, setRightTab] = useState('flow'); // 'flow' | 'sim'
  const [saveToast, setSaveToast] = useState('');

  // สถานะสำหรับ Live Simulator ฝั่งขวา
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

  // โหลดข้อมูลเข้า Draft เมื่อเปิด Studio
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

  const showToast = (msg) => {
    setSaveToast(msg);
    setTimeout(() => setSaveToast(''), 2400);
  };

  if (typeof document === 'undefined' || !studioOpen) return null;

  const choices = draft.choices || [];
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
    socketActions.saveCrewpointTemplate(roomCode, {
      ...draft,
      templateId: draft.templateId || `cp_tpl_${Date.now().toString(36)}`,
    });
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
    let badge = ch.label;
    let badgeColor = theme.primary;
    let passed = true;

    if (ch.actionType === 'dice') {
      const tierMap = {
        fail: { tier: 'fail', label: 'ล้มเหลว (<10)', passed: false, color: '#FB7185' },
        pass: { tier: 'pass', label: 'สำเร็จขั้นต้น (10–13)', passed: true, color: '#4ADE80' },
        highPass: { tier: 'highPass', label: 'สำเร็จระดับสูง (14–17)', passed: true, color: '#38BDF8' },
        exceptional: { tier: 'exceptional', label: 'สำเร็จยอดเยี่ยม (18+)', passed: true, color: '#FACC15' },
      };
      const tInfo = tierMap[simTierKey] || tierMap.pass;
      const res = resolveCrewpointTierOutcome(ch.diceOutcomes || {}, tInfo);
      outcome = res.outcome;
      badge = tInfo.label;
      badgeColor = tInfo.color;
      passed = tInfo.passed;
      setSimLastVn({
        title: `${ch.label} · ${badge}`,
        color: badgeColor,
        text: res.narrativeText,
        rewards: outcome.grantItems || [],
        gold: outcome.grantGold || 0,
        hpDice: outcome.hpDice || '',
      });
    } else {
      setSimLastVn({
        title: ch.label,
        color: theme.primary,
        text: outcome?.narrativeText || `เลือก "${ch.label}" สำเร็จ`,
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

  return createPortal(
    <div
      data-modal-layer="true"
      className="hud-interactive"
      style={{
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100dvh',
        zIndex: 82,
        display: 'flex',
        flexDirection: 'column',
        background: 'linear-gradient(155deg, #0b0f1e 0%, #070a14 100%)',
        color: '#F8FAFC',
        overflow: 'hidden',
      }}
    >
      {/* ==================== แถบหัวด้านบนเต็มความกว้าง ==================== */}
      <div
        style={{
          flexShrink: 0,
          padding: '10px 18px',
          borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
          background: 'rgba(10, 14, 26, 0.96)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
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
              background: `${theme.primary}22`,
              border: `1.5px solid ${theme.primary}`,
              boxShadow: `0 0 16px ${theme.glow}`,
            }}
          >
            <Sparkles size={18} color={theme.secondary} />
          </div>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: '1rem', color: '#FFFBEB' }}>Crewpoint Flow Studio</strong>
              <span
                className="badge-pill"
                style={{
                  padding: '2px 8px',
                  fontSize: '0.66rem',
                  fontWeight: 700,
                  color: editMode === 'scene' ? '#6EE7B7' : '#FDE68A',
                  borderColor: editMode === 'scene' ? 'rgba(52, 211, 153, 0.5)' : 'rgba(250, 204, 21, 0.5)',
                }}
              >
                {editMode === 'scene'
                  ? 'กำลังแก้ไขจุดบนแผนที่'
                  : editMode === 'template'
                    ? 'กำลังแก้ไขแม่แบบ'
                    : 'สร้างจุดประกายแสงใหม่'}
              </span>
              {saveToast && (
                <span style={{ fontSize: '0.74rem', color: '#4ADE80', fontWeight: 700 }}>
                  ✓ {saveToast}
                </span>
              )}
            </div>
            <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
              วางแผนโฟลว์ตัวเลือก ทอยลูกเต๋า 4 ระดับ DC แจกไอเทมจริง และปักประกายแสงลงแผนที่
            </div>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={handleSaveTemplate}
            style={{ minHeight: 34, padding: '5px 12px', fontSize: '0.76rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5, color: '#E9D5FF', borderColor: 'rgba(192, 132, 252, 0.5)' }}
          >
            <Save size={14} /> บันทึกลงคลังแม่แบบ
          </button>

          {editMode === 'scene' && draft.id && (
            <button
              type="button"
              className="btn-gold"
              onClick={handleSaveOnScene}
              style={{ minHeight: 34, padding: '5px 13px', fontSize: '0.76rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}
            >
              <Check size={14} /> บันทึกจุดนี้บนแมพ
            </button>
          )}

          <button
            type="button"
            className="btn-gold"
            onClick={handleStartPlaceOnMap}
            style={{
              minHeight: 34,
              padding: '5px 14px',
              fontSize: '0.77rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }}
          >
            <MapPin size={14} /> ปักลงแผนที่
          </button>

          <button
            type="button"
            className="btn-ghost"
            onClick={closeStudio}
            style={{ width: 34, height: 34, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF' }}
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ==================== พื้นที่ทำงาน 3 คอลัมน์เต็มหน้าจอ ==================== */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          display: 'grid',
          gridTemplateColumns: 'minmax(250px, 290px) minmax(0, 1fr) minmax(300px, 370px)',
          overflow: 'hidden',
        }}
      >
        {/* ---------- คอลัมน์ซ้าย: จุดบนฉาก + คลังแม่แบบ + ลิสต์ตัวเลือก ---------- */}
        <div
          style={{
            borderRight: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(11, 15, 28, 0.72)',
            overflowY: 'auto',
            padding: 12,
            display: 'grid',
            gap: 14,
            alignContent: 'start',
          }}
        >
          {/* ส่วนที่ 1: ตัวเลือกภายในจุดนี้ (Flow Nodes) */}
          <div style={{ display: 'grid', gap: 7 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: theme.secondary }}>
                ตัวเลือกในจุดนี้ ({choices.length})
              </span>
              <div style={{ display: 'inline-flex', gap: 4 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => addChoice(false)}
                  title="เพิ่มตัวเลือกเริ่มต้น"
                  style={{ minHeight: 26, padding: '2px 8px', fontSize: '0.68rem', color: '#6EE7B7', borderColor: 'rgba(52, 211, 153, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  <Plus size={12} /> เพิ่ม
                </button>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => addChoice(true)}
                  title="เพิ่มตัวเลือกขั้นถัดไป (ซ่อนไว้รอปลดล็อก)"
                  style={{ minHeight: 26, padding: '2px 7px', fontSize: '0.68rem', color: '#E9D5FF', borderColor: 'rgba(192, 132, 252, 0.45)', display: 'inline-flex', alignItems: 'center', gap: 3 }}
                >
                  <Lock size={11} /> ขั้นต่อ
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 6 }}>
              {choices.map((ch, idx) => {
                const isSelected = activeChoice?.id === ch.id;
                const isDice = ch.actionType === 'dice';
                const sm = isDice ? getChoiceSkillMeta(ch.skillId) : null;
                const outgoingCount = isDice
                  ? new Set(
                      Object.values(ch.diceOutcomes || {}).flatMap((o) => o?.unlockChoiceIds || [])
                    ).size
                  : (ch.plainOutcome?.unlockChoiceIds || []).length;

                return (
                  <div
                    key={ch.id}
                    onClick={() => setSelectedChoiceId(ch.id)}
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      display: 'grid',
                      gap: 5,
                      border: isSelected
                        ? `1.5px solid ${theme.primary}`
                        : '1px solid rgba(255, 255, 255, 0.1)',
                      background: isSelected ? `${theme.primary}1C` : 'rgba(15, 20, 35, 0.72)',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                        <span className="font-display" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                          #{idx + 1}
                        </span>
                        {ch.hiddenByDefault && <Lock size={11} color="#C084FC" title="ซ่อนไว้รอปลดล็อก" />}
                        <strong
                          style={{
                            fontSize: '0.78rem',
                            color: '#FFFBEB',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {ch.label}
                        </strong>
                      </div>

                      <div
                        style={{ display: 'inline-flex', gap: 2, flexShrink: 0 }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={idx === 0}
                          onClick={() => moveChoice(idx, -1)}
                          style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center' }}
                        >
                          <ArrowUp size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={idx === choices.length - 1}
                          onClick={() => moveChoice(idx, 1)}
                          style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center' }}
                        >
                          <ArrowDown size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => duplicateChoice(ch)}
                          title="ทำสำเนา"
                          style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center' }}
                        >
                          <Copy size={11} />
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          disabled={choices.length <= 1}
                          onClick={() => deleteChoice(ch.id)}
                          style={{ width: 22, height: 22, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF' }}
                        >
                          <Trash2 size={11} />
                        </button>
                      </div>
                    </div>

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4, fontSize: '0.62rem' }}>
                      <span
                        style={{
                          padding: '1px 6px',
                          borderRadius: 6,
                          color: isDice ? sm.color : '#6EE7B7',
                          background: isDice ? `${sm.color}20` : 'rgba(52, 211, 153, 0.16)',
                        }}
                      >
                        {isDice ? `🎲 ${sm.name}` : '⚡ ทำทันที'}
                      </span>
                      <span style={{ padding: '1px 6px', borderRadius: 6, color: '#CBD5E1', background: 'rgba(255,255,255,0.06)' }}>
                        {ch.scope === 'personal_once' ? 'ส่วนตัว' : ch.scope === 'repeatable' ? 'ซ้ำได้' : 'ทั้งห้อง'}
                      </span>
                      {outgoingCount > 0 && (
                        <span style={{ padding: '1px 6px', borderRadius: 6, color: '#E9D5FF', background: 'rgba(192, 132, 252, 0.2)' }}>
                          → ปลดล็อก {outgoingCount}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />

          {/* ส่วนที่ 2: จุด Crewpoint ที่วางอยู่บนฉากนี้ */}
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#6EE7B7' }}>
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
                style={{ minHeight: 24, padding: '1px 7px', fontSize: '0.66rem' }}
              >
                + สร้างใหม่
              </button>
            </div>

            {crewpoints.length === 0 ? (
              <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                ยังไม่มีประกายแสงบนฉากนี้ กด "ปักลงแผนที่" ด้านบนได้เลย
              </div>
            ) : (
              crewpoints.map((cp) => {
                const th = getCrewpointSparkleTheme(cp.sparkleTheme);
                const isEditing = editMode === 'scene' && draft.id === cp.id;
                return (
                  <div
                    key={cp.id}
                    style={{
                      padding: '6px 8px',
                      borderRadius: 9,
                      background: isEditing ? 'rgba(52, 211, 153, 0.16)' : 'rgba(15, 20, 34, 0.6)',
                      border: `1px solid ${isEditing ? '#34D399' : 'rgba(255,255,255,0.08)'}`,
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
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        textAlign: 'left',
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: '#FFFBEB',
                        fontSize: '0.74rem',
                        fontWeight: 600,
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: th.primary, flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {cp.title}
                      </span>
                    </button>

                    <div style={{ display: 'inline-flex', gap: 3, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        title={cp.visible ? 'ซ่อนจากผู้เล่น' : 'เปิดให้ผู้เล่นเห็น'}
                        onClick={() => socketActions.toggleCrewpointVisible(roomCode, cp.id, !cp.visible)}
                        style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: cp.visible ? '#6EE7B7' : '#94A3B8' }}
                      >
                        {cp.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        title="ลบจุดนี้"
                        onClick={() => socketActions.deleteCrewpoint(roomCode, cp.id)}
                        style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div style={{ height: 1, background: 'rgba(255,255,255,0.08)' }} />

          {/* ส่วนที่ 3: คลังแม่แบบ Crewpoint */}
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#FDE68A' }}>
                คลังแม่แบบ ({templates.length})
              </span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => socketActions.seedCrewpointTemplates(roomCode)}
                style={{ minHeight: 24, padding: '1px 7px', fontSize: '0.66rem', color: '#FDE68A', borderColor: 'rgba(250, 204, 21, 0.45)' }}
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
                      padding: '6px 8px',
                      borderRadius: 9,
                      background: isEditing ? 'rgba(250, 204, 21, 0.14)' : 'rgba(15, 20, 34, 0.6)',
                      border: `1px solid ${isEditing ? '#FACC15' : 'rgba(255,255,255,0.08)'}`,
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
                      }}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        cursor: 'pointer',
                        textAlign: 'left',
                        flex: 1,
                        minWidth: 0,
                        display: 'flex',
                        alignItems: 'center',
                        gap: 6,
                        color: '#E2E8F0',
                        fontSize: '0.73rem',
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: th.primary, flexShrink: 0 }} />
                      <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                        {tpl.title}
                      </span>
                    </button>

                    <div style={{ display: 'inline-flex', gap: 3, flexShrink: 0 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        title="ปักแม่แบบนี้ลงแมพ"
                        onClick={() => startPlacing({ templateId: tpl.templateId, title: tpl.title })}
                        style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FACC15' }}
                      >
                        <MapPin size={12} />
                      </button>
                      <button
                        type="button"
                        className="btn-ghost"
                        title="ลบแม่แบบ"
                        onClick={() => socketActions.deleteCrewpointTemplate(roomCode, tpl.templateId)}
                        style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF' }}
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* ---------- คอลัมน์กลาง: ตั้งค่า Crewpoint & ตัวเลือกที่กำลังเลือก ---------- */}
        <div
          style={{
            overflowY: 'auto',
            padding: '16px 20px',
            display: 'grid',
            gap: 16,
            alignContent: 'start',
          }}
        >
          {/* บล็อกตั้งค่าหลักของ Crewpoint */}
          <div
            style={{
              padding: 14,
              borderRadius: 14,
              background: 'rgba(16, 21, 36, 0.84)',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 140px 140px', gap: 10 }}>
              <div style={{ display: 'grid', gap: 4 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ชื่อจุด Crewpoint</label>
                <input
                  className="input-cozy"
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="เช่น ก้อนหินแตกร้าวส่องประกาย"
                  style={{ padding: '7px 10px', fontSize: '0.84rem', fontWeight: 700 }}
                />
              </div>

              <div style={{ display: 'grid', gap: 4 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ระยะเข้าถึง (0 = ทั้งแมพ)</label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  className="input-cozy"
                  value={draft.interactionRangeFt}
                  onChange={(e) => setDraft((p) => ({ ...p, interactionRangeFt: Number(e.target.value || 0) }))}
                  style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                />
              </div>

              <div style={{ display: 'grid', gap: 4 }}>
                <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>การมองเห็นผู้เล่น</label>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setDraft((p) => ({ ...p, visible: !p.visible }))}
                  style={{
                    minHeight: 35,
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 5,
                    color: draft.visible ? '#6EE7B7' : '#FDA4AF',
                    borderColor: draft.visible ? 'rgba(52, 211, 153, 0.5)' : 'rgba(251, 113, 133, 0.5)',
                  }}
                >
                  {draft.visible ? <Eye size={14} /> : <EyeOff size={14} />}
                  <span>{draft.visible ? 'เปิดแสดง' : 'ซ่อนไว้'}</span>
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gap: 4 }}>
              <label style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                คำบรรยายฉากเริ่มต้น (แสดงบนสุดเมื่อผู้เล่นคลิกประกายแสง)
              </label>
              <textarea
                className="input-cozy"
                rows={2}
                value={draft.sceneText}
                onChange={(e) => setDraft((p) => ({ ...p, sceneText: e.target.value }))}
                placeholder="อธิบายสิ่งที่ผู้เล่นมองเห็นเมื่อเข้ามาดูจุดนี้..."
                style={{ padding: '7px 10px', fontSize: '0.8rem' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>สีประกายแสง:</span>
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
                        padding: '2px 9px',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        color: active ? '#FFFBEB' : sp.secondary,
                        borderColor: active ? sp.primary : `${sp.primary}44`,
                        background: active ? `${sp.primary}2B` : 'transparent',
                      }}
                    >
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: sp.primary }} />
                      <span>{sp.label.split(' ')[0]}</span>
                    </button>
                  );
                })}
              </div>

              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.72rem', color: '#CBD5E1', cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={Boolean(draft.autoHideWhenExhausted)}
                  onChange={(e) => setDraft((p) => ({ ...p, autoHideWhenExhausted: e.target.checked }))}
                />
                <span>ซ่อนประกายแสงอัตโนมัติเมื่อทำข้อส่วนรวมครบหมด</span>
              </label>
            </div>
          </div>

          {/* บล็อกตั้งค่าตัวเลือกที่เลือกอยู่ */}
          {activeChoice && (
            <div
              style={{
                padding: 15,
                borderRadius: 14,
                background: 'rgba(16, 21, 36, 0.88)',
                border: `1.5px solid ${theme.primary}55`,
                display: 'grid',
                gap: 13,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <strong style={{ fontSize: '0.92rem', color: '#FFFBEB' }}>
                  ตั้งค่าตัวเลือก #{activeChoiceIdx + 1}: {activeChoice.label}
                </strong>
                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.73rem', color: '#E9D5FF', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(activeChoice.hiddenByDefault)}
                    onChange={(e) => updateChoice(activeChoice.id, { hiddenByDefault: e.target.checked })}
                  />
                  <span>ซ่อนไว้ก่อน (รอปลดล็อกจากข้ออื่น)</span>
                </label>
              </div>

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

              {/* ประเภทการกระทำ + เงื่อนไขทักษะ */}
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
                        color: activeChoice.actionType === 'plain' ? '#FFFBEB' : '#94A3B8',
                        borderColor: activeChoice.actionType === 'plain' ? '#34D399' : 'rgba(255,255,255,0.12)',
                        background: activeChoice.actionType === 'plain' ? 'rgba(52, 211, 153, 0.22)' : 'transparent',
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
                        color: activeChoice.actionType === 'dice' ? '#FFFBEB' : '#94A3B8',
                        borderColor: activeChoice.actionType === 'dice' ? '#C084FC' : 'rgba(255,255,255,0.12)',
                        background: activeChoice.actionType === 'dice' ? 'rgba(192, 132, 252, 0.22)' : 'transparent',
                      }}
                    >
                      <Dices size={13} /> พ่วงทอยลูกเต๋า
                    </button>
                  </div>
                </div>

                {activeChoice.actionType === 'dice' && (
                  <div style={{ display: 'grid', gap: 4 }}>
                    <label style={{ fontSize: '0.72rem', color: '#E9D5FF' }}>ทักษะ / ค่าพลังที่ต้องทอย</label>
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

              {/* เงื่อนไขไอเทมในกระเป๋า (Item Requirement) */}
              <div
                style={{
                  padding: 10,
                  borderRadius: 10,
                  background: 'rgba(245, 158, 11, 0.08)',
                  border: '1px solid rgba(245, 158, 11, 0.28)',
                  display: 'grid',
                  gap: 7,
                }}
              >
                <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                  <Backpack size={13} /> เงื่อนไขไอเทมบังคับในกระเป๋า (ไม่บังคับ — เว้นว่างได้)
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 64px 1fr', gap: 6 }}>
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

              {/* ตัวตั้งค่าผลลัพธ์ (Plain หรือ 4 ระดับ DC) */}
              {activeChoice.actionType === 'plain' ? (
                <OutcomeEditor
                  outcome={activeChoice.plainOutcome}
                  onChange={(nextOut) => updateChoice(activeChoice.id, { plainOutcome: nextOut })}
                  allChoices={choices}
                  currentChoiceId={activeChoice.id}
                  itemTemplates={itemTemplates}
                  sceneDoors={sceneDoors}
                  sceneCrewpoints={crewpoints}
                  editingSceneCpId={draft.id}
                  accentColor="#34D399"
                />
              ) : (
                <div style={{ display: 'grid', gap: 9 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                    <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                      {TIER_TABS.map((t) => {
                        const active = activeTierKey === t.key;
                        const filled = isOutcomeConfigured(activeChoice.diceOutcomes?.[t.key]);
                        return (
                          <button
                            key={t.key}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setActiveTierKey(t.key)}
                            style={{
                              minHeight: 32,
                              padding: '4px 10px',
                              fontSize: '0.73rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                              color: active ? '#FFFBEB' : t.color,
                              borderColor: active ? t.color : `${t.color}44`,
                              background: active ? `${t.color}2B` : 'rgba(10, 14, 24, 0.5)',
                            }}
                          >
                            <span
                              style={{
                                width: 7,
                                height: 7,
                                borderRadius: '50%',
                                background: filled ? t.color : 'rgba(148, 163, 184, 0.35)',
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

                  <OutcomeEditor
                    outcome={activeChoice.diceOutcomes?.[activeTierKey]}
                    onChange={(nextOut) =>
                      updateChoice(activeChoice.id, {
                        diceOutcomes: {
                          ...(activeChoice.diceOutcomes || {}),
                          [activeTierKey]: nextOut,
                        },
                      })
                    }
                    allChoices={choices}
                    currentChoiceId={activeChoice.id}
                    itemTemplates={itemTemplates}
                    sceneDoors={sceneDoors}
                    sceneCrewpoints={crewpoints}
                    editingSceneCpId={draft.id}
                    accentColor={TIER_TABS.find((t) => t.key === activeTierKey)?.color || '#38BDF8'}
                  />
                </div>
              )}
            </div>
          )}
        </div>

        {/* ---------- คอลัมน์ขวา: แผนผังโฟลว์ (Flow Map) & Live Simulator ---------- */}
        <div
          style={{
            borderLeft: '1px solid rgba(255, 255, 255, 0.08)',
            background: 'rgba(11, 15, 28, 0.72)',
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
                color: rightTab === 'flow' ? '#FFFBEB' : '#94A3B8',
                borderColor: rightTab === 'flow' ? theme.primary : 'rgba(255,255,255,0.12)',
                background: rightTab === 'flow' ? `${theme.primary}22` : 'transparent',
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
                color: rightTab === 'sim' ? '#FFFBEB' : '#94A3B8',
                borderColor: rightTab === 'sim' ? '#34D399' : 'rgba(255,255,255,0.12)',
                background: rightTab === 'sim' ? 'rgba(52, 211, 153, 0.22)' : 'transparent',
              }}
            >
              <Play size={13} /> ทดลองกดจำลอง
            </button>
          </div>

          <div style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: 12, display: 'grid', gap: 10, alignContent: 'start' }}>
            {rightTab === 'flow' ? (
              <>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)', lineHeight: 1.45 }}>
                  ภาพรวมการเชื่อมโยงจากจุดเริ่มต้น → การปลดล็อกตัวเลือกขั้นถัดไป และของรางวัลในแต่ละเส้นทาง
                </div>

                {choices.map((ch) => {
                  const isSelected = activeChoice?.id === ch.id;
                  const outcomesList =
                    ch.actionType === 'plain'
                      ? [{ tag: 'ทำทันที', color: '#34D399', out: ch.plainOutcome }]
                      : TIER_TABS.filter((t) => isOutcomeConfigured(ch.diceOutcomes?.[t.key])).map((t) => ({
                          tag: t.label,
                          color: t.color,
                          out: ch.diceOutcomes[t.key],
                        }));

                  return (
                    <div
                      key={ch.id}
                      onClick={() => setSelectedChoiceId(ch.id)}
                      style={{
                        padding: 10,
                        borderRadius: 11,
                        cursor: 'pointer',
                        background: isSelected ? `${theme.primary}18` : 'rgba(15, 20, 34, 0.78)',
                        border: `1px solid ${isSelected ? theme.primary : 'rgba(255,255,255,0.1)'}`,
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                        <strong style={{ fontSize: '0.79rem', color: '#FFFBEB' }}>{ch.label}</strong>
                        <span
                          style={{
                            fontSize: '0.62rem',
                            padding: '1px 6px',
                            borderRadius: 999,
                            color: ch.hiddenByDefault ? '#E9D5FF' : '#6EE7B7',
                            background: ch.hiddenByDefault ? 'rgba(192, 132, 252, 0.2)' : 'rgba(52, 211, 153, 0.16)',
                          }}
                        >
                          {ch.hiddenByDefault ? 'รอปลดล็อก' : 'จุดเริ่มต้น'}
                        </span>
                      </div>

                      {outcomesList.length === 0 ? (
                        <div style={{ fontSize: '0.68rem', color: '#64748B' }}>ยังไม่ได้กรอกผลลัพธ์</div>
                      ) : (
                        outcomesList.map((row, idx) => {
                          const unlockedNames = (row.out?.unlockChoiceIds || [])
                            .map((id) => choices.find((x) => x.id === id)?.label)
                            .filter(Boolean);
                          const items = row.out?.grantItems || [];
                          return (
                            <div
                              key={idx}
                              style={{
                                padding: '5px 8px',
                                borderRadius: 8,
                                background: 'rgba(8, 11, 20, 0.65)',
                                borderLeft: `2.5px solid ${row.color}`,
                                display: 'grid',
                                gap: 3,
                                fontSize: '0.68rem',
                              }}
                            >
                              <div style={{ color: row.color, fontWeight: 700 }}>{row.tag}</div>
                              {unlockedNames.length > 0 && (
                                <div style={{ color: '#E9D5FF', display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                                  <ArrowRight size={10} /> ปลดล็อก: {unlockedNames.join(', ')}
                                </div>
                              )}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, color: '#CBD5E1' }}>
                                {items.map((it, k) => (
                                  <span key={k} style={{ color: '#6EE7B7' }}>🎒 {it.name}×{it.qty || 1}</span>
                                ))}
                                {Number(row.out?.grantGold || 0) !== 0 && (
                                  <span style={{ color: '#FACC15' }}>🪙 {row.out.grantGold > 0 ? `+${row.out.grantGold}` : row.out.grantGold}</span>
                                )}
                                {row.out?.hpDice && <span style={{ color: '#FDA4AF' }}>❤ {row.out.hpDice}</span>}
                                {row.out?.openDoorId && <span style={{ color: '#7DD3FC' }}>🚪 เปิดประตู</span>}
                                {row.out?.revealCrewpointId && <span style={{ color: '#FDE68A' }}>✨ เปิดจุดลับ</span>}
                              </div>
                            </div>
                          );
                        })
                      )}
                    </div>
                  );
                })}
              </>
            ) : (
              /* แท็บ Live Simulator ทดลองกดโฟลว์สด */
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#6EE7B7' }}>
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
                    borderRadius: 10,
                    background: 'rgba(15, 20, 35, 0.85)',
                    borderLeft: `3px solid ${theme.primary}`,
                    fontSize: '0.76rem',
                    color: '#E2E8F0',
                    lineHeight: 1.48,
                  }}
                >
                  <div style={{ fontWeight: 800, color: '#FFFBEB', marginBottom: 4 }}>{draft.title}</div>
                  {simSceneText || draft.sceneText}
                </div>

                {simLastVn ? (
                  <div
                    style={{
                      padding: 11,
                      borderRadius: 11,
                      background: 'rgba(8, 11, 22, 0.96)',
                      border: `1.5px solid ${simLastVn.color}`,
                      display: 'grid',
                      gap: 7,
                    }}
                  >
                    <strong style={{ fontSize: '0.78rem', color: simLastVn.color }}>{simLastVn.title}</strong>
                    <div style={{ fontSize: '0.77rem', color: '#F1F5F9', lineHeight: 1.5 }}>{simLastVn.text}</div>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.68rem' }}>
                      {(simLastVn.rewards || []).map((it, i) => (
                        <span key={i} style={{ color: '#6EE7B7' }}>🎒 ได้รับ {it.name}×{it.qty || 1}</span>
                      ))}
                      {simLastVn.gold !== 0 && <span style={{ color: '#FACC15' }}>🪙 {simLastVn.gold > 0 ? `+${simLastVn.gold}` : simLastVn.gold}</span>}
                      {simLastVn.hpDice && <span style={{ color: '#FDA4AF' }}>❤ {simLastVn.hpDice}</span>}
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
                              background: done ? 'rgba(12, 15, 24, 0.5)' : 'rgba(17, 23, 40, 0.9)',
                              border: `1px solid ${done ? 'rgba(255,255,255,0.08)' : `${theme.primary}55`}`,
                              opacity: done ? 0.58 : 1,
                              display: 'grid',
                              gap: 6,
                            }}
                          >
                            <div
                              style={{
                                fontSize: '0.79rem',
                                fontWeight: 700,
                                color: done ? '#94A3B8' : '#FFFBEB',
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
                                  style={{ minHeight: 26, fontSize: '0.7rem', color: '#6EE7B7', borderColor: 'rgba(52, 211, 153, 0.45)' }}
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
                                      {t.label.split(' ')[0]}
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
      </div>
    </div>,
    document.body
  );
}

export default memo(CrewpointStudioModal);
