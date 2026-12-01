import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import { getVfxTimeline } from '../../utils/vfxTimeline.js';
import {
  buildJaggedPoints,
  createCharacterSigilGroup,
  createOrganicFlowerNode,
  createVfxBuilder,
  easeOutCubic,
  easeOutExpo,
  getGlowSprite,
  getPetalSprite,
  getShardSprite,
  getStarSprite,
  rand,
  resolveSigilVariant,
  rgba,
} from './vfx/vfxPrimitives.js';
import { NADIA_VFX_HANDLERS } from './vfx/nadiaVfx.js';
import { DEMIAN_VFX_HANDLERS } from './vfx/demianVfx.js';
import { MAPLE_VFX_HANDLERS } from './vfx/mapleVfx.js';
import { ELRANDO_VFX_HANDLERS } from './vfx/elrandoVfx.js';
import { MONSTER_VFX_HANDLERS, runFallbackVfx } from './vfx/monsterVfx.js';

const VFX_REGISTRY = {
  ...NADIA_VFX_HANDLERS,
  ...DEMIAN_VFX_HANDLERS,
  ...MAPLE_VFX_HANDLERS,
  ...ELRANDO_VFX_HANDLERS,
  ...MONSTER_VFX_HANDLERS,
};

// เบี่ยงจุดปลายทางออกด้านข้างเมื่อทอย MISS เพื่อให้ลำแสง/แส้พุ่งเฉี่ยวเป้าอย่างเห็นได้ชัด
function deflectPoint(origin, target, offsetPx = 42, side = 1) {
  if (!origin || !target) return target;
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < 10) return { x: target.x + offsetPx * side, y: target.y - offsetPx * 0.35 };
  const nx = (-dy / len) * side;
  const ny = (dx / len) * side;
  return {
    x: target.x + nx * offsetPx + (dx / len) * 18,
    y: target.y + ny * offsetPx + (dy / len) * 18,
  };
}

// เอฟเฟกต์วงเวทแตกสลายเมื่อออก Nat 1 (ควันเทาทั้งผืน + ประกายออร่าแดง + วงแตก)
function runFumbleFizzleVfx(fx, { fxOrigin }) {
  fx.setDuration(1150);
  fx.addGlowBurst(fxOrigin.x, fxOrigin.y, '#EF4444', 28, 124, 0, 480, 0.72);
  fx.addRing(fxOrigin.x, fxOrigin.y, '#94A3B8', 18, 68, 3.2, 0, 560, [8, 8]);
  fx.addRing(fxOrigin.x, fxOrigin.y, '#EF4444', 12, 54, 2.4, 70, 520, [5, 7]);
  fx.spawnSprites(fxOrigin.x, fxOrigin.y, 14, ['#475569', '#64748B', '#1E293B'], {
    kind: 'smoke',
    speedMin: 22,
    speedMax: 86,
    upDraft: 28,
    sizeMin: 44,
    sizeMax: 84,
    lifeMin: 680,
    lifeMax: 1120,
  });
  fx.spawnSprites(fxOrigin.x, fxOrigin.y, 18, ['#EF4444', '#94A3B8', '#FCA5A5'], {
    kind: 'spark',
    speedMin: 50,
    speedMax: 165,
    gravity: 160,
    sizeMin: 12,
    sizeMax: 22,
    lifeMin: 420,
    lifeMax: 820,
  });
}

