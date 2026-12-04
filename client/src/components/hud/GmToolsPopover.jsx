import { motion, AnimatePresence } from 'framer-motion';
import {
  Crown,
  Swords,
  ShieldCheck,
  ShieldOff,
  Tent,
  Plus,
  X,
  Megaphone,
  Map as MapIcon,
  Paintbrush,
  Layers,
  Wand2,
  ScrollText,
  Package,
  Gem,
} from 'lucide-react';

export default function GmToolsPopover({
  isOpen,
  onToggle,
  onClose,
  combatPhase,
  gmBypass,
  onToggleBypass,
  onStartCombat,
  onRestParty,
  onOpenRollRequest,
  onOpenSceneManager,
  onOpenMapSettings,
  onToggleMapBrush,
  onOpenTokenForge,
  onOpenNarratorDialogue,
  onOpenMasterBag,
  onOpenItemForge,
  sceneCount = 1,
  presetCount = 0,
  itemTemplateCount = 0,
  isPrepMode = false,
  isMapBrushActive = false,
  hasActiveRollPrompt = false,
  quickSpawns = [],
  onQuickSpawn,
}) {
  return (
    <>
      <button
        type="button"
        className={isOpen ? 'btn-gold hud-icon-btn' : 'btn-ghost hud-icon-btn'}
        onClick={onToggle}
        title={gmBypass ? 'เครื่องมือ GM (กำลังเปิด Bypass)' : 'เครื่องมือ GM'}
        style={{
          position: 'relative',
          borderColor: !isOpen && gmBypass ? '#FB923C' : !isOpen && (isMapBrushActive || isPrepMode) ? '#C084FC' : undefined,
          background: !isOpen && gmBypass ? 'rgba(251, 146, 60, 0.2)' : !isOpen && (isMapBrushActive || isPrepMode) ? 'rgba(192, 132, 252, 0.2)' : undefined,
          color: isOpen ? '#191510' : gmBypass ? '#FDBA74' : (isMapBrushActive || isPrepMode) ? '#E9D5FF' : 'var(--gold)',
        }}
      >
        <Crown size={15} />
        <span className="hide-mobile" style={{ fontSize: '0.76rem', fontWeight: 700 }}>
          GM
        </span>
        {(gmBypass || isMapBrushActive || isPrepMode) && !isOpen && (
          <span
            style={{
              position: 'absolute',
              top: 3,
              right: 3,
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: gmBypass ? '#FB923C' : '#C084FC',
            }}
          />
        )}
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass-panel hud-interactive"
            style={{
              position: 'fixed',
              right: 12,
              top: 'calc(54px + var(--safe-top))',
              width: 'min(292px, calc(100vw - 24px))',
              maxHeight: 'calc(100dvh - 76px)',
              overflowY: 'auto',
              padding: 13,
              zIndex: 48,
              pointerEvents: 'auto',
              display: 'grid',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--gold)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Crown size={15} /> เครื่องมือ Game Master
              </span>
              <button type="button" className="btn-ghost" onClick={onClose} style={{ padding: 5 }}>
                <X size={15} />
              </button>
            </div>

            {/* ปุ่มจัดการหลายฉาก */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenSceneManager?.();
              }}
              style={{
                padding: '8px 10px',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                color: '#E0F2FE',
                borderColor: 'rgba(56, 189, 248, 0.55)',
                background: 'rgba(56, 189, 248, 0.16)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Layers size={15} color="#38BDF8" />
                <span>จัดการฉาก & สถานที่</span>
              </span>
              <span
                className="badge-pill font-display"
                style={{
                  padding: '1px 7px',
                  fontSize: '0.67rem',
                  color: '#7DD3FC',
                  borderColor: 'rgba(56, 189, 248, 0.45)',
                }}
              >
                {sceneCount} ฉาก
              </span>
            </button>

            {/* ปุ่มโรงหลอมมอนสเตอร์/NPC & คลังแม่แบบ */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenTokenForge?.();
              }}
              style={{
                padding: '8px 10px',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                color: '#FFE4E6',
                borderColor: 'rgba(251, 113, 133, 0.55)',
                background: 'rgba(251, 113, 133, 0.16)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <Wand2 size={15} color="#FB7185" />
                <span>โรงหลอม & คลังโทเคน</span>
              </span>
              <span
                className="badge-pill font-display"
                style={{
                  padding: '1px 7px',
                  fontSize: '0.67rem',
                  color: '#FDA4AF',
                  borderColor: 'rgba(251, 113, 133, 0.45)',
                }}
              >
                {presetCount} แบบ
              </span>
            </button>

            {/* ชุดเครื่องมือกระเป๋า & คลังแม่แบบไอเทม (Inventory & Economy) */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onOpenMasterBag?.();
                }}
                style={{
                  padding: '7px 6px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: '#FEF08A',
                  borderColor: 'rgba(250, 204, 21, 0.5)',
                  background: 'rgba(250, 204, 21, 0.14)',
                }}
              >
                <Package size={14} color="#FACC15" />
                <span>กระเป๋าปาร์ตี้</span>
              </button>

              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onOpenItemForge?.();
                }}
                style={{
                  padding: '7px 6px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: '#A7F3D0',
                  borderColor: 'rgba(52, 211, 153, 0.48)',
                  background: 'rgba(52, 211, 153, 0.14)',
                }}
              >
                <Gem size={14} color="#34D399" />
                <span>คลังไอเทม ({itemTemplateCount})</span>
              </button>
            </div>

            {/* ชุดเครื่องมือแผนที่: พื้นหลัง/แสง + พู่กันกำแพง/ประตู */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onOpenMapSettings?.();
                }}
                style={{
                  padding: '7px 6px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: '#FDE68A',
                  borderColor: 'rgba(242, 198, 121, 0.5)',
                  background: 'rgba(242, 198, 121, 0.12)',
                }}
              >
                <MapIcon size={14} color="var(--gold)" />
                <span>ฉาก & แสง</span>
              </button>

              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onToggleMapBrush?.();
                }}
                style={{
                  padding: '7px 6px',
                  fontSize: '0.72rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: isMapBrushActive ? '#FFFBEB' : '#E9D5FF',
                  borderColor: isMapBrushActive ? '#C084FC' : 'rgba(192, 132, 252, 0.45)',
                  background: isMapBrushActive ? 'rgba(192, 132, 252, 0.3)' : 'rgba(192, 132, 252, 0.12)',
                }}
              >
                <Paintbrush size={14} color="#C084FC" />
                <span>{isMapBrushActive ? 'ปิดพู่กัน' : 'พู่กัน & ประตู'}</span>
              </button>
            </div>

            {/* ปุ่มเปิดกล่องบรรยายเนื้อเรื่อง (Visual Novel Narrator) */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenNarratorDialogue?.();
              }}
              style={{
                padding: '7px 10px',
                fontSize: '0.77rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: '#FEF3C7',
                borderColor: 'rgba(242, 198, 121, 0.42)',
                background: 'rgba(242, 198, 121, 0.1)',
              }}
            >
              <ScrollText size={14} color="var(--gold)" />
              <span>เปิดกล่องบรรยาย / บทสนทนา</span>
            </button>

            {/* ปุ่มเรียกทอยลูกเต๋า */}
            <button
              type="button"
              className="btn-gold"
              onClick={() => {
                onClose();
                onOpenRollRequest?.();
              }}
              style={{
                padding: '8px 10px',
                fontSize: '0.79rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                background: 'linear-gradient(135deg, #38BDF8, #C084FC)',
                color: '#0D101B',
              }}
            >
              <Megaphone size={15} />
              <span>{hasActiveRollPrompt ? 'สร้างคำขอทอยใหม่' : 'เรียกทอยลูกเต๋า (Skill Check)'}</span>
            </button>

            {combatPhase === 'idle' && (
              <button
                type="button"
                className="btn-gold"
                disabled={isPrepMode}
                title={isPrepMode ? 'กรุณากลับไปฉากหลักหรือฉายฉากนี้ก่อนเริ่มการต่อสู้' : 'เปิดเฟสทอย Initiative บนฉากหลัก'}
                onClick={() => {
                  onStartCombat();
                  onClose();
                }}
                style={{
                  padding: '8px 10px',
                  fontSize: '0.79rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  opacity: isPrepMode ? 0.42 : 1,
                }}
              >
                <Swords size={15} />
                <span>{isPrepMode ? 'กลับฉากหลักก่อนเริ่มศึก' : 'เริ่มฉากต่อสู้ (Initiative)'}</span>
              </button>
            )}

            <button
              type="button"
              className="btn-ghost"
              onClick={onToggleBypass}
              style={{
                padding: '7px 10px',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderColor: gmBypass ? '#FB923C' : 'rgba(110, 231, 183, 0.45)',
                background: gmBypass ? 'rgba(251, 146, 60, 0.2)' : 'rgba(110, 231, 183, 0.1)',
                color: gmBypass ? '#FDBA74' : '#6EE7B7',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {gmBypass ? <ShieldOff size={14} /> : <ShieldCheck size={14} />}
                {gmBypass ? 'โหมด Bypass (จัดฉาก)' : 'โหมดกติกาจริง'}
              </span>
              <span style={{ fontSize: '0.67rem', opacity: 0.85 }}>สลับ</span>
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onRestParty();
                onClose();
              }}
              style={{
                padding: '7px 10px',
                fontSize: '0.76rem',
                color: '#6EE7B7',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Tent size={14} /> ตั้งแคมป์พักผ่อน (ฟื้นเต็ม)
            </button>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 8, display: 'grid', gap: 6 }}>
              <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                เสกด่วนลงฉากนี้{isPrepMode ? ' (โหมดเตรียมฉาก)' : ''}
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {quickSpawns.map((preset) => (
                  <button
                    key={preset.role}
                    type="button"
                    className="btn-ghost"
                    onClick={() => onQuickSpawn(preset)}
                    style={{
                      padding: '6px 8px',
                      fontSize: '0.74rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                    }}
                  >
                    <Plus size={13} color={preset.color} />
                    <span>{preset.icon} {preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}