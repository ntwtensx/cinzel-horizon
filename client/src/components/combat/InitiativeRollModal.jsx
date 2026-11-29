import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Dices, Sparkles, Swords, Check, Clock, X } from 'lucide-react';
import { formatMod } from '@shared/gameRules.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

export default function InitiativeRollModal({ isGM, myTokenId }) {
  const room = useRoomStore((s) => s.room);
  const phase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const initRollEvent = useCombatStore((s) => s.initRollEvent);

  // สเตจอนิเมชั่นกลางจอ: idle -> spin -> base -> bonus -> burst
  const [animStage, setAnimStage] = useState('idle');
  const [spinNum, setSpinNum] = useState(20);
  const [activeRoll, setActiveRoll] = useState(null);
  const [burstKey, setBurstKey] = useState(0);

  const timersRef = useRef([]);
  const spinIntervalRef = useRef(null);
  const lastEventAtRef = useRef(0);

  const clearTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    if (spinIntervalRef.current) {
      clearInterval(spinIntervalRef.current);
      spinIntervalRef.current = null;
    }
  };

  useEffect(() => {
    if (phase !== 'rolling') {
      clearTimers();
      setAnimStage('idle');
      setActiveRoll(null);
    }
    return clearTimers;
  }, [phase]);

  // เล่นลำดับอนิเมชั่น หมุน -> เลขฐาน -> เด้ง +โบนัส -> ระเบิดแสงเลขรวม เมื่อได้รับผลทอย
  useEffect(() => {
    if (phase !== 'rolling' || !initRollEvent) return;
    if (initRollEvent.receivedAt === lastEventAtRef.current) return;

    // ฝั่งผู้เล่นโฟกัสอนิเมชั่นของตัวเองเป็นหลัก (หากยังไม่ได้กดของตัวเอง ให้ดูของคนอื่นได้ถ้าไม่ทับ)
    if (!isGM && myTokenId && initRollEvent.tokenId !== myTokenId && activeRoll?.tokenId === myTokenId) {
      return;
    }

    lastEventAtRef.current = initRollEvent.receivedAt;
    clearTimers();
    setActiveRoll(initRollEvent);
    setAnimStage('spin');

    spinIntervalRef.current = setInterval(() => {
      setSpinNum(1 + Math.floor(Math.random() * 20));
    }, 50);

    const t1 = setTimeout(() => {
      if (spinIntervalRef.current) {
        clearInterval(spinIntervalRef.current);
        spinIntervalRef.current = null;
      }
      setAnimStage('base');
    }, 680);

    const t2 = setTimeout(() => {
      setAnimStage('bonus');
    }, 1180);

    const t3 = setTimeout(() => {
      setAnimStage('burst');
      setBurstKey((k) => k + 1);
    }, 1780);

    timersRef.current = [t1, t2, t3];
  }, [phase, initRollEvent, isGM, myTokenId, activeRoll?.tokenId]);

  if (phase !== 'rolling' || !room?.code) return null;

  const myEntry = myTokenId ? order.find((o) => o.tokenId === myTokenId) : null;
  const canPlayerRoll = Boolean(myEntry && !myEntry.rolled && animStage !== 'spin');
  const rolledCount = order.filter((o) => o.rolled).length;

  const triggerRoll = (tokenId) => {
    clearTimers();
    setAnimStage('spin');
    spinIntervalRef.current = setInterval(() => {
      setSpinNum(1 + Math.floor(Math.random() * 20));
    }, 50);
    socketActions.rollInitiative(room.code, tokenId);
  };

  const accentColor = activeRoll?.isNat20
    ? '#FACC15'
    : activeRoll?.isNat1
      ? '#FB7185'
      : activeRoll?.color || myEntry?.color || '#F2C679';

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 60,
        background: 'rgba(8, 10, 16, 0.84)',
        backdropFilter: 'blur(10px)',
        display: 'grid',
        placeItems: 'center',
        padding: 16,
        overflowY: 'auto',
      }}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="glass-panel"
        style={{
          width: '100%',
          maxWidth: 460,
          padding: 22,
          textAlign: 'center',
          borderColor: `${accentColor}88`,
          boxShadow: `0 0 42px ${accentColor}33`,
          position: 'relative',
        }}
      >
        {isGM && (
          <button
            type="button"
            className="btn-ghost"
            onClick={() => socketActions.endCombat(room.code)}
            title="ยกเลิกการเปิดศึก"
            style={{ position: 'absolute', top: 14, right: 14, padding: 6 }}
          >
            <X size={16} />
          </button>
        )}

        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: 'var(--gold)', fontSize: '0.8rem', fontWeight: 700, marginBottom: 4 }}>
          <Swords size={15} /> เตรียมพร้อมเข้าสู่สนามรบ
        </div>
        <h2 className="font-display" style={{ fontSize: '1.45rem', color: 'var(--text-main)' }}>
          ROLL INITIATIVE
        </h2>
        <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 3 }}>
          ทอยลูกเต๋า 1D20 + DEX เพื่อชิงลำดับเทิร์น ({rolledCount}/{order.length})
        </p>

        {/* เวทีลูกเต๋ากลางจอ */}
        <div
          style={{
            margin: '20px auto 18px',
            minHeight: 170,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            position: 'relative',
          }}
        >
          <div style={{ position: 'relative', width: 124, height: 124, display: 'grid', placeItems: 'center' }}>
            {/* วงคลื่นระเบิดแสงเมื่อสรุปผลลัพธ์ */}
            {animStage === 'burst' && (
              <>
                <div
                  key={`ring-1-${burstKey}`}
                  className="init-burst-ring"
                  style={{ '--burst-color': accentColor }}
                />
                <div
                  key={`ring-2-${burstKey}`}
                  className="init-burst-ring"
                  style={{ '--burst-color': '#FFFBEB', animationDelay: '0.1s' }}
                />
              </>
            )}

            {/* ตัวลูกเต๋ากดทอย / กำลังหมุน / เฉลยเลข */}
            <motion.button
              type="button"
              disabled={!canPlayerRoll}
              onClick={() => myEntry && triggerRoll(myEntry.tokenId)}
              animate={
                animStage === 'burst'
                  ? { scale: [1, 1.24, 1.05] }
                  : animStage === 'base'
                    ? { scale: [1.14, 1] }
                    : { scale: 1 }
              }
              transition={{ duration: 0.32 }}
              className={animStage === 'spin' ? 'dice-orb-spinning' : ''}
              style={{
                width: 112,
                height: 112,
                borderRadius: 26,
                border: `2.5px solid ${accentColor}`,
                background:
                  animStage === 'burst'
                    ? `radial-gradient(circle, ${accentColor}44 0%, #151828 72%)`
                    : 'radial-gradient(circle, rgba(242,198,121,0.18) 0%, #151828 76%)',
                boxShadow:
                  animStage === 'burst'
                    ? `0 0 42px ${accentColor}`
                    : `0 0 24px ${accentColor}55`,
                color: '#FFFBEB',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: canPlayerRoll ? 'pointer' : 'default',
                position: 'relative',
                zIndex: 2,
              }}
            >
              {animStage === 'idle' && (
                <>
                  <Dices size={34} color={accentColor} />
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: accentColor, marginTop: 4 }}>
                    {canPlayerRoll ? 'แตะทอย D20' : myEntry?.rolled ? 'ทอยแล้ว' : 'รอผู้เล่น'}
                  </span>
                </>
              )}

              {animStage === 'spin' && (
                <span className="font-display" style={{ fontSize: '2.35rem', fontWeight: 800, color: accentColor }}>
                  {spinNum}
                </span>
              )}

              {(animStage === 'base' || animStage === 'bonus') && activeRoll && (
                <span className="font-display" style={{ fontSize: '2.45rem', fontWeight: 800, color: '#FFFBEB' }}>
                  {activeRoll.base}
                </span>
              )}

              {animStage === 'burst' && activeRoll && (
                <>
                  <span
                    className="font-display"
                    style={{
                      fontSize: '2.7rem',
                      fontWeight: 800,
                      color: '#FFFBEB',
                      textShadow: `0 0 18px ${accentColor}`,
                      lineHeight: 1,
                    }}
                  >
                    {activeRoll.total}
                  </span>
                  <span style={{ fontSize: '0.68rem', color: accentColor, fontWeight: 700, marginTop: 3 }}>
                    {activeRoll.isNat20 ? 'NAT 20!' : activeRoll.isNat1 ? 'NAT 1!' : 'TOTAL'}
                  </span>
                </>
              )}
            </motion.button>
          </div>

          {/* ป้ายเด้ง +โบนัส ตามมาทีหลัง ก่อนระเบิดรวม */}
          <div style={{ minHeight: 34, marginTop: 10, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <AnimatePresence mode="wait">
              {animStage === 'spin' && (
                <motion.div
                  key="lbl-spin"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  style={{ fontSize: '0.82rem', color: accentColor }}
                >
                  กำลังหมุนลูกเต๋า...
                </motion.div>
              )}

              {animStage === 'base' && activeRoll && (
                <motion.div
                  key="lbl-base"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  style={{ fontSize: '0.84rem', color: 'var(--text-main)' }}
                >
                  {activeRoll.name} ทอยหน้าเต๋าได้ <strong className="font-display">{activeRoll.base}</strong>
                </motion.div>
              )}

              {animStage === 'bonus' && activeRoll && (
                <motion.div
                  key="lbl-bonus"
                  initial={{ opacity: 0, scale: 0.65, y: 10 }}
                  animate={{ opacity: 1, scale: 1.08, y: 0 }}
                  exit={{ opacity: 0, scale: 1.2 }}
                  className="badge-pill"
                  style={{
                    borderColor: '#6EE7B7',
                    background: 'rgba(110, 231, 183, 0.18)',
                    color: '#6EE7B7',
                    fontWeight: 800,
                    fontSize: '0.9rem',
                  }}
                >
                  <Sparkles size={14} /> โบนัส DEX {formatMod(activeRoll.mod)}
                </motion.div>
              )}

              {animStage === 'burst' && activeRoll && (
                <motion.div
                  key="lbl-burst"
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  style={{ fontSize: '0.85rem', color: accentColor, fontWeight: 700 }}
                >
                  ✨ {activeRoll.name}: {activeRoll.base} {formatMod(activeRoll.mod)} ={' '}
                  <span className="font-display" style={{ fontSize: '1.02rem' }}>{activeRoll.total}</span>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* ปุ่มกดทอยขนาดใหญ่ชัดเจนสำหรับผู้เล่น */}
        {canPlayerRoll && (
          <button
            type="button"
            className="btn-gold"
            onClick={() => triggerRoll(myEntry.tokenId)}
            style={{
              width: '100%',
              padding: '12px 16px',
              marginBottom: 14,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 8,
              fontSize: '0.95rem',
            }}
          >
            <Dices size={18} /> กดทอยเต๋า Initiative ({myEntry.name})
          </button>
        )}

        {/* รายชื่อผู้เข้าศึกและสถานะการทอยแบบเรียลไทม์ */}
        <div
          style={{
            display: 'grid',
            gap: 6,
            maxHeight: 190,
            overflowY: 'auto',
            textAlign: 'left',
            borderTop: '1px solid var(--border-subtle)',
            paddingTop: 12,
          }}
        >
          {order.map((entry) => (
            <div
              key={entry.tokenId}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 8,
                padding: '7px 10px',
                borderRadius: 10,
                background: 'rgba(12, 14, 22, 0.68)',
                border: `1px solid ${entry.rolled ? `${entry.color}66` : 'var(--border-subtle)'}`,
                fontSize: '0.82rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                <span>{entry.icon}</span>
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>
                  {entry.name}
                </span>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  ({formatMod(entry.dexMod)})
                </span>
              </div>

              {entry.rolled ? (
                <span
                  className="badge-pill font-display"
                  style={{
                    color: entry.color || 'var(--gold)',
                    borderColor: `${entry.color}66`,
                    fontWeight: 800,
                    fontSize: '0.82rem',
                  }}
                >
                  <Check size={12} /> {entry.total}
                </span>
              ) : isGM ? (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => triggerRoll(entry.tokenId)}
                  style={{ padding: '4px 9px', fontSize: '0.74rem', color: 'var(--gold)', display: 'flex', gap: 4, alignItems: 'center' }}
                >
                  <Dices size={12} /> ทอยให้
                </button>
              ) : (
                <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: 4 }}>
                  <Clock size={12} /> รอทอย...
                </span>
              )}
            </div>
          ))}
        </div>

        {/* ปุ่ม GM ทอยแทนตัวที่เหลือทั้งหมดและเริ่มศึกทันที */}
        {isGM && (
          <button
            type="button"
            className="btn-gold"
            onClick={() => socketActions.forceStartInitiative(room.code)}
            style={{
              width: '100%',
              marginTop: 12,
              padding: '11px 14px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 7,
              fontSize: '0.88rem',
            }}
          >
            <Sparkles size={16} /> ทอยแทนที่เหลือทั้งหมด & เปิดเทิร์นแรกทันที
          </button>
        )}
      </motion.div>
    </div>
  );
}