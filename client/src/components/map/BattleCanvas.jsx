import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Stage,
  Layer,
  Rect,
  Line,
  Circle,
  RegularPolygon,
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
import TokenNode from './TokenNode.jsx';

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

// สร้างเส้นสายฟ้าซิกแซกจากจุด A ไป B
function buildJaggedPoints(p1, p2, segments = 6, jitter = 14) {
  const pts = [p1.x, p1.y];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const offset = (Math.random() - 0.5) * 2 * jitter;
    pts.push(p1.x + dx * t + nx * offset, p1.y + dy * t + ny * offset);
  }
  pts.push(p2.x, p2.y);
  return pts;
}

// สร้างเส้นโค้งแส้หนามสำหรับ Thorn Whip
function buildWhipArcPoints(p1, p2) {
  const mx = (p1.x + p2.x) / 2;
  const my = (p1.y + p2.y) / 2;
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const bend = Math.min(46, len * 0.28);
  const cx = mx + (-dy / len) * bend;
  const cy = my + (dx / len) * bend;
  return [p1.x, p1.y, cx, cy, p2.x, p2.y];
}

// เอนจินวาดลำแสงสกิล, สายฟ้าชิ่ง, แส้หนาม, คมมีด, คลื่นออร่า/Burst และรอยวาร์ปบนกระดาน
function SkillBeamVfx({ vfx, tileSize }) {
  const rootRef = useRef(null);
  const ring1Ref = useRef(null);
  const ring2Ref = useRef(null);
  const orbRef = useRef(null);

  const style = vfx?.style || 'none';
  const color = vfx?.color || '#F2C679';
  const delayMs = vfx?.casterRoll && !vfx.casterRoll.auto ? 500 : 0;

  const geometry = useMemo(() => {
    const origin = vfx.origin ? gridToCenterPx(vfx.origin.col, vfx.origin.row, tileSize) : null;
    const dest = vfx.dest ? gridToCenterPx(vfx.dest.col, vfx.dest.row, tileSize) : origin;
    const center = vfx.center ? gridToCenterPx(vfx.center.col, vfx.center.row, tileSize) : dest || origin;
    const pathPts = (vfx.path || []).map((p) => gridToCenterPx(p.col, p.row, tileSize));

    const lightningLines = [];
    if (style === 'chain' && origin && pathPts.length > 0) {
      let prev = origin;
      for (const pt of pathPts) {
        lightningLines.push(buildJaggedPoints(prev, pt, 6, 15));
        prev = pt;
      }
    } else if (style === 'lightning' && origin) {
      const destinations = pathPts.length > 0 ? pathPts : center ? [center] : [];
      for (const pt of destinations) {
        lightningLines.push(buildJaggedPoints(origin, pt, 7, 16));
      }
    } else if (style === 'storm_burst' && center) {
      const boltTargets = pathPts.length > 0 ? pathPts : [center];
      for (const pt of boltTargets) {
        lightningLines.push(buildJaggedPoints({ x: pt.x + (Math.random() - 0.5) * 28, y: pt.y - 165 }, pt, 7, 16));
      }
    }

    const whipPoints =
      style === 'whip' && origin && (pathPts[0] || center)
        ? buildWhipArcPoints(origin, pathPts[0] || center)
        : null;

    const beamEnd = pathPts[0] || center || origin;

    return { origin, dest, center, pathPts, lightningLines, whipPoints, beamEnd };
  }, [vfx, tileSize, style]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root || style === 'none') return;

    root.opacity(0);
    let anim = null;

    const timer = setTimeout(() => {
      if (!rootRef.current) return;
      const layer = root.getLayer();
      const totalMs = style === 'burst' || style === 'storm_burst' ? 920 : 680;
      const targetRadius = Math.max(tileSize * 0.72, ((vfx.radiusFt ?? 1) + 0.45) * tileSize);

      anim = new Konva.Animation((frame) => {
        if (!frame) return;
        const p = Math.min(1, frame.time / totalMs);

        // เฟดเข้า-ออกนุ่มนวล (สายฟ้ากะพริบเล็กน้อย)
        const flicker =
          style === 'lightning' || style === 'chain' || style === 'storm_burst'
            ? p < 0.45
              ? 0.72 + Math.random() * 0.28
              : 1 - (p - 0.45) / 0.55
            : p < 0.2
              ? p / 0.2
              : 1 - (p - 0.2) / 0.8;
        root.opacity(Math.max(0, Math.min(1, flicker)));

        if (ring1Ref.current) {
          ring1Ref.current.radius(12 + p * targetRadius);
        }
        if (ring2Ref.current) {
          ring2Ref.current.radius(6 + Math.max(0, p - 0.14) * targetRadius * 1.12);
        }
        if (orbRef.current && geometry.origin && geometry.beamEnd) {
          const travel = Math.min(1, p * 2.1);
          orbRef.current.position({
            x: geometry.origin.x + (geometry.beamEnd.x - geometry.origin.x) * travel,
            y: geometry.origin.y + (geometry.beamEnd.y - geometry.origin.y) * travel,
          });
          orbRef.current.opacity(travel < 1 ? 1 : 0);
        }

        if (p >= 1) {
          root.opacity(0);
          anim.stop();
        }
      }, layer);

      anim.start();
    }, delayMs);

    return () => {
      clearTimeout(timer);
      anim?.stop();
    };
  }, [style, delayMs, tileSize, vfx.radiusFt, geometry.origin, geometry.beamEnd]);

  if (style === 'none') return null;

  return (
    <Group ref={rootRef} listening={false}>
      {/* สายฟ้า / สายฟ้าชิ่ง / ฟ้าผ่าจากฟ้า */}
      {geometry.lightningLines.map((pts, i) => (
        <Group key={`bolt-${i}`}>
          <Line
            points={pts}
            stroke={color}
            strokeWidth={7}
            lineCap="round"
            lineJoin="round"
            opacity={0.7}
            shadowColor={color}
            shadowBlur={22}
          />
          <Line
            points={pts}
            stroke="#FFFFFF"
            strokeWidth={2.5}
            lineCap="round"
            lineJoin="round"
          />
        </Group>
      ))}

      {/* แส้หนามพฤกษา (Thorn Whip) */}
      {geometry.whipPoints && (
        <Group>
          <Line
            points={geometry.whipPoints}
            tension={0.55}
            stroke={color}
            strokeWidth={6}
            lineCap="round"
            shadowColor={color}
            shadowBlur={16}
          />
          <Line
            points={geometry.whipPoints}
            tension={0.55}
            stroke="#ECFDF5"
            strokeWidth={2}
            dash={[8, 6]}
            lineCap="round"
          />
        </Group>
      )}

      {/* ลำแสงเวทมนตร์เป้าหมายเดี่ยว (Vicious Chord / Nature's Wrath) */}
      {style === 'beam' && geometry.origin && geometry.beamEnd && (
        <Group>
          <Line
            points={[geometry.origin.x, geometry.origin.y, geometry.beamEnd.x, geometry.beamEnd.y]}
            stroke={color}
            strokeWidth={6}
            lineCap="round"
            opacity={0.75}
            shadowColor={color}
            shadowBlur={18}
          />
          <Line
            points={[geometry.origin.x, geometry.origin.y, geometry.beamEnd.x, geometry.beamEnd.y]}
            stroke="#FFFBEB"
            strokeWidth={2}
            lineCap="round"
          />
          <Circle
            ref={orbRef}
            x={geometry.origin.x}
            y={geometry.origin.y}
            radius={9}
            fill="#FFFBEB"
            stroke={color}
            strokeWidth={3}
            shadowColor={color}
            shadowBlur={20}
          />
        </Group>
      )}

      {/* คมมีดฟัน X-Slash + เส้นพุ่งประชิด (Razor Dash / Vanish Strike / Monster Strike) */}
      {style === 'slash' && (
        <Group>
          {geometry.origin &&
            geometry.dest &&
            (geometry.origin.x !== geometry.dest.x || geometry.origin.y !== geometry.dest.y) && (
              <Line
                points={[geometry.origin.x, geometry.origin.y, geometry.dest.x, geometry.dest.y]}
                stroke={color}
                strokeWidth={10}
                opacity={0.45}
                lineCap="round"
                dash={[12, 8]}
                shadowColor={color}
                shadowBlur={18}
              />
            )}
          {(geometry.pathPts.length > 0 ? geometry.pathPts : geometry.center ? [geometry.center] : []).map(
            (pt, idx) => (
              <Group key={`slash-${idx}`} x={pt.x} y={pt.y}>
                <Line
                  points={[-24, -22, 24, 22]}
                  stroke={color}
                  strokeWidth={6}
                  lineCap="round"
                  shadowColor={color}
                  shadowBlur={16}
                />
                <Line points={[-22, -20, 22, 20]} stroke="#FFFFFF" strokeWidth={2.2} lineCap="round" />
                <Line
                  points={[24, -22, -24, 22]}
                  stroke={color}
                  strokeWidth={6}
                  lineCap="round"
                  shadowColor={color}
                  shadowBlur={16}
                />
                <Line points={[22, -20, -22, 20]} stroke="#FFFFFF" strokeWidth={2.2} lineCap="round" />
              </Group>
            )
          )}
        </Group>
      )}

      {/* รอยวาร์ป Blink Step / ถอยหลบ Shadow Evasion */}
      {style === 'teleport' && geometry.origin && geometry.dest && (
        <Group>
          <Line
            points={[geometry.origin.x, geometry.origin.y, geometry.dest.x, geometry.dest.y]}
            stroke={color}
            strokeWidth={4}
            dash={[8, 8]}
            lineCap="round"
            shadowColor={color}
            shadowBlur={16}
          />
          <Circle
            x={geometry.origin.x}
            y={geometry.origin.y}
            radius={26}
            stroke={color}
            strokeWidth={3}
            dash={[6, 5]}
          />
          <Circle
            ref={ring1Ref}
            x={geometry.dest.x}
            y={geometry.dest.y}
            radius={14}
            stroke="#FFFBEB"
            strokeWidth={3.5}
            shadowColor={color}
            shadowBlur={24}
          />
        </Group>
      )}

      {/* คลื่นออร่า / ท่าไม้ตาย Burst 100% */}
      {(style === 'aura' || style === 'burst' || style === 'storm_burst') && geometry.center && (
        <Group x={geometry.center.x} y={geometry.center.y}>
          <Circle
            ref={ring1Ref}
            radius={16}
            fill={`${color}1E`}
            stroke={color}
            strokeWidth={style === 'aura' ? 3 : 5}
            shadowColor={color}
            shadowBlur={24}
          />
          {(style === 'burst' || style === 'storm_burst') && (
            <Circle
              ref={ring2Ref}
              radius={10}
              stroke="#FFFBEB"
              strokeWidth={2.5}
              dash={[10, 6]}
              shadowColor={color}
              shadowBlur={20}
            />
          )}
        </Group>
      )}

      {/* วงกระแทกจุดปะทะของลำแสงเดี่ยว/สายฟ้าชิ่ง */}
      {(style === 'lightning' || style === 'chain' || style === 'beam' || style === 'whip') &&
        geometry.pathPts.map((pt, idx) => (
          <Circle
            key={`imp-${idx}`}
            x={pt.x}
            y={pt.y}
            radius={24}
            stroke={color}
            strokeWidth={3}
            shadowColor={color}
            shadowBlur={18}
          />
        ))}
    </Group>
  );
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

