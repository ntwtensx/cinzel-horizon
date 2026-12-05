import {
  useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  Flame,
  Layers,
  Plus,
  Eye,
  Play,
  Trash2,
  X,
  Users,
  Sparkles,
  DoorOpen,
  Image as ImageIcon,
  CloudFog,
  Check,
  ArrowLeft,
  Swords,
} from 'lucide-react';
import {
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

      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
        <button
          type="button"
          className="btn-ghost"
          disabled={inCombat}
          onClick={() => socketActions.activateScene(roomCode, map.sceneId, true, 'quick_cut')}
          title={inCombat ? 'ต้องจบการต่อสู้ในฉากหลักก่อนเปลี่ยนฉาก' : 'คัตเปลี่ยนธรรมดาแบบไว สำหรับเดินทางข้ามแมพที่เชื่อมกัน'}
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
          title={inCombat ? 'ต้องจบการต่อสู้ในฉากหลักก่อนเปลี่ยนฉาก' : 'ฉายฉากนี้ให้ผู้เล่นทุกคนและพกปาร์ตี้มาที่จุดทางเข้า'}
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
          title={inCombat ? 'ต้องจบการต่อสู้ในฉากหลักก่อนเปลี่ยนฉาก' : 'วาร์ปผู้เล่นทุกคนเข้าฉากนี้ด้วยคัตซีนตราประทับภารกิจโทนเขียว'}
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

export default function SceneManagerDrawer({ isOpen, onClose, roomCode }) {
  const map = useMapStore((s) => s.map);
  const scenes = useMapStore((s) => s.scenes);
  const activeSceneId = useMapStore((s) => s.activeSceneId);
  const combatPhase = useCombatStore((s) => s.phase);

  const [carryHeroes, setCarryHeroes] = useState(true);
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newPresetId, setNewPresetId] = useState('tavern_hearth');
  const [newLocationIcon, setNewLocationIcon] = useState('place');
  const [editingIconSceneId, setEditingIconSceneId] = useState('');
  const [newCols, setNewCols] = useState(16);
  const [newRows, setNewRows] = useState(12);
  const [confirmDeleteId, setConfirmDeleteId] = useState('');

  useEffect(() => {
    if (!isOpen) {
      setConfirmDeleteId('');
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

  const handleCreateSubmit = (e) => {
    e.preventDefault();
    if (!roomCode || reachedLimit) return;

    const selectedPreset = MAP_PRESETS.find((p) => p.id === newPresetId) || MAP_PRESETS[0];
    socketActions.createScene({
      roomCode,
      name: newName.trim() || selectedPreset.nameTh,
      presetId: newPresetId,
      locationIcon: newLocationIcon,
      cols: newCols,
      rows: newRows,
      switchToPreview: true,
    });
    setNewName('');
    setShowCreateForm(false);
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
          padding: 14,
          background: 'rgba(5, 7, 14, 0.74)',
          backdropFilter: 'blur(6px)',
        }}
      >
        <motion.div
          onClick={(e) => e.stopPropagation()}
          initial={{ opacity: 0, y: 18, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.96 }}
          transition={{ duration: 0.18 }}
          className="glass-panel hud-interactive mobile-modal-card"
          style={{
            width: 'min(580px, 100%)',
            maxHeight: '90dvh',
            overflowY: 'auto',
            padding: '16px 18px',
            borderColor: 'rgba(56, 189, 248, 0.5)',
            boxShadow: '0 20px 54px rgba(0, 0, 0, 0.78), 0 0 32px rgba(56, 189, 248, 0.18)',
            display: 'grid',
            gap: 13,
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
                  background: 'rgba(56, 189, 248, 0.16)',
                  border: '1.5px solid #38BDF8',
                }}
              >
                <Layers size={17} color="#38BDF8" />
              </div>
              <div>
                <div style={{ fontSize: '0.95rem', fontWeight: 700, color: '#FFFBEB' }}>
                  จัดการฉากและสถานที่ ({scenes.length}/{MAP_LIMITS.MAX_SCENES_PER_ROOM})
                </div>
                <div style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                  เตรียม NPC/มอนสเตอร์ประจำแต่ละฉากล่วงหน้า แล้วกดสลับฉากสดๆ ได้ทันที
                </div>
              </div>
            </div>
            <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
              <X size={16} />
            </button>
          </div>

          {/* แถบตัวเลือกพกปาร์ตี้ฮีโร่ + ปุ่มเปิดฟอร์มสร้างฉากใหม่ */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              flexWrap: 'wrap',
              padding: '8px 11px',
              borderRadius: 11,
              background: 'rgba(10, 12, 22, 0.72)',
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
                fontSize: '0.76rem',
                fontWeight: 700,
              }}
            >
              <span
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 5,
                  display: 'grid',
                  placeItems: 'center',
                  background: carryHeroes ? '#4ADE80' : 'rgba(255,255,255,0.08)',
                  border: `1.5px solid ${carryHeroes ? '#4ADE80' : 'rgba(255,255,255,0.22)'}`,
                  color: '#0D101B',
                }}
              >
                {carryHeroes && <Check size={12} strokeWidth={3} />}
              </span>
              <Users size={14} />
              <span>พกปาร์ตี้ฮีโร่ย้ายไปจุดทางเข้า (Spawn Point) อัตโนมัติ</span>
            </button>

            <button
              type="button"
              className={showCreateForm ? 'btn-ghost' : 'btn-gold'}
              disabled={reachedLimit}
              onClick={() => setShowCreateForm((v) => !v)}
              style={{
                padding: '6px 11px',
                fontSize: '0.75rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                opacity: reachedLimit ? 0.45 : 1,
              }}
            >
              <Plus size={14} />
              <span>{showCreateForm ? 'ซ่อนฟอร์มสร้าง' : 'สร้างฉากใหม่'}</span>
            </button>
          </div>

          {inCombat && (
            <div
              style={{
                padding: '8px 11px',
                borderRadius: 10,
                background: 'rgba(251, 146, 60, 0.14)',
                border: '1px solid rgba(251, 146, 60, 0.45)',
                color: '#FDBA74',
                fontSize: '0.74rem',
                display: 'flex',
                alignItems: 'center',
                gap: 7,
              }}
            >
              <Swords size={15} style={{ flexShrink: 0 }} />
              <span>
                กำลังอยู่ในฉากต่อสู้ — GM ยังกด <strong>แอบจัดฉาก</strong> อื่นล่วงหน้าได้ แต่ต้องกด <strong>จบศึก</strong> ก่อนฉายฉากใหม่ให้ผู้เล่น
              </span>
            </div>
          )}

          {/* ฟอร์มสร้างฉากใหม่ */}
          <AnimatePresence>
            {showCreateForm && (
              <motion.form
                onSubmit={handleCreateSubmit}
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                style={{
                  overflow: 'hidden',
                  display: 'grid',
                  gap: 10,
                  padding: '11px 12px',
                  borderRadius: 12,
                  background: 'rgba(14, 18, 32, 0.88)',
                  border: '1.5px solid rgba(242, 198, 121, 0.42)',
                }}
              >
                <div style={{ fontSize: '0.78rem', fontWeight: 700, color: 'var(--gold)', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <Sparkles size={14} /> สร้างสถานที่ใหม่ (เปิดเข้าโหมดแอบจัดฉากให้ทันที)
                </div>

                <input
                  className="input-cozy"
                  placeholder="ชื่อสถานที่ เช่น กิลด์นักผจญภัย, ถ้ำกอบลินชั้น 1..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  maxLength={60}
                  style={{ padding: '8px 11px', fontSize: '0.83rem' }}
                />

                {/* ปุ่มลัดชื่อสถานที่ RPG ยอดฮิต */}
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                  {QUICK_LOCATIONS.map((loc) => (
                    <button
                      key={loc.name}
                      type="button"
                      className="btn-ghost"
                      onClick={() => applyQuickLocation(loc)}
                      style={{ padding: '3px 8px', fontSize: '0.68rem', color: '#E2E8F0' }}
                    >
                      + {loc.name}
                    </button>
                  ))}
                </div>

                {/* เลือกธีมบรรยากาศ 6 แบบ */}
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))', gap: 5 }}>
                  {MAP_PRESETS.map((preset) => {
                    const selected = newPresetId === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => setNewPresetId(preset.id)}
                        style={{
                          padding: '6px 8px',
                          borderRadius: 9,
                          cursor: 'pointer',
                          textAlign: 'left',
                          fontSize: '0.72rem',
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

                {/* เลือกไอคอนสถานที่แทนอิโมจิ (แสดงบรรทัดบนสุดตรงกลางเหนือชื่อสถานที่) */}
                <div style={{ display: 'grid', gap: 5 }}>
                  <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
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
                            padding: '4px 9px',
                            fontSize: '0.7rem',
                            fontWeight: 700,
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            color: selected ? '#FFFBEB' : 'var(--text-muted)',
                            borderColor: selected ? ic.defaultColor : `${ic.defaultColor}3D`,
                            background: selected ? `${ic.defaultColor}28` : 'rgba(10, 12, 22, 0.52)',
                          }}
                        >
                          <SceneLocationIcon iconId={ic.id} size={13} color={ic.defaultColor} />
                          <span>{ic.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* เลือกขนาดตารางเริ่มต้น */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    ขนาดกระดานเริ่มต้น: <strong className="font-display" style={{ color: '#FFFBEB' }}>{newCols}×{newRows}</strong>
                  </span>
                  <div style={{ display: 'flex', gap: 4 }}>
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
                            fontSize: '0.7rem',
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

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setShowCreateForm(false)}
                    style={{ padding: '7px 12px', fontSize: '0.76rem' }}
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="btn-gold"
                    style={{ padding: '7px 14px', fontSize: '0.78rem', fontWeight: 800 }}
                  >
                    สร้างและเข้าจัดฉากนี้
                  </button>
                </div>
              </motion.form>
            )}
          </AnimatePresence>

          {/* รายการฉากทั้งหมดในห้อง */}
          <div style={{ display: 'grid', gap: 8 }}>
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
                      ? 'linear-gradient(135deg, rgba(16, 40, 34, 0.85), rgba(14, 17, 28, 0.92))'
                      : isViewing
                        ? 'linear-gradient(135deg, rgba(32, 20, 52, 0.88), rgba(14, 17, 28, 0.92))'
                        : 'rgba(12, 14, 24, 0.8)',
                    border: `1.5px solid ${
                      isActive
                        ? 'rgba(74, 222, 128, 0.58)'
                        : isViewing
                          ? 'rgba(192, 132, 252, 0.65)'
                          : 'rgba(255, 255, 255, 0.1)'
                    }`,
                    display: 'grid',
                    gap: 8,
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, flexWrap: 'wrap' }}>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn-ghost"
                          title="คลิกเพื่อเปลี่ยนไอคอนสถานที่ของฉากนี้"
                          onClick={() =>
                            setEditingIconSceneId((cur) => (cur === scene.sceneId ? '' : scene.sceneId))
                          }
                          style={{
                            width: 28,
                            height: 28,
                            padding: 0,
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

                        <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#FFFBEB' }}>
                          {scene.name}
                        </span>

                        {isActive && (
                          <span
                            className="badge-pill"
                            style={{
                              padding: '1px 7px',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              color: '#4ADE80',
                              borderColor: '#4ADE80',
                              background: 'rgba(74, 222, 128, 0.16)',
                            }}
                          >
                            ● กำลังฉายให้ทุกคน
                          </span>
                        )}

                        {isViewing && !isActive && (
                          <span
                            className="badge-pill"
                            style={{
                              padding: '1px 7px',
                              fontSize: '0.64rem',
                              fontWeight: 800,
                              color: '#E9D5FF',
                              borderColor: '#C084FC',
                              background: 'rgba(192, 132, 252, 0.22)',
                            }}
                          >
                            👁️ GM กำลังแอบจัดฉาก
                          </span>
                        )}
                      </div>

                      {editingIconSceneId === scene.sceneId && (
                        <div
                          style={{
                            display: 'flex',
                            flexWrap: 'wrap',
                            gap: 4,
                            marginTop: 6,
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
                                  fontSize: '0.67rem',
                                  fontWeight: 700,
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 4,
                                  color: activeIcon ? '#FFFBEB' : 'var(--text-muted)',
                                  borderColor: activeIcon ? ic.defaultColor : `${ic.defaultColor}33`,
                                  background: activeIcon ? `${ic.defaultColor}28` : 'transparent',
                                }}
                              >
                                <SceneLocationIcon iconId={ic.id} size={12} color={ic.defaultColor} />
                                <span>{ic.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', marginTop: 4, fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        <span className="font-display">{scene.cols}×{scene.rows}</span>
                        <span>ฮีโร่ {scene.heroCount}</span>
                        <span>NPC {scene.npcCount}</span>
                        <span>มอนสเตอร์ {scene.monsterCount}</span>
                        {scene.portalCount > 0 && (
                          <span style={{ color: '#38BDF8', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <DoorOpen size={11} /> {scene.portalCount} ประตู
                          </span>
                        )}
                        {scene.hasBackground && (
                          <span style={{ color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <ImageIcon size={11} /> มีภาพฉาก
                          </span>
                        )}
                        {scene.fogEnabled && (
                          <span style={{ color: '#C084FC', display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <CloudFog size={11} /> หมอก
                          </span>
                        )}
                      </div>
                    </div>

                    {/* ปุ่มควบคุมของแต่ละฉาก */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' }}>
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
                            fontSize: '0.72rem',
                            fontWeight: 700,
                            color: isActive ? '#6EE7B7' : '#E9D5FF',
                            borderColor: isActive ? 'rgba(110, 231, 183, 0.45)' : 'rgba(192, 132, 252, 0.45)',
                            background: isActive ? 'rgba(110, 231, 183, 0.12)' : 'rgba(192, 132, 252, 0.14)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <Eye size={13} />
                          <span>{isActive ? 'กลับดูฉากหลัก' : 'แอบจัดฉาก'}</span>
                        </button>
                      )}

                      {!isActive && (
                        <>
                          <button
                            type="button"
                            className="btn-ghost"
                            disabled={inCombat}
                            title="คัตเปลี่ยนธรรมดาแบบไว (~1.2 วิ) สำหรับเดินทางข้ามแมพที่เชื่อมกัน"
                            onClick={() => {
                              socketActions.activateScene(roomCode, scene.sceneId, carryHeroes, 'quick_cut');
                              onClose();
                            }}
                            style={{
                              padding: '5px 9px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              color: '#E2E8F0',
                              borderColor: 'rgba(148, 163, 184, 0.5)',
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
                              fontSize: '0.73rem',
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
                            title="เปลี่ยนฉากด้วยคัตซีนวาร์ปตราประทับภารกิจโทนเขียว (5 วิ)"
                            onClick={() => {
                              socketActions.activateScene(roomCode, scene.sceneId, carryHeroes, 'seal_warp');
                              onClose();
                            }}
                            style={{
                              padding: '5px 10px',
                              fontSize: '0.73rem',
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
                        <button
                          type="button"
                          className="btn-ghost"
                          title="ลองเล่นคัตซีนวาร์ปตราประทับ (เห็นเฉพาะจอ GM)"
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
                              if (cur?.id === previewId) {
                                useMapStore.getState().clearSceneTransition();
                              }
                            }, 6450);
                            onClose();
                          }}
                          style={{
                            padding: '5px 9px',
                            fontSize: '0.71rem',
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
                      )}

                      {isActive && (
                        <button
                          type="button"
                          className="btn-ghost"
                          title="ลองเล่นคัตเปลี่ยนธรรมดา (เห็นเฉพาะจอ GM)"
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
                              if (cur?.id === previewId) {
                                useMapStore.getState().clearSceneTransition();
                              }
                            }, 1260);
                            onClose();
                          }}
                          style={{
                            padding: '5px 9px',
                            fontSize: '0.71rem',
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
                      )}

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
                              padding: '5px 8px',
                              fontSize: '0.7rem',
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
                            onClick={() => setConfirmDeleteId(scene.sceneId)}
                            title="ลบฉากนี้"
                            style={{ padding: '5px 7px', color: '#FDA4AF' }}
                          >
                            <Trash2 size={14} />
                          </button>
                        )
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
}