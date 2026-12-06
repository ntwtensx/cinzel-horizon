import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeft,
  CheckSquare,
  Copy,
  Dices,
  Edit3,
  ListChecks,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import {
  ABILITY_META,
  EVENT_CATEGORIES,
  EVENT_CHOICE_LIMITS,
  SKILLS_18,
  STAT_KEYS,
  getChoiceSkillMeta,
} from '@shared/eventChoices.js';
import { useEventChoiceStore } from '../../store/useEventChoiceStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

function createEmptyDiceOption(idx = 1) {
  return {
    id: `dopt_${Date.now()}_${idx}`,
    skillId: 'investigation',
    contextText: '',
    dc: 12,
    highDc: 0,
    outcomes: {
      failText: '',
      passText: '',
      highPassText: '',
    },
  };
}

function createEmptyActionOption(idx = 1) {
  return {
    id: `aopt_${Date.now()}_${idx}`,
    label: '',
  };
}

export default function EventLibraryModal({ isOpen, onClose, roomCode }) {
  const templates = useEventChoiceStore((s) => s.templates);
  const activeSession = useEventChoiceStore((s) => s.activeSession);

  const [viewMode, setViewMode] = useState('list'); // 'list' | 'edit'
  const [filterType, setFilterType] = useState('all'); // 'all' | 'dice_choice' | 'action_choice'
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  // ฟอร์มสร้าง/แก้ไขแม่แบบ
  const [editingId, setEditingId] = useState('');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('สำรวจ');
  const [type, setType] = useState('dice_choice');
  const [sceneIntro, setSceneIntro] = useState('');
  const [selectionMode, setSelectionMode] = useState('checklist');
  const [diceOptions, setDiceOptions] = useState([createEmptyDiceOption(1)]);
  const [actionOptions, setActionOptions] = useState([
    createEmptyActionOption(1),
    createEmptyActionOption(2),
  ]);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setViewMode('list');
      setConfirmDeleteId('');
      setFormError('');
      return;
    }
    if (roomCode) {
      socketActions.syncEventChoices(roomCode);
    }
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, roomCode, onClose]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return templates.filter((tpl) => {
      if (filterType !== 'all' && tpl.type !== filterType) return false;
      if (!q) return true;
      const inTitle = String(tpl.title || '').toLowerCase().includes(q);
      const inCat = String(tpl.category || '').toLowerCase().includes(q);
      return inTitle || inCat;
    });
  }, [templates, filterType, searchQuery]);

  if (typeof document === 'undefined' || !isOpen) return null;

  const openCreateForm = (initialType = 'dice_choice') => {
    setEditingId('');
    setTitle('');
    setCategory(initialType === 'dice_choice' ? 'สำรวจ' : 'เมือง');
    setType(initialType);
    setSceneIntro('');
    setSelectionMode('checklist');
    setDiceOptions([createEmptyDiceOption(1)]);
    setActionOptions([createEmptyActionOption(1), createEmptyActionOption(2)]);
    setFormError('');
    setViewMode('edit');
  };

  const openEditForm = (tpl, duplicate = false) => {
    setEditingId(duplicate ? '' : tpl.templateId || '');
    setTitle(duplicate ? `${tpl.title} (สำเนา)` : tpl.title || '');
    setCategory(tpl.category || 'ทั่วไป');
    setType(tpl.type === 'action_choice' ? 'action_choice' : 'dice_choice');
    setSceneIntro(tpl.sceneIntro || '');
    setSelectionMode(tpl.selectionMode === 'single' ? 'single' : 'checklist');
    setDiceOptions(
      (tpl.diceOptions || []).length > 0
        ? tpl.diceOptions.map((o, idx) => ({
            id: duplicate ? `dopt_${Date.now()}_${idx}` : o.id,
            skillId: o.skillId || 'investigation',
            contextText: o.contextText || '',
            dc: Number(o.dc) || 12,
            highDc: Number(o.highDc) || 0,
            outcomes: {
              failText: o.outcomes?.failText || '',
              passText: o.outcomes?.passText || '',
              highPassText: o.outcomes?.highPassText || '',
            },
          }))
        : [createEmptyDiceOption(1)]
    );
    setActionOptions(
      (tpl.actionOptions || []).length > 0
        ? tpl.actionOptions.map((o, idx) => ({
            id: duplicate ? `aopt_${Date.now()}_${idx}` : o.id,
            label: o.label || '',
          }))
        : [createEmptyActionOption(1), createEmptyActionOption(2)]
    );
    setFormError('');
    setViewMode('edit');
  };

  const updateDiceOpt = (idx, patch) => {
    setDiceOptions((prev) => prev.map((item, i) => (i === idx ? { ...item, ...patch } : item)));
  };

  const updateDiceOutcome = (idx, key, val) => {
    setDiceOptions((prev) =>
      prev.map((item, i) =>
        i === idx ? { ...item, outcomes: { ...item.outcomes, [key]: val } } : item
      )
    );
  };

  const handleSaveSubmit = (e) => {
    e.preventDefault();
    if (!roomCode) return;

    if (!title.trim()) {
      setFormError('กรุณาตั้งชื่อแม่แบบอีเวนต์');
      return;
    }

    if (type === 'dice_choice') {
      const valid = diceOptions.filter((o) => o.skillId);
      if (valid.length === 0) {
        setFormError('กรุณาเพิ่มตัวเลือกทักษะอย่างน้อย 1 ข้อ');
        return;
      }
      socketActions.saveEventTemplate(roomCode, {
        templateId: editingId || undefined,
        title: title.trim(),
        category,
        type: 'dice_choice',
        sceneIntro: sceneIntro.trim(),
        diceOptions: valid,
        actionOptions: [],
      });
    } else {
      const valid = actionOptions.filter((o) => o.label.trim());
      if (valid.length === 0) {
        setFormError('กรุณากรอกข้อความตัวเลือกการกระทำอย่างน้อย 1 ข้อ');
        return;
      }
      socketActions.saveEventTemplate(roomCode, {
        templateId: editingId || undefined,
        title: title.trim(),
        category,
        type: 'action_choice',
        selectionMode,
        diceOptions: [],
        actionOptions: valid.map((o) => ({ ...o, label: o.label.trim() })),
      });
    }

    setFormError('');
    setViewMode('list');
  };

  const handleLaunchTemplate = (tpl) => {
    if (!roomCode) return;
    socketActions.launchEventChoice(roomCode, { templateId: tpl.templateId });
    onClose();
  };

  return createPortal(
    <AnimatePresence>
      <div
        data-modal-layer="true"
        className="sheet-backdrop"
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 72,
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
            width: 'min(700px, 100%)',
            maxHeight: '90dvh',
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            borderRadius: 16,
            border: '1.5px solid transparent',
            background:
              'linear-gradient(160deg, rgba(22, 26, 42, 0.98), rgba(12, 15, 26, 0.99)) padding-box, var(--rainbow-border-bright) border-box',
            boxShadow: '0 22px 60px rgba(0, 0, 0, 0.82), 0 0 32px rgba(242, 198, 121, 0.16)',
          }}
        >
          {/* หัวหน้าต่างล็อกนิ่ง */}
          <div
            style={{
              flexShrink: 0,
              padding: '12px 15px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.1)',
              background: 'rgba(10, 13, 24, 0.76)',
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
                  background: 'rgba(242, 198, 121, 0.16)',
                  border: '1.5px solid var(--gold)',
                }}
              >
                <Sparkles size={16} color="var(--gold)" />
              </div>
              <div style={{ minWidth: 0 }}>
                <div style={{ fontSize: '0.92rem', fontWeight: 800, color: '#FFFBEB', lineHeight: 1.25 }}>
                  {viewMode === 'edit'
                    ? editingId
                      ? 'แก้ไขแม่แบบอีเวนต์'
                      : 'สร้างแม่แบบอีเวนต์ใหม่'
                    : `คลังอีเวนต์และตัวเลือก (${templates.length}/${EVENT_CHOICE_LIMITS.MAX_TEMPLATES_PER_ROOM})`}
                </div>
                <div style={{ fontSize: '0.69rem', color: 'var(--text-muted)', lineHeight: 1.3 }}>
                  {viewMode === 'edit'
                    ? 'เตรียมตัวเลือกทอยเต๋าพร้อมผลบรรยายตาม DC หรือชุด Action Choice เก็บไว้ใช้ซ้ำ'
                    : 'สร้างแม่แบบล่วงหน้าแล้วกดส่งลงฉากได้ทันทีทั้งแบบทอยเต๋าและตัวเลือกโรลเพลย์'}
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

          {/* แถบควบคุมล็อกนิ่ง */}
          <div
            style={{
              flexShrink: 0,
              padding: '8px 15px',
              borderBottom: '1px solid rgba(255, 255, 255, 0.07)',
              background: 'rgba(12, 16, 28, 0.55)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
            }}
          >
            {viewMode === 'edit' ? (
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
                <ArrowLeft size={13} /> กลับรายการคลัง
              </button>
            ) : (
              <>
                <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
                  {[
                    { id: 'all', label: 'ทั้งหมด' },
                    { id: 'dice_choice', label: 'ทอยเต๋า (Dice)' },
                    { id: 'action_choice', label: 'การกระทำ (Action)' },
                  ].map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      className="btn-ghost"
                      onClick={() => setFilterType(tab.id)}
                      style={{
                        minHeight: 30,
                        padding: '4px 9px',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        color: filterType === tab.id ? '#FFFBEB' : 'var(--text-muted)',
                        borderColor: filterType === tab.id ? 'var(--gold)' : 'var(--border-subtle)',
                        background: filterType === tab.id ? 'rgba(242, 198, 121, 0.16)' : 'transparent',
                      }}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => socketActions.seedDefaultEventTemplates(roomCode)}
                    style={{
                      minHeight: 32,
                      padding: '5px 9px',
                      fontSize: '0.71rem',
                      fontWeight: 700,
                      color: '#A7F3D0',
                      borderColor: 'rgba(52, 211, 153, 0.4)',
                      background: 'rgba(52, 211, 153, 0.1)',
                    }}
                  >
                    + โหลดตัวอย่าง
                  </button>

                  <button
                    type="button"
                    className="btn-gold"
                    onClick={() => openCreateForm(filterType === 'action_choice' ? 'action_choice' : 'dice_choice')}
                    style={{
                      minHeight: 32,
                      padding: '5px 12px',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 5,
                    }}
                  >
                    <Plus size={14} /> สร้างอีเวนต์ใหม่
                  </button>
                </div>
              </>
            )}
          </div>

          {/* พื้นที่เนื้อหาเลื่อนอิสระ */}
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
            {viewMode === 'list' ? (
              <>
                {activeSession && (
                  <div
                    style={{
                      padding: '9px 11px',
                      borderRadius: 11,
                      background: 'rgba(56, 189, 248, 0.14)',
                      border: '1px solid rgba(56, 189, 248, 0.5)',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 8,
                      flexWrap: 'wrap',
                    }}
                  >
                    <div style={{ fontSize: '0.75rem', color: '#E0F2FE' }}>
                      <strong style={{ color: '#7DD3FC' }}>กำลังเปิดใช้งานอยู่:</strong>{' '}
                      {activeSession.title || (activeSession.type === 'action_choice' ? 'ชุด Action Choice' : 'Choice & Dice')}
                    </div>
                    <button
                      type="button"
                      className="btn-ghost"
                      onClick={() => socketActions.closeEventChoice(roomCode)}
                      style={{
                        padding: '4px 10px',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        color: '#FDA4AF',
                        borderColor: 'rgba(251, 113, 133, 0.5)',
                        background: 'rgba(225, 29, 72, 0.18)',
                      }}
                    >
                      ปิดอีเวนต์ปัจจุบัน
                    </button>
                  </div>
                )}

                <div style={{ position: 'relative' }}>
                  <Search
                    size={14}
                    color="var(--text-muted)"
                    style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)' }}
                  />
                  <input
                    className="input-cozy"
                    placeholder="ค้นหาชื่ออีเวนต์ หรือหมวดหมู่..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    style={{ width: '100%', padding: '7px 10px 7px 31px', fontSize: '0.78rem' }}
                  />
                </div>

                {filteredTemplates.length === 0 ? (
                  <div
                    style={{
                      padding: '28px 14px',
                      textAlign: 'center',
                      borderRadius: 12,
                      background: 'rgba(10, 13, 24, 0.65)',
                      border: '1px dashed rgba(255,255,255,0.16)',
                      display: 'grid',
                      gap: 8,
                      justifyItems: 'center',
                    }}
                  >
                    <div style={{ fontSize: '0.82rem', color: '#E2E8F0', fontWeight: 700 }}>
                      ยังไม่มีแม่แบบอีเวนต์ในหมวดนี้
                    </div>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      กด &quot;+ โหลดตัวอย่าง&quot; เพื่อดูตัวอย่างทั้งแบบ Choice &amp; Dice และ Action Choice หรือกดสร้างใหม่ได้เลย
                    </div>
                  </div>
                ) : (
                  <div style={{ display: 'grid', gap: 9 }}>
                    {filteredTemplates.map((tpl) => {
                      const isDice = tpl.type === 'dice_choice';
                      const isConfirmDel = confirmDeleteId === tpl.templateId;
                      return (
                        <div
                          key={tpl.templateId}
                          style={{
                            padding: '11px 12px',
                            borderRadius: 12,
                            background: 'rgba(13, 16, 28, 0.88)',
                            border: `1.5px solid ${
                              isDice ? 'rgba(192, 132, 252, 0.36)' : 'rgba(52, 211, 153, 0.36)'
                            }`,
                            display: 'grid',
                            gap: 8,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span
                                  className="badge-pill"
                                  style={{
                                    padding: '2px 7px',
                                    fontSize: '0.63rem',
                                    fontWeight: 800,
                                    color: isDice ? '#E9D5FF' : '#A7F3D0',
                                    borderColor: isDice ? 'rgba(192, 132, 252, 0.55)' : 'rgba(52, 211, 153, 0.55)',
                                    background: isDice ? 'rgba(192, 132, 252, 0.16)' : 'rgba(52, 211, 153, 0.14)',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4,
                                  }}
                                >
                                  {isDice ? <Dices size={11} /> : <ListChecks size={11} />}
                                  <span>
                                    {isDice
                                      ? 'Choice & Dice'
                                      : tpl.selectionMode === 'single'
                                        ? 'Action · เลือกครั้งเดียว'
                                        : 'Action · Checklist'}
                                  </span>
                                </span>

                                <span
                                  className="badge-pill"
                                  style={{ padding: '1px 7px', fontSize: '0.63rem', color: 'var(--text-muted)' }}
                                >
                                  {tpl.category || 'ทั่วไป'}
                                </span>

                                <strong style={{ fontSize: '0.88rem', color: '#FFFBEB' }}>
                                  {tpl.title}
                                </strong>
                              </div>

                              {/* พรีวิวตัวเลือกย่อย */}
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
                                {isDice
                                  ? (tpl.diceOptions || []).map((opt) => {
                                      const sm = getChoiceSkillMeta(opt.skillId);
                                      return (
                                        <span
                                          key={opt.id}
                                          style={{
                                            fontSize: '0.67rem',
                                            padding: '2px 7px',
                                            borderRadius: 6,
                                            background: `${sm.color}1A`,
                                            border: `1px solid ${sm.color}44`,
                                            color: '#E2E8F0',
                                          }}
                                        >
                                          <strong style={{ color: sm.color }}>{sm.name}</strong> · DC {opt.dc}
                                          {opt.highDc > opt.dc ? `/${opt.highDc}` : ''}
                                        </span>
                                      );
                                    })
                                  : (tpl.actionOptions || []).map((opt) => (
                                      <span
                                        key={opt.id}
                                        style={{
                                          fontSize: '0.67rem',
                                          padding: '2px 7px',
                                          borderRadius: 6,
                                          background: 'rgba(255,255,255,0.05)',
                                          border: '1px solid rgba(255,255,255,0.12)',
                                          color: '#E2E8F0',
                                        }}
                                      >
                                        {opt.label}
                                      </span>
                                    ))}
                              </div>
                            </div>
                          </div>

                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: 6,
                              flexWrap: 'wrap',
                              paddingTop: 7,
                              borderTop: '1px solid rgba(255,255,255,0.07)',
                            }}
                          >
                            <button
                              type="button"
                              className="btn-gold"
                              onClick={() => handleLaunchTemplate(tpl)}
                              style={{
                                minHeight: 30,
                                padding: '4px 12px',
                                fontSize: '0.73rem',
                                fontWeight: 800,
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 5,
                              }}
                            >
                              <Play size={12} /> ส่งลงฉากตอนนี้
                            </button>

                            <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => openEditForm(tpl, false)}
                                style={{ padding: '4px 9px', fontSize: '0.71rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              >
                                <Edit3 size={12} /> แก้ไข
                              </button>

                              <button
                                type="button"
                                className="btn-ghost"
                                onClick={() => openEditForm(tpl, true)}
                                title="ทำสำเนาแม่แบบนี้"
                                style={{ padding: '4px 8px', fontSize: '0.71rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                              >
                                <Copy size={12} />
                              </button>

                              {isConfirmDel ? (
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => {
                                    socketActions.deleteEventTemplate(roomCode, tpl.templateId);
                                    setConfirmDeleteId('');
                                  }}
                                  style={{
                                    padding: '4px 8px',
                                    fontSize: '0.69rem',
                                    fontWeight: 800,
                                    color: '#FFF1F2',
                                    background: 'rgba(225, 29, 72, 0.72)',
                                    borderColor: '#FB7185',
                                  }}
                                >
                                  ยืนยันลบ?
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() => setConfirmDeleteId(tpl.templateId)}
                                  title="ลบแม่แบบนี้"
                                  style={{ padding: '4px 7px', color: '#FDA4AF' }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </>
            ) : (
              /* ฟอร์มสร้าง / แก้ไขแม่แบบ */
              <form id="event-template-form" onSubmit={handleSaveSubmit} style={{ display: 'grid', gap: 12 }}>
                {/* เลือกประเภทอีเวนต์ */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 7 }}>
                  <button
                    type="button"
                    className={type === 'dice_choice' ? 'btn-gold' : 'btn-ghost'}
                    onClick={() => setType('dice_choice')}
                    style={{
                      minHeight: 38,
                      padding: '7px 10px',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <Dices size={15} /> Choice &amp; Dice Selection
                  </button>
                  <button
                    type="button"
                    className={type === 'action_choice' ? 'btn-gold' : 'btn-ghost'}
                    onClick={() => setType('action_choice')}
                    style={{
                      minHeight: 38,
                      padding: '7px 10px',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <ListChecks size={15} /> Action Choice (โรลเพลย์)
                  </button>
                </div>

                {/* ชื่อแม่แบบ + หมวดหมู่ */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: 8 }}>
                  <div style={{ display: 'grid', gap: 4 }}>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--gold)' }}>
                      ชื่อแม่แบบในคลัง
                    </label>
                    <input
                      className="input-cozy"
                      placeholder={
                        type === 'dice_choice'
                          ? 'เช่น สำรวจซากไม้กลางลาน, ไขปริศนาประตูรูน...'
                          : 'เช่น คุยกับชาวบ้านในเมือง, ทางแยกกลางป่า...'
                      }
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      maxLength={EVENT_CHOICE_LIMITS.MAX_TITLE_LENGTH}
                      style={{ padding: '8px 10px', fontSize: '0.82rem' }}
                    />
                  </div>

                  <div style={{ display: 'grid', gap: 4 }}>
                    <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                      หมวดหมู่
                    </label>
                    <select
                      className="input-cozy"
                      value={category}
                      onChange={(e) => setCategory(e.target.value)}
                      style={{ padding: '8px 10px', fontSize: '0.8rem', minWidth: 112 }}
                    >
                      {EVENT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {formError && (
                  <div
                    style={{
                      padding: '7px 10px',
                      borderRadius: 8,
                      background: 'rgba(225, 29, 72, 0.2)',
                      border: '1px solid #FB7185',
                      color: '#FDA4AF',
                      fontSize: '0.74rem',
                      fontWeight: 700,
                    }}
                  >
                    {formError}
                  </div>
                )}

                {type === 'dice_choice' ? (
                  <>
                    <div style={{ display: 'grid', gap: 4 }}>
                      <label style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)' }}>
                        ข้อความเกริ่นนำ (ไม่บังคับ)
                      </label>
                      <input
                        className="input-cozy"
                        placeholder="เช่น คุณยืนอยู่หน้าซากไม้ประหลาด เลือกวิธีการตรวจสอบของคุณ..."
                        value={sceneIntro}
                        onChange={(e) => setSceneIntro(e.target.value)}
                        maxLength={EVENT_CHOICE_LIMITS.MAX_INTRO_LENGTH}
                        style={{ padding: '7px 10px', fontSize: '0.8rem' }}
                      />
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#E9D5FF' }}>
                        ตัวเลือกทักษะและข้อความบรรยายตามระดับ DC ({diceOptions.length})
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={diceOptions.length >= EVENT_CHOICE_LIMITS.MAX_OPTIONS}
                        onClick={() =>
                          setDiceOptions((prev) => [...prev, createEmptyDiceOption(prev.length + 1)])
                        }
                        style={{ padding: '4px 10px', fontSize: '0.72rem', fontWeight: 700, color: '#7DD3FC' }}
                      >
                        + เพิ่มตัวเลือกทักษะ
                      </button>
                    </div>

                    <div style={{ display: 'grid', gap: 10 }}>
                      {diceOptions.map((opt, idx) => {
                        const sm = getChoiceSkillMeta(opt.skillId);
                        return (
                          <div
                            key={opt.id}
                            style={{
                              padding: '10px 11px',
                              borderRadius: 11,
                              background: 'rgba(10, 13, 24, 0.78)',
                              border: `1px solid ${sm.color}44`,
                              borderLeft: `3px solid ${sm.color}`,
                              display: 'grid',
                              gap: 8,
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                              <strong style={{ fontSize: '0.75rem', color: sm.color }}>
                                ตัวเลือกที่ {idx + 1} · {sm.name} ({sm.th})
                              </strong>
                              {diceOptions.length > 1 && (
                                <button
                                  type="button"
                                  className="btn-ghost"
                                  onClick={() =>
                                    setDiceOptions((prev) => prev.filter((_, i) => i !== idx))
                                  }
                                  style={{ padding: '2px 6px', color: '#FDA4AF' }}
                                >
                                  <Trash2 size={13} />
                                </button>
                              )}
                            </div>

                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 78px 92px', gap: 6 }}>
                              <div style={{ display: 'grid', gap: 3 }}>
                                <label style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                                  ทักษะ / ค่าพลังที่ทอย
                                </label>
                                <select
                                  className="input-cozy"
                                  value={opt.skillId}
                                  onChange={(e) => updateDiceOpt(idx, { skillId: e.target.value })}
                                  style={{ padding: '6px 8px', fontSize: '0.76rem' }}
                                >
                                  <optgroup label="ทักษะพิเศษ 18 รายการ">
                                    {SKILLS_18.map((sk) => (
                                      <option key={sk.id} value={sk.id}>
                                        {sk.name} — {sk.th} ({sk.stat})
                                      </option>
                                    ))}
                                  </optgroup>
                                  <optgroup label="ค่าพลังหลัก 6 ด้าน">
                                    {STAT_KEYS.map((k) => (
                                      <option key={k} value={k}>
                                        {k} — {ABILITY_META[k].th}
                                      </option>
                                    ))}
                                  </optgroup>
                                </select>
                              </div>

                              <div style={{ display: 'grid', gap: 3 }}>
                                <label style={{ fontSize: '0.67rem', color: '#4ADE80' }}>DC หลัก</label>
                                <input
                                  type="number"
                                  min={1}
                                  max={30}
                                  className="input-cozy"
                                  value={opt.dc}
                                  onChange={(e) => updateDiceOpt(idx, { dc: Number(e.target.value) })}
                                  style={{ padding: '6px 8px', fontSize: '0.78rem' }}
                                />
                              </div>

                              <div style={{ display: 'grid', gap: 3 }}>
                                <label style={{ fontSize: '0.67rem', color: '#FACC15' }}>
                                  DC สูง (ไม่บังคับ)
                                </label>
                                <input
                                  type="number"
                                  min={0}
                                  max={35}
                                  className="input-cozy"
                                  placeholder="0 = ปิด"
                                  value={opt.highDc || ''}
                                  onChange={(e) => updateDiceOpt(idx, { highDc: Number(e.target.value) || 0 })}
                                  style={{ padding: '6px 8px', fontSize: '0.78rem' }}
                                />
                              </div>
                            </div>

                            <div style={{ display: 'grid', gap: 3 }}>
                              <label style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                                คำอธิบายบริบทการกระทำ (แสดงใต้ชื่อทักษะให้ผู้เล่นเลือก)
                              </label>
                              <input
                                className="input-cozy"
                                placeholder="เช่น คุณเลือกที่จะสำรวจหาร่องรอยต่างๆ ตามซากไม้"
                                value={opt.contextText}
                                onChange={(e) => updateDiceOpt(idx, { contextText: e.target.value })}
                                maxLength={EVENT_CHOICE_LIMITS.MAX_CONTEXT_LENGTH}
                                style={{ padding: '7px 9px', fontSize: '0.78rem' }}
                              />
                            </div>

                            <div style={{ display: 'grid', gap: 6 }}>
                              <div style={{ fontSize: '0.67rem', color: 'var(--text-muted)' }}>
                                ข้อความบรรยายส่วนตัวในกล่อง VN (ใช้เครื่องหมาย / คั่นประโยคได้)
                              </div>

                              <textarea
                                className="input-cozy"
                                rows={2}
                                placeholder="❌ ไม่ผ่าน (ทอยน้อยกว่า DC): คุณค้นหาแล้วแต่ยังไม่พบอะไรผิดปกติ..."
                                value={opt.outcomes.failText}
                                onChange={(e) => updateDiceOutcome(idx, 'failText', e.target.value)}
                                style={{
                                  padding: '6px 9px',
                                  fontSize: '0.76rem',
                                  borderColor: 'rgba(251, 113, 133, 0.35)',
                                }}
                              />

                              <textarea
                                className="input-cozy"
                                rows={2}
                                placeholder="✅ ผ่าน (ทอยถึง DC หลัก): คุณสังเกตเห็นร่องรอยสำคัญ..."
                                value={opt.outcomes.passText}
                                onChange={(e) => updateDiceOutcome(idx, 'passText', e.target.value)}
                                style={{
                                  padding: '6px 9px',
                                  fontSize: '0.76rem',
                                  borderColor: 'rgba(74, 222, 128, 0.35)',
                                }}
                              />

                              <textarea
                                className="input-cozy"
                                rows={2}
                                placeholder="⭐ ผ่านระดับสูง (ถ้าตั้ง DC สูงไว้ — เว้นว่างได้): ข้อมูลลับเพิ่มเติม..."
                                value={opt.outcomes.highPassText}
                                onChange={(e) => updateDiceOutcome(idx, 'highPassText', e.target.value)}
                                style={{
                                  padding: '6px 9px',
                                  fontSize: '0.76rem',
                                  borderColor: 'rgba(250, 204, 21, 0.32)',
                                }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  /* ฟอร์ม Action Choice */
                  <>
                    <div
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        background: 'rgba(10, 13, 24, 0.72)',
                        border: '1px solid var(--border-subtle)',
                        display: 'grid',
                        gap: 7,
                      }}
                    >
                      <span style={{ fontSize: '0.73rem', fontWeight: 700, color: '#A7F3D0' }}>
                        รูปแบบการทำงานเมื่อผู้เล่นกดเลือก
                      </span>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => setSelectionMode('checklist')}
                          style={{
                            padding: '8px 10px',
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            textAlign: 'left',
                            display: 'grid',
                            gap: 2,
                            color: selectionMode === 'checklist' ? '#FFFBEB' : 'var(--text-muted)',
                            borderColor: selectionMode === 'checklist' ? '#34D399' : 'var(--border-subtle)',
                            background: selectionMode === 'checklist' ? 'rgba(52, 211, 153, 0.18)' : 'transparent',
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <CheckSquare size={13} color="#34D399" /> Checklist (ขีดฆ่า)
                          </span>
                          <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>
                            กดแล้วขีดฆ่าข้อที่ทำไปแล้ว และเลือกข้ออื่นต่อได้
                          </span>
                        </button>

                        <button
                          type="button"
                          className="btn-ghost"
                          onClick={() => setSelectionMode('single')}
                          style={{
                            padding: '8px 10px',
                            fontSize: '0.73rem',
                            fontWeight: 700,
                            textAlign: 'left',
                            display: 'grid',
                            gap: 2,
                            color: selectionMode === 'single' ? '#FFFBEB' : 'var(--text-muted)',
                            borderColor: selectionMode === 'single' ? '#38BDF8' : 'var(--border-subtle)',
                            background: selectionMode === 'single' ? 'rgba(56, 189, 248, 0.18)' : 'transparent',
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Zap size={13} color="#38BDF8" /> One Selection (เลือกครั้งเดียว)
                          </span>
                          <span style={{ fontSize: '0.65rem', opacity: 0.8 }}>
                            เลือกได้ข้อเดียวแล้วแถบตัวเลือกหายไปทันที
                          </span>
                        </button>
                      </div>
                      <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        ฝั่งผู้เล่นจะเห็นเฉพาะปุ่มตัวเลือกเพียวๆ ไม่มีหัวข้อ ไม่มีคำถาม และไม่มีแจ้งเตือนเด้งรบกวน
                      </div>
                    </div>

                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#FFFBEB' }}>
                        รายการปุ่มตัวเลือก ({actionOptions.length})
                      </span>
                      <button
                        type="button"
                        className="btn-ghost"
                        disabled={actionOptions.length >= EVENT_CHOICE_LIMITS.MAX_OPTIONS}
                        onClick={() =>
                          setActionOptions((prev) => [...prev, createEmptyActionOption(prev.length + 1)])
                        }
                        style={{ padding: '4px 10px', fontSize: '0.72rem', fontWeight: 700, color: '#A7F3D0' }}
                      >
                        + เพิ่มช่องตัวเลือก
                      </button>
                    </div>

                    <div style={{ display: 'grid', gap: 6 }}>
                      {actionOptions.map((opt, idx) => (
                        <div key={opt.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span
                            className="font-display"
                            style={{
                              width: 24,
                              textAlign: 'center',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              color: 'var(--gold)',
                              flexShrink: 0,
                            }}
                          >
                            {idx + 1}.
                          </span>
                          <input
                            className="input-cozy"
                            placeholder={`ตัวเลือกที่ ${idx + 1} เช่น สอบถามชื่อ, สอบถามถึงเมือง...`}
                            value={opt.label}
                            onChange={(e) =>
                              setActionOptions((prev) =>
                                prev.map((it, i) => (i === idx ? { ...it, label: e.target.value } : it))
                              )
                            }
                            maxLength={EVENT_CHOICE_LIMITS.MAX_LABEL_LENGTH}
                            style={{ flex: 1, padding: '7px 10px', fontSize: '0.8rem' }}
                          />
                          {actionOptions.length > 1 && (
                            <button
                              type="button"
                              className="btn-ghost"
                              onClick={() =>
                                setActionOptions((prev) => prev.filter((_, i) => i !== idx))
                              }
                              style={{ padding: '6px 7px', color: '#FDA4AF' }}
                            >
                              <Trash2 size={13} />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </>
                )}
              </form>
            )}
          </div>

          {/* แถบปุ่มบันทึกด้านล่างเฉพาะโหมดแก้ไข */}
          {viewMode === 'edit' && (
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
                form="event-template-form"
                className="btn-gold"
                style={{
                  minHeight: 34,
                  padding: '6px 16px',
                  fontSize: '0.78rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Sparkles size={14} /> บันทึกลงคลังอีเวนต์
              </button>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}
