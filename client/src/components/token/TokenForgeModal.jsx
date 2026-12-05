import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  ArrowLeftRight,
  Backpack,
  Bookmark,
  Check,
  ChevronDown,
  ChevronUp,
  Coins,
  Crosshair,
  Crown,
  Heart,
  Palette,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Link as LinkIcon,
  Loader2,
  Lock,
  MessageSquare,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  Sun,
  Swords,
  Trash2,
  Upload,
  User,
  Volume2,
  Wand2,
  X,
} from 'lucide-react';
import { LIGHT_PRESETS } from '@shared/mapPresets.js';
import { ENEMY_STATUS_CATALOG, ENEMY_STATUS_MAP } from '@shared/statusCatalog.js';
import {
  TOKEN_COLOR_CHOICES,
  TOKEN_FORGE_LIMITS,
  TOKEN_ICON_CHOICES,
  parseDialogueScript,
} from '@shared/tokenForge.js';
import {
  MONSTER_SKILL_TEMPLATES,
  MONSTER_TEMPLATE_MAP,
  MONSTER_VFX_COLOR_PRESETS,
  sanitizeMonsterAbilities,
} from '@shared/monsterAbilities.js';
import {
  CURRENCY,
  createItemId,
  formatCincoin,
  sanitizeGold,
  sanitizeInventoryList,
} from '@shared/inventory.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { compressPortraitToWebp } from '../../utils/imageCompress.js';
import { playSfx } from '../../utils/sfxEngine.js';
import { CincoinIcon, ItemCard } from '../inventory/ItemCard.jsx';
import ItemComposerModal from '../inventory/ItemComposerModal.jsx';

const DARKVISION_OPTIONS = [0, 4, 6, 8];
const EXTRA_STAT_KEYS = [
  { key: 'STR', label: 'STR', color: '#FB7185' },
  { key: 'CON', label: 'CON', color: '#F59E0B' },
  { key: 'INT', label: 'INT', color: '#38BDF8' },
  { key: 'WIS', label: 'WIS', color: '#6EE7B7' },
  { key: 'CHA', label: 'CHA', color: '#E879F9' },
];

function sanitizeIntDraft(raw, allowNegative = false) {
  const str = String(raw ?? '');
  if (allowNegative) {
    const cleaned = str.replace(/[^\d-]/g, '');
    const isNeg = cleaned.startsWith('-');
    const digits = cleaned.replace(/-/g, '').slice(0, 3);
    return isNeg ? `-${digits}` : digits;
  }
  return str.replace(/\D/g, '').slice(0, 6);
}

function parseClampedInt(raw, fallback, min, max) {
  const trimmed = String(raw ?? '').trim();
  if (!trimmed || trimmed === '-') return fallback;
  const n = Number(trimmed);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.round(n)));
}

function createEmptyStatModsDraft(srcStatMods = null) {
  const sm = srcStatMods && typeof srcStatMods === 'object' ? srcStatMods : {};
  const out = {};
  for (const { key } of EXTRA_STAT_KEYS) {
    out[key] = sm[key] !== undefined && sm[key] !== null && sm[key] !== '' ? String(sm[key]) : '';
  }
  return out;
}

function createDefaultForm(role = 'monster') {
  const isNpc = role === 'npc';
  return {
    name: '',
    title: '',
    role,
    icon: isNpc ? '🏮' : '🐉',
    avatarUrl: '',
    urlDraft: '',
    color: isNpc ? '#6EE7B7' : '#FB7185',
    size: 1,
    hp: isNpc ? '12' : '28',
    maxHp: isNpc ? '12' : '28',
    ac: isNpc ? '10' : '13',
    speedFt: isNpc ? '5' : '6',
    dexMod: isNpc ? '0' : '2',
    statMods: createEmptyStatModsDraft(null),
    lightRadiusFt: 0,
    lightColor: '#FB923C',
    darkvisionFt: 0,
    hideName: false,
    hiddenName: '???',
    dialogueScript: '',
    gold: '0',
    inventory: [],
    isMerchant: false,
    merchantTitle: '',
    shopStock: [],
    abilities: [],
  };
}

function formFromSource(src) {
  if (!src) return createDefaultForm('monster');
  const avatar = src.avatarUrl || '';
  const maxHpVal = Number(src.maxHp ?? src.hp ?? 24);
  const hpVal = Number(src.hp ?? maxHpVal);
  return {
    name: src.name || '',
    title: src.title || '',
    role: src.role || 'monster',
    icon: src.icon || (src.role === 'npc' ? '🏮' : '🐉'),
    avatarUrl: avatar,
    urlDraft: avatar.startsWith('data:image/') ? '' : avatar,
    color: src.color || (src.role === 'npc' ? '#6EE7B7' : '#FB7185'),
    size: Number(src.size) === 2 ? 2 : 1,
    hp: String(Number.isFinite(hpVal) ? hpVal : 24),
    maxHp: String(Number.isFinite(maxHpVal) ? maxHpVal : 24),
    ac: String(Number(src.ac ?? 12)),
    speedFt: String(Number(src.speedFt ?? 6)),
    dexMod: String(Number(src.dexMod ?? 1)),
    statMods: createEmptyStatModsDraft(src.statMods),
    lightRadiusFt: Number(src.lightRadiusFt ?? 0),
    lightColor: src.lightColor || '#FB923C',
    darkvisionFt: Number(src.darkvisionFt ?? 0),
    hideName: Boolean(src.hideName),
    hiddenName: src.hiddenName || '???',
    dialogueScript: src.dialogueScript || '',
    gold: String(sanitizeGold(src.gold)),
    inventory: sanitizeInventoryList(src.inventory),
    isMerchant: src.role === 'npc' ? Boolean(src.isMerchant) : false,
    merchantTitle: src.merchantTitle || '',
    shopStock: src.role === 'npc' ? sanitizeInventoryList(src.shopStock) : [],
    abilities: src.role === 'monster' ? sanitizeMonsterAbilities(src.abilities) : [],
  };
}

function LightOptionIcon({ radiusFt, color }) {
  if (radiusFt <= 0) return <EyeOff size={12} color={color} />;
  if (radiusFt <= 3) return <Flame size={12} color={color} />;
  if (radiusFt <= 4) return <Sparkles size={12} color={color} />;
  return <Sun size={12} color={color} />;
}

function AvatarThumb({ src, alt, icon, color, size = 44, fontSize = 20 }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        overflow: 'hidden',
        display: 'grid',
        placeItems: 'center',
        flexShrink: 0,
        background: `radial-gradient(circle at 35% 30%, ${color}55, #141726)`,
        border: `${size >= 60 ? 2.5 : 2}px solid ${color || '#F2C679'}`,
        boxShadow: size >= 60 ? `0 0 18px ${color}44` : 'none',
        fontSize,
      }}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          onError={() => setFailed(true)}
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
        />
      ) : (
        <span>{icon}</span>
      )}
    </div>
  );
}

