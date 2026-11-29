import { useEffect, useRef, useState } from 'react';
import {
  Users,
  Plus,
  Trash2,
  LocateFixed,
  Copy,
  Check,
  Crown,
  Flame,
  LogOut,
} from 'lucide-react';
import { BOARD_CONFIG } from '@shared/gameRules.js';
import { useAuthStore } from './store/useAuthStore.js';
import { useRoomStore } from './store/useRoomStore.js';
import { useMapStore } from './store/useMapStore.js';
import { useSocketSync, socketActions } from './hooks/useSocketSync.js';
import BattleCanvas from './components/map/BattleCanvas.jsx';
import CharacterLogin from './components/auth/CharacterLogin.jsx';
import CharacterDock from './components/character/CharacterDock.jsx';

const GM_QUICK_SPAWNS = [
  { label: 'มอนสเตอร์', role: 'monster', icon: '🐉', color: '#FB7185', hp: 24, ac: 13, speedFt: 6 },
  { label: 'ชาวบ้าน', role: 'npc', icon: '🏮', color: '#6EE7B7', hp: 10, ac: 10, speedFt: 5 },
];

export default function App() {
  useSocketSync();

  const stageRef = useRef(null);
  const [copied, setCopied] = useState(false);

  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const isConnected = useRoomStore((s) => s.isConnected);
  const room = useRoomStore((s) => s.room);
  const players = useRoomStore((s) => s.players);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);

  const map = useMapStore((s) => s.map);
  const tokens = useMapStore((s) => s.tokens);

  // เชื่อมเข้าห้องกระดานอัตโนมัติทันทีที่ปลดล็อกตัวละครหรือเข้าโหมด GM
  useEffect(() => {
    if (!session || !isConnected) return;
    if (room?.code === session.roomCode) return;

    const playerName =
      session.mode === 'gm'
        ? 'Game Master'
        : session.character?.blueprint?.nameTh || 'นักผจญภัย';

    socketActions.joinRoom({
      roomCode: session.roomCode,
      playerName,
      isGM: session.mode === 'gm',
    });
  }, [session, isConnected, room?.code]);

  if (!session) {
    return <CharacterLogin />;
  }

  if (!room) {
    return (
      <div style={{ height: '100%', display: 'grid', placeItems: 'center', color: 'var(--gold)' }}>
        <div className="glass-panel" style={{ padding: '20px 28px', textAlign: 'center' }}>
          <Flame size={26} style={{ marginBottom: 8 }} />
          <div>กำลังเปิดโต๊ะผจญภัย {session.roomCode}...</div>
        </div>
      </div>
    );
  }

  const isGM = session.mode === 'gm';
  const selectedToken = tokens.find((t) => t.id === selectedTokenId);

  const handleCopyCode = () => {
    navigator.clipboard.writeText(room.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const handleQuickSpawn = (preset) => {
    const col = Math.floor(3 + Math.random() * 8);
    const row = Math.floor(3 + Math.random() * 6);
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

  const handleLogout = () => {
    logout();
    useRoomStore.getState().leaveRoom();
    useMapStore.getState().resetMap();
  };

  return (
    <div style={{ width: '100%', height: '100%', position: 'relative' }}>
      <BattleCanvas stageRef={stageRef} />

      <div className="hud-layer">
        {/* แถวบน: ข้อมูลโต๊ะ + เครื่องมือ GM + ปุ่มสลับตัวละคร */}
        <div className="hud-row">
          <div
            className="glass-panel hud-interactive"
            style={{ padding: '10px 16px', display: 'flex', alignItems: 'center', gap: 12 }}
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
              title="คัดลอกรหัสโต๊ะให้เพื่อน"
              style={{ color: 'var(--gold)' }}
            >
              <span className="font-display">{room.code}</span>
              {copied ? <Check size={13} /> : <Copy size={13} />}
            </button>

            <div className="badge-pill">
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
            {isGM &&
              GM_QUICK_SPAWNS.map((preset) => (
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

            <button
              className="btn-ghost"
              onClick={handleLogout}
              title="สลับตัวละคร / ออกไปหน้าล็อกอิน"
              style={{ padding: '7px 10px', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.78rem' }}
            >
              <LogOut size={15} /> สลับตัว
            </button>
          </div>
        </div>

        {/* แถวล่าง: แผงตัวละครผู้เล่น (ซ้าย) + ข้อมูล Token ที่เลือก (ขวา) */}
        <div className="hud-row" style={{ alignItems: 'flex-end' }}>
          {session.mode === 'player' ? (
            <CharacterDock character={session.character} />
          ) : (
            <div
              className="glass-panel"
              style={{ padding: '8px 14px', fontSize: '0.78rem', color: 'var(--gold)' }}
            >
              👑 โหมด Game Master · กดปุ่มมุมขวาบนเพื่อเสกมอนสเตอร์/ชาวบ้าน หรือคลิกขวาปักหมุดบนแมพ
            </div>
          )}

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
              {isGM && (
                <button
                  className="btn-ghost"
                  onClick={() =>
                    socketActions.deleteToken({
                      roomCode: room.code,
                      tokenId: selectedToken.id,
                    })
                  }
                  title="ลบตัวละครออกจากแมพ (GM)"
                  style={{ padding: '7px 10px', color: 'var(--danger)' }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}