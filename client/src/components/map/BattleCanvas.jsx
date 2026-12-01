import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Stage,
  Layer,
  Rect,
  Line,
  Circle,
  RegularPolygon,
  Star,
  Group,
  Text,
  Label,
  Tag,
} from 'react-konva';
import Konva from 'konva';
import {
  BOARD_CONFIG,
  getGridDistanceFt,
  gridToCenterPx,
  isInsideBoard,
  isTileOccupied,
  isWithinRadiusFt,
  snapToGrid,
} from '@shared/gameRules.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import { HEAVY_STYLES, getVfxTimeline } from '../../utils/vfxTimeline.js';
import TokenNode from './TokenNode.jsx';
import AmbientBoardLayer from './AmbientBoardLayer.jsx';
import SkillVfxLayer, { AnimatedGroundZones } from './SkillVfxLayer.jsx';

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
  const minCol = Math.max(0, centerCol - radiusFt);
  const maxCol = Math.min(cols - 1, centerCol + radiusFt);
  const minRow = Math.max(0, centerRow - radiusFt);
  const maxRow = Math.min(rows - 1, centerRow + radiusFt);

  return {
    x: minCol * tileSize + pad,
    y: minRow * tileSize + pad,
    width: (maxCol - minCol + 1) * tileSize - pad * 2,
    height: (maxRow - minRow + 1) * tileSize - pad * 2,
  };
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
      />
      <Circle radius={4} fill={ping.color || '#F2C679'} />
      <Text
        text={ping.playerName}
        x={-40}
        y={10}
        width={80}
        align="center"
        fontSize={11}
        fontFamily="Noto Sans Thai"
        fill="#F2C679"
      />
    </Group>
  );
}

