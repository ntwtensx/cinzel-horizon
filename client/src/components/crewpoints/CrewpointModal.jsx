import { memo, useEffect, useMemo, useRef, useState } from 'react';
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

const MODAL_INITIAL = { opacity: 0, y: 14, scale: 0.985 };
const MODAL_ANIMATE = { opacity: 1, y: 0, scale: 1 };
const MODAL_EXIT = { opacity: 0, y: 10, scale: 0.985 };
const MODAL_TRANSITION = { duration: 0.2, ease: 'easeOut' };

const PASTEL_SCOPE_COLORS = {
  shared_once: '#FDE68A',
  shared_until_success: '#BAE6FD',
  personal_once: '#DDD6FE',
  repeatable: '#A7F3D0',
};

function formatMod(mod) {
  const n = Number(mod) || 0;
  return n >= 0 ? `+${n}` : `${n}`;
}

function getScopeMeta(scopeId) {
  const base =
    CREWPOINT_CHOICE_SCOPES.find((s) => s.id === scopeId) || {
      id: scopeId,
      shortLabel: 'ทั้งห้อง · 1 ครั้ง',
    };
  return {
    ...base,
    color: PASTEL_SCOPE_COLORS[scopeId] || '#FDE68A',
  };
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

  const [tab, setTab] = useState('choices');
  const [busyChoiceId, setBusyChoiceId] = useState('');
  const [newlyUnlockedIds, setNewlyUnlockedIds] = useState([]);
  const [flashIds, setFlashIds] = useState([]);
  const seenUnlockedRef = useRef({ cpId: '', ids: new Set() });
  const flashTimerRef = useRef(null);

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

  const evaluatedChoices = useMemo(() => {
    if (!cp) return [];
    return (cp.choices || []).map((ch) => ({
      ch,
      st: evaluateChoiceStateForActor(ch, cp.runtime || {}, actorKey),
    }));
  }, [cp, actorKey]);

  const unlockedKey = useMemo(
    () =>
      evaluatedChoices
        .filter(({ st }) => st.unlocked)
        .map(({ ch }) => ch.id)
        .join('|'),
    [evaluatedChoices]
  );

  // ตรวจจับตัวเลือกที่เพิ่งถูกปลดล็อกใหม่ (ทำงานทันทีเมื่อปิดกล่อง VN แล้วหน้าต่างเด้งกลับมา)
  useEffect(() => {
    if (!cp) {
      seenUnlockedRef.current = { cpId: '', ids: new Set() };
      setNewlyUnlockedIds([]);
      setFlashIds([]);
      return undefined;
    }

    // ระหว่างกล่อง VN เปิดอยู่ ยังไม่นับว่าเห็นแล้ว เพื่อเก็บไว้ยิงแฟลชตอนหน้าต่างเด้งกลับมา
    if (privateDialogue) return undefined;

    const currentIds = unlockedKey ? unlockedKey.split('|') : [];
    if (seenUnlockedRef.current.cpId !== cp.id) {
      seenUnlockedRef.current = { cpId: cp.id, ids: new Set(currentIds) };
      setNewlyUnlockedIds([]);
      setFlashIds([]);
      return undefined;
    }

    const added = currentIds.filter((id) => !seenUnlockedRef.current.ids.has(id));
    if (added.length > 0) {
      for (const id of added) seenUnlockedRef.current.ids.add(id);
      setNewlyUnlockedIds((prev) => [...new Set([...prev, ...added])]);
      setFlashIds(added);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
      flashTimerRef.current = setTimeout(() => {
        setFlashIds([]);
      }, 1350);
    }

    return undefined;
  }, [cp, unlockedKey, privateDialogue]);

  useEffect(() => {
    return () => {
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  if (typeof document === 'undefined' || !cp) return null;
  if (privateDialogue) return null;

  const theme = getCrewpointSparkleTheme(cp.sparkleTheme);
  const ambientTop = theme.ambientTop || 'rgba(253, 230, 138, 0.2)';
  const ambientMid = theme.ambientMid || 'rgba(255, 255, 255, 0.06)';
  const pastelBorder = theme.pastelBorder || 'rgba(255, 255, 255, 0.32)';
  const history = Array.isArray(cp.runtime?.history) ? cp.runtime.history : [];
  const displayChoices = evaluatedChoices.filter(({ st }) => isGM || st.unlocked);

  const handleTrigger = (ch) => {
    if (!roomCode || busyChoiceId) return;
    setNewlyUnlockedIds((prev) => prev.filter((id) => id !== ch.id));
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
          background: 'rgba(6, 10, 20, 0.56)',
          backdropFilter: 'blur(8px)',
          WebkitBackdropFilter: 'blur(8px)',
        }}
      >
        <motion.div
          initial={MODAL_INITIAL}
          animate={MODAL_ANIMATE}
          exit={MODAL_EXIT}
          transition={MODAL_TRANSITION}
          className="hud-interactive crewpoint-liquid-glass"
          style={{
            width: 'min(610px, 100%)',
            maxHeight: '88dvh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderRadius: 22,
            border: `1.5px solid ${pastelBorder}`,
            background: `linear-gradient(155deg, ${ambientTop} 0%, rgba(22, 29, 48, 0.64) 38%, rgba(13, 18, 32, 0.78) 100%)`,
            boxShadow: `0 28px 72px rgba(4, 7, 16, 0.74), 0 0 46px ${theme.glow}, inset 0 1px 0 rgba(255, 255, 255, 0.34)`,
          }}
        >
          {/* หัวหน้าต่างแบบ Liquid Glass + Ambient Gradient */}
          <div
            style={{
              flexShrink: 0,
              padding: '15px 18px 13px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.14)',
              background: `linear-gradient(180deg, ${ambientTop}, ${ambientMid})`,
              display: 'grid',
              gap: 9,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <div
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 12,
                    flexShrink: 0,
                    display: 'grid',
                    placeItems: 'center',
                    background: `linear-gradient(145deg, rgba(255,255,255,0.22), ${ambientTop})`,
                    border: `1.25px solid ${pastelBorder}`,
                    boxShadow: `0 0 18px ${theme.glow}, inset 0 1px 0 rgba(255,255,255,0.35)`,
                  }}
                >
                  <Sparkles size={17} color="#FFFFFF" />
                </div>
                <div style={{ minWidth: 0 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                    <strong style={{ fontSize: '0.98rem', color: '#FFFFFF', lineHeight: 1.25, letterSpacing: '0.01em' }}>
                      {cp.title}
                    </strong>
                    {isGM && (
                      <span
                        className="badge-pill"
                        style={{
                          padding: '2px 8px',
                          fontSize: '0.62rem',
                          fontWeight: 700,
                          color: cp.visible ? '#D1FAE5' : '#FFE4E6',
                          borderColor: cp.visible ? 'rgba(167, 243, 208, 0.45)' : 'rgba(254, 205, 211, 0.45)',
                          background: cp.visible ? 'rgba(167, 243, 208, 0.16)' : 'rgba(254, 205, 211, 0.16)',
                        }}
                      >
                        {cp.visible ? 'ผู้เล่นเห็นอยู่' : 'ซ่อนจากผู้เล่น'}
                      </span>
                    )}
                    {Number(cp.interactionRangeFt || 0) > 0 && (
                      <span
                        className="badge-pill"
                        style={{
                          padding: '2px 8px',
                          fontSize: '0.62rem',
                          color: '#E0F2FE',
                          borderColor: 'rgba(186, 230, 253, 0.45)',
                          background: 'rgba(186, 230, 253, 0.14)',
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
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 10,
                  padding: 0,
                  display: 'grid',
                  placeItems: 'center',
                  flexShrink: 0,
                  background: 'rgba(255, 255, 255, 0.08)',
                  borderColor: 'rgba(255, 255, 255, 0.18)',
                  color: '#F8FAFC',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {cp.sceneText && (
              <div
                style={{
                  fontSize: '0.83rem',
                  color: '#F1F5F9',
                  lineHeight: 1.56,
                  padding: '9px 12px',
                  borderRadius: 12,
                  background: 'rgba(255, 255, 255, 0.07)',
                  border: '1px solid rgba(255, 255, 255, 0.12)',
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
                    color: cp.visible ? '#FEF9C3' : '#D1FAE5',
                    borderColor: cp.visible ? 'rgba(253, 230, 138, 0.42)' : 'rgba(167, 243, 208, 0.45)',
                    background: 'rgba(255, 255, 255, 0.06)',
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
                    color: '#E0F2FE',
                    borderColor: 'rgba(186, 230, 253, 0.45)',
                    background: 'rgba(255, 255, 255, 0.06)',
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
                    color: '#EDE9FE',
                    background: 'rgba(255, 255, 255, 0.06)',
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
                    color: tab === 'history' ? '#FFFFFF' : '#E2E8F0',
                    borderColor: tab === 'history' ? pastelBorder : 'rgba(255, 255, 255, 0.16)',
                    background: tab === 'history' ? ambientTop : 'rgba(255, 255, 255, 0.06)',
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
                    color: '#FECDD3',
                    background: 'rgba(254, 205, 211, 0.08)',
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

          {/* เนื้อหาหลัก: ตัวเลือกพาสเทลแบบกระจกใส / ประวัติฝั่ง GM */}
          <div
            style={{
              flex: 1,
              minHeight: 0,
              overflowY: 'auto',
              overflowX: 'hidden',
              WebkitOverflowScrolling: 'touch',
              padding: '13px 16px',
              display: 'grid',
              gap: 10,
              alignContent: 'start',
            }}
          >
            {isGM && tab === 'history' ? (
              history.length === 0 ? (
                <div style={{ textAlign: 'center', padding: 22, fontSize: '0.78rem', color: '#CBD5E1' }}>
                  ยังไม่มีผู้เล่นโต้ตอบกับจุดนี้
                </div>
              ) : (
                history.map((h) => (
                  <div
                    key={h.id || `${h.choiceId}-${h.at}`}
                    className="crewpoint-choice-glass"
                    style={{
                      padding: '10px 12px',
                      borderRadius: 13,
                      background: 'rgba(255, 255, 255, 0.06)',
                      border: '1px solid rgba(255, 255, 255, 0.14)',
                      borderLeft: `3.5px solid ${theme.primary}`,
                      display: 'grid',
                      gap: 5,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ fontSize: '0.79rem', color: '#FFFFFF' }}>
                        <strong style={{ color: theme.primary }}>{h.actorName}</strong> · {h.choiceLabel}
                      </div>
                      {h.total !== null && h.total !== undefined && (
                        <span
                          className="badge-pill font-display"
                          style={{
                            padding: '1px 7px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            color: '#FFFFFF',
                            borderColor: 'rgba(255, 255, 255, 0.25)',
                            background: 'rgba(255, 255, 255, 0.1)',
                          }}
                        >
                          {h.total} · {h.tierLabel}
                        </span>
                      )}
                    </div>
                    {h.gmScript && (
                      <div style={{ padding: '6px 9px', borderRadius: 8, background: 'rgba(253, 230, 138, 0.1)', borderLeft: '2.5px solid #FDE68A', fontSize: '0.74rem', color: '#FEF9C3', lineHeight: 1.48, whiteSpace: 'pre-wrap' }}>
                        <div style={{ fontSize: '0.64rem', fontWeight: 800, color: '#FDE68A', marginBottom: 2 }}>
                          🎙️ บทพูด GM{h.gmSpeakerName ? ` · ${h.gmSpeakerName}` : ''}
                        </div>
                        {h.gmScript}
                      </div>
                    )}
                    {h.narrativeText && (
                      <div style={{ fontSize: '0.75rem', color: '#E2E8F0', lineHeight: 1.44 }}>
                        {h.narrativeText}
                      </div>
                    )}
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, fontSize: '0.68rem', color: '#CBD5E1' }}>
                      {(h.grantedItems || []).map((it, i) => (
                        <span key={i} style={{ color: '#A7F3D0' }}>🎒 +{it.name} ×{it.qty}</span>
                      ))}
                      {h.goldDelta > 0 && <span style={{ color: '#FDE68A' }}>🪙 +{h.goldDelta} {CURRENCY.short}</span>}
                      {h.consumedItem && <span style={{ color: '#FECDD3' }}>💔 เสีย {h.consumedItem.name} ×{h.consumedItem.qty}</span>}
                      {h.hpDelta < 0 && <span style={{ color: '#FECDD3' }}>🩸 {h.hpDelta} HP</span>}
                      {h.hpDelta > 0 && <span style={{ color: '#A7F3D0' }}>💚 +{h.hpDelta} HP</span>}
                    </div>
                  </div>
                ))
              )
            ) : displayChoices.length === 0 ? (
              <div style={{ textAlign: 'center', padding: 22, fontSize: '0.8rem', color: '#CBD5E1' }}>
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
                const isNew = newlyUnlockedIds.includes(ch.id);
                const isFlashing = flashIds.includes(ch.id);
                const canClick = !isDone && !lockedHiddenForGm && !missingItem && !busyChoiceId;

                return (
                  <button
                    key={ch.id}
                    type="button"
                    disabled={!canClick}
                    onClick={() => handleTrigger(ch)}
                    className={[
                      'crewpoint-choice-glass',
                      canClick ? 'event-choice-opt-btn' : '',
                      isFlashing ? 'crewpoint-choice-flash' : '',
                    ]
                      .filter(Boolean)
                      .join(' ')}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 14,
                      cursor: canClick ? 'pointer' : 'not-allowed',
                      textAlign: 'left',
                      fontFamily: 'var(--font-body)',
                      display: 'grid',
                      gap: 7,
                      border: isDone
                        ? '1px solid rgba(255, 255, 255, 0.1)'
                        : lockedHiddenForGm
                          ? '1px dashed rgba(226, 232, 240, 0.34)'
                          : isNew
                            ? `1.5px solid ${theme.secondary}`
                            : `1.25px solid ${missingItem ? 'rgba(254, 205, 211, 0.45)' : pastelBorder}`,
                      borderLeft: `4px solid ${
                        isDone
                          ? 'rgba(203, 213, 225, 0.35)'
                          : missingItem
                            ? '#FECDD3'
                            : theme.primary
                      }`,
                      background: isDone
                        ? 'rgba(15, 20, 34, 0.42)'
                        : isNew
                          ? `linear-gradient(135deg, ${ambientTop}, rgba(255, 255, 255, 0.1))`
                          : `linear-gradient(135deg, ${ambientMid}, rgba(255, 255, 255, 0.06))`,
                      opacity: isDone ? 0.54 : lockedHiddenForGm ? 0.65 : missingItem ? 0.72 : 1,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap', minWidth: 0 }}>
                        {isDone ? (
                          <span
                            style={{
                              width: 21,
                              height: 21,
                              borderRadius: 7,
                              display: 'grid',
                              placeItems: 'center',
                              background: 'rgba(167, 243, 208, 0.16)',
                              border: '1px solid rgba(167, 243, 208, 0.44)',
                              color: '#A7F3D0',
                              flexShrink: 0,
                            }}
                          >
                            <Check size={12} strokeWidth={3} />
                          </span>
                        ) : lockedHiddenForGm ? (
                          <Lock size={14} color="#CBD5E1" style={{ flexShrink: 0 }} />
                        ) : isDice ? (
                          <span
                            className="font-display"
                            style={{
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              padding: '2px 7px',
                              borderRadius: 8,
                              color: theme.secondary,
                              background: 'rgba(255, 255, 255, 0.1)',
                              border: `1px solid ${pastelBorder}`,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                            }}
                          >
                            <Dices size={11} /> {skillMeta.name}
                          </span>
                        ) : (
                          <Sparkles size={14} color={theme.primary} style={{ flexShrink: 0 }} />
                        )}

                        <strong
                          style={{
                            fontSize: '0.89rem',
                            color: isDone ? '#94A3B8' : '#FFFFFF',
                            textDecoration: isDone ? 'line-through' : 'none',
                            textDecorationThickness: '1.5px',
                            textDecorationColor: 'rgba(203, 213, 225, 0.7)',
                          }}
                        >
                          {ch.label}
                        </strong>

                        {isNew && !isDone && (
                          <span
                            className="font-display"
                            style={{
                              padding: '1px 7px',
                              borderRadius: 999,
                              fontSize: '0.6rem',
                              fontWeight: 900,
                              letterSpacing: '0.06em',
                              color: '#0F172A',
                              background: `linear-gradient(135deg, #FFFFFF, ${theme.primary})`,
                              boxShadow: `0 0 12px ${theme.glow}`,
                            }}
                          >
                            NEW
                          </span>
                        )}
                      </div>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, flexShrink: 0 }}>
                        {isDone && st.completionRecord ? (
                          <span
                            className="badge-pill font-display"
                            style={{
                              padding: '2px 8px',
                              fontSize: '0.67rem',
                              fontWeight: 800,
                              color: '#D1FAE5',
                              borderColor: 'rgba(167, 243, 208, 0.4)',
                              background: 'rgba(167, 243, 208, 0.14)',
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
                              padding: '2px 9px',
                              fontSize: '0.73rem',
                              fontWeight: 800,
                              color: theme.secondary,
                              borderColor: pastelBorder,
                              background: 'rgba(255, 255, 255, 0.1)',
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
                          color: isDone ? '#94A3B8' : '#E2E8F0',
                          lineHeight: 1.46,
                          textDecoration: isDone ? 'line-through' : 'none',
                        }}
                      >
                        {ch.description}
                      </div>
                    )}

                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
                      <span
                        style={{
                          fontSize: '0.63rem',
                          fontWeight: 700,
                          padding: '2px 8px',
                          borderRadius: 999,
                          color: scopeMeta.color,
                          background: 'rgba(255, 255, 255, 0.07)',
                          border: `1px solid ${scopeMeta.color}55`,
                        }}
                      >
                        {scopeMeta.shortLabel}
                      </span>

                      {lockedHiddenForGm && (
                        <span
                          style={{
                            fontSize: '0.63rem',
                            fontWeight: 700,
                            padding: '2px 8px',
                            borderRadius: 999,
                            color: '#E2E8F0',
                            background: 'rgba(255, 255, 255, 0.06)',
                            border: '1px dashed rgba(226, 232, 240, 0.35)',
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
                            padding: '2px 8px',
                            borderRadius: 999,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                            color: missingItem ? '#FFE4E6' : '#D1FAE5',
                            background: missingItem ? 'rgba(254, 205, 211, 0.16)' : 'rgba(167, 243, 208, 0.14)',
                            border: `1px solid ${missingItem ? 'rgba(254, 205, 211, 0.45)' : 'rgba(167, 243, 208, 0.42)'}`,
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

          {/* แถบล่างกระจกเหลว */}
          <div
            style={{
              flexShrink: 0,
              padding: '10px 16px',
              borderTop: '1px solid rgba(255, 255, 255, 0.12)',
              background: 'rgba(10, 14, 26, 0.42)',
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <span style={{ fontSize: '0.7rem', color: '#CBD5E1' }}>
              {isGM
                ? 'GM สามารถกดทดสอบตัวเลือก หรือสลับไปปรับแต่งโฟลว์ใน Flow Studio ได้ทันที'
                : 'เลือกการกระทำเพื่อดูคำบรรยาย — ตัวเลือกที่เพิ่งปลดล็อกใหม่จะขึ้นป้าย NEW เมื่อปิดคำบรรยาย'}
            </span>
            <button
              type="button"
              className="btn-ghost"
              onClick={closeCrewpoint}
              style={{
                minHeight: 30,
                padding: '4px 14px',
                fontSize: '0.74rem',
                borderRadius: 10,
                background: 'rgba(255, 255, 255, 0.08)',
                borderColor: 'rgba(255, 255, 255, 0.18)',
                color: '#FFFFFF',
              }}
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
