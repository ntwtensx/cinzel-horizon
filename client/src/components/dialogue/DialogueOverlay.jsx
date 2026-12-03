import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  MessageSquare,
  ChevronLeft,
  ChevronRight,
  X,
  Send,
  ScrollText,
  Sparkles,
  FastForward,
  Plus,
} from 'lucide-react';
import {
  TOKEN_FORGE_LIMITS,
  getDisplayTokenName,
  parseDialogueScript,
} from '@shared/tokenForge.js';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const CHAR_INTERVAL_MS = 26;

// กล่องบทสนทนาสไตล์ Visual Novel ที่ซิงค์ทุกคนพร้อมกัน (สิทธิ์ควบคุมเฉพาะ GM 100%)
export default function DialogueOverlay({ isGM = false, roomCode = '' }) {
  const dialogue = useMapStore((s) => s.activeDialogue);
  const [visibleChars, setVisibleChars] = useState(0);
  const [showLiveInput, setShowLiveInput] = useState(false);
  const [liveDraft, setLiveDraft] = useState('');
  const liveInputRef = useRef(null);

  const lines = dialogue?.lines || [];
  const curIndex = Math.max(0, Math.min(lines.length - 1, Number(dialogue?.index || 0)));
  const fullText = lines[curIndex] || '';
  const isComplete = !fullText || visibleChars >= fullText.length;
  const hasPrev = curIndex > 0;
  const hasNext = curIndex + 1 < lines.length;

  // รีเซ็ตและเดินอนิเมชั่นพิมพ์ทีละตัวอักษรทุกครั้งที่เปลี่ยนประโยคหรือรีเซ็ตจังหวะ
  useEffect(() => {
    if (!dialogue || !fullText) {
      setVisibleChars(0);
      return;
    }

    if (dialogue.forceReveal) {
      setVisibleChars(fullText.length);
      return;
    }

    setVisibleChars(0);
    let count = 0;
    const timer = setInterval(() => {
      count += 1;
      if (count >= fullText.length) {
        setVisibleChars(fullText.length);
        clearInterval(timer);
      } else {
        setVisibleChars(count);
      }
    }, CHAR_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [dialogue?.id, curIndex, dialogue?.revealNonce, dialogue?.forceReveal, fullText]);

  // ล้างช่องพิมพ์ต่อสดเมื่อปิดกล่องบทสนทนา
  useEffect(() => {
    if (!dialogue) {
      setShowLiveInput(false);
      setLiveDraft('');
    }
  }, [dialogue]);

  // คีย์ลัดสำหรับ GM เท่านั้น (Space/ลูกศรขวา = แสดงเต็มประโยคหรือไปต่อ, ลูกศรซ้าย = ย้อนกลับ)
  useEffect(() => {
    if (!isGM || !dialogue || !roomCode) return;

    const onKeyDown = (e) => {
      const tag = e.target?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return;

      if (e.code === 'Space' || e.key === 'ArrowRight' || e.key === 'Enter') {
        e.preventDefault();
        if (!isComplete) {
          socketActions.nextDialogue(roomCode, true);
        } else {
          socketActions.nextDialogue(roomCode, false);
        }
      } else if (e.key === 'ArrowLeft' && hasPrev) {
        e.preventDefault();
        socketActions.prevDialogue(roomCode);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        socketActions.closeDialogue(roomCode);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isGM, dialogue, roomCode, isComplete, hasPrev]);

  if (typeof document === 'undefined') return null;

  const accent = dialogue?.speakerColor || '#F2C679';
  const displayedText = fullText.slice(0, visibleChars);

  const handleGmAdvance = () => {
    if (!isGM || !roomCode) return;
    if (!isComplete) {
      socketActions.nextDialogue(roomCode, true);
    } else {
      socketActions.nextDialogue(roomCode, false);
    }
  };

  const handleLiveAppendSubmit = (e) => {
    e.preventDefault();
    if (!isGM || !roomCode) return;
    const clean = liveDraft.trim();
    if (!clean) return;
    socketActions.appendDialogue(roomCode, clean);
    setLiveDraft('');
    setShowLiveInput(false);
  };

  return createPortal(
    <AnimatePresence>
      {dialogue && (
        <motion.div
          key={dialogue.id}
          initial={{ opacity: 0, y: 26, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 20, scale: 0.98 }}
          transition={{ duration: 0.2, ease: 'easeOut' }}
          style={{
            position: 'fixed',
            left: '50%',
            bottom: 'calc(18px + var(--safe-bottom))',
            transform: 'translateX(-50%)',
            width: 'min(760px, calc(100vw - 20px))',
            zIndex: 68,
            pointerEvents: 'auto',
          }}
        >
          <div
            className="glass-panel hud-interactive"
            style={{
              padding: '13px 16px',
              borderRadius: 16,
              borderColor: `${accent}88`,
              background:
                'linear-gradient(155deg, rgba(14, 17, 30, 0.96) 0%, rgba(9, 11, 20, 0.98) 100%)',
              boxShadow: `0 18px 50px rgba(0, 0, 0, 0.78), 0 0 28px ${accent}28`,
              display: 'grid',
              gap: 10,
            }}
          >
            {/* เนื้อหาหลัก: รูป Portrait ด้านซ้าย + ชื่อ & กล่องข้อความด้านขวา */}
            <div style={{ display: 'flex', alignItems: 'flex-start', gap: 13 }}>
              {/* Portrait ตัวละคร หรือตราผู้บรรยาย */}
              <div
                style={{
                  width: 68,
                  height: 68,
                  borderRadius: dialogue.isNarrator ? 14 : '50%',
                  overflow: 'hidden',
                  flexShrink: 0,
                  display: 'grid',
                  placeItems: 'center',
                  background: `radial-gradient(circle at 35% 30%, ${accent}48, #121524)`,
                  border: `2.2px solid ${accent}`,
                  boxShadow: `0 0 18px ${accent}44`,
                  fontSize: 30,
                }}
              >
                {!dialogue.isNarrator && dialogue.speakerAvatar ? (
                  <img
                    src={dialogue.speakerAvatar}
                    alt={dialogue.speakerName}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                  />
                ) : (
                  <span>{dialogue.speakerIcon || (dialogue.isNarrator ? '📜' : '💬')}</span>
                )}
              </div>

              <div style={{ flex: 1, minWidth: 0, display: 'grid', gap: 6 }}>
                {/* แถบชื่อผู้พูด + ตัวนับชุดประโยค */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    flexWrap: 'wrap',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: 8, flexWrap: 'wrap', minWidth: 0 }}>
                    <span
                      style={{
                        fontSize: '0.96rem',
                        fontWeight: 800,
                        color: accent,
                        letterSpacing: '0.01em',
                      }}
                    >
                      {dialogue.speakerName}
                    </span>
                    {dialogue.speakerTitle && (
                      <span style={{ fontSize: '0.73rem', color: 'var(--text-muted)' }}>
                        · {dialogue.speakerTitle}
                      </span>
                    )}
                    {dialogue.isNarrator && (
                      <span
                        className="badge-pill"
                        style={{
                          padding: '1px 7px',
                          fontSize: '0.64rem',
                          color: '#FDE68A',
                          borderColor: 'rgba(242, 198, 121, 0.45)',
                          background: 'rgba(242, 198, 121, 0.14)',
                        }}
                      >
                        บรรยายเนื้อเรื่อง
                      </span>
                    )}
                  </div>

                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                    <span
                      className="badge-pill font-display"
                      style={{
                        padding: '1px 8px',
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: '#E2E8F0',
                        borderColor: `${accent}55`,
                        background: `${accent}18`,
                      }}
                    >
                      {curIndex + 1} / {lines.length}
                    </span>

                    {isGM && (
                      <button
                        type="button"
                        className="btn-ghost"
                        onClick={() => socketActions.closeDialogue(roomCode)}
                        title="ปิดกล่องบทสนทนาทั้งห้อง (Esc)"
                        style={{ padding: 4, color: '#FDA4AF' }}
                      >
                        <X size={15} />
                      </button>
                    )}
                  </div>
                </div>

                {/* กล่องข้อความพิมพ์ทีละตัวอักษร */}
                <div
                  onClick={isGM ? handleGmAdvance : undefined}
                  style={{
                    minHeight: 58,
                    fontSize: 'clamp(0.92rem, 2.2vw, 1.03rem)',
                    lineHeight: 1.65,
                    color: '#FFFBEB',
                    fontStyle: dialogue.isNarrator ? 'italic' : 'normal',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                    cursor: isGM ? 'pointer' : 'default',
                    userSelect: 'none',
                  }}
                >
                  <span>{displayedText}</span>
                  {!isComplete ? (
                    <motion.span
                      animate={{ opacity: [1, 0, 1] }}
                      transition={{ duration: 0.65, repeat: Infinity }}
                      style={{ color: accent, marginLeft: 2, fontWeight: 700 }}
                    >
                      ▍
                    </motion.span>
                  ) : (
                    <motion.span
                      animate={{ y: [0, 3, 0] }}
                      transition={{ duration: 0.9, repeat: Infinity }}
                      style={{
                        display: 'inline-block',
                        marginLeft: 6,
                        color: accent,
                        fontSize: '0.88rem',
                      }}
                    >
                      {hasNext ? '▾' : '✦'}
                    </motion.span>
                  )}
                </div>
              </div>
            </div>

            {/* แถบควบคุมด้านล่าง: ผู้เล่นดูได้อย่างเดียว / GM คุมจังหวะทั้งหมด */}
            <div
              style={{
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                paddingTop: 8,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              {isGM ? (
                <>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                    <button
                      type="button"
                      className="btn-ghost"
                      disabled={!hasPrev}
                      onClick={() => socketActions.prevDialogue(roomCode)}
                      style={{
                        padding: '5px 9px',
                        fontSize: '0.73rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 3,
                        opacity: hasPrev ? 1 : 0.35,
                      }}
                    >
                      <ChevronLeft size={14} /> ย้อนกลับ
                    </button>

                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => {
                        setShowLiveInput((v) => !v);
                        setTimeout(() => liveInputRef.current?.focus(), 40);
                      }}
                      style={{
                        padding: '5px 9px',
                        fontSize: '0.73rem',
                        color: showLiveInput ? '#6EE7B7' : '#BAE6FD',
                        borderColor: showLiveInput
                          ? 'rgba(110, 231, 183, 0.55)'
                          : 'rgba(56, 189, 248, 0.35)',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Plus size={13} /> พิมพ์ต่อสด
                    </button>
                  </div>

                  <button
                    type="button"
                    className="btn-gold"
                    onClick={handleGmAdvance}
                    style={{
                      padding: '6px 14px',
                      fontSize: '0.78rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    {!isComplete ? (
                      <>
                        <FastForward size={14} /> แสดงเต็มประโยค
                      </>
                    ) : hasNext ? (
                      <>
                        <span>ประโยคต่อไป (Space)</span>
                        <ChevronRight size={15} />
                      </>
                    ) : (
                      <>
                        <span>จบบทสนทนา (Space)</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div
                  style={{
                    width: '100%',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    fontSize: '0.71rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  <span>
                    {isComplete
                      ? hasNext
                        ? '⏳ รอ Game Master กดดำเนินบทสนทนาต่อไป...'
                        : '✦ จบช่วงบทสนทนาแล้ว (รอ GM ปิดกล่อง)'
                      : '✍️ กำลังถ่ายทอดคำพูด...'}
                  </span>
                  <span style={{ color: accent, opacity: 0.85 }}>โหมดรับชมเนื้อเรื่อง</span>
                </div>
              )}
            </div>

            {/* ช่องพิมพ์โต้ตอบสดเฉพาะ GM (รองรับคั่น "/" เพื่อเพิ่มทีละหลายประโยคได้) */}
            {isGM && showLiveInput && (
              <form
                onSubmit={handleLiveAppendSubmit}
                style={{
                  display: 'flex',
                  gap: 6,
                  paddingTop: 4,
                }}
              >
                <input
                  ref={liveInputRef}
                  className="input-cozy"
                  value={liveDraft}
                  onChange={(e) => setLiveDraft(e.target.value)}
                  placeholder="พิมพ์คำพูดโต้ตอบสดต่อท้าย... (ใช้ / คั่นประโยคถัดไปได้)"
                  maxLength={TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH}
                  style={{ flex: 1, padding: '7px 10px', fontSize: '0.8rem' }}
                />
                <button
                  type="submit"
                  className="btn-gold"
                  disabled={!liveDraft.trim()}
                  style={{
                    padding: '7px 12px',
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    opacity: liveDraft.trim() ? 1 : 0.45,
                  }}
                >
                  <Send size={13} /> ส่งต่อ
                </button>
              </form>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

// หน้าต่างให้ GM พิมพ์หรือแก้ไขสคริปต์บทสนทนาก่อนกดฉายให้ทุกคนในห้อง
export function GmDialogueComposerModal({
  isOpen,
  onClose,
  roomCode,
  token = null,
  initialNarrator = false,
}) {
  const [isNarrator, setIsNarrator] = useState(initialNarrator);
  const [speakerName, setSpeakerName] = useState('');
  const [speakerTitle, setSpeakerTitle] = useState('');
  const [script, setScript] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (token && !initialNarrator) {
      setIsNarrator(false);
      setSpeakerName(
        token.hideName ? getDisplayTokenName(token, false) : token.name || ''
      );
      setSpeakerTitle(token.title || '');
      setScript(token.dialogueScript || '');
    } else {
      setIsNarrator(true);
      setSpeakerName('ผู้บรรยายเรื่องราว');
      setSpeakerTitle('');
      setScript('');
    }
  }, [isOpen, token, initialNarrator]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  const previewLines = useMemo(() => parseDialogueScript(script), [script]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const accent = isNarrator ? '#F2C679' : token?.color || '#6EE7B7';

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!roomCode || previewLines.length === 0) return;

    socketActions.startDialogue({
      roomCode,
      tokenId: isNarrator ? '' : token?.id || '',
      isNarrator,
      speakerName: speakerName.trim() || (isNarrator ? 'ผู้บรรยายเรื่องราว' : token?.name || 'ตัวละครปริศนา'),
      speakerTitle: isNarrator ? '' : speakerTitle.trim(),
      speakerIcon: isNarrator ? '📜' : token?.icon || '💬',
      speakerAvatar: isNarrator ? '' : token?.avatarUrl || '',
      speakerColor: accent,
      script,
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
          zIndex: 74,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 14,
          background: 'rgba(5, 7, 14, 0.76)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="glass-panel hud-interactive"
          style={{
            width: 'min(540px, 100%)',
            maxHeight: '90dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: `${accent}77`,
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
                  background: `${accent}22`,
                  border: `1.5px solid ${accent}`,
                }}
              >
                {isNarrator ? <ScrollText size={17} color={accent} /> : <MessageSquare size={17} color={accent} />}
              </div>
              <div>
                <div style={{ fontSize: '0.94rem', fontWeight: 700, color: '#FFFBEB' }}>
                  {isNarrator ? 'เปิดกล่องบรรยายเนื้อเรื่อง' : `สั่งให้ ${token?.name || 'ตัวละคร'} พูด`}
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                  ใช้เครื่องหมาย <strong style={{ color: '#FDE68A' }}>/</strong> คั่นระหว่างแต่ละประโยค — GM กดเลื่อนทีละจังหวะ
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* สลับโหมด ตัวละครพูด vs ผู้บรรยาย */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            <button
              type="button"
              className={!isNarrator ? 'btn-gold' : 'btn-ghost'}
              onClick={() => {
                setIsNarrator(false);
                if (token) {
                  setSpeakerName(token.hideName ? getDisplayTokenName(token, false) : token.name || '');
                  setSpeakerTitle(token.title || '');
                } else if (speakerName === 'ผู้บรรยายเรื่องราว') {
                  setSpeakerName('');
                }
              }}
              style={{ padding: '7px 10px', fontSize: '0.76rem', fontWeight: 700 }}
            >
              💬 โหมดตัวละครพูด
            </button>
            <button
              type="button"
              className={isNarrator ? 'btn-gold' : 'btn-ghost'}
              onClick={() => {
                setIsNarrator(true);
                setSpeakerName('ผู้บรรยายเรื่องราว');
              }}
              style={{ padding: '7px 10px', fontSize: '0.76rem', fontWeight: 700 }}
            >
              📜 โหมดผู้บรรยาย (Narrator)
            </button>
          </div>

          {/* ชื่อผู้พูด + ตำแหน่ง */}
          <div style={{ display: 'grid', gridTemplateColumns: isNarrator ? '1fr' : '1fr 1fr', gap: 8 }}>
            <div style={{ display: 'grid', gap: 4 }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)' }}>
                {isNarrator ? 'หัวข้อผู้บรรยาย' : 'ชื่อที่แสดงในกล่องบทสนทนา'}
              </label>
              <input
                className="input-cozy"
                value={speakerName}
                onChange={(e) => setSpeakerName(e.target.value)}
                maxLength={48}
                placeholder={isNarrator ? 'ผู้บรรยายเรื่องราว' : 'เช่น พนักงานกิลด์ หรือ ???'}
                style={{ padding: '7px 10px', fontSize: '0.82rem' }}
              />
            </div>

            {!isNarrator && (
              <div style={{ display: 'grid', gap: 4 }}>
                <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                  ตำแหน่ง / บทบาท (ไม่บังคับ)
                </label>
                <input
                  className="input-cozy"
                  value={speakerTitle}
                  onChange={(e) => setSpeakerTitle(e.target.value)}
                  maxLength={56}
                  placeholder="เช่น เจ้าของโรงเตี๊ยม"
                  style={{ padding: '7px 10px', fontSize: '0.82rem' }}
                />
              </div>
            )}
          </div>

          {/* ช่องพิมพ์ชุดประโยค */}
          <div style={{ display: 'grid', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)' }}>
                ข้อความบทสนทนา (คั่นจังหวะด้วย / )
              </label>
              <span style={{ fontSize: '0.68rem', color: previewLines.length > 0 ? '#6EE7B7' : 'var(--text-muted)' }}>
                แบ่งได้ {previewLines.length} ประโยค
              </span>
            </div>
            <textarea
              className="input-cozy"
              rows={4}
              autoFocus
              maxLength={TOKEN_FORGE_LIMITS.MAX_DIALOGUE_SCRIPT_LENGTH}
              value={script}
              onChange={(e) => setScript(e.target.value)}
              placeholder="ตัวอย่าง: อากาศคืนนี้หนาวผิดปกติ... / พวกเจ้าได้ยินเสียงฝีเท้าหลังประตูนั่นไหม? / เตรียมอาวุธให้พร้อม!"
              style={{ padding: '9px 11px', fontSize: '0.83rem', resize: 'vertical', lineHeight: 1.55 }}
            />
          </div>

          {/* พรีวิวลำดับประโยคที่แยกด้วย / */}
          {previewLines.length > 0 && (
            <div
              style={{
                display: 'grid',
                gap: 4,
                padding: '8px 10px',
                borderRadius: 10,
                background: 'rgba(10, 12, 22, 0.72)',
                border: '1px solid var(--border-subtle)',
                maxHeight: 120,
                overflowY: 'auto',
              }}
            >
              <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                ตัวอย่างจังหวะการแสดงผล:
              </div>
              {previewLines.map((line, i) => (
                <div key={i} style={{ fontSize: '0.74rem', color: '#E2E8F0', display: 'flex', gap: 6 }}>
                  <span className="font-display" style={{ color: accent, fontWeight: 800, flexShrink: 0 }}>
                    {i + 1}.
                  </span>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {line}
                  </span>
                </div>
              ))}
            </div>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              style={{ padding: '9px 14px', fontSize: '0.79rem' }}
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              disabled={previewLines.length === 0}
              className="btn-gold"
              style={{
                flex: 1,
                padding: '9px 14px',
                fontSize: '0.83rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                opacity: previewLines.length > 0 ? 1 : 0.45,
              }}
            >
              <Sparkles size={15} /> ฉายกล่องบทสนทนาให้ทั้งห้อง
            </button>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>,
    document.body
  );
}