export default function TokenForgeModal({
  isOpen,
  onClose,
  roomCode,
  editingToken = null,
  initialTab = 'forge',
}) {
  const fileInputRef = useRef(null);
  const savedNoticeTimerRef = useRef(null);
  const presets = useMapStore((s) => s.presets);
  const itemTemplates = useInventoryStore((s) => s.templates);

  const [tab, setTab] = useState(initialTab);
  const [form, setForm] = useState(() => createDefaultForm('monster'));
  const [editingPresetId, setEditingPresetId] = useState('');
  const [showExtraStats, setShowExtraStats] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [uploadMeta, setUploadMeta] = useState('');
  const [localError, setLocalError] = useState('');
  const [presetSavedNotice, setPresetSavedNotice] = useState(false);

  const [itemComposer, setItemComposer] = useState({
    open: false,
    targetField: 'inventory',
    editingItem: null,
  });

  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const isEditingBoardToken = Boolean(editingToken?.id);
  const isEditingHero = editingToken?.role === 'hero';

  useEffect(() => {
    return () => {
      if (savedNoticeTimerRef.current) clearTimeout(savedNoticeTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId('');
      setLocalError('');
      setPresetSavedNotice(false);
      setItemComposer({ open: false, targetField: 'inventory', editingItem: null });
      return;
    }

    if (editingToken) {
      setTab('forge');
      setEditingPresetId('');
      const nextForm = formFromSource(editingToken);
      setForm(nextForm);
      setShowExtraStats(Object.values(nextForm.statMods).some((v) => v !== ''));
      setUploadMeta(
        editingToken.avatarUrl?.startsWith('data:image/')
          ? `รูปอัปโหลด ${Math.max(1, Math.round((editingToken.avatarUrl.length * 3) / 4 / 1024))} KB`
          : ''
      );
    } else {
      setTab(initialTab || 'forge');
      setEditingPresetId('');
      setForm(createDefaultForm('monster'));
      setShowExtraStats(false);
      setUploadMeta('');
    }
    setLocalError('');
    setPresetSavedNotice(false);
  }, [isOpen, editingToken, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (itemComposer.open) {
          setItemComposer({ open: false, targetField: 'inventory', editingItem: null });
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, itemComposer.open, onClose]);

  const parsedLines = useMemo(
    () => parseDialogueScript(form.dialogueScript),
    [form.dialogueScript]
  );

  const filteredPresets = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return (presets || []).filter((p) => {
      if (roleFilter !== 'all' && p.role !== roleFilter) return false;
      if (!q) return true;
      return (
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.title || '').toLowerCase().includes(q)
      );
    });
  }, [presets, searchText, roleFilter]);

  if (typeof document === 'undefined') return null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const updateStatMod = (statKey, rawValue) => {
    const clean = sanitizeIntDraft(rawValue, true);
    setForm((prev) => ({
      ...prev,
      statMods: {
        ...prev.statMods,
        [statKey]: clean,
      },
    }));
  };

  const handleRoleSwitch = (nextRole) => {
    if (isEditingHero) return;
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      isMerchant: nextRole === 'npc' ? prev.isMerchant : false,
      icon:
        prev.icon === '🐉' && nextRole === 'npc'
          ? '🏮'
          : prev.icon === '🏮' && nextRole === 'monster'
            ? '🐉'
            : prev.icon,
      color:
        prev.color === '#FB7185' && nextRole === 'npc'
          ? '#6EE7B7'
          : prev.color === '#6EE7B7' && nextRole === 'monster'
            ? '#FB7185'
            : prev.color,
    }));
  };

  const handleAvatarUrlChange = (val) => {
    setForm((prev) => ({ ...prev, urlDraft: val, avatarUrl: val.trim() }));
    setUploadMeta('');
    setLocalError('');
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setCompressing(true);
    setLocalError('');
    try {
      const res = await compressPortraitToWebp(file);
      setForm((prev) => ({ ...prev, avatarUrl: res.dataUrl, urlDraft: '' }));
      setUploadMeta(`${res.format} ${res.width}×${res.height}px · ${res.approxKb} KB`);
    } catch (err) {
      setLocalError(err?.message || 'อัปโหลดรูปไม่สำเร็จ');
    } finally {
      setCompressing(false);
    }
  };

  const handleComposerSubmit = (itemData) => {
    const field = itemComposer.targetField === 'shopStock' ? 'shopStock' : 'inventory';
    setForm((prev) => {
      const list = Array.isArray(prev[field]) ? prev[field].slice() : [];
      if (itemComposer.editingItem?.id) {
        const idx = list.findIndex((it) => it.id === itemComposer.editingItem.id);
        if (idx >= 0) {
          list[idx] = { ...itemData, id: itemComposer.editingItem.id };
        }
      } else {
        list.push({ ...itemData, id: createItemId('itm') });
      }
      return { ...prev, [field]: list };
    });
    setItemComposer({ open: false, targetField: 'inventory', editingItem: null });
  };

  const handleAddMonsterAbility = (templateId) => {
    const tpl = MONSTER_TEMPLATE_MAP[templateId];
    if (!tpl) return;
    setForm((prev) => {
      const list = Array.isArray(prev.abilities) ? prev.abilities : [];
      if (list.length >= 8) return prev;
      const nextItem = {
        id: `${tpl.templateId}_${Date.now().toString(36).slice(-4)}${list.length}`,
        templateId: tpl.templateId,
        nameTh: tpl.nameTh,
        vfxColor: tpl.defaultColor,
        effectDice: tpl.defaultDice,
        rangeFt: tpl.defaultRangeFt,
        maxUses: tpl.defaultMaxUses || 0,
        onHitStatus: tpl.defaultOnHitStatus ? { ...tpl.defaultOnHitStatus } : null,
      };
      return { ...prev, abilities: [...list, nextItem] };
    });
  };

  const handleUpdateMonsterAbility = (abilityId, patch) => {
    setForm((prev) => ({
      ...prev,
      abilities: (prev.abilities || []).map((ab) =>
        ab.id === abilityId ? { ...ab, ...patch } : ab
      ),
    }));
  };

  const handleMoveMonsterAbility = (abilityId, delta) => {
    setForm((prev) => {
      const list = Array.isArray(prev.abilities) ? prev.abilities.slice() : [];
      const idx = list.findIndex((ab) => ab.id === abilityId);
      const nextIdx = idx + delta;
      if (idx < 0 || nextIdx < 0 || nextIdx >= list.length) return prev;
      const [moved] = list.splice(idx, 1);
      list.splice(nextIdx, 0, moved);
      return { ...prev, abilities: list };
    });
  };

  const handleRemoveMonsterAbility = (abilityId) => {
    setForm((prev) => ({
      ...prev,
      abilities: (prev.abilities || []).filter((ab) => ab.id !== abilityId),
    }));
  };

  const handleRemoveListItem = (field, itemId) => {
    setForm((prev) => ({
      ...prev,
      [field]: (prev[field] || []).filter((it) => it.id !== itemId),
    }));
  };

  const validateBeforeSubmit = () => {
    const cleanName = form.name.trim();
    if (!cleanName) {
      setLocalError('กรุณาตั้งชื่อตัวละคร');
      return false;
    }
    const trimmedAvatar = form.avatarUrl.trim();
    if (
      trimmedAvatar &&
      !trimmedAvatar.startsWith('data:image/') &&
      !/^https?:\/\//i.test(trimmedAvatar)
    ) {
      setLocalError('ลิงก์รูปต้องขึ้นต้นด้วย https:// หรืออัปโหลดไฟล์จากเครื่อง');
      return false;
    }
    setLocalError('');
    return true;
  };

  const buildPayload = () => {
    const maxHp = parseClampedInt(form.maxHp, 12, 1, 999);
    const hp = isEditingBoardToken
      ? parseClampedInt(form.hp, maxHp, 0, maxHp)
      : maxHp;
    const dexMod = parseClampedInt(form.dexMod, 0, -5, 12);

    const parsedStatMods = {};
    let hasCustomStat = false;
    for (const { key } of EXTRA_STAT_KEYS) {
      const raw = String(form.statMods?.[key] ?? '').trim();
      if (raw !== '' && raw !== '-') {
        const val = Number(raw);
        if (Number.isFinite(val)) {
          parsedStatMods[key] = Math.max(-5, Math.min(12, Math.round(val)));
          hasCustomStat = true;
        }
      }
    }
    if (hasCustomStat) {
      parsedStatMods.DEX = dexMod;
    }

    const base = {
      name: form.name.trim(),
      title: form.title.trim(),
      role: form.role,
      icon: form.icon,
      avatarUrl: form.avatarUrl.trim(),
      color: form.color,
      size: Number(form.size) === 2 ? 2 : 1,
      hp,
      maxHp,
      ac: parseClampedInt(form.ac, 10, 1, 35),
      speedFt: parseClampedInt(form.speedFt, 5, 1, 20),
      dexMod,
      statMods: hasCustomStat ? parsedStatMods : null,
      lightRadiusFt: Math.max(0, Math.min(12, Math.round(Number(form.lightRadiusFt) || 0))),
      lightColor: form.lightColor || '#FB923C',
      darkvisionFt: Math.max(0, Math.min(16, Math.round(Number(form.darkvisionFt) || 0))),
      hideName: Boolean(form.hideName),
      hiddenName: form.hiddenName.trim() || '???',
      dialogueScript: form.dialogueScript,
    };

    if (!isEditingHero) {
      base.gold = sanitizeGold(form.gold);
      base.inventory = sanitizeInventoryList(form.inventory);
      base.isMerchant = form.role === 'npc' ? Boolean(form.isMerchant) : false;
      base.merchantTitle = form.role === 'npc' ? form.merchantTitle.trim().slice(0, 48) : '';
      base.shopStock = form.role === 'npc' ? sanitizeInventoryList(form.shopStock) : [];
      base.abilities = form.role === 'monster' ? sanitizeMonsterAbilities(form.abilities) : [];
    }

    return base;
  };

  const handleSaveBoardToken = (e) => {
    e.preventDefault();
    if (!roomCode || compressing || !validateBeforeSubmit()) return;
    socketActions.updateTokenMeta(roomCode, editingToken.id, buildPayload());
    onClose();
  };

  const handleSaveBoardAsPreset = () => {
    if (!roomCode || compressing || presetSavedNotice || !validateBeforeSubmit()) return;
    socketActions.upsertPreset(roomCode, buildPayload());
    setPresetSavedNotice(true);
    if (savedNoticeTimerRef.current) clearTimeout(savedNoticeTimerRef.current);
    savedNoticeTimerRef.current = setTimeout(() => {
      setPresetSavedNotice(false);
    }, 2400);
  };

  const handleSpawnOnly = () => {
    if (!roomCode || compressing || !validateBeforeSubmit()) return;
    socketActions.spawnPreset({
      roomCode,
      customToken: buildPayload(),
    });
    onClose();
  };

  const handleSavePreset = (alsoSpawn = false) => {
    if (!roomCode || compressing || !validateBeforeSubmit()) return;
    const payload = buildPayload();
    socketActions.upsertPreset(roomCode, {
      ...payload,
      presetId: editingPresetId || undefined,
    });
    if (alsoSpawn) {
      socketActions.spawnPreset({
        roomCode,
        customToken: payload,
      });
      onClose();
    } else {
      setEditingPresetId('');
      setTab('presets');
    }
  };

  const handleEditPreset = (preset) => {
    setEditingPresetId(preset.presetId);
    const nextForm = formFromSource(preset);
    setForm(nextForm);
    setShowExtraStats(Object.values(nextForm.statMods).some((v) => v !== ''));
    setUploadMeta(
      preset.avatarUrl?.startsWith('data:image/')
        ? `WebP ${Math.max(1, Math.round((preset.avatarUrl.length * 3) / 4 / 1024))} KB`
        : ''
    );
    setLocalError('');
    setTab('forge');
  };

  const handleStartNewInForge = () => {
    setEditingPresetId('');
    setForm(createDefaultForm('monster'));
    setShowExtraStats(false);
    setUploadMeta('');
    setLocalError('');
    setTab('forge');
  };

  const defaultBossPlaceholder = (statKey) => {
    if (form.size === 2) {
      if (statKey === 'STR' || statKey === 'CON') return '+3';
      if (statKey === 'INT' || statKey === 'WIS') return '+1';
      return '0';
    }
    return statKey === 'STR' || statKey === 'CON' ? '+1' : '0';
  };

  return createPortal(
    <>
      <AnimatePresence>
        {isOpen && (
          <div
            key="token-forge-backdrop"
            data-modal-layer="true"
            className="sheet-backdrop"
            onClick={onClose}
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 72,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 'calc(10px + var(--safe-top)) 10px calc(12px + var(--safe-bottom))',
              background: 'rgba(5, 7, 14, 0.76)',
              backdropFilter: 'blur(6px)',
            }}
          >
            <motion.div
              onClick={(e) => e.stopPropagation()}
              initial={{ opacity: 0, y: 18, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ duration: 0.18 }}
              className="glass-panel hud-interactive"
              style={{
                width: 'min(640px, 100%)',
                maxHeight: '90dvh',
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                boxShadow: '0 22px 58px rgba(0, 0, 0, 0.8)',
              }}
            >
              {/* หัวหน้าต่างคงที่ */}
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '13px 16px',
                  borderBottom: '1px solid rgba(255, 255, 255, 0.09)',
                  flexShrink: 0,
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                  <div
                    style={{
                      width: 34,
                      height: 34,
                      borderRadius: 10,
                      display: 'grid',
                      placeItems: 'center',
                      flexShrink: 0,
                      background: `${form.color}22`,
                      border: `1.5px solid ${form.color}`,
                    }}
                  >
                    <Wand2 size={17} color={form.color} />
                  </div>
                  <div
                    style={{
                      fontSize: '0.96rem',
                      fontWeight: 700,
                      color: '#FFFBEB',
                      lineHeight: 1.3,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {isEditingBoardToken
                      ? `แก้ไข ${editingToken.name}`
                      : editingPresetId
                        ? 'แก้ไขแม่แบบ'
                        : 'โรงหลอมโทเคน'}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost hud-icon-btn"
                  onClick={onClose}
                  style={{ width: 32, height: 32, minWidth: 32, minHeight: 32, padding: 0, flexShrink: 0 }}
                  aria-label="ปิดหน้าต่าง"
                >
                  <X size={16} />
                </button>
              </div>

              {/* พื้นที่เนื้อหาเลื่อนด้านใน */}
              <div
                style={{
                  flex: 1,
                  overflowY: 'auto',
                  WebkitOverflowScrolling: 'touch',
                  padding: '14px 16px calc(16px + var(--safe-bottom))',
                  display: 'grid',
                  gap: 12,
                  alignContent: 'start',
                }}
              >
                {!isEditingBoardToken && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                    <button
                      type="button"
                      className={tab === 'forge' ? 'btn-gold' : 'btn-ghost'}
                      onClick={() => setTab('forge')}
                      style={{
                        minHeight: 38,
                        padding: '8px 10px',
                        fontSize: '0.77rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Wand2 size={14} />
                      <span>{editingPresetId ? 'แก้ไขแม่แบบ' : 'สร้างใหม่'}</span>
                    </button>

                    <button
                      type="button"
                      className={tab === 'presets' ? 'btn-gold' : 'btn-ghost'}
                      onClick={() => setTab('presets')}
                      style={{
                        minHeight: 38,
                        padding: '8px 10px',
                        fontSize: '0.77rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Bookmark size={14} />
                      <span>
                        คลังแม่แบบ {presets.length}/{TOKEN_FORGE_LIMITS.MAX_PRESETS_PER_ROOM}
                      </span>
                    </button>
                  </div>
                )}

                {tab === 'forge' && (
                  <form
                    onSubmit={
                      isEditingBoardToken
                        ? handleSaveBoardToken
                        : (e) => {
                            e.preventDefault();
                            handleSpawnOnly();
                          }
                    }
                    style={{ display: 'grid', gap: 12 }}
                  >
                    {/* พรีวิวรูป ประเภท และขนาด */}
                    <div
                      style={{
                        display: 'flex',
                        gap: 12,
                        alignItems: 'center',
                        flexWrap: 'wrap',
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: 'rgba(10, 12, 22, 0.74)',
                        border: `1px solid ${form.color}44`,
                      }}
                    >
                      <div style={{ position: 'relative', flexShrink: 0 }}>
                        <AvatarThumb
                          src={form.avatarUrl}
                          alt="Portrait"
                          icon={form.icon}
                          color={form.color}
                          size={66}
                          fontSize={30}
                        />
                        <span
                          className="font-display"
                          style={{
                            position: 'absolute',
                            bottom: -4,
                            right: -4,
                            padding: '1px 6px',
                            borderRadius: 999,
                            fontSize: '0.62rem',
                            fontWeight: 800,
                            background: form.size === 2 ? '#F59E0B' : '#1E2438',
                            color: form.size === 2 ? '#0D101B' : '#E2E8F0',
                            border: `1px solid ${form.size === 2 ? '#FDE68A' : 'rgba(255,255,255,0.22)'}`,
                          }}
                        >
                          {form.size === 2 ? '2×2' : '1×1'}
                        </span>
                      </div>

                      <div style={{ flex: '1 1 220px', display: 'grid', gap: 7 }}>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                          {!isEditingHero && (
                            <div style={{ display: 'inline-flex', gap: 4 }}>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => handleRoleSwitch('monster')}
                                style={{
                                  minHeight: 34,
                                  padding: '5px 10px',
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  color: form.role === 'monster' ? '#FFE4E6' : 'var(--text-muted)',
                                  borderColor: form.role === 'monster' ? '#FB7185' : 'var(--border-subtle)',
                                  background: form.role === 'monster' ? 'rgba(225, 29, 72, 0.28)' : 'transparent',
                                }}
                              >
                                <Flame size={13} /> มอนสเตอร์
                              </button>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => handleRoleSwitch('npc')}
                                style={{
                                  minHeight: 34,
                                  padding: '5px 10px',
                                  fontSize: '0.73rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 5,
                                  color: form.role === 'npc' ? '#D1FAE5' : 'var(--text-muted)',
                                  borderColor: form.role === 'npc' ? '#6EE7B7' : 'var(--border-subtle)',
                                  background: form.role === 'npc' ? 'rgba(16, 185, 129, 0.24)' : 'transparent',
                                }}
                              >
                                <User size={13} /> NPC
                              </button>
                            </div>
                          )}

                          <div style={{ display: 'inline-flex', gap: 4, marginLeft: 'auto' }}>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => updateField('size', 1)}
                              style={{
                                minHeight: 34,
                                padding: '5px 9px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                color: form.size === 1 ? '#FFFBEB' : 'var(--text-muted)',
                                borderColor: form.size === 1 ? 'var(--gold)' : 'var(--border-subtle)',
                                background: form.size === 1 ? 'rgba(242, 198, 121, 0.18)' : 'transparent',
                              }}
                            >
                              1×1 ปกติ
                            </button>
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => updateField('size', 2)}
                              style={{
                                minHeight: 34,
                                padding: '5px 9px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                                color: form.size === 2 ? '#FEF3C7' : 'var(--text-muted)',
                                borderColor: form.size === 2 ? '#F59E0B' : 'var(--border-subtle)',
                                background: form.size === 2 ? 'rgba(245, 158, 11, 0.26)' : 'transparent',
                              }}
                            >
                              <Crown size={13} /> 2×2 บอส
                            </button>
                          </div>
                        </div>

                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          <div style={{ position: 'relative', flex: '1 1 170px', display: 'flex', alignItems: 'center' }}>
                            <LinkIcon size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 9, pointerEvents: 'none' }} />
                            <input
                              className="input-cozy"
                              value={form.urlDraft}
                              onChange={(e) => handleAvatarUrlChange(e.target.value)}
                              placeholder="ลิงก์รูปภาพ https://..."
                              style={{ padding: '7px 9px 7px 27px', fontSize: '0.8rem', width: '100%' }}
                            />
                          </div>
                          <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/webp,image/png,image/jpeg,image/*"
                            onChange={handleFileSelected}
                            style={{ display: 'none' }}
                          />
                          <button
                            type="button"
                            className="btn-gold"
                            disabled={compressing}
                            onClick={() => fileInputRef.current?.click()}
                            style={{
                              minHeight: 36,
                              padding: '6px 11px',
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            {compressing ? <Loader2 size={13} className="dice-orb-spinning" /> : <Upload size={13} />}
                            <span>{compressing ? 'กำลังแปลง...' : 'อัปโหลด'}</span>
                          </button>
                          {form.avatarUrl && (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                setForm((prev) => ({ ...prev, avatarUrl: '', urlDraft: '' }));
                                setUploadMeta('');
                              }}
                              aria-label="ลบรูป"
                              style={{ minHeight: 36, minWidth: 36, padding: '6px 8px', color: '#FDA4AF' }}
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>

                        {uploadMeta && (
                          <div
                            style={{
                              fontSize: '0.68rem',
                              color: '#4ADE80',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Check size={12} /> {uploadMeta}
                          </div>
                        )}
                      </div>
                    </div>

                    {/* ชื่อและตำแหน่ง */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))', gap: 8 }}>
                      <div style={{ display: 'grid', gap: 4 }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)' }}>
                          ชื่อตัวละคร
                        </label>
                        <input
                          className="input-cozy"
                          value={form.name}
                          onChange={(e) => updateField('name', e.target.value)}
                          maxLength={36}
                          placeholder="เช่น เอเลน่า ราชากอบลิน"
                          style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                        />
                      </div>
                      <div style={{ display: 'grid', gap: 4 }}>
                        <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                          ตำแหน่งหรือฉายา
                        </label>
                        <input
                          className="input-cozy"
                          value={form.title}
                          onChange={(e) => updateField('title', e.target.value)}
                          maxLength={48}
                          placeholder="เช่น พนักงานกิลด์นักผจญภัย"
                          style={{ padding: '8px 10px', fontSize: '0.85rem' }}
                        />
                      </div>
                    </div>

                    {/* ซ่อนชื่อจริง */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        flexWrap: 'wrap',
                        padding: '8px 11px',
                        borderRadius: 10,
                        background: 'rgba(10, 12, 22, 0.65)',
                        border: `1px solid ${form.hideName ? 'rgba(192, 132, 252, 0.5)' : 'var(--border-subtle)'}`,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => updateField('hideName', !form.hideName)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 7,
                          minHeight: 32,
                          background: 'transparent',
                          border: 'none',
                          padding: 0,
                          cursor: 'pointer',
                          color: form.hideName ? '#E9D5FF' : 'var(--text-muted)',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          textAlign: 'left',
                        }}
                      >
                        <span
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: 5,
                            flexShrink: 0,
                            display: 'grid',
                            placeItems: 'center',
                            background: form.hideName ? '#C084FC' : 'rgba(255,255,255,0.08)',
                            border: `1.5px solid ${form.hideName ? '#C084FC' : 'rgba(255,255,255,0.22)'}`,
                            color: '#0D101B',
                          }}
                        >
                          {form.hideName && <Check size={12} strokeWidth={3} />}
                        </span>
                        <EyeOff size={14} style={{ flexShrink: 0 }} />
                        <span>ซ่อนชื่อจริงจากผู้เล่น</span>
                      </button>

                      {form.hideName && (
                        <input
                          className="input-cozy"
                          value={form.hiddenName}
                          onChange={(e) => updateField('hiddenName', e.target.value)}
                          maxLength={32}
                          placeholder="ชื่อที่แสดงแทน เช่น ???"
                          style={{ padding: '6px 9px', fontSize: '0.8rem', width: 'min(180px, 100%)' }}
                        />
                      )}
                    </div>

                    {/* ไอคอนและสี */}
                    <div style={{ display: 'grid', gap: 6 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>ไอคอนและสีประจำตัว</span>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {TOKEN_COLOR_CHOICES.map((hex) => (
                            <button
                              key={hex}
                              type="button"
                              onClick={() => updateField('color', hex)}
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: '50%',
                                background: hex,
                                border:
                                  form.color.toLowerCase() === hex.toLowerCase()
                                    ? '2.5px solid #FFFBEB'
                                    : '1.5px solid rgba(255,255,255,0.25)',
                                boxShadow:
                                  form.color.toLowerCase() === hex.toLowerCase()
                                    ? `0 0 8px ${hex}`
                                    : 'none',
                                cursor: 'pointer',
                              }}
                            />
                          ))}
                        </div>
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                        {TOKEN_ICON_CHOICES.map((ic) => (
                          <button
                            key={ic}
                            type="button"
                            className="btn-ghost"
                            onClick={() => updateField('icon', ic)}
                            style={{
                              width: 34,
                              height: 34,
                              padding: 0,
                              fontSize: '1rem',
                              borderColor: form.icon === ic ? form.color : 'rgba(255,255,255,0.1)',
                              background: form.icon === ic ? `${form.color}28` : 'rgba(12,14,24,0.65)',
                            }}
                          >
                            {ic}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* ค่าพลังและแสงสว่าง */}
                    <div
                      style={{
                        display: 'grid',
                        gap: 9,
                        padding: '10px 12px',
                        borderRadius: 12,
                        background: 'rgba(10, 12, 22, 0.72)',
                        border: '1px solid var(--border-subtle)',
                      }}
                    >
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 7 }}>
                        <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#6EE7B7', fontWeight: 700 }}>
                          <span>Max HP</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            className="input-cozy font-display"
                            value={form.maxHp}
                            onChange={(e) => {
                              const v = sanitizeIntDraft(e.target.value, false);
                              setForm((prev) => ({
                                ...prev,
                                maxHp: v,
                                hp: isEditingBoardToken ? prev.hp : v,
                              }));
                            }}
                            style={{ padding: '7px 8px', fontSize: '0.88rem', textAlign: 'center' }}
                          />
                        </label>
                        {isEditingBoardToken && (
                          <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#A7F3D0', fontWeight: 700 }}>
                            <span>HP ปัจจุบัน</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              className="input-cozy font-display"
                              value={form.hp}
                              onChange={(e) => updateField('hp', sanitizeIntDraft(e.target.value, false))}
                              style={{ padding: '7px 8px', fontSize: '0.88rem', textAlign: 'center' }}
                            />
                          </label>
                        )}
                        <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#38BDF8', fontWeight: 700 }}>
                          <span>AC</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            className="input-cozy font-display"
                            value={form.ac}
                            onChange={(e) => updateField('ac', sanitizeIntDraft(e.target.value, false))}
                            style={{ padding: '7px 8px', fontSize: '0.88rem', textAlign: 'center' }}
                          />
                        </label>
                        <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#FDE68A', fontWeight: 700 }}>
                          <span>ระยะเดิน ft</span>
                          <input
                            type="text"
                            inputMode="numeric"
                            className="input-cozy font-display"
                            value={form.speedFt}
                            onChange={(e) => updateField('speedFt', sanitizeIntDraft(e.target.value, false))}
                            style={{ padding: '7px 8px', fontSize: '0.88rem', textAlign: 'center' }}
                          />
                        </label>
                        <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#C084FC', fontWeight: 700 }}>
                          <span>DEX Init</span>
                          <input
                            type="text"
                            inputMode="text"
                            className="input-cozy font-display"
                            value={form.dexMod}
                            onChange={(e) => updateField('dexMod', sanitizeIntDraft(e.target.value, true))}
                            placeholder="0"
                            style={{ padding: '7px 8px', fontSize: '0.88rem', textAlign: 'center' }}
                          />
                        </label>
                      </div>

                      {!isEditingHero && (
                        <div style={{ borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 7, display: 'grid', gap: 7 }}>
                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => setShowExtraStats((v) => !v)}
                            style={{
                              minHeight: 32,
                              padding: '4px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              color: showExtraStats ? 'var(--gold)' : 'var(--text-muted)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              gap: 6,
                            }}
                          >
                            <span>โบนัสค่าสถานะเพิ่มเติม</span>
                            {showExtraStats ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>

                          {showExtraStats && (
                            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 6 }}>
                              {EXTRA_STAT_KEYS.map(({ key, label, color }) => (
                                <label
                                  key={key}
                                  style={{ display: 'grid', gap: 3, fontSize: '0.68rem', color, fontWeight: 700, textAlign: 'center' }}
                                >
                                  <span>{label}</span>
                                  <input
                                    type="text"
                                    inputMode="text"
                                    className="input-cozy font-display"
                                    value={form.statMods[key] ?? ''}
                                    onChange={(e) => updateStatMod(key, e.target.value)}
                                    placeholder={defaultBossPlaceholder(key)}
                                    style={{ padding: '6px 6px', fontSize: '0.84rem', textAlign: 'center' }}
                                  />
                                </label>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.7rem', color: '#FDBA74', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Flame size={12} /> แสงไฟ
                          </span>
                          {LIGHT_PRESETS.map((lp) => {
                            const active = form.lightRadiusFt === lp.radiusFt;
                            return (
                              <button
                                key={lp.id}
                                type="button"
                                className="btn-ghost"
                                onClick={() =>
                                  setForm((prev) => ({
                                    ...prev,
                                    lightRadiusFt: lp.radiusFt,
                                    lightColor: lp.color,
                                  }))
                                }
                                style={{
                                  minHeight: 30,
                                  padding: '4px 8px',
                                  fontSize: '0.69rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: active ? '#FFFBEB' : 'var(--text-muted)',
                                  borderColor: active ? lp.color : 'rgba(255,255,255,0.1)',
                                  background: active ? `${lp.color}28` : 'transparent',
                                }}
                              >
                                <LightOptionIcon
                                  radiusFt={lp.radiusFt}
                                  color={active ? lp.color : 'var(--text-muted)'}
                                />
                                <span>{lp.radiusFt === 0 ? 'ปิด' : `${lp.radiusFt}ft`}</span>
                              </button>
                            );
                          })}
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.7rem', color: '#E9D5FF', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <Eye size={12} /> DV
                          </span>
                          {DARKVISION_OPTIONS.map((dv) => (
                            <button
                              key={dv}
                              type="button"
                              className="btn-ghost"
                              onClick={() => updateField('darkvisionFt', dv)}
                              style={{
                                minHeight: 30,
                                padding: '4px 8px',
                                fontSize: '0.69rem',
                                fontWeight: 700,
                                color: form.darkvisionFt === dv ? '#FFFBEB' : 'var(--text-muted)',
                                borderColor: form.darkvisionFt === dv ? '#C084FC' : 'rgba(255,255,255,0.1)',
                                background: form.darkvisionFt === dv ? 'rgba(192, 132, 252, 0.25)' : 'transparent',
                              }}
                            >
                              {dv === 0 ? 'ปิด' : `${dv}ft`}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* แผงตั้งค่าสกิลและท่าโจมตีของมอนสเตอร์ (8 แม่แบบ ปรับสี VFX อิสระ) */}
                    {!isEditingHero && form.role === 'monster' && (
                      <div
                        style={{
                          display: 'grid',
                          gap: 9,
                          padding: '10px 12px',
                          borderRadius: 12,
                          background: 'linear-gradient(155deg, rgba(42, 16, 30, 0.78), rgba(16, 12, 26, 0.92))',
                          border: '1px solid rgba(251, 113, 133, 0.38)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: '0.77rem',
                              fontWeight: 700,
                              color: '#FFE4E6',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Swords size={15} color="#FB7185" />
                            <span>สกิลและท่าโจมตีศัตรู</span>
                          </span>
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '1px 8px',
                              fontSize: '0.67rem',
                              color: form.abilities.length > 0 ? '#FDA4AF' : 'var(--text-muted)',
                              borderColor: form.abilities.length > 0 ? 'rgba(251, 113, 133, 0.5)' : 'var(--border-subtle)',
                            }}
                          >
                            {form.abilities.length}/8 ท่า
                          </span>
                        </div>

                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', lineHeight: 1.4 }}>
                          หากไม่ตั้งค่า ระบบจะใช้ท่าพื้นฐาน กรงเล็บจู่โจม และ พลังทมิฬทำลายล้าง ให้อัตโนมัติ
                        </div>

                        {/* ปุ่มเพิ่มด่วนแยกหมวดเวทย์ และหมวดกายภาพ */}
                        <div style={{ display: 'grid', gap: 6 }}>
                          {[
                            { key: 'magic', label: 'หมวดเวทย์', accent: '#C084FC', Icon: Sparkles },
                            { key: 'physical', label: 'หมวดกายภาพ', accent: '#FDBA74', Icon: Swords },
                            { key: 'tactical', label: 'หมวดยุทธวิธี', accent: '#38BDF8', Icon: Shield },
                          ].map(({ key, label, accent, Icon }) => (
                            <div key={key} style={{ display: 'grid', gap: 4 }}>
                              <div
                                style={{
                                  fontSize: '0.68rem',
                                  fontWeight: 700,
                                  color: accent,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Icon size={12} />
                                <span>{label}</span>
                              </div>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                                {MONSTER_SKILL_TEMPLATES.filter((t) => t.categoryGroup === key).map((tpl) => {
                                  const isFull = form.abilities.length >= 8;
                                  return (
                                    <button
                                      key={tpl.templateId}
                                      type="button"
                                      disabled={isFull}
                                      className="btn-ghost"
                                      onClick={() => handleAddMonsterAbility(tpl.templateId)}
                                      title={tpl.summary}
                                      style={{
                                        minHeight: 30,
                                        padding: '4px 9px',
                                        fontSize: '0.7rem',
                                        fontWeight: 700,
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: 5,
                                        color: '#FFFBEB',
                                        borderColor: `${tpl.defaultColor}66`,
                                        background: `${tpl.defaultColor}18`,
                                        opacity: isFull ? 0.42 : 1,
                                      }}
                                    >
                                      <span
                                        style={{
                                          width: 7,
                                          height: 7,
                                          borderRadius: '50%',
                                          background: tpl.defaultColor,
                                          flexShrink: 0,
                                        }}
                                      />
                                      <Plus size={11} />
                                      <span>{tpl.nameTh}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>

                        {/* รายการสกิลที่เพิ่มไว้ ปรับชื่อ ลูกเต๋า ระยะ โควต้า และสี VFX ได้ทุกท่า */}
                        {form.abilities.length === 0 ? (
                          <div
                            style={{
                              fontSize: '0.72rem',
                              color: '#CBD5E1',
                              opacity: 0.72,
                              padding: '9px 10px',
                              borderRadius: 9,
                              border: '1px dashed rgba(251, 113, 133, 0.28)',
                              textAlign: 'center',
                            }}
                          >
                            กำลังใช้ท่าพื้นฐาน 2 ท่า · แตะปุ่มด้านบนเพื่อเพิ่มสกิลเฉพาะตัว
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gap: 8 }}>
                            {form.abilities.map((ab, abIdx) => {
                              const tpl = MONSTER_TEMPLATE_MAP[ab.templateId];
                              if (!tpl) return null;
                              const isLine = tpl.targeting?.shape === 'line';
                              const isSelf = tpl.targeting?.shape === 'self';
                              const isSelfAura = tpl.targeting?.shape === 'self_aura';
                              const isHeal = tpl.roll?.effectType === 'heal';
                              const isShield = tpl.roll?.effectType === 'shield';
                              const isNoDice = Boolean(tpl.noDice);
                              const statusDef = ab.onHitStatus?.id ? ENEMY_STATUS_MAP[ab.onHitStatus.id] : null;
                              const colorHex = ab.vfxColor || tpl.defaultColor;

                              return (
                                <div
                                  key={ab.id}
                                  style={{
                                    padding: '9px 10px',
                                    borderRadius: 10,
                                    background: 'rgba(10, 12, 22, 0.84)',
                                    border: `1px solid ${colorHex}55`,
                                    borderLeft: `3.5px solid ${colorHex}`,
                                    display: 'grid',
                                    gap: 7,
                                  }}
                                >
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <span
                                      className="badge-pill"
                                      style={{
                                        padding: '2px 7px',
                                        fontSize: '0.64rem',
                                        fontWeight: 700,
                                        color: colorHex,
                                        borderColor: `${colorHex}66`,
                                        background: `${colorHex}1A`,
                                      }}
                                    >
                                      {isHeal ? <Heart size={10} /> : tpl.categoryGroup === 'tactical' ? <Shield size={10} /> : tpl.categoryGroup === 'magic' ? <Sparkles size={10} /> : <Swords size={10} />}
                                      <span>{tpl.tier}</span>
                                    </span>

                                    <input
                                      className="input-cozy"
                                      value={ab.nameTh}
                                      onChange={(e) =>
                                        handleUpdateMonsterAbility(ab.id, { nameTh: e.target.value.slice(0, 32) })
                                      }
                                      placeholder={tpl.nameTh}
                                      style={{ flex: '1 1 150px', padding: '5px 8px', fontSize: '0.78rem', fontWeight: 700 }}
                                    />

                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() => playSfx(tpl.sfx || tpl.templateId)}
                                      aria-label="ลองฟังเสียงสกิล"
                                      title="ลองฟังเสียงเอฟเฟกต์สกิลนี้"
                                      style={{ minHeight: 30, minWidth: 30, padding: '4px 6px', color: colorHex, borderColor: `${colorHex}55` }}
                                    >
                                      <Volume2 size={13} />
                                    </button>

                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      disabled={abIdx === 0}
                                      onClick={() => handleMoveMonsterAbility(ab.id, -1)}
                                      aria-label="เลื่อนสกิลขึ้น"
                                      title="เลื่อนขึ้น (ท่าแรกจะถูกเลือกอัตโนมัติเมื่อถึงเทิร์น)"
                                      style={{ minHeight: 30, minWidth: 28, padding: '4px 4px', opacity: abIdx === 0 ? 0.32 : 1 }}
                                    >
                                      <ChevronUp size={13} />
                                    </button>

                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      disabled={abIdx === form.abilities.length - 1}
                                      onClick={() => handleMoveMonsterAbility(ab.id, 1)}
                                      aria-label="เลื่อนสกิลลง"
                                      title="เลื่อนลง"
                                      style={{ minHeight: 30, minWidth: 28, padding: '4px 4px', opacity: abIdx === form.abilities.length - 1 ? 0.32 : 1 }}
                                    >
                                      <ChevronDown size={13} />
                                    </button>

                                    <button
                                      type="button"
                                      className="btn-ghost"
                                      onClick={() => handleRemoveMonsterAbility(ab.id)}
                                      aria-label="ลบสกิล"
                                      style={{ minHeight: 30, minWidth: 30, padding: '4px 6px', color: '#FDA4AF' }}
                                    >
                                      <Trash2 size={13} />
                                    </button>
                                  </div>

                                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 6 }}>
                                    <label style={{ display: 'grid', gap: 2, fontSize: '0.66rem', color: isHeal || isShield ? '#6EE7B7' : '#FDA4AF', fontWeight: 700 }}>
                                      <span>{isNoDice ? 'ผลสกิล' : isHeal ? 'ลูกเต๋าฮีล' : isShield ? 'ลูกเต๋าโล่' : 'ลูกเต๋าดาเมจ'}</span>
                                      {isNoDice ? (
                                        <div
                                          style={{
                                            padding: '5px 7px',
                                            borderRadius: 8,
                                            fontSize: '0.71rem',
                                            textAlign: 'center',
                                            color: '#E9D5FF',
                                            background: 'rgba(168, 85, 247, 0.14)',
                                            border: '1px solid rgba(192, 132, 252, 0.35)',
                                          }}
                                        >
                                          {tpl.flags?.saveOnly ? 'ทอย Save' : 'บัฟตัวเอง'}
                                        </div>
                                      ) : (
                                        <input
                                          type="text"
                                          className="input-cozy font-display"
                                          value={ab.effectDice}
                                          onChange={(e) =>
                                            handleUpdateMonsterAbility(ab.id, {
                                              effectDice: e.target.value.replace(/[^0-9dD+-]/g, '').slice(0, 14),
                                            })
                                          }
                                          placeholder={tpl.defaultDice}
                                          style={{ padding: '5px 7px', fontSize: '0.78rem', textAlign: 'center' }}
                                        />
                                      )}
                                    </label>

                                    <label style={{ display: 'grid', gap: 2, fontSize: '0.66rem', color: '#7DD3FC', fontWeight: 700 }}>
                                      <span>{isSelfAura ? 'รัศมีรอบตัว ft' : 'ระยะ ft'}</span>
                                      {isLine || isSelf ? (
                                        <div
                                          style={{
                                            padding: '5px 7px',
                                            borderRadius: 8,
                                            fontSize: '0.72rem',
                                            textAlign: 'center',
                                            color: '#E0F2FE',
                                            background: 'rgba(56, 189, 248, 0.14)',
                                            border: '1px solid rgba(56, 189, 248, 0.35)',
                                          }}
                                        >
                                          {isLine ? 'สุดขอบแมพ' : 'ใส่ตัวเอง'}
                                        </div>
                                      ) : (
                                        <input
                                          type="text"
                                          inputMode="numeric"
                                          className="input-cozy font-display"
                                          value={String(ab.rangeFt ?? tpl.defaultRangeFt)}
                                          onChange={(e) => {
                                            const rawNum = sanitizeIntDraft(e.target.value, false);
                                            const maxR = isSelfAura ? 5 : 12;
                                            handleUpdateMonsterAbility(ab.id, {
                                              rangeFt: rawNum === '' ? '' : Math.max(1, Math.min(maxR, Number(rawNum))),
                                            });
                                          }}
                                          onBlur={() =>
                                            handleUpdateMonsterAbility(ab.id, {
                                              rangeFt: parseClampedInt(ab.rangeFt, tpl.defaultRangeFt, 1, isSelfAura ? 5 : 12),
                                            })
                                          }
                                          style={{ padding: '5px 7px', fontSize: '0.78rem', textAlign: 'center' }}
                                        />
                                      )}
                                    </label>

                                    <label style={{ display: 'grid', gap: 2, fontSize: '0.66rem', color: '#FDE68A', fontWeight: 700 }}>
                                      <span>โควต้าต่อศึก 0 ไม่จำกัด</span>
                                      <input
                                        type="text"
                                        inputMode="numeric"
                                        className="input-cozy font-display"
                                        value={String(ab.maxUses ?? 0)}
                                        onChange={(e) => {
                                          const rawNum = sanitizeIntDraft(e.target.value, false);
                                          handleUpdateMonsterAbility(ab.id, {
                                            maxUses: rawNum === '' ? 0 : Math.max(0, Math.min(9, Number(rawNum))),
                                          });
                                        }}
                                        style={{ padding: '5px 7px', fontSize: '0.78rem', textAlign: 'center' }}
                                      />
                                    </label>
                                  </div>

                                  {/* ตัวปรับสี VFX ของสกิลนี้ */}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                                      <span
                                        style={{
                                          fontSize: '0.66rem',
                                          color: 'var(--text-muted)',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 3,
                                        }}
                                      >
                                        <Palette size={11} color={colorHex} /> สีเอฟเฟกต์
                                      </span>
                                      {MONSTER_VFX_COLOR_PRESETS.map((c) => {
                                        const active = colorHex.toLowerCase() === c.hex.toLowerCase();
                                        return (
                                          <button
                                            key={c.hex}
                                            type="button"
                                            title={c.label}
                                            onClick={() => handleUpdateMonsterAbility(ab.id, { vfxColor: c.hex })}
                                            style={{
                                              width: 18,
                                              height: 18,
                                              borderRadius: '50%',
                                              background: c.hex,
                                              border: active
                                                ? '2px solid #FFFBEB'
                                                : '1px solid rgba(255,255,255,0.28)',
                                              boxShadow: active ? `0 0 7px ${c.hex}` : 'none',
                                              cursor: 'pointer',
                                              padding: 0,
                                            }}
                                          />
                                        );
                                      })}
                                      <label
                                        title="เลือกสีอิสระ"
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 4,
                                          cursor: 'pointer',
                                          fontSize: '0.64rem',
                                          color: '#E2E8F0',
                                          padding: '1px 6px',
                                          borderRadius: 999,
                                          border: `1px solid ${colorHex}66`,
                                          background: 'rgba(255,255,255,0.06)',
                                        }}
                                      >
                                        <input
                                          type="color"
                                          value={/^#[0-9a-fA-F]{6}$/.test(colorHex) ? colorHex : '#E11D48'}
                                          onChange={(e) =>
                                            handleUpdateMonsterAbility(ab.id, {
                                              vfxColor: e.target.value.toUpperCase(),
                                            })
                                          }
                                          style={{
                                            width: 14,
                                            height: 14,
                                            padding: 0,
                                            border: 'none',
                                            background: 'transparent',
                                            cursor: 'pointer',
                                          }}
                                        />
                                        <span className="font-display">{colorHex}</span>
                                      </label>
                                    </div>
                                  </div>

                                  {tpl.allowOnHitStatus && (
                                    <div
                                      style={{
                                        display: 'grid',
                                        gap: 6,
                                        padding: '7px 8px',
                                        borderRadius: 8,
                                        background: 'rgba(255, 255, 255, 0.03)',
                                        border: statusDef
                                          ? `1px solid ${statusDef.color}55`
                                          : '1px solid rgba(255, 255, 255, 0.08)',
                                      }}
                                    >
                                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                        <span style={{ fontSize: '0.65rem', fontWeight: 700, color: statusDef ? statusDef.color : '#CBD5E1' }}>
                                          สถานะแถมท้าย (Auto Save)
                                        </span>
                                        <select
                                          className="input-cozy"
                                          value={ab.onHitStatus?.id || ''}
                                          onChange={(e) => {
                                            const nextId = e.target.value;
                                            if (!nextId) {
                                              handleUpdateMonsterAbility(ab.id, { onHitStatus: null });
                                              return;
                                            }
                                            const nextDef = ENEMY_STATUS_MAP[nextId];
                                            handleUpdateMonsterAbility(ab.id, {
                                              onHitStatus: {
                                                id: nextId,
                                                dc: Number(ab.onHitStatus?.dc || 0),
                                                durationTurns: nextDef?.defaultDuration || 1,
                                                dotDice: nextDef?.hasDot ? nextDef.defaultDotDice : '',
                                              },
                                            });
                                          }}
                                          style={{ flex: '1 1 140px', padding: '4px 7px', fontSize: '0.73rem' }}
                                        >
                                          {!tpl.flags?.saveOnly && <option value="">ไม่มีสถานะ</option>}
                                          {ENEMY_STATUS_CATALOG.map((st) => (
                                            <option key={st.id} value={st.id}>
                                              {st.icon} {st.label} (ต้าน {st.saveStat})
                                            </option>
                                          ))}
                                        </select>
                                      </div>

                                      {statusDef && (
                                        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 6 }}>
                                          <label style={{ display: 'grid', gap: 2, fontSize: '0.63rem', color: '#93C5FD', fontWeight: 700 }}>
                                            <span>Save DC (0=ออโต้)</span>
                                            <input
                                              type="text"
                                              inputMode="numeric"
                                              className="input-cozy font-display"
                                              value={String(ab.onHitStatus?.dc ?? 0)}
                                              onChange={(e) => {
                                                const rawNum = sanitizeIntDraft(e.target.value, false);
                                                const val = rawNum === '' ? 0 : Math.min(20, Number(rawNum));
                                                handleUpdateMonsterAbility(ab.id, {
                                                  onHitStatus: { ...ab.onHitStatus, dc: val },
                                                });
                                              }}
                                              onBlur={() => {
                                                const cur = Number(ab.onHitStatus?.dc || 0);
                                                const safeDc = cur <= 0 ? 0 : Math.max(8, Math.min(20, cur));
                                                handleUpdateMonsterAbility(ab.id, {
                                                  onHitStatus: { ...ab.onHitStatus, dc: safeDc },
                                                });
                                              }}
                                              style={{ padding: '4px 6px', fontSize: '0.74rem', textAlign: 'center' }}
                                            />
                                          </label>

                                          <label style={{ display: 'grid', gap: 2, fontSize: '0.63rem', color: '#FDE68A', fontWeight: 700 }}>
                                            <span>นานกี่เทิร์น (1-{statusDef.maxDuration})</span>
                                            <input
                                              type="text"
                                              inputMode="numeric"
                                              className="input-cozy font-display"
                                              value={String(ab.onHitStatus?.durationTurns ?? statusDef.defaultDuration)}
                                              onChange={(e) => {
                                                const rawNum = sanitizeIntDraft(e.target.value, false);
                                                handleUpdateMonsterAbility(ab.id, {
                                                  onHitStatus: {
                                                    ...ab.onHitStatus,
                                                    durationTurns: rawNum === '' ? '' : Math.max(1, Math.min(statusDef.maxDuration, Number(rawNum))),
                                                  },
                                                });
                                              }}
                                              onBlur={() =>
                                                handleUpdateMonsterAbility(ab.id, {
                                                  onHitStatus: {
                                                    ...ab.onHitStatus,
                                                    durationTurns: parseClampedInt(
                                                      ab.onHitStatus?.durationTurns,
                                                      statusDef.defaultDuration,
                                                      1,
                                                      statusDef.maxDuration
                                                    ),
                                                  },
                                                })
                                              }
                                              style={{ padding: '4px 6px', fontSize: '0.74rem', textAlign: 'center' }}
                                            />
                                          </label>

                                          {statusDef.hasDot && (
                                            <label style={{ display: 'grid', gap: 2, fontSize: '0.63rem', color: statusDef.color, fontWeight: 700 }}>
                                              <span>ดาเมจต้นเทิร์น</span>
                                              <input
                                                type="text"
                                                className="input-cozy font-display"
                                                value={ab.onHitStatus?.dotDice || statusDef.defaultDotDice}
                                                onChange={(e) =>
                                                  handleUpdateMonsterAbility(ab.id, {
                                                    onHitStatus: {
                                                      ...ab.onHitStatus,
                                                      dotDice: e.target.value.replace(/[^0-9dD+-]/g, '').slice(0, 12),
                                                    },
                                                  })
                                                }
                                                placeholder={statusDef.defaultDotDice}
                                                style={{ padding: '4px 6px', fontSize: '0.74rem', textAlign: 'center' }}
                                              />
                                            </label>
                                          )}
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  <div style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                                    {tpl.summary}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}

                    {/* แผงสิ่งของติดตัว โทนน้ำตาลหนังอุ่น */}
                    {!isEditingHero && (
                      <div
                        style={{
                          display: 'grid',
                          gap: 9,
                          padding: '10px 12px',
                          borderRadius: 12,
                          background: 'linear-gradient(155deg, rgba(48, 33, 24, 0.85), rgba(28, 19, 14, 0.92))',
                          border: '1px solid rgba(214, 168, 122, 0.34)',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                          <span
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              color: '#FEF3C7',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                            }}
                          >
                            <Backpack size={15} color="#F5D08A" />
                            <span>
                              {form.role === 'monster' ? 'สมบัติและของดรอปติดตัว' : 'สิ่งของและเงินติดตัว'}
                            </span>
                          </span>

                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <CincoinIcon size={15} />
                            <input
                              type="text"
                              inputMode="numeric"
                              className="input-cozy font-display"
                              value={form.gold}
                              onChange={(e) => updateField('gold', sanitizeIntDraft(e.target.value, false))}
                              placeholder="0"
                              style={{ width: 84, padding: '4px 8px', fontSize: '0.82rem', textAlign: 'right' }}
                              title={`จำนวน ${CURRENCY.name}`}
                            />
                            <span style={{ fontSize: '0.7rem', color: '#FDE68A', fontWeight: 700 }}>
                              {CURRENCY.name}
                            </span>
                            <button
                              type="button"
                              className="btn-gold"
                              onClick={() =>
                                setItemComposer({ open: true, targetField: 'inventory', editingItem: null })
                              }
                              style={{
                                minHeight: 30,
                                padding: '4px 9px',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Plus size={12} /> เพิ่มไอเทม
                            </button>
                          </div>
                        </div>

                        {form.inventory.length === 0 ? (
                          <div
                            style={{
                              fontSize: '0.72rem',
                              color: '#D6BFA9',
                              padding: '9px 10px',
                              borderRadius: 9,
                              border: '1px dashed rgba(214, 168, 122, 0.25)',
                              textAlign: 'center',
                            }}
                          >
                            ยังไม่มีสิ่งของติดตัว
                          </div>
                        ) : (
                          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 7 }}>
                            {form.inventory.map((it) => (
                              <ItemCard
                                key={it.id}
                                item={it}
                                compact
                                actions={
                                  <>
                                    <button
                                      type="button"
                                      className="inv-btn inv-btn--sm"
                                      onClick={() =>
                                        setItemComposer({
                                          open: true,
                                          targetField: 'inventory',
                                          editingItem: it,
                                        })
                                      }
                                      aria-label="แก้ไขไอเทม"
                                    >
                                      <Pencil size={12} /> แก้ไข
                                    </button>
                                    <button
                                      type="button"
                                      className="inv-btn inv-btn--sm inv-btn--danger"
                                      onClick={() => handleRemoveListItem('inventory', it.id)}
                                      aria-label="ลบไอเทม"
                                    >
                                      <Trash2 size={12} />
                                    </button>
                                  </>
                                }
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* แผงแลกเปลี่ยนซื้อขาย โทนน้ำตาลทองอ่อน */}
                    {!isEditingHero && form.role === 'npc' && (
                      <div
                        style={{
                          display: 'grid',
                          gap: 9,
                          padding: '10px 12px',
                          borderRadius: 12,
                          background: 'linear-gradient(155deg, rgba(52, 38, 22, 0.85), rgba(30, 21, 13, 0.92))',
                          border: `1px solid ${form.isMerchant ? 'rgba(245, 208, 116, 0.56)' : 'rgba(245, 208, 116, 0.24)'}`,
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => updateField('isMerchant', !form.isMerchant)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 7,
                              minHeight: 32,
                              background: 'transparent',
                              border: 'none',
                              padding: 0,
                              cursor: 'pointer',
                              color: form.isMerchant ? '#FEF08A' : '#D6BFA9',
                              fontSize: '0.76rem',
                              fontWeight: 700,
                            }}
                          >
                            <span
                              style={{
                                width: 18,
                                height: 18,
                                borderRadius: 5,
                                flexShrink: 0,
                                display: 'grid',
                                placeItems: 'center',
                                background: form.isMerchant ? '#FACC15' : 'rgba(255,255,255,0.08)',
                                border: `1.5px solid ${form.isMerchant ? '#FACC15' : 'rgba(255,255,255,0.22)'}`,
                                color: '#191510',
                              }}
                            >
                              {form.isMerchant && <Check size={12} strokeWidth={3} />}
                            </span>
                            <ArrowLeftRight size={14} />
                            <span>เปิดแลกเปลี่ยนซื้อขาย</span>
                          </button>
                        </div>

                        {form.isMerchant && (
                          <div style={{ display: 'grid', gap: 8 }}>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                              <input
                                className="input-cozy"
                                value={form.merchantTitle}
                                onChange={(e) => updateField('merchantTitle', e.target.value)}
                                maxLength={48}
                                placeholder="ชื่อร้านหรือหัวข้อแลกเปลี่ยน เช่น ร้านโอสถพฤกษา"
                                style={{ flex: '1 1 200px', padding: '7px 10px', fontSize: '0.8rem' }}
                              />
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() =>
                                  setItemComposer({ open: true, targetField: 'shopStock', editingItem: null })
                                }
                                style={{
                                  minHeight: 34,
                                  padding: '5px 10px',
                                  fontSize: '0.72rem',
                                  fontWeight: 700,
                                  color: '#FEF08A',
                                  borderColor: 'rgba(245, 208, 116, 0.48)',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                }}
                              >
                                <Plus size={12} /> สินค้าในร้าน {form.shopStock.length}
                              </button>
                            </div>

                            {form.shopStock.length > 0 && (
                              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 7 }}>
                                {form.shopStock.map((it) => (
                                  <ItemCard
                                    key={it.id}
                                    item={it}
                                    compact
                                    actions={
                                      <>
                                        <button
                                          type="button"
                                          className="inv-btn inv-btn--sm"
                                          onClick={() =>
                                            setItemComposer({
                                              open: true,
                                              targetField: 'shopStock',
                                              editingItem: it,
                                            })
                                          }
                                          aria-label="แก้ไขสินค้า"
                                        >
                                          <Pencil size={12} />
                                        </button>
                                        <button
                                          type="button"
                                          className="inv-btn inv-btn--sm inv-btn--danger"
                                          onClick={() => handleRemoveListItem('shopStock', it.id)}
                                          aria-label="ลบสินค้า"
                                        >
                                          <Trash2 size={12} />
                                        </button>
                                      </>
                                    }
                                  />
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* บทสนทนา */}
                    <div style={{ display: 'grid', gap: 5 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                        <label style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          <MessageSquare size={13} /> บทสนทนา
                        </label>
                        <span
                          className="badge-pill"
                          style={{
                            padding: '1px 8px',
                            fontSize: '0.67rem',
                            color: parsedLines.length > 0 ? '#6EE7B7' : 'var(--text-muted)',
                            borderColor: parsedLines.length > 0 ? 'rgba(110, 231, 183, 0.45)' : 'var(--border-subtle)',
                          }}
                        >
                          {parsedLines.length} ประโยค
                        </span>
                      </div>
                      <textarea
                        className="input-cozy"
                        rows={3}
                        maxLength={TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH}
                        value={form.dialogueScript}
                        onChange={(e) => updateField('dialogueScript', e.target.value)}
                        placeholder="ใช้เครื่องหมาย / คั่นแต่ละประโยค เช่น ยินดีต้อนรับ / ช่วงนี้มีข่าวลือเรื่องเหมืองทางเหนือ"
                        style={{ padding: '8px 10px', fontSize: '0.84rem', resize: 'vertical', lineHeight: 1.5 }}
                      />
                    </div>

                    {localError && (
                      <div
                        style={{
                          fontSize: '0.76rem',
                          color: '#FDA4AF',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 6,
                        }}
                      >
                        <AlertTriangle size={14} /> {localError}
                      </div>
                    )}

                    {/* ปุ่มบันทึก */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, paddingTop: 2 }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={onClose}
                        style={{ minHeight: 40, padding: '9px 13px', fontSize: '0.78rem' }}
                      >
                        ยกเลิก
                      </button>

                      {isEditingBoardToken ? (
                        <>
                          {!isEditingHero && (
                            <button
                              type="button"
                              disabled={compressing || presetSavedNotice}
                              className="btn-ghost"
                              onClick={handleSaveBoardAsPreset}
                              style={{
                                minHeight: 40,
                                padding: '9px 12px',
                                fontSize: '0.77rem',
                                color: presetSavedNotice ? '#4ADE80' : '#7DD3FC',
                                borderColor: presetSavedNotice
                                  ? 'rgba(74, 222, 128, 0.55)'
                                  : 'rgba(56, 189, 248, 0.45)',
                                background: presetSavedNotice ? 'rgba(74, 222, 128, 0.14)' : undefined,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              {presetSavedNotice ? <Check size={14} /> : <Bookmark size={14} />}
                              <span>{presetSavedNotice ? 'เก็บลงคลังแล้ว' : 'เก็บเป็นแม่แบบ'}</span>
                            </button>
                          )}
                          <button
                            type="submit"
                            disabled={compressing}
                            className="btn-gold"
                            style={{
                              flex: 1,
                              minWidth: 160,
                              minHeight: 40,
                              padding: '9px 14px',
                              fontSize: '0.82rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 6,
                            }}
                          >
                            <Check size={15} /> บันทึกการแก้ไข
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={compressing}
                            className="btn-ghost"
                            onClick={() => handleSavePreset(false)}
                            style={{
                              minHeight: 40,
                              padding: '9px 12px',
                              fontSize: '0.77rem',
                              fontWeight: 700,
                              color: '#7DD3FC',
                              borderColor: 'rgba(56, 189, 248, 0.48)',
                              background: 'rgba(56, 189, 248, 0.12)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <Bookmark size={14} /> {editingPresetId ? 'อัปเดตแม่แบบ' : 'เก็บลงคลัง'}
                          </button>

                          <button
                            type="button"
                            disabled={compressing}
                            className="btn-ghost"
                            onClick={handleSpawnOnly}
                            style={{
                              minHeight: 40,
                              padding: '9px 12px',
                              fontSize: '0.77rem',
                              fontWeight: 700,
                              color: '#FDE68A',
                              borderColor: 'rgba(242, 198, 121, 0.45)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 5,
                            }}
                          >
                            <Plus size={14} /> เสกลงฉาก
                          </button>

                          <button
                            type="button"
                            disabled={compressing}
                            className="btn-gold"
                            onClick={() => handleSavePreset(true)}
                            style={{
                              flex: 1,
                              minWidth: 150,
                              minHeight: 40,
                              padding: '9px 14px',
                              fontSize: '0.81rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 5,
                            }}
                          >
                            <Sparkles size={15} /> เก็บและเสกลงฉาก
                          </button>
                        </>
                      )}
                    </div>
                  </form>
                )}

                {tab === 'presets' && (
                  <div style={{ display: 'grid', gap: 10 }}>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                      <div style={{ position: 'relative', flex: '1 1 180px', display: 'flex', alignItems: 'center' }}>
                        <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
                        <input
                          className="input-cozy"
                          value={searchText}
                          onChange={(e) => setSearchText(e.target.value)}
                          placeholder="ค้นหาชื่อหรือตำแหน่ง"
                          style={{ padding: '7px 10px 7px 30px', fontSize: '0.82rem', width: '100%' }}
                        />
                      </div>

                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        {[
                          { id: 'all', label: 'ทั้งหมด', Icon: null },
                          { id: 'monster', label: 'มอนสเตอร์', Icon: Flame },
                          { id: 'npc', label: 'NPC', Icon: User },
                        ].map(({ id, label, Icon }) => (
                          <button
                            key={id}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setRoleFilter(id)}
                            style={{
                              minHeight: 34,
                              padding: '5px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              color: roleFilter === id ? 'var(--gold)' : 'var(--text-muted)',
                              borderColor: roleFilter === id ? 'var(--gold)' : 'var(--border-subtle)',
                              background: roleFilter === id ? 'rgba(242, 198, 121, 0.14)' : 'transparent',
                            }}
                          >
                            {Icon && <Icon size={12} />}
                            <span>{label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    {filteredPresets.length === 0 ? (
                      <div
                        style={{
                          padding: '28px 16px',
                          borderRadius: 12,
                          textAlign: 'center',
                          background: 'rgba(10, 12, 22, 0.65)',
                          border: '1px dashed rgba(255, 255, 255, 0.16)',
                          display: 'grid',
                          gap: 8,
                          justifyItems: 'center',
                        }}
                      >
                        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                          {presets.length === 0
                            ? 'ยังไม่มีแม่แบบในคลัง'
                            : 'ไม่พบแม่แบบที่ค้นหา'}
                        </div>
                        <button
                          type="button"
                          className="btn-gold"
                          onClick={handleStartNewInForge}
                          style={{
                            minHeight: 38,
                            padding: '7px 13px',
                            fontSize: '0.76rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                          }}
                        >
                          <Plus size={14} /> สร้างแม่แบบใหม่
                        </button>
                      </div>
                    ) : (
                      <div style={{ display: 'grid', gap: 7 }}>
                        {filteredPresets.map((preset) => {
                          const lineCount = parseDialogueScript(preset.dialogueScript).length;
                          const lootCount = Array.isArray(preset.inventory) ? preset.inventory.length : 0;
                          const abilityCount = Array.isArray(preset.abilities) ? preset.abilities.length : 0;
                          const presetGold = sanitizeGold(preset.gold);
                          const confirming = confirmDeleteId === preset.presetId;

                          return (
                            <div
                              key={preset.presetId}
                              style={{
                                padding: '9px 11px',
                                borderRadius: 11,
                                background: 'rgba(12, 14, 24, 0.82)',
                                border: `1px solid ${preset.color || '#F2C679'}44`,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                gap: 10,
                                flexWrap: 'wrap',
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: '1 1 200px' }}>
                                <AvatarThumb
                                  src={preset.avatarUrl}
                                  alt={preset.name}
                                  icon={preset.icon}
                                  color={preset.color}
                                  size={44}
                                  fontSize={20}
                                />

                                <div style={{ minWidth: 0 }}>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                    <strong style={{ fontSize: '0.84rem', color: preset.color || '#FFFBEB' }}>
                                      {preset.name}
                                    </strong>
                                    {preset.size === 2 && (
                                      <span
                                        className="badge-pill font-display"
                                        style={{
                                          padding: '1px 6px',
                                          fontSize: '0.62rem',
                                          color: '#FDE68A',
                                          borderColor: '#F59E0B',
                                          background: 'rgba(245, 158, 11, 0.2)',
                                        }}
                                      >
                                        2×2 บอส
                                      </span>
                                    )}
                                    {preset.isMerchant && (
                                      <span
                                        className="badge-pill"
                                        style={{
                                          padding: '1px 7px',
                                          fontSize: '0.62rem',
                                          color: '#FEF08A',
                                          borderColor: 'rgba(245, 208, 116, 0.55)',
                                          background: 'rgba(161, 98, 7, 0.26)',
                                        }}
                                      >
                                        <ArrowLeftRight size={10} /> แลกเปลี่ยนซื้อขาย
                                      </span>
                                    )}
                                    {preset.hideName && (
                                      <span
                                        style={{
                                          fontSize: '0.66rem',
                                          color: '#C084FC',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: 3,
                                        }}
                                      >
                                        <Lock size={10} /> {preset.hiddenName || '???'}
                                      </span>
                                    )}
                                  </div>

                                  <div
                                    style={{
                                      fontSize: '0.7rem',
                                      color: 'var(--text-muted)',
                                      marginTop: 3,
                                      display: 'flex',
                                      alignItems: 'center',
                                      flexWrap: 'wrap',
                                      gap: 6,
                                    }}
                                  >
                                    {preset.title && <span>{preset.title}</span>}
                                    <span>HP {preset.hp} · AC {preset.ac} · {preset.speedFt}ft</span>
                                    {abilityCount > 0 && (
                                      <span style={{ color: '#FDA4AF', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                        <Swords size={11} /> {abilityCount} สกิล
                                      </span>
                                    )}
                                    {presetGold > 0 && (
                                      <span style={{ color: '#FACC15', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                        <Coins size={11} /> {formatCincoin(presetGold)}
                                      </span>
                                    )}
                                    {lootCount > 0 && (
                                      <span style={{ color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                        <Backpack size={11} /> {lootCount}
                                      </span>
                                    )}
                                    {lineCount > 0 && (
                                      <span style={{ color: '#6EE7B7', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                                        <MessageSquare size={11} /> {lineCount}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                                <button
                                  type="button"
                                  className="btn-gold"
                                  disabled={!roomCode}
                                  onClick={() => {
                                    if (!roomCode) return;
                                    socketActions.spawnPreset({
                                      roomCode,
                                      presetId: preset.presetId,
                                    });
                                    onClose();
                                  }}
                                  style={{
                                    minHeight: 36,
                                    padding: '6px 11px',
                                    fontSize: '0.73rem',
                                    fontWeight: 800,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  <Swords size={12} /> เสกลงฉาก
                                </button>

                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => handleEditPreset(preset)}
                                  aria-label="แก้ไขแม่แบบ"
                                  style={{ minHeight: 36, minWidth: 36, padding: '5px 8px', color: '#7DD3FC' }}
                                >
                                  <Edit3 size={14} />
                                </button>

                                {confirming ? (
                                  <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => {
                                      if (!roomCode) return;
                                      socketActions.deletePreset(roomCode, preset.presetId);
                                      setConfirmDeleteId('');
                                    }}
                                    style={{
                                      minHeight: 36,
                                      padding: '5px 9px',
                                      fontSize: '0.7rem',
                                      fontWeight: 800,
                                      color: '#FFF1F2',
                                      background: 'rgba(225, 29, 72, 0.72)',
                                      borderColor: '#FB7185',
                                    }}
                                  >
                                    ยืนยันลบ
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn-ghost"
                                    onClick={() => setConfirmDeleteId(preset.presetId)}
                                    aria-label="ลบแม่แบบ"
                                    style={{ minHeight: 36, minWidth: 36, padding: '5px 8px', color: '#FDA4AF' }}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      <ItemComposerModal
        open={itemComposer.open}
        title={
          itemComposer.targetField === 'shopStock'
            ? itemComposer.editingItem
              ? 'แก้ไขสินค้า'
              : 'เพิ่มสินค้าในร้าน'
            : itemComposer.editingItem
              ? 'แก้ไขสิ่งของติดตัว'
              : 'เพิ่มสิ่งของติดตัว'
        }
        subtitle=""
        initialItem={itemComposer.editingItem}
        templates={itemTemplates}
        submitLabel={itemComposer.editingItem ? 'บันทึก' : 'เพิ่มรายการ'}
        onSubmit={handleComposerSubmit}
        onClose={() =>
          setItemComposer({ open: false, targetField: 'inventory', editingItem: null })
        }
      />
    </>,
    document.body
  );
}