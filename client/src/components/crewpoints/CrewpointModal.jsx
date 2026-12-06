import { memo, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Backpack,
  Check,
  Dices,
  Eye,
  EyeOff,
  History,
  Lock,
  MapPin,
  Pencil,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  CREWPOINT_CHOICE_SCOPES,
  evaluateChoiceStateForActor,
  getChoiceSkillMeta,
  getCrewpointSparkleTheme,
} from '@shared/crewpoints.js';
import { CURRENCY } from '@shared/inventory.js';
import { useCrewpointStore } from '../../store/useCrewpointStore.js';
import { useEventChoiceStore } from '../../store/useEventChoiceStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const MODAL_INITIAL = { opacity: 0, y: 14 };
const MODAL_ANIMATE = { opacity: 1, y: 0 };
const MODAL_EXIT = { opacity: 0, y: 10 };
const MODAL_TRANSITION = { duration: 0.18, ease: 'easeOut' };

function formatMod(mod) {
  const n = Number(mod) || 0;
  return n >= 0 ? `+${n}` : `${n}`;
}

function getScopeMeta(scopeId) {
  return (
    CREWPOINT_CHOICE_SCOPES.find((s) => s.id === scopeId) || {
      id: scopeId,
      shortLabel: 'ทั้งห้อง · 1 ครั้ง',
      color: '#F59E0B',
    }
  );
}

function checkHasRequiredItem(inventory = [], req = null) {
  if (!req || (!req.templateId && !req.itemName)) return { has: true, ownedQty: 0, needQty: 0 };
  const needQty = Math.max(1, Number(req.qty || 1));
  const reqName = String(req.itemName || '').trim().toLowerCase();
  const match = (inventory || []).find(
    (it) =>
      (req.templateId && it.templateId && it.templateId === req.templateId) ||
      (reqName && String(it.name || '').trim().toLowerCase() === reqName)
  );
  const ownedQty = Number(match?.qty || 0);
  return { has: ownedQty >= needQty, ownedQty, needQty };
}

