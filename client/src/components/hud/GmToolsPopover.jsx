import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Backpack,
  Crown,
  Flame,
  Gem,
  Image as ImageIcon,
  Layers,
  Map as MapIcon,
  Megaphone,
  Paintbrush,
  ScrollText,
  ShieldCheck,
  ShieldOff,
  Swords,
  Tent,
  User,
  Wand2,
  X,
} from 'lucide-react';

function QuickSpawnIcon({ role, color }) {
  if (role === 'monster') {
    return <Flame size={14} color={color || '#FB7185'} />;
  }
  return <User size={14} color={color || '#6EE7B7'} />;
}

export default function GmToolsPopover({
  isOpen,
  onToggle,
  onClose,
  combatPhase,
  pvpMode = 'coop',
  onChangePvpMode,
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
  onOpenHandoutManager,
  hasActiveHandout = false,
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
        title={gmBypass ? 'เครื่องมือจัดการ โหมดจัดฉาก' : 'เครื่องมือจัดการ'}
        style={{
          position: 'relative',
          borderColor:
            !isOpen && gmBypass
              ? '#FB923C'
              : !isOpen && (isMapBrushActive || isPrepMode)
                ? '#C084FC'
                : undefined,
          background:
            !isOpen && gmBypass
              ? 'rgba(251, 146, 60, 0.2)'
              : !isOpen && (isMapBrushActive || isPrepMode)
                ? 'rgba(192, 132, 252, 0.2)'
                : undefined,
          color: isOpen
            ? '#191510'
            : gmBypass
              ? '#FDBA74'
              : isMapBrushActive || isPrepMode
                ? '#E9D5FF'
                : 'var(--gold)',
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
              top: 4,
              right: 4,
              width: 6,
              height: 6,
              borderRadius: '50%',
              background: gmBypass ? '#FB923C' : '#C084FC',
            }}
          />
        )}
      </button>

      {typeof document !== 'undefined' &&
        createPortal(
          <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.96 }}
            transition={{ duration: 0.16 }}
            className="glass-panel hud-interactive hud-top-popover"
            style={{
              position: 'fixed',
              right: 'calc(12px + var(--safe-right))',
              top: 'calc(54px + var(--safe-top))',
              width: 'min(296px, calc(100vw - 24px))',
              maxHeight: 'calc(100dvh - 76px - var(--safe-bottom))',
              overflowY: 'auto',
              padding: 13,
              zIndex: 48,
              pointerEvents: 'auto',
              display: 'grid',
              gap: 8,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <span
                style={{
                  fontSize: '0.84rem',
                  fontWeight: 700,
                  color: 'var(--gold)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Crown size={15} /> เครื่องมือจัดการ
              </span>
              <button
                type="button"
                className="btn-ghost"
                onClick={onClose}
                aria-label="ปิดหน้าต่าง"
                style={{
                  width: 30,
                  height: 30,
                  padding: 0,
                  display: 'grid',
                  placeItems: 'center',
                }}
              >
                <X size={15} />
              </button>
            </div>

            {/* ฉากและสถานที่ */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenSceneManager?.();
              }}
              style={{
                minHeight: 38,
                padding: '8px 10px',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                color: '#E0F2FE',
                borderColor: 'rgba(56, 189, 248, 0.48)',
                background: 'rgba(56, 189, 248, 0.14)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Layers size={15} color="#38BDF8" />
                <span>ฉากและสถานที่</span>
              </span>
              <span
                className="badge-pill font-display"
                style={{
                  padding: '2px 8px',
                  fontSize: '0.68rem',
                  color: '#7DD3FC',
                  borderColor: 'rgba(56, 189, 248, 0.42)',
                }}
              >
                {sceneCount} ฉาก
              </span>
            </button>

            {/* คลังโทเคน */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenTokenForge?.();
              }}
              style={{
                minHeight: 38,
                padding: '8px 10px',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                color: '#FFE4E6',
                borderColor: 'rgba(251, 113, 133, 0.48)',
                background: 'rgba(251, 113, 133, 0.14)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}>
                <Wand2 size={15} color="#FB7185" />
                <span>โรงหลอมโทเคน</span>
              </span>
              <span
                className="badge-pill font-display"
                style={{
                  padding: '2px 8px',
                  fontSize: '0.68rem',
                  color: '#FDA4AF',
                  borderColor: 'rgba(251, 113, 133, 0.42)',
                }}
              >
                {presetCount} แบบ
              </span>
            </button>

            {/* กระเป๋าปาร์ตี้ & คลังแม่แบบไอเทม */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onOpenMasterBag?.();
                }}
                style={{
                  minHeight: 36,
                  padding: '7px 8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                  color: '#FEF3C7',
                  borderColor: 'rgba(196, 146, 98, 0.56)',
                  background: 'rgba(110, 68, 38, 0.42)',
                }}
              >
                <Backpack size={14} color="#F5D08A" />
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
                  minHeight: 36,
                  padding: '7px 8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: '#A7F3D0',
                  borderColor: 'rgba(52, 211, 153, 0.45)',
                  background: 'rgba(52, 211, 153, 0.13)',
                }}
              >
                <Gem size={14} color="#34D399" />
                <span>คลังไอเทม {itemTemplateCount}</span>
              </button>
            </div>

            {/* พื้นหลังและแสง & พู่กันและประตู */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onOpenMapSettings?.();
                }}
                style={{
                  minHeight: 36,
                  padding: '7px 8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: '#FDE68A',
                  borderColor: 'rgba(242, 198, 121, 0.45)',
                  background: 'rgba(242, 198, 121, 0.11)',
                }}
              >
                <MapIcon size={14} color="var(--gold)" />
                <span>ฉากและแสง</span>
              </button>

              <button
                type="button"
                className="btn-ghost"
                onClick={() => {
                  onClose();
                  onToggleMapBrush?.();
                }}
                style={{
                  minHeight: 36,
                  padding: '7px 8px',
                  fontSize: '0.74rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 5,
                  color: isMapBrushActive ? '#FFFBEB' : '#E9D5FF',
                  borderColor: isMapBrushActive ? '#C084FC' : 'rgba(192, 132, 252, 0.42)',
                  background: isMapBrushActive ? 'rgba(192, 132, 252, 0.28)' : 'rgba(192, 132, 252, 0.11)',
                }}
              >
                <Paintbrush size={14} color="#C084FC" />
                <span>{isMapBrushActive ? 'ปิดพู่กัน' : 'พู่กันและประตู'}</span>
              </button>
            </div>

            {/* กล่องบทสนทนา */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenNarratorDialogue?.();
              }}
              style={{
                minHeight: 36,
                padding: '7px 10px',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                color: '#FEF3C7',
                borderColor: 'rgba(242, 198, 121, 0.38)',
                background: 'rgba(242, 198, 121, 0.09)',
              }}
            >
              <ScrollText size={14} color="var(--gold)" />
              <span>กล่องบทสนทนา</span>
            </button>

            {/* ฉายภาพเอกสาร / สิ่งของให้ผู้เล่นดู */}
            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onClose();
                onOpenHandoutManager?.();
              }}
              style={{
                minHeight: 36,
                padding: '7px 10px',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                color: hasActiveHandout ? '#A7F3D0' : '#FDE68A',
                borderColor: hasActiveHandout
                  ? 'rgba(74, 222, 128, 0.65)'
                  : 'rgba(230, 207, 160, 0.44)',
                background: hasActiveHandout
                  ? 'rgba(16, 48, 36, 0.45)'
                  : 'rgba(230, 207, 160, 0.11)',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                <ImageIcon size={14} color={hasActiveHandout ? "#4ADE80" : "#E6CFA0"} />
                <span>ฉายภาพ / เอกสาร</span>
              </span>
              {hasActiveHandout && (
                <span
                  className="badge-pill"
                  style={{
                    padding: '1px 7px',
                    fontSize: '0.63rem',
                    color: '#4ADE80',
                    borderColor: '#4ADE80',
                    background: 'rgba(74, 222, 128, 0.16)',
                  }}
                >
                  กำลังฉาย
                </span>
              )}
            </button>

            {/* เรียกทอยลูกเต๋า */}
            <button
              type="button"
              className="btn-gold"
              onClick={() => {
                onClose();
                onOpenRollRequest?.();
              }}
              style={{
                minHeight: 38,
                padding: '8px 10px',
                fontSize: '0.78rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
                background: 'linear-gradient(135deg, #7DD3FC, #C4B5FD)',
                color: '#0D101B',
              }}
            >
              <Megaphone size={15} />
              <span>{hasActiveRollPrompt ? 'สร้างคำขอทอยใหม่' : 'เรียกทอยลูกเต๋า'}</span>
            </button>

            {combatPhase === 'idle' && (
              <button
                type="button"
                className="btn-gold"
                disabled={isPrepMode}
                title={isPrepMode ? 'กลับไปฉากหลักก่อนเริ่มการต่อสู้' : 'เริ่มการต่อสู้'}
                onClick={() => {
                  onStartCombat();
                  onClose();
                }}
                style={{
                  minHeight: 38,
                  padding: '8px 10px',
                  fontSize: '0.78rem',
                  fontWeight: 700,
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 6,
                }}
              >
                <Swords size={15} />
                <span>{isPrepMode ? 'กลับฉากหลักก่อนเริ่มศึก' : 'เริ่มการต่อสู้'}</span>
              </button>
            )}

            {/* สลับโหมดการต่อสู้: ปกติ Co-op / ดวลเดี่ยว FFA / แบ่งทีม */}
            <div
              style={{
                display: 'grid',
                gap: 5,
                padding: '7px 8px',
                borderRadius: 10,
                background: 'rgba(15, 20, 34, 0.72)',
                border:
                  pvpMode !== 'coop'
                    ? '1px solid rgba(244, 63, 94, 0.5)'
                    : '1px solid rgba(255, 255, 255, 0.1)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.68rem', fontWeight: 700, color: pvpMode !== 'coop' ? '#FDA4AF' : 'var(--text-muted)' }}>
                <span>โหมดการต่อสู้ (PVP)</span>
                <span>
                  {pvpMode === 'ffa' ? 'ดวลเดี่ยว' : pvpMode === 'team' ? 'แบ่งทีม' : 'ปกติ'}
                </span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4 }}>
                {[
                  { id: 'coop', label: 'ปกติ', color: '#6EE7B7' },
                  { id: 'ffa', label: 'FFA', color: '#FB7185' },
                  { id: 'team', label: 'แบ่งทีม', color: '#38BDF8' },
                ].map((opt) => {
                  const active = pvpMode === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      className="btn-ghost"
                      onClick={() => onChangePvpMode?.(opt.id)}
                      style={{
                        minHeight: 30,
                        padding: '3px 6px',
                        fontSize: '0.71rem',
                        fontWeight: 700,
                        color: active ? '#FFFBEB' : 'var(--text-muted)',
                        borderColor: active ? opt.color : `${opt.color}44`,
                        background: active ? `${opt.color}2E` : 'rgba(10, 12, 22, 0.5)',
                      }}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              className="btn-ghost"
              onClick={onToggleBypass}
              style={{
                minHeight: 36,
                padding: '7px 10px',
                fontSize: '0.76rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                borderColor: gmBypass ? '#FB923C' : 'rgba(110, 231, 183, 0.42)',
                background: gmBypass ? 'rgba(251, 146, 60, 0.18)' : 'rgba(110, 231, 183, 0.09)',
                color: gmBypass ? '#FDBA74' : '#6EE7B7',
              }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                {gmBypass ? <ShieldOff size={14} /> : <ShieldCheck size={14} />}
                <span>{gmBypass ? 'โหมดจัดฉาก' : 'โหมดกติกาจริง'}</span>
              </span>
              <span style={{ fontSize: '0.68rem', opacity: 0.82 }}>สลับ</span>
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => {
                onRestParty();
                onClose();
              }}
              style={{
                minHeight: 36,
                padding: '7px 10px',
                fontSize: '0.76rem',
                fontWeight: 600,
                color: '#6EE7B7',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 6,
              }}
            >
              <Tent size={14} /> พักผ่อนฟื้นเต็ม
            </button>

            <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 9, display: 'grid', gap: 6 }}>
              <span style={{ fontSize: '0.71rem', color: 'var(--text-muted)' }}>
                {isPrepMode ? 'เสกด่วนในฉากเตรียม' : 'เสกด่วนลงฉาก'}
              </span>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {quickSpawns.map((preset) => (
                  <button
                    key={preset.role}
                    type="button"
                    className="btn-ghost"
                    onClick={() => onQuickSpawn(preset)}
                    style={{
                      minHeight: 36,
                      padding: '6px 8px',
                      fontSize: '0.75rem',
                      fontWeight: 600,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 6,
                    }}
                  >
                    <QuickSpawnIcon role={preset.role} color={preset.color} />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>,
          document.body
        )}
    </>
  );
}