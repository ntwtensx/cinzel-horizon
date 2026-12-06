import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Stage,
  Layer,
  Rect,
  Line,
  Circle,
  Group,
  Text,
  Label,
  Tag,
} from 'react-konva';
import Konva from 'konva';
import {
  BOARD_CONFIG,
  areTokensAllies,
  areTokensEnemies,
  canOccupyFootprint,
  findShortestPathFt,
  getGridDistanceFt,
  getFrontBox2x2Tiles, getLineBeamTiles,
  getTokenCenterPx,
  getTokenDistanceFt,
  getTokenOccupiedTiles,
  getTokenSpan,
  gridToCenterPx,
  isInsideBoard,
  isWithinRadiusFt,
  pxToTokenGridPos,
  snapToGrid,
} from '@shared/gameRules.js';
import {
  isTileFogged,
  tileKey,
} from '@shared/mapPresets.js';
import { getDisplayTokenName } from '@shared/tokenForge.js';
import {
  computeSceneVisibility,
  getMovementBlockReason,
} from '@shared/visionEngine.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import {
  useMapStore,
  applyVfxOverrides,
  applyZoneOverrides,
} from '../../store/useMapStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { HEAVY_STYLES, getVfxTimeline } from '../../utils/vfxTimeline.js';
import TokenNode from './TokenNode.jsx';
import CrewpointLayer from './CrewpointLayer.jsx';
import { useCrewpointStore } from '../../store/useCrewpointStore.js';
import AmbientBoardLayer from './AmbientBoardLayer.jsx';
import SkillVfxLayer, { AnimatedGroundZones } from './SkillVfxLayer.jsx';
import OverheadDiceVfx from './OverheadDiceVfx.jsx';
import MapBackgroundLayer from './MapBackgroundLayer.jsx';
import {
  MapWallsOverlay,
  MapLowObstaclesOverlay,
  MapLightGlowOverlay,
  MapSpawnOverlay,
  MapDoorsOverlay,
  MapPortalsOverlay,
  MapFogOverlay,
  MapDynamicVisionOverlay,
  MapBrushCursor,
} from './MapOverlayLayer.jsx';

if (typeof window !== 'undefined') {
  Konva.pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
}

const PAINT_BRUSH_MODES = new Set([
  'wall_add',
  'low_obstacle_add',
  'wall_remove',
  'fog_hide',
  'fog_reveal',
]);

function getTouchDistance(t1, t2) {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
}

function getTouchCenter(t1, t2) {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
}

function getAreaBoxPx(centerCol, centerRow, radiusFt, cols, rows, tileSize, pad = 3) {
  const c = Math.round(centerCol);
  const r = Math.round(centerRow);
  const minCol = Math.max(0, c - radiusFt);
  const maxCol = Math.min(cols - 1, c + radiusFt);
  const minRow = Math.max(0, r - radiusFt);
  const maxRow = Math.min(rows - 1, r + radiusFt);

  return {
    x: minCol * tileSize + pad,
    y: minRow * tileSize + pad,
    width: (maxCol - minCol + 1) * tileSize - pad * 2,
    height: (maxRow - minRow + 1) * tileSize - pad * 2,
  };
}

function checkFootprintBlocked(map, col, row, span = 1) {
  const baseC = Math.round(col);
  const baseR = Math.round(row);
  for (let dc = 0; dc < span; dc++) {
    for (let dr = 0; dr < span; dr++) {
      const reason = getMovementBlockReason(map, baseC + dc, baseR + dr);
      if (reason) return reason;
    }
  }
  return '';
}

function formatBlockShortLabel(reason = '') {
  if (!reason) return '🚫 เดินไม่ได้!';
  if (reason.includes('ทับ')) return '🚫 ทับตัวอื่น!';
  if (reason.startsWith('🚪') || reason.includes('ประตู')) return '🚪 ประตูปิด!';
  if (reason.startsWith('🌊')) return '🌊 ขวางทาง!';
  if (reason.includes('เส้นทาง')) return '🧱 อ้อมไม่ได้!';
  return '🧱 กำแพง!';
}

function PingRipple({ ping }) {
  const ringRef = useRef(null);

  useEffect(() => {
    const node = ringRef.current;
    if (!node) return;
    const tween = new Konva.Tween({
      node,
      duration: 1.25,
      radius: 56,
      opacity: 0,
      easing: Konva.Easings.EaseOut,
    });
    tween.play();
    return () => tween.destroy();
  }, []);

  return (
    <Group x={ping.x} y={ping.y} listening={false}>
      <Circle
        ref={ringRef}
        radius={8}
        stroke={ping.color || '#F2C679'}
        strokeWidth={3}
        opacity={0.95}
        perfectDrawEnabled={false}
      />
      <Circle radius={4} fill={ping.color || '#F2C679'} perfectDrawEnabled={false} />
      <Text
        text={ping.playerName}
        x={-40}
        y={10}
        width={80}
        align="center"
        fontSize={11}
        fontFamily="Noto Sans Thai"
        fill="#F2C679"
        stroke="#090B12"
        strokeWidth={2.2}
        fillAfterStrokeEnabled
        perfectDrawEnabled={false}
      />
    </Group>
  );
}

function VfxFloatText({ x, y, text, color, kind, delayMs = 0 }) {
  const groupRef = useRef(null);

  useEffect(() => {
    const node = groupRef.current;
    if (!node) return;

    node.opacity(0);
    node.scale({ x: 0.55, y: 0.55 });

    let popTween = null;
    let floatTween = null;

    const timer = setTimeout(() => {
      if (!groupRef.current) return;
      node.opacity(1);

      popTween = new Konva.Tween({
        node,
        duration: 0.2,
        scaleX: 1.18,
        scaleY: 1.18,
        easing: Konva.Easings.BackEaseOut,
        onFinish: () => {
          if (!groupRef.current) return;
          floatTween = new Konva.Tween({
            node,
            duration: 1.15,
            y: y - 58,
            scaleX: 1,
            scaleY: 1,
            opacity: 0,
            easing: Konva.Easings.EaseOut,
          });
          floatTween.play();
        },
      });
      popTween.play();
    }, delayMs);

    return () => {
      clearTimeout(timer);
      popTween?.destroy();
      floatTween?.destroy();
    };
  }, [y, delayMs]);

  const isBig = kind === 'crit' || kind === 'miss' || kind === 'damage';

  return (
    <Group ref={groupRef} x={x} y={y - 24} listening={false}>
      <Text
        x={-84}
        y={-14}
        width={168}
        align="center"
        text={text}
        fontSize={kind === 'crit' ? 25 : isBig ? 22 : 16}
        fontStyle="bold"
        fontFamily={kind === 'status' ? 'Noto Sans Thai' : 'Cinzel'}
        fill={color || '#F2C679'}
        stroke="#090B12"
        strokeWidth={4.5}
        fillAfterStrokeEnabled
        perfectDrawEnabled={false}
      />
    </Group>
  );
}