// ==================== ตัวคุมกลาง 1 สกิล (เฟส 3 วงแหวนเวทเฉพาะตัวชาร์จพลัง -> เฟส 4 ยิงลำแสง/สกิล) ====================
function SingleVfxEffect({ vfx, tokens, tileSize }) {
  const groupRef = useRef(null);
  const snapshotRef = useRef({ vfx, tokens, tileSize });
  snapshotRef.current = { vfx, tokens, tileSize };

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    const { vfx: data, tokens: curTokens, tileSize: ts } = snapshotRef.current;
    const tl = getVfxTimeline(data);
    if (!tl.hasSkillVfx) return;

    const layer = root.getLayer();
    const style = tl.style;
    const isBurst = tl.isBurst;
    const isCrit = tl.outcome === 'crit';
    const isFumble = tl.outcome === 'fumble';
    const isMissed = Boolean(data.missed) && !isFumble;
    const color =
      style === 'wrath_of_the_ancient_tree'
        ? '#C084FC'
        : data.color || '#F2C679';

    const castStart = tl.castStartMs;
    const launchDelay = tl.launchMs;

    const casterTok = curTokens.find((t) => t.id === data.casterId);
    const sigilVariant = resolveSigilVariant(style, casterTok?.characterId || '');

    const origin = data.origin
      ? gridToCenterPx(data.origin.col, data.origin.row, ts)
      : casterTok
        ? gridToCenterPx(casterTok.col, casterTok.row, ts)
        : null;
    const dest = data.dest ? gridToCenterPx(data.dest.col, data.dest.row, ts) : origin;

    let pathPts = (data.path || []).map((p) => gridToCenterPx(p.col, p.row, ts));
    if (pathPts.length === 0 && (data.targets || []).length > 0) {
      pathPts = data.targets
        .map((t) => curTokens.find((tok) => tok.id === t.tokenId))
        .filter(Boolean)
        .map((tok) => gridToCenterPx(tok.col, tok.row, ts));
    }

    const center = data.center
      ? gridToCenterPx(data.center.col, data.center.row, ts)
      : pathPts[0] || dest || origin;

    if (!center && !origin) return;

    const fxOrigin = origin || center;
    const fxDest = dest || fxOrigin;
    const baseCenter = center || origin;
    const baseHitPoints = pathPts.length > 0 ? pathPts : [baseCenter];

    // หากทอย MISS (ไม่ใช่ Nat 1) เบี่ยงเป้าหมายออกด้านข้างให้ลำแสง/แส้พุ่งเฉี่ยวไป
    const missSide = Math.random() < 0.5 ? 1 : -1;
    const shouldDeflect =
      isMissed && (data.shape === 'single' || data.shape === 'chain' || !data.shape);
    const fxCenter = shouldDeflect
      ? deflectPoint(fxOrigin, baseCenter, ts * 0.62, missSide)
      : baseCenter;
    const hitPoints = shouldDeflect
      ? baseHitPoints.map((pt, i) =>
          deflectPoint(fxOrigin, pt, ts * 0.62, i % 2 === 0 ? missSide : -missSide)
        )
      : baseHitPoints;

    const areaR = Math.max(ts * 0.95, ((data.radiusFt ?? 1) + 0.55) * ts);

    const castGroup = new Konva.Group({ listening: false, visible: castStart === 0 });
    const mainGroup = new Konva.Group({ listening: false, visible: launchDelay === 0 });
    root.add(castGroup, mainGroup);

    // ==================== เฟส 3: วงแหวนเวทเฉพาะตัว & อนิเมชั่นชาร์จพลังใต้เท้าผู้ร่าย ====================
    let castSigil = null;
    let castFocusRing = null;
    let castReleaseRing = null;
    let castCoreGlow = null;
    let castChargeOrb = null;
    let castColumn = null;
    const gatherMotes = [];

    if (launchDelay > castStart && fxOrigin) {
      const castRadius = isBurst ? 70 : isCrit ? 54 : 46;
      const primaryCastHex = isFumble ? '#94A3B8' : color;
      const secondaryCastHex = isFumble
        ? '#EF4444'
        : isCrit
          ? '#FACC15'
          : sigilVariant === 'elrando'
            ? '#38BDF8'
            : sigilVariant === 'maple'
              ? '#CFF0FE'
              : '#F4DDA7';

      castSigil = createCharacterSigilGroup(
        sigilVariant,
        fxOrigin.x,
        fxOrigin.y,
        castRadius,
        primaryCastHex,
        secondaryCastHex
      );
      castGroup.add(castSigil.container);

      castFocusRing = new Konva.Circle({
        x: fxOrigin.x,
        y: fxOrigin.y,
        radius: castRadius * 1.65,
        stroke: secondaryCastHex,
        strokeWidth: isBurst ? 3.6 : 2.5,
        dash: [9, 6],
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      castGroup.add(castFocusRing);

      castReleaseRing = new Konva.Circle({
        x: fxOrigin.x,
        y: fxOrigin.y,
        radius: 12,
        stroke: isFumble ? '#EF4444' : '#FFFBEB',
        strokeWidth: isBurst ? 5 : 3.4,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      castGroup.add(castReleaseRing);

      const colW = isBurst ? 52 : 30;
      const colH = isBurst ? 155 : 98;
      castColumn = new Konva.Rect({
        x: fxOrigin.x - colW / 2,
        y: fxOrigin.y - colH + 14,
        width: colW,
        height: colH,
        cornerRadius: colW / 2,
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: { x: 0, y: colH },
        fillLinearGradientColorStops: [
          0,
          rgba(primaryCastHex, 0),
          0.52,
          rgba(primaryCastHex, 0.48),
          1,
          rgba(secondaryCastHex, 0.85),
        ],
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      castGroup.add(castColumn);

      const coreSprite = getGlowSprite(primaryCastHex);
      if (coreSprite) {
        const s = isBurst ? 130 : 84;
        castCoreGlow = new Konva.Image({
          image: coreSprite,
          x: fxOrigin.x,
          y: fxOrigin.y,
          width: s,
          height: s,
          offsetX: s / 2,
          offsetY: s / 2,
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        castGroup.add(castCoreGlow);
      }

      castChargeOrb = new Konva.Circle({
        x: fxOrigin.x,
        y: fxOrigin.y,
        radius: 4,
        fill: isFumble ? '#94A3B8' : '#FFFFFF',
        stroke: primaryCastHex,
        strokeWidth: 3,
        opacity: 0,
        globalCompositeOperation: 'lighter',
      });
      castGroup.add(castChargeOrb);

      const moteCount = isBurst ? 18 : isCrit ? 14 : 11;
      const rainbowColors = ['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC'];
      for (let i = 0; i < moteCount; i++) {
        const moteColor = isCrit
          ? rainbowColors[i % rainbowColors.length]
          : i % 2 === 0
            ? primaryCastHex
            : secondaryCastHex;

        let sprite = null;
        if (sigilVariant === 'nadia') {
          sprite = getPetalSprite(moteColor, '#FFFBEB');
        } else if (sigilVariant === 'maple') {
          sprite = getShardSprite(moteColor, '#FFFFFF');
        } else {
          sprite = getStarSprite(moteColor) || getGlowSprite(moteColor);
        }
        if (!sprite) continue;

        const ang = (i / moteCount) * Math.PI * 2 + rand(-0.2, 0.2);
        const startDist = rand(castRadius * 1.25, castRadius * 2.05);
        const sz = isBurst ? rand(17, 27) : rand(12, 20);
        const w = sigilVariant === 'nadia' ? sz * 1.2 : sz;
        const h = sigilVariant === 'nadia' ? sz * 0.72 : sz;
        const m = new Konva.Image({
          image: sprite,
          x: fxOrigin.x + Math.cos(ang) * startDist,
          y: fxOrigin.y + Math.sin(ang) * startDist,
          width: w,
          height: h,
          offsetX: w / 2,
          offsetY: h / 2,
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        castGroup.add(m);
        gatherMotes.push({ node: m, ang, startDist, spin: rand(140, 280) });
      }
    }

    // ==================== เฟส 4: สร้างเอฟเฟกต์หลัก (หรือวงเวทแตกหากออก Nat 1) ====================
    const fx = createVfxBuilder(mainGroup);
    if (isFumble) {
      runFumbleFizzleVfx(fx, { fxOrigin });
    } else {
      const handler = VFX_REGISTRY[style] || runFallbackVfx;
      handler(fx, { fxOrigin, fxDest, fxCenter, hitPoints, areaR, ts, color, data });

      if (isCrit) {
        fx.spawnSprites(fxOrigin.x, fxOrigin.y, 18, ['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC'], {
          kind: 'star',
          speedMin: 65,
          speedMax: 185,
          sizeMin: 14,
          sizeMax: 26,
        });
      }
    }

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const dtSec = Math.min(0.05, (frame.timeDiff || 16) / 1000);

      if (launchDelay > castStart && castSigil) {
        const castEnd = launchDelay + 360;
        if (t >= castStart && t <= castEnd) {
          if (!castGroup.visible()) castGroup.visible(true);
          const ct = t - castStart;
          const chargeSpan = Math.max(1, launchDelay - castStart);
          const chargeP = Math.min(1, ct / chargeSpan);
          const isReleasing = t >= launchDelay;
          const relP = isReleasing ? Math.min(1, (t - launchDelay) / 360) : 0;

          let sigilScale;
          if (!isReleasing) {
            if (chargeP < 0.78) {
              sigilScale = 0.18 + easeOutExpo(chargeP / 0.78) * 0.92;
            } else {
              const squeezeP = (chargeP - 0.78) / 0.22;
              sigilScale = 1.1 - Math.sin(squeezeP * Math.PI) * 0.16;
            }
          } else {
            sigilScale = isFumble
              ? Math.max(0.2, 1.05 * (1 - relP * 0.65))
              : 1.04 + easeOutExpo(relP) * 0.22;
          }

          // หากออก Nat 1 ให้วงเวทสั่นสะดุดก่อนแตกฟ่อ
          if (isFumble && !isReleasing && chargeP > 0.55) {
            castSigil.container.position({
              x: fxOrigin.x + Math.sin(ct * 0.12) * 4.5,
              y: fxOrigin.y + Math.cos(ct * 0.1) * 3.5,
            });
          } else {
            castSigil.container.position({ x: fxOrigin.x, y: fxOrigin.y });
          }

          castSigil.container.scale({ x: sigilScale, y: sigilScale });
          castSigil.outer.rotation((ct / 1000) * (isBurst ? 112 : 82));
          castSigil.inner.rotation(-(ct / 1000) * (isBurst ? 156 : 118));
          if (castSigil.updateExtras) castSigil.updateExtras(ct);

          const fadeAlpha = !isReleasing
            ? Math.min(1, ct / 110)
            : Math.max(0, 1 - relP);
          castSigil.container.opacity(fadeAlpha * 0.96);

          if (castFocusRing) {
            const rBase = isBurst ? 70 : isCrit ? 54 : 46;
            const ringR = !isReleasing
              ? rBase * (1.65 - easeOutCubic(chargeP) * 1.18)
              : rBase * 0.47;
            castFocusRing.radius(Math.max(4, ringR));
            castFocusRing.rotation(-(ct / 1000) * 125);
            if (isCrit) {
              castFocusRing.stroke(`hsl(${(ct * 0.65) % 360}, 95%, 66%)`);
            }
            castFocusRing.opacity(!isReleasing ? Math.sin(chargeP * Math.PI) * 0.9 : 0);
          }

          if (castReleaseRing) {
            if (isReleasing) {
              const maxR = isBurst ? 128 : 84;
              castReleaseRing.radius(14 + easeOutExpo(relP) * maxR);
              castReleaseRing.opacity(Math.pow(1 - relP, 1.4) * 0.95);
            } else {
              castReleaseRing.opacity(0);
            }
          }

          if (castColumn) {
            castColumn.opacity(!isReleasing ? Math.pow(chargeP, 1.25) * 0.78 : (1 - relP) * 0.5);
          }

          if (castCoreGlow) {
            const coreScale = !isReleasing ? 0.65 + chargeP * 0.65 : 1.3 + relP * 0.45;
            castCoreGlow.scale({ x: coreScale, y: coreScale });
            castCoreGlow.opacity(!isReleasing ? Math.pow(chargeP, 1.35) * (isBurst ? 0.96 : 0.84) : (1 - relP) * 0.85);
          }

          if (castChargeOrb) {
            const orbR = !isReleasing
              ? 3 + Math.pow(chargeP, 1.4) * (isBurst ? 16 : 11)
              : Math.max(1, (isBurst ? 19 : 14) * (1 - relP));
            castChargeOrb.radius(orbR);
            castChargeOrb.opacity(!isReleasing ? Math.pow(chargeP, 1.5) * 0.95 : (1 - relP) * 0.8);
          }

          for (const gm of gatherMotes) {
            const dist = gm.startDist * (1 - Math.pow(chargeP, 1.25));
            gm.node.position({
              x: fxOrigin.x + Math.cos(gm.ang + chargeP * 2.6) * dist,
              y: fxOrigin.y + Math.sin(gm.ang + chargeP * 2.6) * dist,
            });
            gm.node.rotation((ct / 1000) * gm.spin);
            gm.node.opacity(!isReleasing ? Math.sin(chargeP * Math.PI) * 0.96 : 0);
          }
        } else if (t > castEnd) {
          castGroup.visible(false);
        }
      }

      const mt = t - launchDelay;
      if (mt < 0) return;
      if (!mainGroup.visible()) mainGroup.visible(true);

      const finished = fx.update(mt, dtSec);
      if (isMissed && !finished) {
        mainGroup.opacity(Math.min(mainGroup.opacity(), 0.78));
      }
      if (finished) {
        mainGroup.opacity(0);
        anim.stop();
      }
    }, layer);

    anim.start();

    return () => {
      anim.stop();
      root.destroyChildren();
      root.opacity(1);
    };
  }, [vfx.id]);

  return <Group ref={groupRef} listening={false} />;
}

// ==================== แอนิเมชันพื้นอาณาเขตค้างบนแมพ ====================
function SingleAnimatedZone({ zone, cols, rows, tileSize }) {
  const groupRef = useRef(null);

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    const layer = root.getLayer();
    const radiusFt = zone.radiusFt ?? 2;
    const minCol = Math.max(0, zone.col - radiusFt);
    const maxCol = Math.min(cols - 1, zone.col + radiusFt);
    const minRow = Math.max(0, zone.row - radiusFt);
    const maxRow = Math.min(rows - 1, zone.row + radiusFt);

    const boxX = minCol * tileSize + 4;
    const boxY = minRow * tileSize + 4;
    const boxW = (maxCol - minCol + 1) * tileSize - 8;
    const boxH = (maxRow - minRow + 1) * tileSize - 8;
    const center = gridToCenterPx(zone.col, zone.row, tileSize);

    const isTree = zone.abilityId === 'wrath_of_the_ancient_tree' || zone.icon === '🌳';
    const color = isTree ? '#C084FC' : zone.color || '#FFD758';

    const bgRect = new Konva.Rect({
      x: boxX,
      y: boxY,
      width: boxW,
      height: boxH,
      cornerRadius: 14,
      fill: rgba(color, 0.16),
      stroke: color,
      strokeWidth: 2.3,
      dash: [10, 6],
      shadowColor: color,
      shadowBlur: 18,
      shadowOpacity: 0.65,
    });
    root.add(bgRect);

    const magic = createCharacterSigilGroup(
      isTree ? 'nadia' : 'elrando',
      center.x,
      center.y,
      Math.min(boxW, boxH) * 0.38,
      color,
      isTree ? '#F4DDA7' : '#38BDF8'
    );
    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(0.76);
    root.add(magic.container);

    const ambientFlowers = [];
    const ambientBolts = [];
    const ambientMotes = [];

    if (isTree) {
      const purpleFlowerPalette = ['#A855F7', '#C084FC', '#E879F9', '#979ABA', '#F4DDA7'];
      const points = [
        { x: boxX + 26, y: boxY + 28 },
        { x: boxX + boxW - 26, y: boxY + 28 },
        { x: boxX + 26, y: boxY + boxH - 26 },
        { x: boxX + boxW - 26, y: boxY + boxH - 26 },
        { x: center.x, y: center.y },
      ];
      points.forEach((pt, idx) => {
        const fl = createOrganicFlowerNode(pt.x, pt.y, purpleFlowerPalette[idx % purpleFlowerPalette.length], '#F4DDA7', 0.96, 6);
        fl.scale({ x: 0.9, y: 0.9 });
        root.add(fl);
        ambientFlowers.push({ node: fl, phase: idx * 1.1 });
      });

      const moteColors = ['#E879F9', '#C084FC', '#F4DDA7'];
      for (let i = 0; i < 10; i++) {
        const moteSprite = getGlowSprite(moteColors[i % moteColors.length]);
        if (!moteSprite) continue;
        const mx = rand(boxX + 16, boxX + boxW - 16);
        const my = rand(boxY + 16, boxY + boxH - 16);
        const sz = rand(12, 22);
        const m = new Konva.Image({
          image: moteSprite,
          x: mx,
          y: my,
          width: sz,
          height: sz,
          offsetX: sz / 2,
          offsetY: sz / 2,
          opacity: 0.55,
          globalCompositeOperation: 'lighter',
        });
        root.add(m);
        ambientMotes.push({ node: m, x0: mx, y0: my, phase: rand(0, Math.PI * 2), spd: rand(1.4, 2.6) });
      }
    } else {
      const boltColors = ['#FFD758', '#38BDF8', '#A78BFA'];
      for (let i = 0; i < 3; i++) {
        const bolt = new Konva.Line({
          points: [center.x, center.y, center.x, center.y],
          stroke: boltColors[i % boltColors.length],
          strokeWidth: 3.4,
          lineCap: 'round',
          opacity: 0,
          globalCompositeOperation: 'lighter',
        });
        root.add(bolt);
        ambientBolts.push(bolt);
      }
    }

    const label = new Konva.Text({
      x: boxX + 10,
      y: boxY + 8,
      text: `${zone.icon || '✦'} ${zone.name} (${zone.remainingTurns}T)`,
      fontSize: 12,
      fontStyle: 'bold',
      fontFamily: 'Noto Sans Thai',
      fill: '#FFFBEB',
      stroke: '#0A0C12',
      strokeWidth: 3.5,
      fillAfterStrokeEnabled: true,
    });
    root.add(label);

    let lastZap = 0;
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const sec = t / 1000;
      magic.outer.rotation(sec * (isTree ? 12 : -28));
      magic.inner.rotation(sec * (isTree ? -18 : 40));
      if (magic.updateExtras) magic.updateExtras(t);
      bgRect.dashOffset(-sec * 18);

      if (isTree) {
        for (const fl of ambientFlowers) {
          const pulse = 0.88 + Math.sin(t * 0.0028 + fl.phase) * 0.14;
          fl.node.scale({ x: pulse, y: pulse });
          fl.node.rotation(sec * 14 + fl.phase * 40);
        }
        for (const mt of ambientMotes) {
          mt.node.x(mt.x0 + Math.sin(sec * mt.spd + mt.phase) * 10);
          mt.node.y(mt.y0 + Math.cos(sec * (mt.spd * 0.8) + mt.phase) * 10);
          mt.node.opacity(0.32 + (Math.sin(sec * 2.4 + mt.phase) + 1) * 0.3);
        }
      } else {
        if (t - lastZap > 340) {
          lastZap = t;
          for (const b of ambientBolts) {
            const p1 = { x: rand(boxX + 18, boxX + boxW - 18), y: rand(boxY + 18, boxY + boxH - 18) };
            const p2 = { x: p1.x + rand(-76, 76), y: p1.y + rand(-76, 76) };
            b.points(buildJaggedPoints(p1, p2, 5, 13));
            b.opacity(0.92);
          }
        } else {
          for (const b of ambientBolts) {
            b.opacity(Math.max(0, b.opacity() - 0.06));
          }
        }
      }
    }, layer);

    anim.start();

    return () => {
      anim.stop();
      root.destroyChildren();
    };
  }, [zone.id, zone.remainingTurns, zone.col, zone.row, zone.radiusFt, cols, rows, tileSize]);

  return <Group ref={groupRef} listening={false} />;
}

export function AnimatedGroundZones({ zones = [], cols, rows, tileSize }) {
  return (
    <>
      {zones.map((zone) => (
        <SingleAnimatedZone
          key={zone.id}
          zone={zone}
          cols={cols}
          rows={rows}
          tileSize={tileSize}
        />
      ))}
    </>
  );
}

export default function SkillVfxLayer({ vfxList = [], tokens = [], tileSize }) {
  return (
    <>
      {vfxList.map((vfx) => (
        <SingleVfxEffect
          key={`vfx-${vfx.id}`}
          vfx={vfx}
          tokens={tokens}
          tileSize={tileSize}
        />
      ))}
    </>
  );
}