// อนิเมชั่นลูกเต๋าเหนือหัว: ป้ายข้างๆ SUCCESS (เขียวทอง) / FAILED (เทา-แดง) / NAT 1 (เทาทั้งผืน+ออร่าแดง) / NAT 20 (สีรุ้ง!)
function OverheadDiceVfx({ x, y, roll, color, outcome, spinMs = 560 }) {
  const rootRef = useRef(null);
  const polyRef = useRef(null);
  const auraOuterRef = useRef(null);
  const auraInnerRef = useRef(null);
  const burstRef = useRef(null);
  const badgeGroupRef = useRef(null);
  const badgeRectRef = useRef(null);
  const badgeTextRef = useRef(null);
  const rainbowStarsRef = useRef(null);

  const [displayText, setDisplayText] = useState(() => String(Math.ceil(Math.random() * 20)));
  const [phase, setPhase] = useState('spin');

  const isCrit = outcome === 'crit' || Boolean(roll?.isNat20);
  const isFumble = outcome === 'fumble' || Boolean(roll?.isNat1);
  const isSuccess = !isCrit && !isFumble && outcome === 'success';
  const isFailed = !isCrit && !isFumble && outcome === 'failed';
  const hasSideBadge = isCrit || isFumble || isSuccess || isFailed;

  const palette = useMemo(() => {
    if (isCrit) {
      return {
        dieFill: '#19142B',
        dieStroke: '#FACC15',
        dieText: '#FFFBEB',
        auraColor: '#FACC15',
        badgeText: '★ NAT 20! CRIT',
        badgeBg: '#161128',
        badgeStroke: '#FACC15',
        badgeTextColor: '#FFFBEB',
        badgeWidth: 118,
      };
    }
    if (isFumble) {
      return {
        dieFill: '#475569',
        dieStroke: '#94A3B8',
        dieText: '#E2E8F0',
        auraColor: '#EF4444',
        badgeText: '☠ NAT 1!',
        badgeBg: '#475569',
        badgeStroke: '#EF4444',
        badgeTextColor: '#E2E8F0',
        badgeWidth: 86,
      };
    }
    if (isSuccess) {
      return {
        dieFill: '#0B2D24',
        dieStroke: '#FACC15',
        dieText: '#FFFBEB',
        auraColor: '#34D399',
        badgeText: '✓ SUCCESS',
        badgeBg: '#064E3B',
        badgeStroke: '#FACC15',
        badgeTextColor: '#6EE7B7',
        badgeWidth: 96,
      };
    }
    if (isFailed) {
      return {
        dieFill: '#334155',
        dieStroke: '#EF4444',
        dieText: '#FCA5A5',
        auraColor: '#EF4444',
        badgeText: '✕ FAILED',
        badgeBg: '#334155',
        badgeStroke: '#F87171',
        badgeTextColor: '#FCA5A5',
        badgeWidth: 88,
      };
    }
    const base = color || '#F2C679';
    return {
      dieFill: '#151828',
      dieStroke: base,
      dieText: '#FFFBEB',
      auraColor: base,
      badgeText: '',
      badgeBg: '#151828',
      badgeStroke: base,
      badgeTextColor: '#FFFBEB',
      badgeWidth: 88,
    };
  }, [isCrit, isFumble, isSuccess, isFailed, color]);

  useEffect(() => {
    const root = rootRef.current;
    const poly = polyRef.current;
    const burst = burstRef.current;
    const auraOuter = auraOuterRef.current;
    const auraInner = auraInnerRef.current;
    const badgeGroup = badgeGroupRef.current;
    const badgeRect = badgeRectRef.current;
    const badgeText = badgeTextRef.current;
    const starsGroup = rainbowStarsRef.current;
    if (!root || !poly) return;

    const layer = root.getLayer();
    let lastFlip = 0;
    let locked = false;

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;

      if (t < spinMs) {
        poly.rotation(t * 0.98);
        const pulse = 1 + Math.sin(t * 0.025) * 0.1;
        poly.scale({ x: pulse, y: pulse });
        if (t - lastFlip > 55) {
          lastFlip = t;
          setDisplayText(String(1 + Math.floor(Math.random() * 20)));
        }
        return;
      }

      if (!locked) {
        locked = true;
        setPhase('locked');
        setDisplayText(String(roll?.total ?? '★'));
        poly.rotation(0);
      }

      const dt = t - spinMs;

      if (dt < 220) {
        const s = 1.44 - (dt / 220) * 0.34;
        poly.scale({ x: s, y: s });
      } else {
        poly.scale({ x: 1.1, y: 1.1 });
      }

      if (isFumble && dt < 360) {
        const decay = 1 - dt / 360;
        poly.x(Math.sin(dt * 0.09) * 5 * decay);
      } else {
        poly.x(0);
      }

      if (burst) {
        if (dt < 540) {
          const p = dt / 540;
          burst.radius(16 + p * (isCrit ? 58 : isFumble ? 50 : 44));
          burst.opacity(1 - p);
        } else {
          burst.opacity(0);
        }
      }

      if (badgeGroup && hasSideBadge) {
        const popP = Math.min(1, dt / 240);
        const overshoot = popP < 0.72 ? (popP / 0.72) * 1.12 : 1.12 - ((popP - 0.72) / 0.28) * 0.12;
        badgeGroup.opacity(Math.min(1, dt / 110));
        badgeGroup.scale({ x: Math.max(0.05, overshoot), y: Math.max(0.05, overshoot) });
        badgeGroup.x(20 + Math.min(1, popP) * 11);
      }

      if (isCrit) {
        const hue = (dt * 0.42) % 360;
        const hue2 = (hue + 95) % 360;
        const hue3 = (hue + 210) % 360;
        const c1 = `hsl(${hue}, 96%, 64%)`;
        const c2 = `hsl(${hue2}, 96%, 68%)`;
        const c3 = `hsl(${hue3}, 96%, 72%)`;

        poly.stroke(c1);
        poly.shadowColor(c1);
        if (burst) {
          burst.stroke(c2);
          burst.shadowColor(c2);
        }
        if (auraOuter) {
          auraOuter.opacity(0.88);
          auraOuter.stroke(c1);
          auraOuter.shadowColor(c2);
          auraOuter.rotation((dt / 1000) * 120);
        }
        if (auraInner) {
          auraInner.opacity(0.65);
          auraInner.stroke(c3);
          auraInner.rotation(-(dt / 1000) * 150);
        }
        if (badgeRect) {
          badgeRect.stroke(c1);
          badgeRect.shadowColor(c2);
        }
        if (badgeText) {
          badgeText.fill(c2);
        }
        if (starsGroup) {
          starsGroup.opacity(dt < 900 ? 0.95 : Math.max(0, 1 - (dt - 900) / 360));
          starsGroup.rotation((dt / 1000) * 95);
          const sc = 0.65 + Math.min(1, dt / 260) * 0.52;
          starsGroup.scale({ x: sc, y: sc });
        }
      } else if (isFumble) {
        const pulse = 0.68 + Math.sin(dt * 0.022) * 0.3;
        if (auraOuter) {
          auraOuter.opacity(pulse);
          auraOuter.scale({ x: 1 + Math.sin(dt * 0.018) * 0.08, y: 1 + Math.sin(dt * 0.018) * 0.08 });
          auraOuter.rotation(-(dt / 1000) * 48);
        }
        if (auraInner) {
          auraInner.opacity(0.5 + Math.sin(dt * 0.028) * 0.25);
        }
      } else if (isSuccess) {
        if (auraOuter) {
          auraOuter.opacity(0.72);
          auraOuter.rotation((dt / 1000) * 55);
        }
      } else if (isFailed) {
        if (auraOuter) {
          auraOuter.opacity(0.45);
        }
      }

      const holdMs = isCrit || isFumble ? 1020 : 840;
      const fadeMs = 460;
      if (dt > holdMs) {
        const fade = Math.max(0, 1 - (dt - holdMs) / fadeMs);
        root.opacity(fade);
        root.y(y - (dt - holdMs) * 0.045);
        if (fade <= 0) {
          anim.stop();
        }
      }
    }, layer);

    anim.start();
    return () => anim.stop();
  }, [roll, y, spinMs, isCrit, isFumble, isSuccess, isFailed, hasSideBadge]);

  const modLabel =
    phase === 'locked' && roll?.mod
      ? `${roll.base}${roll.mod > 0 ? `+${roll.mod}` : roll.mod}`
      : '';

  return (
    <Group ref={rootRef} x={x} y={y} listening={false}>
      <Circle
        ref={auraInnerRef}
        radius={25}
        fill={isFumble ? 'rgba(220, 38, 38, 0.38)' : undefined}
        stroke={isCrit ? '#38BDF8' : palette.auraColor}
        strokeWidth={isFumble ? 4.5 : 2.2}
        opacity={0}
        shadowColor={isFumble ? '#DC2626' : palette.auraColor}
        shadowBlur={isFumble ? 34 : 22}
        shadowOpacity={1}
        globalCompositeOperation="lighter"
      />
      <Circle
        ref={auraOuterRef}
        radius={28}
        stroke={palette.auraColor}
        strokeWidth={isFumble ? 3.5 : isCrit ? 3.2 : 2.4}
        dash={isFumble ? [6, 4] : [10, 5]}
        opacity={0}
        shadowColor={isFumble ? '#EF4444' : palette.auraColor}
        shadowBlur={isFumble ? 30 : 24}
        shadowOpacity={1}
        globalCompositeOperation="lighter"
      />

      {isCrit && (
        <Group ref={rainbowStarsRef} opacity={0} scaleX={0.5} scaleY={0.5}>
          {['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC', '#F472B6'].map((hex, i) => {
            const ang = (i / 6) * Math.PI * 2;
            return (
              <Star
                key={i}
                x={Math.cos(ang) * 34}
                y={Math.sin(ang) * 34}
                numPoints={4}
                innerRadius={2.2}
                outerRadius={6.5}
                fill={hex}
                shadowColor={hex}
                shadowBlur={12}
                globalCompositeOperation="lighter"
              />
            );
          })}
        </Group>
      )}

      <Circle
        ref={burstRef}
        radius={16}
        stroke={palette.auraColor}
        strokeWidth={3.8}
        opacity={0}
        shadowColor={palette.auraColor}
        shadowBlur={26}
      />

      <RegularPolygon
        ref={polyRef}
        sides={6}
        radius={21}
        fill={phase === 'locked' ? palette.dieFill : '#1E2236'}
        stroke={phase === 'locked' ? palette.dieStroke : color || '#F2C679'}
        strokeWidth={phase === 'locked' ? 3.2 : 2.2}
        shadowColor={phase === 'locked' ? (isFumble ? '#EF4444' : palette.dieStroke) : color || '#F2C679'}
        shadowBlur={phase === 'locked' ? (isFumble ? 28 : 26) : 16}
        shadowOpacity={0.96}
      />

      <Text
        text={displayText}
        x={-28}
        y={-11}
        width={56}
        align="center"
        fontSize={phase === 'locked' ? 19 : 15}
        fontStyle="bold"
        fontFamily="Cinzel"
        fill={phase === 'locked' ? palette.dieText : color || '#F2C679'}
        stroke="#0A0C12"
        strokeWidth={3}
        fillAfterStrokeEnabled
      />

      {hasSideBadge && (
        <Group ref={badgeGroupRef} x={20} y={-13} opacity={0} scaleX={0.2} scaleY={0.2}>
          <Rect
            ref={badgeRectRef}
            width={palette.badgeWidth}
            height={25}
            cornerRadius={12}
            fill={palette.badgeBg}
            stroke={palette.badgeStroke}
            strokeWidth={isFumble || isCrit ? 2.4 : 1.8}
            shadowColor={isFumble ? '#EF4444' : palette.auraColor}
            shadowBlur={isFumble ? 24 : 18}
            shadowOpacity={0.95}
          />
          <Text
            ref={badgeTextRef}
            text={palette.badgeText}
            x={0}
            y={5}
            width={palette.badgeWidth}
            align="center"
            fontSize={11.5}
            fontStyle="bold"
            fontFamily="Cinzel"
            fill={palette.badgeTextColor}
            stroke="#090B12"
            strokeWidth={2.2}
            fillAfterStrokeEnabled
          />
        </Group>
      )}

      {modLabel && (
        <Text
          text={modLabel}
          x={-44}
          y={24}
          width={88}
          align="center"
          fontSize={10.5}
          fontStyle="bold"
          fontFamily="Cinzel"
          fill={isFumble ? '#CBD5E1' : isFailed ? '#FCA5A5' : isSuccess ? '#FDE68A' : palette.dieStroke}
          stroke="#0A0C12"
          strokeWidth={2.5}
          fillAfterStrokeEnabled
        />
      )}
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
        shadowColor={color || '#000000'}
        shadowBlur={kind === 'crit' ? 18 : 10}
      />
    </Group>
  );
}

