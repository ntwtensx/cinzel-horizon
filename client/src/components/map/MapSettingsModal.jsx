import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Map as MapIcon,
  X,
  Upload,
  Link as LinkIcon,
  Trash2,
  Grid,
  CloudFog,
  Check,
  Sparkles,
  Image as ImageIcon,
  Loader2,
  Eye,
  RotateCcw,
} from 'lucide-react';
import {
  AMBIENT_LIGHT_LEVELS,
  MAP_LIMITS,
  MAP_PRESETS,
  getMapPreset,
} from '@shared/mapPresets.js';
import { BOARD_CONFIG } from '@shared/gameRules.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const GRID_SIZE_PRESETS = [
  { label: 'ห้องแคบ 12×9', cols: 12, rows: 9 },
  { label: 'มาตรฐาน 16×12', cols: 16, rows: 12 },
  { label: 'ลานกว้าง 20×14', cols: 20, rows: 14 },
  { label: 'สมรภูมิใหญ่ 24×16', cols: 24, rows: 16 },
];

const FIT_OPTIONS = [
  { id: 'cover', label: 'เต็มกรอบ (Cover)' },
  { id: 'stretch', label: 'ยืดพอดีช่อง (Stretch)' },
  { id: 'contain', label: 'เห็นครบทั้งรูป (Contain)' },
];

const GRID_COLOR_SWATCHES = [
  '#F2C679',
  '#FFFFFF',
  '#38BDF8',
  '#4ADE80',
  '#FB923C',
  '#C084FC',
  '#F87171',
  '#111827',
];

