import { useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Sparkles, Shield, Shuffle } from 'lucide-react';
import { useRoomStore } from '../../store/useRoomStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

function randomRoomCode() {
  const words = ['EMBER', 'RUNE', 'MOON', 'TAVERN', 'DUSK'];
  const word = words[Math.floor(Math.random() * words.length)];
  const num = Math.floor(10 + Math.random() * 89);
  return `${word}${num}`;
}

export default function LobbyModal() {
  const [playerName, setPlayerName] = useState('');
  const [roomCode, setRoomCode] = useState('TAVERN01');
  const [isGM, setIsGM] = useState(false);

  const isConnected = useRoomStore((s) => s.isConnected);
  const error = useRoomStore((s) => s.error);

  const handleSubmit = (e) => {
    e.preventDefault();
    socketActions.joinRoom({
      roomCode: roomCode.trim().toUpperCase(),
      playerName: playerName.trim() || 'นักผจญภัยนิรนาม',
      isGM,
    });
  };

  return (
    <div
      style={{
        height: '100%',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{ duration: 0.35 }}
        className="glass-panel"
        style={{ width: '100%', maxWidth: 430, padding: 30 }}
      >
        {/* ส่วนหัวแบรนด์ */}
        <div style={{ textAlign: 'center', marginBottom: 24 }}>
          <div
            style={{
              width: 54,
              height: 54,
              borderRadius: 16,
              margin: '0 auto 12px',
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(242, 198, 121, 0.12)',
              border: '1px solid rgba(242, 198, 121, 0.35)',
              color: 'var(--gold)',
            }}
          >
            <Flame size={28} />
          </div>
          <h1
            className="font-display"
            style={{ fontSize: '1.75rem', color: 'var(--gold)', marginBottom: 6 }}
          >
            CINZEL HORIZON
          </h1>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)' }}>
            โต๊ะผจญภัย DnD 5e เรียลไทม์ใต้แสงเทียน
          </p>
        </div>

        <form onSubmit={handleSubmit} style={{ display: 'grid', gap: 14 }}>
          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              ชื่อผู้เล่น / นามแฝง
            </label>
            <input
              className="input-cozy"
              placeholder="เช่น ลูคัส, นานะ..."
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              maxLength={24}
              required
            />
          </div>

          <div>
            <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
              รหัสห้องผจญภัย (พิมพ์รหัสใหม่เพื่อสร้างห้องทันที)
            </label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input
                className="input-cozy font-display"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={14}
                required
              />
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setRoomCode(randomRoomCode())}
                title="สุ่มรหัสห้องใหม่"
                style={{ padding: '0 13px', display: 'grid', placeItems: 'center' }}
              >
                <Shuffle size={17} />
              </button>
            </div>
          </div>

          {/* สวิตช์เลือกบทบาท GM */}
          <label
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '10px 14px',
              borderRadius: 12,
              background: 'rgba(255,255,255,0.03)',
              border: '1px solid var(--border-subtle)',
              cursor: 'pointer',
              fontSize: '0.88rem',
            }}
          >
            <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Shield size={16} color="var(--arcane)" />
              เข้าห้องในฐานะ Game Master (GM)
            </span>
            <input
              type="checkbox"
              checked={isGM}
              onChange={(e) => setIsGM(e.target.checked)}
              style={{ accentColor: '#F2C679', width: 16, height: 16 }}
            />
          </label>

          {error && (
            <div
              style={{
                padding: '9px 12px',
                borderRadius: 10,
                background: 'rgba(251, 113, 133, 0.14)',
                border: '1px solid rgba(251, 113, 133, 0.4)',
                color: '#FDA4AF',
                fontSize: '0.84rem',
              }}
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            className="btn-gold"
            disabled={!isConnected}
            style={{
              padding: '13px 16px',
              marginTop: 4,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              opacity: isConnected ? 1 : 0.6,
            }}
          >
            <Sparkles size={18} />
            {isConnected ? 'เปิดกระดานเข้าสู่ห้อง' : 'กำลังเชื่อมต่อเซิร์ฟเวอร์...'}
          </button>
        </form>
      </motion.div>
    </div>
  );
}