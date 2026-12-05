import { useEffect, useMemo, useRef, useState } from 'react';
import { Group, Circle, Text, Rect, Line, Star, Image as KonvaImage } from 'react-konva';
import Konva from 'konva';
import {
  BOARD_CONFIG,
  PVP_TEAM_MAP,
  getEffectiveTokenTeam,
  getTokenCenterPx,
  getTokenSpan,
  pxToTokenGridPos,
} from '@shared/gameRules.js';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';
import { getDisplayTokenName } from '@shared/tokenForge.js';
import { getEffectiveMonsterAbilities } from '@shared/monsterAbilities.js';
import { getTokenLootSummary } from '@shared/inventory.js';
import {
  easeOutExpo,
  getGlowSprite,
  getSmokeSprite,
  getSparkSprite,
  rand,
} from './vfx/vfxPrimitives.js';
import ThoughtBubbleNode from './ThoughtBubbleNode.jsx';

const RIM_TEXTURE_CACHE = new Map();
const AURA_MIST_CACHE = new Map();

// ตัวคุมลูปแอนิเมชันกลาง 1 ตัวต่อ 1 Konva Layer (แทนการเปิด Konva.Animation แยกทุกโทเคน)
const SHARED_LAYER_ANIMATORS = new WeakMap();

function subscribeLayerAnimation(layer, callback) {
  if (!layer) return () => {};
  let entry = SHARED_LAYER_ANIMATORS.get(layer);
  if (!entry) {
    const callbacks = new Set();
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      for (const fn of callbacks) {
        fn(frame);
      }
    }, layer);
    entry = { callbacks, anim };
    SHARED_LAYER_ANIMATORS.set(layer, entry);
  }
  entry.callbacks.add(callback);
  if (!entry.anim.isRunning()) {
    entry.anim.start();
  }

  return () => {
    const cur = SHARED_LAYER_ANIMATORS.get(layer);
    if (!cur) return;
    cur.callbacks.delete(callback);
    if (cur.callbacks.size === 0) {
      cur.anim.stop();
      SHARED_LAYER_ANIMATORS.delete(layer);
    }
  };
}

