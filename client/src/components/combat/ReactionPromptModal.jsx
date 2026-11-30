import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { ShieldAlert, Zap, X, Sparkles } from 'lucide-react';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

export default function ReactionPromptModal({ myCharacterId, myTokenId }) {
  const room = useRoomStore((s) => s.room);
  const tokens = useMapStore((s) => s.tokens);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const clearReactionPrompt = useCombatStore((s) => s.clearReactionPrompt);
  const setTargetingAbility = useCombatStore((s) => s.setTargetingAbility);

  const [remainRatio, setRemainRatio] = useState(1);

  useEffect(() => {
    if (!reactionPrompt) {
      setRemainRatio(1);
      return;
    }

    const duration = reactionPrompt.durationMs || 9500;
    const startAt = reactionPrompt.receivedAt || Date.now();
    setRemainRatio(1);

    const timer = setInterval(() => {
      const elapsed = Date.now() - startAt;
      const ratio = Math.max(0, 1 - elapsed / duration);
      setRemainRatio(ratio);
      if (ratio <= 0) {
        clearInterval(timer);
        clearReactionPrompt();
      }
    }, 80);

    return () => clearInterval(timer);
  }, [reactionPrompt, clearReactionPrompt]);

  if (combatPhase !== 'active' || !reactionPrompt || !myCharacterId || !room?.code) {
    return null;
  }

  const candidate = (reactionPrompt.candidates || []).find(
    (c) => c.characterId === myCharacterId
  );
  if (!candidate || !candidate.abilities?.length) return null;

  const liveToken = tokens.find((t) => t.id === (myTokenId || candidate.tokenId));
  const myEntry = order.find((o) => o.tokenId === liveToken?.id);
  if (!liveToken || (liveToken.hp ?? 0) <= 0 || myEntry?.reactionUsed) {
    return null;
  }

  const blueprint = getCharacterBlueprint(myCharacterId);

  const handleUseReaction = (abSummary) => {
    const fullAbility =
      blueprint?.abilities?.find((a) => a.id === abSummary.id) || abSummary;

    // ท่า Blink Step ต้องแตะเลือกช่องพื้น -> เปิดกรอบช่องวาร์ปทันทีแล้วปิดป๊อปอัป
    if (abSummary.shape === 'tile') {
      setTargetingAbility({
        ability: fullAbility,
        casterTokenId: liveToken.id,
        rollMode: 'normal',
      });
      clearReactionPrompt();
      return;
    }

    // ท่าเดี่ยว (Wrath of Lightning) และ Shadow Evasion ยิง/ระบุศัตรูตัวต้นเรื่องทันที
    // ท่าออร่ารอบตัว (Sylvan Shield / Epic Tale) ร่ายรอบตัวเองทันที
    const targetTokenId =
      abSummary.shape === 'self_aura'
        ? liveToken.id
        : reactionPrompt.actorTokenId || liveToken.id;

    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: liveToken.id,
      abilityId: abSummary.id,
      targetTokenId,
      rollMode: 'normal',
    });
    clearReactionPrompt();
  };

  return (
    <AnimatePresence>
      <motion.div
        key={reactionPrompt.id}
        initial={{ opacity: 0, y: -18, scale: 0.94 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: -14, scale: 0.95 }}
        className="glass-panel hud-interactive"
        style={{
          position: 'fixed',
          top: 'calc(118px + var(--safe-top))',
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 48,
          width: 'min(420px, calc(100vw - 24px))',
          padding: '12px 14px',
          borderColor: '#FB923C',
          boxShadow: '0 0 34px rgba(251, 146, 60, 0.45)',
          overflow: 'hidden',
        }}
      >
        {/* แถบเวลานับถอยหลังด้านบนสุด */}
        <div
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            height: 3.5,
            width: `${Math.round(remainRatio * 100)}%`,
            background: 'linear-gradient(90deg, #FB923C, #FACC15)',
            transition: 'width 0.08s linear',
          }}
        />

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8 }}>
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 5,
                fontSize: '0.73rem',
                fontWeight: 800,
                color: '#FB923C',
                letterSpacing: '0.04em',
              }}
            >
              <ShieldAlert size={14} /> REACTION WINDOW!
            </div>
            <div style={{ fontSize: '0.86rem', fontWeight: 700, marginTop: 2, color: '#FFFBEB' }}>
              {reactionPrompt.headline}
            </div>
          </div>

          <button
            type="button"
            className="btn-ghost"
            onClick={clearReactionPrompt}
            style={{ padding: 5, color: 'var(--text-muted)' }}
            title="ข้าม Reaction นี้"
          >
            <X size={15} />
          </button>
        </div>

        {/* ปุ่มกดสวนกลับ 1 คลิก */}
        <div style={{ display: 'grid', gap: 6, marginTop: 10 }}>
          {candidate.abilities.map((ab) => {
            const costText =
              ab.cost?.type === 'energy'
                ? `⚡${ab.cost.amount}`
                : ab.cost?.type === 'per_combat' || ab.cost?.type === 'short_rest'
                  ? 'โควต้า'
                  : 'ฟรี';

            return (
              <button
                key={ab.id}
                type="button"
                onClick={() => handleUseReaction(ab)}
                style={{
                  width: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 10,
                  padding: '9px 12px',
                  borderRadius: 11,
                  cursor: 'pointer',
                  textAlign: 'left',
                  fontFamily: 'var(--font-body)',
                  color: '#FFFBEB',
                  background: `linear-gradient(135deg, ${(ab.vfxColor || '#FB923C')}30 0%, rgba(16, 18, 28, 0.9) 100%)`,
                  border: `1.5px solid ${ab.vfxColor || '#FB923C'}`,
                  boxShadow: `0 0 14px ${(ab.vfxColor || '#FB923C')}33`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <div style={{ fontSize: '0.84rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: 5 }}>
                    <Sparkles size={13} color={ab.vfxColor || '#FACC15'} />
                    <span>{ab.nameTh}</span>
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                    {ab.shape === 'tile'
                      ? 'แตะเพื่อเปิดกรอบเลือกช่องวาร์ปทันที'
                      : ab.shape === 'self_aura'
                        ? 'กางออร่า/เกราะป้องกันรอบตัวทันที'
                        : `สวนกลับใส่ ${reactionPrompt.actorName} ทันที`}
                  </div>
                </div>

                <span
                  className="badge-pill font-display"
                  style={{
                    flexShrink: 0,
                    fontSize: '0.74rem',
                    color: '#FACC15',
                    borderColor: 'rgba(250, 204, 21, 0.5)',
                    fontWeight: 700,
                  }}
                >
                  <Zap size={11} /> {costText}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 8 }}>
          <button
            type="button"
            className="btn-ghost"
            onClick={clearReactionPrompt}
            style={{ padding: '4px 10px', fontSize: '0.73rem', color: 'var(--text-muted)' }}
          >
            ข้าม (เก็บ Reaction ไว้)
          </button>
        </div>
      </motion.div>
    </AnimatePresence>
  );
}