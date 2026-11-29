import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Flame, Lock, Sparkles, KeyRound, Crown, RotateCcw, ArrowLeft } from 'lucide-react';
import { characterApi } from '../../services/api.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import CharacterCreationModal from '../character/CharacterCreationModal.jsx';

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

  // หน้าต่างสร้างตัวละครเมื่อเลือกตัวที่ยังว่าง
  const [creationBlueprint, setCreationBlueprint] = useState(null);

  // ประตูแอดมิน (GM)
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
    <div style={{ height: '100%', display: 'grid', placeItems: 'center', padding: 20 }}>
      <motion.div
        initial={{ opacity: 0, y: 16, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        className="glass-panel"
        style={{ width: '100%', maxWidth: 460, padding: 28, position: 'relative' }}
      >
        {/* ปุ่มประตู GM มุมขวาบน */}
        <button
          type="button"
          className="btn-ghost"
          onClick={() => {
            setGmPanelOpen(!gmPanelOpen);
            setError('');
            setGmNotice('');
          }}
          title="ประตู Game Master"
          style={{
            position: 'absolute',
            top: 16,
            right: 16,
            padding: '6px 10px',
            fontSize: '0.76rem',
            display: 'flex',
            alignItems: 'center',
            gap: 5,
            color: gmPanelOpen ? 'var(--gold)' : 'var(--text-muted)',
          }}
        >
          {gmPanelOpen ? <ArrowLeft size={14} /> : <KeyRound size={14} />}
          {gmPanelOpen ? 'กลับหน้าผู้เล่น' : 'GM'}
        </button>

        {/* โลโก้ Cinzel Horizon */}
        <div style={{ textAlign: 'center', marginBottom: 22 }}>
          <div
            style={{
              width: 52,
              height: 52,
              borderRadius: 15,
              margin: '0 auto 10px',
              display: 'grid',
              placeItems: 'center',
              background: 'rgba(242, 198, 121, 0.12)',
              border: '1px solid rgba(242, 198, 121, 0.35)',
              color: 'var(--gold)',
            }}
          >
            <Flame size={26} />
          </div>
          <h1 className="font-display" style={{ fontSize: '1.65rem', color: 'var(--gold)' }}>
            CINZEL HORIZON
          </h1>
          <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginTop: 4 }}>
            {gmPanelOpen ? 'หอทะเบียน Game Master' : 'เลือกตัวละครในทะเบียนเพื่อเข้าสู่การผจญภัย'}
          </p>
        </div>

        {/* โหมดผู้เล่น: Dropdown รายชื่อตัวละครในทะเบียน */}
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
                    {c.icon} {c.nameTh} ({c.name}) — {c.claimed ? '🔒 มีเจ้าของแล้ว' : '🟢 ว่าง'}
                  </option>
                ))}
              </select>
            </div>

            {/* การ์ดพรีวิวตัวละครที่เลือกจาก Dropdown */}
            {selectedChar && (
              <div
                style={{
                  padding: 13,
                  borderRadius: 13,
                  background: 'rgba(12, 14, 22, 0.65)',
                  border: `1px solid ${selectedChar.color}55`,
                  display: 'flex',
                  alignItems: 'center',
                  gap: 12,
                }}
              >
                <div
                  style={{
                    width: 46,
                    height: 46,
                    borderRadius: 12,
                    display: 'grid',
                    placeItems: 'center',
                    fontSize: '1.5rem',
                    border: `1.5px solid ${selectedChar.color}`,
                    background: `${selectedChar.color}16`,
                  }}
                >
                  {selectedChar.icon}
                </div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: selectedChar.color }}>
                    {selectedChar.nameTh}{' '}
                    <span className="font-display" style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      {selectedChar.name}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    เผ่า{selectedChar.raceNameTh} · {selectedChar.className} ({selectedChar.title})
                  </div>
                </div>
                <span
                  className="badge-pill"
                  style={{
                    fontSize: '0.72rem',
                    color: selectedChar.claimed ? '#FDA4AF' : '#6EE7B7',
                    borderColor: selectedChar.claimed ? 'rgba(251,113,133,0.4)' : 'rgba(110,231,183,0.4)',
                  }}
                >
                  {selectedChar.claimed ? '🔒 ล็อก PIN' : '🟢 ว่าง'}
                </span>
              </div>
            )}

            {/* ช่องกรอก PIN 4 หลัก (ปรากฏเฉพาะตัวละครที่มีเจ้าของแล้ว) */}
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

            {/* ช่องรหัสห้องกระดาน (กรอกไว้ให้แล้ว เปลี่ยนได้เมื่อนัดเล่นห้องอื่น) */}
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
                  : 'เปิดหน้าสร้างตัวละคร & ตั้งรหัส 4 หลัก'}
            </button>
          </form>
        ) : (
          /* โหมด GM: ยืนยันรหัสเพื่อเข้าโต๊ะหรือรีเซ็ตตัวละคร */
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
                <button type="submit" className="btn-gold" disabled={busy} style={{ padding: '12px 16px' }}>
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
                  style={{ padding: '12px 16px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}
                >
                  <Crown size={17} /> เข้าสู่กระดานในฐานะ Game Master
                </button>

                <div style={{ borderTop: '1px solid var(--border-subtle)', paddingTop: 12 }}>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: 8 }}>
                    ปลดล็อก / รีเซ็ตตัวละคร (กรณีผู้เล่นลืมรหัส PIN หรือจัดสเตตัสใหม่)
                  </div>
                  <div style={{ display: 'grid', gap: 6 }}>
                    {roster.map((c) => (
                      <div
                        key={c.id}
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          padding: '7px 10px',
                          borderRadius: 10,
                          background: 'rgba(12,14,22,0.6)',
                          fontSize: '0.82rem',
                        }}
                      >
                        <span>
                          {c.icon} {c.nameTh}{' '}
                          <span style={{ color: c.claimed ? '#FDA4AF' : '#6EE7B7', fontSize: '0.74rem' }}>
                            ({c.claimed ? 'ถูกล็อกแล้ว' : 'ว่าง'})
                          </span>
                        </span>
                        {c.claimed && (
                          <button
                            type="button"
                            className="btn-ghost"
                            disabled={busy}
                            onClick={() => handleGmResetCharacter(c.id)}
                            style={{ padding: '4px 9px', fontSize: '0.74rem', color: '#FDA4AF', display: 'flex', gap: 4, alignItems: 'center' }}
                          >
                            <RotateCcw size={12} /> รีเซ็ตเป็นว่าง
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

      {/* โมดอลสร้างตัวละครเมื่อเลือกตัวที่ยังว่าง */}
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