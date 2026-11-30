import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Lock, Sparkles, KeyRound, Crown, RotateCcw, ArrowLeft } from 'lucide-react';
import { characterApi } from '../../services/api.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import CharacterCreationModal from '../character/CharacterCreationModal.jsx';
import CharacterAvatar from '../character/CharacterAvatar.jsx';

export default function CharacterLogin() {
  const loginAsPlayer = useAuthStore((s) => s.loginAsPlayer);
  const loginAsGm = useAuthStore((s) => s.loginAsGm);

  const [roster, setRoster] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState('');
  const [roomCode, setRoomCode] = useState('HORIZON01');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [creationBlueprint, setCreationBlueprint] = useState(null);

  const [gmPanelOpen, setGmPanelOpen] = useState(false);
  const [gmPasscode, setGmPasscode] = useState('');
  const [gmVerified, setGmVerified] = useState(false);
  const [gmNotice, setGmNotice] = useState('');

  const loadRoster = async () => {
    try {
      setLoading(true);
      const data = await characterApi.getRoster();
      setRoster(data.roster || []);
      if (!selectedId && data.roster?.length > 0) {
        setSelectedId(data.roster[0].id);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoster();
  }, []);

  const selectedChar = roster.find((c) => c.id === selectedId) || null;

  const handleContinuePlayer = async (e) => {
    e.preventDefault();
    if (!selectedChar) return;
    setError('');

    try {
      setBusy(true);
      if (!selectedChar.claimed) {
        const detail = await characterApi.getCharacter(selectedChar.id);
        setCreationBlueprint(detail.blueprint);
      } else {
        const res = await characterApi.loginCharacter(selectedChar.id, pin);
        loginAsPlayer(res.character, roomCode);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGmVerify = async (e) => {
    e.preventDefault();
    setError('');
    setGmNotice('');
    try {
      setBusy(true);
      await characterApi.verifyGm(gmPasscode);
      setGmVerified(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleGmResetCharacter = async (charId) => {
    setError('');
    setGmNotice('');
    try {
      setBusy(true);
      const res = await characterApi.resetCharacter(charId, {
        gmPasscode,
        mode: 'full_reset',
      });
      setGmNotice(res.message);
      await loadRoster();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-page">
      <motion.div
        initial={{ opacity: 0, y: 14, scale: 0.98 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="glass-panel auth-card"
      >
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setGmPanelOpen(!gmPanelOpen);
            setError('');
            setGmNotice('');
          }}
          style={{
            position: 'absolute',
            top: 14,
            right: 14,
            padding: '7px 10px',
            fontSize: '0.78rem',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            color: gmPanelOpen ? 'var(--gold)' : 'var(--text-muted)',
          }}
        >
          {gmPanelOpen ? <ArrowLeft size={14} /> : <KeyRound size={14} />}
          {gmPanelOpen ? 'ผู้เล่น' : 'GM'}
        </button>

        <div style={{ textAlign: 'center', marginBottom: 20 }}>
          <div
            style={{
              width: 50,
              height: 50,
              borderRadius: 15,
              margin: '0 auto 10px',
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(242, 198, 121, 0.12)',
              border: '1px solid rgba(242, 198, 121, 0.35)',
              color: 'var(--gold)',
            }}
          >
            <Flame size={25} />
          </div>
          <h1
            className="font-display"
            style={{ fontSize: 'clamp(1.35rem, 5vw, 1.65rem)', color: 'var(--gold)' }}
          >
            CINZEL HORIZON
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
            {gmPanelOpen ? 'หอทะเบียน Game Master' : 'เลือกตัวละครในทะเบียนเพื่อเข้าสู่การผจญภัย'}
          </p>
        </div>

        {!gmPanelOpen ? (
          <form onSubmit={handleContinuePlayer} style={{ display: 'grid', gap: 14 }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                รายชื่อตัวละครในทะเบียน
              </label>
              <select
                className="input-cozy"
                value={selectedId}
                disabled={loading}
                onChange={(e) => {
                  setSelectedId(e.target.value);
                  setPin('');
                  setError('');
                }}
                style={{ cursor: 'pointer' }}
              >
                {loading && <option value="">กำลังโหลดทะเบียนตัวละคร...</option>}
                {roster.map((c) => (
                  <option key={c.id} value={c.id} style={{ background: '#12141E', color: '#F5EFE6' }}>
                    {c.icon} {c.nameTh} ({c.name}) — {c.claimed ? '🔒 ล็อกแล้ว' : '🟢 ว่าง'}
                  </option>
                ))}
              </select>
            </div>

            {selectedChar && (
              <div
                style={{
                  padding: 12,
                  borderRadius: 14,
                  background: `linear-gradient(135deg, ${(selectedChar.palette?.[0] || selectedChar.color)}24 0%, rgba(12, 14, 22, 0.82) 70%)`,
                  border: `1.5px solid ${(selectedChar.palette?.[1] || selectedChar.color)}66`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <CharacterAvatar
                  src={selectedChar.avatar}
                  icon={selectedChar.icon}
                  alt={selectedChar.nameTh}
                  palette={selectedChar.palette}
                  size={54}
                  glow
                />

                <div style={{ flex: 1, minWidth: 0 }}>
                  <div
                    style={{
                      fontWeight: 700,
                      fontSize: '0.96rem',
                      color: selectedChar.color,
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {selectedChar.nameTh}
                  </div>
                  <div
                    style={{
                      fontSize: '0.76rem',
                      color: 'var(--text-muted)',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    เผ่า{selectedChar.raceNameTh} · {selectedChar.className}
                  </div>
                  {selectedChar.palette?.length > 0 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 6 }}>
                      {selectedChar.palette.map((hex, i) => (
                        <span
                          key={`${hex}-${i}`}
                          title={hex}
                          style={{
                            width: 14,
                            height: 6,
                            borderRadius: 999,
                            background: hex,
                            border: '1px solid rgba(255,255,255,0.28)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                </div>

                <span
                  className="badge-pill"
                  style={{
                    fontSize: '0.72rem',
                    flexShrink: 0,
                    color: selectedChar.claimed ? '#FDA4AF' : '#6EE7B7',
                    borderColor: selectedChar.claimed ? 'rgba(251,113,133,0.4)' : 'rgba(110,231,183,0.4)',
                  }}
                >
                  {selectedChar.claimed ? '🔒 PIN' : '🟢 ว่าง'}
                </span>
              </div>
            )}

            {selectedChar?.claimed && (
              <div>
                <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                  รหัสผ่าน PIN 4 หลักของตัวละครนี้
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  className="input-cozy font-display"
                  placeholder="• • • •"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  style={{ textAlign: 'center', letterSpacing: '0.4em', fontSize: '1.15rem' }}
                  required
                />
              </div>
            )}

            <div>
              <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 5 }}>
                รหัสโต๊ะผจญภัย (เข้าห้องเดียวกันกับเพื่อน)
              </label>
              <input
                className="input-cozy font-display"
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                maxLength={14}
                required
              />
            </div>

            {error && (
              <div
                style={{
                  padding: '9px 12px',
                  borderRadius: 10,
                  background: 'rgba(251, 113, 133, 0.14)',
                  border: '1px solid rgba(251, 113, 133, 0.45)',
                  color: '#FDA4AF',
                  fontSize: '0.83rem',
                }}
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              className="btn-gold"
              disabled={busy || !selectedChar}
              style={{
                padding: '13px 16px',
                minHeight: 46,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 8,
              }}
            >
              {selectedChar?.claimed ? <Lock size={17} /> : <Sparkles size={17} />}
              {busy
                ? 'กำลังตรวจสอบ...'
                : selectedChar?.claimed
                  ? 'ปลดล็อกตัวละครเข้าสู่กระดาน'
                  : 'สร้างตัวละคร & ตั้งรหัส 4 หลัก'}
            </button>
          </form>
        ) : (
          <div style={{ display: 'grid', gap: 14 }}>
            {!gmVerified ? (
              <form onSubmit={handleGmVerify} style={{ display: 'grid', gap: 12 }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: 6 }}>
                    รหัสผ่าน Game Master (GM_PASSCODE)
                  </label>
                  <input
                    type="password"
                    className="input-cozy"
                    placeholder="กรอกรหัสผ่านแอดมิน..."
                    value={gmPasscode}
                    onChange={(e) => setGmPasscode(e.target.value)}
                    required
                  />
                </div>
                {error && <div style={{ color: '#FDA4AF', fontSize: '0.82rem' }}>{error}</div>}
                <button type="submit" className="btn-gold" disabled={busy} style={{ padding: '12px 16px', minHeight: 46 }}>
                  ยืนยันสิทธิ์แอดมิน
                </button>
              </form>
            ) : (
              <>
                <div>
                  <label style={{ display: 'block', fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: 5 }}>
                    รหัสโต๊ะที่จะเปิดในฐานะ GM
                  </label>
                  <input
                    className="input-cozy font-display"
                    value={roomCode}
                    onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                  />
                </div>

                <button
                  type="button"
                  className="btn-gold"
                  onClick={() => loginAsGm(roomCode, gmPasscode)}
                  style={{ padding: '12px 16px', minHeight: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  <Crown size={17} /> เข้าสู่กระดานในฐานะ GM
                </button>

                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                    ปลดล็อก / รีเซ็ตตัวละครกลับเป็นว่าง
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {roster.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          gap: 8,
                          padding: '7px 10px',
                          borderRadius: 10,
                          background: 'rgba(12,14,22,0.6)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                          <CharacterAvatar
                            src={c.avatar}
                            icon={c.icon}
                            alt={c.nameTh}
                            palette={c.palette}
                            size={28}
                          />
                          <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {c.nameTh}{' '}
                            <span style={{ color: c.claimed ? '#FDA4AF' : '#6EE7B7', fontSize: '0.74rem' }}>
                              ({c.claimed ? 'ล็อกแล้ว' : 'ว่าง'})
                            </span>
                          </span>
                        </div>
                        {c.claimed && (
                          <button
                            type="button"
                            className="btn-ghost"
                            disabled={busy}
                            onClick={() => handleGmResetCharacter(c.id)}
                            style={{ padding: '5px 9px', fontSize: '0.74rem', color: '#FDA4AF', display: 'flex', gap: 4, alignItems: 'center', flexShrink: 0 }}
                          >
                            <RotateCcw size={12} /> รีเซ็ต
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                  {gmNotice && <div style={{ color: '#6EE7B7', fontSize: '0.8rem', marginTop: 8 }}>{gmNotice}</div>}
                  {error && <div style={{ color: '#FDA4AF', fontSize: '0.8rem', marginTop: 8 }}>{error}</div>}
                </div>
              </>
            )}
          </div>
        )}
      </motion.div>

      {creationBlueprint && (
        <CharacterCreationModal
          blueprint={creationBlueprint}
          onClose={() => setCreationBlueprint(null)}
          onCreated={(character) => {
            setCreationBlueprint(null);
            loginAsPlayer(character, roomCode);
          }}
        />
      )}
    </div>
  );
}