export default function BattleCanvas({ stageRef }) {
  const session = useAuthStore((s) => s.session);
  const room = useRoomStore((s) => s.room);
  const gmBypass = useRoomStore((s) => s.gmBypass);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const selectToken = useRoomStore((s) => s.selectToken);

  const map = useMapStore((s) => s.map);
  const tokens = useMapStore((s) => s.tokens);
  const zones = useMapStore((s) => s.zones);
  const dragPreviews = useMapStore((s) => s.dragPreviews);
  const pings = useMapStore((s) => s.pings);
  const vfxList = useMapStore((s) => s.vfxList);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);
  const positionSyncNonce = useMapStore((s) => s.positionSyncNonce);
  const commitTokenMove = useMapStore((s) => s.commitTokenMove);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const targetingAbility = useCombatStore((s) => s.targetingAbility);
  const hoverTile = useCombatStore((s) => s.hoverTile);
  const setHoverTile = useCombatStore((s) => s.setHoverTile);
  const clearTargeting = useCombatStore((s) => s.clearTargeting);

  const activeEntry = combatPhase === 'active' ? order[turnIndex] : null;
  const activeTurnTokenId = activeEntry?.tokenId || null;

  const isGM = session?.mode === 'gm';
  const myCharacterId = session?.character?.blueprint?.id || '';
  const myNameTh = session?.character?.blueprint?.nameTh || '';

  const [viewport, setViewport] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const [ruler, setRuler] = useState(null);

  const baseLayerRef = useRef(null);
  const tokenLayerRef = useRef(null);
  const vfxLayerRef = useRef(null);
  const dimOverlayRef = useRef(null);
  const flashOverlayRef = useRef(null);
  const lastProcessedVfxIdRef = useRef('');

  const initializedRef = useRef(false);
  const lastDistRef = useRef(0);
  const lastCenterRef = useRef(null);
  const pointerDownRef = useRef(null);

  const tileSize = BOARD_CONFIG.TILE_SIZE;
  const cols = map?.cols || BOARD_CONFIG.DEFAULT_COLS;
  const rows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS;
  const boardW = cols * tileSize;
  const boardH = rows * tileSize;

  // ผสาน Pre-Impact Snapshot เพื่อให้มอนสเตอร์/เป้าหมายคงสภาพเดิมจนกว่าเอฟเฟกต์จะปะทะจริง
  const displayTokens = useMemo(() => {
    const entries = Object.values(vfxOverrides || {});
    if (entries.length === 0) return tokens;

    const patchByToken = {};
    for (const entry of entries) {
      if (entry?.casterMove?.tokenId) {
        const cid = entry.casterMove.tokenId;
        if (!patchByToken[cid]) patchByToken[cid] = {};
        if (patchByToken[cid].col === undefined) {
          patchByToken[cid].col = entry.casterMove.col;
          patchByToken[cid].row = entry.casterMove.row;
        }
      }
      for (const snap of entry?.targets || []) {
        if (!snap?.tokenId) continue;
        if (!patchByToken[snap.tokenId]) patchByToken[snap.tokenId] = {};
        const dst = patchByToken[snap.tokenId];
        if (dst.hp === undefined && snap.hp !== undefined) dst.hp = snap.hp;
        if (dst.shield === undefined && snap.shield !== undefined) dst.shield = snap.shield;
        if (dst.statuses === undefined && snap.statuses !== undefined) dst.statuses = snap.statuses;
        if (dst.col === undefined && snap.col !== undefined) {
          dst.col = snap.col;
          dst.row = snap.row;
        }
      }
    }

    return tokens.map((tok) => {
      const patch = patchByToken[tok.id];
      return patch ? { ...tok, ...patch } : tok;
    });
  }, [tokens, vfxOverrides]);

  // ซ่อนอาณาเขตที่เพิ่งเสกไว้จนถึงจังหวะปล่อยสกิล (launchMs)
  const displayZones = useMemo(() => {
    const hiddenIds = new Set(
      Object.values(vfxOverrides || {})
        .map((e) => e?.hiddenZoneId)
        .filter(Boolean)
    );
    if (hiddenIds.size === 0) return zones;
    return zones.filter((z) => !hiddenIds.has(z.id));
  }, [zones, vfxOverrides]);

  useEffect(() => {
    const updateSize = () => {
      const vv = window.visualViewport;
      setViewport({
        width: Math.round(vv?.width || window.innerWidth),
        height: Math.round(vv?.height || window.innerHeight),
      });
    };
    window.addEventListener('resize', updateSize);
    window.visualViewport?.addEventListener('resize', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.visualViewport?.removeEventListener('resize', updateSize);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || initializedRef.current) return;
    initializedRef.current = true;

    const isMobile = window.innerWidth <= 640;
    const initScale = isMobile ? 0.68 : 1;
    stage.scale({ x: initScale, y: initScale });
    stage.position({
      x: Math.round((window.innerWidth - boardW * initScale) / 2),
      y: Math.round((window.innerHeight - boardH * initScale) / 2),
    });
  }, [stageRef, boardW, boardH]);

  // Impact Juice: หรี่ฉากช่วงสร้างวงเวท + สั่นหน้าจอ + แฟลชวาบตรงจังหวะปะทะ
  useEffect(() => {
    const latest = vfxList[vfxList.length - 1];
    if (!latest || latest.id === lastProcessedVfxIdRef.current) return;
    lastProcessedVfxIdRef.current = latest.id;

    const tl = getVfxTimeline(latest);
    if (!tl.hasSkillVfx) return;

    const isBurst = tl.isBurst;
    const isCrit = tl.outcome === 'crit';
    const isHeavy = HEAVY_STYLES.has(tl.style);
    const hasDamage = (latest.targets || []).some(
      (t) => t.kind === 'damage' || t.kind === 'crit'
    );

    const layers = [baseLayerRef.current, tokenLayerRef.current, vfxLayerRef.current].filter(Boolean);
    const dimNode = dimOverlayRef.current;
    const flashNode = flashOverlayRef.current;

    const shakePower = isBurst ? 12 : isCrit ? 9 : isHeavy ? 5.5 : hasDamage ? 3.2 : 0;
    const shakeMs = isBurst ? 640 : isCrit ? 450 : isHeavy ? 320 : 220;

    let shakeAnim = null;
    let dimAnim = null;

    const shouldDim = isBurst || isCrit || tl.style === 'wrath_of_lightning';
    const dimTimer = setTimeout(() => {
      if (!shouldDim || !dimNode) return;
      const dimLayer = dimNode.getLayer();
      const dimDur = isBurst ? 2500 : 1350;
      const peakOpacity = isBurst ? 0.56 : 0.34;

      dimAnim = new Konva.Animation((frame) => {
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
        }
      }, dimLayer);
      dimAnim.start();
    }, tl.castStartMs);

    const impactTimer = setTimeout(() => {
      if (shakePower <= 0 || layers.length === 0) return;

      if (flashNode && shouldDim) {
        flashNode.fill(latest.color || '#FFFBEB');
      }

      shakeAnim = new Konva.Animation((frame) => {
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
        }
      }, layers);
      shakeAnim.start();
    }, tl.impactMs);

    return () => {
      clearTimeout(dimTimer);
      clearTimeout(impactTimer);
      shakeAnim?.stop();
      dimAnim?.stop();
      for (const lyr of layers) {
        lyr.offsetX(0);
        lyr.offsetY(0);
      }
      if (dimNode) dimNode.opacity(0);
      if (flashNode) flashNode.opacity(0);
    };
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

  const gridLines = useMemo(() => {
    const lines = [];
    for (let c = 0; c <= cols; c++) {
      lines.push({ key: `v-${c}`, points: [c * tileSize, 0, c * tileSize, boardH] });
    }
    for (let r = 0; r <= rows; r++) {
      lines.push({ key: `h-${r}`, points: [0, r * tileSize, boardW, r * tileSize] });
    }
    return lines;
  }, [cols, rows, tileSize, boardW, boardH]);

  const targetingVisual = useMemo(() => {
    if (combatPhase !== 'active' || !targetingAbility) return null;
    const caster = tokens.find((t) => t.id === targetingAbility.casterTokenId);
    if (!caster) return null;

    const ab = targetingAbility.ability;
    const spec = ab.targeting || { shape: 'single', affects: 'enemies' };
    const shape = spec.shape || 'single';
    const rangeFt = spec.rangeFt ?? 0;
    const radiusFt = spec.radiusFt ?? 1;
    const accent = ab.vfxColor || caster.color || '#F2C679';

    const selectedToken = tokens.find((t) => t.id === selectedTokenId) || null;
    const livingTokens = tokens.filter((t) => (t.hp ?? 0) > 0);

    const validTiles = [];
    if (shape === 'tile' && rangeFt > 0) {
      const minC = Math.max(0, caster.col - rangeFt);
      const maxC = Math.min(cols - 1, caster.col + rangeFt);
      const minR = Math.max(0, caster.row - rangeFt);
      const maxR = Math.min(rows - 1, caster.row + rangeFt);
      for (let c = minC; c <= maxC; c++) {
        for (let r = minR; r <= maxR; r++) {
          if (c === caster.col && r === caster.row) continue;
          if (!isTileOccupied(tokens, c, r, caster.id)) {
            validTiles.push({ col: c, row: r });
          }
        }
      }
    }

    let aoeCenter = null;
    let aoeInRange = true;
    if (shape === 'self_aura') {
      aoeCenter = { col: caster.col, row: caster.row };
    } else if (shape === 'circle') {
      if (hoverTile && isInsideBoard(hoverTile.col, hoverTile.row, cols, rows)) {
        aoeCenter = hoverTile;
      } else if (selectedToken && (selectedToken.hp ?? 0) > 0) {
        aoeCenter = { col: selectedToken.col, row: selectedToken.row };
      }
      if (aoeCenter && rangeFt > 0) {
        aoeInRange = getGridDistanceFt(caster.col, caster.row, aoeCenter.col, aoeCenter.row) <= rangeFt;
      }
    }

    let highlightedTokens = [];
    let chainOrigin = null;

    if (shape === 'self_aura' && aoeCenter) {
      highlightedTokens = livingTokens.filter((t) => {
        if (!isWithinRadiusFt(aoeCenter.col, aoeCenter.row, t.col, t.row, radiusFt)) return false;
        if (spec.affects === 'allies') return t.role === caster.role;
        if (spec.affects === 'enemies') return t.role !== caster.role && t.role !== 'npc';
        return t.role !== 'npc';
      });
    } else if (shape === 'circle' && aoeCenter && aoeInRange) {
      highlightedTokens = livingTokens.filter((t) => {
        if (!isWithinRadiusFt(aoeCenter.col, aoeCenter.row, t.col, t.row, radiusFt)) return false;
        if (spec.affects === 'enemies') return t.role !== caster.role && t.role !== 'npc';
        if (spec.affects === 'allies') return t.role === caster.role;
        return t.role !== 'npc';
      });
    } else if (shape === 'single' || shape === 'chain') {
      highlightedTokens = livingTokens.filter((t) => {
        if (spec.affects === 'enemies' && (t.role === caster.role || t.role === 'npc')) return false;
        if (spec.affects === 'allies' && t.role !== caster.role) return false;
        if (rangeFt > 0 && getGridDistanceFt(caster.col, caster.row, t.col, t.row) > rangeFt) return false;
        return true;
      });

      if (shape === 'chain') {
        const hoveredEnemy = hoverTile
          ? highlightedTokens.find((t) => t.col === hoverTile.col && t.row === hoverTile.row)
          : null;
        chainOrigin =
          hoveredEnemy ||
          highlightedTokens.find((t) => t.id === selectedTokenId) ||
          null;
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
      chainRadiusFt: spec.chainRadiusFt ?? 2,
      accent,
      validTiles,
      aoeCenter,
      aoeInRange,
      highlightedTokens,
      chainOrigin,
    };
  }, [combatPhase, targetingAbility, tokens, hoverTile, selectedTokenId, cols, rows]);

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

  const getRemainingMoveFt = (token) => {
    if (combatPhase === 'active' && activeEntry?.tokenId === token.id) {
      return Number(activeEntry.movementLeftFt ?? token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
    }
    return Number(token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
  };

  const canDragToken = (token) => {
    if (targetingAbility) return false;

    const inCombatPhase = combatPhase === 'active' || combatPhase === 'rolling';

    if (isGM) {
      if (gmBypass || !inCombatPhase) return true;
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
    if (combatPhase === 'active') {
      if (activeTurnTokenId !== token.id) return false;
      if (getRemainingMoveFt(token) <= 0) return false;
    }
    if ((token.statuses || []).some((s) => s.lockMove)) return false;
    return true;
  };

  const handleTokenSelect = (tokenId) => {
    selectToken(tokenId);

    if (!targetingAbility || !room?.code) return;
    const caster = tokens.find((t) => t.id === targetingAbility.casterTokenId);
    const clicked = tokens.find((t) => t.id === tokenId);
    if (!caster || !clicked) return;

    const ab = targetingAbility.ability;
    const spec = ab.targeting || { shape: 'single', affects: 'enemies' };
    const shape = spec.shape || 'single';
    const rangeFt = spec.rangeFt ?? 0;

    if (shape === 'tile') {
      useRoomStore.getState().setError('ช่องนั้นมีตัวละครอื่นยืนอยู่ กรุณาแตะช่องพื้นว่างสีสว่างเพื่อวาร์ป');
      return;
    }

    if (shape === 'circle') {
      const dist = getGridDistanceFt(caster.col, caster.row, clicked.col, clicked.row);
      if (rangeFt > 0 && dist > rangeFt) {
        useRoomStore.getState().setError(`ไกลเกินระยะวาง AoE! (ห่าง ${dist} ft / สูงสุด ${rangeFt} ft)`);
        return;
      }
      socketActions.castAbility({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: clicked.id,
        targetTile: { col: clicked.col, row: clicked.row },
        rollMode: targetingAbility.rollMode,
      });
      clearTargeting();
      return;
    }

    if (shape === 'self_aura' || shape === 'self') {
      socketActions.castAbility({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: clicked.id,
        rollMode: targetingAbility.rollMode,
      });
      clearTargeting();
      return;
    }

    if ((clicked.hp ?? 0) <= 0) {
      useRoomStore.getState().setError(`${clicked.name} สิ้นชีพไปแล้ว ห้ามใช้สกิลใส่`);
      return;
    }
    if (spec.affects === 'enemies' && clicked.role === caster.role) {
      useRoomStore.getState().setError('ท่านี้ใช้โจมตีศัตรูเท่านั้น กรุณาแตะเลือกศัตรู');
      return;
    }
    const dist = getGridDistanceFt(caster.col, caster.row, clicked.col, clicked.row);
    if (rangeFt > 0 && clicked.id !== caster.id && dist > rangeFt) {
      useRoomStore.getState().setError(`เป้าหมายไกลเกินระยะ! (ห่าง ${dist} ft / สูงสุด ${rangeFt} ft)`);
      return;
    }

    socketActions.castAbility({
      roomCode: room.code,
      casterTokenId: caster.id,
      abilityId: ab.id,
      targetTokenId: clicked.id,
      rollMode: targetingAbility.rollMode,
    });
    clearTargeting();
  };

  const handleStageClickOrTap = (e) => {
    if (e.target !== e.target.getStage()) return;

    const pointer = stageRef.current?.getPointerPosition();
    if (pointer && pointerDownRef.current) {
      const moved = Math.hypot(
        pointer.x - pointerDownRef.current.x,
        pointer.y - pointerDownRef.current.y
      );
      if (moved > 8) return;
    }

    if (!targetingAbility || !room?.code) {
      selectToken(null);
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
    const dist = getGridDistanceFt(caster.col, caster.row, tile.col, tile.row);

    if (shape === 'tile') {
      if (dist === 0) {
        useRoomStore.getState().setError('กรุณาแตะช่องพื้นอื่นที่ไม่ใช่ช่องที่ยืนอยู่');
        return;
      }
      if (rangeFt > 0 && dist > rangeFt) {
        useRoomStore.getState().setError(`ไกลเกินระยะวาร์ป! (ห่าง ${dist} ft / สูงสุด ${rangeFt} ft)`);
        return;
      }
      if (isTileOccupied(tokens, tile.col, tile.row, caster.id)) {
        useRoomStore.getState().setError('ช่องนั้นมีตัวละครอื่นยืนอยู่ ไม่สามารถวาร์ปทับได้');
        return;
      }
      socketActions.castAbility({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: caster.id,
        targetTile: tile,
        rollMode: targetingAbility.rollMode,
      });
      clearTargeting();
      return;
    }

    if (shape === 'circle') {
      if (rangeFt > 0 && dist > rangeFt) {
        useRoomStore.getState().setError(`จุดวาง AoE ไกลเกินระยะ! (ห่าง ${dist} ft / สูงสุด ${rangeFt} ft)`);
        return;
      }
      socketActions.castAbility({
        roomCode: room.code,
        casterTokenId: caster.id,
        abilityId: ab.id,
        targetTokenId: caster.id,
        targetTile: tile,
        rollMode: targetingAbility.rollMode,
      });
      clearTargeting();
      return;
    }

    if (shape === 'self_aura' || shape === 'self') {
      const r = shape === 'self' ? 0 : spec.radiusFt ?? 1;
      if (dist <= r) {
        socketActions.castAbility({
          roomCode: room.code,
          casterTokenId: caster.id,
          abilityId: ab.id,
          targetTokenId: caster.id,
          rollMode: targetingAbility.rollMode,
        });
      }
      clearTargeting();
      return;
    }

    if (rangeFt > 0 && dist > rangeFt) {
      clearTargeting();
    } else {
      useRoomStore.getState().setError('กรุณาแตะที่ตัวศัตรูในกรอบระยะเพื่อร่ายสกิล');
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

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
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

  const handleMouseMove = () => {
    if (!targetingAbility) return;
    const tile = getPointerTile();
    setHoverTile(tile);
  };

  const handleTouchMove = (e) => {
    const touches = e.evt.touches;
    if (!touches || touches.length !== 2) return;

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
  };

  const handleDragStep = (token, pos, shouldEmit) => {
    const snapped = snapToGrid(pos.x, pos.y, tileSize);
    const targetCol = Math.max(0, Math.min(cols - 1, snapped.col));
    const targetRow = Math.max(0, Math.min(rows - 1, snapped.row));
    const distFt = getGridDistanceFt(token.col, token.row, targetCol, targetRow);

    const usePoolForRuler =
      combatPhase === 'active' && token.role !== 'npc' && (!isGM || !gmBypass);
    const maxFt = usePoolForRuler
      ? getRemainingMoveFt(token)
      : token.speedFt || BOARD_CONFIG.DEFAULT_SPEED_FT;

    setRuler({
      from: gridToCenterPx(token.col, token.row, tileSize),
      to: pos,
      targetCol,
      targetRow,
      distFt,
      maxFt,
    });

    if (shouldEmit && room?.code) {
      socketActions.dragPreview({
        roomCode: room.code,
        tokenId: token.id,
        characterId: token.characterId || '',
        x: pos.x,
        y: pos.y,
      });
    }
  };

  const handleDragFinish = (token, col, row) => {
    setRuler(null);

    const enforceMovePool =
      combatPhase === 'active' && token.role !== 'npc' && (!isGM || !gmBypass);

    if (enforceMovePool) {
      const distFt = getGridDistanceFt(token.col, token.row, col, row);
      const moveLeft = getRemainingMoveFt(token);
      if (distFt > moveLeft) {
        useRoomStore
          .getState()
          .setError(
            `👣 ${token.name} ระยะเดินไม่พอ! เหลืออีก ${moveLeft} ft ในเทิร์นนี้ (พยายามเดิน ${distFt} ft)`
          );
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
        gmBypass: isGM ? gmBypass : false,
      });
    }
    return true;
  };

  const overSpeed = ruler && ruler.distFt > ruler.maxFt;
  const rulerColor = overSpeed ? '#FB7185' : '#F2C679';

  return (
    <Stage
      ref={stageRef}
      width={viewport.width}
      height={viewport.height}
      draggable
      onWheel={handleWheel}
      onMouseMove={handleMouseMove}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onMouseDown={() => {
        const p = stageRef.current?.getPointerPosition();
        pointerDownRef.current = p ? { x: p.x, y: p.y } : null;
      }}
      onTouchStart={(e) => {
        if (e.evt.touches?.length === 1) {
          const p = stageRef.current?.getPointerPosition();
          pointerDownRef.current = p ? { x: p.x, y: p.y } : null;
        }
      }}
      onClick={handleStageClickOrTap}
      onTap={handleStageClickOrTap}
      onContextMenu={(e) => {
        e.evt.preventDefault();
        if (targetingAbility) {
          clearTargeting();
        } else {
          emitPingAtPointer();
        }
      }}
      onDblTap={(e) => {
        if (!targetingAbility && e.target === e.target.getStage()) {
          emitPingAtPointer();
        }
      }}
      style={{ cursor: targetingAbility ? 'crosshair' : 'grab' }}
    >
      {/* เลเยอร์ 1: พื้นกระดาน, เส้นกริด, บรรยากาศแสงเทียน, พื้นอาณาเขต และกรอบเล็งระยะ/AoE */}
      <Layer ref={baseLayerRef} listening={false}>
        <Rect
          x={0}
          y={0}
          width={boardW}
          height={boardH}
          fill="#191C29"
          cornerRadius={14}
          stroke="rgba(242, 198, 121, 0.35)"
          strokeWidth={2}
          shadowColor="#000000"
          shadowBlur={40}
          shadowOpacity={0.65}
        />

        {gridLines.map((line) => (
          <Line
            key={line.key}
            points={line.points}
            stroke="rgba(242, 198, 121, 0.09)"
            strokeWidth={1}
          />
        ))}

        <AmbientBoardLayer boardW={boardW} boardH={boardH} />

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
                  />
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
                  />
                );
              })}

            {(targetingVisual.shape === 'self_aura' || targetingVisual.shape === 'circle') &&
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
                      shadowColor={aoeColor}
                      shadowBlur={16}
                      shadowOpacity={0.75}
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

            {targetingVisual.shape === 'chain' &&
              targetingVisual.chainOrigin && (() => {
                const chainBox = getAreaBoxPx(
                  targetingVisual.chainOrigin.col,
                  targetingVisual.chainOrigin.row,
                  targetingVisual.chainRadiusFt,
                  cols,
                  rows,
                  tileSize,
                  4
                );
                return (
                  <Rect
                    x={chainBox.x}
                    y={chainBox.y}
                    width={chainBox.width}
                    height={chainBox.height}
                    cornerRadius={10}
                    fill="rgba(255, 215, 88, 0.16)"
                    stroke="#FFD758"
                    strokeWidth={2}
                    dash={[5, 4]}
                  />
                );
              })()}

            {targetingVisual.highlightedTokens.map((t) => {
              const p = gridToCenterPx(t.col, t.row, tileSize);
              return (
                <Circle
                  key={`hl-${t.id}`}
                  x={p.x}
                  y={p.y}
                  radius={tileSize * 0.49}
                  stroke={targetingVisual.accent}
                  strokeWidth={2.5}
                  dash={[6, 4]}
                  shadowColor={targetingVisual.accent}
                  shadowBlur={16}
                />
              );
            })}
          </Group>
        )}

        {ruler && (
          <Rect
            x={ruler.targetCol * tileSize + 2}
            y={ruler.targetRow * tileSize + 2}
            width={tileSize - 4}
            height={tileSize - 4}
            cornerRadius={8}
            fill={overSpeed ? 'rgba(251, 113, 133, 0.16)' : 'rgba(242, 198, 121, 0.15)'}
            stroke={rulerColor}
            strokeWidth={1.5}
          />
        )}
      </Layer>

      {/* เลเยอร์ 2: โทเคนทั้งหมดบนกระดาน (ใช้ displayTokens เพื่อหน่วงความตาย/HP ให้ตรงจังหวะปะทะ) */}
      <Layer ref={tokenLayerRef}>
        {displayTokens.map((token) => (
          <TokenNode
            key={token.id}
            token={token}
            dragPreview={dragPreviews[token.id]}
            positionSyncNonce={positionSyncNonce}
            hitEvent={hitEventByToken[token.id] || null}
            isSelected={selectedTokenId === token.id}
            isActiveTurn={activeTurnTokenId === token.id}
            canDrag={canDragToken(token)}
            cols={cols}
            rows={rows}
            onSelect={handleTokenSelect}
            onDragStep={handleDragStep}
            onDragFinish={handleDragFinish}
          />
        ))}
      </Layer>

      {/* เลเยอร์ 3: หรี่ฉาก, แฟลชปะทะ, ไม้บรรทัด, วงแหวนเวท & ลำแสง VFX, ลูกเต๋า และดาเมจ */}
      <Layer ref={vfxLayerRef} listening={false}>
        <Rect
          ref={dimOverlayRef}
          x={-400}
          y={-400}
          width={boardW + 800}
          height={boardH + 800}
          fill="#05070E"
          opacity={0}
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
        />

        {ruler && ruler.distFt > 0 && (
          <Group>
            <Line
              points={[ruler.from.x, ruler.from.y, ruler.to.x, ruler.to.y]}
              stroke={rulerColor}
              strokeWidth={3}
              dash={[8, 6]}
              lineCap="round"
            />
            <Label
              x={(ruler.from.x + ruler.to.x) / 2}
              y={(ruler.from.y + ruler.to.y) / 2 - 14}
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
                text={`${ruler.distFt} / ${ruler.maxFt} ft`}
                padding={6}
                fontSize={12}
                fontStyle="bold"
                fontFamily="Cinzel"
                fill={rulerColor}
              />
            </Label>
          </Group>
        )}

        {pings.map((ping) => (
          <PingRipple key={ping.id} ping={ping} />
        ))}

        <SkillVfxLayer vfxList={vfxList} tokens={displayTokens} tileSize={tileSize} />

        {/* เฟส 1: ลูกเต๋าเหนือหัว (ยึดช่องเริ่มต้น vfx.origin เพื่อให้ลอยถูกจุดแม้ผู้ร่ายพุ่ง/วาร์ป) */}
        {vfxList.map((vfx) => {
          const tl = getVfxTimeline(vfx);
          if (!vfx.casterId || !tl.hasRoll) return null;
          const caster = displayTokens.find((tok) => tok.id === vfx.casterId);
          if (!caster && !vfx.origin) return null;
          const pos = vfx.origin
            ? gridToCenterPx(vfx.origin.col, vfx.origin.row, tileSize)
            : gridToCenterPx(caster.col, caster.row, tileSize);
          return (
            <OverheadDiceVfx
              key={`dice-${vfx.id}`}
              x={pos.x}
              y={pos.y - 72}
              roll={vfx.casterRoll}
              color={vfx.color}
              outcome={tl.outcome}
              spinMs={tl.diceSpinMs}
            />
          );
        })}

        {/* เฟส 4: ตัวเลขดาเมจ/ฮีล/MISS เด้งขึ้นหลังลำแสงปะทะ */}
        {vfxList.map((vfx) => {
          const tl = getVfxTimeline(vfx);
          return (vfx.targets || []).map((t, idx) => {
            const targetToken = tokens.find((tok) => tok.id === t.tokenId);
            if (!targetToken) return null;
            const pos = gridToCenterPx(targetToken.col, targetToken.row, tileSize);
            return (
              <VfxFloatText
                key={`hit-${vfx.id}-${t.tokenId}-${idx}`}
                x={pos.x}
                y={pos.y - idx * 24}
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