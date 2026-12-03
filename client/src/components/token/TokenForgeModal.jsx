import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Wand2,
  Bookmark,
  X,
  Upload,
  Link as LinkIcon,
  Trash2,
  Plus,
  Sparkles,
  EyeOff,
  MessageSquare,
  Loader2,
  Check,
  Edit3,
  Search,
  Flame,
  Eye,
  Swords,
} from 'lucide-react';
import { LIGHT_PRESETS } from '@shared/mapPresets.js';
import {
  TOKEN_COLOR_CHOICES,
  TOKEN_FORGE_LIMITS,
  TOKEN_ICON_CHOICES,
  parseDialogueScript,
} from '@shared/tokenForge.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { compressPortraitToWebp } from '../../utils/imageCompress.js';

const DARKVISION_OPTIONS = [0, 4, 6, 8];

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
    hp: isNpc ? 12 : 28,
    maxHp: isNpc ? 12 : 28,
    ac: isNpc ? 10 : 13,
    speedFt: isNpc ? 5 : 6,
    dexMod: isNpc ? 0 : 2,
    lightRadiusFt: 0,
    lightColor: '#FB923C',
    darkvisionFt: 0,
    hideName: false,
    hiddenName: '???',
    dialogueScript: '',
  };
}

function formFromSource(src) {
  if (!src) return createDefaultForm('monster');
  const avatar = src.avatarUrl || '';
  return {
    name: src.name || '',
    title: src.title || '',
    role: src.role || 'monster',
    icon: src.icon || (src.role === 'npc' ? '🏮' : '🐉'),
    avatarUrl: avatar,
    urlDraft: avatar.startsWith('data:image/') ? '' : avatar,
    color: src.color || (src.role === 'npc' ? '#6EE7B7' : '#FB7185'),
    size: Number(src.size) === 2 ? 2 : 1,
    hp: Number(src.hp ?? src.maxHp ?? 24),
    maxHp: Number(src.maxHp ?? src.hp ?? 24),
    ac: Number(src.ac ?? 12),
    speedFt: Number(src.speedFt ?? 6),
    dexMod: Number(src.dexMod ?? 1),
    lightRadiusFt: Number(src.lightRadiusFt ?? 0),
    lightColor: src.lightColor || '#FB923C',
    darkvisionFt: Number(src.darkvisionFt ?? 0),
    hideName: Boolean(src.hideName),
    hiddenName: src.hiddenName || '???',
    dialogueScript: src.dialogueScript || '',
  };
}