function getAuraMistSprite(hex) {
  if (typeof document === 'undefined') return null;
  if (AURA_MIST_CACHE.has(hex)) return AURA_MIST_CACHE.get(hex);

  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
  grad.addColorStop(0, `${hex}88`);
  grad.addColorStop(0.55, `${hex}33`);
  grad.addColorStop(1, `${hex}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 48, 48);

  AURA_MIST_CACHE.set(hex, canvas);
  return canvas;
}

function getOrCreateRimTexture(palette, outerRadius, innerRadius) {
  if (typeof document === 'undefined') return null;

  const key = `${palette.join('|')}_${outerRadius}_${innerRadius}`;
  if (RIM_TEXTURE_CACHE.has(key)) {
    return RIM_TEXTURE_CACHE.get(key);
  }

  const dpr = 2;
  const pad = 4;
  const size = Math.ceil((outerRadius + pad) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);

  const cx = size / 2;
  const cy = size / 2;
  const [c1, c2, c3] = palette;
  const isLarge = outerRadius > 40;

  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
  ctx.clip();

  const metalGrad = ctx.createLinearGradient(
    cx - outerRadius,
    cy - outerRadius,
    cx + outerRadius,
    cy + outerRadius
  );
  metalGrad.addColorStop(0, c2);
  metalGrad.addColorStop(0.28, c1);
  metalGrad.addColorStop(0.55, c3);
  metalGrad.addColorStop(0.82, c2);
  metalGrad.addColorStop(1, c1);
  ctx.fillStyle = metalGrad;
  ctx.fillRect(0, 0, size, size);

  const tickCount = isLarge ? 48 : 36;
  for (let i = 0; i < tickCount; i++) {
    const angle = (i / tickCount) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const rStart = innerRadius + (isMajor ? 0.8 : 1.6);
    const rEnd = outerRadius - (isMajor ? 0.8 : 1.8);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rStart, cy + Math.sin(angle) * rStart);
    ctx.lineTo(cx + Math.cos(angle) * rEnd, cy + Math.sin(angle) * rEnd);
    ctx.strokeStyle = isMajor ? 'rgba(10, 12, 20, 0.42)' : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = isMajor ? (isLarge ? 1.6 : 1.25) : 0.75;
    ctx.stroke();
  }

  const midR = (outerRadius + innerRadius) / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, midR, 0, Math.PI * 2);
  ctx.setLineDash(isLarge ? [3.4, 3.2] : [2.4, 2.6]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = isLarge ? 1.4 : 1.1;
  ctx.stroke();
  ctx.setLineDash([]);

  const bevelGrad = ctx.createLinearGradient(
    cx - outerRadius,
    cy - outerRadius,
    cx + outerRadius,
    cy + outerRadius
  );
  bevelGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  bevelGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  bevelGrad.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
  ctx.fillStyle = bevelGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius - 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(10, 12, 20, 0.85)';
  ctx.lineWidth = isLarge ? 1.8 : 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius + 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = c2;
  ctx.lineWidth = isLarge ? 1.6 : 1.3;
  ctx.stroke();

  const gemHalf = isLarge ? 3.8 : 2.4;
  const gemAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  for (const ang of gemAngles) {
    const gx = cx + Math.cos(ang) * midR;
    const gy = cy + Math.sin(ang) * midR;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(ang + Math.PI / 4);
    ctx.fillStyle = c2;
    ctx.strokeStyle = 'rgba(12, 14, 22, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.fillRect(-gemHalf, -gemHalf, gemHalf * 2, gemHalf * 2);
    ctx.strokeRect(-gemHalf, -gemHalf, gemHalf * 2, gemHalf * 2);
    ctx.restore();
  }

  const entry = { canvas, size };
  RIM_TEXTURE_CACHE.set(key, entry);
  return entry;
}

function useLoadedImage(src) {
  const [img, setImg] = useState(null);

  useEffect(() => {
    if (!src) {
      setImg(null);
      return;
    }
    let active = true;
    const image = new window.Image();
    if (!String(src).startsWith('data:')) {
      image.crossOrigin = 'anonymous';
    }
    image.decoding = 'async';
    image.onload = () => {
      if (active && image.naturalWidth > 0) setImg(image);
    };
    image.onerror = () => {
      if (active) setImg(null);
    };
    image.src = src;
    return () => {
      active = false;
    };
  }, [src]);

  return img;
}

function FloatingTurnArrow({ baseY, color }) {
  const arrowRef = useRef(null);

  useEffect(() => {
    const node = arrowRef.current;
    if (!node) return;
    const layer = node.getLayer();
    return subscribeLayerAnimation(layer, (frame) => {
      const offset = Math.sin(frame.time * 0.0052) * 5;
      node.y(baseY + offset);
    });
  }, [baseY]);

  return (
    <Group ref={arrowRef} y={baseY} listening={false}>
      <Line
        points={[-8, -12, 8, -12, 0, 2]}
        closed
        fill={color || '#FACC15'}
        stroke="#FFFBEB"
        strokeWidth={1.6}
        perfectDrawEnabled={false}
      />
    </Group>
  );
}

// ประกายถุงทองวิบวับบนศพมอนสเตอร์ที่ยังมีไอเทมหรือซินคอยน์ให้สืบค้น
function LootSparkleBadge({ outerRadius, isBoss }) {
  const groupRef = useRef(null);
  const ringRef = useRef(null);
  const star1Ref = useRef(null);
  const star2Ref = useRef(null);

  const bx = outerRadius * 0.62;
  const by = -outerRadius * 0.56;

  useEffect(() => {
    const g = groupRef.current;
    if (!g) return;
    const layer = g.getLayer();
    return subscribeLayerAnimation(layer, (frame) => {
      const t = frame.time;
      g.y(by + Math.sin(t * 0.0046) * 2.8);
      if (ringRef.current) {
        const p = (t % 1600) / 1600;
        ringRef.current.radius((isBoss ? 14 : 11) + p * 11);
        ringRef.current.opacity((1 - p) * 0.85);
      }
      if (star1Ref.current) {
        star1Ref.current.rotation(t * 0.09);
        const s1 = 0.65 + (Math.sin(t * 0.007) + 1) * 0.35;
        star1Ref.current.scale({ x: s1, y: s1 });
      }
      if (star2Ref.current) {
        star2Ref.current.rotation(-t * 0.11);
        const s2 = 0.6 + (Math.cos(t * 0.0085) + 1) * 0.35;
        star2Ref.current.scale({ x: s2, y: s2 });
      }
    });
  }, [by, isBoss]);

  return (
    <Group ref={groupRef} x={bx} y={by} listening={false}>
      <Circle
        ref={ringRef}
        radius={isBoss ? 14 : 11}
        stroke="#FACC15"
        strokeWidth={1.8}
        opacity={0.7}
        globalCompositeOperation="lighter"
        perfectDrawEnabled={false}
      />
      <Circle
        radius={isBoss ? 14 : 11.5}
        fill="#1E1608"
        stroke="#FACC15"
        strokeWidth={1.8}
        perfectDrawEnabled={false}
      />
      <Text
        text="💰"
        x={isBoss ? -11 : -9}
        y={isBoss ? -8 : -7}
        width={isBoss ? 22 : 18}
        align="center"
        fontSize={isBoss ? 14 : 11.5}
        perfectDrawEnabled={false}
      />
      <Star
        ref={star1Ref}
        x={isBoss ? 12 : 9.5}
        y={isBoss ? -10 : -8.5}
        numPoints={4}
        innerRadius={1.4}
        outerRadius={4.6}
        fill="#FEF08A"
        globalCompositeOperation="lighter"
        perfectDrawEnabled={false}
      />
      <Star
        ref={star2Ref}
        x={isBoss ? -11 : -9}
        y={isBoss ? 10 : 8.5}
        numPoints={4}
        innerRadius={1.2}
        outerRadius={3.8}
        fill="#FFFBEB"
        globalCompositeOperation="lighter"
        perfectDrawEnabled={false}
      />
    </Group>
  );
}

function LiveStatusAura({ statusKey, radius, isDead }) {
  const rootRef = useRef(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.destroyChildren();

    if (isDead || !statusKey) return;
    const activeSet = new Set(statusKey.split('|').filter(Boolean));
    if (activeSet.size === 0) return;

    const layer = root.getLayer();
    const hasElectric = activeSet.has('conductive') || activeSet.has('shackled');
    const isShackled = activeSet.has('shackled');
    const isEnsnared = activeSet.has('ensnared');
    const isChanneling = activeSet.has('channeling');
    const isStealth = activeSet.has('stealth');
    const isShadowEvade = activeSet.has('shadow_evasion') || activeSet.has('evading');
    const isAstralStasis = activeSet.has('astral_stasis');
    const isValor = activeSet.has('valor_avs');
    const isDazed = activeSet.has('mesmerized') || activeSet.has('stunned');
    const isPoisoned = activeSet.has('poisoned');
    const isBurning = activeSet.has('burning');
    const isFrightened = activeSet.has('frightened');
    const isSundered = activeSet.has('sundered');

    if (
      !hasElectric &&
      !isEnsnared &&
      !isChanneling &&
      !isStealth &&
      !isShadowEvade &&
      !isAstralStasis &&
      !isValor &&
      !isDazed &&
      !isPoisoned &&
      !isBurning &&
      !isFrightened &&
      !isSundered
    ) {
      return;
    }

    const updaters = [];

    if (isEnsnared) {
      const vineGroup = new Konva.Group();
      for (let k = 0; k < 2; k++) {
        const pts = [];
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI * 2 + k * Math.PI;
          const wave = Math.sin(i * 1.45) * 2.8;
          const r = radius + 2 + wave;
          pts.push(Math.cos(a) * r, Math.sin(a) * r);
        }
        vineGroup.add(
          new Konva.Line({
            points: pts,
            closed: true,
            tension: 0.45,
            stroke: k === 0 ? '#34D399' : '#A4D0C1',
            strokeWidth: k === 0 ? 3.2 : 1.8,
            dash: k === 1 ? [5, 5] : undefined,
            globalCompositeOperation: 'lighter',
            perfectDrawEnabled: false,
          })
        );
      }
      root.add(vineGroup);
      updaters.push((t) => {
        const pulse = 0.98 + Math.sin(t * 0.004) * 0.04;
        vineGroup.scale({ x: pulse, y: pulse });
        vineGroup.rotation((t / 1000) * 14);
      });
    }

    if (hasElectric) {
      const bolts = [];
      const count = isShackled ? 3 : 2;
      for (let i = 0; i < count; i++) {
        const arc = new Konva.Line({
          points: [0, 0, 0, 0],
          stroke: i === 0 ? '#FFFBEB' : '#FFD758',
          strokeWidth: i === 0 ? 2 : 2.8,
          lineCap: 'round',
          opacity: 0,
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(arc);
        bolts.push(arc);
      }

      let lockRing = null;
      if (isShackled) {
        lockRing = new Konva.Circle({
          radius: radius + 4,
          stroke: '#FFD758',
          strokeWidth: 2,
          dash: [6, 5],
          opacity: 0.85,
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(lockRing);
      }

      let lastZap = 0;
      updaters.push((t) => {
        if (lockRing) lockRing.rotation(-(t / 1000) * 32);
        if (t - lastZap > (isShackled ? 150 : 240)) {
          lastZap = t;
          for (const b of bolts) {
            const a0 = Math.random() * Math.PI * 2;
            const span = 0.75 + Math.random() * 0.9;
            const pts = [];
            for (let s = 0; s <= 4; s++) {
              const a = a0 + (span * s) / 4;
              const rr = radius + 2 + (Math.random() - 0.5) * 8;
              pts.push(Math.cos(a) * rr, Math.sin(a) * rr);
            }
            b.points(pts);
            b.opacity(0.95);
          }
        } else {
          for (const b of bolts) {
            b.opacity(Math.max(0, b.opacity() - 0.09));
          }
        }
      });
    }

    if (isChanneling) {
      const wave = new Konva.Circle({
        radius: radius + 2,
        stroke: '#ECC35A',
        strokeWidth: 2,
        opacity: 0.7,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      const note1 = new Konva.Text({
        text: '♪',
        fontSize: 13,
        fontStyle: 'bold',
        fill: '#ECC35A',
        stroke: '#090B12',
        strokeWidth: 2,
        fillAfterStrokeEnabled: true,
      });
      const note2 = new Konva.Text({
        text: '♫',
        fontSize: 12,
        fontStyle: 'bold',
        fill: '#F4DDA7',
        stroke: '#090B12',
        strokeWidth: 2,
        fillAfterStrokeEnabled: true,
      });
      root.add(wave, note1, note2);

      updaters.push((t) => {
        const p = (t % 1400) / 1400;
        wave.radius(radius + 2 + p * 18);
        wave.opacity((1 - p) * 0.75);

        const sec = t / 1000;
        note1.position({
          x: Math.cos(sec * 2.2) * (radius + 9) - 5,
          y: Math.sin(sec * 2.2) * (radius + 6) - 10,
        });
        note2.position({
          x: Math.cos(sec * 2.2 + Math.PI) * (radius + 9) - 5,
          y: Math.sin(sec * 2.2 + Math.PI) * (radius + 6) - 10,
        });
      });
    }

    if (isStealth) {
      const mistSprite = getAuraMistSprite('#548CA6');
      if (mistSprite) {
        const puffs = [];
        for (let i = 0; i < 4; i++) {
          const puff = new Konva.Image({
            image: mistSprite,
            width: 34,
            height: 34,
            offsetX: 17,
            offsetY: 17,
            opacity: 0.45,
          });
          root.add(puff);
          puffs.push({ node: puff, phase: (i / 4) * Math.PI * 2 });
        }
        updaters.push((t) => {
          const sec = t / 1000;
          for (const pf of puffs) {
            const ang = sec * 0.85 + pf.phase;
            pf.node.position({
              x: Math.cos(ang) * (radius * 0.78),
              y: Math.sin(ang) * (radius * 0.78),
            });
            pf.node.opacity(0.32 + (Math.sin(sec * 2 + pf.phase) + 1) * 0.16);
          }
        });
      }
    }

    if (isShadowEvade) {
      const evadeRing = new Konva.Circle({
        radius: radius + 5,
        stroke: '#CFF0FE',
        strokeWidth: 2.2,
        dash: [10, 8],
        opacity: 0.85,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      const evadeInner = new Konva.Circle({
        radius: radius + 2,
        stroke: '#90C4DA',
        strokeWidth: 1.5,
        dash: [5, 7],
        opacity: 0.65,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      root.add(evadeRing, evadeInner);

      updaters.push((t) => {
        const sec = t / 1000;
        evadeRing.rotation(sec * 95);
        evadeInner.rotation(-sec * 65);
        evadeRing.opacity(0.55 + (Math.sin(sec * 5) + 1) * 0.2);
      });
    }

    if (isAstralStasis) {
      const outerSeal = new Konva.Circle({
        radius: radius + 6,
        stroke: '#EAB37B',
        strokeWidth: 2.4,
        dash: [7, 5],
        opacity: 0.9,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      const innerSeal = new Konva.Circle({
        radius: radius + 2,
        stroke: '#3BAD82',
        strokeWidth: 1.8,
        dash: [3, 4],
        opacity: 0.8,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      const sealStars = [];
      for (let i = 0; i < 4; i++) {
        const star = new Konva.Star({
          numPoints: 4,
          innerRadius: 1.8,
          outerRadius: 5.2,
          fill: i % 2 === 0 ? '#EAB37B' : '#FFFBEB',
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(star);
        sealStars.push({ node: star, angle: (i / 4) * Math.PI * 2 });
      }
      root.add(outerSeal, innerSeal);

      updaters.push((t) => {
        const sec = t / 1000;
        outerSeal.rotation(sec * 24);
        innerSeal.rotation(-sec * 36);
        const pulse = 0.72 + (Math.sin(sec * 4) + 1) * 0.14;
        outerSeal.opacity(pulse);
        for (const s of sealStars) {
          const a = s.angle + sec * 0.42;
          s.node.position({
            x: Math.cos(a) * (radius + 6),
            y: Math.sin(a) * (radius + 6),
          });
          s.node.rotation(sec * 90);
        }
      });
    }

    if (isValor) {
      const glowRing = new Konva.Circle({
        radius: radius + 3.5,
        stroke: '#F2C679',
        strokeWidth: 2.2,
        opacity: 0.65,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      root.add(glowRing);
      updaters.push((t) => {
        glowRing.opacity(0.35 + (Math.sin(t * 0.005) + 1) * 0.3);
      });
    }

    if (isDazed) {
      const stars = [];
      for (let i = 0; i < 3; i++) {
        const st = new Konva.Star({
          numPoints: 4,
          innerRadius: 1.8,
          outerRadius: 4.8,
          fill: i % 2 === 0 ? '#FACC15' : '#C084FC',
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(st);
        stars.push({ node: st, phase: (i / 3) * Math.PI * 2 });
      }
      updaters.push((t) => {
        const sec = t / 1000;
        for (const st of stars) {
          const a = sec * 3.4 + st.phase;
          st.node.position({
            x: Math.cos(a) * (radius * 0.68),
            y: -radius * 0.65 + Math.sin(a) * 5,
          });
          st.node.rotation(sec * 160);
        }
      });
    }

    if (isPoisoned) {
      const poisonMist = getAuraMistSprite('#84CC16');
      const bubbles = [];
      for (let i = 0; i < 4; i++) {
        if (poisonMist) {
          const puff = new Konva.Image({
            image: poisonMist,
            width: 28,
            height: 28,
            offsetX: 14,
            offsetY: 14,
            opacity: 0.45,
          });
          root.add(puff);
          bubbles.push({ node: puff, phase: (i / 4) * Math.PI * 2, isBubble: false });
        }
        const dot = new Konva.Circle({
          radius: 2.8,
          fill: i % 2 === 0 ? '#A3E635' : '#4ADE80',
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(dot);
        bubbles.push({ node: dot, phase: (i / 4) * Math.PI * 2 + 0.6, isBubble: true });
      }
      updaters.push((t) => {
        const sec = t / 1000;
        for (const b of bubbles) {
          if (b.isBubble) {
            const cycle = ((sec * 0.75 + b.phase) % 1);
            b.node.position({
              x: Math.cos(b.phase * 2.1 + sec) * (radius * 0.68),
              y: radius * 0.45 - cycle * (radius * 1.35),
            });
            b.node.opacity(Math.sin(cycle * Math.PI) * 0.9);
          } else {
            const ang = sec * 0.7 + b.phase;
            b.node.position({
              x: Math.cos(ang) * (radius * 0.76),
              y: Math.sin(ang) * (radius * 0.76),
            });
            b.node.opacity(0.32 + (Math.sin(sec * 2.4 + b.phase) + 1) * 0.16);
          }
        }
      });
    }

    if (isBurning) {
      const fireRing = new Konva.Circle({
        radius: radius + 3,
        stroke: '#FB923C',
        strokeWidth: 2.2,
        dash: [8, 5],
        opacity: 0.8,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      root.add(fireRing);
      const embers = [];
      for (let i = 0; i < 5; i++) {
        const em = new Konva.Star({
          numPoints: 4,
          innerRadius: 1.5,
          outerRadius: 4.6,
          fill: i % 2 === 0 ? '#F97316' : '#FEF08A',
          globalCompositeOperation: 'lighter',
          perfectDrawEnabled: false,
        });
        root.add(em);
        embers.push({ node: em, phase: i / 5 });
      }
      updaters.push((t) => {
        const sec = t / 1000;
        fireRing.rotation(sec * 48);
        fireRing.opacity(0.45 + (Math.sin(sec * 7) + 1) * 0.24);
        for (const em of embers) {
          const cycle = (sec * 1.15 + em.phase) % 1;
          em.node.position({
            x: Math.sin(em.phase * 12 + sec * 3.5) * (radius * 0.74),
            y: radius * 0.55 - cycle * (radius * 1.6),
          });
          em.node.rotation(sec * 140);
          em.node.opacity(Math.sin(cycle * Math.PI) * 0.95);
        }
      });
    }

    if (isFrightened) {
      const fearRing = new Konva.Circle({
        radius: radius + 4.5,
        stroke: '#C084FC',
        strokeWidth: 2,
        dash: [4, 6],
        opacity: 0.78,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      root.add(fearRing);
      updaters.push((t) => {
        const sec = t / 1000;
        fearRing.radius(radius + 3.5 + Math.sin(sec * 9) * 2.2);
        fearRing.rotation(-sec * 40);
        fearRing.opacity(0.42 + (Math.sin(sec * 6) + 1) * 0.24);
      });
    }

    if (isSundered) {
      const crackRing = new Konva.Circle({
        radius: radius + 2.5,
        stroke: '#F87171',
        strokeWidth: 2.6,
        dash: [11, 7],
        opacity: 0.85,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      root.add(crackRing);
      updaters.push((t) => {
        const sec = t / 1000;
        crackRing.opacity(0.45 + (Math.sin(sec * 4.5) + 1) * 0.25);
      });
    }

    const unsubscribe = subscribeLayerAnimation(layer, (frame) => {
      for (const fn of updaters) fn(frame.time);
    });

    return () => {
      unsubscribe();
      root.destroyChildren();
    };
  }, [statusKey, radius, isDead]);

  return <Group ref={rootRef} listening={false} />;
}

export default function TokenNode({
  token,
  dragPreview,
  positionSyncNonce,
  hitEvent,
  isSelected,
  isActiveTurn,
  pvpMode = 'coop',
  canDrag,
  isGM = false,
  freePlacement = false,
  cols,
  rows,
  onSelect,
  onDragStep,
  onDragFinish,
}) {
  const groupRef = useRef(null);
  const recoilRef = useRef(null);
  const flashRef = useRef(null);
  const defeatFxRef = useRef(null);
  const lastEmitRef = useRef(0);
  const tileSize = BOARD_CONFIG.TILE_SIZE;

  const span = getTokenSpan(token);
  const isBoss = span === 2;
  const outerRadius = isBoss ? tileSize * 0.86 : tileSize * 0.43;
  const innerRadius = isBoss ? tileSize * 0.72 : tileSize * 0.34;
  const pvpTeamInfo =
    pvpMode === 'team' && token.role !== 'npc'
      ? PVP_TEAM_MAP[getEffectiveTokenTeam(token)] || null
      : null;

  const blueprint = useMemo(() => {
    if (token.characterId) {
      const byId = getCharacterBlueprint(token.characterId);
      if (byId) return byId;
    }
    return CHARACTER_LIST.find((c) => c.nameTh === token.name || c.name === token.name) || null;
  }, [token.characterId, token.name]);

  const effectiveAbilities = useMemo(
    () => (token.role === 'monster' ? getEffectiveMonsterAbilities(token) : []),
    [token.role, token.abilities]
  );

  const hp = token.hp ?? 0;
  const maxHp = Math.max(1, token.maxHp ?? 1);
  const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
  const hpColor = hpRatio > 0.5 ? '#6EE7B7' : hpRatio > 0.25 ? '#F2C679' : '#FB7185';
  const isDead = hp <= 0;
  const hasLight = Number(token.lightRadiusFt || 0) > 0 && !isDead;

  const lootSummary = getTokenLootSummary(token);
  const showLootSparkle = isDead && token.role !== 'hero' && lootSummary.hasLoot;
  const showMerchantBadge = !isDead && token.role === 'npc' && Boolean(token.isMerchant);

  const wasAliveRef = useRef(hp > 0);

  const palette = useMemo(() => {
    if (isDead) return ['#475569', '#94A3B8', '#334155'];
    if (blueprint?.palette?.length === 3) return blueprint.palette;
    if (token.role === 'monster') {
      const accent = token.color || '#FB7185';
      return ['#881337', accent, '#4C0519'];
    }
    if (token.role === 'npc') {
      const accent = token.color || '#A7F3D0';
      return ['#0F766E', accent, '#134E4A'];
    }
    const base = token.color || '#F2C679';
    return [base, '#FFF3D1', '#3B3F58'];
  }, [isDead, blueprint, token.role, token.color]);

  const accentColor = token.color || blueprint?.color || palette[1] || '#F2C679';
  const avatarSrc = token.avatarUrl || blueprint?.avatar || token.avatar || '';
  const portraitImg = useLoadedImage(isDead ? '' : avatarSrc);

  const rimTex = useMemo(
    () => getOrCreateRimTexture(palette, outerRadius, innerRadius),
    [palette, outerRadius, innerRadius]
  );

  const portraitRect = useMemo(() => {
    if (!portraitImg) return null;
    const diameter = innerRadius * 2;
    const scale = Math.max(
      diameter / portraitImg.naturalWidth,
      diameter / portraitImg.naturalHeight
    );
    const width = portraitImg.naturalWidth * scale;
    const height = portraitImg.naturalHeight * scale;
    const extraH = height - diameter;
    return {
      x: -width / 2,
      y: -innerRadius - extraH * 0.22,
      width,
      height,
    };
  }, [portraitImg, innerRadius]);

  const basePos = getTokenCenterPx(token, tileSize);
  const renderX = dragPreview ? dragPreview.x : basePos.x;
  const renderY = dragPreview ? dragPreview.y : basePos.y;

  useEffect(() => {
    const node = groupRef.current;
    if (!node || dragPreview || node.isDragging()) return;
    node.position(basePos);
  }, [basePos.x, basePos.y, positionSyncNonce, dragPreview]);

  useEffect(() => {
    const prevAlive = wasAliveRef.current;
    const nowDead = hp <= 0;
    wasAliveRef.current = hp > 0;

    if (!prevAlive || !nowDead) return;
    const fxRoot = defeatFxRef.current;
    if (!fxRoot) return;

    fxRoot.destroyChildren();
    const layer = fxRoot.getLayer();
    const duration = 980;
    const burstScale = isBoss ? 1.55 : 1;

    const ring = new Konva.Circle({
      radius: outerRadius * 0.7,
      stroke: '#FB7185',
      strokeWidth: isBoss ? 5.5 : 4,
      opacity: 0.95,
      globalCompositeOperation: 'lighter',
    });
    fxRoot.add(ring);

    const glowSprite = getGlowSprite('#E11D48');
    let flashBurst = null;
    if (glowSprite) {
      flashBurst = new Konva.Image({
        image: glowSprite,
        width: 48 * burstScale,
        height: 48 * burstScale,
        offsetX: 24 * burstScale,
        offsetY: 24 * burstScale,
        opacity: 0.9,
        globalCompositeOperation: 'lighter',
      });
      fxRoot.add(flashBurst);
    }

    const smokeColors = ['#4C0519', '#881337', '#1E293B'];
    const sparkColors = ['#FB7185', '#FDA4AF', '#E2E8F0'];
    const motes = [];

    for (let i = 0; i < 8; i++) {
      const sp = getSmokeSprite(smokeColors[i % smokeColors.length]);
      if (!sp) continue;
      const sz = rand(34, 62) * burstScale;
      const ang = (i / 8) * Math.PI * 2 + rand(-0.25, 0.25);
      const spd = rand(24, 68) * burstScale;
      const n = new Konva.Image({
        image: sp,
        x: rand(-6, 6) * burstScale,
        y: rand(-6, 6) * burstScale,
        width: sz,
        height: sz,
        offsetX: sz / 2,
        offsetY: sz / 2,
        opacity: 0.75,
      });
      fxRoot.add(n);
      motes.push({
        node: n,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 16,
        rotSpd: rand(-90, 90),
        isSmoke: true,
      });
    }

    for (let i = 0; i < 12; i++) {
      const sp = getSparkSprite(sparkColors[i % sparkColors.length]);
      if (!sp) continue;
      const w = rand(18, 30) * burstScale;
      const h = w * 0.38;
      const ang = rand(0, Math.PI * 2);
      const spd = rand(65, 165) * burstScale;
      const n = new Konva.Image({
        image: sp,
        x: rand(-8, 8) * burstScale,
        y: rand(-8, 8) * burstScale,
        width: w,
        height: h,
        offsetX: w / 2,
        offsetY: h / 2,
        rotation: (ang * 180) / Math.PI,
        opacity: 0.95,
        globalCompositeOperation: 'lighter',
      });
      fxRoot.add(n);
      motes.push({
        node: n,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 36,
        rotSpd: 0,
        isSmoke: false,
      });
    }

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const dt = Math.min(0.05, (frame.timeDiff || 16) / 1000);
      const p = Math.min(1, t / duration);

      ring.radius(outerRadius * 0.7 + easeOutExpo(p) * 54 * burstScale);
      ring.strokeWidth(Math.max(0.8, 4 * burstScale * (1 - p)));
      ring.opacity(Math.pow(1 - p, 1.4));

      if (flashBurst) {
        const sz = (44 + easeOutExpo(Math.min(1, p * 1.4)) * 96) * burstScale;
        flashBurst.width(sz);
        flashBurst.height(sz);
        flashBurst.offsetX(sz / 2);
        flashBurst.offsetY(sz / 2);
        flashBurst.opacity(Math.max(0, (1 - p * 1.35) * 0.85));
      }

      for (const m of motes) {
        m.node.x(m.node.x() + m.vx * dt);
        m.node.y(m.node.y() + m.vy * dt);
        m.vx *= 0.94;
        m.vy *= 0.94;
        if (m.isSmoke) {
          const sc = 0.7 + p * 0.9;
          m.node.scale({ x: sc, y: sc });
          m.node.rotation(m.node.rotation() + m.rotSpd * dt);
          m.node.opacity(Math.pow(1 - p, 1.2) * 0.72);
        } else {
          m.node.rotation((Math.atan2(m.vy, m.vx) * 180) / Math.PI);
          m.node.opacity(Math.pow(1 - p, 1.45) * 0.96);
        }
      }

      if (p >= 1) {
        fxRoot.destroyChildren();
        anim.stop();
      }
    }, layer);

    anim.start();
    return () => {
      anim.stop();
      fxRoot.destroyChildren();
    };
  }, [hp, outerRadius, isBoss]);

  useEffect(() => {
    if (!hitEvent?.id) return;
    const recoilNode = recoilRef.current;
    const flashNode = flashRef.current;
    if (!recoilNode || !flashNode) return;

    const isDamage = hitEvent.kind === 'damage' || hitEvent.kind === 'crit';
    const isCrit = hitEvent.kind === 'crit';
    const isHeal = hitEvent.kind === 'heal' || hitEvent.kind === 'shield';
    if (!isDamage && !isHeal) return;

    let anim = null;
    const timer = setTimeout(() => {
      if (!recoilRef.current || !flashRef.current) return;
      const layer = recoilNode.getLayer();
      const dur = isCrit ? 420 : isDamage ? 320 : 380;
      const amp = isCrit ? 9 : isDamage ? 6 : 0;
      flashNode.fill(isHeal ? '#6EE7B7' : isCrit ? '#FFFBEB' : '#FB7185');

      anim = new Konva.Animation((frame) => {
        if (!frame) return;
        const t = frame.time;
        const p = Math.min(1, t / dur);
        const decay = 1 - p;

        if (isDamage) {
          recoilNode.x(Math.sin(t * 0.065) * amp * decay);
          recoilNode.y(Math.cos(t * 0.05) * (amp * 0.55) * decay);
          const punch = 1 - Math.sin(p * Math.PI) * (isCrit ? 0.14 : 0.09);
          recoilNode.scale({ x: punch, y: punch });
        } else {
          const swell = 1 + Math.sin(p * Math.PI) * 0.1;
          recoilNode.scale({ x: swell, y: swell });
        }

        flashNode.opacity(Math.max(0, (1 - p) * (isCrit ? 0.82 : 0.58)));

        if (p >= 1) {
          recoilNode.position({ x: 0, y: 0 });
          recoilNode.scale({ x: 1, y: 1 });
          flashNode.opacity(0);
          anim.stop();
        }
      }, layer);
      anim.start();
    }, hitEvent.delayMs || 0);

    return () => {
      clearTimeout(timer);
      anim?.stop();
      recoilNode.position({ x: 0, y: 0 });
      recoilNode.scale({ x: 1, y: 1 });
      flashNode.opacity(0);
    };
  }, [hitEvent?.id]);

  const statuses = token.statuses || [];
  const statusKey = useMemo(
    () =>
      statuses
        .map((s) => s.id)
        .sort()
        .join('|'),
    [statuses]
  );

  const isStealth = statuses.some((s) => s.id === 'stealth');
  const isLocked = statuses.some((s) => s.lockMove);
  const statusIcons = statuses.map((s) => s.icon || '✦').slice(0, 4).join(' ');
  const hasTopStatus = Boolean(statusIcons);

  const shieldVal = token.shield || 0;
  const isSingleHitShield = Boolean(token.shieldBreakOnHit || token.shieldCharges === 1);
  const shieldLabel =
    shieldVal > 0 ? ` 🛡️${shieldVal}${isSingleHitShield ? '×1' : ''}` : '';

  const hpText = `${hp}/${maxHp}${shieldLabel}`;
  const hpBarW = isBoss ? 86 : 48;
  const arrowBaseY = hasTopStatus ? -outerRadius - 49 : -outerRadius - 35;

  const thoughtBaseY =
    isActiveTurn && !isDead
      ? arrowBaseY - 19
      : hasTopStatus
        ? -outerRadius - 44
        : -outerRadius - 29;

  const displayName = getDisplayTokenName(token, isGM);
  const nameText = isGM && token.hideName ? `${displayName} 🔒` : displayName;

  const handleDragStart = (e) => {
    e.cancelBubble = true;
    e.target.moveToTop();
    onSelect(token.id, false);
    onDragStep(token, { x: e.target.x(), y: e.target.y() }, false);
  };

  const handleDragMove = (e) => {
    e.cancelBubble = true;
    const node = e.target;

    const minX = (span / 2) * tileSize;
    const maxX = Math.max(minX, (cols - span / 2) * tileSize);
    const minY = (span / 2) * tileSize;
    const maxY = Math.max(minY, (rows - span / 2) * tileSize);

    const x = Math.max(minX, Math.min(maxX, node.x()));
    const y = Math.max(minY, Math.min(maxY, node.y()));
    if (x !== node.x() || y !== node.y()) {
      node.position({ x, y });
    }

    const now = performance.now();
    const shouldEmit = now - lastEmitRef.current >= 40;
    if (shouldEmit) lastEmitRef.current = now;

    onDragStep(token, { x, y }, shouldEmit);
  };

  const handleDragEnd = (e) => {
    e.cancelBubble = true;
    const mapped = pxToTokenGridPos(
      e.target.x(),
      e.target.y(),
      span,
      cols,
      rows,
      tileSize,
      !freePlacement
    );

    const accepted = onDragFinish(token, mapped.col, mapped.row);
    e.target.position(accepted === false ? basePos : { x: mapped.x, y: mapped.y });
  };

  return (
    <Group
      ref={groupRef}
      x={renderX}
      y={renderY}
      draggable={canDrag}
      onClick={(e) => {
        e.cancelBubble = true;
        onSelect(token.id, false);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect(token.id, true);
      }}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
    >
      <Group ref={recoilRef} opacity={isDead ? 0.46 : isStealth ? 0.64 : 1}>
        {isBoss && (
          <Rect
            x={-tileSize + 4}
            y={-tileSize + 4}
            width={tileSize * 2 - 8}
            height={tileSize * 2 - 8}
            cornerRadius={16}
            fill={`${accentColor}14`}
            stroke={`${accentColor}66`}
            strokeWidth={1.6}
            dash={[8, 6]}
            listening={false}
            perfectDrawEnabled={false}
          />
        )}

        {pvpTeamInfo && (
          <>
            <Circle
              radius={outerRadius + (isBoss ? 7 : 5)}
              stroke={pvpTeamInfo.color}
              strokeWidth={isBoss ? 3.2 : 2.6}
              dash={[9, 5]}
              opacity={0.92}
              listening={false}
              perfectDrawEnabled={false}
            />
            <Circle
              x={outerRadius * 0.72}
              y={-outerRadius * 0.72}
              radius={isBoss ? 8 : 5.5}
              fill={pvpTeamInfo.color}
              stroke="#090B12"
              strokeWidth={1.8}
              listening={false}
              perfectDrawEnabled={false}
            />
          </>
        )}

        <ThoughtBubbleNode
          text={token.thoughtText}
          type={token.thoughtType}
          baseY={thoughtBaseY}
          isDead={isDead}
        />

        {isActiveTurn && !isDead && (
          <FloatingTurnArrow baseY={arrowBaseY} color={accentColor} />
        )}

        {hasTopStatus && (
          <Text
            text={statusIcons}
            x={-56}
            y={-outerRadius - 37}
            width={112}
            align="center"
            fontSize={12}
            fill="#F5EFE6"
            listening={false}
            perfectDrawEnabled={false}
          />
        )}

        <Text
          text={isDead ? 'สิ้นชีพ' : hpText}
          x={-60}
          y={-outerRadius - 22}
          width={120}
          align="center"
          fontSize={isBoss ? 11.5 : 10.5}
          fontStyle="bold"
          fontFamily="Noto Sans Thai"
          fill={isDead ? '#FDA4AF' : '#F5EFE6'}
          stroke="#090B12"
          strokeWidth={2.8}
          fillAfterStrokeEnabled
          listening={false}
          perfectDrawEnabled={false}
        />

        <Rect
          x={-hpBarW / 2}
          y={-outerRadius - 9}
          width={hpBarW}
          height={isBoss ? 7 : 6}
          cornerRadius={3}
          fill="rgba(8, 10, 16, 0.9)"
          stroke="rgba(255, 255, 255, 0.16)"
          strokeWidth={0.8}
          listening={false}
          perfectDrawEnabled={false}
        />
        <Rect
          x={-hpBarW / 2}
          y={-outerRadius - 9}
          width={hpBarW * hpRatio}
          height={isBoss ? 7 : 6}
          cornerRadius={3}
          fill={hpColor}
          listening={false}
          perfectDrawEnabled={false}
        />

        {(isActiveTurn || isSelected) && !isDead && (
          <Circle
            radius={outerRadius + 4}
            stroke={isSelected ? '#F2C679' : accentColor}
            strokeWidth={isSelected ? 2.4 : 2.0}
            dash={isSelected ? [6, 4] : undefined}
            listening={false}
            perfectDrawEnabled={false}
          />
        )}

        {isLocked && !isDead && (
          <Circle
            radius={outerRadius + 2.5}
            stroke="#FACC15"
            strokeWidth={2}
            dash={[4, 3]}
            listening={false}
            perfectDrawEnabled={false}
          />
        )}

        {shieldVal > 0 && !isDead && (
          <Circle
            radius={outerRadius + 1.5}
            stroke={isSingleHitShield ? '#A4D0C1' : '#6EE7B7'}
            strokeWidth={2}
            dash={isSingleHitShield ? [5, 3] : undefined}
            listening={false}
            perfectDrawEnabled={false}
          />
        )}

        <Circle
          y={4}
          radius={outerRadius + 2}
          fill="rgba(0, 0, 0, 0.42)"
          listening={false}
          perfectDrawEnabled={false}
        />

        <Circle
          radius={outerRadius}
          fill="#10131E"
          perfectDrawEnabled={false}
        />

        <Group
          clipFunc={(ctx) => {
            ctx.arc(0, 0, innerRadius, 0, Math.PI * 2, false);
          }}
          listening={false}
        >
          <Circle
            radius={innerRadius}
            fillRadialGradientStartPoint={{ x: -6, y: -6 }}
            fillRadialGradientStartRadius={2}
            fillRadialGradientEndPoint={{ x: 0, y: 0 }}
            fillRadialGradientEndRadius={innerRadius}
            fillRadialGradientColorStops={[0, palette[0], 1, '#121521']}
          />

          {portraitImg && portraitRect ? (
            <KonvaImage
              image={portraitImg}
              x={portraitRect.x}
              y={portraitRect.y}
              width={portraitRect.width}
              height={portraitRect.height}
            />
          ) : (
            <Text
              text={isDead ? '💀' : token.icon || '✨'}
              fontSize={isBoss ? 44 : 22}
              width={innerRadius * 2}
              height={innerRadius * 2}
              offsetX={innerRadius}
              offsetY={innerRadius}
              align="center"
              verticalAlign="middle"
            />
          )}

          <Circle
            radius={innerRadius}
            stroke="rgba(8, 10, 16, 0.72)"
            strokeWidth={3}
          />
        </Group>

        {rimTex && (
          <KonvaImage
            image={rimTex.canvas}
            x={-rimTex.size / 2}
            y={-rimTex.size / 2}
            width={rimTex.size}
            height={rimTex.size}
            listening={false}
          />
        )}

        <LiveStatusAura statusKey={statusKey} radius={outerRadius} isDead={isDead} />

        {isBoss && !isDead && (
          <Group x={outerRadius * 0.72} y={-outerRadius * 0.7} listening={false}>
            <Circle
              radius={12}
              fill="#161221"
              stroke="#F59E0B"
              strokeWidth={1.8}
              perfectDrawEnabled={false}
            />
            <Text
              text="👑"
              x={-9}
              y={-7}
              width={18}
              align="center"
              fontSize={12}
              perfectDrawEnabled={false}
            />
          </Group>
        )}

        {hasLight && (
          <Group x={-outerRadius * 0.74} y={-outerRadius * 0.7} listening={false}>
            <Circle
              radius={isBoss ? 11 : 9}
              fill="#1D140E"
              stroke={token.lightColor || '#FB923C'}
              strokeWidth={1.5}
              perfectDrawEnabled={false}
            />
            <Text
              text="🔥"
              x={-8}
              y={-6}
              width={16}
              align="center"
              fontSize={isBoss ? 11 : 9.5}
              perfectDrawEnabled={false}
            />
          </Group>
        )}

        {showMerchantBadge && (
          <Group x={outerRadius * 0.72} y={outerRadius * 0.62} listening={false}>
            <Circle
              radius={isBoss ? 12.5 : 10.5}
              fill="#1E130A"
              stroke="#FEF08A"
              strokeWidth={1}
              opacity={0.92}
              perfectDrawEnabled={false}
            />
            <Circle
              radius={isBoss ? 10.8 : 9}
              fillRadialGradientStartPoint={{ x: -3, y: -3 }}
              fillRadialGradientStartRadius={1}
              fillRadialGradientEndPoint={{ x: 0, y: 0 }}
              fillRadialGradientEndRadius={isBoss ? 11.5 : 9.6}
              fillRadialGradientColorStops={[
                0, '#FFFBEB',
                0.38, '#FACC15',
                0.8, '#D97706',
                1, '#78350F',
              ]}
              stroke="#FDE68A"
              strokeWidth={0.9}
              perfectDrawEnabled={false}
            />
            <Circle
              radius={isBoss ? 7.8 : 6.4}
              stroke="#78350F"
              strokeWidth={0.85}
              opacity={0.7}
              perfectDrawEnabled={false}
            />
            <Star
              numPoints={4}
              innerRadius={isBoss ? 2 : 1.6}
              outerRadius={isBoss ? 5.2 : 4.2}
              fill="#FFFBEB"
              stroke="#92400E"
              strokeWidth={0.55}
              perfectDrawEnabled={false}
            />
            <Circle
              x={isBoss ? -3.4 : -2.8}
              y={isBoss ? -3.4 : -2.8}
              radius={isBoss ? 1.4 : 1.15}
              fill="#FFFFFF"
              opacity={0.88}
              perfectDrawEnabled={false}
            />
          </Group>
        )}

        <Circle
          ref={flashRef}
          radius={outerRadius + 1}
          fill="#FFFFFF"
          opacity={0}
          globalCompositeOperation="lighter"
          listening={false}
        />

        <Text
          text={nameText}
          x={-68}
          y={outerRadius + 5}
          width={136}
          align="center"
          fontSize={isBoss ? 12 : 11}
          fontStyle={isBoss ? 'bold' : 'normal'}
          fontFamily="Noto Sans Thai"
          fill={isDead ? '#94A3B8' : '#F5EFE6'}
          stroke="#090B12"
          strokeWidth={2.8}
          fillAfterStrokeEnabled
          listening={false}
          perfectDrawEnabled={false}
        />
      </Group>

      {/* วางสัญลักษณ์ Loot นอก recoilRef เพื่อให้สว่างโดดเด่นชัดบนศพ */}
      {showLootSparkle && (
        <LootSparkleBadge outerRadius={outerRadius} isBoss={isBoss} />
      )}

      <Group ref={defeatFxRef} listening={false} />
    </Group>
  );
}