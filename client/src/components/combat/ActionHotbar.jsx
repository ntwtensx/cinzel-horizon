import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Crosshair,
  Unlock,
  Flame,
  Lock,
  ShieldAlert,
  Footprints,
  Zap,
  CheckCircle2,
  X,
  Sparkles,
  Swords,
  Shield,
  Heart,
  Wind,
  HelpCircle,
  BookOpen,
  AlertTriangle,
  SkipForward,
  Loader2,
  ChevronUp,
  ChevronDown,
} from 'lucide-react';
import {
  BOARD_CONFIG,
  getGridDistanceFt,
  getTokenDistanceFt,
  isInsideBoard,
} from '@shared/gameRules.js';
import { getDisplayTokenName } from '@shared/tokenForge.js';
import {
  COMBAT_GLOSSARY,
  formatAbilityCost,
  formatAbilityRange,
  formatAbilityRoll,
  getAbilityActionType,
  getAbilityRoleMeta,
  getAbilityShortSummary,
  getAbilitySpecialNotes,
} from '../../utils/abilityMeta.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import {
  useMapStore,
  applyVfxOverrides,
  applyZoneOverrides,
} from '../../store/useMapStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';

function RoleIcon({ roleKey, size = 13, color }) {
  switch (roleKey) {
    case 'shield':
      return <Shield size={size} color={color} />;
    case 'heal':
      return <Heart size={size} color={color} />;
    case 'buff':
      return <Sparkles size={size} color={color} />;
    case 'control':
      return <Lock size={size} color={color} />;
    case 'mobility':
      return <Wind size={size} color={color} />;
    case 'burst':
      return <Flame size={size} color={color} />;
    case 'action':
      return <Zap size={size} color={color} />;
    case 'reaction':
      return <ShieldAlert size={size} color={color} />;
    case 'energy':
      return <Zap size={size} color={color} />;
    case 'attack':
    default:
      return <Swords size={size} color={color} />;
  }
}

function getTargetingHint(ability) {
  const spec = ability?.targeting || { shape: 'single' };
  const shape = spec.shape || 'single';
  const r = spec.rangeFt ?? 0;
  const rad = spec.radiusFt ?? 1;
  const dim = rad * 2 + 1;

  if (shape === 'tile') return `แตะช่องพื้นว่างในระยะ ${r} ft เพื่อวาร์ป`;
  if (shape === 'line') {
    return `แตะเลือกทิศทางบนกระดานสำหรับลำแสงกว้าง ${spec.widthFt ?? 3} ช่อง (สุดขอบแมพ)`;
  }
  if (shape === 'circle') return `แตะช่องพื้นหรือเป้าหมายในระยะ ${r} ft เพื่อวางพื้นที่ ${dim}×${dim}`;
  if (shape === 'self_aura') return `พื้นที่รอบตัว ${dim}×${dim} (รัศมี ${rad} ft) — กดยืนยันเพื่อร่าย`;
  if (shape === 'self') return 'มีผลกับตัวเองทันที — กดยืนยันเพื่อร่าย';
  if (spec.affects === 'allies') return `แตะเพื่อนร่วมทีมหรือตัวเองในระยะ ${r} ft`;
  return `แตะศัตรูในกรอบระยะ ${r} ft เพื่อโจมตี`;
}

function formatCardRangeLabel(ab) {
  const spec = ab?.targeting || {};
  if (spec.shape === 'line') return `ลำแสง ${spec.widthFt ?? 3} ช่อง`;
  if (spec.shape === 'self') return 'ตัวเอง';
  if (spec.shape === 'self_aura') return `รัศมี ${spec.radiusFt ?? 1} ft`;
  if ((spec.rangeFt ?? 0) > 0) return `${spec.rangeFt} ft`;
  if ((spec.radiusFt ?? 0) > 0) return `รัศมี ${spec.radiusFt} ft`;
  return 'ตัวเอง';
}

