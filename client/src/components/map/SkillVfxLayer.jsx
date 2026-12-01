import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import {
  buildJaggedPoints,
  createArcaneCircleGroup,
  createOrganicFlowerNode,
  createVfxBuilder,
  easeOutCubic,
  easeOutExpo,
  getGlowSprite,
  rand,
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

const BURST_STYLES = new Set([
  'grand_finale',
  'wrath_of_the_ancient_tree',
  'phantom_eclipse',
  'cataclysmic_horizon',
]);

const INSTANT_STYLES = new Set([
  'monster_strike',
  'blink_step',
  'shadow_evasion',
]);

// ==================== ตัวคุมกลาง 1 สกิล (ง้างวงเวท -> เรียกโมดูลเฉพาะตัวละคร) ====================
function SingleVfxEffect({ vfx, tokens, tileSize }) {
  const groupRef = useRef(null);
  const snapshotRef = useRef({ vfx, tokens, tileSize });
  snapshotRef.current = { vfx, tokens, tileSize };

  useEffect(() => {
    const root = groupRef.current;
    if (!root) return;

    const { vfx: data, tokens: curTokens, tileSize: ts } = snapshotRef.current;
    const style = data.style && data.style !== 'none' ? data.style : data.abilityId || 'none';
    if (!style || style === 'none') return;

    const layer = root.getLayer();
    const color =
      style === 'wrath_of_the_ancient_tree'
        ? '#C084FC'
        : data.color || '#F2C679';
    const isBurst = BURST_STYLES.has(style);
    const isInstant = INSTANT_STYLES.has(style);

    // Burst: รอคัตอินสไลด์หายก่อน (1.02s เริ่มวงเวทร่ายใต้เท้า -> 1.35s ระเบิดเอฟเฟกต์เต็มกระดาน)
    const castStart = isBurst ? 1020 : 0;
    const launchDelay = isBurst ? 1350 : isInstant ? 0 : style === 'razor_dash' ? 90 : 190;

    const casterTok = curTokens.find((t) => t.id === data.casterId);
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

    const fxCenter = center || origin;
    const fxOrigin = origin || fxCenter;
    const fxDest = dest || fxOrigin;
    const hitPoints = pathPts.length > 0 ? pathPts : [fxCenter];
    const areaR = Math.max(ts * 0.95, ((data.radiusFt ?? 1) + 0.55) * ts);

    const castGroup = new Konva.Group({ listening: false, visible: castStart === 0 });
    const mainGroup = new Konva.Group({ listening: false, visible: launchDelay === 0 });
    root.add(castGroup, mainGroup);

    // เฟส 1: วงเวทร่ายใต้เท้าผู้ร่าย (Cast Anticipation)
    let castCircle = null;
    let castCoreGlow = null;
    const gatherMotes = [];

    if (launchDelay > castStart && fxOrigin) {
      const castRadius = isBurst ? 58 : 40;
      castCircle = createArcaneCircleGroup(
        fxOrigin.x,
        fxOrigin.y,
        castRadius,
        color,
        '#FFFBEB',
        isBurst ? 8 : 6
      );
      castGroup.add(castCircle.container);

      const coreSprite = getGlowSprite(color);
      if (coreSprite) {
        const s = isBurst ? 96 : 62;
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

      const sparkSprite = getGlowSprite('#FFFBEB');
      if (sparkSprite) {
        const moteCount = isBurst ? 14 : 7;
        for (let i = 0; i < moteCount; i++) {
          const ang = (i / moteCount) * Math.PI * 2 + rand(-0.2, 0.2);
          const startDist = rand(castRadius * 1.1, castRadius * 1.75);
          const sz = isBurst ? rand(14, 24) : rand(10, 16);
          const m = new Konva.Image({
            image: sparkSprite,
            x: fxOrigin.x + Math.cos(ang) * startDist,
            y: fxOrigin.y + Math.sin(ang) * startDist,
            width: sz,
            height: sz,
            offsetX: sz / 2,
            offsetY: sz / 2,
            opacity: 0,
            globalCompositeOperation: 'lighter',
          });
          castGroup.add(m);
          gatherMotes.push({ node: m, ang, startDist });
        }
      }
    }

    // เฟส 2: สร้างเอฟเฟกต์หลักจากไฟล์เฉพาะของแต่ละตัวละคร
    const fx = createVfxBuilder(mainGroup);
    const handler = VFX_REGISTRY[style] || runFallbackVfx;
    handler(fx, { fxOrigin, fxDest, fxCenter, hitPoints, areaR, ts, color, data });

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;
      const dtSec = Math.min(0.05, (frame.timeDiff || 16) / 1000);

      if (launchDelay > castStart && castCircle) {
        const castEnd = launchDelay + 280;
        if (t >= castStart && t <= castEnd) {
          if (!castGroup.visible()) castGroup.visible(true);
          const ct = t - castStart;
          const chargeSpan = Math.max(1, launchDelay - castStart);
          const chargeP = Math.min(1, ct / chargeSpan);

          const sc = 0.25 + easeOutExpo(chargeP) * 0.85;
          castCircle.container.scale({ x: sc, y: sc });
          castCircle.outer.rotation((ct / 1000) * (isBurst ? 115 : 85));
          castCircle.inner.rotation(-(ct / 1000) * (isBurst ? 160 : 120));

          const fadeAlpha =
            t < launchDelay
              ? Math.min(1, ct / 85)
              : Math.max(0, 1 - (t - launchDelay) / 280);
          castCircle.container.opacity(fadeAlpha * 0.94);

          if (castCoreGlow) {
            castCoreGlow.opacity(
              t < launchDelay
                ? Math.pow(chargeP, 1.4) * (isBurst ? 0.92 : 0.72)
                : fadeAlpha * 0.75
            );
          }

          for (const gm of gatherMotes) {
            const dist = gm.startDist * (1 - easeOutCubic(chargeP));
            gm.node.position({
              x: fxOrigin.x + Math.cos(gm.ang + chargeP * 1.4) * dist,
              y: fxOrigin.y + Math.sin(gm.ang + chargeP * 1.4) * dist,
            });
            gm.node.opacity(t < launchDelay ? Math.sin(chargeP * Math.PI) * 0.92 : 0);
          }
        } else if (t > castEnd) {
          castGroup.visible(false);
        }
      }

      const mt = t - launchDelay;
      if (mt < 0) return;
      if (!mainGroup.visible()) mainGroup.visible(true);

      const finished = fx.update(mt, dtSec);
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
    // พื้นอาณาเขตมหาพฤกษาของนาเดียใช้โทนม่วงเวทมนตร์ตัดขอบทอง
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

    const magic = createArcaneCircleGroup(
      center.x,
      center.y,
      Math.min(boxW, boxH) * 0.36,
      color,
      isTree ? '#F4DDA7' : '#38BDF8',
      isTree ? 8 : 6
    );
    magic.container.scale({ x: 1, y: 1 });
    magic.container.opacity(0.72);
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