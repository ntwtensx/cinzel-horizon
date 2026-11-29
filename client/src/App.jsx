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
  ZoomIn,
  ZoomOut,
  X,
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
  const [playersOpen, setPlayersOpen] = useState(false);

  const session = useAuthStore((s) => s.session);
  const logout = useAuthStore((s) => s.logout);

  const isConnected = useRoomStore((s) => s.isConnected);
  const room = useRoomStore((s) => s.room);
  const players = useRoomStore((s) => s.players);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const selectToken = useRoomStore((s) => s.selectToken);

  const map = useMapStore((s) => s.map);
  const tokens = useMapStore((s) => s.tokens);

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
      <div className="auth-page" style={{ color: 'var(--gold)' }}>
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
    navigator.clipboard?.writeText(room.code);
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

  const handleZoomBy = (factor) => {
    const stage = stageRef.current;
    if (!stage) return;
    const oldScale = stage.scaleX();
    const newScale = Math.max(0.38, Math.min(2.2, oldScale * factor));
    const center = { x: stage.width() / 2, y: stage.height() / 2 };
    const pointTo = {
      x: (center.x - stage.x()) / oldScale,
      y: (center.y - stage.y()) / oldScale,
    };
    stage.scale({ x: newScale, y: newScale });
    stage.position({
      x: center.x - pointTo.x * newScale,
      y: center.y - pointTo.y * newScale,
    });
  };

  const handleResetCamera = () => {
    const stage = stageRef.current;
    if (!stage) return;
    const isMobile = window.innerWidth <= 640;
    const targetScale = isMobile ? 0.68 : 1;
    const boardW = (map?.cols || BOARD_CONFIG.DEFAULT_COLS) * BOARD_CONFIG.TILE_SIZE;
    const boardH = (map?.rows || BOARD_CONFIG.DEFAULT_ROWS) * BOARD_CONFIG.TILE_SIZE;
    stage.scale({ x: targetScale, y: targetScale });
    stage.position({
      x: Math.round((stage.width() - boardW * targetScale) / 2),
      y: Math.round((stage.height() - boardH * targetScale) / 2),
    });
  };

  const handleLogout = () => {
    logout();
    useRoomStore.getState().leaveRoom();
    useMapStore.getState().resetMap();
  };

  return (
    <div className="canvas-shell">
      <BattleCanvas stageRef={stageRef} />

      <div className="hud-layer">
        {/* แถวบน: ข้อมูลห้อง + ปุ่มควบคุมกล้อง & GM */}
        <div className="hud-row">
          <div style={{ position: 'relative' }}>
            <div className="glass-panel hud-interactive hud-bar-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <Flame size={18} color="var(--gold)" />
                <span className="font-display hide-mobile" style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.92rem' }}>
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

              <button
                className="badge-pill btn-ghost"
                onClick={() => setPlayersOpen(!playersOpen)}
                title="ดูรายชื่อผู้เล่นในห้อง"
              >
                <Users size={14} color="var(--heal)" />
                <span>{players.length}</span>
                <span className="hide-mobile" style={{ color: 'var(--text-muted)' }}>
                  {players.map((p) => p.playerName).join(', ')}
                </span>
                {players.some((p) => p.isGM) && <Crown size={13} color="var(--gold)" />}
              </button>
            </div>

            {playersOpen && (
              <div
                className="glass-panel hud-interactive"
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  minWidth: 210,
                  padding: '10px 12px',
                  zIndex: 30,
                }}
              >
                <div style={{ fontSize: '0.75rem', color: 'var(--gold)', marginBottom: 6 }}>
                  ผู้เล่นออนไลน์ ({players.length})
                </div>
                <div style={{ display: 'grid', gap: 5 }}>
                  {players.map((p) => (
                    <div key={p.socketId} style={{ fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 6 }}>
                      <span>{p.isGM ? '👑' : '🕯️'}</span>
                      <span>{p.playerName}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="glass-panel hud-interactive hud-bar-card">
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              {isGM &&
                GM_QUICK_SPAWNS.map((preset) => (
                  <button
                    key={preset.role}
                    className="btn-ghost hud-icon-btn"
                    onClick={() => handleQuickSpawn(preset)}
                    title={`เสก${preset.label}`}
                  >
                    <Plus size={14} color={preset.color} />
                    <span>{preset.icon}</span>
                    <span className="hide-mobile">{preset.label}</span>
                  </button>
                ))}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <button className="btn-ghost hud-icon-btn" onClick={() => handleZoomBy(0.85)} title="ซูมออก">
                <ZoomOut size={15} />
              </button>
              <button className="btn-ghost hud-icon-btn" onClick={() => handleZoomBy(1.18)} title="ซูมเข้า">
                <ZoomIn size={15} />
              </button>
              <button className="btn-ghost hud-icon-btn" onClick={handleResetCamera} title="จัดกึ่งกลางกระดาน">
                <LocateFixed size={15} color="var(--gold)" />
              </button>
              <button
                className="btn-ghost hud-icon-btn"
                onClick={handleLogout}
                title="สลับตัวละคร"
                style={{ color: 'var(--text-muted)' }}
              >
                <LogOut size={15} />
                <span className="hide-mobile">สลับตัว</span>
              </button>
            </div>
          </div>
        </div>

        {/* แถวล่าง: การ์ดตัวละครผู้เล่น + การ์ด Token ที่เลือก (ซ้อนสวยไม่ทับกันบนมือถือ) */}
        <div className="hud-bottom-row">
          {session.mode === 'player' ? (
            <CharacterDock character={session.character} />
          ) : (
            <div
              className="glass-panel"
              style={{ padding: '8px 12px', fontSize: '0.76rem', color: 'var(--gold)' }}
            >
              👑 โหมด GM · แตะ 2 ครั้งบนพื้นว่างเพื่อปักหมุดแสง
            </div>
          )}

          {selectedToken && (
            <div
              className="glass-panel hud-interactive"
              style={{
                padding: '9px 12px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                <span style={{ fontSize: '1.35rem', flexShrink: 0 }}>{selectedToken.icon}</span>
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontWeight: 600, fontSize: '0.9rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {selectedToken.name}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                    HP {selectedToken.hp}/{selectedToken.maxHp} · AC {selectedToken.ac} · {selectedToken.speedFt} ft
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                {isGM && (
                  <button
                    className="btn-ghost hud-icon-btn"
                    onClick={() =>
                      socketActions.deleteToken({
                        roomCode: room.code,
                        tokenId: selectedToken.id,
                      })
                    }
                    title="ลบออกจากแมพ (GM)"
                    style={{ color: 'var(--danger)' }}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
                <button
                  className="btn-ghost hud-icon-btn"
                  onClick={() => selectToken(null)}
                  title="ปิดแถบข้อมูล"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}