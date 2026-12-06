import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Check,
  Dices,
  Maximize2,
  Minimize2,
  Sparkles,
  X,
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
  const privateDialogue = useEventChoiceStore((s) => s.privateDialogue);

  const [gmMinimized, setGmMinimized] = useState(false);
  const [gmFilterKey, setGmFilterKey] = useState('all');
  const [playerMinimized, setPlayerMinimized] = useState(false);
  const [pendingOptionId, setPendingOptionId] = useState('');

  const isDiceSession = activeSession?.type === 'dice_choice';
  const sessionId = activeSession?.id || '';

  // รีเซ็ตสถานะย่อ/กรองเฉพาะเมื่อเปิดอีเวนต์ชุดใหม่เท่านั้น
  useEffect(() => {
    if (isDiceSession) {
      setGmMinimized(false);
      setGmFilterKey('all');
      setPlayerMinimized(false);
      setPendingOptionId('');
    }
  }, [isDiceSession, sessionId]);

  // ล้างสถานะกำลังส่งเมื่อคำบรรยายเด้งขึ้นหรือข้อมูลอัปเดตแล้ว
  useEffect(() => {
    if (privateDialogue || !isDiceSession) {
      setPendingOptionId('');
    }
  }, [privateDialogue, isDiceSession, activeSession]);

  const participants = activeSession?.participants || [];
  const options = activeSession?.options || [];
  const results = activeSession?.results || [];

  const filteredGmResults = useMemo(() => {
    const ordered = [...results].reverse();
    if (gmFilterKey === 'all') return ordered;
    return ordered.filter((r) => r.participantKey === gmFilterKey);
  }, [results, gmFilterKey]);

  if (typeof document === 'undefined' || !isDiceSession) return null;

  // ==================== มุมมองฝั่งผู้เล่น (ส่วนตัว — กดทอยได้ทุกข้อจนกว่า GM จะปิด) ====================
  if (!isGM) {
    // ระหว่างที่กล่องคำบรรยาย Visual Novel ส่วนตัวกำลังเปิดอยู่ ให้ซ่อนตัวเลือกไว้ก่อน
    // เมื่อผู้เล่นกดปิดคำบรรยาย (privateDialogue === null) ตัวเลือกนี้จะเด้งกลับมาอัตโนมัติพร้อมขีดฆ่าข้อเดิม
    if (privateDialogue) return null;

    const rolledCount = options.filter((o) => Boolean(o.myRoll)).length;
    const remainingCount = Math.max(0, options.length - rolledCount);
    const allRolled = options.length > 0 && remainingCount === 0;

    if (playerMinimized) {
      return createPortal(
        <div
          style={{
            position: 'fixed',
            bottom: 'calc(96px + var(--safe-bottom))',
            left: '50%',
            transform: 'translateX(-50%)',
            zIndex: 66,
            pointerEvents: 'auto',
          }}
        >
          <button
            type="button"
            className="glass-panel"
            onClick={() => setPlayerMinimized(false)}
            style={{
              padding: '7px 14px',
              borderRadius: 999,
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: 8,
              color: '#FFFBEB',
              fontSize: '0.76rem',
              fontWeight: 700,
              borderColor: allRolled ? 'rgba(74, 222, 128, 0.55)' : 'rgba(192, 132, 252, 0.65)',
              background: 'rgba(16, 20, 36, 0.94)',
              boxShadow: '0 8px 26px rgba(0, 0, 0, 0.6)',
            }}
          >
            <Dices size={14} color={allRolled ? '#4ADE80' : '#C084FC'} />
            <span>
              {activeSession.title || 'ตัวเลือกทอยเต๋า'} ({rolledCount}/{options.length})
            </span>
            <Maximize2 size={12} color="var(--gold)" />
          </button>
        </div>,
        document.body
      );
    }

    const handleRollOption = (opt) => {
      if (!roomCode || opt.myRoll || pendingOptionId) return;
      setPendingOptionId(opt.id);
      socketActions.selectDiceChoice(roomCode, opt.id);
    };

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
            background: 'rgba(5, 7, 14, 0.72)',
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
                padding: '13px 15px',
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
                      background: allRolled ? 'rgba(74, 222, 128, 0.18)' : 'rgba(192, 132, 252, 0.18)',
                      border: `1.5px solid ${allRolled ? '#4ADE80' : '#C084FC'}`,
                    }}
                  >
                    <Dices size={16} color={allRolled ? '#4ADE80' : '#E9D5FF'} />
                  </div>
                  <div style={{ fontSize: '0.94rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                    {activeSession.title || 'เลือกวิธีการตรวจสอบ'}
                  </div>
                </div>

                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                  <span
                    className="badge-pill font-display"
                    style={{
                      padding: '2px 8px',
                      fontSize: '0.67rem',
                      fontWeight: 800,
                      color: allRolled ? '#6EE7B7' : '#E9D5FF',
                      borderColor: allRolled ? 'rgba(74, 222, 128, 0.55)' : 'rgba(192, 132, 252, 0.55)',
                      background: allRolled ? 'rgba(74, 222, 128, 0.16)' : 'rgba(192, 132, 252, 0.16)',
                    }}
                  >
                    ทอยแล้ว {rolledCount}/{options.length}
                  </span>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setPlayerMinimized(true)}
                    title="ย่อหน้าต่างเพื่อดูแผนที่ชั่วคราว"
                    style={{ width: 28, height: 28, padding: 0, display: 'grid', placeItems: 'center' }}
                  >
                    <Minimize2 size={13} />
                  </button>
                </div>
              </div>

              {activeSession.sceneIntro && (
                <div style={{ fontSize: '0.78rem', color: '#E2E8F0', lineHeight: 1.48 }}>
                  {activeSession.sceneIntro}
                </div>
              )}
            </div>

            {/* รายการตัวเลือกทักษะ (ทอยไปแล้วจะขีดฆ่าและกดซ้ำไม่ได้) */}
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
                const myRoll = opt.myRoll && !opt.myRoll.pending ? opt.myRoll : null;
                const isRolled = Boolean(myRoll);
                const isPending = pendingOptionId === opt.id;
                const modVal = Number(opt.myMod ?? 0);

                return (
                  <motion.button
                    key={opt.id}
                    type="button"
                    disabled={isRolled || Boolean(pendingOptionId)}
                    whileHover={!isRolled && !pendingOptionId ? { y: -1, scale: 1.005 } : undefined}
                    whileTap={!isRolled && !pendingOptionId ? { scale: 0.99 } : undefined}
                    onClick={() => handleRollOption(opt)}
                    style={{
                      width: '100%',
                      padding: '11px 13px',
                      borderRadius: 12,
                      cursor: isRolled ? 'not-allowed' : pendingOptionId ? 'wait' : 'pointer',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      display: 'grid',
                      gap: 6,
                      border: isRolled
                        ? '1px solid rgba(255, 255, 255, 0.1)'
                        : `1.5px solid ${isPending ? sm.color : `${sm.color}55`}`,
                      borderLeft: `4px solid ${isRolled ? 'rgba(148, 163, 184, 0.45)' : sm.color}`,
                      background: isRolled
                        ? 'rgba(12, 15, 24, 0.56)'
                        : isPending
                          ? `linear-gradient(135deg, ${sm.color}2A, rgba(16, 20, 34, 0.94))`
                          : 'rgba(14, 18, 32, 0.88)',
                      opacity: isRolled ? 0.58 : 1,
                      transition: 'opacity 0.18s ease, border-color 0.18s ease, background 0.18s ease',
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
                        {isRolled ? (
                          <span
                            style={{
                              width: 20,
                              height: 20,
                              borderRadius: 6,
                              display: 'grid',
                              placeItems: 'center',
                              background: `${myRoll.tierColor || '#94A3B8'}22`,
                              border: `1px solid ${myRoll.tierColor || '#94A3B8'}66`,
                              color: myRoll.tierColor || '#94A3B8',
                              flexShrink: 0,
                            }}
                          >
                            <Check size={12} strokeWidth={3} />
                          </span>
                        ) : (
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
                        )}

                        <strong
                          style={{
                            fontSize: '0.86rem',
                            color: isRolled ? '#94A3B8' : '#FFFBEB',
                            textDecoration: isRolled ? 'line-through' : 'none',
                            textDecorationThickness: '1.5px',
                            textDecorationColor: 'rgba(148, 163, 184, 0.85)',
                          }}
                        >
                          {sm.name}
                        </strong>
                        <span
                          style={{
                            fontSize: '0.76rem',
                            color: isRolled ? '#64748B' : '#CBD5E1',
                            textDecoration: isRolled ? 'line-through' : 'none',
                          }}
                        >
                          {sm.th}
                        </span>
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                        {isRolled ? (
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '2px 8px',
                              fontSize: '0.7rem',
                              fontWeight: 800,
                              color: myRoll.tierColor || '#CBD5E1',
                              borderColor: `${myRoll.tierColor || '#94A3B8'}55`,
                              background: `${myRoll.tierColor || '#94A3B8'}18`,
                            }}
                          >
                            {myRoll.isNat20 ? 'NAT 20 · ' : myRoll.isNat1 ? 'NAT 1 · ' : ''}
                            ทอยได้ {myRoll.total}
                          </span>
                        ) : (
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
                            {isPending ? 'กำลังทอย...' : formatMod(modVal)}
                          </span>
                        )}
                      </div>
                    </div>

                    {opt.contextText && (
                      <div
                        style={{
                          fontSize: '0.78rem',
                          color: isRolled ? '#64748B' : '#E2E8F0',
                          lineHeight: 1.46,
                          textDecoration: isRolled ? 'line-through' : 'none',
                          textDecorationColor: 'rgba(100, 116, 139, 0.85)',
                        }}
                      >
                        {opt.contextText}
                      </div>
                    )}
                  </motion.button>
                );
              })}
            </div>

            {/* แถบคำแนะนำด้านล่าง */}
            <div
              style={{
                flexShrink: 0,
                padding: '10px 15px',
                borderTop: '1px solid rgba(255, 255, 255, 0.08)',
                background: 'rgba(10, 13, 24, 0.82)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                gap: 8,
                flexWrap: 'wrap',
              }}
            >
              <div style={{ fontSize: '0.71rem', color: allRolled ? '#6EE7B7' : 'var(--text-muted)' }}>
                {allRolled
                  ? 'ตรวจสอบครบทุกตัวเลือกแล้ว — รอ GM ดำเนินฉากต่อหรือย่อหน้าต่างเพื่อดูแผนที่ได้'
                  : 'กดเลือกเพื่อทอยและอ่านผลทันที — ข้อที่ทอยไปแล้วจะถูกขีดฆ่าและทอยซ้ำไม่ได้'}
              </div>

              {allRolled && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setPlayerMinimized(true)}
                  style={{ minHeight: 28, padding: '3px 10px', fontSize: '0.71rem', color: '#FDE68A' }}
                >
                  ย่อดูแผนที่
                </button>
              )}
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
            borderColor: '#C084FC',
            background: 'rgba(14, 18, 32, 0.94)',
            boxShadow: '0 8px 24px rgba(0, 0, 0, 0.55)',
          }}
        >
          <Dices size={14} color="#C084FC" />
          <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#FFFBEB' }}>
            {activeSession.title} · ทอยแล้ว {results.length} ครั้ง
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

  // ==================== มุมมองฝั่ง GM (แดชบอร์ดมอนิเตอร์แบบเรียลไทม์) ====================
  return createPortal(
    <AnimatePresence>
      <div
        key={`gm-dice-dashboard-${sessionId}`}
        style={{
          position: 'fixed',
          top: 'calc(58px + var(--safe-top))',
          right: 'calc(12px + var(--safe-right))',
          width: 'min(440px, calc(100vw - 24px))',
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
              <Dices size={16} color="#C084FC" style={{ flexShrink: 0 }} />
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.84rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                  Choice &amp; Dice (ส่วนตัว · เปิดอยู่)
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
                  {activeSession.title} · รวม {results.length} การทอย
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

          {/* แถบกรองตามผู้เล่น */}
          <div
            style={{
              flexShrink: 0,
              padding: '8px 12px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
              background: 'rgba(10, 13, 24, 0.5)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: 5,
            }}
          >
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setGmFilterKey('all')}
              style={{
                minHeight: 24,
                padding: '2px 8px',
                fontSize: '0.67rem',
                fontWeight: 700,
                color: gmFilterKey === 'all' ? '#FFFBEB' : 'var(--text-muted)',
                borderColor: gmFilterKey === 'all' ? 'var(--gold)' : 'rgba(255,255,255,0.12)',
                background: gmFilterKey === 'all' ? 'rgba(242, 198, 121, 0.16)' : 'transparent',
              }}
            >
              ทั้งหมด ({results.length})
            </button>

            {participants.map((p) => {
              const active = gmFilterKey === p.key;
              const count = Number(p.rolledCount || 0);
              return (
                <button
                  key={p.key}
                  type="button"
                  className="btn-ghost"
                  onClick={() => setGmFilterKey(p.key)}
                  style={{
                    minHeight: 24,
                    padding: '2px 8px',
                    fontSize: '0.67rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: active ? '#FFFBEB' : p.color || '#CBD5E1',
                    borderColor: active ? p.color || '#C084FC' : 'rgba(255,255,255,0.12)',
                    background: active ? `${p.color || '#C084FC'}26` : 'transparent',
                  }}
                >
                  <span>{p.name}</span>
                  <span className="font-display" style={{ opacity: 0.85 }}>
                    {count}/{options.length}
                  </span>
                </button>
              );
            })}
          </div>

          {/* รายการผลทอยแบบเรียลไทม์ (ใหม่สุดอยู่บน) */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              padding: '10px 12px',
              display: 'grid',
              gap: 8,
              alignContent: 'start',
            }}
          >
            {filteredGmResults.length === 0 ? (
              <div
                style={{
                  padding: '18px 12px',
                  borderRadius: 10,
                  textAlign: 'center',
                  fontSize: '0.74rem',
                  color: 'var(--text-muted)',
                  background: 'rgba(10, 13, 24, 0.6)',
                  border: '1px dashed rgba(255,255,255,0.14)',
                }}
              >
                รอผู้เล่นกดทอยตัวเลือก — เมื่อใครกดทอย ผลลัพธ์และข้อความที่ได้รับจะเด้งขึ้นที่นี่ทันที
              </div>
            ) : (
              filteredGmResults.map((res) => (
                <div
                  key={res.id || `${res.participantKey}-${res.optionId}-${res.rolledAt}`}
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
                      <Sparkles size={10} color={res.tierColor} /> ข้อความที่ส่งให้ {res.actorName}:
                    </div>
                    <div>{res.narrativeText}</div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* แถบปุ่มล่าง GM */}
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
              ปิดอีเวนต์ตัวเลือกนี้
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
