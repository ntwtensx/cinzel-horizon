import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Cloud, Sparkles, Send, Trash2, X } from 'lucide-react';
import {
  THOUGHT_QUICK_PRESETS,
  THOUGHT_TYPES,
  TOKEN_FORGE_LIMITS,
} from '@shared/tokenForge.js';
import { socketActions } from '../../hooks/useSocketSync.js';

export default function ThoughtBubblePopover({ isOpen, onClose, roomCode, token }) {
  const inputRef = useRef(null);
  const [text, setText] = useState('');
  const [thoughtType, setThoughtType] = useState('thought');

  useEffect(() => {
    if (!isOpen || !token) return;
    setText(token.thoughtText || '');
    setThoughtType(token.thoughtType === 'action' ? 'action' : 'thought');
    const t = setTimeout(() => inputRef.current?.focus(), 40);
    return () => clearTimeout(t);
  }, [isOpen, token?.id]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (typeof document === 'undefined' || !isOpen || !token) return null;

  const isAction = thoughtType === 'action';
  const accent = isAction ? '#F2C679' : '#C084FC';
  const hasExisting = Boolean(String(token.thoughtText || '').trim());
  const trimmed = text.trim();

  const rainbowBorderGradient = isAction
    ? 'linear-gradient(125deg, #FB923C, #F472B6, #A855F7, #38BDF8, #34D399)'
    : 'linear-gradient(125deg, #F472B6, #FDE047, #4ADE80, #38BDF8, #C084FC)';

  const submitThought = (nextText, nextType) => {
    if (!roomCode || !token?.id) return;
    socketActions.setTokenThought({
      roomCode,
      tokenId: token.id,
      thoughtText: nextText,
      thoughtType: nextType,
    });
    onClose();
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitThought(trimmed, thoughtType);
  };

  const handleClear = () => {
    submitThought('', thoughtType);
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
          background: 'rgba(5, 7, 14, 0.72)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.form
          onSubmit={handleSubmit}
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 16, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={{ duration: 0.16 }}
          className="glass-panel hud-interactive"
          style={{
            width: 'min(440px, 100%)',
            padding: '15px 17px',
            borderColor: 'rgba(255, 255, 255, 0.32)',
            boxShadow:
              '0 18px 46px rgba(0, 0, 0, 0.78), 0 0 26px rgba(192, 132, 252, 0.22), 0 0 22px rgba(56, 189, 248, 0.16)',
            display: 'grid',
            gap: 11,
          }}
        >
          {/* หัวหน้าต่าง */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 9,
                  display: 'grid',
                  placeItems: 'center',
                  background: `linear-gradient(rgba(255,255,255,0.95), rgba(248,250,252,0.95)) padding-box, ${rainbowBorderGradient} border-box`,
                  border: '2px solid transparent',
                  boxShadow: '0 0 12px rgba(192, 132, 252, 0.4)',
                  flexShrink: 0,
                }}
              >
                {isAction ? <Sparkles size={15} color="#4F46E5" /> : <Cloud size={15} color="#7C3AED" />}
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.9rem', fontWeight: 700, color: '#FFFBEB', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  กล่องความคิด / บริบท · {token.name}
                </div>
                <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                  ข้อความจะลอยอยู่บนหัวโทเคนให้ทุกคนในฉากเห็น
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* เลือกสไตล์กล่อง: ความคิด vs กำลังทำ */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
            {THOUGHT_TYPES.map((t) => {
              const selected = thoughtType === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  className="btn-ghost"
                  onClick={() => setThoughtType(t.id)}
                  style={{
                    padding: '7px 10px',
                    fontSize: '0.77rem',
                    fontWeight: 700,
                    color: selected ? '#FFFBEB' : 'var(--text-muted)',
                    borderColor: selected ? t.color : 'var(--border-subtle)',
                    background: selected ? `${t.color}24` : 'rgba(12, 14, 24, 0.65)',
                  }}
                >
                  {t.icon} {t.label}
                </button>
              );
            })}
          </div>

          {/* ช่องพิมพ์ข้อความ */}
          <div style={{ display: 'grid', gap: 5 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label style={{ fontSize: '0.72rem', fontWeight: 700, color: accent }}>
                {isAction ? 'กำลังทำอะไรอยู่?' : 'กำลังคิดอะไรอยู่?'}
              </label>
              <span className="font-display" style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                {text.length}/{TOKEN_FORGE_LIMITS.MAX_THOUGHT_LENGTH}
              </span>
            </div>
            <input
              ref={inputRef}
              className="input-cozy"
              value={text}
              onChange={(e) => setText(e.target.value)}
              maxLength={TOKEN_FORGE_LIMITS.MAX_THOUGHT_LENGTH}
              placeholder={
                isAction
                  ? 'เช่น กำลังมองดูของบนชั้น, นั่งจิบชาที่เคาน์เตอร์...'
                  : 'เช่น กำลังคิดอะไรบางอย่างอยู่..., รู้สึกแปลกๆ แฮะ'
              }
              style={{ padding: '9px 11px', fontSize: '0.84rem' }}
            />
          </div>

          {/* พรีวิวกล่องสีขาวเรืองสายรุ้งตรงกับบนกระดาน */}
          {trimmed && (
            <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0 4px' }}>
              <div
                style={{
                  maxWidth: '90%',
                  padding: '6px 13px',
                  borderRadius: isAction ? 10 : 15,
                  background: `linear-gradient(#FFFFFF, #F8FAFC) padding-box, ${rainbowBorderGradient} border-box`,
                  border: '2px solid transparent',
                  boxShadow:
                    '0 0 12px rgba(244, 114, 182, 0.36), 0 0 18px rgba(56, 189, 248, 0.34), 0 0 24px rgba(192, 132, 252, 0.28)',
                  color: '#1E1B4B',
                  fontSize: '0.79rem',
                  fontWeight: 700,
                  textAlign: 'center',
                  wordBreak: 'break-word',
                }}
              >
                {isAction ? '✨ ' : '💭 '}
                {trimmed}
              </div>
            </div>
          )}

          {/* ปุ่มลัดบริบทยอดฮิต (แตะแสดงทันที 1 คลิก) */}
          <div style={{ display: 'grid', gap: 5 }}>
            <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)' }}>
              คำลัดยอดฮิต (แตะเพื่อแสดงบนหัวทันที)
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
              {THOUGHT_QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.text}
                  type="button"
                  className="btn-ghost"
                  onClick={() => submitThought(preset.text, preset.type)}
                  style={{
                    padding: '4px 9px',
                    fontSize: '0.71rem',
                    color: '#F8FAFC',
                    borderColor: 'rgba(255, 255, 255, 0.24)',
                    background: 'rgba(255, 255, 255, 0.06)',
                  }}
                >
                  {preset.type === 'action' ? '✨' : '💭'} {preset.text}
                </button>
              ))}
            </div>
          </div>

          {/* ปุ่มบันทึก / ซ่อนกล่อง */}
          <div style={{ display: 'flex', gap: 7, paddingTop: 2 }}>
            {hasExisting && (
              <button
                type="button"
                className="btn-ghost"
                onClick={handleClear}
                style={{
                  padding: '8px 11px',
                  fontSize: '0.76rem',
                  color: '#FDA4AF',
                  borderColor: 'rgba(251, 113, 133, 0.42)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 4,
                }}
              >
                <Trash2 size={14} /> ซ่อนกล่อง
              </button>
            )}

            <button
              type="button"
              className="btn-ghost"
              onClick={onClose}
              style={{ padding: '8px 12px', fontSize: '0.77rem' }}
            >
              ยกเลิก
            </button>

            <button
              type="submit"
              className="btn-gold"
              style={{
                flex: 1,
                padding: '8px 14px',
                fontSize: '0.8rem',
                fontWeight: 800,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 5,
              }}
            >
              <Send size={14} /> {trimmed ? 'แสดงบนหัวโทเคน' : 'ซ่อนกล่องข้อความ'}
            </button>
          </div>
        </motion.form>
      </div>
    </AnimatePresence>,
    document.body
  );
}