// ย่อขนาดและแปลงไฟล์รูปทุกชนิด (PNG/JPG/WebP) ให้เป็น WebP น้ำหนักเบาไม่เกินเพดาน Socket/MongoDB
async function compressImageFileToWebp(file) {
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
        const approxKb = Math.round((dataUrl.length * 3) / 4 / 1024);
        const format = dataUrl.startsWith('data:image/webp') ? 'WebP' : 'JPEG';
        return { dataUrl, width: dstW, height: dstH, approxKb, format };
      }
    }

    throw new Error('ภาพมีรายละเอียดสูงเกินไป กรุณาลองใช้ภาพขนาดเล็กลงหรือวางเป็นลิงก์ URL แทน');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function MapSettingsModal({ isOpen, onClose, roomCode, map }) {
  const fileInputRef = useRef(null);

  const [name, setName] = useState('');
  const [presetId, setPresetId] = useState('horizon_torch');
  const [backgroundUrl, setBackgroundUrl] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [backgroundFit, setBackgroundFit] = useState('cover');
  const [backgroundOpacity, setBackgroundOpacity] = useState(1);
  const [gridOpacity, setGridOpacity] = useState(0.12);
  const [gridColor, setGridColor] = useState('#F2C679');
  const [cols, setCols] = useState(BOARD_CONFIG.DEFAULT_COLS);
  const [rows, setRows] = useState(BOARD_CONFIG.DEFAULT_ROWS);
  const [fogEnabled, setFogEnabled] = useState(false);
  const [visionMode, setVisionMode] = useState('manual');
  const [ambientLight, setAmbientLight] = useState('bright');

  const [compressing, setCompressing] = useState(false);
  const [uploadMeta, setUploadMeta] = useState('');
  const [localError, setLocalError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    const preset = getMapPreset(map?.presetId);
    const currentBg = map?.backgroundUrl || '';
    setName(map?.name || preset.nameTh);
    setPresetId(preset.id);
    setBackgroundUrl(currentBg);
    setUrlDraft(currentBg.startsWith('data:image/') ? '' : currentBg);
    setBackgroundFit(map?.backgroundFit || 'cover');
    setBackgroundOpacity(map?.backgroundOpacity ?? 1);
    setGridOpacity(map?.gridOpacity ?? preset.defaultGridOpacity ?? 0.12);
    setGridColor(map?.gridColor || preset.gridColor || '#F2C679');
    setCols(Number(map?.cols || BOARD_CONFIG.DEFAULT_COLS));
    setRows(Number(map?.rows || BOARD_CONFIG.DEFAULT_ROWS));
    setFogEnabled(Boolean(map?.fogEnabled));
    setVisionMode(map?.visionMode || 'manual');
    setAmbientLight(map?.ambientLight || 'bright');
    setUploadMeta(
      currentBg.startsWith('data:image/')
        ? `ใช้ภาพที่อัปโหลดอยู่ (~${Math.round((currentBg.length * 3) / 4 / 1024)} KB)`
        : ''
    );
    setLocalError('');
  }, [isOpen, map]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const activePreset = getMapPreset(presetId);
  const wallCount = map?.blockedTiles?.length || 0;
  const lowObsCount = map?.lowObstacleTiles?.length || 0;
  const doorCount = map?.doors?.length || 0;
  const fogCount = map?.fogTiles?.length || 0;
  const exploredCount = map?.exploredTiles?.length || 0;

  const handleSelectPreset = (preset) => {
    setPresetId(preset.id);
    setGridColor(preset.gridColor);
    setGridOpacity(preset.defaultGridOpacity);
    if (!name.trim() || MAP_PRESETS.some((p) => p.nameTh === name.trim())) {
      setName(preset.nameTh);
    }
  };

  const handleUrlInputChange = (val) => {
    setUrlDraft(val);
    setBackgroundUrl(val.trim());
    setUploadMeta('');
    setLocalError('');
  };

  const handleFileSelected = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setLocalError('กรุณาเลือกไฟล์รูปภาพ (WebP, PNG หรือ JPG)');
      return;
    }

    setCompressing(true);
    setLocalError('');
    try {
      const res = await compressImageFileToWebp(file);
      setBackgroundUrl(res.dataUrl);
      setUrlDraft('');
      setUploadMeta(
        `แปลงเป็น ${res.format} สำเร็จ (${res.width}×${res.height}px · ${res.approxKb} KB)`
      );
    } catch (err) {
      setLocalError(err?.message || 'อัปโหลดภาพไม่สำเร็จ');
    } finally {
      setCompressing(false);
    }
  };

  const handleClearImage = () => {
    setBackgroundUrl('');
    setUrlDraft('');
    setUploadMeta('');
    setLocalError('');
  };

  const handleSave = (e) => {
    e.preventDefault();
    if (!roomCode || compressing) return;

    const trimmedBg = backgroundUrl.trim();
    if (trimmedBg && !trimmedBg.startsWith('data:image/') && !/^https?:\/\//i.test(trimmedBg)) {
      setLocalError('ลิงก์รูปภาพต้องขึ้นต้นด้วย https:// หรืออัปโหลดจากเครื่อง');
      return;
    }

    socketActions.updateMapConfig({
      roomCode,
      name: name.trim() || activePreset.nameTh,
      presetId,
      backgroundUrl: trimmedBg,
      backgroundFit,
      backgroundOpacity,
      gridOpacity,
      gridColor,
      cols,
      rows,
      fogEnabled,
      visionMode,
      ambientLight,
    });
    onClose();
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
          padding: 14,
          background: 'rgba(5, 7, 14, 0.74)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.form
          onSubmit={handleSave}
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="glass-panel hud-interactive"
          style={{
            width: 'min(560px, 100%)',
            maxHeight: '90dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: activePreset.borderColor,
            display: 'grid',
            gap: 13,
          }}
        >
          {/* หัวหน้าต่าง */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 10,
                  display: 'grid',
                  placeItems: 'center',
                  background: 'rgba(242, 198, 121, 0.16)',
                  border: '1.5px solid var(--gold)',
                }}
              >
                <MapIcon size={17} color="var(--gold)" />
              </div>
              <div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#FFFBEB' }}>
                  จัดการแผนที่และฉาก (Scene Studio)
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                  เปลี่ยนภาพพื้นหลัง, ขนาดตาราง, ระบบสายตาและแสงสว่าง ซิงค์ทั้งห้องทันที
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* 1. ชื่อฉาก */}
          <div style={{ display: 'grid', gap: 5 }}>
            <label style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--gold)' }}>
              1. ชื่อฉากปัจจุบัน
            </label>
            <input
              className="input-cozy"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={60}
              placeholder="ตั้งชื่อฉาก เช่น ป่าต้องห้ามชั้นใน..."
              style={{ padding: '8px 11px', fontSize: '0.84rem' }}
            />
          </div>

          {/* 2. ฉากบรรยากาศสำเร็จรูป 6 สไตล์ */}
          <div style={{ display: 'grid', gap: 6 }}>
            <div style={{ fontSize: '0.74rem', fontWeight: 700, color: 'var(--gold)' }}>
              2. ธีมพื้นฉากสำเร็จรูป (6 บรรยากาศ)
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(158px, 1fr))', gap: 6 }}>
              {MAP_PRESETS.map((preset) => {
                const selected = presetId === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => handleSelectPreset(preset)}
                    style={{
                      padding: '7px 9px',
                      borderRadius: 10,
                      cursor: 'pointer',
                      textAlign: 'left',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: 7,
                      background: `linear-gradient(135deg, ${preset.accentColor}, ${preset.baseColor})`,
                      border: `1.5px solid ${selected ? preset.gridColor : 'rgba(255,255,255,0.12)'}`,
                      boxShadow: selected ? `0 0 14px ${preset.borderColor}` : 'none',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.74rem', fontWeight: 700, color: '#FFFBEB', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {preset.icon} {preset.nameTh}
                      </div>
                      <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {preset.desc}
                      </div>
                    </div>
                    {selected && (
                      <span
                        style={{
                          width: 18,
                          height: 18,
                          borderRadius: 5,
                          background: preset.gridColor,
                          color: '#0D101B',
                          display: 'grid',
                          placeItems: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Check size={11} strokeWidth={3} />
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3. ภาพพื้นหลังแผนที่ */}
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
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                <ImageIcon size={14} /> 3. ภาพพื้นหลังแผนที่ (รองรับ WebP / JPG / PNG)
              </span>
              {backgroundUrl && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleClearImage}
                  style={{ padding: '3px 8px', fontSize: '0.69rem', color: '#FDA4AF', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                >
                  <Trash2 size={12} /> ลบภาพพื้นหลัง
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: '1 1 220px', display: 'flex', alignItems: 'center' }}>
                <LinkIcon size={14} color="var(--text-muted)" style={{ position: 'absolute', left: 10, pointerEvents: 'none' }} />
                <input
                  className="input-cozy"
                  value={urlDraft}
                  onChange={(e) => handleUrlInputChange(e.target.value)}
                  placeholder="วางลิงก์ภาพ https://... (เช่น .webp / .jpg)"
                  style={{ padding: '8px 10px 8px 30px', fontSize: '0.78rem', width: '100%' }}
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
                  padding: '8px 12px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                  flexShrink: 0,
                }}
              >
                {compressing ? <Loader2 size={14} className="dice-orb-spinning" /> : <Upload size={14} />}
                <span>{compressing ? 'กำลังแปลง WebP...' : 'อัปโหลดรูป (แปลง WebP)'}</span>
              </button>
            </div>

            {uploadMeta && (
              <div style={{ fontSize: '0.7rem', color: '#4ADE80' }}>
                ✓ {uploadMeta}
              </div>
            )}
            {localError && (
              <div style={{ fontSize: '0.72rem', color: '#FDA4AF' }}>
                ⚠ {localError}
              </div>
            )}

            {backgroundUrl && (
              <div style={{ display: 'grid', gap: 8 }}>
                <div
                  style={{
                    width: '100%',
                    height: 118,
                    borderRadius: 9,
                    overflow: 'hidden',
                    border: `1px solid ${activePreset.borderColor}`,
                    background: activePreset.baseColor,
                    position: 'relative',
                  }}
                >
                  <img
                    src={backgroundUrl}
                    alt="ตัวอย่างพื้นหลังแผนที่"
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit:
                        backgroundFit === 'stretch'
                          ? 'fill'
                          : backgroundFit === 'contain'
                            ? 'contain'
                            : 'cover',
                      opacity: backgroundOpacity,
                      display: 'block',
                    }}
                  />
                </div>

                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {FIT_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className="btn-ghost"
                      onClick={() => setBackgroundFit(opt.id)}
                      style={{
                        padding: '4px 8px',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        borderColor: backgroundFit === opt.id ? 'var(--gold)' : 'var(--border-subtle)',
                        color: backgroundFit === opt.id ? 'var(--gold)' : 'var(--text-muted)',
                        background: backgroundFit === opt.id ? 'rgba(242, 198, 121, 0.14)' : 'transparent',
                      }}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                    ความสว่างภาพ: <strong style={{ color: '#FFFBEB' }}>{Math.round(backgroundOpacity * 100)}%</strong>
                  </span>
                  <input
                    type="range"
                    min={15}
                    max={100}
                    value={Math.round(backgroundOpacity * 100)}
                    onChange={(e) => setBackgroundOpacity(Number(e.target.value) / 100)}
                    style={{ flex: 1, accentColor: '#F2C679', cursor: 'pointer' }}
                  />
                </div>
              </div>
            )}
          </div>

          {/* 4. ขนาดกระดานและเส้นกริด */}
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
            <div style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
              <Grid size={14} /> 4. ขนาดตารางและเส้นกริด
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {GRID_SIZE_PRESETS.map((sz) => {
                const active = cols === sz.cols && rows === sz.rows;
                return (
                  <button
                    key={sz.label}
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      setCols(sz.cols);
                      setRows(sz.rows);
                    }}
                    style={{
                      padding: '4px 8px',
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

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>แนวนอน (Cols)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setCols((v) => Math.max(MAP_LIMITS.MIN_COLS, v - 1))}
                    style={{ width: 26, height: 26 }}
                  >
                    -
                  </button>
                  <span className="font-display" style={{ minWidth: 26, textAlign: 'center', fontWeight: 800, color: '#FFFBEB' }}>
                    {cols}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setCols((v) => Math.min(MAP_LIMITS.MAX_COLS, v + 1))}
                    style={{ width: 26, height: 26 }}
                  >
                    +
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
                <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>แนวตั้ง (Rows)</span>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setRows((v) => Math.max(MAP_LIMITS.MIN_ROWS, v - 1))}
                    style={{ width: 26, height: 26 }}
                  >
                    -
                  </button>
                  <span className="font-display" style={{ minWidth: 26, textAlign: 'center', fontWeight: 800, color: '#FFFBEB' }}>
                    {rows}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setRows((v) => Math.min(MAP_LIMITS.MAX_ROWS, v + 1))}
                    style={{ width: 26, height: 26 }}
                  >
                    +
                  </button>
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                ความทึบเส้นตาราง: <strong style={{ color: '#FFFBEB' }}>{Math.round(gridOpacity * 100)}%</strong>
              </span>
              <input
                type="range"
                min={0}
                max={65}
                value={Math.round(gridOpacity * 100)}
                onChange={(e) => setGridOpacity(Number(e.target.value) / 100)}
                style={{ flex: 1, accentColor: '#F2C679', cursor: 'pointer' }}
              />
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>สีเส้นกริด</span>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                {GRID_COLOR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setGridColor(hex)}
                    title={hex}
                    style={{
                      width: 22,
                      height: 22,
                      borderRadius: '50%',
                      background: hex,
                      border: gridColor.toLowerCase() === hex.toLowerCase()
                        ? '2.5px solid #FFFBEB'
                        : '1.5px solid rgba(255,255,255,0.28)',
                      boxShadow: gridColor.toLowerCase() === hex.toLowerCase()
                        ? `0 0 10px ${hex}`
                        : 'none',
                      cursor: 'pointer',
                    }}
                  />
                ))}
              </div>
            </div>
          </div>

          {/* 5. โหมดหมอกบังตา & ระบบสายตาอัตโนมัติ (Dynamic Vision & Darkness) */}
          <div
            style={{
              display: 'grid',
              gap: 9,
              padding: '10px 12px',
              borderRadius: 12,
              background: 'rgba(10, 12, 22, 0.72)',
              border: `1px solid ${visionMode === 'dynamic' ? 'rgba(56, 189, 248, 0.48)' : 'var(--border-subtle)'}`,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: visionMode === 'dynamic' ? '#38BDF8' : '#C084FC', display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                {visionMode === 'dynamic' ? <Eye size={14} /> : <CloudFog size={14} />}
                <span>5. ระบบการมองเห็นและแสงสว่างของฉาก</span>
              </span>
              <span style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                กำแพง {wallCount} · ขวางเตี้ย {lowObsCount} · ประตู {doorCount}
              </span>
            </div>

            {/* สลับโหมด: หมอกวาดมือ vs สายตาและแสงอัตโนมัติ */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setVisionMode('manual')}
                style={{
                  padding: '8px 9px',
                  textAlign: 'left',
                  display: 'grid',
                  gap: 2,
                  borderColor: visionMode === 'manual' ? '#C084FC' : 'var(--border-subtle)',
                  background: visionMode === 'manual' ? 'rgba(192, 132, 252, 0.18)' : 'rgba(12, 14, 24, 0.6)',
                }}
              >
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: visionMode === 'manual' ? '#E9D5FF' : 'var(--text-main)' }}>
                  🌫️ หมอกวาดมือ (Manual)
                </span>
                <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                  GM ใช้พู่กันเปิด-ปิดหมอกเอง เหมาะกับเมือง/ลานกว้าง
                </span>
              </button>

              <button
                type="button"
                className="btn-ghost"
                onClick={() => setVisionMode('dynamic')}
                style={{
                  padding: '8px 9px',
                  textAlign: 'left',
                  display: 'grid',
                  gap: 2,
                  borderColor: visionMode === 'dynamic' ? '#38BDF8' : 'var(--border-subtle)',
                  background: visionMode === 'dynamic' ? 'rgba(56, 189, 248, 0.18)' : 'rgba(12, 14, 24, 0.6)',
                }}
              >
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: visionMode === 'dynamic' ? '#E0F2FE' : 'var(--text-main)' }}>
                  👁️ สายตา & ความมืด (Dynamic)
                </span>
                <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>
                  ติดกำแพง/ประตู + แสงคบเพลิง & Darkvision อัตโนมัติ
                </span>
              </button>
            </div>

            {visionMode === 'manual' ? (
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  ช่องหมอกที่วาดไว้: <strong style={{ color: '#E9D5FF' }}>{fogCount} ช่อง</strong>
                </span>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setFogEnabled((v) => !v)}
                  style={{
                    padding: '5px 11px',
                    fontSize: '0.73rem',
                    fontWeight: 700,
                    borderColor: fogEnabled ? '#C084FC' : 'var(--border-subtle)',
                    background: fogEnabled ? 'rgba(192, 132, 252, 0.22)' : 'transparent',
                    color: fogEnabled ? '#E9D5FF' : 'var(--text-muted)',
                  }}
                >
                  {fogEnabled ? 'กำลังเปิดหมอก' : 'ปิดหมอกอยู่'}
                </button>
              </div>
            ) : (
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ fontSize: '0.71rem', color: '#BAE6FD', fontWeight: 700 }}>
                  ระดับแสงสว่างประจำฉาก (Ambient Light)
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 6 }}>
                  {AMBIENT_LIGHT_LEVELS.map((lvl) => {
                    const chosen = ambientLight === lvl.id;
                    return (
                      <button
                        key={lvl.id}
                        type="button"
                        onClick={() => setAmbientLight(lvl.id)}
                        style={{
                          padding: '7px 8px',
                          borderRadius: 9,
                          cursor: 'pointer',
                          textAlign: 'left',
                          display: 'grid',
                          gap: 3,
                          background: chosen ? `${lvl.color}24` : 'rgba(12, 14, 24, 0.65)',
                          border: `1.5px solid ${chosen ? lvl.color : 'rgba(255,255,255,0.12)'}`,
                          boxShadow: chosen ? `0 0 12px ${lvl.color}33` : 'none',
                        }}
                      >
                        <span style={{ fontSize: '0.73rem', fontWeight: 800, color: chosen ? '#FFFBEB' : lvl.color }}>
                          {lvl.label}
                        </span>
                        <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                          {lvl.desc}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
                    สำรวจแผนที่ไปแล้ว: <strong style={{ color: '#6EE7B7' }}>{exploredCount} ช่อง</strong>
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={exploredCount === 0}
                    onClick={() => socketActions.resetExploredTiles(roomCode)}
                    style={{
                      padding: '4px 9px',
                      fontSize: '0.7rem',
                      color: '#FDE68A',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      opacity: exploredCount === 0 ? 0.45 : 1,
                    }}
                    title="ล้างความจำแผนที่ที่เคยเดินผ่าน กลับไปมืดทั้งหมดยกเว้นระยะสายตาปัจจุบัน"
                  >
                    <RotateCcw size={12} /> รีเซ็ตพื้นที่สำรวจแล้ว
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* ปุ่มบันทึก */}
          <div style={{ display: 'flex', gap: 8, paddingTop: 2 }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              style={{ padding: '9px 14px', fontSize: '0.8rem' }}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={compressing}
              className="btn-gold"
              style={{
                flex: 1,
                padding: '10px 14px',
                fontSize: '0.84rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Sparkles size={16} />
              <span>บันทึกและอัปเดตแผนที่ทั้งห้อง</span>
            </button>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>,
    document.body
  );
}