function OverheadDiceVfx({ x, y, roll, color }) {
  const rootRef = useRef(null);
  const polyRef = useRef(null);
  const burstRef = useRef(null);
  const [displayText, setDisplayText] = useState(() => String(Math.ceil(Math.random() * 20)));
  const [phase, setPhase] = useState('spin');

  const accent = roll?.isNat20
    ? '#FACC15'
    : roll?.isNat1
      ? '#FB7185'
      : color || '#F2C679';

  useEffect(() => {
    const root = rootRef.current;
    const poly = polyRef.current;
    const burst = burstRef.current;
    if (!root || !poly) return;

    const layer = root.getLayer();
    let lastFlip = 0;
    let burstTriggered = false;

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;

      if (t < 600) {
        poly.rotation(t * 0.95);
        const pulse = 1 + Math.sin(t * 0.024) * 0.1;
        poly.scale({ x: pulse, y: pulse });
        if (t - lastFlip > 55) {
          lastFlip = t;
          setDisplayText(String(1 + Math.floor(Math.random() * 20)));
        }
      } else {
        if (!burstTriggered) {
          burstTriggered = true;
          setPhase('burst');
          setDisplayText(String(roll?.total ?? '★'));
          poly.rotation(0);
        }

        const dt = t - 600;
        if (burst && dt < 520) {
          const p = dt / 520;
          burst.radius(14 + p * 46);
          burst.opacity(1 - p);
        } else if (burst) {
          burst.opacity(0);
        }

        if (dt < 220) {
          const s = 1.42 - (dt / 220) * 0.34;
          poly.scale({ x: s, y: s });
        } else {
          poly.scale({ x: 1.08, y: 1.08 });
        }

        if (dt > 700) {
          const fade = Math.max(0, 1 - (dt - 700) / 480);
          root.opacity(fade);
          root.y(y - (dt - 700) * 0.045);
        }
      }
    }, layer);

    anim.start();
    return () => anim.stop();
  }, [roll, y]);

  const modLabel =
    phase === 'burst' && !roll?.auto && roll?.mod
      ? `${roll.base}${roll.mod > 0 ? `+${roll.mod}` : roll.mod}`
      : '';

  return (
    <Group ref={rootRef} x={x} y={y} listening={false}>
      <Circle
        ref={burstRef}
        radius={14}
        stroke={accent}
        strokeWidth={3.5}
        opacity={0}
        shadowColor={accent}
        shadowBlur={24}
      />

      <RegularPolygon
        ref={polyRef}
        sides={6}
        radius={20}
        fill={phase === 'burst' ? '#151828' : '#1E2236'}
        stroke={accent}
        strokeWidth={phase === 'burst' ? 3 : 2.2}
        shadowColor={accent}
        shadowBlur={phase === 'burst' ? 28 : 18}
        shadowOpacity={0.95}
      />

      <Text
        text={displayText}
        x={-28}
        y={-11}
        width={56}
        align="center"
        fontSize={phase === 'burst' ? 19 : 15}
        fontStyle="bold"
        fontFamily="Cinzel"
        fill={phase === 'burst' ? '#FFFBEB' : accent}
        stroke="#0A0C12"
        strokeWidth={3}
        fillAfterStrokeEnabled
      />

      {modLabel && (
        <Text
          text={roll?.isNat20 ? 'NAT 20!' : roll?.isNat1 ? 'NAT 1!' : modLabel}
          x={-44}
          y={22}
          width={88}
          align="center"
          fontSize={10.5}
          fontStyle="bold"
          fontFamily="Cinzel"
          fill={accent}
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

  const initializedRef = useRef(false);
  const lastDistRef = useRef(0);
  const lastCenterRef = useRef(null);
  const pointerDownRef = useRef(null);

  const tileSize = BOARD_CONFIG.TILE_SIZE;
  const cols = map?.cols || BOARD_CONFIG.DEFAULT_COLS;
  const rows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS;
  const boardW = cols * tileSize;
  const boardH = rows * tileSize;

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
      {/* เลเยอร์ 1: พื้นกระดาน, เส้นกริด, พื้นอาณาเขตค้างบนแมพ และกรอบเล็งระยะ/AoE */}
      <Layer listening={false}>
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

        {zones.map((zone) => {
          const box = getAreaBoxPx(zone.col, zone.row, zone.radiusFt ?? 2, cols, rows, tileSize, 4);
          const center = gridToCenterPx(zone.col, zone.row, tileSize);
          const color = zone.color || '#A4D0C1';
          return (
            <Group key={zone.id}>
              <Rect
                x={box.x}
                y={box.y}
                width={box.width}
                height={box.height}
                cornerRadius={12}
                fill={`${color}22`}
                stroke={color}
                strokeWidth={2.2}
                dash={[10, 6]}
                shadowColor={color}
                shadowBlur={18}
                shadowOpacity={0.55}
              />
              <Circle
                x={center.x}
                y={center.y}
                radius={tileSize * 0.45}
                fill={`${color}26`}
                stroke={`${color}88`}
                strokeWidth={1.2}
              />
              <Text
                x={box.x + 8}
                y={box.y + 6}
                text={`${zone.icon || '✦'} ${zone.name} (${zone.remainingTurns}T)`}
                fontSize={11.5}
                fontStyle="bold"
                fontFamily="Noto Sans Thai"
                fill="#FFFBEB"
                stroke="#0A0C12"
                strokeWidth={3}
                fillAfterStrokeEnabled
              />
            </Group>
          );
        })}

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

      {/* เลเยอร์ 2: โทเคนทั้งหมดบนกระดาน */}
      <Layer>
        {tokens.map((token) => (
          <TokenNode
            key={token.id}
            token={token}
            dragPreview={dragPreviews[token.id]}
            positionSyncNonce={positionSyncNonce}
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

      {/* เลเยอร์ 3: ไม้บรรทัด, หมุดแสง, ลำแสงสกิล VFX, ลูกเต๋าหมุนบนหัว และข้อความดาเมจ/MISS */}
      <Layer listening={false}>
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

        {/* ลำแสงสกิล สายฟ้าชิ่ง แส้หนาม คมมีด คลื่นออร่า/Burst และรอยวาร์ป */}
        {vfxList.map((vfx) => (
          <SkillBeamVfx key={`beam-${vfx.id}`} vfx={vfx} tileSize={tileSize} />
        ))}

        {vfxList.map((vfx) => {
          if (!vfx.casterId || !vfx.casterRoll) return null;
          const caster = tokens.find((tok) => tok.id === vfx.casterId);
          if (!caster) return null;
          const pos = gridToCenterPx(caster.col, caster.row, tileSize);
          return (
            <OverheadDiceVfx
              key={`dice-${vfx.id}`}
              x={pos.x}
              y={pos.y - 72}
              roll={vfx.casterRoll}
              color={vfx.color}
            />
          );
        })}

        {vfxList.map((vfx) =>
          (vfx.targets || []).map((t, idx) => {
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
                delayMs={vfx.casterRoll && !vfx.casterRoll.auto ? 580 : 0}
              />
            );
          })
        )}
      </Layer>
    </Stage>
  );
}