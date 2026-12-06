import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  CheckCircle2,
  Clock,
  Dices,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { getChoiceSkillMeta } from '@shared/eventChoices.js';
import { useEventChoiceStore } from '../../store/useEventChoiceStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

function formatMod(mod) {
  const n = Number(mod) || 0;
  return n >= 0 ? `+${n}` : `${n}`;
}

export default function DiceChoiceOverlay({ isGM = false, roomCode = '' }) {
  const activeSession = useEventChoiceStore((s) => s.activeSession);
  const [gmMinimized, setGmMinimized] = useState(false);

  const isDiceSession = activeSession?.type === 'dice_choice';
  const sessionId = activeSession?.id || '';
  const status = activeSession?.status || 'selecting';

  // กางหน้าต่าง GM อัตโนมัติเมื่อเปิดอีเวนต์ใหม่หรือเพิ่งทอยเสร็จ
  useEffect(() => {
    if (isDiceSession) {
      setGmMinimized(false);
    }
  }, [isDiceSession, sessionId, status]);

  if (typeof document === 'undefined' || !isDiceSession) return null;

  const participants = activeSession.participants || [];
  const selections = activeSession.selections || {};
  const options = activeSession.options || [];
  const results = activeSession.results || [];
  const selectedCount = participants.filter((p) => Boolean(selections[p.key])).length;
  const statusAccent = status === 'resolved' ? '#4ADE80' : '#C084FC';

  // ==================== มุมมองฝั่งผู้เล่น ====================
  if (!isGM) {
    // เมื่อทอยเสร็จแล้ว ปิดหน้าต่างเลือกทันทีเพื่อให้เห็น VFX บนหัวโทเคนและกล่อง VN ส่วนตัวด้านล่าง
    if (status !== 'selecting') return null;

    const myKey = activeSession.myParticipantKey || '';
    const mySelectedOptionId = myKey ? selections[myKey] || '' : '';

    return createPortal(
      <AnimatePresence>
        <div
          key={`player-dice-choice-${sessionId}`}
          data-modal-layer="true"
          className="sheet-backdrop"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 68,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 'max(12px, var(--safe-top)) 12px max(12px, var(--safe-bottom))',
            background: 'rgba(5, 7, 14, 0.74)',
            backdropFilter: 'blur(6px)',
          }}
        >
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="hud-interactive"
            style={{
              width: 'min(560px, 100%)',
              maxHeight: '88dvh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              borderRadius: 16,
              border: '1.5px solid transparent',
              background:
                'linear-gradient(160deg, rgba(22, 26, 44, 0.98), rgba(11, 14, 26, 0.99)) padding-box, var(--rainbow-border-bright) border-box',
              boxShadow: '0 22px 60px rgba(0, 0, 0, 0.84), 0 0 36px rgba(192, 132, 252, 0.2)',
            }}
          >
            {/* หัวหน้าต่าง */}
            <div
              style={{
                flexShrink: 0,
                padding: '13px 16px',
                borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
                background: 'rgba(10, 13, 24, 0.76)',
                display: 'grid',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                  <div
                    style={{
                      width: 30,
                      height: 30,
                      borderRadius: 9,
                      flexShrink: 0,
                      display: 'grid',
                      placeItems: 'center',
                      background: 'rgba(192, 132, 252, 0.18)',
                      border: '1.5px solid #C084FC',
                    }}
                  >
                    <Dices size={16} color="#E9D5FF" />
                  </div>
                  <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                    {activeSession.title || 'เลือกวิธีการตรวจสอบ'}
                  </div>
                </div>

                <span
                  className="badge-pill font-display"
                  style={{
                    padding: '2px 8px',
                    fontSize: '0.68rem',
                    fontWeight: 800,
                    color: '#E9D5FF',
                    borderColor: 'rgba(192, 132, 252, 0.55)',
                    background: 'rgba(192, 132, 252, 0.16)',
                    flexShrink: 0,
                  }}
                >
                  เลือกแล้ว {selectedCount}/{participants.length}
                </span>
              </div>

              {activeSession.sceneIntro && (
                <div style={{ fontSize: '0.78rem', color: '#E2E8F0', lineHeight: 1.48 }}>
                  {activeSession.sceneIntro}
                </div>
              )}
            </div>

            {/* รายการตัวเลือกทักษะ */}
            <div
              style={{
                flex: 1,
                minHeight: 0,
                overflowY: 'auto',
                WebkitOverflowScrolling: 'touch',
                padding: '12px 15px',
                display: 'grid',
                gap: 9,
                alignContent: 'start',
              }}
            >
              {options.map((opt) => {
                const sm = getChoiceSkillMeta(opt.skillId);
                const isSelected = mySelectedOptionId === opt.id;
                const modVal = Number(opt.myMod ?? 0);

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    whileHover={{ y: -1, scale: 1.005 }}
                    whileTap={{ scale: 0.99 }}
                    onClick={() => socketActions.selectDiceChoice(roomCode, opt.id)}
                    style={{
                      width: '100%',
                      padding: '11px 13px',
                      borderRadius: 12,
                      cursor: 'pointer',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      display: 'grid',
                      gap: 6,
                      border: `1.5px solid ${isSelected ? sm.color : `${sm.color}48`}`,
                      borderLeft: `4px solid ${sm.color}`,
                      background: isSelected
                        ? `linear-gradient(135deg, ${sm.color}2A, rgba(16, 20, 34, 0.94))`
                        : 'rgba(13, 16, 28, 0.86)',
                      boxShadow: isSelected ? `0 0 22px ${sm.color}30` : 'none',
                      transition: 'border-color 0.18s ease, background 0.18s ease',
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 8,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', minWidth: 0 }}>
                        <span
                          className="font-display"
                          style={{
                            fontSize: '0.64rem',
                            fontWeight: 800,
                            padding: '1px 6px',
                            borderRadius: 6,
                            color: sm.color,
                            background: `${sm.color}22`,
                            border: `1px solid ${sm.color}55`,
                          }}
                        >
                          {sm.stat}
                        </span>
                        <strong style={{ fontSize: '0.86rem', color: '#FFFBEB' }}>
                          {sm.name}
                        </strong>
                        <span style={{ fontSize: '0.76rem', color: '#CBD5E1' }}>
                          {sm.th}
                        </span>
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        <span
                          className="badge-pill font-display"
                          style={{
                            padding: '2px 8px',
                            fontSize: '0.74rem',
                            fontWeight: 800,
                            color: sm.color,
                            borderColor: `${sm.color}66`,
                            background: `${sm.color}1C`,
                          }}
                        >
                          {formatMod(modVal)}
                        </span>
                        {isSelected && (
                          <span
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: '50%',
                              display: 'grid',
                              placeItems: 'center',
                              background: sm.color,
                              color: '#0D101B',
                            }}
                          >
                            <Check size={13} strokeWidth={3} />
                          </span>
                        )}
                      </div>
                    </div>

                    {opt.contextText && (
                      <div style={{ fontSize: '0.78rem', color: '#E2E8F0', lineHeight: 1.46 }}>
                        {opt.contextText}
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>

            {/* แถบสถานะเพื่อนร่วมทีมด้านล่าง */}
            <div
              style={{
                flexShrink: 0,
                padding: '10px 15px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(10, 13, 24, 0.82)',
                display: 'grid',
                gap: 7,
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                {participants.map((p) => {
                  const picked = Boolean(selections[p.key]);
                  return (
                    <span
                      key={p.key}
                      className="badge-pill"
                      style={{
                        padding: '2px 8px',
                        fontSize: '0.68rem',
                        fontWeight: 700,
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: picked ? '#6EE7B7' : 'var(--text-muted)',
                        borderColor: picked ? 'rgba(110, 231, 183, 0.5)' : 'rgba(255,255,255,0.12)',
                        background: picked ? 'rgba(110, 231, 183, 0.14)' : 'rgba(255,255,255,0.04)',
                      }}
                    >
                      {picked ? <CheckCircle2 size={11} /> : <Clock size={11} />}
                      <span>{p.name}</span>
                    </span>
                  );
                })}
              </div>

              <div style={{ fontSize: '0.71rem', color: mySelectedOptionId ? '#6EE7B7' : 'var(--text-muted)' }}>
                {mySelectedOptionId
                  ? 'เลือกเรียบร้อยแล้ว (เปลี่ยนตัวเลือกได้จนกว่าเพื่อนจะเลือกครบ) — ระบบจะทอยอัตโนมัติเมื่อครบทุกคน'
                  : 'แตะเลือกการกระทำที่ต้องการทอย ระบบจะทอยลูกเต๋าอัตโนมัติเมื่อเพื่อนเลือกครบทุกคน'}
              </div>
            </div>
          </motion.div>
        </div>
      </AnimatePresence>,
      document.body
    );
  }

  // ==================== มุมมองฝั่ง GM (ย่อเก็บชั่วคราว) ====================
  if (gmMinimized) {
    return createPortal(
      <div
        style={{
          position: 'fixed',
          top: 'calc(58px + var(--safe-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 66,
          pointerEvents: 'auto',
        }}
      >
        <div
          className="glass-panel"
          style={{
            padding: '6px 11px',
            borderRadius: 999,
            display: 'inline-flex',
            alignItems: 'center',
            gap: 8,
            borderColor: statusAccent,
            background: 'rgba(14, 18, 32, 0.94)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
          }}
        >
          <Dices size={14} color={statusAccent} />
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#FFFBEB' }}>
            {status === 'resolved'
              ? `สรุปผลทอย: ${activeSession.title} (${results.length} คน)`
              : `กำลังรอเลือก: ${selectedCount}/${participants.length}`}
          </span>
          <button
            type="button"
            className="btn-gold"
            onClick={() => setGmMinimized(false)}
            style={{
              minHeight: 24,
              padding: '2px 9px',
              fontSize: '0.69rem',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <Maximize2 size={11} /> เปิดดู
          </button>
          <button
            type="button"
            className="btn-ghost"
            onClick={() => socketActions.closeEventChoice(roomCode)}
            title="ปิดอีเวนต์นี้"
            style={{ width: 24, height: 24, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF' }}
          >
            <X size={13} />
          </button>
        </div>
      </div>,
      document.body
    );
  }

  // ==================== มุมมองฝั่ง GM (แดชบอร์ดมอนิเตอร์ + สรุปผล) ====================
  return createPortal(
    <AnimatePresence>
      <div
        key={`gm-dice-dashboard-${sessionId}-${status}`}
        style={{
          position: 'fixed',
          top: 'calc(58px + var(--safe-top))',
          right: 'calc(12px + var(--safe-right))',
          width: 'min(430px, calc(100vw - 24px))',
          maxHeight: 'calc(100dvh - 110px - var(--safe-top) - var(--safe-bottom))',
          zIndex: 66,
          pointerEvents: 'auto',
          display: 'flex',
          flexDirection: 'column',
        }}
      >
        <motion.div
          initial={{ opacity: 0, y: -12, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -10, scale: 0.97 }}
          transition={{ duration: 0.18 }}
          className="hud-interactive"
          style={{
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            maxHeight: '100%',
            borderRadius: 15,
            border: '1.5px solid transparent',
            background:
              'linear-gradient(160deg, rgba(20, 24, 40, 0.97), rgba(11, 14, 25, 0.98)) padding-box, var(--rainbow-border-bright) border-box',
            boxShadow: '0 20px 50px rgba(0, 0, 0, 0.78)',
          }}
        >
          {/* หัวแดชบอร์ด GM */}
          <div
            style={{
              flexShrink: 0,
              padding: '10px 13px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(10, 13, 24, 0.78)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
              <Dices size={16} color={statusAccent} style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                  {status === 'resolved' ? 'สรุปผล Choice & Dice' : 'กำลังรอผู้เล่นเลือกตัวเลือก'}
                </div>
                <div
                  style={{
                    fontSize: '0.68rem',
                    color: 'var(--text-muted)',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {activeSession.title}
                </div>
              </div>
            </div>

            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setGmMinimized(true)}
                title="ย่อเก็บเพื่อดูแผนที่"
                style={{ width: 28, height: 28, padding: 0, display: 'grid', placeItems: 'center' }}
              >
                <Minimize2 size={13} />
              </button>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => socketActions.closeEventChoice(roomCode)}
                title="ปิดอีเวนต์นี้"
                style={{ width: 28, height: 28, padding: 0, display: 'grid', placeItems: 'center', color: '#FDA4AF' }}
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* เนื้อหาหลักเลื่อนได้ */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '10px 12px',
              display: 'grid',
              gap: 9,
              alignContent: 'start',
            }}
          >
            {status === 'selecting' ? (
              <>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.73rem' }}>
                  <span style={{ color: 'var(--text-muted)' }}>สถานะผู้เล่นในห้อง</span>
                  <strong className="font-display" style={{ color: '#E9D5FF' }}>
                    เลือกแล้ว {selectedCount} / {participants.length}
                  </strong>
                </div>

                {participants.length === 0 ? (
                  <div
                    style={{
                      padding: '14px 10px',
                      borderRadius: 10,
                      textAlign: 'center',
                      fontSize: '0.74rem',
                      color: 'var(--text-muted)',
                      background: 'rgba(10, 13, 24, 0.65)',
                      border: '1px dashed rgba(255,255,255,0.16)',
                    }}
                  >
                    ยังไม่มีผู้เล่นออนไลน์ในห้อง — เมื่อผู้เล่นเข้าห้องจะเห็นหน้าต่างเลือกทันที
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 6 }}>
                    {participants.map((p) => {
                      const pickedId = selections[p.key];
                      const pickedOpt = options.find((o) => o.id === pickedId);
                      const sm = pickedOpt ? getChoiceSkillMeta(pickedOpt.skillId) : null;

                      return (
                        <div
                          key={p.key}
                          style={{
                            padding: '7px 10px',
                            borderRadius: 10,
                            background: 'rgba(11, 14, 24, 0.78)',
                            border: `1px solid ${pickedOpt ? 'rgba(110, 231, 183, 0.4)' : 'rgba(255,255,255,0.1)'}`,
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                            <span
                              style={{
                                width: 8,
                                height: 8,
                                borderRadius: '50%',
                                background: p.color || '#F2C679',
                                flexShrink: 0,
                              }}
                            />
                            <strong style={{ fontSize: '0.78rem', color: '#FFFBEB' }}>{p.name}</strong>
                          </div>

                          {pickedOpt && sm ? (
                            <span
                              className="badge-pill"
                              style={{
                                padding: '2px 8px',
                                fontSize: '0.67rem',
                                fontWeight: 700,
                                color: sm.color,
                                borderColor: `${sm.color}55`,
                                background: `${sm.color}1C`,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4,
                              }}
                            >
                              <Check size={11} strokeWidth={3} /> {sm.name} (DC {pickedOpt.dc})
                            </span>
                          ) : (
                            <span style={{ fontSize: '0.69rem', color: 'var(--text-muted)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <Clock size={11} /> กำลังเลือก...
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                <div
                  style={{
                    padding: '8px 10px',
                    borderRadius: 10,
                    background: 'rgba(10, 13, 24, 0.6)',
                    border: '1px solid rgba(255,255,255,0.08)',
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                    ตัวเลือกที่ส่งออกไป ({options.length})
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                    {options.map((opt) => {
                      const sm = getChoiceSkillMeta(opt.skillId);
                      return (
                        <span
                          key={opt.id}
                          style={{
                            fontSize: '0.66rem',
                            padding: '2px 7px',
                            borderRadius: 6,
                            background: `${sm.color}18`,
                            border: `1px solid ${sm.color}44`,
                            color: '#E2E8F0',
                          }}
                        >
                          <strong style={{ color: sm.color }}>{sm.name}</strong> · DC {opt.dc}
                          {opt.highDc > opt.dc ? `/${opt.highDc}` : ''}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </>
            ) : (
              /* โหมดสรุปผลหลังทอยเสร็จ */
              <div style={{ display: 'grid', gap: 8 }}>
                {results.length === 0 ? (
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textAlign: 'center', padding: 14 }}>
                    ไม่มีผู้เล่นที่เลือกตัวเลือกก่อนปิดการทอย
                  </div>
                ) : (
                  results.map((res) => (
                    <div
                      key={`${res.participantKey}-${res.optionId}`}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 11,
                        background: 'rgba(11, 14, 24, 0.84)',
                        border: `1px solid ${res.tierColor}44`,
                        borderLeft: `3.5px solid ${res.tierColor}`,
                        display: 'grid',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: '0.82rem', color: res.actorColor || '#FFFBEB' }}>
                              {res.actorName}
                            </strong>
                            <span style={{ fontSize: '0.7rem', color: '#CBD5E1' }}>
                              · {res.skillName} ({res.skillTh})
                            </span>
                          </div>
                          <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)', marginTop: 1 }}>
                            {res.formula} → {res.breakdown}
                          </div>
                        </div>

                        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 2, flexShrink: 0 }}>
                          <span
                            className="font-display"
                            style={{
                              fontSize: '1.05rem',
                              fontWeight: 900,
                              lineHeight: 1,
                              color: res.isNat20
                                ? '#FACC15'
                                : res.isNat1
                                  ? '#FB7185'
                                  : res.tierColor,
                            }}
                          >
                            {res.total}
                          </span>
                          <span
                            className="badge-pill"
                            style={{
                              padding: '1px 6px',
                              fontSize: '0.6rem',
                              fontWeight: 800,
                              color: res.tierColor,
                              borderColor: `${res.tierColor}66`,
                              background: `${res.tierColor}1C`,
                            }}
                          >
                            {res.tierLabel}
                          </span>
                        </div>
                      </div>

                      {/* ข้อความบรรยายที่ส่งเข้ากล่อง VN ส่วนตัวของผู้เล่นคนนี้ */}
                      <div
                        style={{
                          padding: '6px 8px',
                          borderRadius: 8,
                          background: 'rgba(255, 255, 255, 0.04)',
                          border: '1px solid rgba(255, 255, 255, 0.07)',
                          fontSize: '0.73rem',
                          color: '#E2E8F0',
                          lineHeight: 1.44,
                        }}
                      >
                        <div style={{ fontSize: '0.64rem', color: 'var(--text-muted)', marginBottom: 2, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <Sparkles size={10} color={res.tierColor} /> ข้อความที่ส่งให้ {res.actorName} อ่าน:
                        </div>
                        <div>{res.narrativeText}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>

          {/* แถบปุ่มด้านล่าง GM */}
          <div
            style={{
              flexShrink: 0,
              padding: '9px 12px',
              borderTop: '1px solid rgba(255, 255, 255, 0.09)',
              background: 'rgba(10, 13, 24, 0.85)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 6,
            }}
          >
            {status === 'selecting' ? (
              <>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => socketActions.closeEventChoice(roomCode)}
                  style={{ minHeight: 32, padding: '5px 10px', fontSize: '0.73rem', color: '#FDA4AF' }}
                >
                  ยกเลิก
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  disabled={selectedCount === 0}
                  onClick={() => socketActions.forceResolveDiceChoice(roomCode)}
                  style={{
                    minHeight: 32,
                    padding: '5px 12px',
                    fontSize: '0.74rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    opacity: selectedCount > 0 ? 1 : 0.45,
                  }}
                >
                  <Zap size={13} /> บังคับทอยทันที ({selectedCount}/{participants.length})
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setGmMinimized(true)}
                  style={{ minHeight: 32, padding: '5px 10px', fontSize: '0.73rem' }}
                >
                  ย่อเก็บไว้ดูแผนที่
                </button>
                <button
                  type="button"
                  className="btn-gold"
                  onClick={() => socketActions.closeEventChoice(roomCode)}
                  style={{ minHeight: 32, padding: '5px 14px', fontSize: '0.75rem', fontWeight: 800 }}
                >
                  ปิดสรุปผล
                </button>
              </>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
