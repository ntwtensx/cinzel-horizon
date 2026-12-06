import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  CloudFog,
  DoorOpen,
  Eye,
  Flame,
  Image as ImageIcon,
  Layers,
  Link as LinkIcon,
  Loader2,
  Map as MapIcon,
  Play,
  Plus,
  Sparkles,
  Swords,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  AMBIENT_LIGHT_LEVELS,
  MAP_LIMITS,
  MAP_PRESETS,
  SCENE_LOCATION_ICONS,
  resolveSceneLocationIcon,
} from '@shared/mapPresets.js';
import SceneLocationIcon from './SceneLocationIcon.jsx';
import { useMapStore } from '../../store/useMapStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { playSfx } from '../../utils/sfxEngine.js';

const QUICK_LOCATIONS = [
  { name: 'กิลด์นักผจญภัย', presetId: 'tavern_hearth', locationIcon: 'interior', cols: 14, rows: 10 },
  { name: 'ตลาดกลางเมือง', presetId: 'horizon_torch', locationIcon: 'town', cols: 18, rows: 12 },
  { name: 'โรงเตี๊ยมแสงตะเกียง', presetId: 'tavern_hearth', locationIcon: 'interior', cols: 12, rows: 9 },
  { name: 'ป่าต้องห้ามชั้นใน', presetId: 'ancient_forest', locationIcon: 'forest', cols: 18, rows: 14 },
  { name: 'ถ้ำดันเจี้ยนโบราณ', presetId: 'obsidian_ruins', locationIcon: 'dungeon', cols: 20, rows: 14 },
  { name: 'ห้องบอสวิหารอัคนี', presetId: 'crimson_arena', locationIcon: 'arena', cols: 16, rows: 12 },
];

const QUICK_GRID_SIZES = [
  { label: '12×9', cols: 12, rows: 9 },
  { label: '16×12', cols: 16, rows: 12 },
  { label: '20×14', cols: 20, rows: 14 },
  { label: '24×16', cols: 24, rows: 16 },
];

const FIT_OPTIONS = [
  { id: 'cover', label: 'เต็มกรอบ' },
  { id: 'stretch', label: 'ยืดพอดีช่อง' },
  { id: 'contain', label: 'เห็นครบทั้งรูป' },
];

const GRID_COLOR_SWATCHES = ['#F2C679', '#FFFFFF', '#38BDF8', '#4ADE80', '#FB923C', '#C084FC', '#F87171', '#111827'];

async function compressSceneBgToWebp(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new window.Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้'));
      el.src = objectUrl;
    });

    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;
    const attempts = [
      { maxDim: 1600, quality: 0.8 },
      { maxDim: 1400, quality: 0.72 },
      { maxDim: 1200, quality: 0.62 },
      { maxDim: 960, quality: 0.52 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลภาพ');

    for (const step of attempts) {
      const ratio = Math.min(1, step.maxDim / Math.max(srcW, srcH));
      const dstW = Math.max(1, Math.round(srcW * ratio));
      const dstH = Math.max(1, Math.round(srcH * ratio));
      canvas.width = dstW;
      canvas.height = dstH;
      ctx.clearRect(0, 0, dstW, dstH);
      ctx.drawImage(img, 0, 0, dstW, dstH);

      let dataUrl = canvas.toDataURL('image/webp', step.quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', step.quality);
      }
      if (dataUrl.length <= MAP_LIMITS.MAX_BG_DATA_URL_LENGTH) {
        return {
          dataUrl,
          width: dstW,
          height: dstH,
          approxKb: Math.round((dataUrl.length * 3) / 4 / 1024),
        };
      }
    }
    throw new Error('ภาพมีรายละเอียดสูงเกินไป กรุณาลดขนาดภาพหรือวางลิงก์ URL แทน');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// แถบเตือนลอยบนจอ GM เฉพาะตอนแอบเข้าไปจัดฉากอื่นที่ไม่ใช่ฉากหลักของผู้เล่น
export function GmPrepModeBanner({ roomCode, onOpenSceneManager }) {
  const map = useMapStore((s) => s.map);
  const scenes = useMapStore((s) => s.scenes);
  const activeSceneId = useMapStore((s) => s.activeSceneId);
  const combatPhase = useCombatStore((s) => s.phase);

  const isPrepMode = Boolean(map?.sceneId && activeSceneId && map.sceneId !== activeSceneId);
  if (!isPrepMode) return null;

  const activeScene = scenes.find((s) => s.sceneId === activeSceneId);
  const inCombat = combatPhase !== 'idle';

  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -10 }}
      className="glass-panel hud-interactive"
      style={{
        alignSelf: 'center',
        padding: '6px 11px',
        display: 'flex',
        alignItems: 'center',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 8,
        borderColor: '#C084FC',
        background: 'rgba(26, 15, 44, 0.92)',
        boxShadow: '0 6px 24px rgba(192, 132, 252, 0.28)',
        pointerEvents: 'auto',
      }}
    >
      <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#E9D5FF', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <Eye size={14} color="#C084FC" />
        <span>
          โหมดแอบจัดฉาก: <strong style={{ color: '#FFFBEB' }}>{map.name}</strong>
          <span className="hide-mobile" style={{ color: 'var(--text-muted)', fontWeight: 500 }}>
            {' '}
            (ผู้เล่นยังอยู่ที่ {activeScene?.name || 'ฉากหลัก'})
          </span>
        </span>
      </span>

      <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn-ghost"
          disabled={inCombat}
          onClick={() => socketActions.activateScene(roomCode, map.sceneId, true, 'quick_cut')}
          style={{
            padding: '4px 9px',
            fontSize: '0.72rem',
            fontWeight: 700,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: '#E2E8F0',
            borderColor: 'rgba(148, 163, 184, 0.55)',
            background: 'rgba(30, 41, 59, 0.72)',
            opacity: inCombat ? 0.45 : 1,
          }}
        >
          <ArrowLeftRight size={12} /> คัตธรรมดา
        </button>

        <button
          type="button"
          className="btn-gold"
          disabled={inCombat}
          onClick={() => socketActions.activateScene(roomCode, map.sceneId, true)}
          style={{
            padding: '4px 9px',
            fontSize: '0.72rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            opacity: inCombat ? 0.45 : 1,
          }}
        >
          <Play size={12} /> ฉายฉากนี้ให้ทุกคน
        </button>

        <button
          type="button"
          className="btn-ghost"
          disabled={inCombat}
          onClick={() => socketActions.activateScene(roomCode, map.sceneId, true, 'seal_warp')}
          style={{
            padding: '4px 9px',
            fontSize: '0.72rem',
            fontWeight: 800,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
            color: '#F4FDE1',
            borderColor: '#9AB856',
            background: 'linear-gradient(135deg, #758C42, #4A5D23)',
            opacity: inCombat ? 0.45 : 1,
          }}
        >
          <Flame size={12} /> วาร์ปตราประทับ
        </button>

        <button
          type="button"
          className="btn-ghost"
          onClick={() => socketActions.previewScene(roomCode, activeSceneId)}
          style={{
            padding: '4px 8px',
            fontSize: '0.71rem',
            color: '#6EE7B7',
            borderColor: 'rgba(110, 231, 183, 0.4)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: 4,
          }}
        >
          <ArrowLeft size={12} /> กลับฉากหลัก
        </button>

        {onOpenSceneManager && (
          <button
            type="button"
            className="btn-ghost"
            onClick={onOpenSceneManager}
            style={{ padding: '4px 8px', fontSize: '0.71rem', color: 'var(--gold)' }}
          >
            รายการฉาก
          </button>
        )}
      </div>
    </motion.div>
  );
}

