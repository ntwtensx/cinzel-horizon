import { useEffect, useMemo, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Crosshair,
  Flame,
  Footprints,
  Heart,
  HelpCircle,
  Loader2,
  Lock,
  Shield,
  ShieldAlert,
  SkipForward,
  Skull,
  Sparkles,
  Star,
  Swords,
  Unlock,
  Wind,
  X,
  Zap,
} from 'lucide-react';
import {
  BOARD_CONFIG,
  areTokensAllies,
  areTokensEnemies,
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

function cleanUiText(raw) {
  return String(raw || '')
    .replace(/[():;]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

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
    return `แตะเลือกทิศทางบนกระดาน ลำแสงกว้าง ${spec.widthFt ?? 3} ช่องสุดขอบแมพ`;
  }
  if (shape === 'circle') return `แตะช่องพื้นหรือเป้าหมายในระยะ ${r} ft พื้นที่ ${dim}×${dim}`;
  if (shape === 'self_aura') return `พื้นที่รอบตัว ${dim}×${dim} รัศมี ${rad} ft กดยืนยันเพื่อร่าย`;
  if (shape === 'self') return 'มีผลกับตัวเองทันที กดยืนยันเพื่อร่าย';
  if (spec.affects === 'allies') return `แตะเพื่อนร่วมทีมหรือตัวเองในระยะ ${r} ft`;
  return `แตะศัตรูในระยะ ${r} ft เพื่อโจมตี`;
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

export default function ActionHotbar({ character, isMobile = false, onExpandedChange }) {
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
  const pvpMode = useCombatStore((s) => s.pvpMode);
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

  const [expanded, setExpanded] = useState(isMyTurn);
  const prevIsMyTurnRef = useRef(isMyTurn);
  const prevSelectedTokenIdRef = useRef(selectedTokenId);

  useEffect(() => {
    if (isMyTurn !== prevIsMyTurnRef.current) {
      prevIsMyTurnRef.current = isMyTurn;
      setExpanded(isMyTurn);
    }
  }, [isMyTurn]);

  useEffect(() => {
    onExpandedChange?.(expanded);
  }, [expanded, onExpandedChange]);

  // บนมือถือ: แตะดูโทเคนให้พับแถบสกิลอัตโนมัติ (ยกเว้นตอนกำลังเล็งเป้าสกิลหรือยืนยัน Reaction)
  useEffect(() => {
    const prevSel = prevSelectedTokenIdRef.current;
    prevSelectedTokenIdRef.current = selectedTokenId;
    if (
      isMobile &&
      selectedTokenId &&
      selectedTokenId !== prevSel &&
      !targetingAbility &&
      !pendingReaction
    ) {
      setExpanded(false);
    }
  }, [isMobile, selectedTokenId, targetingAbility, pendingReaction]);

  const handleExpandHotbar = () => {
    if (isMobile && !targetingAbility && useRoomStore.getState().selectedTokenId) {
      useRoomStore.getState().selectToken(null);
    }
    setExpanded(true);
  };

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

  // สีหลัก 1 สี และพาเลตต์ 3 สีสำหรับพื้นหลังไล่เฉดบางๆ ประจำตัวละคร
  const primaryColor = blueprint.color || '#F2C679';
  const [p1, p2, p3] =
    Array.isArray(blueprint.palette) && blueprint.palette.length >= 3
      ? blueprint.palette
      : [primaryColor, primaryColor, '#1D2A43'];
  const hotbarSurfaceBg = `linear-gradient(125deg, ${p1}24 0%, ${p2}1C 52%, ${p3}2B 100%), rgba(16, 19, 31, 0.92)`;
  const cardSurfaceBg = `linear-gradient(135deg, ${p1}1A 0%, ${p2}14 52%, ${p3}22 100%), rgba(12, 14, 24, 0.88)`;

  const isSelfDead = (myToken.hp ?? 0) <= 0;
  const myEntry = order.find((o) => o.tokenId === myToken.id);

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
  const energyColor = primaryColor;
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

  const isSelectedNadiaEnsnared = Boolean(
    selectedToken &&
      areTokensEnemies(myToken, selectedToken, pvpMode) &&
      (selectedToken.statuses || []).some(
        (s) => s.id === 'ensnared' && (s.nadiaEnsnare || s.sourceCharacterId === 'nadia')
      )
  );
  const hasAutoAvs =
    myStatuses.some((s) => s.id === 'valor_avs' || s.id === 'stealth') ||
    Boolean(
      selectedToken &&
        areTokensEnemies(myToken, selectedToken, pvpMode) &&
        (selectedToken.statuses || []).some((s) => s.id === 'conductive')
    ) ||
    (myToken.characterId !== 'nadia' && isSelectedNadiaEnsnared);
  const hasAutoDis = Boolean(
    selectedToken &&
      areTokensEnemies(myToken, selectedToken, pvpMode) &&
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

  const getAbilityLockReason = (ability) => {
    if (isSelfDead) return 'ตัวละครสิ้นชีพแล้ว ไม่สามารถใช้งานได้';
    if (actionLock) {
      return `ติดสถานะ ${actionLock.label} ไม่สามารถใช้สกิลได้`;
    }

    if (ability.flags?.movement === 'dash_to_target' && moveLock) {
      return `ติดสถานะ ${moveLock.label} ไม่สามารถพุ่งประชิดได้`;
    }

    if (ability.roll?.effectType === 'aegis_dome' && ability.flags?.maxOneDome && hasActiveDome) {
      return 'ม่านดารากาลพิทักษ์เดิมยังทำงานอยู่ (กำลังโฟกัสค้างอยู่ — เดินหรือใช้สกิลอื่นเพื่อยกเลิก)';
    }

    const costMeta = formatAbilityCost(ability, myToken);
    if (costMeta.insufficient) {
      return costMeta.type === 'burst'
        ? `เกจ Burst ยังไม่เต็ม 100% ปัจจุบัน ${burstPct}%`
        : costMeta.type === 'energy'
          ? `พลังงานไม่พอ ต้องการ ${costMeta.amount} ช่อง ปัจจุบัน ${currentEnergy}/${maxEnergy}`
          : `ใช้ท่า ${ability.nameTh} ครบโควต้าแล้ว`;
    }

    const isReaction = ability.category === 'reaction';
    if (isReaction) {
      if (reactionUsed) {
        return 'ใช้โควต้า Reaction ในรอบนี้ไปแล้ว';
      }
      if (isMyTurn) {
        const canUseOwnTurn =
          Boolean(ability.flags?.usableInOwnTurn) || ability.flags?.trigger === 'ANYTIME';
        if (!canUseOwnTurn) {
          return `ท่า Reaction ${ability.nameTh} ใช้ได้เฉพาะนอกเทิร์นเท่านั้น`;
        }
      }
      return '';
    }

    if (reactionPrompt?.pendingAttack) {
      return 'รอจังหวะตอบสนองของเป้าหมาย ใช้ได้เฉพาะท่า Reaction';
    }
    if (!isMyTurn) {
      return 'ยังไม่ถึงเทิร์นของคุณ นอกเทิร์นใช้ได้เฉพาะท่า Reaction';
    }
    if (actionUsed) {
      return 'ใช้ Main Action ในเทิร์นนี้ไปแล้ว เดินต่อหรือกดจบเทิร์น';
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

  const resolvePendingReactionAutoTarget = (ab) => {
    if (!reactionPrompt?.pendingAttack) return null;
    const shape = ab.targeting?.shape || 'single';
    const affects = ab.targeting?.affects || 'enemies';
    if (shape === 'self' || shape === 'self_aura' || shape === 'tile') return null;

    const rangeFt = Number(ab.targeting?.rangeFt ?? 0);
    if (affects === 'allies') {
      const targetId = reactionPrompt.targetTokenId || myToken.id;
      const targetTok = tokens.find((t) => t.id === targetId && (t.hp ?? 0) > 0) || null;
      if (
        targetTok &&
        areTokensAllies(myToken, targetTok, pvpMode) &&
        (rangeFt <= 0 || getTokenDistanceFt(myToken, targetTok) <= rangeFt)
      ) {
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
        quickConfirmLabel = `ยิงลำแสงช่อง ${aim.col} · ${aim.row}`;
        quickConfirmPayload = { targetId: myToken.id, targetTile: aim };
      }
    } else if (armedShape === 'tile' && hoverTile && isInsideBoard(hoverTile.col, hoverTile.row, mapCols, mapRows)) {
      const dist = getGridDistanceFt(Math.round(myToken.col), Math.round(myToken.row), hoverTile.col, hoverTile.row);
      if (dist > 0 && (armedRange <= 0 || dist <= armedRange)) {
        canQuickConfirm = true;
        quickConfirmLabel = `วาร์ปไปช่อง ${hoverTile.col} · ${hoverTile.row}`;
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
          quickConfirmLabel = `ร่ายลงช่อง ${center.col} · ${center.row}`;
          quickConfirmPayload = { targetId: selectedToken?.id || myToken.id, targetTile: center };
        }
      }
    } else if (['single', 'chain'].includes(armedShape) && selectedToken && !isTargetDead) {
      const dist = getTokenDistanceFt(myToken, selectedToken);
      const validSide =
        armedAffects === 'enemies'
          ? areTokensEnemies(myToken, selectedToken, pvpMode)
          : armedAffects === 'allies'
            ? areTokensAllies(myToken, selectedToken, pvpMode)
            : selectedToken.role !== 'npc';
      const inRange = armedRange <= 0 || selectedToken.id === myToken.id || dist <= armedRange;
      if (validSide && inRange) {
        canQuickConfirm = true;
        quickConfirmLabel = `ร่ายใส่ ${selectedDisplayName}`;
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
          ? 'ปกติ หักล้าง'
          : hasAutoAvs
            ? 'ปกติ · AVS'
            : hasAutoDis
              ? 'ปกติ · DIS'
              : 'ปกติ';

  return (
    <>
      <AnimatePresence mode="wait" initial={false}>
        {!expanded ? (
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
              onClick={handleExpandHotbar}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  handleExpandHotbar();
                }
              }}
              className="glass-panel hud-interactive action-hotbar-collapsed"
              title="แตะเพื่อเปิดแถบสกิล"
              style={{
                padding: '6px 12px',
                minHeight: 38,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 9,
                maxWidth: '100%',
                cursor: 'pointer',
                background: hotbarSurfaceBg,
                boxShadow: isMyTurn ? `0 0 20px ${primaryColor}3D` : undefined,
              }}
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                {isSelfDead ? (
                  <Skull size={14} color="#FDA4AF" />
                ) : (
                  <Swords size={14} color={isMyTurn ? primaryColor : 'var(--text-muted)'} />
                )}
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
                    ? 'สิ้นชีพ'
                    : isMyTurn
                      ? 'เทิร์นของคุณ'
                      : `รอเทิร์น ${currentTurnDisplayName}`}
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
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 3,
                    whiteSpace: 'nowrap',
                  }}
                >
                  <Star size={11} /> {burstPct}%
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
                  color: primaryColor,
                  paddingLeft: 8,
                  borderLeft: '1px solid rgba(255, 255, 255, 0.14)',
                  whiteSpace: 'nowrap',
                }}
              >
                <span>{isMyTurn ? 'เปิดสกิล' : 'ดูสกิล'}</span>
                <ChevronUp size={14} />
              </span>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="hotbar-expanded"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 14 }}
            transition={{ duration: 0.18 }}
            className="glass-panel hud-interactive action-hotbar-expanded"
            style={{
              padding: '9px 10px',
              display: 'grid',
              gap: 7,
              maxWidth: '100%',
              background: hotbarSurfaceBg,
              boxShadow: isMyTurn ? `0 12px 36px rgba(0,0,0,0.52), 0 0 24px ${primaryColor}28` : undefined,
            }}
          >
            {/* แถบ HP / EP จิ๋ว 1 บรรทัดบนหัวแถบสกิลเฉพาะมือถือ (แทน CharacterDock ตอนกางสกิล) */}
            {isMobile && myToken && (
              <div
                data-mobile-mini-vitals="true"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 6,
                  padding: '3px 8px',
                  borderRadius: 8,
                  background: 'rgba(8, 10, 18, 0.68)',
                  border: `1px solid ${primaryColor}3D`,
                  fontSize: '0.68rem',
                  lineHeight: 1.2,
                }}
              >
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, minWidth: 0, flexWrap: 'wrap' }}>
                  <span
                    style={{
                      color:
                        (myToken.hp ?? 0) <= 0
                          ? '#FDA4AF'
                          : (myToken.hp ?? 0) <= Math.max(1, myToken.maxHp ?? 1) * 0.35
                            ? '#FB7185'
                            : '#6EE7B7',
                      fontWeight: 700,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 3,
                    }}
                  >
                    <Heart size={10} />
                    <span>HP {myToken.hp ?? 0}/{myToken.maxHp ?? 0}</span>
                    {(myToken.shield ?? 0) > 0 && (
                      <span style={{ color: '#6EE7B7', display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                        <Shield size={10} />
                        <span>{myToken.shield}</span>
                      </span>
                    )}
                  </span>

                  <span style={{ color: energyColor, fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 2 }}>
                    <Zap size={10} />
                    <span>EP {currentEnergy}/{maxEnergy}</span>
                  </span>
                </div>

                <span
                  className="font-display"
                  style={{
                    fontWeight: 700,
                    color: burstPct >= 100 ? '#FACC15' : 'var(--text-muted)',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 2,
                    flexShrink: 0,
                  }}
                >
                  <Star size={10} /> {burstPct}%
                </span>
              </div>
            )}

            {/* ยืนยันก่อนใช้ Reaction */}
            {pendingReaction && pendingCost && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '8px 11px',
                  borderRadius: 10,
                  background: 'rgba(251, 146, 60, 0.16)',
                  border: '1.5px solid rgba(251, 146, 60, 0.72)',
                }}
              >
                <div style={{ display: 'grid', gap: 2, minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: '0.76rem', fontWeight: 700, color: '#FDBA74', flexWrap: 'wrap' }}>
                    <AlertTriangle size={14} color="#FB923C" />
                    <span>ยืนยัน Reaction {pendingReaction.nameTh}</span>
                    {pendingAutoTarget && (
                      <span style={{ color: '#6EE7B7', fontSize: '0.71rem' }}>
                        ใส่ {pendingAutoTarget.name}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: '#FFFBEB', lineHeight: 1.38 }}>
                    {cleanUiText(getAbilityShortSummary(pendingReaction))}
                  </div>
                  <div style={{ fontSize: '0.69rem', color: '#FDE68A' }}>
                    ใช้{' '}
                    <strong>
                      {pendingCost.type === 'energy'
                        ? `พลังงาน ${pendingCost.amount} ช่อง คงเหลือ ${pendingCost.afterEnergy}/${maxEnergy}`
                        : pendingCost.type === 'per_combat' || pendingCost.type === 'short_rest'
                          ? `โควต้าท่านี้ 1 ครั้ง คงเหลือ ${Math.max(0, (pendingCost.remainingUses ?? 1) - 1)}/${pendingCost.maxUses}`
                          : 'ไม่เสียพลังงาน'}
                    </strong>{' '}
                    และโควต้า Reaction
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

            {/* แถบโหมดเล็งสกิล */}
            {armedAbility && !pendingReaction && (
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 8,
                  flexWrap: 'wrap',
                  padding: '8px 11px',
                  borderRadius: 10,
                  background: `${primaryColor}20`,
                  border: `1px solid ${primaryColor}88`,
                }}
              >
                <div style={{ display: 'grid', gap: 2, minWidth: 0, flex: '1 1 200px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', fontSize: '0.76rem' }}>
                    <Crosshair size={14} color={primaryColor} style={{ flexShrink: 0 }} />
                    <strong style={{ color: primaryColor }}>
                      {getAbilityActionType(armedAbility).slot} · {armedAbility.nameTh}
                    </strong>
                    <span style={{ color: 'var(--text-main)', fontSize: '0.72rem' }}>
                      {getTargetingHint(armedAbility)}
                    </span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'rgba(245, 239, 230, 0.86)', paddingLeft: 20, lineHeight: 1.38 }}>
                    {cleanUiText(getAbilityShortSummary(armedAbility))}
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
                      gap: 4,
                      color: primaryColor,
                    }}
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

            {/* แถบสถานะ Action Economy */}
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
                    <Lock size={11} /> ห้ามออกสกิล {actionLock.label}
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

                <div
                  className="badge-pill"
                  title={`${blueprint.resource?.nameTh || 'พลังงาน'} ${currentEnergy}/${maxEnergy} ฟื้น +1 ทุกต้นเทิร์น`}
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
                      <Unlock size={12} /> สลัด {st.label}
                    </button>
                  ))}

                {isSelfDead ? (
                  <span style={{ color: '#FDA4AF', fontWeight: 700, fontSize: '0.71rem', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Skull size={12} /> สิ้นชีพ
                  </span>
                ) : isMyCastAnimating ? (
                  <span style={{ color: primaryColor, fontWeight: 700, fontSize: '0.71rem', flexShrink: 0, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                    <Sparkles size={12} /> กำลังร่าย
                  </span>
                ) : !isMyTurn ? (
                  <span className="hide-mobile" style={{ color: '#FB923C', fontSize: '0.71rem', flexShrink: 0 }}>
                    รอเทิร์น {currentTurnDisplayName}
                  </span>
                ) : selectedToken && !isTargetDead ? (
                  <span className="hide-mobile" style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.71rem', flexShrink: 0 }}>
                    <Crosshair size={12} color="#6EE7B7" />
                    <strong style={{ color: selectedToken.color }}>
                      {selectedDisplayName}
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
                  title="สลับโหมดทอย ปกติ AVS หรือ DIS"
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
                    color: primaryColor,
                  }}
                  title="กติกาการต่อสู้"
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
                  title="พับแถบสกิล"
                >
                  <span className="hide-mobile">พับ</span>
                  <ChevronDown size={14} />
                </button>
              </div>
            </div>

            {/* แถวหลัก การ์ดสกิลสีหลัก 1 สี + ปุ่มจบเทิร์น */}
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
                  const accent = primaryColor;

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
                        padding: '7px 9px',
                        borderRadius: 12,
                        textAlign: 'left',
                        cursor: isLocked ? 'not-allowed' : 'pointer',
                        background: isArmed
                          ? `linear-gradient(135deg, ${accent}42, rgba(16, 19, 31, 0.9))`
                          : isBurstReady
                            ? `linear-gradient(135deg, ${accent}44, rgba(250, 204, 21, 0.24))`
                            : cardSurfaceBg,
                        border: `1.5px solid ${
                          isArmed
                            ? '#FFFBEB'
                            : isBurstReady
                              ? '#FACC15'
                              : isLocked
                                ? 'rgba(255, 255, 255, 0.14)'
                                : `${accent}B8`
                        }`,
                        boxShadow: isArmed
                          ? `0 0 18px ${accent}`
                          : isBurstReady
                            ? `0 0 16px ${accent}88`
                            : 'none',
                        color: 'var(--text-main)',
                        minWidth: isBurst ? 144 : 130,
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
                              : `linear-gradient(90deg, ${accent}24, ${accent}12)`,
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
                                    : accent,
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
                              title={`ดูรายละเอียด ${ab.nameTh}`}
                              aria-label={`ดูรายละเอียด ${ab.nameTh}`}
                              style={{
                                width: 24,
                                height: 24,
                                borderRadius: '50%',
                                border: `1px solid ${accent}66`,
                                background: 'rgba(18, 20, 32, 0.92)',
                                color: accent,
                                fontSize: '0.72rem',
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
                              border: `1px solid ${accent}77`,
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

              <div
                aria-hidden="true"
                style={{
                  width: 2,
                  flexShrink: 0,
                  alignSelf: 'stretch',
                  margin: '2px 1px',
                  borderRadius: 999,
                  background: isMyTurn
                    ? `linear-gradient(180deg, ${primaryColor}14 0%, ${primaryColor}AA 50%, ${primaryColor}14 100%)`
                    : 'linear-gradient(180deg, rgba(255, 255, 255, 0.04) 0%, rgba(255, 255, 255, 0.22) 50%, rgba(255, 255, 255, 0.04) 100%)',
                }}
              />

              <button
                type="button"
                disabled={!canEndTurn}
                onClick={handleEndTurn}
                title={
                  isMyCastAnimating
                    ? 'รอเอฟเฟกต์สกิลทำงานจบ'
                    : reactionPrompt?.pendingAttack
                      ? 'รอจังหวะตอบสนองจบลงก่อน'
                      : !isMyTurn
                        ? `รอเทิร์น ${currentTurnDisplayName}`
                        : actionUsed
                          ? 'ส่งต่อเทิร์นให้ผู้เล่นคนถัดไป'
                          : 'จบเทิร์นนี้ ยังเหลือ 1 Action'
                }
                style={{
                  flexShrink: 0,
                  minWidth: 'clamp(78px, 18vw, 124px)',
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
                      : `1.5px solid ${primaryColor}CC`
                    : isMyCastAnimating
                      ? `1.5px solid ${primaryColor}66`
                      : '1.5px solid rgba(255, 255, 255, 0.12)',
                  background: canEndTurn
                    ? actionUsed
                      ? 'linear-gradient(135deg, #FACC15 0%, #F59E0B 55%, #EA580C 100%)'
                      : `linear-gradient(135deg, ${primaryColor}38 0%, ${primaryColor}1E 100%)`
                    : 'rgba(14, 16, 26, 0.72)',
                  color: canEndTurn
                    ? actionUsed
                      ? '#14100A'
                      : '#FFFBEB'
                    : isMyCastAnimating
                      ? primaryColor
                      : 'var(--text-muted)',
                  boxShadow: canEndTurn
                    ? actionUsed
                      ? '0 0 22px rgba(250, 204, 21, 0.52)'
                      : `0 0 14px ${primaryColor}30`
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
                    ? 'สิ้นชีพ'
                    : isMyCastAnimating
                      ? 'รอเอฟเฟกต์'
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

      {/* ป๊อปอัปรายละเอียดสกิล */}
      {inspectedAbility && (() => {
        const ab = inspectedAbility;
        const roleMeta = getAbilityRoleMeta(ab);
        const actionMeta = getAbilityActionType(ab);
        const costMeta = formatAbilityCost(ab, myToken);
        const notes = getAbilitySpecialNotes(ab);
        const accent = primaryColor;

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
                background: hotbarSurfaceBg,
                boxShadow: `0 0 34px ${accent}33`,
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
                  aria-label="ปิดหน้าต่าง"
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
                  {cleanUiText(actionMeta.labelTh)}
                </span>
                <span
                  className="badge-pill"
                  style={{ fontSize: '0.72rem', color: accent, borderColor: `${accent}66` }}
                >
                  {roleMeta.label}
                </span>
                <span className="badge-pill" style={{ fontSize: '0.72rem', color: 'var(--gold)' }}>
                  {cleanUiText(costMeta.detailText)}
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
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-muted)' }}>ระยะและพื้นที่</span>
                  <strong style={{ color: '#FFFBEB' }}>{formatAbilityRange(ab)}</strong>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <span style={{ color: 'var(--text-muted)' }}>การทอยและผลลัพธ์</span>
                  <strong style={{ color: '#6EE7B7' }}>{formatAbilityRoll(ab)}</strong>
                </div>
                {ab.statusApplied && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    <span style={{ color: 'var(--text-muted)' }}>สถานะที่ทำให้ติด</span>
                    <strong style={{ color: '#C084FC' }}>{ab.statusApplied.label || ab.statusApplied.id}</strong>
                  </div>
                )}
              </div>

              <div style={{ fontSize: '0.82rem', lineHeight: 1.55, color: 'var(--text-main)' }}>
                {ab.desc}
              </div>

              {notes.length > 0 && (
                <div style={{ display: 'grid', gap: 5 }}>
                  <div style={{ fontSize: '0.73rem', fontWeight: 700, color: accent }}>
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
                        <Sparkles size={10} color={accent} style={{ flexShrink: 0 }} />
                        <span>{cleanUiText(note)}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* คู่มือกติกาการต่อสู้ */}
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
                <div style={{ fontSize: '0.96rem', fontWeight: 700, color: 'var(--gold)' }}>
                  กติกาการต่อสู้
                </div>
              </div>
              <button
                type="button"
                className="btn-ghost"
                onClick={() => setGuideOpen(false)}
                aria-label="ปิดหน้าต่าง"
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
                    <span>{cleanUiText(item.title)}</span>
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