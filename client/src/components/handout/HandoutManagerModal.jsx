import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Link as LinkIcon,
  Loader2,
  Save,
  ScrollText,
  Send,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  HANDOUT_FRAMES,
  HANDOUT_FRAME_MAP,
  HANDOUT_LIMITS,
  normalizeHandoutFrame,
} from '@shared/handout.js';
import { useHandoutStore } from '../../store/useHandoutStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

// บีบอัดภาพจากเครื่อง GM เป็น WebP (หรือ JPEG สำรอง) ให้ชัดและไม่เกินเพดาน Socket.IO
async function compressHandoutImage(file) {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์ภาพนี้ได้'));
      el.src = objectUrl;
    });

    const attempts = [
      { maxDim: 1440, quality: 0.84 },
      { maxDim: 1280, quality: 0.78 },
      { maxDim: 1120, quality: 0.72 },
      { maxDim: 960, quality: 0.65 },
      { maxDim: 800, quality: 0.58 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    for (const step of attempts) {
      const scale = Math.min(1, step.maxDim / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      canvas.width = w;
      canvas.height = h;
      ctx.clearRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      let dataUrl = canvas.toDataURL('image/webp', step.quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', step.quality);
      }

      if (dataUrl.length <= HANDOUT_LIMITS.MAX_DATA_URL_LENGTH) {
        return {
          dataUrl,
          width: w,
          height: h,
          sizeKb: Math.round((dataUrl.length * 0.75) / 1024),
        };
      }
    }

    throw new Error('ภาพมีรายละเอียดสูงเกินเพดาน กรุณาลดขนาดภาพก่อนอัปโหลด');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export default function HandoutManagerModal({ isOpen, onClose, roomCode }) {
  const activeHandout = useHandoutStore((s) => s.activeHandout);
  const library = useHandoutStore((s) => s.library);

  const [tab, setTab] = useState('compose'); // 'compose' | 'library'
  const [editingId, setEditingId] = useState('');
  const [title, setTitle] = useState('');
  const [caption, setCaption] = useState('');
  const [frame, setFrame] = useState('parchment');
  const [imageUrl, setImageUrl] = useState('');
  const [urlDraft, setUrlDraft] = useState('');
  const [imageMeta, setImageMeta] = useState('');
  const [saveAlso, setSaveAlso] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  const fileInputRef = useRef(null);

  useEffect(() => {
    if (isOpen && roomCode) {
      socketActions.syncHandouts(roomCode);
      setErrorMsg('');
      setConfirmDeleteId('');
    }
  }, [isOpen, roomCode]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const resetForm = () => {
    setEditingId('');
    setTitle('');
    setCaption('');
    setFrame('parchment');
    setImageUrl('');
    setUrlDraft('');
    setImageMeta('');
    setErrorMsg('');
  };

  const handleFilePicked = async (file) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setErrorMsg('กรุณาเลือกไฟล์รูปภาพ (PNG, JPG, WebP)');
      return;
    }
    setUploading(true);
    setErrorMsg('');
    try {
      const res = await compressHandoutImage(file);
      setImageUrl(res.dataUrl);
      setUrlDraft('');
      setImageMeta(`${res.width}×${res.height} px · ~${res.sizeKb} KB`);
      if (!title.trim()) {
        const baseName = file.name.replace(/\.[^.]+$/, '').slice(0, HANDOUT_LIMITS.MAX_TITLE_LENGTH);
        setTitle(baseName);
      }
    } catch (err) {
      setErrorMsg(err?.message || 'ไม่สามารถบีบอัดไฟล์ภาพได้');
    } finally {
      setUploading(false);
    }
  };

  const handleApplyUrl = () => {
    const clean = urlDraft.trim();
    if (!/^https?:\/\//i.test(clean)) {
      setErrorMsg('กรุณาวางลิงก์รูปที่ขึ้นต้นด้วย https://');
      return;
    }
    setErrorMsg('');
    setImageUrl(clean);
    setImageMeta('ใช้รูปจากลิงก์ภายนอก');
  };

  const handleShowNow = () => {
    if (!imageUrl) {
      setErrorMsg('กรุณาอัปโหลดรูปภาพหรือวางลิงก์รูปก่อนกดฉาย');
      return;
    }
    socketActions.showHandout({
      roomCode,
      handoutId: editingId,
      title: title.trim() || 'ภาพตัวอย่าง',
      caption: caption.trim(),
      imageUrl,
      frame,
      saveToLibrary: saveAlso,
    });
    onClose();
  };

  const handleSaveOnly = () => {
    if (!imageUrl) {
      setErrorMsg('กรุณาอัปโหลดรูปภาพหรือวางลิงก์รูปก่อนบันทึก');
      return;
    }
    socketActions.saveHandout({
      roomCode,
      handoutId: editingId,
      title: title.trim() || 'ภาพตัวอย่าง',
      caption: caption.trim(),
      imageUrl,
      frame,
    });
    resetForm();
    setTab('library');
  };

  const handleEditFromLibrary = (item) => {
    setEditingId(item.handoutId);
    setTitle(item.title || '');
    setCaption(item.caption || '');
    setFrame(normalizeHandoutFrame(item.frame));
    setImageUrl(item.imageUrl || '');
    setUrlDraft(/^https?:\/\//i.test(item.imageUrl || '') ? item.imageUrl : '');
    setImageMeta('กำลังแก้ไขรายการจากคลัง');
    setSaveAlso(true);
    setErrorMsg('');
    setTab('compose');
  };

  return createPortal(
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 86,
          background: 'rgba(4, 6, 12, 0.72)',
          backdropFilter: 'blur(6px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14,
          pointerEvents: 'auto',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          onClick={(e) => e.stopPropagation()}
          className="glass-panel hud-interactive mobile-modal-card"
          style={{
            width: 'min(640px, 100%)',
            maxHeight: '90dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: 'rgba(230, 207, 160, 0.52)',
            boxShadow: '0 22px 60px rgba(0, 0, 0, 0.8), 0 0 32px rgba(230, 207, 160, 0.14)',
            display: 'grid',
            gap: 12,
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
                  background: 'rgba(230, 207, 160, 0.16)',
                  border: '1.5px solid #E6CFA0',
                }}
              >
                <ImageIcon size={17} color="#E6CFA0" />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 800, color: '#FFFBEB' }}>
                  ฉายภาพเอกสารและสิ่งของ (Handout)
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                  อัปโหลดใบภารกิจ จดหมาย แผนที่ หรือรูปสิ่งของส่งขึ้นหน้าจอผู้เล่นทุกคน
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* แถบแจ้งเตือนหากกำลังฉายภาพค้างอยู่บนจอผู้เล่น */}
          {activeHandout && (
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
                padding: '8px 11px',
                borderRadius: 11,
                background: 'rgba(16, 42, 34, 0.62)',
                border: '1px solid rgba(74, 222, 128, 0.5)',
              }}
            >
              <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#A7F3D0', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Eye size={14} color="#4ADE80" />
                <span>กำลังฉายให้ทั้งห้อง: <strong style={{ color: '#FFFBEB' }}>{activeHandout.title || 'ภาพตัวอย่าง'}</strong></span>
              </span>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => socketActions.closeHandout(roomCode)}
                style={{
                  minHeight: 30,
                  padding: '4px 10px',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  color: '#FFE4E6',
                  borderColor: '#FB7185',
                  background: 'rgba(225, 29, 72, 0.3)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <EyeOff size={13} /> ปิดภาพจากทุกจอ
              </button>
            </div>
          )}

          {/* แท็บสลับ: สร้าง/อัปโหลดใหม่ vs คลังภาพประจำห้อง */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              className={tab === 'compose' ? 'btn-gold' : 'btn-ghost'}
              onClick={() => setTab('compose')}
              style={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <Upload size={14} />
              <span>{editingId ? 'แก้ไขภาพที่เลือก' : 'อัปโหลด / ฉายภาพใหม่'}</span>
            </button>
            <button
              type="button"
              className={tab === 'library' ? 'btn-gold' : 'btn-ghost'}
              onClick={() => setTab('library')}
              style={{ minHeight: 36, fontSize: '0.78rem', fontWeight: 800, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            >
              <ScrollText size={14} />
              <span>คลังภาพของห้อง ({library.length}/{HANDOUT_LIMITS.MAX_LIBRARY_PER_ROOM})</span>
            </button>
          </div>

          {errorMsg && (
            <div
              style={{
                padding: '8px 11px',
                borderRadius: 10,
                background: 'rgba(225, 29, 72, 0.18)',
                border: '1px solid rgba(251, 113, 133, 0.55)',
                color: '#FECDD3',
                fontSize: '0.75rem',
                fontWeight: 600,
              }}
            >
              {errorMsg}
            </div>
          )}

          {tab === 'compose' ? (
            <div style={{ display: 'grid', gap: 11 }}>
              {/* กล่องอัปโหลดรูปภาพ / ลากวาง + พรีวิว */}
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = '';
                  if (f) handleFilePicked(f);
                }}
              />

              <div
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  const f = e.dataTransfer.files?.[0];
                  if (f) handleFilePicked(f);
                }}
                onClick={() => !uploading && fileInputRef.current?.click()}
                style={{
                  borderRadius: 12,
                  border: `1.5px dashed ${imageUrl ? 'rgba(230, 207, 160, 0.55)' : 'rgba(255, 255, 255, 0.24)'}`,
                  background: 'rgba(8, 10, 18, 0.72)',
                  padding: imageUrl ? 10 : '22px 14px',
                  cursor: uploading ? 'wait' : 'pointer',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 8,
                  textAlign: 'center',
                }}
              >
                {uploading ? (
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, color: '#FDE68A', fontSize: '0.8rem', fontWeight: 700 }}>
                    <Loader2 size={16} className="spin" /> กำลังย่อและแปลงภาพเป็น WebP...
                  </div>
                ) : imageUrl ? (
                  <>
                    <img
                      src={imageUrl}
                      alt="Preview"
                      style={{
                        maxWidth: '100%',
                        maxHeight: 220,
                        borderRadius: 8,
                        objectFit: 'contain',
                        boxShadow: '0 8px 24px rgba(0,0,0,0.6)',
                      }}
                    />
                    <div style={{ fontSize: '0.7rem', color: '#CBD5E1' }}>
                      {imageMeta || 'พร้อมฉาย'} · แตะเพื่อเปลี่ยนรูปอื่น
                    </div>
                  </>
                ) : (
                  <>
                    <Upload size={22} color="#E6CFA0" />
                    <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#FFFBEB' }}>
                      คลิกเลือกไฟล์ภาพ หรือลากรูปมาวางที่นี่
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                      รองรับ PNG / JPG / WebP · ระบบจะย่อขนาดให้อัตโนมัติเพื่อส่งขึ้นจอผู้เล่นไวสุด
                    </div>
                  </>
                )}
              </div>

              {/* ทางเลือกวางลิงก์รูปภาพ */}
              <div style={{ display: 'flex', gap: 6 }}>
                <div style={{ position: 'relative', flex: 1 }}>
                  <input
                    className="input-cozy"
                    placeholder="หรือวางลิงก์รูปภาพ https://..."
                    value={urlDraft}
                    onChange={(e) => setUrlDraft(e.target.value)}
                    style={{ width: '100%', padding: '7px 10px', fontSize: '0.77rem' }}
                  />
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleApplyUrl}
                  style={{ padding: '6px 11px', fontSize: '0.74rem', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 5 }}
                >
                  <LinkIcon size={13} /> ใช้ลิงก์นี้
                </button>
              </div>

              {/* ชื่อเรื่อง & คำบรรยาย */}
              <div style={{ display: 'grid', gap: 7 }}>
                <input
                  className="input-cozy"
                  placeholder="ชื่อเอกสารหรือสิ่งของ เช่น ใบภารกิจกิลด์, จดหมายลับ, กุญแจโบราณ..."
                  value={title}
                  onChange={(e) => setTitle(e.target.value.slice(0, HANDOUT_LIMITS.MAX_TITLE_LENGTH))}
                  style={{ padding: '8px 11px', fontSize: '0.83rem', fontWeight: 700 }}
                />

                <textarea
                  className="input-cozy"
                  rows={2}
                  placeholder="คำบรรยายประกอบใต้ภาพ (ไม่ใส่ก็ได้ เช่น ข้อความแปลจากลายมือ หรือคำอธิบายสิ่งของ)"
                  value={caption}
                  onChange={(e) => setCaption(e.target.value.slice(0, HANDOUT_LIMITS.MAX_CAPTION_LENGTH))}
                  style={{ padding: '8px 11px', fontSize: '0.79rem', resize: 'vertical', minHeight: 54 }}
                />
              </div>

              {/* เลือกรูปแบบกรอบ 3 สไตล์ */}
              <div style={{ display: 'grid', gap: 5 }}>
                <span style={{ fontSize: '0.71rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  สไตล์กรอบแสดงผลบนหน้าจอผู้เล่น
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                  {HANDOUT_FRAMES.map((fr) => {
                    const selected = frame === fr.id;
                    return (
                      <button
                        key={fr.id}
                        type="button"
                        className="btn-ghost"
                        onClick={() => setFrame(fr.id)}
                        title={fr.desc}
                        style={{
                          padding: '7px 8px',
                          display: 'grid',
                          gap: 3,
                          justifyItems: 'center',
                          textAlign: 'center',
                          borderColor: selected ? fr.accent : 'rgba(255,255,255,0.12)',
                          background: selected ? fr.tagBg : 'rgba(10, 12, 22, 0.55)',
                          color: selected ? '#FFFBEB' : 'var(--text-muted)',
                        }}
                      >
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.74rem', fontWeight: 800, color: selected ? fr.accent : '#CBD5E1' }}>
                          {fr.id === 'parchment' ? <ScrollText size={13} /> : fr.id === 'artifact' ? <Sparkles size={13} /> : <ImageIcon size={13} />}
                          <span>{fr.label}</span>
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ตัวเลือกเก็บลงคลังพร้อมฉาย + ปุ่มคำสั่ง */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, flexWrap: 'wrap', paddingTop: 4 }}>
                <button
                  type="button"
                  onClick={() => setSaveAlso((v) => !v)}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 7,
                    background: 'transparent',
                    border: 'none',
                    padding: 0,
                    cursor: 'pointer',
                    color: saveAlso ? '#A7F3D0' : 'var(--text-muted)',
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
                      background: saveAlso ? '#4ADE80' : 'rgba(255,255,255,0.08)',
                      border: `1.5px solid ${saveAlso ? '#4ADE80' : 'rgba(255,255,255,0.22)'}`,
                      color: '#0D101B',
                    }}
                  >
                    {saveAlso && <Check size={12} strokeWidth={3} />}
                  </span>
                  <span>บันทึกลงคลังภาพของห้องไว้ใช้ซ้ำด้วย</span>
                </button>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  {editingId && (
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={resetForm}
                      style={{ minHeight: 36, padding: '6px 10px', fontSize: '0.74rem' }}
                    >
                      ล้างฟอร์ม
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn-ghost"
                    disabled={!imageUrl || uploading}
                    onClick={handleSaveOnly}
                    style={{
                      minHeight: 36,
                      padding: '6px 12px',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                      color: '#E6CFA0',
                      borderColor: 'rgba(230, 207, 160, 0.45)',
                      opacity: !imageUrl || uploading ? 0.45 : 1,
                    }}
                  >
                    <Save size={14} /> {editingId ? 'บันทึกการแก้ไข' : 'เก็บลงคลังก่อน'}
                  </button>

                  <button
                    type="button"
                    className="btn-gold"
                    disabled={!imageUrl || uploading}
                    onClick={handleShowNow}
                    style={{
                      minHeight: 36,
                      padding: '6px 14px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 6,
                      opacity: !imageUrl || uploading ? 0.45 : 1,
                    }}
                  >
                    <Send size={14} /> ฉายให้ผู้เล่นดูทันที
                  </button>
                </div>
              </div>
            </div>
          ) : (
            /* แท็บคลังภาพประจำห้อง */
            library.length === 0 ? (
              <div
                style={{
                  padding: '28px 16px',
                  borderRadius: 12,
                  border: '1px dashed rgba(255,255,255,0.16)',
                  textAlign: 'center',
                  color: 'var(--text-muted)',
                  fontSize: '0.8rem',
                  display: 'grid',
                  gap: 8,
                  justifyItems: 'center',
                }}
              >
                <ImageIcon size={24} opacity={0.55} />
                <div>ยังไม่มีภาพในคลังของห้องนี้ — กดแท็บ "อัปโหลด / ฉายภาพใหม่" เพื่อเพิ่มเอกสารหรือสิ่งของ</div>
              </div>
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))', gap: 9 }}>
                {library.map((item) => {
                  const fTheme = HANDOUT_FRAME_MAP[normalizeHandoutFrame(item.frame)] || HANDOUT_FRAME_MAP.parchment;
                  const isCurrentlyShown = activeHandout?.handoutId && activeHandout.handoutId === item.handoutId;
                  const isConfirmDel = confirmDeleteId === item.handoutId;

                  return (
                    <div
                      key={item.handoutId}
                      style={{
                        borderRadius: 12,
                        overflow: 'hidden',
                        background: 'rgba(11, 14, 24, 0.88)',
                        border: `1.5px solid ${isCurrentlyShown ? '#4ADE80' : fTheme.border}`,
                        display: 'flex',
                        flexDirection: 'column',
                      }}
                    >
                      <div
                        style={{
                          height: 112,
                          background: '#080A12',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          position: 'relative',
                          overflow: 'hidden',
                        }}
                      >
                        <img
                          src={item.imageUrl}
                          alt={item.title}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                        <span
                          className="badge-pill"
                          style={{
                            position: 'absolute',
                            top: 6,
                            left: 6,
                            padding: '1px 7px',
                            fontSize: '0.62rem',
                            fontWeight: 700,
                            color: fTheme.accent,
                            borderColor: fTheme.border,
                            background: 'rgba(8, 10, 18, 0.86)',
                          }}
                        >
                          {fTheme.label}
                        </span>
                      </div>

                      <div style={{ padding: '8px 9px', display: 'grid', gap: 6, flex: 1 }}>
                        <div
                          style={{
                            fontSize: '0.79rem',
                            fontWeight: 800,
                            color: '#FFFBEB',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                          title={item.title}
                        >
                          {item.title || 'ภาพตัวอย่าง'}
                        </div>

                        {item.caption && (
                          <div
                            style={{
                              fontSize: '0.68rem',
                              color: 'var(--text-muted)',
                              display: '-webkit-box',
                              WebkitLineClamp: 2,
                              WebkitBoxOrient: 'vertical',
                              overflow: 'hidden',
                              lineHeight: 1.35,
                            }}
                          >
                            {item.caption}
                          </div>
                        )}

                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 'auto', paddingTop: 2 }}>
                          <button
                            type="button"
                            className="btn-gold"
                            onClick={() => {
                              socketActions.showHandout({ roomCode, handoutId: item.handoutId });
                              onClose();
                            }}
                            style={{
                              flex: 1,
                              minHeight: 30,
                              padding: '4px 7px',
                              fontSize: '0.71rem',
                              fontWeight: 800,
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: 4,
                            }}
                          >
                            <Eye size={12} /> ฉาย
                          </button>

                          <button
                            type="button"
                            className="btn-ghost"
                            onClick={() => handleEditFromLibrary(item)}
                            title="แก้ไข"
                            style={{ minHeight: 30, minWidth: 30, padding: 4 }}
                          >
                            <Edit3 size={12} />
                          </button>

                          {isConfirmDel ? (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => {
                                socketActions.deleteHandout(roomCode, item.handoutId);
                                setConfirmDeleteId('');
                              }}
                              style={{
                                minHeight: 30,
                                padding: '3px 7px',
                                fontSize: '0.66rem',
                                fontWeight: 800,
                                color: '#FFF1F2',
                                background: 'rgba(225, 29, 72, 0.72)',
                                borderColor: '#FB7185',
                              }}
                            >
                              ลบ?
                            </button>
                          ) : (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() => setConfirmDeleteId(item.handoutId)}
                              title="ลบออกจากคลัง"
                              style={{ minHeight: 30, minWidth: 30, padding: 4, color: '#FDA4AF' }}
                            >
                              <Trash2 size={12} />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>,
    document.body
  );
}
