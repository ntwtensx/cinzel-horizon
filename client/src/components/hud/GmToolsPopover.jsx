import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Backpack,
  Crown,
  Flame,
  Gem,
  Image as ImageIcon,
  Layers,
  Paintbrush,
  ScrollText,
  Sparkles,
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

function MenuDivider() {
  return (
    <div
      style={{
        height: 1,
        background: 'linear-gradient(90deg, transparent, rgba(255,255,255,0.16), transparent)',
        margin: '1px 0',
      }}
    />
  );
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
  onOpenSceneManager,
  onToggleMapBrush,
  onOpenTokenForge,
  onOpenNarratorDialogue,
  onOpenHandoutManager,
  hasActiveHandout = false,
  onOpenEventLibrary,
  eventTemplateCount = 0,
  hasActiveEventChoice = false,
  onOpenCrewpointStudio,
  crewpointCount = 0,
  onOpenMasterBag,
  onOpenItemForge,
  sceneCount = 1,
  presetCount = 0,
  itemTemplateCount = 0,
  isPrepMode = false,
  isMapBrushActive = false,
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
                  width: 'min(308px, calc(100vw - 24px))',
                  maxHeight: 'calc(100dvh - 76px - var(--safe-bottom))',
                  overflowY: 'auto',
                  padding: 13,
                  zIndex: 48,
                  pointerEvents: 'auto',
                  display: 'grid',
                  gap: 8,
                }}
              >
                {/* หัวหน้าต่าง */}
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
                      width: 28,
                      height: 28,
                      padding: 0,
                      display: 'grid',
                      placeItems: 'center',
                    }}
                  >
                    <X size={15} />
                  </button>
                </div>

                {/* หมวด 1: ฉากและสถานที่ (รวมฉากและแสง) // พู่กันและประตู */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onClose();
                      onOpenSceneManager?.();
                    }}
                    title="จัดการฉาก สถานที่ ภาพพื้นหลัง และแสงสว่าง"
                    style={{
                      minHeight: 38,
                      padding: '7px 8px',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      color: '#E0F2FE',
                      borderColor: 'rgba(56, 189, 248, 0.48)',
                      background: 'rgba(56, 189, 248, 0.14)',
                    }}
                  >
                    <Layers size={14} color="#38BDF8" style={{ flexShrink: 0 }} />
                    <span>ฉากและแสง ({sceneCount})</span>
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onClose();
                      onToggleMapBrush?.();
                    }}
                    style={{
                      minHeight: 38,
                      padding: '7px 8px',
                      fontSize: '0.73rem',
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
                    <Paintbrush size={14} color="#C084FC" style={{ flexShrink: 0 }} />
                    <span>{isMapBrushActive ? 'ปิดพู่กัน' : 'พู่กันและประตู'}</span>
                  </button>
                </div>

                <MenuDivider />

                {/* หมวด 2: คลังโทเคน // คลังไอเทม */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onClose();
                      onOpenTokenForge?.();
                    }}
                    style={{
                      minHeight: 38,
                      padding: '7px 8px',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      color: '#FFE4E6',
                      borderColor: 'rgba(251, 113, 133, 0.48)',
                      background: 'rgba(251, 113, 133, 0.14)',
                    }}
                  >
                    <Wand2 size={14} color="#FB7185" style={{ flexShrink: 0 }} />
                    <span>คลังโทเคน ({presetCount})</span>
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onClose();
                      onOpenItemForge?.();
                    }}
                    style={{
                      minHeight: 38,
                      padding: '7px 8px',
                      fontSize: '0.73rem',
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
                    <Gem size={14} color="#34D399" style={{ flexShrink: 0 }} />
                    <span>คลังไอเทม ({itemTemplateCount})</span>
                  </button>
                </div>

                <MenuDivider />

                {/* หมวด 3: กระเป๋าปาร์ตี้ */}
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    onClose();
                    onOpenMasterBag?.();
                  }}
                  style={{
                    minHeight: 38,
                    padding: '7px 10px',
                    fontSize: '0.76rem',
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
                  <Backpack size={15} color="#F5D08A" />
                  <span>กระเป๋าปาร์ตี้</span>
                </button>

                <MenuDivider />

                {/* หมวด 4: บทสนทนา // ฉายภาพ */}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onClose();
                      onOpenNarratorDialogue?.();
                    }}
                    style={{
                      minHeight: 38,
                      padding: '7px 8px',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      color: '#FEF3C7',
                      borderColor: 'rgba(242, 198, 121, 0.38)',
                      background: 'rgba(242, 198, 121, 0.09)',
                    }}
                  >
                    <ScrollText size={14} color="var(--gold)" style={{ flexShrink: 0 }} />
                    <span>บทสนทนา</span>
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onClose();
                      onOpenHandoutManager?.();
                    }}
                    style={{
                      minHeight: 38,
                      padding: '7px 8px',
                      fontSize: '0.73rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      color: hasActiveHandout ? '#A7F3D0' : '#FDE68A',
                      borderColor: hasActiveHandout
                        ? 'rgba(74, 222, 128, 0.65)'
                        : 'rgba(230, 207, 160, 0.44)',
                      background: hasActiveHandout
                        ? 'rgba(16, 48, 36, 0.45)'
                        : 'rgba(230, 207, 160, 0.11)',
                    }}
                  >
                    <ImageIcon size={14} color={hasActiveHandout ? '#4ADE80' : '#E6CFA0'} style={{ flexShrink: 0 }} />
                    <span>{hasActiveHandout ? 'กำลังฉายภาพ' : 'ฉายภาพ'}</span>
                  </button>
                </div>

                <MenuDivider />

                {/* Crewpoint Flow Studio (จุดประกายแสงโต้ตอบบนแผนที่) */}
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    onClose();
                    onOpenCrewpointStudio?.();
                  }}
                  style={{
                    minHeight: 40,
                    padding: '7px 10px',
                    fontSize: '0.76rem',
                    fontWeight: 800,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    color: '#FEF08A',
                    borderColor: 'rgba(250, 204, 21, 0.58)',
                    background: 'linear-gradient(135deg, rgba(250, 204, 21, 0.18), rgba(16, 20, 34, 0.85))',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={15} color="#FACC15" />
                    <span>Crewpoint Studio</span>
                  </span>
                  <span
                    className="badge-pill font-display"
                    style={{
                      padding: '1px 7px',
                      fontSize: '0.64rem',
                      color: '#FDE68A',
                      borderColor: 'rgba(250, 204, 21, 0.5)',
                    }}
                  >
                    {crewpointCount} จุดบนฉาก
                  </span>
                </button>

                {/* คลังอีเวนต์และตัวเลือก (Choice & Dice + Action Choice) */}
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    onClose();
                    onOpenEventLibrary?.();
                  }}
                  style={{
                    minHeight: 38,
                    padding: '7px 10px',
                    fontSize: '0.75rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 6,
                    color: hasActiveEventChoice ? '#BAE6FD' : '#E9D5FF',
                    borderColor: hasActiveEventChoice ? '#38BDF8' : 'rgba(192, 132, 252, 0.48)',
                    background: hasActiveEventChoice ? 'rgba(56, 189, 248, 0.18)' : 'rgba(192, 132, 252, 0.13)',
                  }}
                >
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                    <Sparkles size={14} color={hasActiveEventChoice ? '#38BDF8' : '#C084FC'} />
                    <span>คลังอีเวนต์และตัวเลือก</span>
                  </span>
                  <span
                    className="badge-pill font-display"
                    style={{
                      padding: '1px 7px',
                      fontSize: '0.64rem',
                      color: hasActiveEventChoice ? '#7DD3FC' : '#D8B4FE',
                      borderColor: hasActiveEventChoice ? '#38BDF8' : 'rgba(192, 132, 252, 0.45)',
                    }}
                  >
                    {hasActiveEventChoice ? 'กำลังเปิด' : `${eventTemplateCount} แบบ`}
                  </span>
                </button>

                <MenuDivider />

                {/* หมวด 5: เริ่มการต่อสู้ */}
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
                      fontWeight: 800,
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

                {/* โหมดการต่อสู้ (PVP) + สวิตช์จัดฉาก + พักผ่อน */}
                <div
                  style={{
                    display: 'grid',
                    gap: 6,
                    padding: '7px 8px',
                    borderRadius: 10,
                    background: 'rgba(15, 20, 34, 0.72)',
                    border:
                      pvpMode !== 'coop'
                        ? '1px solid rgba(244, 63, 94, 0.5)'
                        : '1px solid rgba(255, 255, 255, 0.1)',
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      fontSize: '0.68rem',
                      fontWeight: 700,
                      color: pvpMode !== 'coop' ? '#FDA4AF' : 'var(--text-muted)',
                    }}
                  >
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
                            minHeight: 28,
                            padding: '3px 6px',
                            fontSize: '0.7rem',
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

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={onToggleBypass}
                    style={{
                      minHeight: 34,
                      padding: '6px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                      borderColor: gmBypass ? '#FB923C' : 'rgba(110, 231, 183, 0.42)',
                      background: gmBypass ? 'rgba(251, 146, 60, 0.18)' : 'rgba(110, 231, 183, 0.09)',
                      color: gmBypass ? '#FDBA74' : '#6EE7B7',
                    }}
                  >
                    {gmBypass ? <ShieldOff size={13} /> : <ShieldCheck size={13} />}
                    <span>{gmBypass ? 'โหมดจัดฉาก' : 'กติกาจริง'}</span>
                  </button>

                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => {
                      onRestParty();
                      onClose();
                    }}
                    style={{
                      minHeight: 34,
                      padding: '6px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      color: '#6EE7B7',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: 5,
                    }}
                  >
                    <Tent size={13} /> พักผ่อนเต็ม
                  </button>
                </div>

                <MenuDivider />

                {/* เสกด่วน */}
                <div style={{ display: 'grid', gap: 6 }}>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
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
                          minHeight: 34,
                          padding: '6px 8px',
                          fontSize: '0.73rem',
                          fontWeight: 600,
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 5,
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