export default function TokenForgeModal({
  isOpen,
  onClose,
  roomCode,
  editingToken = null,
  initialTab = 'forge',
}) {
  const fileInputRef = useRef(null);
  const presets = useMapStore((s) => s.presets);

  const [tab, setTab] = useState(initialTab);
  const [form, setForm] = useState(() => createDefaultForm('monster'));
  const [editingPresetId, setEditingPresetId] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [uploadMeta, setUploadMeta] = useState('');
  const [localError, setLocalError] = useState('');

  // ตัวกรองคลังแม่แบบ
  const [searchText, setSearchText] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const isEditingBoardToken = Boolean(editingToken?.id);
  const isEditingHero = editingToken?.role === 'hero';

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId('');
      setLocalError('');
      return;
    }

    if (editingToken) {
      setTab('forge');
      setEditingPresetId('');
      setForm(formFromSource(editingToken));
      setUploadMeta(
        editingToken.avatarUrl?.startsWith('data:image/')
          ? `ใช้รูป Portrait ที่อัปโหลดอยู่ (~${Math.max(1, Math.round((editingToken.avatarUrl.length * 3) / 4 / 1024))} KB)`
          : ''
      );
    } else {
      setTab(initialTab || 'forge');
      setEditingPresetId('');
      setForm(createDefaultForm('monster'));
      setUploadMeta('');
    }
    setLocalError('');
  }, [isOpen, editingToken, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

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

  if (typeof document === 'undefined' || !isOpen) return null;

  const updateField = (key, value) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleRoleSwitch = (nextRole) => {
    if (isEditingHero) return;
    setForm((prev) => ({
      ...prev,
      role: nextRole,
      icon: prev.icon === '🐉' && nextRole === 'npc'
        ? '🏮'
        : prev.icon === '🏮' && nextRole === 'monster'
          ? '🐉'
          : prev.icon,
      color: prev.color === '#FB7185' && nextRole === 'npc'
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
      setUploadMeta(`แปลงเป็น ${res.format} (${res.width}×${res.height}px · ${res.approxKb} KB)`);
    } catch (err) {
      setLocalError(err?.message || 'อัปโหลดรูป Portrait ไม่สำเร็จ');
    } finally {
      setCompressing(false);
    }
  };

  const validateBeforeSubmit = () => {
    const cleanName = form.name.trim();
    if (!cleanName) {
      setLocalError('กรุณาตั้งชื่อมอนสเตอร์หรือ NPC');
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
    const maxHp = Math.max(1, Math.min(999, Math.round(Number(form.maxHp) || 12)));
    const hp = isEditingBoardToken
      ? Math.max(0, Math.min(maxHp, Math.round(Number(form.hp) || 0)))
      : maxHp;

    return {
      name: form.name.trim(),
      title: form.title.trim(),
      role: form.role,
      icon: form.icon,
      avatarUrl: form.avatarUrl.trim(),
      color: form.color,
      size: Number(form.size) === 2 ? 2 : 1,
      hp,
      maxHp,
      ac: Math.max(1, Math.min(35, Math.round(Number(form.ac) || 10))),
      speedFt: Math.max(1, Math.min(20, Math.round(Number(form.speedFt) || 5))),
      dexMod: Math.max(-5, Math.min(12, Math.round(Number(form.dexMod) || 0))),
      lightRadiusFt: Math.max(0, Math.min(12, Math.round(Number(form.lightRadiusFt) || 0))),
      lightColor: form.lightColor || '#FB923C',
      darkvisionFt: Math.max(0, Math.min(16, Math.round(Number(form.darkvisionFt) || 0))),
      hideName: Boolean(form.hideName),
      hiddenName: form.hiddenName.trim() || '???',
      dialogueScript: form.dialogueScript,
    };
  };

  const handleSaveBoardToken = (e) => {
    e.preventDefault();
    if (!roomCode || compressing || !validateBeforeSubmit()) return;
    socketActions.updateTokenMeta(roomCode, editingToken.id, buildPayload());
    onClose();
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
    setForm(formFromSource(preset));
    setUploadMeta(
      preset.avatarUrl?.startsWith('data:image/')
        ? `รูป Portrait WebP (~${Math.max(1, Math.round((preset.avatarUrl.length * 3) / 4 / 1024))} KB)`
        : ''
    );
    setLocalError('');
    setTab('forge');
  };

  const handleStartNewInForge = () => {
    setEditingPresetId('');
    setForm(createDefaultForm('monster'));
    setUploadMeta('');
    setLocalError('');
    setTab('forge');
  };

  return createPortal(
    <AnimatePresence>
      <div
        className="sheet-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 72,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14,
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
            width: 'min(620px, 100%)',
            maxHeight: '92dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: `${form.color}66`,
            boxShadow: `0 22px 58px rgba(0, 0, 0, 0.8), 0 0 34px ${form.color}22`,
            display: 'grid',
            gap: 13,
          }}
        >
          {/* หัวหน้าต่าง */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  display: 'grid',
                  placeItems: 'center',
                  background: `${form.color}22`,
                  border: `1.5px solid ${form.color}`,
                }}
              >
                <Wand2 size={17} color={form.color} />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#FFFBEB' }}>
                  {isEditingBoardToken
                    ? `แก้ไขโทเคน: ${editingToken.name}`
                    : editingPresetId
                      ? 'แก้ไขแม่แบบในคลัง (Token Forge)'
                      : 'โรงหลอมมอนสเตอร์ & NPC (Token Forge)'}
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                  อัปโหลดรูป Portrait WebP, ปรับขนาดบอส 2×2, ซ่อนชื่อ และใส่ชุดบทสนทนาคั่นด้วย "/"
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* แถบสลับแท็บ (ซ่อนเมื่อกำลังแก้ไขโทเคนเฉพาะตัวบนกระดาน) */}
          {!isEditingBoardToken && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className={tab === 'forge' ? 'btn-gold' : 'btn-ghost'}
                onClick={() => setTab('forge')}
                style={{
                  padding: '8px 10px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Wand2 size={14} />
                <span>{editingPresetId ? 'กำลังแก้ไขแม่แบบ' : 'สร้างมอนสเตอร์ / NPC ใหม่'}</span>
              </button>

              <button
                type="button"
                className={tab === 'presets' ? 'btn-gold' : 'btn-ghost'}
                onClick={() => setTab('presets')}
                style={{
                  padding: '8px 10px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Bookmark size={14} />
                <span>คลังแม่แบบ ({presets.length}/{TOKEN_FORGE_LIMITS.MAX_PRESETS_PER_ROOM})</span>
              </button>
            </div>
          )}

          {/* แท็บที่ 1: ฟอร์มสร้าง / แก้ไขโทเคน */}
          {tab === 'forge' && (
            <form
              onSubmit={isEditingBoardToken ? handleSaveBoardToken : (e) => { e.preventDefault(); handleSpawnOnly(); }}
              style={{ display: 'grid', gap: 12 }}
            >
              {/* ส่วนพรีวิวรูป Portrait + ประเภท + ขนาด 1×1 / 2×2 */}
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
                {/* วงกลมพรีวิวโทเคน */}
                <div style={{ position: 'relative', flexShrink: 0 }}>
                  <div
                    style={{
                      width: 68,
                      height: 68,
                      borderRadius: '50%',
                      overflow: 'hidden',
                      display: 'grid',
                      placeItems: 'center',
                      background: `radial-gradient(circle at 35% 30%, ${form.color}55, #141726)`,
                      border: `2.5px solid ${form.color}`,
                      boxShadow: `0 0 18px ${form.color}44`,
                      fontSize: 30,
                    }}
                  >
                    {form.avatarUrl ? (
                      <img
                        src={form.avatarUrl}
                        alt="Portrait"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                      />
                    ) : (
                      <span>{form.icon}</span>
                    )}
                  </div>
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

                {/* อัปโหลดรูป Portrait WebP / วางลิงก์ */}
                <div style={{ flex: '1 1 240px', display: 'grid', gap: 7 }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {!isEditingHero && (
                      <div style={{ display: 'inline-flex', gap: 4 }}>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleRoleSwitch('monster')}
                          style={{
                            padding: '5px 10px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            color: form.role === 'monster' ? '#FFE4E6' : 'var(--text-muted)',
                            borderColor: form.role === 'monster' ? '#FB7185' : 'var(--border-subtle)',
                            background: form.role === 'monster' ? 'rgba(225, 29, 72, 0.28)' : 'transparent',
                          }}
                        >
                          🐉 มอนสเตอร์
                        </button>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => handleRoleSwitch('npc')}
                          style={{
                            padding: '5px 10px',
                            fontSize: '0.74rem',
                            fontWeight: 700,
                            color: form.role === 'npc' ? '#D1FAE5' : 'var(--text-muted)',
                            borderColor: form.role === 'npc' ? '#6EE7B7' : 'var(--border-subtle)',
                            background: form.role === 'npc' ? 'rgba(16, 185, 129, 0.24)' : 'transparent',
                          }}
                        >
                          🏮 NPC / ชาวบ้าน
                        </button>
                      </div>
                    )}

                    <div style={{ display: 'inline-flex', gap: 4, marginLeft: 'auto' }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => updateField('size', 1)}
                        style={{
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
                          padding: '5px 9px',
                          fontSize: '0.72rem',
                          fontWeight: 700,
                          color: form.size === 2 ? '#FEF3C7' : 'var(--text-muted)',
                          borderColor: form.size === 2 ? '#F59E0B' : 'var(--border-subtle)',
                          background: form.size === 2 ? 'rgba(245, 158, 11, 0.26)' : 'transparent',
                        }}
                      >
                        👑 2×2 บอส
                      </button>
                    </div>
                  </div>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', flex: '1 1 180px', display: 'flex', alignItems: 'center' }}>
                      <LinkIcon size={13} color="var(--text-muted)" style={{ position: 'absolute', left: 9, pointerEvents: 'none' }} />
                      <input
                        className="input-cozy"
                        value={form.urlDraft}
                        onChange={(e) => handleAvatarUrlChange(e.target.value)}
                        placeholder="ลิงก์รูป Portrait https://..."
                        style={{ padding: '6px 9px 6px 27px', fontSize: '0.75rem', width: '100%' }}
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
                        padding: '6px 10px',
                        fontSize: '0.73rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      {compressing ? <Loader2 size={13} className="dice-orb-spinning" /> : <Upload size={13} />}
                      <span>{compressing ? 'แปลง WebP...' : 'อัปโหลดรูป'}</span>
                    </button>
                    {form.avatarUrl && (
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => {
                          setForm((prev) => ({ ...prev, avatarUrl: '', urlDraft: '' }));
                          setUploadMeta('');
                        }}
                        title="ลบรูป Portrait"
                        style={{ padding: '6px 7px', color: '#FDA4AF' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>

                  {uploadMeta && (
                    <div style={{ fontSize: '0.67rem', color: '#4ADE80' }}>✓ {uploadMeta}</div>
                  )}
                </div>
              </div>

              {/* ชื่อ + บทบาท/ตำแหน่ง + ซ่อนชื่อจริง */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)' }}>
                    ชื่อตัวละคร *
                  </label>
                  <input
                    className="input-cozy"
                    value={form.name}
                    onChange={(e) => updateField('name', e.target.value)}
                    maxLength={36}
                    placeholder="เช่น เอเลน่า, ราชากอบลิน..."
                    style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                  />
                </div>
                <div style={{ display: 'grid', gap: 4 }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    ตำแหน่ง / บทบาท (โชว์ใต้ชื่อในบทสนทนา)
                  </label>
                  <input
                    className="input-cozy"
                    value={form.title}
                    onChange={(e) => updateField('title', e.target.value)}
                    maxLength={48}
                    placeholder="เช่น พนักงานกิลด์นักผจญภัย..."
                    style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                  />
                </div>
              </div>

              {/* สวิตช์ซ่อนชื่อจริงจากผู้เล่น */}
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
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: form.hideName ? '#E9D5FF' : 'var(--text-muted)',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                  }}
                >
                  <span
                    style={{
                      width: 17,
                      height: 17,
                      borderRadius: 5,
                      display: 'grid',
                      placeItems: 'center',
                      background: form.hideName ? '#C084FC' : 'rgba(255,255,255,0.08)',
                      border: `1.5px solid ${form.hideName ? '#C084FC' : 'rgba(255,255,255,0.22)'}`,
                      color: '#0D101B',
                    }}
                  >
                    {form.hideName && <Check size={11} strokeWidth={3} />}
                  </span>
                  <EyeOff size={14} />
                  <span>ซ่อนชื่อจริงจากผู้เล่น (GM ยังเห็นชื่อจริง)</span>
                </button>

                {form.hideName && (
                  <input
                    className="input-cozy"
                    value={form.hiddenName}
                    onChange={(e) => updateField('hiddenName', e.target.value)}
                    maxLength={32}
                    placeholder="ชื่อที่ให้ผู้เล่นเห็น เช่น ???"
                    style={{ padding: '5px 9px', fontSize: '0.76rem', width: 170 }}
                  />
                )}
              </div>

              {/* ไอคอนสำรอง + สีกรอบ */}
              <div style={{ display: 'grid', gap: 6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>ไอคอน & สีประจำโทเคน</span>
                  <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap' }}>
                    {TOKEN_COLOR_CHOICES.map((hex) => (
                      <button
                        key={hex}
                        type="button"
                        onClick={() => updateField('color', hex)}
                        style={{
                          width: 20,
                          height: 20,
                          borderRadius: '50%',
                          background: hex,
                          border: form.color.toLowerCase() === hex.toLowerCase()
                            ? '2.5px solid #FFFBEB'
                            : '1.5px solid rgba(255,255,255,0.25)',
                          boxShadow: form.color.toLowerCase() === hex.toLowerCase()
                            ? `0 0 8px ${hex}`
                            : 'none',
                          cursor: 'pointer',
                        }}
                      />
                    ))}
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {TOKEN_ICON_CHOICES.map((ic) => (
                    <button
                      key={ic}
                      type="button"
                      className="btn-ghost"
                      onClick={() => updateField('icon', ic)}
                      style={{
                        width: 30,
                        height: 30,
                        padding: 0,
                        fontSize: '0.95rem',
                        borderColor: form.icon === ic ? form.color : 'rgba(255,255,255,0.1)',
                        background: form.icon === ic ? `${form.color}28` : 'rgba(12,14,24,0.65)',
                      }}
                    >
                      {ic}
                    </button>
                  ))}
                </div>
              </div>

              {/* ค่าพลังการต่อสู้ & แสงสว่าง */}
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
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 7 }}>
                  <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#6EE7B7', fontWeight: 700 }}>
                    <span>Max HP</span>
                    <input
                      type="number"
                      min={1}
                      max={999}
                      className="input-cozy font-display"
                      value={form.maxHp}
                      onChange={(e) => {
                        const v = Number(e.target.value);
                        setForm((prev) => ({
                          ...prev,
                          maxHp: v,
                          hp: isEditingBoardToken ? prev.hp : v,
                        }));
                      }}
                      style={{ padding: '6px 8px', fontSize: '0.84rem', textAlign: 'center' }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#38BDF8', fontWeight: 700 }}>
                    <span>AC</span>
                    <input
                      type="number"
                      min={1}
                      max={35}
                      className="input-cozy font-display"
                      value={form.ac}
                      onChange={(e) => updateField('ac', Number(e.target.value))}
                      style={{ padding: '6px 8px', fontSize: '0.84rem', textAlign: 'center' }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#FDE68A', fontWeight: 700 }}>
                    <span>เดิน (ft)</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      className="input-cozy font-display"
                      value={form.speedFt}
                      onChange={(e) => updateField('speedFt', Number(e.target.value))}
                      style={{ padding: '6px 8px', fontSize: '0.84rem', textAlign: 'center' }}
                    />
                  </label>
                  <label style={{ display: 'grid', gap: 3, fontSize: '0.7rem', color: '#C084FC', fontWeight: 700 }}>
                    <span>DEX / Init</span>
                    <input
                      type="number"
                      min={-5}
                      max={12}
                      className="input-cozy font-display"
                      value={form.dexMod}
                      onChange={(e) => updateField('dexMod', Number(e.target.value))}
                      style={{ padding: '6px 8px', fontSize: '0.84rem', textAlign: 'center' }}
                    />
                  </label>
                </div>

                {/* แสงสว่าง & Darkvision */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.69rem', color: '#FDBA74', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Flame size={12} /> แสงไฟ:
                    </span>
                    {LIGHT_PRESETS.map((lp) => (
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
                          padding: '3px 7px',
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          color: form.lightRadiusFt === lp.radiusFt ? '#FFFBEB' : 'var(--text-muted)',
                          borderColor: form.lightRadiusFt === lp.radiusFt ? lp.color : 'rgba(255,255,255,0.1)',
                          background: form.lightRadiusFt === lp.radiusFt ? `${lp.color}28` : 'transparent',
                        }}
                      >
                        {lp.icon} {lp.radiusFt === 0 ? 'ปิด' : `${lp.radiusFt}ft`}
                      </button>
                    ))}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{ fontSize: '0.69rem', color: '#E9D5FF', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                      <Eye size={12} /> DV:
                    </span>
                    {DARKVISION_OPTIONS.map((dv) => (
                      <button
                        key={dv}
                        type="button"
                        className="btn-ghost"
                        onClick={() => updateField('darkvisionFt', dv)}
                        style={{
                          padding: '3px 7px',
                          fontSize: '0.67rem',
                          fontWeight: 700,
                          color: form.darkvisionFt === dv ? '#FFFBEB' : 'var(--text-muted)',
                          borderColor: form.darkvisionFt === dv ? '#C084FC' : 'rgba(255,255,255,0.1)',
                          background: form.darkvisionFt === dv ? 'rgba(192, 132, 252, 0.25)' : 'transparent',
                        }}
                      >
                        {dv === 0 ? 'ไม่มี' : `${dv}ft`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* ชุดบทสนทนาประจำตัว (คั่นประโยคด้วย "/") */}
              <div style={{ display: 'grid', gap: 5 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <label style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                    <MessageSquare size={13} /> สคริปต์บทสนทนาประจำตัว (ใช้เครื่องหมาย / คั่นประโยคถัดไป)
                  </label>
                  <span
                    className="badge-pill"
                    style={{
                      padding: '1px 7px',
                      fontSize: '0.66rem',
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
                  placeholder="ตัวอย่าง: ยินดีต้อนรับสู่กิลด์นักผจญภัย... / ช่วงนี้มีข่าวลือเรื่องมอนสเตอร์ในเหมืองทางเหนือ / พวกเจ้าสนใจรับภารกิจนี้ไหม?"
                  style={{ padding: '8px 10px', fontSize: '0.79rem', resize: 'vertical', lineHeight: 1.5 }}
                />
              </div>

              {localError && (
                <div style={{ fontSize: '0.74rem', color: '#FDA4AF' }}>⚠ {localError}</div>
              )}

              {/* ปุ่มบันทึก / เสกลงกระดาน */}
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7, paddingTop: 2 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={onClose}
                  style={{ padding: '9px 13px', fontSize: '0.78rem' }}
                >
                  ยกเลิก
                </button>

                {isEditingBoardToken ? (
                  <>
                    {!isEditingHero && (
                      <button
                        type="button"
                        disabled={compressing}
                        className="btn-ghost"
                        onClick={() => {
                          if (!validateBeforeSubmit()) return;
                          socketActions.upsertPreset(roomCode, buildPayload());
                        }}
                        style={{
                          padding: '9px 12px',
                          fontSize: '0.77rem',
                          color: '#7DD3FC',
                          borderColor: 'rgba(56, 189, 248, 0.45)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                        }}
                      >
                        <Bookmark size={14} /> เซฟเก็บเป็นแม่แบบด้วย
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={compressing}
                      className="btn-gold"
                      style={{
                        flex: 1,
                        padding: '9px 14px',
                        fontSize: '0.82rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 6,
                      }}
                    >
                      <Check size={15} /> บันทึกการแก้ไขโทเคน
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
                      <Bookmark size={14} /> {editingPresetId ? 'อัปเดตแม่แบบ' : 'เซฟลงคลัง'}
                    </button>

                    <button
                      type="button"
                      disabled={compressing}
                      className="btn-ghost"
                      onClick={handleSpawnOnly}
                      style={{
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
                      <Plus size={14} /> เสกลงฉากเลย
                    </button>

                    <button
                      type="button"
                      disabled={compressing}
                      className="btn-gold"
                      onClick={() => handleSavePreset(true)}
                      style={{
                        flex: 1,
                        padding: '9px 14px',
                        fontSize: '0.81rem',
                        fontWeight: 800,
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 5,
                      }}
                    >
                      <Sparkles size={15} /> เซฟคลัง + เสกลงฉาก
                    </button>
                  </>
                )}
              </div>
            </form>
          )}

          {/* แท็บที่ 2: คลังแม่แบบมอนสเตอร์ & NPC ประจำห้อง */}
          {tab === 'presets' && (
            <div style={{ display: 'grid', gap: 10 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
                <div style={{ position: 'relative', flex: '1 1 180px', display: 'flex', alignItems: 'center' }}>
                  <Search size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
                  <input
                    className="input-cozy"
                    value={searchText}
                    onChange={(e) => setSearchText(e.target.value)}
                    placeholder="ค้นหาชื่อมอนสเตอร์ หรือ NPC..."
                    style={{ padding: '7px 10px 7px 30px', fontSize: '0.78rem', width: '100%' }}
                  />
                </div>

                <div style={{ display: 'inline-flex', gap: 4 }}>
                  {[
                    { id: 'all', label: 'ทั้งหมด' },
                    { id: 'monster', label: '🐉 มอนสเตอร์' },
                    { id: 'npc', label: '🏮 NPC' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      className="btn-ghost"
                      onClick={() => setRoleFilter(f.id)}
                      style={{
                        padding: '5px 9px',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        color: roleFilter === f.id ? 'var(--gold)' : 'var(--text-muted)',
                        borderColor: roleFilter === f.id ? 'var(--gold)' : 'var(--border-subtle)',
                        background: roleFilter === f.id ? 'rgba(242, 198, 121, 0.14)' : 'transparent',
                      }}
                    >
                      {f.label}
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
                      ? 'ยังไม่มีแม่แบบมอนสเตอร์หรือ NPC ในคลังของห้องนี้'
                      : 'ไม่พบแม่แบบที่ตรงกับคำค้นหา'}
                  </div>
                  <button
                    type="button"
                    className="btn-gold"
                    onClick={handleStartNewInForge}
                    style={{
                      padding: '7px 13px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <Plus size={14} /> สร้างแม่แบบแรกในโรงหลอม
                  </button>
                </div>
              ) : (
                <div style={{ display: 'grid', gap: 7 }}>
                  {filteredPresets.map((preset) => {
                    const lineCount = parseDialogueScript(preset.dialogueScript).length;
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
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0, flex: 1 }}>
                          <div
                            style={{
                              width: 44,
                              height: 44,
                              borderRadius: '50%',
                              overflow: 'hidden',
                              display: 'grid',
                              placeItems: 'center',
                              flexShrink: 0,
                              background: `radial-gradient(circle, ${preset.color}44, #141726)`,
                              border: `2px solid ${preset.color || '#F2C679'}`,
                              fontSize: 20,
                            }}
                          >
                            {preset.avatarUrl ? (
                              <img
                                src={preset.avatarUrl}
                                alt={preset.name}
                                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                              />
                            ) : (
                              <span>{preset.icon}</span>
                            )}
                          </div>

                          <div style={{ minWidth: 0 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.84rem', color: preset.color || '#FFFBEB' }}>
                                {preset.name}
                              </strong>
                              {preset.size === 2 && (
                                <span
                                  className="badge-pill font-display"
                                  style={{
                                    padding: '0px 6px',
                                    fontSize: '0.62rem',
                                    color: '#FDE68A',
                                    borderColor: '#F59E0B',
                                    background: 'rgba(245, 158, 11, 0.2)',
                                  }}
                                >
                                  2×2 BOSS
                                </span>
                              )}
                              {preset.hideName && (
                                <span style={{ fontSize: '0.65rem', color: '#C084FC' }}>
                                  🔒 {preset.hiddenName || '???'}
                                </span>
                              )}
                            </div>

                            <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 2 }}>
                              {preset.title && <span>{preset.title} · </span>}
                              HP {preset.hp} · AC {preset.ac} · {preset.speedFt}ft
                              {lineCount > 0 && (
                                <span style={{ color: '#6EE7B7' }}> · 💬 {lineCount} ประโยค</span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                          <button
                            type="button"
                            className="btn-gold"
                            onClick={() => {
                              socketActions.spawnPreset({
                                roomCode,
                                presetId: preset.presetId,
                              });
                              onClose();
                            }}
                            style={{
                              padding: '5px 10px',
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
                            title="แก้ไขแม่แบบ"
                            style={{ padding: '5px 7px', color: '#7DD3FC' }}
                          >
                            <Edit3 size={14} />
                          </button>

                          {confirming ? (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                socketActions.deletePreset(roomCode, preset.presetId);
                                setConfirmDeleteId('');
                              }}
                              style={{
                                padding: '5px 8px',
                                fontSize: '0.69rem',
                                fontWeight: 800,
                                color: '#FFF1F2',
                                background: 'rgba(225, 29, 72, 0.72)',
                                borderColor: '#FB7185',
                              }}
                            >
                              ลบแน่?
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => setConfirmDeleteId(preset.presetId)}
                              title="ลบแม่แบบ"
                              style={{ padding: '5px 7px', color: '#FDA4AF' }}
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
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}