export default function BattleCanvas({
  stageRef,
  selectedPortalId = null,
  onSelectPortal,
}) {
  const session = useAuthStore((s) => s.session);
  const room = useRoomStore((s) => s.room);
  const gmBypass = useRoomStore((s) => s.gmBypass);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const selectToken = useRoomStore((s) => s.selectToken);

  const map = useMapStore((s) => s.map);
  const scenes = useMapStore((s) => s.scenes);
  const activeSceneId = useMapStore((s) => s.activeSceneId);
  const tokens = useMapStore((s) => s.tokens);
  const zones = useMapStore((s) => s.zones);
  const dragPreviews = useMapStore((s) => s.dragPreviews);
  const pings = useMapStore((s) => s.pings);
  const vfxList = useMapStore((s) => s.vfxList);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);
  const positionSyncNonce = useMapStore((s) => s.positionSyncNonce);
  const commitTokenMove = useMapStore((s) => s.commitTokenMove);
  const mapToolMode = useMapStore((s) => s.mapToolMode);
  const crewpoints = useCrewpointStore((s) => s.crewpoints);
  const placingCrewpoint = useCrewpointStore((s) => s.placingPayload);
  const openCrewpoint = useCrewpointStore((s) => s.openCrewpoint);
  const cancelPlacingCrewpoint = useCrewpointStore((s) => s.cancelPlacing);
  const portalTargetSceneId = useMapStore((s) => s.portalTargetSceneId);

  const combatPhase = useCombatStore((s) => s.phase);
  const pvpMode = useCombatStore((s) => s.pvpMode);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const targetingAbility = useCombatStore((s) => s.targetingAbility);
  const hoverTile = useCombatStore((s) => s.hoverTile);
  const reactionPrompt = useCombatStore((s) => s.reactionPrompt);
  const setHoverTile = useCombatStore((s) => s.setHoverTile);
  const clearTargeting = useCombatStore((s) => s.clearTargeting);
  const clearReactionPrompt = useCombatStore((s) => s.clearReactionPrompt);

  const activeEntry = combatPhase === 'active' ? order[turnIndex] : null;
  const activeTurnTokenId = activeEntry?.tokenId || null;

  const isGM = session?.mode === 'gm';
  const isPrepMode = Boolean(isGM && map?.sceneId && activeSceneId && map.sceneId !== activeSceneId);
  const freePlacement = combatPhase === 'idle' || isPrepMode;

  const myCharacterId = session?.character?.blueprint?.id || '';
  const myNameTh = session?.character?.blueprint?.nameTh || '';

  const isPaintBrush = Boolean(isGM && PAINT_BRUSH_MODES.has(mapToolMode));
  const isPlacementTool = Boolean(
    isGM && (mapToolMode === 'spawn' || mapToolMode === 'portal' || mapToolMode === 'door')
  );
  const isMapToolActive = isPaintBrush || isPlacementTool;

  const [viewport, setViewport] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const [ruler, setRuler] = useState(null);
  const [brushHoverTile, setBrushHoverTile] = useState(null);
  const [brushPreviewKeys, setBrushPreviewKeys] = useState([]);

  const staticBoardLayerRef = useRef(null);
  const baseLayerRef = useRef(null);
  const tokenLayerRef = useRef(null);
  const vfxLayerRef = useRef(null);
  const dimOverlayRef = useRef(null);
  const flashOverlayRef = useRef(null);
  const lastProcessedVfxIdRef = useRef('');

  // จัดการ Timer/Animation ของกล้องสั่นและม่านหรี่ฉากแยกต่างหาก เพื่อไม่ให้โดนตัดจบตอน vfxList เปลี่ยน (FE#29)
  const cameraFxRef = useRef({
    timers: new Set(),
    shakeAnim: null,
    dimAnim: null,
  });

  const lastCenteredSceneIdRef = useRef('');
  const lastDistRef = useRef(0);
  const lastCenterRef = useRef(null);
  const pointerDownRef = useRef(null);
  const lastRulerKeyRef = useRef('');
  const lastViewportWidthRef = useRef(window.innerWidth);

  const isPaintingRef = useRef(false);
  const brushStrokeMapRef = useRef(new Map());

  const tileSize = BOARD_CONFIG.TILE_SIZE;
  const cols = map?.cols || BOARD_CONFIG.DEFAULT_COLS;
  const rows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS;
  const boardW = cols * tileSize;
  const boardH = rows * tileSize;
  const visionMode = map?.visionMode || 'manual';
  const ambientLight = map?.ambientLight || 'bright';
  const blockedTiles = map?.blockedTiles || [];
  const lowObstacleTiles = map?.lowObstacleTiles || [];
  const doors = map?.doors || [];
  const fogEnabled = Boolean(map?.fogEnabled);
  const fogTiles = map?.fogTiles || [];
  const portals = map?.portals || [];

  const displayTokens = useMemo(
    () => applyVfxOverrides(tokens, vfxOverrides),
    [tokens, vfxOverrides]
  );

  const visionResult = useMemo(() => {
    if (visionMode !== 'dynamic' || !map) return null;

    const livingHeroes = displayTokens.filter(
      (t) => t.role === 'hero' && (t.hp ?? 0) > 0
    );

    let viewers = livingHeroes;
    if (!isGM) {
      const myHero = displayTokens.find(
        (t) =>
          (myCharacterId && t.characterId === myCharacterId) ||
          (myNameTh && t.name === myNameTh)
      );
      if (myHero) {
        viewers = [myHero];
      }
    }

    return computeSceneVisibility(map, displayTokens, viewers);
  }, [visionMode, map, displayTokens, isGM, myCharacterId, myNameTh]);

  // กรองโทเคนที่ผู้เล่นมองเห็น (เช็กทั้งหมอกวาดมือและ Dynamic Vision ควบคู่กัน — FE#30)
  const visibleDisplayTokens = useMemo(() => {
    if (isGM) return displayTokens;

    return displayTokens.filter((tok) => {
      if (tok.role === 'hero') return true;
      const cells = getTokenOccupiedTiles(tok);

      if (fogEnabled && fogTiles.length > 0) {
        const anyOutsideFog = cells.some(
          (cell) => !isTileFogged(fogEnabled, fogTiles, cell.col, cell.row)
        );
        if (!anyOutsideFog) return false;
      }

      if (visionMode === 'dynamic' && visionResult) {
        return cells.some((cell) =>
          visionResult.visibleKeys.has(tileKey(cell.col, cell.row))
        );
      }

      return true;
    });
  }, [displayTokens, isGM, visionMode, visionResult, fogEnabled, fogTiles]);

  const displayZones = useMemo(
    () => applyZoneOverrides(zones, vfxOverrides),
    [zones, vfxOverrides]
  );

  const flushBrushStroke = useCallback(() => {
    if (!isPaintingRef.current) return;
    isPaintingRef.current = false;

    const tiles = Array.from(brushStrokeMapRef.current.values());
    brushStrokeMapRef.current.clear();
    setBrushPreviewKeys([]);

    if (tiles.length === 0 || !room?.code || !PAINT_BRUSH_MODES.has(mapToolMode)) return;

    if (mapToolMode === 'wall_remove') {
      socketActions.toggleMapTiles({
        roomCode: room.code,
        layer: 'wall',
        action: 'remove',
        tiles,
      });

      const paintedKeys = new Set(tiles.map((t) => tileKey(t.col, t.row)));
      for (const door of doors) {
        if (paintedKeys.has(tileKey(door.col, door.row))) {
          socketActions.deleteDoor(room.code, door.id);
        }
      }
      return;
    }

    const layer = mapToolMode.startsWith('fog')
      ? 'fog'
      : mapToolMode === 'low_obstacle_add'
        ? 'low_obstacle'
        : 'wall';
    const action = mapToolMode === 'fog_reveal' ? 'remove' : 'add';

    socketActions.toggleMapTiles({
      roomCode: room.code,
      layer,
      action,
      tiles,
    });
  }, [room?.code, mapToolMode, doors]);

  useEffect(() => {
    if (!isMapToolActive) {
      isPaintingRef.current = false;
      brushStrokeMapRef.current.clear();
      setBrushPreviewKeys([]);
      setBrushHoverTile(null);
      return;
    }
    const onGlobalUp = () => flushBrushStroke();
    window.addEventListener('mouseup', onGlobalUp);
    window.addEventListener('touchend', onGlobalUp);
    return () => {
      window.removeEventListener('mouseup', onGlobalUp);
      window.removeEventListener('touchend', onGlobalUp);
    };
  }, [isMapToolActive, flushBrushStroke]);

  // กันคีย์บอร์ดมือถือสั่ง Resize Stage จนจอกระตุก/กล้องเพี้ยน (MOB#9)
  useEffect(() => {
    const updateSize = () => {
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      const nextW = Math.round(window.innerWidth);
      const nextH = Math.round(window.innerHeight);

      if (isTyping && Math.abs(nextW - lastViewportWidthRef.current) < 4) {
        return;
      }
      lastViewportWidthRef.current = nextW;
      setViewport((prev) =>
        prev.width === nextW && prev.height === nextH
          ? prev
          : { width: nextW, height: nextH }
      );
    };
    window.addEventListener('resize', updateSize);
    window.addEventListener('orientationchange', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.removeEventListener('orientationchange', updateSize);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    const curSceneKey = map?.sceneId || 'initial';
    if (!stage || lastCenteredSceneIdRef.current === curSceneKey) return;
    lastCenteredSceneIdRef.current = curSceneKey;

    const isMobile = window.innerWidth <= 640;
    const initScale = isMobile ? 0.68 : 1;
    stage.scale({ x: initScale, y: initScale });
    stage.position({
      x: Math.round((window.innerWidth - boardW * initScale) / 2),
      y: Math.round((window.innerHeight - boardH * initScale) / 2),
    });
  }, [stageRef, map?.sceneId, boardW, boardH]);

  // ล้าง cameraFxRef เฉพาะตอน Unmount (FE#29)
  useEffect(() => {
    const fxState = cameraFxRef.current;
    return () => {
      for (const t of fxState.timers) clearTimeout(t);
      fxState.timers.clear();
      fxState.shakeAnim?.stop();
      fxState.dimAnim?.stop();
    };
  }, []);

  useEffect(() => {
    const latest = vfxList[vfxList.length - 1];
    if (!latest || latest.id === lastProcessedVfxIdRef.current) return;
    lastProcessedVfxIdRef.current = latest.id;

    const tl = getVfxTimeline(latest);
    if (!tl.hasSkillVfx) return;

    const isMissedOrFumble =
      Boolean(latest.missed) || tl.outcome === 'fumble' || tl.outcome === 'failed';
    const isBurst = tl.isBurst && !isMissedOrFumble;
    const isCrit = tl.outcome === 'crit' && !isMissedOrFumble;
    const isHeavy = HEAVY_STYLES.has(tl.style) && !isMissedOrFumble;
    const hasDamage =
      !isMissedOrFumble &&
      (latest.targets || []).some((t) => t.kind === 'damage' || t.kind === 'crit');

    const shakePower = isMissedOrFumble
      ? 0
      : isBurst
        ? 12
        : isCrit
          ? 9
          : isHeavy
            ? 5.5
            : hasDamage
              ? 3.2
              : 0;
    const shakeMs = isBurst ? 640 : isCrit ? 450 : isHeavy ? 320 : 220;

    const fxState = cameraFxRef.current;
    const shouldDim = !isMissedOrFumble && (isBurst || isCrit || tl.style === 'wrath_of_lightning');

    if (shouldDim) {
      const dimTimer = setTimeout(() => {
        fxState.timers.delete(dimTimer);
        const dimNode = dimOverlayRef.current;
        if (!dimNode) return;
        const dimLayer = dimNode.getLayer();
        if (!dimLayer) return;

        fxState.dimAnim?.stop();
        const dimDur = isBurst ? 2500 : 1350;
        const peakOpacity = isBurst ? 0.56 : 0.34;

        const dimAnim = new Konva.Animation((frame) => {
          if (!frame) return;
          const p = Math.min(1, frame.time / dimDur);
          const op =
            p < 0.14
              ? (p / 0.14) * peakOpacity
              : p < 0.72
                ? peakOpacity
                : (1 - (p - 0.72) / 0.28) * peakOpacity;
          dimNode.opacity(Math.max(0, op));
          if (p >= 1) {
            dimNode.opacity(0);
            dimAnim.stop();
            if (fxState.dimAnim === dimAnim) fxState.dimAnim = null;
          }
        }, dimLayer);
        fxState.dimAnim = dimAnim;
        dimAnim.start();
      }, tl.castStartMs);
      fxState.timers.add(dimTimer);
    }

    if (shakePower > 0) {
      const impactTimer = setTimeout(() => {
        fxState.timers.delete(impactTimer);
        const layers = [
          staticBoardLayerRef.current,
          baseLayerRef.current,
          tokenLayerRef.current,
          vfxLayerRef.current,
        ].filter(Boolean);
        const flashNode = flashOverlayRef.current;
        if (layers.length === 0) return;

        fxState.shakeAnim?.stop();
        if (flashNode && shouldDim) {
          flashNode.fill(latest.color || '#FFFBEB');
        }

        const shakeAnim = new Konva.Animation((frame) => {
          if (!frame) return;
          const p = Math.min(1, frame.time / shakeMs);
          const decay = Math.pow(1 - p, 2);
          const ox = (Math.random() - 0.5) * 2 * shakePower * decay;
          const oy = (Math.random() - 0.5) * 2 * shakePower * decay;

          for (const lyr of layers) {
            lyr.offsetX(ox);
            lyr.offsetY(oy);
          }

          if (flashNode && shouldDim) {
            const fp = Math.min(1, frame.time / 180);
            flashNode.opacity(Math.max(0, (1 - fp) * (isBurst ? 0.28 : 0.18)));
          }

          if (p >= 1) {
            for (const lyr of layers) {
              lyr.offsetX(0);
              lyr.offsetY(0);
            }
            if (flashNode) flashNode.opacity(0);
            shakeAnim.stop();
            if (fxState.shakeAnim === shakeAnim) fxState.shakeAnim = null;
          }
        }, layers);
        fxState.shakeAnim = shakeAnim;
        shakeAnim.start();
      }, tl.impactMs);
      fxState.timers.add(impactTimer);
    }
  }, [vfxList]);

  const hitEventByToken = useMemo(() => {
    const mapByToken = {};
    for (const vfx of vfxList) {
      const tl = getVfxTimeline(vfx);
      for (const t of vfx.targets || []) {
        if (t.kind === 'damage' || t.kind === 'crit' || t.kind === 'heal' || t.kind === 'shield') {
          mapByToken[t.tokenId] = { id: `${vfx.id}:${t.tokenId}`, kind: t.kind, delayMs: tl.impactMs };
        }
      }
    }
    return mapByToken;
  }, [vfxList]);

  const targetingVisual = useMemo(() => {
    if (combatPhase !== 'active' || !targetingAbility) return null;
    const caster = tokens.find((t) => t.id === targetingAbility.casterTokenId);
    if (!caster) return null;

    const ab = targetingAbility.ability;
    const spec = ab.targeting || { shape: 'single', affects: 'enemies' };
    const shape = spec.shape || 'single';
    const rangeFt = spec.rangeFt ?? 0;
    const radiusFt = spec.radiusFt ?? 1;
    const widthFt = spec.widthFt ?? 3;
    const accent = ab.vfxColor || caster.color || '#F2C679';
    const casterSpan = getTokenSpan(caster);
    const isWarpExplode = Boolean(ab.flags?.warpExplode);

    const selectedToken = visibleDisplayTokens.find((t) => t.id === selectedTokenId) || null;
    const livingTokens = visibleDisplayTokens.filter((t) => (t.hp ?? 0) > 0);

    const validTiles = [];
    if (shape === 'tile' && rangeFt > 0) {
      const minC = Math.max(0, Math.round(caster.col) - rangeFt);
      const maxC = Math.min(cols - 1, Math.round(caster.col) + rangeFt);
      const minR = Math.max(0, Math.round(caster.row) - rangeFt);
      const maxR = Math.min(rows - 1, Math.round(caster.row) + rangeFt);
      for (let c = minC; c <= maxC; c++) {
        for (let r = minR; r <= maxR; r++) {
          if (c === Math.round(caster.col) && r === Math.round(caster.row)) continue;
          if (canOccupyFootprint(map, tokens, c, r, casterSpan, caster.id, cols, rows)) {
            validTiles.push({ col: c, row: r });
          }
        }
      }
    }

    let aoeCenter = null;
    let aoeInRange = true;
    let lineTiles = [];
    let lineEnd = null;
    let box2x2Tiles = [];
    let box2x2Base = null;

    if (shape === 'self_aura') {
      aoeCenter = { col: Math.round(caster.col), row: Math.round(caster.row) };
    } else if (shape === 'circle') {
      if (hoverTile && isInsideBoard(hoverTile.col, hoverTile.row, cols, rows)) {
        aoeCenter = hoverTile;
      } else if (selectedToken && (selectedToken.hp ?? 0) > 0) {
        aoeCenter = { col: Math.round(selectedToken.col), row: Math.round(selectedToken.row) };
      }
      if (aoeCenter && rangeFt > 0) {
        aoeInRange =
          getGridDistanceFt(
            Math.round(caster.col),
            Math.round(caster.row),
            aoeCenter.col,
            aoeCenter.row
          ) <= rangeFt;
      }
    } else if (shape === 'line') {
      const cCol = Math.round(caster.col);
      const cRow = Math.round(caster.row);
      let aim = null;
      if (
        hoverTile &&
        isInsideBoard(hoverTile.col, hoverTile.row, cols, rows) &&
        (hoverTile.col !== cCol || hoverTile.row !== cRow)
      ) {
        aim = hoverTile;
      } else if (
        selectedToken &&
        selectedToken.id !== caster.id &&
        (selectedToken.hp ?? 0) > 0
      ) {
        aim = { col: Math.round(selectedToken.col), row: Math.round(selectedToken.row) };
      } else {
        aim = { col: cCol < cols - 1 ? cCol + 1 : cCol - 1, row: cRow };
      }

      const beam = getLineBeamTiles(cCol, cRow, aim.col, aim.row, widthFt, cols, rows);
      lineTiles = beam.tiles;
      lineEnd = beam.end;
    } else if (shape === 'tile' && isWarpExplode) {
      if (
        hoverTile &&
        validTiles.some((t) => t.col === hoverTile.col && t.row === hoverTile.row)
      ) {
        aoeCenter = hoverTile;
        aoeInRange = true;
      }
    } else if (shape === 'box2x2') {
      const cCol = Math.round(caster.col);
      const cRow = Math.round(caster.row);
      const aim =
        hoverTile && isInsideBoard(hoverTile.col, hoverTile.row, cols, rows)
          ? hoverTile
          : selectedToken && selectedToken.id !== caster.id && (selectedToken.hp ?? 0) > 0
            ? { col: Math.round(selectedToken.col), row: Math.round(selectedToken.row) }
            : { col: cCol + casterSpan, row: cRow };
      const box = getFrontBox2x2Tiles(caster, aim.col, aim.row, cols, rows);
      box2x2Tiles = box.tiles;
      box2x2Base = box;
    }

    let highlightedTokens = [];
    let chainSequence = [];

    if (shape === 'line' && lineTiles.length > 0) {
      const beamSet = new Set(lineTiles.map((cell) => `${cell.col},${cell.row}`));
      highlightedTokens = livingTokens.filter((t) => {
        if (t.id === caster.id) return false;
        if (spec.affects === 'enemies' && !areTokensEnemies(caster, t, pvpMode)) {
          return false;
        }
        if (spec.affects === 'allies' && !areTokensAllies(caster, t, pvpMode)) return false;
        return getTokenOccupiedTiles(t).some((cell) => beamSet.has(`${cell.col},${cell.row}`));
      });
    } else if (shape === 'self_aura' && aoeCenter) {
      highlightedTokens = livingTokens.filter((t) => {
        const hitAny = getTokenOccupiedTiles(t).some((cell) =>
          isWithinRadiusFt(aoeCenter.col, aoeCenter.row, cell.col, cell.row, radiusFt)
        );
        if (!hitAny) return false;
        if (spec.affects === 'allies') return areTokensAllies(caster, t, pvpMode);
        if (spec.affects === 'enemies') return areTokensEnemies(caster, t, pvpMode);
        return t.role !== 'npc';
      });
    } else if (
      (shape === 'circle' || (shape === 'tile' && isWarpExplode)) &&
      aoeCenter &&
      aoeInRange
    ) {
      const warpLandedTiles = isWarpExplode
        ? getTokenOccupiedTiles({ col: aoeCenter.col, row: aoeCenter.row, size: casterSpan })
        : [{ col: aoeCenter.col, row: aoeCenter.row }];
      highlightedTokens = livingTokens.filter((t) => {
        if (isWarpExplode && t.id === caster.id) return false;
        const hitAny = getTokenOccupiedTiles(t).some((cell) =>
          warpLandedTiles.some((originCell) =>
            isWithinRadiusFt(originCell.col, originCell.row, cell.col, cell.row, radiusFt)
          )
        );
        if (!hitAny) return false;
        if (spec.affects === 'enemies') return areTokensEnemies(caster, t, pvpMode);
        if (spec.affects === 'allies') return areTokensAllies(caster, t, pvpMode);
        return t.role !== 'npc';
      });
    } else if (shape === 'box2x2' && box2x2Tiles.length > 0) {
      const boxSet = new Set(box2x2Tiles.map((cell) => cell.col + ',' + cell.row));
      highlightedTokens = livingTokens.filter((t) => {
        if (t.id === caster.id) return false;
        if (spec.affects === 'enemies' && !areTokensEnemies(caster, t, pvpMode)) return false;
        if (spec.affects === 'allies' && !areTokensAllies(caster, t, pvpMode)) return false;
        return getTokenOccupiedTiles(t).some((cell) => boxSet.has(cell.col + ',' + cell.row));
      });
    } else if (shape === 'single' || shape === 'chain') {
      highlightedTokens = livingTokens.filter((t) => {
        if (spec.affects === 'enemies' && !areTokensEnemies(caster, t, pvpMode)) return false;
        if (spec.affects === 'allies' && !areTokensAllies(caster, t, pvpMode)) return false;
        if (rangeFt > 0 && getTokenDistanceFt(caster, t) > rangeFt) return false;
        return true;
      });

      // พรีวิวสายฟ้าชิ่งต่อเป็นทอดๆ ตรงกับสูตรจริงฝั่ง Server (FE#28)
      if (shape === 'chain') {
        const hoveredEnemy = hoverTile
          ? highlightedTokens.find((t) =>
              getTokenOccupiedTiles(t).some(
                (cell) => cell.col === hoverTile.col && cell.row === hoverTile.row
              )
            )
          : null;
        const primary =
          hoveredEnemy ||
          highlightedTokens.find((t) => t.id === selectedTokenId) ||
          null;

        if (primary) {
          const hasConductive = (primary.statuses || []).some((s) => s.id === 'conductive');
          const maxTargets =
            (spec.maxTargets || 3) + (hasConductive ? ab.flags?.synergyExtraTargets || 0 : 0);
          const chainR = spec.chainRadiusFt ?? 2;
          const seq = [primary];
          const visited = new Set([primary.id]);
          let pivot = primary;

          while (seq.length < maxTargets) {
            const nextCand = livingTokens
              .filter(
                (t) =>
                  !visited.has(t.id) &&
                  areTokensEnemies(caster, t, pvpMode) &&
                  getTokenDistanceFt(pivot, t) <= chainR
              )
              .sort((a, b) => getTokenDistanceFt(pivot, a) - getTokenDistanceFt(pivot, b))[0];
            if (!nextCand) break;
            seq.push(nextCand);
            visited.add(nextCand.id);
            pivot = nextCand;
          }
          chainSequence = seq;
        }
      }
    } else if (shape === 'self') {
      highlightedTokens = [caster];
    }

    return {
      caster,
      ability: ab,
      shape,
      rangeFt,
      radiusFt,
      widthFt,
      chainRadiusFt: spec.chainRadiusFt ?? 2,
      accent,
      validTiles,
      aoeCenter,
      aoeInRange,
      isWarpExplode,
      lineTiles,
      lineEnd,
      box2x2Tiles,
      box2x2Base,
      highlightedTokens,
      chainSequence,
    };
  }, [pvpMode, combatPhase, targetingAbility, tokens, visibleDisplayTokens, hoverTile, selectedTokenId, cols, rows, map]);

  const getPointerTile = () => {
    const stage = stageRef.current;
    if (!stage) return null;
    const pointer = stage.getPointerPosition();
    if (!pointer) return null;
    const transform = stage.getAbsoluteTransform().copy().invert();
    const pos = transform.point(pointer);
    if (pos.x < 0 || pos.x >= boardW || pos.y < 0 || pos.y >= boardH) return null;
    const snapped = snapToGrid(pos.x, pos.y, tileSize);
    return { col: snapped.col, row: snapped.row };
  };

  const recordBrushTileAtPointer = () => {
    const tile = getPointerTile();
    if (!tile) return;
    setBrushHoverTile(tile);
    const key = tileKey(tile.col, tile.row);
    if (!brushStrokeMapRef.current.has(key)) {
      brushStrokeMapRef.current.set(key, tile);
      setBrushPreviewKeys(Array.from(brushStrokeMapRef.current.keys()));
    }
  };

  const getRemainingMoveFt = (token) => {
    if (combatPhase === 'active' && activeEntry?.tokenId === token.id) {
      return Number(activeEntry.movementLeftFt ?? token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
    }
    return Number(token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
  };

  const canDragToken = (token) => {
    if (targetingAbility || isMapToolActive) return false;

    const inCombatPhase = !isPrepMode && (combatPhase === 'active' || combatPhase === 'rolling');

    // ล็อกการลากมอนสเตอร์ที่กำลังง้างมือรอ Reaction (FE#32)
    if (!gmBypass && reactionPrompt?.pendingAttack && reactionPrompt.actorTokenId === token.id) {
      return false;
    }

    if (isGM) {
      if (gmBypass || isPrepMode || !inCombatPhase) return true;
      if ((token.hp ?? 0) <= 0) return false;
      if (combatPhase === 'rolling') return false;
      if ((token.statuses || []).some((s) => s.lockMove)) return false;
      if (combatPhase === 'active' && token.role !== 'npc') {
        if (activeTurnTokenId !== token.id) return false;
        if (getRemainingMoveFt(token) <= 0) return false;
      }
      return true;
    }

    const isMine =
      (myCharacterId && token.characterId === myCharacterId) ||
      (myNameTh && token.name === myNameTh);
    if (!isMine) return false;
    if ((token.hp ?? 0) <= 0) return false;
    if (combatPhase === 'rolling') return false;
    // บังคับล็อกขาเฉพาะในฉากต่อสู้ เพื่อกันค้างในโหมดสำรวจ (FE#27)
    if (combatPhase === 'active') {
      if ((token.statuses || []).some((s) => s.lockMove)) return false;
      if (activeTurnTokenId !== token.id) return false;
      if (getRemainingMoveFt(token) <= 0) return false;
    }
    return true;
  };

  const finishAbilityCast = (payload) => {
    const enriched = {
      ...payload,
      ...(targetingAbility?.customAbility ? { customAbility: targetingAbility.customAbility } : {}),
      ...(targetingAbility?.gmBypass ? { gmBypass: true } : {}),
    };
    socketActions.castAbility(enriched);
    if (targetingAbility?.fromReactionPromptId) {
      clearReactionPrompt(targetingAbility.fromReactionPromptId);
    }
    clearTargeting();
  };

  const handleTokenSelect = (tokenId, isTouch = false) => {
    if (isMapToolActive) return;
    onSelectPortal?.(null);
    selectToken(tokenId);

    if (!targetingAbility || !room?.code) return;
    const caster = tokens.find((t) => t.id === targetingAbility.casterTokenId);
    const clicked = tokens.find((t) => t.id === tokenId);
    if (!caster || !clicked) return;

    const ab = targetingAbility.ability;
    const spec = ab.targeting || { shape: 'single', affects: 'enemies' };
    const shape = spec.shape || 'single';
    const rangeFt = spec.rangeFt ?? 0;
    const clickedDisplayName = getDisplayTokenName(clicked, isGM);

    if (shape === 'tile') {
      useRoomStore.getState().setError('ช่องนั้นมีตัวละครอื่นยืนอยู่ กรุณาแตะช่องพื้นว่างสีสว่างเพื่อวาร์ป');
      return;
    }

    if (shape === 'line') {
      if (clicked.id === caster.id) {
        useRoomStore.getState().setError('กรุณาแตะช่องหรือศัตรูในทิศทางที่ต้องการปลดปล่อยลำแสง');
        return;
      }
      const aimTile = { col: Math.round(clicked.col), row: Math.round(clicked.row) };
      if (isTouch && (hoverTile?.col !== aimTile.col || hoverTile?.row !== aimTile.row)) {
        setHoverTile(aimTile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: clicked.id,
        targetTile: aimTile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    const bypassRange = Boolean(targetingAbility?.gmBypass);

    if (shape === 'circle') {
      const dist = getTokenDistanceFt(caster, clicked);
      if (!bypassRange && rangeFt > 0 && dist > rangeFt) {
        useRoomStore.getState().setError('ไกลเกินระยะวาง AoE (ห่าง ' + dist + ' ft / สูงสุด ' + rangeFt + ' ft)');
        return;
      }
      const aimTile = { col: Math.round(clicked.col), row: Math.round(clicked.row) };
      if (isTouch && (hoverTile?.col !== aimTile.col || hoverTile?.row !== aimTile.row)) {
        setHoverTile(aimTile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: clicked.id,
        targetTile: aimTile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    if (shape === 'box2x2') {
      const aimTile = { col: Math.round(clicked.col), row: Math.round(clicked.row) };
      if (isTouch && (hoverTile?.col !== aimTile.col || hoverTile?.row !== aimTile.row)) {
        setHoverTile(aimTile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: clicked.id,
        targetTile: aimTile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    if (shape === 'self_aura' || shape === 'self') {
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: clicked.id,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    if ((clicked.hp ?? 0) <= 0) {
      useRoomStore.getState().setError(`${clickedDisplayName} สิ้นชีพไปแล้ว ห้ามใช้สกิลใส่`);
      return;
    }
    const activePvpMode = useCombatStore.getState().pvpMode;
    if (spec.affects === 'enemies' && !areTokensEnemies(caster, clicked, activePvpMode)) {
      useRoomStore.getState().setError('ท่านี้ใช้โจมตีศัตรูเท่านั้น กรุณาแตะเลือกศัตรู');
      return;
    }
    if (spec.affects === 'allies' && !areTokensAllies(caster, clicked, activePvpMode)) {
      useRoomStore.getState().setError('ท่านี้ใช้กับฝ่ายเดียวกันเท่านั้น กรุณาแตะเลือกเพื่อนร่วมทีมหรือตัวเอง');
      return;
    }
    const dist = getTokenDistanceFt(caster, clicked);
    if (!bypassRange && rangeFt > 0 && clicked.id !== caster.id && dist > rangeFt) {
      useRoomStore.getState().setError(`เป้าหมายไกลเกินระยะ! (ห่าง ${dist} ft / สูงสุด ${rangeFt} ft)`);
      return;
    }

    finishAbilityCast({
      roomCode: room.code,
      casterTokenId: caster.id,
      abilityId: ab.id,
      targetTokenId: clicked.id,
      rollMode: targetingAbility.rollMode,
    });
  };

  const handleStageClickOrTap = (e, isTouch = false) => {
    if (isPaintBrush) return;
    if (e.target !== e.target.getStage()) return;
    const pointer = stageRef.current?.getPointerPosition();
    if (pointer && pointerDownRef.current) {
      const moved = Math.hypot(
        pointer.x - pointerDownRef.current.x,
        pointer.y - pointerDownRef.current.y
      );
      // ขยายเกณฑ์แตะนิ้วบนมือถือเป็น 18px เพื่อไม่ให้แตะช่องหลุดง่าย (MOB#8)
      if (moved > (isTouch ? 18 : 8)) return;
    }

    if (isGM && placingCrewpoint && room?.code) {
      const tile = getPointerTile();
      if (!tile) return;
      socketActions.placeCrewpoint(room.code, {
        col: tile.col,
        row: tile.row,
        templateId: placingCrewpoint.templateId || '',
        crewpoint: placingCrewpoint.crewpoint || null,
      });
      cancelPlacingCrewpoint();
      return;
    }

    if (isPlacementTool && room?.code) {
      const tile = getPointerTile();
      if (!tile) return;

      if (mapToolMode === 'spawn') {
        socketActions.setSpawnPoint(room.code, tile.col, tile.row);
        return;
      }

      if (mapToolMode === 'door') {
        socketActions.upsertDoor({
          roomCode: room.code,
          col: tile.col,
          row: tile.row,
        });
        return;
      }

      if (mapToolMode === 'portal') {
        const dest =
          scenes.find((s) => s.sceneId === portalTargetSceneId && s.sceneId !== map?.sceneId) ||
          scenes.find((s) => s.sceneId !== map?.sceneId);

        if (!dest) {
          useRoomStore
            .getState()
            .setError('กรุณาสร้างฉากอื่นเพิ่มในเมนู "จัดการฉาก" ก่อนปักหมุดประตูวาร์ป');
          return;
        }

        socketActions.upsertPortal({
          roomCode: room.code,
          col: tile.col,
          row: tile.row,
          targetSceneId: dest.sceneId,
          label: dest.name,
          icon: dest.icon || '🚪',
          color: '#38BDF8',
        });
        return;
      }
    }

    if (!targetingAbility || !room?.code) {
      selectToken(null);
      onSelectPortal?.(null);
      return;
    }

    const tile = getPointerTile();
    if (!tile) {
      clearTargeting();
      return;
    }

    const caster = tokens.find((t) => t.id === targetingAbility.casterTokenId);
    if (!caster) {
      clearTargeting();
      return;
    }

    const ab = targetingAbility.ability;
    const spec = ab.targeting || { shape: 'single', affects: 'enemies' };
    const shape = spec.shape || 'single';
    const rangeFt = spec.rangeFt ?? 0;
    const dist = getGridDistanceFt(
      Math.round(caster.col),
      Math.round(caster.row),
      tile.col,
      tile.row
    );

    if (shape === 'line') {
      if (dist === 0) {
        useRoomStore.getState().setError('กรุณาแตะช่องในทิศทางที่ต้องการปลดปล่อยลำแสง');
        return;
      }
      // แตะครั้งที่ 1 บนมือถือวางพรีวิวก่อน แตะซ้ำหรือกดปุ่มยืนยันเพื่อยิง (MOB#7)
      if (isTouch && (hoverTile?.col !== tile.col || hoverTile?.row !== tile.row)) {
        setHoverTile(tile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: caster.id,
        targetTile: tile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    const bypassStageRange = Boolean(targetingAbility?.gmBypass);

    if (shape === 'tile') {
      if (dist === 0) {
        useRoomStore.getState().setError('กรุณาแตะช่องพื้นอื่นที่ไม่ใช่ช่องที่ยืนอยู่');
        return;
      }
      if (!bypassStageRange && rangeFt > 0 && dist > rangeFt) {
        useRoomStore.getState().setError(`ไกลเกินระยะวาร์ป! (ห่าง ${dist} ft / สูงสุด ${rangeFt} ft)`);
        return;
      }
      const casterSpan = getTokenSpan(caster);
      if (!canOccupyFootprint(map, tokens, tile.col, tile.row, casterSpan, caster.id, cols, rows)) {
        const blockMsg = getMovementBlockReason(map, tile.col, tile.row);
        useRoomStore
          .getState()
          .setError(blockMsg || 'ช่องนั้นมีสิ่งกีดขวางหรือตัวละครอื่นยืนอยู่ ไม่สามารถวาร์ปทับได้');
        return;
      }
      // แตะครั้งที่ 1 บนมือถือไฮไลต์ช่องก่อน แตะซ้ำเพื่อวาร์ป (ยกเว้นวาร์ปด่วนจาก Reaction ที่ให้วาร์ปทันทีใน 1 แตะ)
      if (
        isTouch &&
        !targetingAbility.fromReactionPromptId &&
        (hoverTile?.col !== tile.col || hoverTile?.row !== tile.row)
      ) {
        setHoverTile(tile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: caster.id,
        targetTile: tile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    if (shape === 'circle') {
      if (!bypassStageRange && rangeFt > 0 && dist > rangeFt) {
        useRoomStore.getState().setError('จุดวาง AoE ไกลเกินระยะ (ห่าง ' + dist + ' ft / สูงสุด ' + rangeFt + ' ft)');
        return;
      }
      if (isTouch && (hoverTile?.col !== tile.col || hoverTile?.row !== tile.row)) {
        setHoverTile(tile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: caster.id,
        targetTile: tile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    if (shape === 'box2x2') {
      if (isTouch && (hoverTile?.col !== tile.col || hoverTile?.row !== tile.row)) {
        setHoverTile(tile);
        return;
      }
      finishAbilityCast({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: caster.id,
        targetTile: tile,
        rollMode: targetingAbility.rollMode,
      });
      return;
    }

    if (shape === 'self_aura' || shape === 'self') {
      const r = shape === 'self' ? 0 : spec.radiusFt ?? 1;
      if (dist <= r) {
        finishAbilityCast({
          roomCode: room.code,
          casterTokenId: caster.id,
          abilityId: ab.id,
          targetTokenId: caster.id,
          rollMode: targetingAbility.rollMode,
        });
      } else {
        clearTargeting();
      }
      return;
    }

    if (rangeFt > 0 && dist > rangeFt) {
      clearTargeting();
    } else {
      useRoomStore.getState().setError('กรุณาแตะที่เป้าหมายในกรอบระยะเพื่อร่ายสกิล');
    }
  };

  const emitPingAtPointer = () => {
    const stage = stageRef.current;
    if (!stage || !room?.code) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const transform = stage.getAbsoluteTransform().copy().invert();
    const pos = transform.point(pointer);
    if (pos.x >= 0 && pos.x <= boardW && pos.y >= 0 && pos.y <= boardH) {
      socketActions.sendPing({
        roomCode: room.code,
        x: pos.x,
        y: pos.y,
        color: '#F2C679',
      });
    }
  };

  const handleWheel = (e) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const oldScale = stage.scaleX();
    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const scaleBy = 1.08;
    const rawScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const newScale = Math.max(0.38, Math.min(2.2, rawScale));

    stage.scale({ x: newScale, y: newScale });
    stage.position({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const handleMouseDown = (e) => {
    const p = stageRef.current?.getPointerPosition();
    pointerDownRef.current = p ? { x: p.x, y: p.y } : null;

    if (isPaintBrush && e.evt.button === 0) {
      isPaintingRef.current = true;
      brushStrokeMapRef.current.clear();
      recordBrushTileAtPointer();
    }
  };

  const handleMouseMove = () => {
    if (isMapToolActive) {
      const tile = getPointerTile();
      setBrushHoverTile(tile);
      if (isPaintBrush && isPaintingRef.current) {
        recordBrushTileAtPointer();
      }
      return;
    }
    if (!targetingAbility) return;
    const tile = getPointerTile();
    setHoverTile(tile);
  };

  const handleMouseUp = () => {
    if (isPaintBrush) {
      flushBrushStroke();
    }
  };

  const handleTouchStart = (e) => {
    const touches = e.evt.touches;
    if (!touches) return;

    if (touches.length === 1) {
      const p = stageRef.current?.getPointerPosition();
      pointerDownRef.current = p ? { x: p.x, y: p.y } : null;

      if (isPaintBrush) {
        isPaintingRef.current = true;
        brushStrokeMapRef.current.clear();
        recordBrushTileAtPointer();
      }
    } else if (touches.length === 2 && isPaintingRef.current) {
      flushBrushStroke();
    }
  };

  const handleTouchMove = (e) => {
    const touches = e.evt.touches;
    if (!touches) return;

    if (touches.length === 1 && isPaintBrush && isPaintingRef.current) {
      e.evt.preventDefault();
      recordBrushTileAtPointer();
      return;
    }

    if (touches.length !== 2) return;

    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    if (stage.isDragging()) {
      stage.stopDrag();
    }

    const p1 = touches[0];
    const p2 = touches[1];
    const newCenter = getTouchCenter(p1, p2);
    const dist = getTouchDistance(p1, p2);

    if (!lastCenterRef.current || !lastDistRef.current) {
      lastCenterRef.current = newCenter;
      lastDistRef.current = dist;
      return;
    }

    const oldScale = stage.scaleX();
    const pointTo = {
      x: (newCenter.x - stage.x()) / oldScale,
      y: (newCenter.y - stage.y()) / oldScale,
    };

    const nextScale = Math.max(0.38, Math.min(2.2, oldScale * (dist / lastDistRef.current)));
    const dx = newCenter.x - lastCenterRef.current.x;
    const dy = newCenter.y - lastCenterRef.current.y;

    stage.scale({ x: nextScale, y: nextScale });
    stage.position({
      x: newCenter.x - pointTo.x * nextScale + dx,
      y: newCenter.y - pointTo.y * nextScale + dy,
    });

    lastDistRef.current = dist;
    lastCenterRef.current = newCenter;
  };

  const handleTouchEnd = () => {
    lastDistRef.current = 0;
    lastCenterRef.current = null;
    if (isPaintBrush) {
      flushBrushStroke();
    }
  };

  // อัปเดตไม้บรรทัด BFS เฉพาะตอนเปลี่ยนช่องเป้าหมาย (เลิก Re-render ทั้งกระดาน 60fps — FE#25, FE#26)
  const handleDragStep = (token, pos, shouldEmit) => {
    if (shouldEmit && room?.code) {
      socketActions.dragPreview({
        roomCode: room.code,
        tokenId: token.id,
        characterId: token.characterId || '',
        x: pos.x,
        y: pos.y,
      });
    }

    const span = getTokenSpan(token);
    const mapped = pxToTokenGridPos(
      pos.x,
      pos.y,
      span,
      cols,
      rows,
      tileSize,
      !freePlacement
    );
    const targetCol = Math.round(mapped.col);
    const targetRow = Math.round(mapped.row);
    const bypass = Boolean(isGM && (gmBypass || isPrepMode));
    const usePoolForRuler = combatPhase === 'active' && token.role !== 'npc' && !bypass;

    const rulerKey = `${token.id}:${targetCol}:${targetRow}:${freePlacement ? 'F' : 'G'}:${bypass ? 'B' : 'N'}`;
    if (rulerKey === lastRulerKeyRef.current) return;
    lastRulerKeyRef.current = rulerKey;

    const maxFt = usePoolForRuler
      ? getRemainingMoveFt(token)
      : token.speedFt || BOARD_CONFIG.DEFAULT_SPEED_FT;

    const movedEnough = Math.hypot(mapped.col - token.col, mapped.row - token.row) > 0.05;
    let distFt = getGridDistanceFt(
      Math.round(token.col),
      Math.round(token.row),
      targetCol,
      targetRow
    );
    let blocked = false;
    let blockLabel = '🧱 กำแพง!';
    let pathPoints = null;

    if (usePoolForRuler && movedEnough) {
      const pathRes = findShortestPathFt(map, tokens, token, targetCol, targetRow, 40);
      if (pathRes.reachable) {
        distFt = pathRes.distanceFt;
        if (Array.isArray(pathRes.path) && pathRes.path.length > 1) {
          pathPoints = [];
          for (const step of pathRes.path) {
            const p = getTokenCenterPx({ col: step.col, row: step.row, size: span }, tileSize);
            pathPoints.push(p.x, p.y);
          }
        }
      } else {
        blocked = true;
        blockLabel = formatBlockShortLabel(pathRes.reason);
      }
    } else if (!bypass && movedEnough) {
      const blockReason = checkFootprintBlocked(map, targetCol, targetRow, span);
      if (blockReason) {
        blocked = true;
        blockLabel = formatBlockShortLabel(blockReason);
      }
    }

    const fromPx = getTokenCenterPx(token, tileSize);
    const toPx = getTokenCenterPx({ col: targetCol, row: targetRow, size: span }, tileSize);

    setRuler({
      from: fromPx,
      to: toPx,
      pathPoints,
      targetCol,
      targetRow,
      span,
      freeMode: freePlacement,
      distFt,
      maxFt,
      blocked,
      blockLabel,
    });
  };

  const handleDragFinish = (token, col, row) => {
    lastRulerKeyRef.current = '';
    setRuler(null);

    const span = getTokenSpan(token);
    const bypass = Boolean(isGM && (gmBypass || isPrepMode));
    const movedEnough = Math.hypot(col - token.col, row - token.row) > 0.01;
    const enforceMovePool = combatPhase === 'active' && token.role !== 'npc' && !bypass;

    if (enforceMovePool && movedEnough) {
      const pathRes = findShortestPathFt(map, tokens, token, col, row, 40);
      if (!pathRes.reachable) {
        useRoomStore.getState().setError(pathRes.reason || 'ไม่สามารถเดินไปยังช่องนั้นได้');
        commitTokenMove(token.id, token.col, token.row);
        return false;
      }

      const moveLeft = getRemainingMoveFt(token);
      if (pathRes.distanceFt > moveLeft) {
        useRoomStore
          .getState()
          .setError(
            `👣 ${token.name} ระยะเดินไม่พอ! เส้นทางอ้อมสิ่งกีดขวางยาว ${pathRes.distanceFt} ft (เหลือ ${moveLeft} ft ในเทิร์นนี้)`
          );
        commitTokenMove(token.id, token.col, token.row);
        return false;
      }
    } else if (!bypass && movedEnough) {
      const blockMsg = checkFootprintBlocked(map, col, row, span);
      if (blockMsg) {
        useRoomStore.getState().setError(blockMsg);
        commitTokenMove(token.id, token.col, token.row);
        return false;
      }
    }

    commitTokenMove(token.id, col, row);

    if (room?.code) {
      socketActions.moveCommit({
        roomCode: room.code,
        tokenId: token.id,
        col,
        row,
        gmBypass: bypass,
      });
    }
    return true;
  };

  const overSpeed = ruler && ((!ruler.freeMode && ruler.distFt > ruler.maxFt) || ruler.blocked);
  const rulerColor = overSpeed ? '#FB7185' : '#F2C679';

  return (
    <Stage
      ref={stageRef}
      width={viewport.width}
      height={viewport.height}
      draggable={!isPaintBrush}
      onWheel={handleWheel}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={(e) => handleStageClickOrTap(e, false)}
      onTap={(e) => handleStageClickOrTap(e, true)}
      onContextMenu={(e) => {
        e.evt.preventDefault();
        if (placingCrewpoint) {
          cancelPlacingCrewpoint();
        } else if (targetingAbility) {
          clearTargeting();
        } else if (!isMapToolActive) {
          emitPingAtPointer();
        }
      }}
      onDblTap={(e) => {
        if (!targetingAbility && !isMapToolActive && e.target === e.target.getStage()) {
          emitPingAtPointer();
        }
      }}
      style={{ cursor: isMapToolActive || targetingAbility || placingCrewpoint ? 'crosshair' : 'grab' }}
    >
      {/* เลเยอร์ 1 (นิ่ง 100%): ฉากพื้นหลังสำเร็จรูป / ภาพแผนที่ + เส้นกริด */}
      <Layer ref={staticBoardLayerRef} listening={false}>
        <MapBackgroundLayer map={map} cols={cols} rows={rows} tileSize={tileSize} />
      </Layer>

      {/* เลเยอร์ 2 (พื้นเคลื่อนไหว): หิ่งห้อย, กำแพง, ขวางเตี้ย, จุดทางเข้า, แสงคบเพลิง, พื้นอาณาเขต และกรอบเล็ง */}
      <Layer ref={baseLayerRef} listening={false}>
        <AmbientBoardLayer boardW={boardW} boardH={boardH} />

        <MapWallsOverlay
          blockedTiles={blockedTiles}
          previewKeys={brushPreviewKeys}
          toolMode={mapToolMode}
          tileSize={tileSize}
        />

        <MapLowObstaclesOverlay
          lowObstacleTiles={lowObstacleTiles}
          previewKeys={brushPreviewKeys}
          toolMode={mapToolMode}
          tileSize={tileSize}
        />

        <MapSpawnOverlay
          spawnPoint={map?.spawnPoint}
          isGM={isGM}
          tileSize={tileSize}
        />

        <MapLightGlowOverlay
          tokens={visibleDisplayTokens}
          dragPreviews={dragPreviews}
          ambientLight={ambientLight}
          tileSize={tileSize}
        />

        <AnimatedGroundZones zones={displayZones} cols={cols} rows={rows} tileSize={tileSize} />

        {targetingVisual && (
          <Group>
            {['single', 'chain', 'circle'].includes(targetingVisual.shape) &&
              targetingVisual.rangeFt > 0 && (() => {
                const rangeBox = getAreaBoxPx(
                  targetingVisual.caster.col,
                  targetingVisual.caster.row,
                  targetingVisual.rangeFt,
                  cols,
                  rows,
                  tileSize,
                  2
                );
                return (
                  <Rect
                    x={rangeBox.x}
                    y={rangeBox.y}
                    width={rangeBox.width}
                    height={rangeBox.height}
                    cornerRadius={10}
                    fill={`${targetingVisual.accent}12`}
                    stroke={`${targetingVisual.accent}88`}
                    strokeWidth={1.8}
                    dash={[8, 5]}
                    perfectDrawEnabled={false}
                  />
                );
              })()}

            {/* กรอบเล็งลำแสงกว้าง 3 ช่องพาดยาวสุดขอบแมพ */}
            {targetingVisual.shape === 'line' &&
              targetingVisual.lineTiles.length > 0 && (() => {
                const originPx = getTokenCenterPx(targetingVisual.caster, tileSize);
                const endPx = targetingVisual.lineEnd
                  ? gridToCenterPx(targetingVisual.lineEnd.col, targetingVisual.lineEnd.row, tileSize)
                  : originPx;
                return (
                  <Group>
                    {targetingVisual.lineTiles.map((t) => (
                      <Rect
                        key={`beam-${t.col}-${t.row}`}
                        x={t.col * tileSize + 2}
                        y={t.row * tileSize + 2}
                        width={tileSize - 4}
                        height={tileSize - 4}
                        cornerRadius={6}
                        fill={`${targetingVisual.accent}34`}
                        stroke={`${targetingVisual.accent}AA`}
                        strokeWidth={1.4}
                        perfectDrawEnabled={false}
                      />
                    ))}
                    <Line
                      points={[originPx.x, originPx.y, endPx.x, endPx.y]}
                      stroke="#EAB37B"
                      strokeWidth={3}
                      dash={[10, 6]}
                      lineCap="round"
                      perfectDrawEnabled={false}
                    />
                    <Text
                      x={Math.min(boardW - 210, Math.max(8, (originPx.x + endPx.x) / 2 - 90))}
                      y={Math.min(boardH - 24, Math.max(8, (originPx.y + endPx.y) / 2 - 22))}
                      text={`🌟 ลำแสงกว้าง ${targetingVisual.widthFt} ช่อง × สุดขอบแมพ (โดน ${targetingVisual.highlightedTokens.length} เป้า)`}
                      fontSize={11.5}
                      fontStyle="bold"
                      fontFamily="Noto Sans Thai"
                      fill="#FFFBEB"
                      stroke="#0A0C12"
                      strokeWidth={3.2}
                      fillAfterStrokeEnabled
                    />
                  </Group>
                );
              })()}

            {targetingVisual.shape === 'tile' &&
              targetingVisual.validTiles.map((t) => {
                const isHovered = hoverTile?.col === t.col && hoverTile?.row === t.row;
                return (
                  <Rect
                    key={`warp-${t.col}-${t.row}`}
                    x={t.col * tileSize + 3}
                    y={t.row * tileSize + 3}
                    width={tileSize - 6}
                    height={tileSize - 6}
                    cornerRadius={8}
                    fill={isHovered ? `${targetingVisual.accent}52` : `${targetingVisual.accent}22`}
                    stroke={isHovered ? '#FFFBEB' : `${targetingVisual.accent}99`}
                    strokeWidth={isHovered ? 2.2 : 1.2}
                    perfectDrawEnabled={false}
                  />
                );
              })}

            {targetingVisual.shape === 'box2x2' &&
              targetingVisual.box2x2Tiles?.length > 0 && (
                <Group>
                  {targetingVisual.box2x2Tiles.map((t) => (
                    <Rect
                      key={'cleave-' + t.col + '-' + t.row}
                      x={t.col * tileSize + 2}
                      y={t.row * tileSize + 2}
                      width={tileSize - 4}
                      height={tileSize - 4}
                      cornerRadius={7}
                      fill={targetingVisual.accent + '38'}
                      stroke={targetingVisual.accent}
                      strokeWidth={2.2}
                      perfectDrawEnabled={false}
                    />
                  ))}
                  {targetingVisual.box2x2Base && (
                    <Text
                      x={Math.max(8, targetingVisual.box2x2Base.baseCol * tileSize + 4)}
                      y={Math.max(6, targetingVisual.box2x2Base.baseRow * tileSize - 18)}
                      text={'กวาดโจมตี 2×2 · โดน ' + targetingVisual.highlightedTokens.length + ' เป้า'}
                      fontSize={11}
                      fontStyle="bold"
                      fontFamily="Noto Sans Thai"
                      fill="#FFFBEB"
                      stroke="#0A0C12"
                      strokeWidth={3}
                      fillAfterStrokeEnabled
                    />
                  )}
                </Group>
              )}

            {(targetingVisual.shape === 'self_aura' ||
              targetingVisual.shape === 'circle' ||
              (targetingVisual.shape === 'tile' && targetingVisual.isWarpExplode)) &&
              targetingVisual.aoeCenter && (() => {
                const aoeBox = getAreaBoxPx(
                  targetingVisual.aoeCenter.col,
                  targetingVisual.aoeCenter.row,
                  targetingVisual.radiusFt,
                  cols,
                  rows,
                  tileSize,
                  3
                );
                const aoeColor = targetingVisual.aoeInRange ? targetingVisual.accent : '#FB7185';
                const gridDim = targetingVisual.radiusFt * 2 + 1;
                return (
                  <Group>
                    <Rect
                      x={aoeBox.x}
                      y={aoeBox.y}
                      width={aoeBox.width}
                      height={aoeBox.height}
                      cornerRadius={10}
                      fill={`${aoeColor}30`}
                      stroke={aoeColor}
                      strokeWidth={2.5}
                      perfectDrawEnabled={false}
                    />
                    <Text
                      x={aoeBox.x + 8}
                      y={aoeBox.y + 6}
                      text={
                        targetingVisual.aoeInRange
                          ? `พื้นที่ ${gridDim}×${gridDim} (รัศมี ${targetingVisual.radiusFt} ft)`
                          : 'ไกลเกินระยะร่าย!'
                      }
                      fontSize={11}
                      fontStyle="bold"
                      fontFamily="Noto Sans Thai"
                      fill="#FFFBEB"
                      stroke="#0A0C12"
                      strokeWidth={3}
                      fillAfterStrokeEnabled
                    />
                  </Group>
                );
              })()}

            {/* พรีวิวสายฟ้าชิ่งต่อเป็นทอดๆ ทีละเป้าหมาย (FE#28) */}
            {targetingVisual.shape === 'chain' &&
              targetingVisual.chainSequence.length > 0 && (() => {
                const pts = [];
                for (const tok of targetingVisual.chainSequence) {
                  const p = getTokenCenterPx(tok, tileSize);
                  pts.push(p.x, p.y);
                }
                const first = targetingVisual.chainSequence[0];
                const chainBox = getAreaBoxPx(
                  first.col,
                  first.row,
                  targetingVisual.chainRadiusFt,
                  cols,
                  rows,
                  tileSize,
                  4
                );
                return (
                  <Group>
                    <Rect
                      x={chainBox.x}
                      y={chainBox.y}
                      width={chainBox.width}
                      height={chainBox.height}
                      cornerRadius={10}
                      fill="rgba(255, 215, 88, 0.12)"
                      stroke="#FFD758"
                      strokeWidth={1.6}
                      dash={[5, 4]}
                      perfectDrawEnabled={false}
                    />
                    {pts.length >= 4 && (
                      <Line
                        points={pts}
                        stroke="#FFD758"
                        strokeWidth={3.2}
                        dash={[8, 4]}
                        lineCap="round"
                        lineJoin="round"
                        perfectDrawEnabled={false}
                      />
                    )}
                    {targetingVisual.chainSequence.map((tok, i) => {
                      const p = getTokenCenterPx(tok, tileSize);
                      return (
                        <Circle
                          key={`chain-hop-${tok.id}`}
                          x={p.x}
                          y={p.y}
                          radius={getTokenSpan(tok) === 2 ? tileSize * 1.02 : tileSize * 0.56}
                          stroke={i === 0 ? '#FFFBEB' : '#FFD758'}
                          strokeWidth={2.6}
                          perfectDrawEnabled={false}
                        />
                      );
                    })}
                  </Group>
                );
              })()}

            {targetingVisual.highlightedTokens.map((t) => {
              const p = getTokenCenterPx(t, tileSize);
              const span = getTokenSpan(t);
              return (
                <Circle
                  key={`hl-${t.id}`}
                  x={p.x}
                  y={p.y}
                  radius={span === 2 ? tileSize * 0.96 : tileSize * 0.49}
                  stroke={targetingVisual.accent}
                  strokeWidth={2.5}
                  dash={[6, 4]}
                  perfectDrawEnabled={false}
                />
              );
            })}
          </Group>
        )}

        {ruler && (!ruler.freeMode || ruler.blocked) && (
          <Rect
            x={ruler.targetCol * tileSize + 2}
            y={ruler.targetRow * tileSize + 2}
            width={tileSize * (ruler.span || 1) - 4}
            height={tileSize * (ruler.span || 1) - 4}
            cornerRadius={8}
            fill={overSpeed ? 'rgba(251, 113, 133, 0.18)' : 'rgba(242, 198, 121, 0.15)'}
            stroke={rulerColor}
            strokeWidth={1.6}
            perfectDrawEnabled={false}
          />
        )}
      </Layer>

      {/* เลเยอร์ 3: ประตูเปิด-ปิดได้, หมุดประตูวาร์ป และโทเคนทั้งหมดบนกระดาน */}
      {/* เลเยอร์ 2.5 (แยกอิสระ): ประกายแสง Crewpoint — ไม่รบกวนการวาดซ้ำของ Layer โทเคน */}
      <CrewpointLayer
        crewpoints={crewpoints}
        tileSize={tileSize}
        cols={cols}
        rows={rows}
        isGM={isGM}
        interactive={!isMapToolActive && !targetingAbility && !placingCrewpoint}
        onSelect={(cp) => openCrewpoint(cp.id)}
        onMove={(cpId, nextCol, nextRow) => {
          if (isGM && room?.code) {
            socketActions.moveCrewpoint(room.code, cpId, nextCol, nextRow);
          }
        }}
      />

      <Layer ref={tokenLayerRef} listening={!isMapToolActive}>
        <MapDoorsOverlay
          doors={doors}
          isGM={isGM}
          visionMode={visionMode}
          visionStates={visionResult?.tileStates || null}
          fogEnabled={fogEnabled}
          fogTiles={fogTiles}
          onToggleDoor={(door) => {
            if (targetingAbility || !room?.code) return;
            socketActions.toggleDoor(room.code, door.id);
          }}
          listening={isGM && !isMapToolActive && !targetingAbility}
          tileSize={tileSize}
        />

        <MapPortalsOverlay
          portals={portals}
          scenes={scenes}
          isGM={isGM}
          visionMode={visionMode}
          visionStates={visionResult?.tileStates || null}
          fogEnabled={fogEnabled}
          fogTiles={fogTiles}
          selectedPortalId={selectedPortalId}
          onSelectPortal={(portal) => {
            if (targetingAbility) return;
            onSelectPortal?.(portal);
          }}
          listening={isGM && !isMapToolActive && !targetingAbility}
          tileSize={tileSize}
        />

        {visibleDisplayTokens.map((token) => (
          <TokenNode
            key={token.id}
            token={token}
            dragPreview={dragPreviews[token.id]}
            positionSyncNonce={positionSyncNonce}
            hitEvent={hitEventByToken[token.id] || null}
            isSelected={selectedTokenId === token.id}
            isActiveTurn={activeTurnTokenId === token.id}
            pvpMode={pvpMode}
            canDrag={canDragToken(token)}
            isGM={isGM}
            freePlacement={freePlacement}
            cols={cols}
            rows={rows}
            onSelect={handleTokenSelect}
            onDragStep={handleDragStep}
            onDragFinish={handleDragFinish}
          />
        ))}
      </Layer>

      {/* เลเยอร์ 4: ม่านแนวสายตา + หมอกบังตา (ซ้อนร่วมกันได้ — FE#30), กรอบพู่กัน GM, หรี่ฉาก, แฟลชปะทะ, ไม้บรรทัด BFS, Ping, ลูกเต๋า และตัวเลขดาเมจ */}
      <Layer ref={vfxLayerRef} listening={false}>
        {visionMode === 'dynamic' && (
          <MapDynamicVisionOverlay
            visionStates={visionResult?.tileStates || null}
            cols={cols}
            rows={rows}
            isGM={isGM}
            tileSize={tileSize}
          />
        )}

        <MapFogOverlay
          fogEnabled={fogEnabled}
          fogTiles={fogTiles}
          previewKeys={brushPreviewKeys}
          toolMode={mapToolMode}
          isGM={isGM}
          tileSize={tileSize}
        />

        {isMapToolActive && (
          <MapBrushCursor
            hoverTile={brushHoverTile}
            toolMode={mapToolMode}
            tileSize={tileSize}
          />
        )}

        <Rect
          ref={dimOverlayRef}
          x={-400}
          y={-400}
          width={boardW + 800}
          height={boardH + 800}
          fill="#05070E"
          opacity={0}
          perfectDrawEnabled={false}
        />

        <Rect
          ref={flashOverlayRef}
          x={-400}
          y={-400}
          width={boardW + 800}
          height={boardH + 800}
          fill="#FFFBEB"
          opacity={0}
          globalCompositeOperation="lighter"
          perfectDrawEnabled={false}
        />

        {ruler && (ruler.blocked || (!ruler.freeMode && ruler.distFt > 0)) && (
          <Group>
            <Line
              points={
                ruler.pathPoints && ruler.pathPoints.length >= 4
                  ? ruler.pathPoints
                  : [ruler.from.x, ruler.from.y, ruler.to.x, ruler.to.y]
              }
              stroke={rulerColor}
              strokeWidth={3.2}
              dash={[8, 6]}
              lineCap="round"
              lineJoin="round"
              perfectDrawEnabled={false}
            />
            <Label
              x={ruler.to.x}
              y={ruler.to.y - (ruler.span === 2 ? 56 : 36)}
            >
              <Tag
                fill="#12141E"
                stroke={rulerColor}
                strokeWidth={1.5}
                cornerRadius={8}
                pointerDirection="down"
                pointerWidth={8}
                pointerHeight={5}
              />
              <Text
                text={ruler.blocked ? ruler.blockLabel : `${ruler.distFt} / ${ruler.maxFt} ft`}
                padding={6}
                fontSize={12}
                fontStyle="bold"
                fontFamily={ruler.blocked ? 'Noto Sans Thai' : 'Cinzel'}
                fill={rulerColor}
              />
            </Label>
          </Group>
        )}

        {pings.map((ping) => (
          <PingRipple key={ping.id} ping={ping} />
        ))}

        <SkillVfxLayer vfxList={vfxList} tokens={visibleDisplayTokens} tileSize={tileSize} />

        {vfxList.map((vfx) => {
          const tl = getVfxTimeline(vfx);
          if (!vfx.casterId || !tl.hasRoll) return null;
          const caster = visibleDisplayTokens.find((tok) => tok.id === vfx.casterId);
          if (!caster && !vfx.origin) return null;
          if (!isGM && !caster && vfx.origin) {
            if (fogEnabled && isTileFogged(fogEnabled, fogTiles, vfx.origin.col, vfx.origin.row)) {
              return null;
            }
            if (
              visionMode === 'dynamic' &&
              visionResult &&
              !visionResult.visibleKeys.has(tileKey(vfx.origin.col, vfx.origin.row))
            ) {
              return null;
            }
          }
          const pos = caster
            ? getTokenCenterPx(caster, tileSize)
            : gridToCenterPx(vfx.origin.col, vfx.origin.row, tileSize);
          return (
            <OverheadDiceVfx
              key={`dice-${vfx.id}`}
              x={pos.x}
              y={pos.y - (caster && getTokenSpan(caster) === 2 ? 104 : 72)}
              roll={vfx.casterRoll}
              color={vfx.casterRoll?.statColor || vfx.color}
              outcome={tl.outcome}
              spinMs={tl.diceSpinMs}
              isFreeRoll={vfx.style === 'none'}
            />
          );
        })}

        {vfxList.map((vfx) => {
          const tl = getVfxTimeline(vfx);
          const stackByToken = {};
          return (vfx.targets || []).map((t, idx) => {
            const targetToken = visibleDisplayTokens.find((tok) => tok.id === t.tokenId);
            if (!targetToken) return null;
            const stackIdx = stackByToken[t.tokenId] || 0;
            stackByToken[t.tokenId] = stackIdx + 1;
            const pos = getTokenCenterPx(targetToken, tileSize);
            return (
              <VfxFloatText
                key={`hit-${vfx.id}-${t.tokenId}-${idx}`}
                x={pos.x}
                y={pos.y - stackIdx * 24}
                text={t.text}
                color={t.color}
                kind={t.kind}
                delayMs={tl.floatTextMs}
              />
            );
          });
        })}
      </Layer>
    </Stage>
  );
}