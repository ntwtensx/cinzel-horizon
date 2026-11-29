import { useRef, useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  LocateFixed,
  Copy,
  Check,
  Crown,
  Flame,
} from 'lucide-react';
import { BOARD_CONFIG } from '@shared/gameRules.js';
import { useRoomStore } from './store/useRoomStore.js';
import { useMapStore } from './store/useMapStore.js';
import { useSocketSync, socketActions } from './hooks/useSocketSync.js';
import BattleCanvas from './components/map/BattleCanvas.jsx';
import LobbyModal from './components/ui/LobbyModal.jsx';

const QUICK_SPAWNS = [
  { label: 'ฮีโร่', role: 'hero', icon: '🧙', color: '#A78BFA', hp: 24, ac: 14, speedFt: 30 },
  { label: 'มอนสเตอร์', role: 'monster', icon: '🐉', color: '#FB7185', hp: 32, ac: 15, speedFt: 30 },
  { label: 'ชาวบ้าน', role: 'npc', icon: '🧺', color: '#6EE7B7', hp: 10, ac: 10, speedFt: 30 },
];

export default function App() {
  useSocketSync();

  const stageRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const room = useRoomStore((s) => s.room);
  const players = useRoomStore((s) => s.players);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const map = useMapStore((s) => s.map);
  const tokens = useMapStore((s) => s.tokens);

  if (!room) {
    return <LobbyModal />;
  }

  const selectedToken = tokens.find((t) => t.id === selectedTokenId);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleQuickSpawn = (preset) => {
    const col = Math.floor(2 + Math.random() * 8);
    const row = Math.floor(2 + Math.random() * 6);
    socketActions.addToken({
      roomCode: room.code,
      token: {
        name: `${preset.label} #${tokens.length + 1}`,
        role: preset.role,
        icon: preset.icon,
        color: preset.color,
        hp: preset.hp,
        maxHp: preset.hp,
        ac: preset.ac,
        speedFt: preset.speedFt,
        col,
        row,
      },
    });
  };

  const handleResetCamera = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const boardW = (map?.cols || BOARD_CONFIG.DEFAULT_COLS) * BOARD_CONFIG.TILE_SIZE;
    const boardH = (map?.rows || BOARD_CONFIG.DEFAULT_ROWS) * BOARD_CONFIG.TILE_SIZE;
    stage.scale({ x: 1, y: 1 });
    stage.position({
      x: Math.round((window.innerWidth - boardW) / 2),
      y: Math.round((window.innerHeight - boardH) / 2),
    });
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <BattleCanvas stageRef={stageRef} />

      {/* แผงควบคุมลอยเหนือกระดาน */}
      <div className="hud-layer">
        {/* แถวบน: ข้อมูลห้อง + ปุ่มเสกตัวละครด่วน */}
        <div className="hud-row">
          <div
            className="glass-panel hud-interactive"
            style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 14 }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Flame size={19} color="var(--gold)" />
              <span className="font-display" style={{ color: 'var(--gold)', fontWeight: 700 }}>
                CINZEL HORIZON
              </span>
            </div>

            <button
              className="badge-pill btn-ghost"
              onClick={handleCopyCode}
              title="คัดลอกรหัสห้องให้เพื่อน"
              style={{ color: 'var(--gold)' }}
            >
              <span className="font-display">{room.code}</span>
              {copied ? <Check size={13} /> : <Copy size={13} />}
            </button>

            <div className="badge-pill" title="ผู้เล่นที่อยู่ในห้องตอนนี้">
              <Users size={14} color="var(--heal)" />
              <span>{players.length}</span>
              <span style={{ color: 'var(--text-muted)', marginLeft: 2 }}>
                {players.map((p) => p.playerName).join(', ')}
              </span>
              {players.some((p) => p.isGM) && <Crown size={13} color="var(--gold)" />}
            </div>
          </div>

          <div
            className="glass-panel hud-interactive"
            style={{ padding: '8px 10px', display: 'flex', alignItems: 'center', gap: 8 }}
          >
            {QUICK_SPAWNS.map((preset) => (
              <button
                key={preset.role}
                className="btn-ghost"
                onClick={() => handleQuickSpawn(preset)}
                style={{
                  padding: '7px 11px',
                  fontSize: '0.82rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                }}
              >
                <Plus size={14} color={preset.color} />
                {preset.icon} {preset.label}
              </button>
            ))}

            <button
              className="btn-ghost"
              onClick={handleResetCamera}
              title="จัดกึ่งกลางกระดาน"
              style={{ padding: '7px 10px' }}
            >
              <LocateFixed size={16} color="var(--gold)" />
            </button>
          </div>
        </div>

        {/* แถวล่าง: แถบข้อมูลตัวละครที่เลือก + คำแนะนำการควบคุม */}
        <div className="hud-row" style={{ alignItems: 'flex-end' }}>
          <div
            className="glass-panel"
            style={{ padding: '8px 14px', fontSize: '0.78rem', color: 'var(--text-muted)' }}
          >
            ลากตัวละคร = วัดระยะเดิน 5e · ลากพื้นหลัง = เลื่อนกล้อง · สกรอลล์ = ซูม · คลิกขวา = ปักหมุดแสง
          </div>

          {selectedToken && (
            <div
              className="glass-panel hud-interactive"
              style={{
                padding: '10px 16px',
                display: 'flex',
                alignItems: 'center',
                gap: 14,
              }}
            >
              <span style={{ fontSize: '1.4rem' }}>{selectedToken.icon}</span>
              <div>
                <div style={{ fontWeight: 600, fontSize: '0.94rem' }}>{selectedToken.name}</div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                  HP {selectedToken.hp}/{selectedToken.maxHp} · AC {selectedToken.ac} · เดิน{' '}
                  {selectedToken.speedFt} ft · ช่อง ({selectedToken.col}, {selectedToken.row})
                </div>
              </div>
              <button
                className="btn-ghost"
                onClick={() =>
                  socketActions.deleteToken({
                    roomCode: room.code,
                    tokenId: selectedToken.id,
                  })
                }
                title="ลบตัวละครออกจากแมพ"
                style={{ padding: '7px 10px', color: 'var(--danger)' }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}