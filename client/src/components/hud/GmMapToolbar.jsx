import { useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BrickWall,
  Eraser,
  CloudFog,
  Sun,
  Eye,
  EyeOff,
  Trash2,
  X,
  Paintbrush,
} from 'lucide-react';
import { useMapStore } from '../../store/useMapStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

const BRUSH_TOOLS = [
  { id: 'wall_add', label: 'วาดกำแพง', icon: BrickWall, color: '#F87171', bg: 'rgba(248, 113, 113, 0.2)' },
  { id: 'wall_remove', label: 'ลบกำแพง', icon: Eraser, color: '#FACC15', bg: 'rgba(250, 204, 21, 0.18)' },
  { id: 'fog_hide', label: 'ปิดหมอก', icon: CloudFog, color: '#C084FC', bg: 'rgba(192, 132, 252, 0.22)' },
  { id: 'fog_reveal', label: 'เปิดหมอก', icon: Sun, color: '#4ADE80', bg: 'rgba(74, 222, 128, 0.2)' },
];

export default function GmMapToolbar({ roomCode, map }) {
  const mapToolMode = useMapStore((s) => s.mapToolMode);
  const setMapToolMode = useMapStore((s) => s.setMapToolMode);

  const active = mapToolMode !== 'none';

  useEffect(() => {
    if (!active) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') setMapToolMode('none');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [active, setMapToolMode]);

  const activeTool = BRUSH_TOOLS.find((t) => t.id === mapToolMode) || BRUSH_TOOLS[0];
  const wallCount = map?.blockedTiles?.length || 0;
  const fogCount = map?.fogTiles?.length || 0;
  const fogEnabled = Boolean(map?.fogEnabled);

  return (
    <AnimatePresence>
      {active && (
        <motion.div
          initial={{ opacity: 0, y: 14, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.97 }}
          transition={{ duration: 0.16 }}
          className="glass-panel hud-interactive"
          style={{
            alignSelf: 'center',
            padding: '8px 10px',
            display: 'grid',
            gap: 7,
            maxWidth: '100%',
            borderColor: activeTool.color,
            boxShadow: `0 8px 28px rgba(0, 0, 0, 0.55), 0 0 18px ${activeTool.bg}`,
            pointerEvents: 'auto',
          }}
        >
          {/* แถวบน: สถานะพู่กัน + จำนวนช่อง + ปุ่มจบโหมดพู่กัน */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
              <span
                className="badge-pill"
                style={{
                  padding: '2px 8px',
                  fontSize: '0.69rem',
                  fontWeight: 800,
                  color: activeTool.color,
                  borderColor: activeTool.color,
                  background: activeTool.bg,
                }}
              >
                <Paintbrush size={11} /> โหมดพู่กัน GM
              </span>
              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                แตะ/ลากบนกระดานเพื่อวาด · กำแพง {wallCount} · หมอก {fogCount}
              </span>
            </div>

            <button
              type="button"
              className="btn-gold"
              onClick={() => setMapToolMode('none')}
              style={{
                padding: '4px 10px',
                fontSize: '0.72rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
              }}
            >
              <X size={13} /> เสร็จสิ้น
            </button>
          </div>

          {/* แถวกลาง: ปุ่มสลับ 4 พู่กัน */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, alignItems: 'center' }}>
            {BRUSH_TOOLS.map((tool) => {
              const Icon = tool.icon;
              const isSelected = mapToolMode === tool.id;
              return (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => setMapToolMode(tool.id)}
                  className="btn-ghost"
                  style={{
                    padding: '6px 9px',
                    fontSize: '0.74rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    color: isSelected ? '#FFFBEB' : tool.color,
                    borderColor: isSelected ? tool.color : 'rgba(255, 255, 255, 0.14)',
                    background: isSelected ? tool.bg : 'rgba(12, 14, 24, 0.72)',
                    boxShadow: isSelected ? `0 0 12px ${tool.bg}` : 'none',
                  }}
                >
                  <Icon size={14} color={tool.color} />
                  <span>{tool.label}</span>
                </button>
              );
            })}

            {/* เส้นคั่นบางๆ + ปุ่มลัดจัดการทั้งฉาก */}
            <div
              aria-hidden="true"
              className="hide-mobile"
              style={{ width: 1, height: 22, background: 'rgba(255,255,255,0.14)', margin: '0 2px' }}
            />

            <button
              type="button"
              className="btn-ghost"
              onClick={() =>
                socketActions.updateMapConfig({
                  roomCode,
                  fogEnabled: !fogEnabled,
                })
              }
              style={{
                padding: '5px 8px',
                fontSize: '0.71rem',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                gap: 4,
                color: fogEnabled ? '#E9D5FF' : 'var(--text-muted)',
                borderColor: fogEnabled ? '#C084FC' : 'var(--border-subtle)',
                background: fogEnabled ? 'rgba(192, 132, 252, 0.18)' : 'transparent',
              }}
              title="เปิดหรือปิดการแสดงผลหมอกบังตาทั้งหมด"
            >
              {fogEnabled ? <Eye size={13} /> : <EyeOff size={13} />}
              <span>{fogEnabled ? 'หมอก: เปิด' : 'หมอก: ปิด'}</span>
            </button>

            <button
              type="button"
              className="btn-ghost"
              onClick={() => socketActions.fillMapFog(roomCode)}
              style={{ padding: '5px 8px', fontSize: '0.71rem', color: '#D8B4FE' }}
              title="ปูหมอกบังตาคลุมเต็มทั้งกระดาน"
            >
              ปูหมอกทั้งฉาก
            </button>

            {fogCount > 0 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => socketActions.clearMapFog(roomCode, false)}
                style={{ padding: '5px 8px', fontSize: '0.71rem', color: '#4ADE80' }}
                title="เปิดหมอกให้สว่างหมดทุกช่อง"
              >
                ล้างหมอก
              </button>
            )}

            {wallCount > 0 && (
              <button
                type="button"
                className="btn-ghost"
                onClick={() => socketActions.clearMapWalls(roomCode)}
                style={{
                  padding: '5px 8px',
                  fontSize: '0.71rem',
                  color: '#FDA4AF',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                }}
                title="ลบช่องกำแพงทั้งหมดบนฉาก"
              >
                <Trash2 size={12} /> ล้างกำแพง
              </button>
            )}
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}