export default function SceneManagerDrawer({ isOpen, onClose, roomCode, onOpenMapSettings }) {
  const map = useMapStore((s) => s.map);
  const scenes = useMapStore((s) => s.scenes);
  const activeSceneId = useMapStore((s) => s.activeSceneId);
  const combatPhase = useCombatStore((s) => s.phase);

  const [carryHeroes, setCarryHeroes] = useState(true);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'create'
  const [editingIconSceneId, setEditingIconSceneId] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  // ฟอร์มสร้างฉากใหม่ (รวมตั้งค่าภาพพื้นหลัง ตาราง หมอก และแสงสว่างครบชุด)
  const [newName, setNewName] = useState('');
  const [newPresetId, setNewPresetId] = useState('tavern_hearth');
  const [newLocationIcon, setNewLocationIcon] = useState('place');
  const [newCols, setNewCols] = useState(16);
  const [newRows, setNewRows] = useState(12);
  const [newBgUrl, setNewBgUrl] = useState('');
  const [bgUrlDraft, setBgUrlDraft] = useState('');
  const [bgMeta, setBgMeta] = useState('');
  const [bgUploading, setBgUploading] = useState(false);
  const [bgError, setBgError] = useState('');
  const [newBgFit, setNewBgFit] = useState('cover');
  const [newBgOpacity, setNewBgOpacity] = useState(1);
  const [newGridOpacity, setNewGridOpacity] = useState(0.14);
  const [newGridColor, setNewGridColor] = useState('#F2C679');
  const [newFogEnabled, setNewFogEnabled] = useState(false);
  const [newVisionMode, setNewVisionMode] = useState('manual');
  const [newAmbientLight, setNewAmbientLight] = useState('bright');

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId('');
      setEditingIconSceneId('');
      setViewMode('list');
      setBgError('');
      return;
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const viewingSceneId = map?.sceneId || activeSceneId;
  const inCombat = combatPhase !== 'idle';
  const reachedLimit = scenes.length >= MAP_LIMITS.MAX_SCENES_PER_ROOM;

  const resetCreateForm = () => {
    setNewName('');
    setNewPresetId('tavern_hearth');
    setNewLocationIcon('place');
    setNewCols(16);
    setNewRows(12);
    setNewBgUrl('');
    setBgUrlDraft('');
    setBgMeta('');
    setBgError('');
    setNewBgFit('cover');
    setNewBgOpacity(1);
    setNewGridOpacity(0.14);
    setNewGridColor('#F2C679');
    setNewFogEnabled(false);
    setNewVisionMode('manual');
    setNewAmbientLight('bright');
  };

  const handleBgFilePicked = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setBgError('กรุณาเลือกไฟล์รูปภาพ (PNG, JPG, WebP)');
      return;
    }
    setBgUploading(true);
    setBgError('');
    try {
      const res = await compressSceneBgToWebp(file);
      setNewBgUrl(res.dataUrl);
      setBgUrlDraft('');
      setBgMeta(`${res.width}×${res.height} px · ~${res.approxKb} KB`);
    } catch (err) {
      setBgError(err?.message || 'ไม่สามารถบีบอัดรูปภาพได้');
    } finally {
      setBgUploading(false);
    }
  };

  const handleApplyBgUrl = () => {
    const clean = bgUrlDraft.trim();
    if (!/^https?:\/\//i.test(clean)) {
      setBgError('กรุณาวางลิงก์รูปที่ขึ้นต้นด้วย https://');
      return;
    }
    setBgError('');
    setNewBgUrl(clean);
    setBgMeta('ใช้ภาพจากลิงก์ภายนอก');
  };

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!roomCode || reachedLimit || bgUploading) return;

    const selectedPreset = MAP_PRESETS.find((p) => p.id === newPresetId) || MAP_PRESETS[0];
    socketActions.createScene({
      roomCode,
      name: newName.trim() || selectedPreset.nameTh,
      presetId: newPresetId,
      locationIcon: newLocationIcon,
      cols: newCols,
      rows: newRows,
      backgroundUrl: newBgUrl,
      backgroundFit: newBgFit,
      backgroundOpacity: newBgOpacity,
      gridOpacity: newGridOpacity,
      gridColor: newGridColor,
      fogEnabled: newFogEnabled,
      visionMode: newVisionMode,
      ambientLight: newAmbientLight,
      switchToPreview: true,
    });
    resetCreateForm();
    setViewMode('list');
    onClose();
  };

  const applyQuickLocation = (loc) => {
    setNewName(loc.name);
    setNewPresetId(loc.presetId);
    setNewLocationIcon(loc.locationIcon || resolveSceneLocationIcon('', loc.presetId));
    setNewCols(loc.cols);
    setNewRows(loc.rows);
  };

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
          padding: 'max(10px, var(--safe-top)) 10px max(10px, var(--safe-bottom))',
          background: 'rgba(5, 7, 14, 0.78)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="hud-interactive"
          style={{
            width: 'min(640px, 100%)',
            maxHeight: '90dvh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderRadius: 16,
            border: '1.5px solid transparent',
            background:
              'linear-gradient(160deg, rgba(22, 26, 42, 0.98), rgba(12, 15, 26, 0.99)) padding-box, var(--rainbow-border-bright) border-box',
            boxShadow: '0 22px 60px rgba(0, 0, 0, 0.82), 0 0 32px rgba(56, 189, 248, 0.16)',
          }}
        >
          {/* หัวหน้าต่างล็อกนิ่งด้านบน */}
          <div
            style={{
              flexShrink: 0,
              padding: '12px 15px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(10, 13, 24, 0.72)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(56, 189, 248, 0.16)',
                  border: '1.5px solid #38BDF8',
                }}
              >
                <Layers size={16} color="#38BDF8" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                  {viewMode === 'create'
                    ? 'สร้างฉากใหม่ + ตั้งค่าภาพและแสง'
                    : `ฉาก สถานที่ และแสง (${scenes.length}/${MAP_LIMITS.MAX_SCENES_PER_ROOM})`}
                </div>
                <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                  {viewMode === 'create'
                    ? 'อัปโหลดภาพพื้นหลัง ปรับขนาดตาราง หมอก และแสงสว่างได้ครบในหน้าเดียว'
                    : 'สลับฉาก แอบจัดฉากล่วงหน้า หรือแก้ไขภาพพื้นหลังและแสงของฉากปัจจุบัน'}
                </div>
              </div>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              style={{ width: 30, height: 30, padding: 0, display: 'grid', placeItems: 'center', flexShrink: 0 }}
            >
              <X size={15} />
            </button>
          </div>

          {/* แถบเมนูนำทางล็อกนิ่งใต้หัวหน้าต่าง */}
          <div
            style={{
              flexShrink: 0,
              padding: '8px 15px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
              background: 'rgba(12, 16, 28, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 6,
              flexWrap: 'wrap',
            }}
          >
            {viewMode === 'create' ? (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setViewMode('list')}
                style={{
                  minHeight: 32,
                  padding: '5px 10px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <ArrowLeft size={13} /> กลับรายการฉาก
              </button>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {onOpenMapSettings && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        onClose();
                        onOpenMapSettings();
                      }}
                      style={{
                        minHeight: 32,
                        padding: '5px 10px',
                        fontSize: '0.74rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 5,
                        color: '#FDE68A',
                        borderColor: 'rgba(242, 198, 121, 0.48)',
                        background: 'rgba(242, 198, 121, 0.12)',
                      }}
                    >
                      <MapIcon size={13} color="var(--gold)" />
                      <span>ตั้งค่าภาพและแสง (ฉากปัจจุบัน)</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  className="btn-gold"
                  disabled={reachedLimit}
                  onClick={() => setViewMode('create')}
                  style={{
                    minHeight: 32,
                    padding: '5px 12px',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    opacity: reachedLimit ? 0.45 : 1,
                  }}
                >
                  <Plus size={14} /> สร้างฉากใหม่
                </button>
              </>
            )}
          </div>

          {/* เนื้อหาหลักที่เลื่อนได้อิสระโดยขอบไม่หลุด */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              WebkitOverflowScrolling: 'touch',
              padding: '12px 15px 16px',
              display: 'grid',
              gap: 11,
              alignContent: 'start',
            }}
          >
            {viewMode === 'create' ? (
              <form id="create-scene-full-form" onSubmit={handleCreateSubmit} style={{ display: 'grid', gap: 12 }}>
                {/* 1. ชื่อและปุ่มลัด */}
                <div style={{ display: 'grid', gap: 6 }}>
                  <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)' }}>
                    ชื่อสถานที่
                  </label>
                  <input
                    className="input-cozy"
                    placeholder="เช่น กิลด์นักผจญภัย, ถ้ำกอบลินชั้น 1..."
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    maxLength={60}
                    style={{ padding: '8px 11px', fontSize: '0.83rem' }}
                  />
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {QUICK_LOCATIONS.map((loc) => (
                      <button
                        key={loc.name}
                        type="button"
                        className="btn-ghost"
                        onClick={() => applyQuickLocation(loc)}
                        style={{ padding: '3px 8px', fontSize: '0.67rem', color: '#E2E8F0' }}
                      >
                        + {loc.name}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 2. อัปโหลดภาพพื้นหลัง / ลิงก์รูป + โหมดจัดวาง */}
                <div
                  style={{
                    display: 'grid',
                    gap: 8,
                    padding: '10px 11px',
                    borderRadius: 12,
                    background: 'rgba(10, 13, 24, 0.72)',
                    border: '1px solid rgba(242, 198, 121, 0.25)',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#FDE68A', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                      <ImageIcon size={14} /> ภาพพื้นหลังฉาก (อัปโหลดได้ทันที)
                    </span>
                    {newBgUrl && (
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => {
                          setNewBgUrl('');
                          setBgMeta('');
                          setBgUrlDraft('');
                        }}
                        style={{ padding: '2px 8px', fontSize: '0.68rem', color: '#FDA4AF' }}
                      >
                        ลบรูป
                      </button>
                    )}
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      e.target.value = '';
                      if (f) handleBgFilePicked(f);
                    }}
                  />

                  <div
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={(e) => {
                      e.preventDefault();
                      const f = e.dataTransfer.files?.[0];
                      if (f) handleBgFilePicked(f);
                    }}
                    onClick={() => !bgUploading && fileInputRef.current?.click()}
                    style={{
                      borderRadius: 10,
                      border: `1.5px dashed ${newBgUrl ? 'rgba(242, 198, 121, 0.52)' : 'rgba(255,255,255,0.22)'}`,
                      background: 'rgba(6, 8, 16, 0.72)',
                      padding: newBgUrl ? 8 : '16px 12px',
                      cursor: bgUploading ? 'wait' : 'pointer',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: 6,
                      textAlign: 'center',
                    }}
                  >
                    {bgUploading ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.76rem', color: '#FDE68A' }}>
                        <Loader2 size={15} className="spin" /> กำลังย่อและแปลงภาพเป็น WebP...
                      </span>
                    ) : newBgUrl ? (
                      <>
                        <img
                          src={newBgUrl}
                          alt="Background preview"
                          style={{
                            maxWidth: '100%',
                            maxHeight: 150,
                            borderRadius: 7,
                            objectFit: 'contain',
                          }}
                        />
                        <span style={{ fontSize: '0.68rem', color: '#CBD5E1' }}>
                          {bgMeta || 'พร้อมใช้งาน'} · แตะเพื่อเปลี่ยนภาพอื่น
                        </span>
                      </>
                    ) : (
                      <>
                        <Upload size={18} color="#F2C679" />
                        <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#FFFBEB' }}>
                          คลิกเลือกไฟล์ภาพแมพ หรือลากมาวางที่นี่
                        </span>
                        <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                          ไม่ใส่ก็ได้ (จะใช้พื้นหลังธีมบรรยากาศด้านล่างแทน)
                        </span>
                      </>
                    )}
                  </div>

                  {bgError && (
                    <div style={{ fontSize: '0.71rem', color: '#FDA4AF' }}>{bgError}</div>
                  )}

                  <div style={{ display: 'flex', gap: 5 }}>
                    <input
                      className="input-cozy"
                      placeholder="หรือวางลิงก์รูป https://..."
                      value={bgUrlDraft}
                      onChange={(e) => setBgUrlDraft(e.target.value)}
                      style={{ flex: 1, padding: '6px 9px', fontSize: '0.75rem' }}
                    />
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={handleApplyBgUrl}
                      style={{ padding: '5px 10px', fontSize: '0.72rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                    >
                      <LinkIcon size={12} /> ใช้ลิงก์
                    </button>
                  </div>

                  {newBgUrl && (
                    <div style={{ display: 'grid', gap: 7, paddingTop: 2 }}>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                        {FIT_OPTIONS.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setNewBgFit(opt.id)}
                            style={{
                              padding: '4px 6px',
                              fontSize: '0.69rem',
                              fontWeight: 700,
                              color: newBgFit === opt.id ? '#FFFBEB' : 'var(--text-muted)',
                              borderColor: newBgFit === opt.id ? 'var(--gold)' : 'var(--border-subtle)',
                              background: newBgFit === opt.id ? 'rgba(242, 198, 121, 0.16)' : 'transparent',
                            }}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                      <label style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        <span>ความเข้มภาพ ({Math.round(newBgOpacity * 100)}%)</span>
                        <input
                          type="range"
                          min={0.2}
                          max={1}
                          step={0.05}
                          value={newBgOpacity}
                          onChange={(e) => setNewBgOpacity(Number(e.target.value))}
                          style={{ width: '55%' }}
                        />
                      </label>
                    </div>
                  )}
                </div>

                {/* 3. ธีมบรรยากาศ + ไอคอนคัตซีน */}
                <div style={{ display: 'grid', gap: 6 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    ธีมบรรยากาศ (ใช้เป็นสีกรอบและพื้นหลังสำรอง)
                  </span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))', gap: 5 }}>
                    {MAP_PRESETS.map((preset) => {
                      const selected = newPresetId === preset.id;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setNewPresetId(preset.id);
                            setNewGridColor(preset.gridColor || '#F2C679');
                          }}
                          style={{
                            padding: '6px 8px',
                            borderRadius: 9,
                            cursor: 'pointer',
                            textAlign: 'left',
                            fontSize: '0.71rem',
                            fontWeight: 700,
                            color: '#FFFBEB',
                            background: `linear-gradient(135deg, ${preset.accentColor}, ${preset.baseColor})`,
                            border: `1.5px solid ${selected ? preset.gridColor : 'rgba(255,255,255,0.12)'}`,
                          }}
                        >
                          {preset.icon} {preset.nameTh}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div style={{ display: 'grid', gap: 5 }}>
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    ไอคอนสถานที่ (แสดงเหนือชื่อในคัตซีน)
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {SCENE_LOCATION_ICONS.map((ic) => {
                      const selected = newLocationIcon === ic.id;
                      return (
                        <button
                          key={ic.id}
                          type="button"
                          className="btn-ghost"
                          onClick={() => setNewLocationIcon(ic.id)}
                          style={{
                            padding: '4px 8px',
                            fontSize: '0.69rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: selected ? '#FFFBEB' : 'var(--text-muted)',
                            borderColor: selected ? ic.defaultColor : `${ic.defaultColor}3D`,
                            background: selected ? `${ic.defaultColor}28` : 'rgba(10, 12, 22, 0.52)',
                          }}
                        >
                          <SceneLocationIcon iconId={ic.id} size={12} color={ic.defaultColor} />
                          <span>{ic.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. ขนาดตาราง เส้นตาราง หมอก และแสงบรรยากาศ */}
                <div
                  style={{
                    display: 'grid',
                    gap: 9,
                    padding: '10px 11px',
                    borderRadius: 12,
                    background: 'rgba(10, 13, 24, 0.72)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: '0.72rem', fontWeight: 700, color: '#FFFBEB' }}>
                      ขนาดตาราง: <span className="font-display" style={{ color: 'var(--gold)' }}>{newCols}×{newRows}</span>
                    </span>
                    <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                      {QUICK_GRID_SIZES.map((sz) => {
                        const active = newCols === sz.cols && newRows === sz.rows;
                        return (
                          <button
                            key={sz.label}
                            type="button"
                            className="btn-ghost"
                            onClick={() => {
                              setNewCols(sz.cols);
                              setNewRows(sz.rows);
                            }}
                            style={{
                              padding: '3px 8px',
                              fontSize: '0.69rem',
                              fontWeight: 700,
                              borderColor: active ? 'var(--gold)' : 'var(--border-subtle)',
                              color: active ? 'var(--gold)' : 'var(--text-muted)',
                              background: active ? 'rgba(242, 198, 121, 0.14)' : 'transparent',
                            }}
                          >
                            {sz.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>สีตาราง:</span>
                      {GRID_COLOR_SWATCHES.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setNewGridColor(c)}
                          style={{
                            width: 18,
                            height: 18,
                            borderRadius: '50%',
                            background: c,
                            border: newGridColor === c ? '2px solid #FFFBEB' : '1px solid rgba(255,255,255,0.3)',
                            cursor: 'pointer',
                            padding: 0,
                          }}
                        />
                      ))}
                    </div>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      <span>ความชัดเส้น ({Math.round(newGridOpacity * 100)}%)</span>
                      <input
                        type="range"
                        min={0}
                        max={0.6}
                        step={0.02}
                        value={newGridOpacity}
                        onChange={(e) => setNewGridOpacity(Number(e.target.value))}
                        style={{ width: 84 }}
                      />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gap: 6, borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: 8 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => setNewFogEnabled((v) => !v)}
                        style={{
                          padding: '4px 10px',
                          fontSize: '0.71rem',
                          fontWeight: 700,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5,
                          color: newFogEnabled ? '#E9D5FF' : 'var(--text-muted)',
                          borderColor: newFogEnabled ? '#C084FC' : 'var(--border-subtle)',
                          background: newFogEnabled ? 'rgba(192, 132, 252, 0.2)' : 'transparent',
                        }}
                      >
                        <CloudFog size={13} />
                        <span>{newFogEnabled ? 'เปิดหมอก (Fog of War)' : 'ปิดหมอก'}</span>
                      </button>

                      <div style={{ display: 'flex', gap: 4 }}>
                        {[
                          { id: 'manual', label: 'หมอกวาดมือ' },
                          { id: 'dynamic', label: 'แสง-เงาไดนามิก' },
                        ].map((vm) => (
                          <button
                            key={vm.id}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setNewVisionMode(vm.id)}
                            style={{
                              padding: '4px 8px',
                              fontSize: '0.69rem',
                              fontWeight: 700,
                              color: newVisionMode === vm.id ? '#FFFBEB' : 'var(--text-muted)',
                              borderColor: newVisionMode === vm.id ? '#38BDF8' : 'var(--border-subtle)',
                              background: newVisionMode === vm.id ? 'rgba(56, 189, 248, 0.2)' : 'transparent',
                            }}
                          >
                            {vm.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {newVisionMode === 'dynamic' && (
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 5 }}>
                        {AMBIENT_LIGHT_LEVELS.map((lvl) => (
                          <button
                            key={lvl.id}
                            type="button"
                            className="btn-ghost"
                            onClick={() => setNewAmbientLight(lvl.id)}
                            style={{
                              padding: '5px 6px',
                              fontSize: '0.69rem',
                              fontWeight: 700,
                              color: newAmbientLight === lvl.id ? '#FFFBEB' : 'var(--text-muted)',
                              borderColor: newAmbientLight === lvl.id ? 'var(--gold)' : 'var(--border-subtle)',
                              background: newAmbientLight === lvl.id ? 'rgba(242, 198, 121, 0.16)' : 'transparent',
                            }}
                          >
                            {lvl.icon} {lvl.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </form>
            ) : (
              /* รายการฉากทั้งหมด */
              <>
                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(10, 13, 24, 0.72)',
                    border: '1px solid var(--border-subtle)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setCarryHeroes((v) => !v)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 7,
                      background: 'transparent',
                      border: 'none',
                      padding: 0,
                      cursor: 'pointer',
                      color: carryHeroes ? '#6EE7B7' : 'var(--text-muted)',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                      textAlign: 'left',
                    }}
                  >
                    <span
                      style={{
                        width: 17,
                        height: 17,
                        borderRadius: 5,
                        flexShrink: 0,
                        display: 'grid',
                        placeItems: 'center',
                        background: carryHeroes ? '#4ADE80' : 'rgba(255,255,255,0.08)',
                        border: `1.5px solid ${carryHeroes ? '#4ADE80' : 'rgba(255,255,255,0.22)'}`,
                        color: '#0D101B',
                      }}
                    >
                      {carryHeroes && <Check size={11} strokeWidth={3} />}
                    </span>
                    <Users size={13} style={{ flexShrink: 0 }} />
                    <span>พกปาร์ตี้ฮีโร่ย้ายไปจุดทางเข้า (Spawn Point) อัตโนมัติเมื่อสลับฉาก</span>
                  </button>
                </div>

                {inCombat && (
                  <div
                    style={{
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'rgba(251, 146, 60, 0.14)',
                      border: '1px solid rgba(251, 146, 60, 0.45)',
                      color: '#FDBA74',
                      fontSize: '0.72rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: 7,
                    }}
                  >
                    <Swords size={14} style={{ flexShrink: 0 }} />
                    <span>
                      กำลังต่อสู้ — กด <strong>แอบจัดฉาก</strong> ล่วงหน้าได้ แต่ต้อง <strong>จบศึก</strong> ก่อนฉายฉากใหม่ให้ทุกคน
                    </span>
                  </div>
                )}

                <div style={{ display: 'grid', gap: 9 }}>
                  {scenes.map((scene) => {
                    const isActive = scene.sceneId === activeSceneId;
                    const isViewing = scene.sceneId === viewingSceneId;
                    const isConfirmingDelete = confirmDeleteId === scene.sceneId;

                    return (
                      <div
                        key={scene.sceneId}
                        style={{
                          padding: '10px 12px',
                          borderRadius: 12,
                          background: isActive
                            ? 'linear-gradient(135deg, rgba(16, 40, 34, 0.85), rgba(14, 17, 28, 0.94))'
                            : isViewing
                              ? 'linear-gradient(135deg, rgba(32, 20, 52, 0.88), rgba(14, 17, 28, 0.94))'
                              : 'rgba(13, 16, 28, 0.86)',
                          border: `1.5px solid ${
                            isActive
                              ? 'rgba(74, 222, 128, 0.56)'
                              : isViewing
                                ? 'rgba(192, 132, 252, 0.62)'
                                : 'rgba(255, 255, 255, 0.1)'
                          }`,
                          display: 'grid',
                          gap: 8,
                        }}
                      >
                        {/* แถวบน: ไอคอน + ชื่อ + ป้ายสถานะ + ปุ่มลบ */}
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, flex: 1 }}>
                            <button
                              type="button"
                              className="btn-ghost"
                              title="คลิกเพื่อเปลี่ยนไอคอนสถานที่"
                              onClick={() =>
                                setEditingIconSceneId((cur) => (cur === scene.sceneId ? '' : scene.sceneId))
                              }
                              style={{
                                width: 30,
                                height: 30,
                                padding: 0,
                                flexShrink: 0,
                                display: 'grid',
                                placeItems: 'center',
                                borderColor:
                                  editingIconSceneId === scene.sceneId
                                    ? 'var(--gold)'
                                    : 'rgba(255,255,255,0.16)',
                                background:
                                  editingIconSceneId === scene.sceneId
                                    ? 'rgba(242, 198, 121, 0.2)'
                                    : 'rgba(255,255,255,0.05)',
                              }}
                            >
                              <SceneLocationIcon
                                iconId={scene.locationIcon}
                                presetId={scene.presetId}
                                size={15}
                                color="#FDE68A"
                              />
                            </button>

                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                                  {scene.name}
                                </span>
                                {isActive && (
                                  <span
                                    className="badge-pill"
                                    style={{
                                      padding: '1px 7px',
                                      fontSize: '0.62rem',
                                      fontWeight: 800,
                                      color: '#4ADE80',
                                      borderColor: '#4ADE80',
                                      background: 'rgba(74, 222, 128, 0.16)',
                                    }}
                                  >
                                    กำลังฉาย
                                  </span>
                                )}
                                {isViewing && !isActive && (
                                  <span
                                    className="badge-pill"
                                    style={{
                                      padding: '1px 7px',
                                      fontSize: '0.62rem',
                                      fontWeight: 800,
                                      color: '#E9D5FF',
                                      borderColor: '#C084FC',
                                      background: 'rgba(192, 132, 252, 0.22)',
                                    }}
                                  >
                                    กำลังแอบจัดฉาก
                                  </span>
                                )}
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', marginTop: 3, fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                                <span className="font-display">{scene.cols}×{scene.rows}</span>
                                <span>ฮีโร่ {scene.heroCount}</span>
                                <span>NPC {scene.npcCount}</span>
                                <span>มอน {scene.monsterCount}</span>
                                {scene.portalCount > 0 && (
                                  <span style={{ color: '#38BDF8', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                                    <DoorOpen size={10} /> {scene.portalCount}
                                  </span>
                                )}
                                {scene.hasBackground && (
                                  <span style={{ color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                                    <ImageIcon size={10} /> ภาพฉาก
                                  </span>
                                )}
                                {scene.fogEnabled && (
                                  <span style={{ color: '#C084FC', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                                    <CloudFog size={10} /> หมอก
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {!isActive && scenes.length > 1 && (
                            isConfirmingDelete ? (
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => {
                                  socketActions.deleteScene(roomCode, scene.sceneId);
                                  setConfirmDeleteId('');
                                }}
                                style={{
                                  padding: '4px 8px',
                                  fontSize: '0.68rem',
                                  fontWeight: 800,
                                  color: '#FFF1F2',
                                  background: 'rgba(225, 29, 72, 0.72)',
                                  borderColor: '#FB7185',
                                  flexShrink: 0,
                                }}
                              >
                                ลบ?
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => setConfirmDeleteId(scene.sceneId)}
                                title="ลบฉากนี้"
                                style={{ width: 28, height: 28, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF', flexShrink: 0 }}
                              >
                                <Trash2 size={13} />
                              </button>
                            )
                          )}
                        </div>

                        {editingIconSceneId === scene.sceneId && (
                          <div
                            style={{
                              display: 'flex',
                              flexWrap: 'wrap',
                              gap: 4,
                              padding: '6px 7px',
                              borderRadius: 9,
                              background: 'rgba(8, 11, 20, 0.85)',
                              border: '1px solid rgba(242, 198, 121, 0.35)',
                            }}
                          >
                            {SCENE_LOCATION_ICONS.map((ic) => {
                              const activeIcon =
                                resolveSceneLocationIcon(scene.locationIcon, scene.presetId) === ic.id;
                              return (
                                <button
                                  key={ic.id}
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => {
                                    socketActions.updateSceneMeta(roomCode, scene.sceneId, {
                                      locationIcon: ic.id,
                                    });
                                    setEditingIconSceneId('');
                                  }}
                                  style={{
                                    padding: '3px 7px',
                                    fontSize: '0.66rem',
                                    fontWeight: 700,
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                    color: activeIcon ? '#FFFBEB' : 'var(--text-muted)',
                                    borderColor: activeIcon ? ic.defaultColor : `${ic.defaultColor}33`,
                                    background: activeIcon ? `${ic.defaultColor}28` : 'transparent',
                                  }}
                                >
                                  <SceneLocationIcon iconId={ic.id} size={11} color={ic.defaultColor} />
                                  <span>{ic.label}</span>
                                </button>
                              );
                            })}
                          </div>
                        )}

                        {/* แถวล่าง: ปุ่มควบคุมจัดเป็นแถวสะอาดตา */}
                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                            flexWrap: 'wrap',
                            paddingTop: 6,
                            borderTop: '1px solid rgba(255, 255, 255, 0.07)',
                          }}
                        >
                          {isViewing && onOpenMapSettings && (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                onClose();
                                onOpenMapSettings();
                              }}
                              style={{
                                padding: '5px 9px',
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                color: '#FDE68A',
                                borderColor: 'rgba(242, 198, 121, 0.45)',
                                background: 'rgba(242, 198, 121, 0.12)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <MapIcon size={12} /> ตั้งค่าภาพ/แสง
                            </button>
                          )}

                          {!isViewing && (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                socketActions.previewScene(roomCode, scene.sceneId);
                                onClose();
                              }}
                              style={{
                                padding: '5px 9px',
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                color: isActive ? '#6EE7B7' : '#E9D5FF',
                                borderColor: isActive ? 'rgba(110, 231, 183, 0.45)' : 'rgba(192, 132, 252, 0.45)',
                                background: isActive ? 'rgba(110, 231, 183, 0.12)' : 'rgba(192, 132, 252, 0.14)',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Eye size={12} />
                              <span>{isActive ? 'กลับดูฉากหลัก' : 'แอบจัดฉาก'}</span>
                            </button>
                          )}

                          {!isActive && (
                            <>
                              <button
                                type="button"
                                className="btn-ghost"
                                disabled={inCombat}
                                onClick={() => {
                                  socketActions.activateScene(roomCode, scene.sceneId, carryHeroes, 'quick_cut');
                                  onClose();
                                }}
                                style={{
                                  padding: '5px 9px',
                                  fontSize: '0.71rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: '#E2E8F0',
                                  borderColor: 'rgba(148, 163, 184, 0.48)',
                                  background: 'rgba(30, 41, 59, 0.72)',
                                  opacity: inCombat ? 0.42 : 1,
                                }}
                              >
                                <ArrowLeftRight size={12} /> คัตธรรมดา
                              </button>

                              <button
                                type="button"
                                className="btn-gold"
                                disabled={inCombat}
                                onClick={() => {
                                  socketActions.activateScene(roomCode, scene.sceneId, carryHeroes);
                                  onClose();
                                }}
                                style={{
                                  padding: '5px 10px',
                                  fontSize: '0.71rem',
                                  fontWeight: 800,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  opacity: inCombat ? 0.42 : 1,
                                }}
                              >
                                <Play size={12} /> ฉายให้ทั้งห้อง
                              </button>

                              <button
                                type="button"
                                className="btn-ghost"
                                disabled={inCombat}
                                onClick={() => {
                                  socketActions.activateScene(roomCode, scene.sceneId, carryHeroes, 'seal_warp');
                                  onClose();
                                }}
                                style={{
                                  padding: '5px 9px',
                                  fontSize: '0.71rem',
                                  fontWeight: 800,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: '#F4FDE1',
                                  borderColor: '#A3C95B',
                                  background: 'linear-gradient(135deg, #758C42, #485B22)',
                                  opacity: inCombat ? 0.42 : 1,
                                }}
                              >
                                <Flame size={12} /> วาร์ปตราประทับ
                              </button>
                            </>
                          )}

                          {isActive && (
                            <>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => {
                                  const previewId = `preview-${Date.now()}`;
                                  playSfx('scene_seal_warp');
                                  useMapStore.getState().setSceneTransition({
                                    id: previewId,
                                    sceneId: scene.sceneId,
                                    name: scene.name,
                                    locationIcon: resolveSceneLocationIcon(scene.locationIcon, scene.presetId),
                                    presetId: scene.presetId,
                                    carriedCount: 0,
                                    transitionType: 'seal_warp',
                                  });
                                  setTimeout(() => {
                                    const cur = useMapStore.getState().sceneTransition;
                                    if (cur?.id === previewId) useMapStore.getState().clearSceneTransition();
                                  }, 6450);
                                  onClose();
                                }}
                                style={{
                                  padding: '5px 9px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: '#D8F092',
                                  borderColor: 'rgba(117, 140, 66, 0.72)',
                                  background: 'rgba(117, 140, 66, 0.22)',
                                }}
                              >
                                <Flame size={12} /> ลองดูวาร์ป
                              </button>

                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => {
                                  const previewId = `preview-cut-${Date.now()}`;
                                  playSfx('scene_quick_cut');
                                  useMapStore.getState().setSceneTransition({
                                    id: previewId,
                                    sceneId: scene.sceneId,
                                    name: scene.name,
                                    locationIcon: resolveSceneLocationIcon(scene.locationIcon, scene.presetId),
                                    presetId: scene.presetId,
                                    carriedCount: 0,
                                    transitionType: 'quick_cut',
                                  });
                                  setTimeout(() => {
                                    const cur = useMapStore.getState().sceneTransition;
                                    if (cur?.id === previewId) useMapStore.getState().clearSceneTransition();
                                  }, 1260);
                                  onClose();
                                }}
                                style={{
                                  padding: '5px 9px',
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: '#CBD5E1',
                                  borderColor: 'rgba(148, 163, 184, 0.48)',
                                  background: 'rgba(30, 41, 59, 0.6)',
                                }}
                              >
                                <ArrowLeftRight size={12} /> ลองคัตธรรมดา
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>

          {/* แถบปุ่มบันทึกด้านล่างเฉพาะโหมดสร้างฉากใหม่ */}
          {viewMode === 'create' && (
            <div
              style={{
                flexShrink: 0,
                padding: '10px 15px',
                borderTop: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(10, 13, 24, 0.85)',
                display: 'flex',
                justifyContent: 'flex-end',
                gap: 8,
              }}
            >
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setViewMode('list')}
                style={{ minHeight: 34, padding: '6px 12px', fontSize: '0.76rem' }}
              >
                ยกเลิก
              </button>
              <button
                type="submit"
                form="create-scene-full-form"
                className="btn-gold"
                disabled={bgUploading}
                style={{ minHeight: 34, padding: '6px 15px', fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', gap: 5 }}
              >
                <Sparkles size={14} /> สร้างและเข้าจัดฉากนี้
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