export default function ActionHotbar({ character }) {
  const [rollMode, setRollMode] = useState('normal');
  const [castCooldown, setCastCooldown] = useState(false);
  const [pendingReaction, setPendingReaction] = useState(null);
  const [inspectedAbility, setInspectedAbility] = useState(null);
  const [guideOpen, setGuideOpen] = useState(false);

  const cooldownTimerRef = useRef(null);

  const room = useRoomStore((s) => s.room);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const map = useMapStore((s) => s.map);
  const rawTokens = useMapStore((s) => s.tokens);
  const rawZones = useMapStore((s) => s.zones);
  const vfxList = useMapStore((s) => s.vfxList);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const targetingAbility = useCombatStore((s) => s.targetingAbility);
  const hoverTile = useCombatStore((s) => s.hoverTile);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const setTargetingAbility = useCombatStore((s) => s.setTargetingAbility);
  const updateTargetingRollMode = useCombatStore((s) => s.updateTargetingRollMode);
  const clearTargeting = useCombatStore((s) => s.clearTargeting);
  const clearReactionPrompt = useCombatStore((s) => s.clearReactionPrompt);

  const tokens = useMemo(
    () => applyVfxOverrides(rawTokens, vfxOverrides),
    [rawTokens, vfxOverrides]
  );
  const zones = useMemo(
    () => applyZoneOverrides(rawZones, vfxOverrides),
    [rawZones, vfxOverrides]
  );

  const blueprint = character?.blueprint || null;
  const myToken = useMemo(() => {
    if (!blueprint) return null;
    return (
      tokens.find(
        (t) => t.characterId === blueprint.id || t.name === blueprint.nameTh
      ) || null
    );
  }, [tokens, blueprint]);

  const currentEntry = order[turnIndex] || null;
  const isMyTurn = Boolean(
    combatPhase === 'active' && myToken && currentEntry?.tokenId === myToken.id
  );

  // เริ่มต้นเปิดเฉพาะตอนเป็นเทิร์นของตัวเอง และพับอัตโนมัติเมื่ออยู่นอกเทิร์น
  const [expanded, setExpanded] = useState(isMyTurn);
  const prevIsMyTurnRef = useRef(isMyTurn);

  useEffect(() => {
    if (isMyTurn !== prevIsMyTurnRef.current) {
      prevIsMyTurnRef.current = isMyTurn;
      setExpanded(isMyTurn);
    }
  }, [isMyTurn]);

  // ไม่บังคับกางแถบสกิลเต็มใบหากกำลังเลือกช่องวาร์ปจาก Reaction Modal (MOB#2)
  useEffect(() => {
    const isReactionTileWarp = Boolean(
      targetingAbility?.fromReactionPromptId &&
        targetingAbility?.ability?.targeting?.shape === 'tile'
    );
    if (pendingReaction || (targetingAbility && !isReactionTileWarp)) {
      setExpanded(true);
    }
  }, [targetingAbility, pendingReaction]);

  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        clearTargeting();
        setPendingReaction(null);
        setInspectedAbility(null);
        setGuideOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [clearTargeting]);

  useEffect(() => {
    if (combatPhase !== 'active') {
      setPendingReaction(null);
      setInspectedAbility(null);
    }
  }, [combatPhase]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    };
  }, []);

  if (combatPhase !== 'active' || !blueprint || !room?.code || !myToken) return null;

  const isSelfDead = (myToken.hp ?? 0) <= 0;
  const myEntry = order.find((o) => o.tokenId === myToken.id);

  // ล็อกปุ่มจบเทิร์นชั่วคราวขณะที่สกิลของผู้เล่นเองกำลังทอยเต๋า/กางวงเวท/ยิงลำแสง
  const isMyCastAnimating = vfxList.some(
    (v) => v.casterId === myToken.id && Boolean(vfxOverrides[v.id])
  );

  const actionUsed = Boolean(myEntry?.actionUsed);
  const reactionUsed = Boolean(myEntry?.reactionUsed);
  const maxMoveFt = Number(
    myEntry?.maxMovementFt ?? myToken.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT
  );
  const moveLeftFt = Number(myEntry?.movementLeftFt ?? maxMoveFt);

  const maxEnergy = Math.max(1, Number(myToken.maxEnergy ?? blueprint.resource?.max ?? 6));
  const currentEnergy = Math.max(0, Math.min(maxEnergy, Number(myToken.energy ?? maxEnergy)));
  const energyColor = blueprint.resource?.color || '#38BDF8';
  const burstPct = Math.max(0, Math.min(100, Number(myToken.burstGauge ?? 0)));

  const myStatuses = myToken.statuses || [];
  const actionLock = myStatuses.find((s) => s.lockAction) || null;
  const moveLock = myStatuses.find((s) => s.lockMove) || null;
  const hasActiveDome = zones.some(
    (z) => z.casterTokenId === myToken.id && z.zoneType === 'aegis_dome'
  );

  const activePreviewAbility = pendingReaction || targetingAbility?.ability || null;
  const previewEnergySpend =
    activePreviewAbility?.cost?.type === 'energy' ? Number(activePreviewAbility.cost.amount || 0) : 0;

  const selectedToken = tokens.find((t) => t.id === selectedTokenId) || null;
  const selectedDisplayName = selectedToken ? getDisplayTokenName(selectedToken, false) : '';
  const isTargetDead = Boolean(selectedToken && (selectedToken.hp ?? 0) <= 0);
  const escapeStatuses = myStatuses.filter((s) => s.escapeStat);

  const currentEntryToken = currentEntry
    ? tokens.find((t) => t.id === currentEntry.tokenId) || null
    : null;
  const currentTurnDisplayName = currentEntryToken
    ? getDisplayTokenName(currentEntryToken, false)
    : currentEntry?.name || '...';

  // คำนวณ AVS / DIS อัตโนมัติจากบัฟและสถานะเพื่อแจ้งผู้เล่นบนปุ่มโหมดทอย (FE#16)
  const hasAutoAvs =
    myStatuses.some((s) => s.id === 'valor_avs' || s.id === 'stealth') ||
    Boolean(
      selectedToken &&
        selectedToken.role !== myToken.role &&
        (selectedToken.statuses || []).some((s) => s.id === 'conductive')
    );
  const hasAutoDis = Boolean(
    selectedToken &&
      selectedToken.role !== myToken.role &&
      (selectedToken.statuses || []).some((s) => s.id === 'stealth')
  );

  const triggerCooldown = () => {
    setCastCooldown(true);
    if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
    cooldownTimerRef.current = setTimeout(() => {
      setCastCooldown(false);
      cooldownTimerRef.current = null;
    }, 550);
  };

  // คืนเหตุผลการล็อกสกิลให้ตรง 100% กับเงื่อนไขฝั่งเซิร์ฟเวอร์ (FE#11, FE#12)
  const getAbilityLockReason = (ability) => {
    if (isSelfDead) return 'ตัวละครของคุณสิ้นชีพแล้ว ไม่สามารถออกแอ็กชันได้';
    if (actionLock) {
      return `🚫 ติดสถานะ "${actionLock.label}" ไม่สามารถโจมตีหรือใช้สกิลได้`;
    }

    if (ability.flags?.movement === 'dash_to_target' && moveLock) {
      return `⛓️ ติดสถานะ "${moveLock.label}" ไม่สามารถพุ่งประชิดได้`;
    }

    if (ability.roll?.effectType === 'aegis_dome' && ability.flags?.maxOneDome && hasActiveDome) {
      return '🛡️ ม่านดารากาลพิทักษ์เดิมยังไม่แตก! ไม่สามารถสร้างโดมซ้อนได้';
    }

    const costMeta = formatAbilityCost(ability, myToken);
    if (costMeta.insufficient) {
      return costMeta.type === 'burst'
        ? `เกจ Burst ยังไม่เต็ม 100% (ปัจจุบัน ${burstPct}%)`
        : costMeta.type === 'energy'
          ? `พลังงานไม่พอ! ต้องการ ${costMeta.amount} ช่อง (ปัจจุบันมี ${currentEnergy}/${maxEnergy})`
          : `ใช้ท่า ${ability.nameTh} ครบโควต้าแล้ว`;
    }

    const isReaction = ability.category === 'reaction';
    if (isReaction) {
      if (reactionUsed) {
        return 'ใช้โควต้า Reaction ในรอบนี้ไปแล้ว (รีเซ็ตเมื่อถึงเทิร์นหน้า)';
      }
      if (isMyTurn) {
        const canUseOwnTurn =
          Boolean(ability.flags?.usableInOwnTurn) || ability.flags?.trigger === 'ANYTIME';
        if (!canUseOwnTurn) {
          return `ท่า Reaction "${ability.nameTh}" ใช้ได้เฉพาะจังหวะสวนกลับนอกเทิร์นเท่านั้น`;
        }
      }
      return '';
    }

    if (reactionPrompt?.pendingAttack) {
      return '⏳ กำลังอยู่ในช่วงรอ Reaction ของศัตรู (ใช้ได้เฉพาะท่า Reaction)';
    }
    if (!isMyTurn) {
      return 'ยังไม่ถึงเทิร์นของคุณ (นอกเทิร์นใช้ได้เฉพาะท่า Reaction)';
    }
    if (actionUsed) {
      return 'ใช้ Main Action ในเทิร์นนี้ไปแล้ว! กรุณาเดินต่อให้ครบระยะ หรือกด "จบเทิร์น"';
    }
    return '';
  };

  const executeCast = (ability, targetId, targetTile = null) => {
    triggerCooldown();
    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: myToken.id,
      abilityId: ability.id,
      targetTokenId: targetId,
      targetTile,
      rollMode,
    });
    clearTargeting();
    setPendingReaction(null);
    if (ability.category === 'reaction' && reactionPrompt?.id) {
      clearReactionPrompt(reactionPrompt.id);
    }
  };

  const handleEndTurn = () => {
    if (!isMyTurn || isSelfDead || castCooldown || isMyCastAnimating || reactionPrompt?.pendingAttack) {
      return;
    }
    triggerCooldown();
    clearTargeting();
    setPendingReaction(null);
    setExpanded(false);
    socketActions.nextTurn(room.code);
  };

  const handleSkillClick = (ability) => {
    if (castCooldown || isMyCastAnimating) return;

    const lockReason = getAbilityLockReason(ability);
    if (lockReason) {
      useRoomStore.getState().setError(lockReason);
      return;
    }

    const isReaction = ability.category === 'reaction';
    if (isReaction) {
      if (pendingReaction?.id === ability.id) {
        setPendingReaction(null);
      } else {
        clearTargeting();
        setPendingReaction(ability);
      }
      return;
    }

    setPendingReaction(null);
    const shape = ability.targeting?.shape || 'single';
    const isAlreadyArmed = targetingAbility?.ability?.id === ability.id;

    if (isAlreadyArmed) {
      if (shape === 'self' || shape === 'self_aura') {
        executeCast(ability, myToken.id);
      } else {
        clearTargeting();
      }
      return;
    }

    setTargetingAbility({
      ability,
      casterTokenId: myToken.id,
      rollMode,
    });
  };

  // คำนวณเป้าหมายแทรกอัตโนมัติหากกด Reaction จาก Hotbar ระหว่าง Pending Attack (FE#15)
  const resolvePendingReactionAutoTarget = (ab) => {
    if (!reactionPrompt?.pendingAttack) return null;
    const shape = ab.targeting?.shape || 'single';
    const affects = ab.targeting?.affects || 'enemies';
    if (shape === 'self' || shape === 'self_aura' || shape === 'tile') return null;

    const rangeFt = Number(ab.targeting?.rangeFt ?? 0);
    if (affects === 'allies') {
      const targetId = reactionPrompt.targetTokenId || myToken.id;
      const targetTok = tokens.find((t) => t.id === targetId && (t.hp ?? 0) > 0) || null;
      if (targetTok && targetTok.role === myToken.role && (rangeFt <= 0 || getTokenDistanceFt(myToken, targetTok) <= rangeFt)) {
        return { tokenId: targetTok.id, name: targetTok.name };
      }
      return null;
    }
    const actorTok = tokens.find((t) => t.id === reactionPrompt.actorTokenId && (t.hp ?? 0) > 0) || null;
    if (actorTok && (rangeFt <= 0 || getTokenDistanceFt(myToken, actorTok) <= rangeFt)) {
      return { tokenId: actorTok.id, name: getDisplayTokenName(actorTok, false) };
    }
    return null;
  };

  const handleConfirmReaction = () => {
    if (!pendingReaction || castCooldown) return;
    const ab = pendingReaction;
    const shape = ab.targeting?.shape || 'single';
    const autoTarget = resolvePendingReactionAutoTarget(ab);
    setPendingReaction(null);

    if (shape === 'self' || shape === 'self_aura') {
      const targetId =
        ab.roll?.effectType === 'negate' && reactionPrompt?.actorTokenId
          ? reactionPrompt.actorTokenId
          : myToken.id;
      executeCast(ab, targetId);
      return;
    }

    if (autoTarget) {
      executeCast(ab, autoTarget.tokenId);
      return;
    }

    setTargetingAbility({
      ability: ab,
      casterTokenId: myToken.id,
      rollMode,
      fromReactionPromptId: reactionPrompt?.id || '',
    });
  };

  const armedAbility = targetingAbility?.ability || null;
  const armedShape = armedAbility?.targeting?.shape || '';
  const armedRange = armedAbility?.targeting?.rangeFt ?? 0;
  const armedAffects = armedAbility?.targeting?.affects || 'enemies';
  const mapCols = map?.cols || BOARD_CONFIG.DEFAULT_COLS;
  const mapRows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS;

  let canQuickConfirm = false;
  let quickConfirmLabel = '';
  let quickConfirmPayload = null;

  if (armedAbility) {
    if (armedShape === 'self' || armedShape === 'self_aura') {
      canQuickConfirm = true;
      quickConfirmLabel = `ยืนยันร่าย ${armedAbility.nameTh}`;
      quickConfirmPayload = { targetId: myToken.id, targetTile: null };
    } else if (armedShape === 'line') {
      const cCol = Math.round(myToken.col);
      const cRow = Math.round(myToken.row);
      const aim =
        hoverTile &&
        isInsideBoard(hoverTile.col, hoverTile.row, mapCols, mapRows) &&
        (hoverTile.col !== cCol || hoverTile.row !== cRow)
          ? hoverTile
          : selectedToken && selectedToken.id !== myToken.id && !isTargetDead
            ? { col: Math.round(selectedToken.col), row: Math.round(selectedToken.row) }
            : null;
      if (aim) {
        canQuickConfirm = true;
        quickConfirmLabel = `ยิงลำแสงทิศ (${aim.col}, ${aim.row})`;
        quickConfirmPayload = { targetId: myToken.id, targetTile: aim };
      }
    } else if (armedShape === 'tile' && hoverTile && isInsideBoard(hoverTile.col, hoverTile.row, mapCols, mapRows)) {
      const dist = getGridDistanceFt(Math.round(myToken.col), Math.round(myToken.row), hoverTile.col, hoverTile.row);
      if (dist > 0 && (armedRange <= 0 || dist <= armedRange)) {
        canQuickConfirm = true;
        quickConfirmLabel = `วาร์ปไปช่อง (${hoverTile.col}, ${hoverTile.row})`;
        quickConfirmPayload = { targetId: myToken.id, targetTile: hoverTile };
      }
    } else if (armedShape === 'circle') {
      const center =
        hoverTile && isInsideBoard(hoverTile.col, hoverTile.row, mapCols, mapRows)
          ? hoverTile
          : selectedToken && !isTargetDead
            ? { col: Math.round(selectedToken.col), row: Math.round(selectedToken.row) }
            : null;
      if (center) {
        const dist = getGridDistanceFt(Math.round(myToken.col), Math.round(myToken.row), center.col, center.row);
        if (armedRange <= 0 || dist <= armedRange) {
          canQuickConfirm = true;
          quickConfirmLabel = `ร่ายลงช่อง (${center.col}, ${center.row})`;
          quickConfirmPayload = { targetId: selectedToken?.id || myToken.id, targetTile: center };
        }
      }
    } else if (['single', 'chain'].includes(armedShape) && selectedToken && !isTargetDead) {
      const dist = getTokenDistanceFt(myToken, selectedToken);
      const validSide =
        armedAffects === 'enemies'
          ? selectedToken.role !== myToken.role && selectedToken.role !== 'npc'
          : armedAffects === 'allies'
            ? selectedToken.role === myToken.role
            : selectedToken.role !== 'npc';
      const inRange = armedRange <= 0 || selectedToken.id === myToken.id || dist <= armedRange;
      if (validSide && inRange) {
        canQuickConfirm = true;
        quickConfirmLabel = `ร่ายใส่ ${selectedToken.icon} ${selectedDisplayName}`;
        quickConfirmPayload = { targetId: selectedToken.id, targetTile: null };
      }
    }
  }

  const handleQuickConfirm = () => {
    if (!armedAbility || !canQuickConfirm || !quickConfirmPayload) return;
    executeCast(armedAbility, quickConfirmPayload.targetId, quickConfirmPayload.targetTile);
  };

  const handleCycleRollMode = () => {
    const next = rollMode === 'normal' ? 'avs' : rollMode === 'avs' ? 'dis' : 'normal';
    setRollMode(next);
    updateTargetingRollMode(next);
  };

  const pendingCost = pendingReaction ? formatAbilityCost(pendingReaction, myToken) : null;
  const pendingShape = pendingReaction?.targeting?.shape || 'single';
  const pendingAutoTarget = pendingReaction ? resolvePendingReactionAutoTarget(pendingReaction) : null;
  const canEndTurn =
    isMyTurn && !isSelfDead && !castCooldown && !isMyCastAnimating && !reactionPrompt?.pendingAttack;

  const rollModeDisplay =
    rollMode === 'avs'
      ? 'AVS'
      : rollMode === 'dis'
        ? 'DIS'
        : hasAutoAvs && hasAutoDis
          ? 'ปกติ (หักล้าง)'
          : hasAutoAvs
            ? 'ปกติ · AVS✦'
            : hasAutoDis
              ? 'ปกติ · DIS'
              : 'ปกติ';

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {!expanded ? (
          /* โหมดพับเก็บ (Compact Drawer Pill) */
          <motion.div
            key="hotbar-collapsed"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            transition={{ duration: 0.16 }}
            style={{ display: 'flex', justifyContent: 'center', width: '100%' }}
          >
            <div
              role="button"
              tabIndex={0}
              onClick={() => setExpanded(true)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setExpanded(true);
                }
              }}
              className="glass-panel hud-interactive"
              title="แตะเพื่อเปิดแถบสกิลและรายละเอียด"
              style={{
                padding: '6px 11px',
                minHeight: 38,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 9,
                maxWidth: '100%',
                cursor: 'pointer',
                borderColor: isMyTurn
                  ? `${blueprint.color}99`
                  : !reactionUsed
                    ? 'rgba(251, 146, 60, 0.42)'
                    : 'var(--border-subtle)',
                boxShadow: isMyTurn ? `0 0 18px ${blueprint.color}33` : undefined,
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                <Swords size={14} color={isMyTurn ? blueprint.color || 'var(--gold)' : 'var(--text-muted)'} />
                <span
                  style={{
                    fontSize: '0.76rem',
                    fontWeight: 700,
                    color: isMyTurn ? '#FFFBEB' : 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '34vw',
                  }}
                >
                  {isSelfDead
                    ? '💀 สิ้นชีพ'
                    : isMyTurn
                      ? 'เทิร์นของคุณ'
                      : `รอเทิร์น: ${currentTurnDisplayName}`}
                </span>

                <span
                  className="font-display"
                  style={{
                    fontSize: '0.71rem',
                    fontWeight: 700,
                    color: energyColor,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Zap size={11} /> {currentEnergy}/{maxEnergy}
                </span>

                <span
                  className="font-display hide-mobile"
                  style={{
                    fontSize: '0.71rem',
                    fontWeight: 700,
                    color: burstPct >= 100 ? '#FACC15' : 'var(--text-muted)',
                    whiteSpace: 'nowrap',
                  }}
                >
                  ★ {burstPct}%
                </span>

                {!reactionUsed && !isSelfDead && !actionLock && (
                  <span
                    className="badge-pill"
                    style={{
                      padding: '1px 6px',
                      fontSize: '0.65rem',
                      fontWeight: 700,
                      color: '#FB923C',
                      borderColor: 'rgba(251, 146, 60, 0.5)',
                      background: 'rgba(251, 146, 60, 0.14)',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    <ShieldAlert size={10} /> R
                  </span>
                )}
              </div>

              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 3,
                  fontSize: '0.73rem',
                  fontWeight: 700,
                  color: 'var(--gold)',
                  paddingLeft: 8,
                  borderLeft: '1px solid rgba(255, 255, 255, 0.12)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{isMyTurn ? 'เปิดสกิล' : 'ดูสกิล'}</span>
                <ChevronUp size={14} />
              </span>
            </div>
          </motion.div>
        ) : (
          /* โหมดเปิดเต็ม (Expanded Action Bar) */
          <motion.div
            key="hotbar-expanded"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.18 }}
            className="glass-panel hud-interactive"
            style={{
              padding: '8px 9px',
              display: 'grid',
              gap: 6,
              maxWidth: '100%',
              borderColor: pendingReaction
                ? '#FB923C'
                : armedAbility
                  ? armedAbility.vfxColor || '#FACC15'
                  : isMyTurn
                    ? `${blueprint.color}88`
                    : 'var(--border-subtle)',
            }}
          >
            {/* แผงแจ้งเตือนยืนยันก่อนใช้ Reaction */}
            {pendingReaction && pendingCost && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '7px 10px',
                  borderRadius: 10,
                  background: 'rgba(251, 146, 60, 0.16)',
                  border: '1.5px solid rgba(251, 146, 60, 0.72)',
                  boxShadow: '0 0 18px rgba(251, 146, 60, 0.18)',
                }}
              >
                <div style={{ display: 'grid', gap: 2, minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', fontWeight: 700, color: '#FDBA74', flexWrap: 'wrap' }}>
                    <AlertTriangle size={14} color="#FB923C" />
                    <span>ยืนยัน Reaction: {pendingReaction.nameTh}</span>
                    {pendingAutoTarget && (
                      <span style={{ color: '#6EE7B7', fontSize: '0.71rem' }}>
                        → {pendingAutoTarget.name}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#FFFBEB', lineHeight: 1.35, whiteSpace: 'normal' }}>
                    {getAbilityShortSummary(pendingReaction)}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: '#FDE68A', whiteSpace: 'normal' }}>
                    จะเสีย{' '}
                    <strong>
                      {pendingCost.type === 'energy'
                        ? `พลังงาน ⚡${pendingCost.amount} ช่อง (เหลือ ${pendingCost.afterEnergy}/${maxEnergy})`
                        : pendingCost.type === 'per_combat' || pendingCost.type === 'short_rest'
                          ? `โควต้าท่านี้ 1 ครั้ง (เหลือ ${Math.max(0, (pendingCost.remainingUses ?? 1) - 1)}/${pendingCost.maxUses})`
                          : 'ไม่เสียพลังงาน'}
                    </strong>{' '}
                    + โควต้า <strong>Reaction (1/1)</strong>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn-gold"
                    disabled={castCooldown}
                    onClick={handleConfirmReaction}
                    style={{
                      minHeight: 36,
                      padding: '5px 11px',
                      fontSize: '0.73rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                    }}
                  >
                    <ShieldAlert size={12} />
                    {pendingShape === 'self' || pendingShape === 'self_aura' || pendingAutoTarget
                      ? 'ยืนยันร่าย'
                      : pendingShape === 'tile'
                        ? 'เลือกช่องวาร์ป'
                        : 'เปิดกรอบเล็ง'}
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setPendingReaction(null)}
                    style={{ minHeight: 36, padding: '5px 10px', fontSize: '0.72rem', color: '#FDA4AF' }}
                  >
                    ยกเลิก
                  </button>
                </div>
              </div>
            )}

            {/* แถบโหมดเล็งสกิล + คำอธิบายสั้น */}
            {armedAbility && !pendingReaction && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '7px 10px',
                  borderRadius: 10,
                  background: `${armedAbility.vfxColor || '#F2C679'}1E`,
                  border: `1px solid ${armedAbility.vfxColor || '#F2C679'}77`,
                }}
              >
                <div style={{ display: 'grid', gap: 2, minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, flexWrap: 'wrap', fontSize: '0.76rem' }}>
                    <Crosshair size={14} color={armedAbility.vfxColor || '#FACC15'} style={{ flexShrink: 0 }} />
                    <strong style={{ color: armedAbility.vfxColor || '#FACC15' }}>
                      [{getAbilityActionType(armedAbility).slot}] {armedAbility.nameTh}
                    </strong>
                    <span style={{ color: 'var(--text-main)', fontSize: '0.72rem', whiteSpace: 'normal' }}>
                      — {getTargetingHint(armedAbility)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'rgba(245, 239, 230, 0.85)', paddingLeft: 19, whiteSpace: 'normal', lineHeight: 1.35 }}>
                    {getAbilityShortSummary(armedAbility)}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0, flexWrap: 'wrap' }}>
                  {canQuickConfirm && (
                    <button
                      type="button"
                      className="btn-gold"
                      disabled={castCooldown}
                      onClick={handleQuickConfirm}
                      style={{
                        minHeight: 36,
                        padding: '5px 11px',
                        fontSize: '0.74rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                      }}
                    >
                      <Sparkles size={13} /> {quickConfirmLabel}
                    </button>
                  )}
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={() => setInspectedAbility(armedAbility)}
                    style={{
                      minHeight: 34,
                      padding: '4px 9px',
                      fontSize: '0.72rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      color: 'var(--gold)',
                    }}
                    title="ดูรายละเอียดการทำงานของสกิลนี้ทั้งหมด"
                  >
                    <HelpCircle size={13} /> รายละเอียด
                  </button>
                  <button
                    type="button"
                    className="btn-ghost"
                    onClick={clearTargeting}
                    style={{
                      minHeight: 34,
                      padding: '4px 9px',
                      fontSize: '0.72rem',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                      color: '#FDA4AF',
                    }}
                  >
                    <X size={13} /> ยกเลิก
                  </button>
                </div>
              </div>
            )}

            {/* แถบสถานะ Action Economy (แถวเดียวปัดซ้าย-ขวาได้บนมือถือ ไม่แตก 3 บรรทัด) */}
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 6,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 5,
                  overflowX: 'auto',
                  flex: 1,
                  minWidth: 0,
                  scrollbarWidth: 'none',
                  touchAction: 'pan-x',
                  paddingBottom: 1,
                }}
              >
                {actionLock && (
                  <span
                    className="badge-pill"
                    style={{
                      padding: '3px 8px',
                      fontSize: '0.69rem',
                      fontWeight: 700,
                      color: '#FDA4AF',
                      borderColor: 'rgba(251, 113, 133, 0.65)',
                      background: 'rgba(251, 113, 133, 0.16)',
                      flexShrink: 0,
                    }}
                  >
                    <Lock size={11} /> ห้ามออกสกิล ({actionLock.icon || '✦'})
                  </span>
                )}

                {isMyTurn && (
                  <>
                    <span
                      className="badge-pill"
                      style={{
                        padding: '3px 8px',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        color: actionUsed ? 'var(--text-muted)' : '#FACC15',
                        borderColor: actionUsed ? 'var(--border-subtle)' : 'rgba(250, 204, 21, 0.55)',
                        background: actionUsed ? 'rgba(255,255,255,0.03)' : 'rgba(250, 204, 21, 0.14)',
                        flexShrink: 0,
                      }}
                    >
                      {actionUsed ? <CheckCircle2 size={11} /> : <Zap size={11} />}
                      Action {actionUsed ? '0/1' : '1/1'}
                    </span>

                    <span
                      className="badge-pill"
                      style={{
                        padding: '3px 8px',
                        fontSize: '0.69rem',
                        fontWeight: 700,
                        color: moveLock ? '#FACC15' : moveLeftFt > 0 ? '#6EE7B7' : 'var(--text-muted)',
                        borderColor: moveLock
                          ? 'rgba(250, 204, 21, 0.6)'
                          : moveLeftFt > 0
                            ? 'rgba(110, 231, 183, 0.45)'
                            : 'var(--border-subtle)',
                        background: moveLock
                          ? 'rgba(250, 204, 21, 0.14)'
                          : moveLeftFt > 0
                            ? 'rgba(110, 231, 183, 0.12)'
                            : 'rgba(255,255,255,0.03)',
                        flexShrink: 0,
                      }}
                    >
                      <Footprints size={11} /> {moveLock ? 'ล็อกขา' : `${moveLeftFt}/${maxMoveFt} ft`}
                    </span>
                  </>
                )}

                <span
                  className="badge-pill"
                  style={{
                    padding: '3px 8px',
                    fontSize: '0.69rem',
                    fontWeight: 700,
                    color: reactionUsed ? 'var(--text-muted)' : '#FB923C',
                    borderColor: reactionUsed ? 'var(--border-subtle)' : 'rgba(251, 146, 60, 0.5)',
                    background: reactionUsed ? 'rgba(255,255,255,0.03)' : 'rgba(251, 146, 60, 0.14)',
                    flexShrink: 0,
                  }}
                >
                  <ShieldAlert size={11} /> R {reactionUsed ? '0/1' : '1/1'}
                </span>

                {/* แถบพลังงานแบบช่องบาร์ */}
                <div
                  className="badge-pill"
                  title={`${blueprint.resource?.nameTh || 'พลังงาน'} ${currentEnergy}/${maxEnergy} (ฟื้น +1 ทุกต้นเทิร์นตัวเอง)`}
                  style={{
                    padding: '3px 8px',
                    gap: 5,
                    borderColor: `${energyColor}55`,
                    background: 'rgba(10, 12, 20, 0.72)',
                    flexShrink: 0,
                  }}
                >
                  <span style={{ fontSize: '0.68rem', fontWeight: 700, color: energyColor, display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                    <Zap size={11} />
                    <span className="hide-mobile">{blueprint.resource?.nameTh || 'พลังงาน'}</span>
                  </span>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 2.5 }}>
                    {Array.from({ length: maxEnergy }).map((_, idx) => {
                      const filled = idx < currentEnergy;
                      const willSpend =
                        filled && previewEnergySpend > 0 && idx >= currentEnergy - previewEnergySpend;
                      return (
                        <span
                          key={`en-${idx}`}
                          style={{
                            width: maxEnergy > 8 ? 6 : 9,
                            height: 8,
                            borderRadius: 3,
                            background: willSpend
                              ? '#FB923C'
                              : filled
                                ? energyColor
                                : 'rgba(255, 255, 255, 0.1)',
                            border: willSpend
                              ? '1px solid #FFFBEB'
                              : filled
                                ? `1px solid ${energyColor}`
                                : '1px solid rgba(255, 255, 255, 0.14)',
                            boxShadow: willSpend
                              ? '0 0 8px #FB923C'
                              : filled
                                ? `0 0 7px ${energyColor}88`
                                : 'none',
                            transition: 'all 0.2s ease',
                          }}
                        />
                      );
                    })}
                  </div>
                  <span className="font-display" style={{ fontSize: '0.71rem', fontWeight: 700, color: '#FFFBEB' }}>
                    {currentEnergy}/{maxEnergy}
                  </span>
                </div>

                {isMyTurn &&
                  !isSelfDead &&
                  !actionUsed &&
                  !actionLock &&
                  !isMyCastAnimating &&
                  escapeStatuses.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      className="btn-gold"
                      disabled={castCooldown}
                      onClick={() => {
                        clearTargeting();
                        setPendingReaction(null);
                        triggerCooldown();
                        socketActions.escapeStatus({
                          roomCode: room.code,
                          tokenId: myToken.id,
                          statusId: st.id,
                        });
                      }}
                      style={{
                        padding: '4px 9px',
                        minHeight: 28,
                        fontSize: '0.71rem',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        flexShrink: 0,
                      }}
                    >
                      <Unlock size={12} /> สลัด {st.icon}
                    </button>
                  ))}

                {isSelfDead ? (
                  <span style={{ color: '#FDA4AF', fontWeight: 700, fontSize: '0.71rem', flexShrink: 0 }}>💀 สิ้นชีพ</span>
                ) : isMyCastAnimating ? (
                  <span style={{ color: 'var(--gold)', fontWeight: 700, fontSize: '0.71rem', flexShrink: 0 }}>✨ กำลังร่าย...</span>
                ) : !isMyTurn ? (
                  <span className="hide-mobile" style={{ color: '#FB923C', fontSize: '0.71rem', flexShrink: 0 }}>
                    โหมดอ่าน ({currentTurnDisplayName})
                  </span>
                ) : selectedToken && !isTargetDead ? (
                  <span className="hide-mobile" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.71rem', flexShrink: 0 }}>
                    <Crosshair size={12} color="#6EE7B7" />
                    <strong style={{ color: selectedToken.color }}>
                      {selectedToken.icon} {selectedDisplayName}
                    </strong>
                  </span>
                ) : null}
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={handleCycleRollMode}
                  style={{
                    minHeight: 30,
                    padding: '3px 8px',
                    fontSize: '0.7rem',
                    fontWeight: 700,
                    whiteSpace: 'nowrap',
                    color:
                      rollMode === 'avs' || (rollMode === 'normal' && hasAutoAvs && !hasAutoDis)
                        ? '#6EE7B7'
                        : rollMode === 'dis' || (rollMode === 'normal' && hasAutoDis && !hasAutoAvs)
                          ? '#FB7185'
                          : 'var(--text-muted)',
                    borderColor:
                      rollMode === 'avs'
                        ? '#6EE7B7'
                        : rollMode === 'dis'
                          ? '#FB7185'
                          : 'var(--border-subtle)',
                  }}
                  title="สลับโหมดทอย ปกติ / AVS / DIS (แสดงสถานะ AVS/DIS อัตโนมัติจากบัฟด้วย)"
                >
                  {rollModeDisplay}
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setGuideOpen(true)}
                  style={{
                    minHeight: 30,
                    padding: '3px 7px',
                    fontSize: '0.7rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 4,
                    color: 'var(--gold)',
                  }}
                  title="เปิดคู่มืออธิบาย Action, Reaction และระบบต่อสู้"
                >
                  <BookOpen size={12} />
                  <span className="hide-mobile">กติกา</span>
                </button>

                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    clearTargeting();
                    setPendingReaction(null);
                    setExpanded(false);
                  }}
                  style={{
                    minHeight: 30,
                    padding: '3px 7px',
                    fontSize: '0.7rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    color: 'var(--text-muted)',
                  }}
                  title="พับแถบสกิลลงเพื่อดูกระดานกว้างขึ้น"
                >
                  <span className="hide-mobile">พับ</span>
                  <ChevronDown size={14} />
                </button>
              </div>
            </div>

            {/* แถวหลัก: ฝั่งซ้าย = การ์ดสกิล | เส้นคั่น | ฝั่งขวา = ปุ่ม "จบเทิร์น" */}
            <div
              style={{
                display: 'flex',
                alignItems: 'stretch',
                gap: 7,
                minWidth: 0,
              }}
            >
              <div
                style={{
                  flex: 1,
                  minWidth: 0,
                  display: 'flex',
                  gap: 6,
                  overflowX: 'auto',
                  paddingBottom: 2,
                  paddingRight: 4,
                  scrollbarWidth: 'none',
                  touchAction: 'pan-x',
                }}
              >
                {blueprint.abilities.map((ab) => {
                  const roleMeta = getAbilityRoleMeta(ab);
                  const actionMeta = getAbilityActionType(ab);
                  const costMeta = formatAbilityCost(ab, myToken);
                  const isReaction = actionMeta.isReaction;
                  const isBurst = costMeta.type === 'burst';

                  const lockReason = getAbilityLockReason(ab);
                  const spentSlot = isReaction ? reactionUsed : actionUsed;
                  const isLocked = castCooldown || isMyCastAnimating || Boolean(lockReason);
                  const isArmed = armedAbility?.id === ab.id || pendingReaction?.id === ab.id;
                  const isBurstReady = isBurst && !isLocked && burstPct >= 100;
                  const accent = ab.vfxColor || roleMeta.color || '#F2C679';

                  return (
                    <div
                      key={ab.id}
                      role="button"
                      tabIndex={0}
                      aria-disabled={isLocked}
                      onClick={() => handleSkillClick(ab)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          handleSkillClick(ab);
                        }
                      }}
                      title={lockReason || ab.desc}
                      style={{
                        position: 'relative',
                        overflow: 'hidden',
                        flexShrink: 0,
                        padding: '7px 8px',
                        borderRadius: 12,
                        textAlign: 'left',
                        cursor: isLocked ? 'not-allowed' : 'pointer',
                        background: isArmed
                          ? `${accent}36`
                          : isBurstReady
                            ? `linear-gradient(135deg, ${accent}42, rgba(250, 204, 21, 0.24))`
                            : 'rgba(12, 14, 22, 0.86)',
                        border: `1.5px solid ${
                          isArmed
                            ? '#FFFBEB'
                            : isBurstReady
                              ? '#FACC15'
                              : isLocked
                                ? 'rgba(255, 255, 255, 0.14)'
                                : `${accent}AA`
                        }`,
                        boxShadow: isArmed
                          ? `0 0 18px ${accent}`
                          : isBurstReady
                            ? `0 0 18px ${accent}88`
                            : 'none',
                        color: 'var(--text-main)',
                        minWidth: isBurst ? 142 : 128,
                        transition: 'transform 0.12s ease, border-color 0.15s ease',
                      }}
                    >
                      {isBurst && (
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            width: `${burstPct}%`,
                            background: isBurstReady
                              ? `linear-gradient(90deg, ${accent}38, rgba(250, 204, 21, 0.34))`
                              : `linear-gradient(90deg, ${accent}22, ${accent}14)`,
                            pointerEvents: 'none',
                            transition: 'width 0.3s ease',
                          }}
                        />
                      )}

                      <div
                        style={{
                          position: 'relative',
                          zIndex: 1,
                          display: 'grid',
                          gap: 4,
                        }}
                      >
                        <div
                          style={{
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                            gap: 4,
                          }}
                        >
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4,
                              opacity: isLocked ? 0.45 : 1,
                            }}
                          >
                            <span
                              style={{
                                fontSize: '0.61rem',
                                fontWeight: 800,
                                padding: '1px 5px',
                                borderRadius: 5,
                                color: actionMeta.color,
                                background: actionMeta.bg,
                                border: `1px solid ${actionMeta.border}`,
                                letterSpacing: '0.02em',
                              }}
                            >
                              {actionMeta.slot}
                            </span>
                            <span style={{ fontSize: '0.63rem', color: 'var(--text-muted)', fontWeight: 700 }}>
                              {ab.tier}
                            </span>
                          </div>

                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                            <span
                              className="font-display"
                              style={{
                                fontSize: '0.66rem',
                                fontWeight: 700,
                                color: spentSlot
                                  ? 'var(--text-muted)'
                                  : isBurstReady
                                    ? '#FACC15'
                                    : 'var(--gold)',
                                opacity: isLocked ? 0.55 : 1,
                              }}
                            >
                              {spentSlot
                                ? 'ใช้แล้ว'
                                : isBurst
                                  ? isBurstReady
                                    ? 'READY'
                                    : `${burstPct}%`
                                  : costMeta.shortText}
                            </span>

                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectedAbility(ab);
                              }}
                              title={`ดูรายละเอียดของ ${ab.nameTh}`}
                              aria-label={`ดูรายละเอียด ${ab.nameTh}`}
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: '50%',
                                border: '1px solid rgba(242, 198, 121, 0.5)',
                                background: 'rgba(18, 20, 32, 0.94)',
                                color: 'var(--gold)',
                                fontSize: '0.74rem',
                                fontWeight: 800,
                                display: 'grid',
                                placeItems: 'center',
                                cursor: 'pointer',
                                padding: 0,
                                lineHeight: 1,
                                flexShrink: 0,
                              }}
                            >
                              ?
                            </button>
                          </div>
                        </div>

                        <div
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 5,
                            opacity: isLocked ? 0.45 : 1,
                          }}
                        >
                          <span
                            style={{
                              width: 21,
                              height: 21,
                              borderRadius: 6,
                              flexShrink: 0,
                              display: 'grid',
                              placeItems: 'center',
                              background: `${accent}24`,
                              border: `1px solid ${accent}66`,
                            }}
                          >
                            {isLocked ? (
                              <Lock size={11} color="var(--text-muted)" />
                            ) : (
                              <RoleIcon roleKey={roleMeta.key} size={12} color={accent} />
                            )}
                          </span>
                          <span
                            style={{
                              fontSize: '0.76rem',
                              fontWeight: 700,
                              whiteSpace: 'nowrap',
                              color: isBurstReady ? '#FFFBEB' : 'var(--text-main)',
                            }}
                          >
                            {ab.nameTh}
                          </span>
                        </div>

                        {isBurst ? (
                          <div style={{ display: 'grid', gap: 2, marginTop: 1 }}>
                            <div
                              style={{
                                width: '100%',
                                height: 5,
                                borderRadius: 999,
                                background: 'rgba(255, 255, 255, 0.12)',
                                overflow: 'hidden',
                              }}
                            >
                              <div
                                style={{
                                  width: `${burstPct}%`,
                                  height: '100%',
                                  borderRadius: 999,
                                  background: isBurstReady
                                    ? 'linear-gradient(90deg, #FACC15, #FFFBEB)'
                                    : `linear-gradient(90deg, ${accent}, #FACC15)`,
                                  boxShadow: isBurstReady ? '0 0 8px #FACC15' : 'none',
                                  transition: 'width 0.3s ease',
                                }}
                              />
                            </div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.62rem', color: isBurstReady ? '#FACC15' : 'var(--text-muted)' }}>
                              <span>{formatCardRangeLabel(ab)}</span>
                              <span className="font-display" style={{ fontWeight: 700 }}>{burstPct}/100%</span>
                            </div>
                          </div>
                        ) : (
                          <div
                            style={{
                              fontSize: '0.63rem',
                              color: 'var(--text-muted)',
                              display: 'flex',
                              justifyContent: 'space-between',
                              gap: 6,
                              opacity: isLocked ? 0.5 : 0.9,
                            }}
                          >
                            <span>{roleMeta.label}</span>
                            <span>{formatCardRangeLabel(ab)}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* เส้นคั่นชัดเจนระหว่างโซนสกิลกับปุ่มจบเทิร์น */}
              <div
                aria-hidden="true"
                style={{
                  width: 2,
                  flexShrink: 0,
                  alignSelf: 'stretch',
                  margin: '2px 1px',
                  borderRadius: 999,
                  background: isMyTurn
                    ? 'linear-gradient(180deg, rgba(242, 198, 121, 0.08) 0%, rgba(242, 198, 121, 0.72) 50%, rgba(242, 198, 121, 0.08) 100%)'
                    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0.24) 50%, rgba(255, 255, 255, 0.04) 100%)',
                  boxShadow: isMyTurn ? '0 0 10px rgba(242, 198, 121, 0.28)' : 'none',
                }}
              />

              {/* ฝั่งขวา: ปุ่ม "จบเทิร์น" */}
              <button
                type="button"
                disabled={!canEndTurn}
                onClick={handleEndTurn}
                title={
                  isMyCastAnimating
                    ? 'รอเอฟเฟกต์สกิลทำงานจบก่อนส่งเทิร์น'
                    : reactionPrompt?.pendingAttack
                      ? 'รอช่วง Reaction จบลงก่อน'
                      : !isMyTurn
                        ? `กำลังรอเทิร์นของ ${currentTurnDisplayName}`
                        : actionUsed
                          ? 'กดเพื่อส่งต่อเทิร์นให้ผู้เล่นคนถัดไป'
                          : 'กดเพื่อจบเทิร์นนี้ (ยังเหลือ 1 Action)'
                }
                style={{
                  flexShrink: 0,
                  minWidth: 'clamp(78px, 18vw, 126px)',
                  padding: '8px 9px',
                  borderRadius: 13,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: 4,
                  fontFamily: 'var(--font-body)',
                  cursor: canEndTurn ? 'pointer' : 'not-allowed',
                  border: canEndTurn
                    ? actionUsed
                      ? '2px solid #FFFBEB'
                      : '1.5px solid rgba(242, 198, 121, 0.82)'
                    : isMyCastAnimating
                      ? '1.5px solid rgba(242, 198, 121, 0.45)'
                      : '1.5px solid rgba(255, 255, 255, 0.12)',
                  background: canEndTurn
                    ? actionUsed
                      ? 'linear-gradient(135deg, #FACC15 0%, #F59E0B 55%, #EA580C 100%)'
                      : 'linear-gradient(135deg, rgba(242, 198, 121, 0.28) 0%, rgba(224, 150, 82, 0.2) 100%)'
                    : 'rgba(14, 16, 26, 0.72)',
                  color: canEndTurn
                    ? actionUsed
                      ? '#14100A'
                      : '#FFFBEB'
                    : isMyCastAnimating
                      ? 'var(--gold)'
                      : 'var(--text-muted)',
                  boxShadow: canEndTurn
                    ? actionUsed
                      ? '0 0 24px rgba(250, 204, 21, 0.55)'
                      : '0 0 14px rgba(242, 198, 121, 0.2)'
                    : 'none',
                  opacity: canEndTurn ? 1 : isMyCastAnimating ? 0.82 : 0.52,
                  transition: 'transform 0.12s ease, box-shadow 0.2s ease, filter 0.15s ease',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.84rem', fontWeight: 800, whiteSpace: 'nowrap' }}>
                  <span>{isMyCastAnimating ? 'กำลังร่าย' : isMyTurn ? 'จบเทิร์น' : 'รอเทิร์น'}</span>
                  {isMyCastAnimating ? (
                    <Loader2 size={14} className="dice-orb-spinning" />
                  ) : (
                    <SkipForward size={15} />
                  )}
                </div>
                <span
                  style={{
                    fontSize: '0.62rem',
                    fontWeight: 700,
                    opacity: canEndTurn ? 0.9 : 0.75,
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    maxWidth: '100%',
                  }}
                >
                  {isSelfDead
                    ? 'สิ้นชีพแล้ว'
                    : isMyCastAnimating
                      ? 'รอเอฟเฟกต์จบ'
                      : !isMyTurn
                        ? currentTurnDisplayName
                        : actionUsed
                          ? 'พร้อมส่งเทิร์น'
                          : 'เหลือ 1 Action'}
                </span>
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* หน้าต่างป๊อปอัปปุ่ม "?" แสดงรายละเอียดการทำงานของสกิลทุกอย่าง */}
      {inspectedAbility && (() => {
        const ab = inspectedAbility;
        const roleMeta = getAbilityRoleMeta(ab);
        const actionMeta = getAbilityActionType(ab);
        const costMeta = formatAbilityCost(ab, myToken);
        const notes = getAbilitySpecialNotes(ab);
        const accent = ab.vfxColor || roleMeta.color || '#F2C679';

        return (
          <div
            className="sheet-backdrop"
            onClick={() => setInspectedAbility(null)}
            style={{
              zIndex: 58,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16,
            }}
          >
            <div
              className="glass-panel hud-interactive"
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 'min(440px, 100%)',
                maxHeight: '82dvh',
                overflowY: 'auto',
                padding: '16px 18px',
                borderColor: `${accent}88`,
                boxShadow: `0 0 36px ${accent}33`,
                display: 'grid',
                gap: 11,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                  <div
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: 11,
                      display: 'grid',
                      placeItems: 'center',
                      background: `${accent}26`,
                      border: `1.5px solid ${accent}`,
                      flexShrink: 0,
                    }}
                  >
                    <RoleIcon roleKey={roleMeta.key} size={19} color={accent} />
                  </div>
                  <div>
                    <div style={{ fontSize: '0.98rem', fontWeight: 700, color: '#FFFBEB' }}>
                      {ab.nameTh}
                    </div>
                    <div className="font-display" style={{ fontSize: '0.72rem', color: accent }}>
                      {ab.name} · ระดับ {ab.tier}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => setInspectedAbility(null)}
                  style={{ padding: 6, minWidth: 34, minHeight: 34 }}
                >
                  <X size={16} />
                </button>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                <span
                  className="badge-pill"
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    color: actionMeta.color,
                    background: actionMeta.bg,
                    borderColor: actionMeta.border,
                  }}
                >
                  {actionMeta.labelTh}
                </span>
                <span
                  className="badge-pill"
                  style={{ fontSize: '0.72rem', color: accent, borderColor: `${accent}66` }}
                >
                  {roleMeta.label}
                </span>
                <span className="badge-pill" style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>
                  {costMeta.detailText}
                </span>
              </div>

              <div
                style={{
                  padding: '9px 11px',
                  borderRadius: 10,
                  background: 'rgba(10, 12, 20, 0.72)',
                  border: '1px solid var(--border-subtle)',
                  display: 'grid',
                  gap: 6,
                  fontSize: '0.78rem',
                }}
              >
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>ระยะและพื้นที่: </span>
                  <strong style={{ color: '#FFFBEB' }}>{formatAbilityRange(ab)}</strong>
                </div>
                <div>
                  <span style={{ color: 'var(--text-muted)' }}>การทอยและผลลัพธ์: </span>
                  <strong style={{ color: '#6EE7B7' }}>{formatAbilityRoll(ab)}</strong>
                </div>
                {ab.statusApplied && (
                  <div>
                    <span style={{ color: 'var(--text-muted)' }}>สถานะที่ทำให้ติด: </span>
                    <strong style={{ color: '#C084FC' }}>{ab.statusApplied.label || ab.statusApplied.id}</strong>
                  </div>
                )}
              </div>

              <div style={{ fontSize: '0.82rem', lineHeight: 1.55, color: 'var(--text-main)' }}>
                {ab.desc}
              </div>

              {notes.length > 0 && (
                <div style={{ display: 'grid', gap: 5 }}>
                  <div style={{ fontSize: '0.73rem', fontWeight: 700, color: 'var(--gold)' }}>
                    เงื่อนไขและลูกเล่นพิเศษ
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
                    {notes.map((note, idx) => (
                      <span
                        key={idx}
                        className="badge-pill"
                        style={{
                          fontSize: '0.71rem',
                          borderColor: `${accent}44`,
                          background: `${accent}14`,
                          whiteSpace: 'normal',
                        }}
                      >
                        ✦ {note}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* หน้าต่างคู่มือกติกา Action / Reaction / Movement / Burst / AVS */}
      {guideOpen && (
        <div
          className="sheet-backdrop"
          onClick={() => setGuideOpen(false)}
          style={{
            zIndex: 58,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
        >
          <div
            className="glass-panel hud-interactive"
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(520px, 100%)',
              maxHeight: '84dvh',
              overflowY: 'auto',
              padding: '16px 18px',
              display: 'grid',
              gap: 10,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <BookOpen size={18} color="var(--gold)" />
                <div>
                  <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--gold)' }}>
                    คู่มือกติกาการต่อสู้ Cinzel Horizon
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    สรุปการทำงานของ Action, Reaction, ระยะเดิน, พลังงาน และท่าไม้ตาย
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setGuideOpen(false)}
                style={{ padding: 6, minWidth: 34, minHeight: 34 }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'grid', gap: 8 }}>
              {COMBAT_GLOSSARY.map((item) => (
                <div
                  key={item.id}
                  style={{
                    padding: '10px 12px',
                    borderRadius: 11,
                    background: 'rgba(10, 12, 20, 0.72)',
                    border: `1px solid ${item.color}44`,
                    display: 'grid',
                    gap: 4,
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: '0.82rem', fontWeight: 700, color: item.color }}>
                    <RoleIcon roleKey={item.iconKey} size={14} color={item.color} />
                    <span>{item.title}</span>
                  </div>
                  <div style={{ fontSize: '0.76rem', fontWeight: 600, color: '#FFFBEB' }}>
                    {item.summary}
                  </div>
                  <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    {item.details}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}