function CrewpointModal({ isGM = false, roomCode = '' }) {
  const activeCrewpointId = useCrewpointStore((s) => s.activeCrewpointId);
  const crewpoints = useCrewpointStore((s) => s.crewpoints);
  const closeCrewpoint = useCrewpointStore((s) => s.closeCrewpoint);
  const openStudio = useCrewpointStore((s) => s.openStudio);

  const privateDialogue = useEventChoiceStore((s) => s.privateDialogue);
  const tokens = useMapStore((s) => s.tokens);
  const playerName = useRoomStore((s) => s.playerName || '');
  const authCharId = useAuthStore((s) => s.characterId || s.character?.id || s.user?.characterId || '');

  const [tab, setTab] = useState('choices'); // 'choices' | 'history' (GM)
  const [busyChoiceId, setBusyChoiceId] = useState('');

  const cp = useMemo(
    () => (activeCrewpointId ? crewpoints.find((c) => c.id === activeCrewpointId) || null : null),
    [activeCrewpointId, crewpoints]
  );

  const myToken = useMemo(() => {
    if (isGM) return null;
    return (
      (tokens || []).find(
        (t) =>
          t.role === 'hero' &&
          ((authCharId && t.characterId === authCharId) ||
            (playerName && t.name === playerName))
      ) || null
    );
  }, [tokens, isGM, authCharId, playerName]);

  const actorKey = isGM ? '' : authCharId || myToken?.characterId || myToken?.id || '';

  if (typeof document === 'undefined' || !cp) return null;

  // ซ่อนหน้าต่างระหว่างที่กล่องคำบรรยาย VN ส่วนตัวเปิดอยู่
  // พอกดปิด VN จะเด้งกลับมาอัตโนมัติพร้อมสถานะขีดฆ่าและตัวเลือกที่เพิ่งปลดล็อก
  if (privateDialogue) return null;

  const theme = getCrewpointSparkleTheme(cp.sparkleTheme);
  const choices = Array.isArray(cp.choices) ? cp.choices : [];
  const history = Array.isArray(cp.runtime?.history) ? cp.runtime.history : [];

  const displayChoices = choices
    .map((ch) => {
      const st = evaluateChoiceStateForActor(ch, cp.runtime || {}, actorKey);
      return { ch, st };
    })
    .filter(({ st }) => isGM || st.unlocked);

  const handleTrigger = (ch) => {
    if (!roomCode || busyChoiceId) return;
    setBusyChoiceId(ch.id);
    socketActions.interactCrewpoint(roomCode, cp.id, ch.id, myToken?.id || '');
    setTimeout(() => setBusyChoiceId(''), 600);
  };

  return createPortal(
    <AnimatePresence>
      <div
        key={`crewpoint-modal-${cp.id}`}
        data-modal-layer="true"
        className="sheet-backdrop"
        onClick={(e) => {
          if (e.target === e.currentTarget) closeCrewpoint();
        }}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 70,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 'max(12px, var(--safe-top)) 12px max(12px, var(--safe-bottom))',
          background: 'rgba(5, 7, 14, 0.72)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.div
          initial={MODAL_INITIAL}
          animate={MODAL_ANIMATE}
          exit={MODAL_EXIT}
          transition={MODAL_TRANSITION}
          className="hud-interactive"
          style={{
            width: 'min(600px, 100%)',
            maxHeight: '88dvh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderRadius: 16,
            border: `1.5px solid ${theme.primary}88`,
            background: 'linear-gradient(160deg, rgba(18, 23, 40, 0.98), rgba(10, 13, 24, 0.99))',
            boxShadow: `0 24px 64px rgba(0, 0, 0, 0.85), 0 0 38px ${theme.glow}`,
          }}
        >
          {/* หัวหน้าต่าง Crewpoint */}
          <div
            style={{
              flexShrink: 0,
              padding: '13px 16px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(8, 11, 20, 0.78)',
              display: 'grid',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 9, minWidth: 0 }}>
                <div
                  style={{
                    width: 34,
                    height: 34,
                    borderRadius: 10,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    background: `${theme.primary}22`,
                    border: `1.5px solid ${theme.primary}`,
                    boxShadow: `0 0 14px ${theme.glow}`,
                  }}
                >
                  <Sparkles size={17} color={theme.secondary} />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.96rem', color: '#FFFBEB', lineHeight: 1.25 }}>
                      {cp.title}
                    </strong>
                    {isGM && (
                      <span
                        className="badge-pill"
                        style={{
                          padding: '1px 7px',
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          color: cp.visible ? '#6EE7B7' : '#FDA4AF',
                          borderColor: cp.visible ? 'rgba(110, 231, 183, 0.45)' : 'rgba(251, 113, 133, 0.45)',
                          background: cp.visible ? 'rgba(110, 231, 183, 0.12)' : 'rgba(251, 113, 133, 0.12)',
                        }}
                      >
                        {cp.visible ? 'ผู้เล่นเห็นอยู่' : 'ซ่อนจากผู้เล่น'}
                      </span>
                    )}
                    {Number(cp.interactionRangeFt || 0) > 0 && (
                      <span
                        className="badge-pill"
                        style={{
                          padding: '1px 7px',
                          fontSize: '0.62rem',
                          color: '#BAE6FD',
                          borderColor: 'rgba(56, 189, 248, 0.45)',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 3,
                        }}
                      >
                        <MapPin size={10} /> ระยะ {cp.interactionRangeFt} ช่อง
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn-ghost"
                onClick={closeCrewpoint}
                aria-label="ปิดหน้าต่าง"
                style={{ width: 30, height: 30, padding: 0, display: 'grid', placeItems: 'center', flexShrink: 0 }}
              >
                <X size={16} />
              </button>
            </div>

            {cp.sceneText && (
              <div
                style={{
                  fontSize: '0.82rem',
                  color: '#E2E8F0',
                  lineHeight: 1.54,
                  padding: '8px 11px',
                  borderRadius: 10,
                  background: 'rgba(255, 255, 255, 0.04)',
                  borderLeft: `3px solid ${theme.primary}`,
                }}
              >
                {cp.sceneText}
              </div>
            )}

            {/* แถบควบคุมด่วนเฉพาะ GM */}
            {isGM && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => socketActions.toggleCrewpointVisible(roomCode, cp.id, !cp.visible)}
                  style={{
                    minHeight: 28,
                    padding: '3px 9px',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: cp.visible ? '#FDE68A' : '#6EE7B7',
                    borderColor: cp.visible ? 'rgba(250, 204, 21, 0.4)' : 'rgba(52, 211, 153, 0.45)',
                  }}
                >
                  {cp.visible ? <EyeOff size={12} /> : <Eye size={12} />}
                  <span>{cp.visible ? 'ซ่อนจากผู้เล่น' : 'เปิดให้ผู้เล่นเห็น'}</span>
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    closeCrewpoint();
                    openStudio({ crewpointId: cp.id });
                  }}
                  style={{
                    minHeight: 28,
                    padding: '3px 9px',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: '#BAE6FD',
                    borderColor: 'rgba(56, 189, 248, 0.45)',
                  }}
                >
                  <Pencil size={12} /> แก้ไขใน Flow Studio
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => socketActions.resetCrewpointState(roomCode, cp.id)}
                  style={{
                    minHeight: 28,
                    padding: '3px 9px',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: '#E9D5FF',
                  }}
                >
                  <RotateCcw size={12} /> รีเซ็ตขีดฆ่า
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setTab(tab === 'history' ? 'choices' : 'history')}
                  style={{
                    minHeight: 28,
                    padding: '3px 9px',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: tab === 'history' ? '#FFFBEB' : '#CBD5E1',
                    borderColor: tab === 'history' ? theme.primary : undefined,
                    background: tab === 'history' ? `${theme.primary}26` : undefined,
                  }}
                >
                  <History size={12} /> ประวัติ ({history.length})
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    socketActions.deleteCrewpoint(roomCode, cp.id);
                    closeCrewpoint();
                  }}
                  style={{
                    marginLeft: 'auto',
                    minHeight: 28,
                    padding: '3px 8px',
                    fontSize: '0.69rem',
                    color: '#FDA4AF',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                  }}
                >
                  <Trash2 size={12} /> ลบจุด
                </button>
              </div>
            )}
          </div>

          {/* เนื้อหาหลัก: รายการตัวเลือก หรือ ประวัติฝั่ง GM */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              WebkitOverflowScrolling: 'touch',
              padding: '12px 15px',
              display: 'grid',
              gap: 9,
              alignContent: 'start',
            }}
          >
            {isGM && tab === 'history' ? (
              history.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 20, fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  ยังไม่มีผู้เล่นโต้ตอบกับจุดนี้
                </div>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id || `${h.choiceId}-${h.at}`}
                    style={{
                      padding: '9px 11px',
                      borderRadius: 11,
                      background: 'rgba(11, 15, 26, 0.85)',
                      border: `1px solid ${h.tierColor || '#34D399'}44`,
                      borderLeft: `3.5px solid ${h.tierColor || '#34D399'}`,
                      display: 'grid',
                      gap: 5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ fontSize: '0.79rem', color: '#FFFBEB' }}>
                        <strong style={{ color: h.actorColor || '#FACC15' }}>{h.actorName}</strong> · {h.choiceLabel}
                      </div>
                      {h.total !== null && h.total !== undefined && (
                        <span
                          className="badge-pill font-display"
                          style={{
                            padding: '1px 7px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            color: h.tierColor || '#6EE7B7',
                            borderColor: `${h.tierColor || '#6EE7B7'}55`,
                          }}
                        >
                          {h.total} · {h.tierLabel}
                        </span>
                      )}
                    </div>
                    {h.narrativeText && (
                      <div style={{ fontSize: '0.74rem', color: '#CBD5E1', lineHeight: 1.42 }}>
                        {h.narrativeText}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.68rem', color: '#94A3B8' }}>
                      {(h.grantedItems || []).map((it, i) => (
                        <span key={i} style={{ color: '#6EE7B7' }}>🎒 +{it.name} ×{it.qty}</span>
                      ))}
                      {h.goldDelta > 0 && <span style={{ color: '#FACC15' }}>🪙 +{h.goldDelta} {CURRENCY.short}</span>}
                      {h.consumedItem && <span style={{ color: '#FDA4AF' }}>💔 เสีย {h.consumedItem.name} ×{h.consumedItem.qty}</span>}
                      {h.hpDelta < 0 && <span style={{ color: '#FB7185' }}>🩸 {h.hpDelta} HP</span>}
                      {h.hpDelta > 0 && <span style={{ color: '#4ADE80' }}>💚 +{h.hpDelta} HP</span>}
                    </div>
                  </div>
                ))
              )
            ) : displayChoices.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 20, fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                ยังไม่มีตัวเลือกที่เปิดใช้งานในจุดนี้
              </div>
            ) : (
              displayChoices.map(({ ch, st }) => {
                const isDice = ch.actionType === 'dice';
                const skillMeta = isDice ? getChoiceSkillMeta(ch.skillId) : null;
                const scopeMeta = getScopeMeta(ch.scope);
                const itemCheck = !isGM
                  ? checkHasRequiredItem(myToken?.inventory || [], ch.itemRequirement)
                  : { has: true, ownedQty: 0, needQty: Number(ch.itemRequirement?.qty || 1) };
                const hasItemReq = Boolean(ch.itemRequirement?.templateId || ch.itemRequirement?.itemName);
                const missingItem = !isGM && hasItemReq && !itemCheck.has;
                const lockedHiddenForGm = isGM && !st.unlocked;
                const isDone = st.completed;
                const canClick = !isDone && !lockedHiddenForGm && !missingItem && !busyChoiceId;
                const accent = isDice ? skillMeta.color : theme.primary;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={!canClick}
                    onClick={() => handleTrigger(ch)}
                    className={canClick ? 'event-choice-opt-btn' : undefined}
                    style={{
                      width: '100%',
                      padding: '11px 13px',
                      borderRadius: 12,
                      cursor: canClick ? 'pointer' : 'not-allowed',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      display: 'grid',
                      gap: 6,
                      border: isDone
                        ? '1px solid rgba(255, 255, 255, 0.1)'
                        : lockedHiddenForGm
                          ? '1px dashed rgba(148, 163, 184, 0.45)'
                          : `1.5px solid ${missingItem ? 'rgba(251, 113, 133, 0.4)' : `${accent}66`}`,
                      borderLeft: `4px solid ${isDone ? 'rgba(148, 163, 184, 0.45)' : missingItem ? '#FB7185' : accent}`,
                      background: isDone
                        ? 'rgba(12, 15, 24, 0.56)'
                        : lockedHiddenForGm
                          ? 'rgba(14, 18, 30, 0.5)'
                          : 'rgba(15, 20, 36, 0.9)',
                      opacity: isDone ? 0.58 : lockedHiddenForGm ? 0.65 : missingItem ? 0.72 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', minWidth: 0 }}>
                        {isDone ? (
                          <span
                            style={{
                              width: 21,
                              height: 21,
                              borderRadius: 6,
                              display: 'grid',
                              placeItems: 'center',
                              background: 'rgba(110, 231, 183, 0.18)',
                              border: '1px solid rgba(110, 231, 183, 0.5)',
                              color: '#6EE7B7',
                              flexShrink: 0,
                            }}
                          >
                            <Check size={12} strokeWidth={3} />
                          </span>
                        ) : lockedHiddenForGm ? (
                          <Lock size={14} color="#94A3B8" style={{ flexShrink: 0 }} />
                        ) : isDice ? (
                          <span
                            className="font-display"
                            style={{
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              padding: '1px 6px',
                              borderRadius: 6,
                              color: skillMeta.color,
                              background: `${skillMeta.color}22`,
                              border: `1px solid ${skillMeta.color}55`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 3,
                            }}
                          >
                            <Dices size={11} /> {skillMeta.name}
                          </span>
                        ) : (
                          <Sparkles size={14} color={theme.primary} style={{ flexShrink: 0 }} />
                        )}

                        <strong
                          style={{
                            fontSize: '0.88rem',
                            color: isDone ? '#94A3B8' : '#FFFBEB',
                            textDecoration: isDone ? 'line-through' : 'none',
                            textDecorationThickness: '1.5px',
                            textDecorationColor: 'rgba(148, 163, 184, 0.85)',
                          }}
                        >
                          {ch.label}
                        </strong>
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        {isDone && st.completionRecord ? (
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '2px 8px',
                              fontSize: '0.67rem',
                              fontWeight: 800,
                              color: st.completionRecord.tierColor || '#6EE7B7',
                              borderColor: `${st.completionRecord.tierColor || '#6EE7B7'}55`,
                              background: `${st.completionRecord.tierColor || '#6EE7B7'}18`,
                            }}
                          >
                            {st.completionRecord.total !== null && st.completionRecord.total !== undefined
                              ? `ทอยได้ ${st.completionRecord.total}`
                              : 'ดำเนินการแล้ว'}
                          </span>
                        ) : isDice && !isGM ? (
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '2px 8px',
                              fontSize: '0.73rem',
                              fontWeight: 800,
                              color: skillMeta.color,
                              borderColor: `${skillMeta.color}66`,
                              background: `${skillMeta.color}1C`,
                            }}
                          >
                            {busyChoiceId === ch.id ? 'กำลังทอย...' : formatMod(ch.myMod)}
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {ch.description && (
                      <div
                        style={{
                          fontSize: '0.77rem',
                          color: isDone ? '#64748B' : '#CBD5E1',
                          lineHeight: 1.44,
                          textDecoration: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {ch.description}
                      </div>
                    )}

                    {/* แถบป้ายสถานะย่อย (สิทธิ์การเลือก + เงื่อนไขไอเทม + ซ่อนรอปลดล็อก) */}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                      <span
                        style={{
                          fontSize: '0.63rem',
                          fontWeight: 700,
                          padding: '1px 7px',
                          borderRadius: 999,
                          color: scopeMeta.color,
                          background: `${scopeMeta.color}18`,
                          border: `1px solid ${scopeMeta.color}44`,
                        }}
                      >
                        {scopeMeta.shortLabel}
                      </span>

                      {lockedHiddenForGm && (
                        <span
                          style={{
                            fontSize: '0.63rem',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 999,
                            color: '#94A3B8',
                            background: 'rgba(148, 163, 184, 0.14)',
                            border: '1px dashed rgba(148, 163, 184, 0.45)',
                          }}
                        >
                          ซ่อนไว้ — รอปลดล็อกจากข้ออื่น
                        </span>
                      )}

                      {hasItemReq && (
                        <span
                          style={{
                            fontSize: '0.64rem',
                            fontWeight: 700,
                            padding: '1px 7px',
                            borderRadius: 999,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: missingItem ? '#FDA4AF' : '#A7F3D0',
                            background: missingItem ? 'rgba(251, 113, 133, 0.16)' : 'rgba(52, 211, 153, 0.14)',
                            border: `1px solid ${missingItem ? 'rgba(251, 113, 133, 0.5)' : 'rgba(52, 211, 153, 0.45)'}`,
                          }}
                        >
                          <Backpack size={10} />
                          <span>
                            ต้องมี: {ch.itemRequirement.itemName || ch.itemRequirement.templateId} ×{ch.itemRequirement.qty || 1}
                            {ch.itemRequirement.mode === 'consume_on_use'
                              ? ' (ใช้หมดไป)'
                              : ch.itemRequirement.mode === 'consume_on_fail'
                                ? ' (อาจพังเมื่อพลาด)'
                                : ''}
                            {missingItem ? ' — ยังไม่มีในกระเป๋า' : ''}
                          </span>
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>

          {/* แถบล่าง */}
          <div
            style={{
              flexShrink: 0,
              padding: '9px 15px',
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              background: 'rgba(8, 11, 20, 0.85)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
              {isGM
                ? 'GM สามารถกดทดสอบตัวเลือก หรือสลับไปปรับแต่งโฟลว์แบบเต็มจอใน Flow Studio ได้ทันที'
                : 'เลือกการกระทำเพื่อดูคำบรรยายและรับผลลัพธ์ — ปิดคำบรรยายแล้วจะกลับมาหน้านี้อัตโนมัติ'}
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={closeCrewpoint}
              style={{ minHeight: 30, padding: '4px 12px', fontSize: '0.74rem' }}
            >
              ปิด
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}

export default memo(CrewpointModal);
