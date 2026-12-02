import { Container, Graphics, Sprite } from 'pixi.js';
import {
  drawLayeredBolt,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getOrbTexture,
  getSparkTexture,
  getStarTexture,
  hexToInt,
  rand,
  sampleJaggedPath,
} from './pixiPrimitives.js';

// ขยายให้ครอบคลุมเอลรันโดครบทั้ง 5 ท่าทันทีระหว่างรอเชื่อมอีก 4 ฝ่ายใน Batch 4
export const PIXI_PILOT_STYLES = new Set([
  'luminous_bolt',
  'forked_lightning',
  'lightning_shackles',
  'wrath_of_lightning',
  'cataclysmic_horizon',
]);

function quadBezier(p0, cp, p2, t) {
  const inv = 1 - t;
  return {
    x: inv * inv * p0.x + 2 * inv * t * cp.x + t * t * p2.x,
    y: inv * inv * p0.y + 2 * inv * t * cp.y + t * t * p2.y,
  };
}

export const PIXI_ELRANDO_HANDLERS = {
  // 1. ★ REVAMP: กระสุนแห่งแสง (Luminous Bolt) — ชาร์จกระสุนสายฟ้า 3 นัดรอบตัวแล้วยิงโค้งออกไปทีละนัด
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1520);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const baseAngle = Math.atan2(p2.y - p1.y, p2.x - p1.x);
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;

    const specs = [
      {
        angOff: -0.74,
        arcBend: -Math.min(72, dist * 0.32),
        fireAt: 0,
        flightDur: 185,
        colorHex: '#FFD758',
        coreHex: '#FFF7AE',
      },
      {
        angOff: 0,
        arcBend: Math.min(28, dist * 0.12),
        fireAt: 115,
        flightDur: 185,
        colorHex: '#38BDF8',
        coreHex: '#E0F2FE',
      },
      {
        angOff: 0.74,
        arcBend: Math.min(74, dist * 0.34),
        fireAt: 230,
        flightDur: 185,
        colorHex: '#A78BFA',
        coreHex: '#FFFFFF',
      },
    ];

    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailG);

    const bolts = specs.map((spec) => {
      const spawnDist = 34;
      const sx = p1.x + Math.cos(baseAngle + spec.angOff) * spawnDist;
      const sy = p1.y + Math.sin(baseAngle + spec.angOff) * spawnDist;

      const cp = {
        x: (sx + p2.x) / 2 + nx * spec.arcBend,
        y: (sy + p2.y) / 2 + ny * spec.arcBend,
      };

      const head = new Container();
      head.position.set(sx, sy);
      head.rotation = Math.atan2(p2.y - sy, p2.x - sx);

      const spear = new Sprite(getSparkTexture(spec.colorHex));
      spear.anchor.set(0.5);
      spear.width = 62;
      spear.height = 20;
      spear.blendMode = 'add';

      const flare = new Sprite(getStarTexture(spec.coreHex));
      flare.anchor.set(0.5);
      flare.x = 14;
      flare.width = 28;
      flare.height = 28;
      flare.blendMode = 'add';

      const glow = new Sprite(getGlowTexture(spec.colorHex));
      glow.anchor.set(0.5);
      glow.width = 48;
      glow.height = 48;
      glow.alpha = 0.85;
      glow.blendMode = 'add';

      head.addChild(glow, spear, flare);
      fx.addChild(head);

      const hitAt = spec.fireAt + spec.flightDur;
      fx.addGlowBurst(sx, sy, spec.colorHex, 14, 68, spec.fireAt, 260, 0.88);
      fx.addShockwave(sx, sy, spec.colorHex, 6, 30, spec.fireAt, 240, 0.75);

      fx.addGlowBurst(p2.x, p2.y, spec.colorHex, 24, 140, hitAt, 420, 0.94);
      fx.addShockwave(p2.x, p2.y, spec.colorHex, 10, 62 + spec.fireAt * 0.06, hitAt, 480, 0.92);
      fx.spawnParticles(p2.x, p2.y, 14, [spec.colorHex, spec.coreHex, '#FFFFFF'], {
        kind: 'spark',
        delayBase: hitAt,
        speedMin: 95,
        speedMax: 260,
        sizeMin: 12,
        sizeMax: 24,
      });

      return {
        ...spec,
        start: { x: sx, y: sy },
        cp,
        head,
        flare,
        hitAt,
      };
    });

    fx.addShockwave(p2.x, p2.y, '#FFFFFF', 14, 86, 415, 560, 0.9);
    fx.spawnParticles(p2.x, p2.y, 14, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'star',
      delayBase: 410,
      speedMin: 55,
      speedMax: 195,
      sizeMin: 14,
      sizeMax: 28,
    });

    fx.addUpdater((mt) => {
      trailG.clear();

      for (const b of bolts) {
        if (mt < b.fireAt) {
          const pulse = 0.85 + Math.sin(mt * 0.04 + b.fireAt) * 0.2;
          b.head.alpha = 0.95;
          b.head.scale.set(pulse);
          b.flare.rotation = mt * 0.015;

          if (Math.random() < 0.6) {
            const feedPts = sampleJaggedPath(p1, b.start, 3, 6);
            drawLayeredBolt(trailG, feedPts, {
              colorHex: b.colorHex,
              coreHex: '#FFFFFF',
              width: 3,
              alpha: 0.65,
            });
          }
          continue;
        }

        const flightT = mt - b.fireAt;
        if (flightT <= b.flightDur) {
          const u = easeOutCubic(flightT / b.flightDur);
          const pos = quadBezier(b.start, b.cp, p2, u);
          const prevPos = quadBezier(b.start, b.cp, p2, Math.max(0, u - 0.08));

          b.head.alpha = 1;
          b.head.scale.set(1.12);
          b.head.position.set(pos.x, pos.y);
          b.head.rotation = Math.atan2(pos.y - prevPos.y, pos.x - prevPos.x);
          b.flare.rotation = mt * 0.024;

          const steps = 10;
          const tailStartU = Math.max(0, u - 0.55);
          const ribbonPts = [];
          for (let i = 0; i <= steps; i++) {
            const su = tailStartU + ((u - tailStartU) * i) / steps;
            const rp = quadBezier(b.start, b.cp, p2, su);
            const jitter = i > 0 && i < steps ? (Math.random() - 0.5) * 9 : 0;
            ribbonPts.push({ x: rp.x + nx * jitter, y: rp.y + ny * jitter });
          }
          drawLayeredBolt(trailG, ribbonPts, {
            colorHex: b.colorHex,
            coreHex: b.coreHex,
            width: 8.5,
            alpha: 0.95,
          });
        } else {
          b.head.alpha = 0;
          const after = flightT - b.flightDur;
          if (after < 220) {
            const fade = 1 - after / 220;
            const steps = 8;
            const afterPts = [];
            for (let i = 0; i <= steps; i++) {
              const rp = quadBezier(b.start, b.cp, p2, i / steps);
              const jit = i > 0 && i < steps ? (Math.random() - 0.5) * 10 * fade : 0;
              afterPts.push({ x: rp.x + nx * jit, y: rp.y + ny * jit });
            }
            drawLayeredBolt(trailG, afterPts, {
              colorHex: b.colorHex,
              coreHex: b.coreHex,
              width: 5.5 * fade,
              alpha: fade * 0.72,
            });
          }
        }
      }
    });
  },

  // 2. ง่ามสายฟ้า (Forked Lightning): สายฟ้าชิ่งต่อเป็นทอดๆ เปลี่ยนสีทุกจังหวะชิ่ง + คลื่น 3 ชั้น + Astrolabe ย่อย
  forked_lightning(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1720);
    const chainPalette = [
      { hex: '#FFD758', sec: '#38BDF8', core: '#FFF7AE' },
      { hex: '#38BDF8', sec: '#A78BFA', core: '#E0F2FE' },
      { hex: '#A78BFA', sec: '#FFD758', core: '#F3E8FF' },
      { hex: '#FCE59A', sec: '#38BDF8', core: '#FFFFFF' },
    ];

    let prev = fxOrigin;
    const pts = hitPoints.length > 0 ? hitPoints : [fxCenter];
    pts.forEach((pt, idx) => {
      const c = chainPalette[idx % chainPalette.length];
      const d = idx * 115;

      // สายฟ้าหลักแตกแขนง 3 กิ่ง + สายฟ้ารองเส้นบางชิ่งขนาน
      fx.addBolt(prev, pt, c.hex, {
        jitter: 24,
        width: 12.5,
        delay: d,
        dur: 800,
        branches: 3,
        coreHex: c.core,
      });
      fx.addBolt(prev, pt, c.sec, {
        jitter: 30,
        width: 5.2,
        delay: d + 32,
        dur: 650,
        branches: 1,
        coreHex: '#FFFFFF',
      });

      fx.addAstrolabe(
        pt.x,
        pt.y,
        36,
        {
          primaryHex: c.hex,
          secondaryHex: c.sec,
          tertiaryHex: '#FFFFFF',
          outerSpeed: 1.8,
          midSpeed: -2.4,
          arcInterval: 85,
        },
        1150
      );
      fx.addGlowBurst(pt.x, pt.y, c.hex, 26, 154, d, 520, 0.94);
      fx.addShockwave(pt.x, pt.y, c.hex, 10, 68, d, 580, 0.94);
      fx.addShockwave(pt.x, pt.y, c.sec, 8, 52, d + 55, 500, 0.8);
      fx.spawnParticles(pt.x, pt.y, 22, [c.hex, c.sec, c.core, '#FFFFFF'], {
        kind: 'spark',
        delayBase: d,
        speedMin: 100,
        speedMax: 275,
        sizeMin: 13,
        sizeMax: 26,
      });
      prev = pt;
    });
  },

  // 3. ★ REMAKE: อัสนีจองจำ (Lightning Shackles) — ชาร์จลูกบอลพลาสมาแล้วขว้างพุ่งใส่ศัตรู -> แตกเป็นกรงเทสลา 4 มุม
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1880);
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const angle = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);
    const dx = hitPt.x - p1.x;
    const dy = hitPt.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = -dy / dist;
    const ny = dx / dist;

    const handPt = {
      x: p1.x + Math.cos(angle) * Math.min(24, dist * 0.3),
      y: p1.y + Math.sin(angle) * Math.min(24, dist * 0.3),
    };
    const throwCp = {
      x: (handPt.x + hitPt.x) / 2 + nx * Math.min(34, dist * 0.16),
      y: (handPt.y + hitPt.y) / 2 + ny * Math.min(34, dist * 0.16),
    };

    const chargeEnd = 220;
    const impactAt = 440;

    const orb = new Container();
    orb.position.set(handPt.x, handPt.y);

    const orbHalo = new Sprite(getOrbTexture('#38BDF8', '#FFD758'));
    orbHalo.anchor.set(0.5);
    orbHalo.width = 74;
    orbHalo.height = 74;
    orbHalo.blendMode = 'add';

    const orbStar = new Sprite(getStarTexture('#FFFFFF'));
    orbStar.anchor.set(0.5);
    orbStar.width = 38;
    orbStar.height = 38;
    orbStar.blendMode = 'add';

    const orbG = new Graphics();
    orbG.blendMode = 'add';
    orb.addChild(orbHalo, orbG, orbStar);

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG, orb);

    fx.addShockwave(handPt.x, handPt.y, '#38BDF8', 8, 38, chargeEnd, 260, 0.85);

    // ปะทะเป้าหมาย -> แตกกระจายเป็นวง Astrolabe จองจำ + เสาเทสลา 4 มุม + โซ่ไฟฟ้าช็อต
    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 32, 188, impactAt, 520, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#FFD758', 12, 88, impactAt, 620, 0.95);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 10, 70, impactAt + 60, 560, 0.88);

    const cageSigil = fx.addAstrolabe(
      hitPt.x,
      hitPt.y,
      46,
      {
        primaryHex: '#FFD758',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#A78BFA',
        outerSpeed: 1.15,
        midSpeed: -1.7,
        arcInterval: 72,
      },
      1760
    );
    cageSigil.container.visible = false;

    const corners = [
      { x: hitPt.x - 32, y: hitPt.y - 30 },
      { x: hitPt.x + 32, y: hitPt.y - 30 },
      { x: hitPt.x + 32, y: hitPt.y + 30 },
      { x: hitPt.x - 32, y: hitPt.y + 30 },
    ];

    corners.forEach((c, idx) => {
      const d = impactAt + idx * 24;
      fx.addPillar(c.x, c.y + 10, idx % 2 === 0 ? '#FFD758' : '#38BDF8', 14, 58, d, 1180);
      fx.addGlowBurst(c.x, c.y, idx % 2 === 0 ? '#FFD758' : '#38BDF8', 8, 42, d, 420, 0.85);

      const next = corners[(idx + 1) % corners.length];
      fx.addBolt(c, next, idx % 2 === 0 ? '#38BDF8' : '#FFD758', {
        jitter: 10,
        width: 6.2,
        delay: d + 20,
        dur: 1120,
        branches: 1,
        coreHex: '#E0F2FE',
      });
    });

    fx.addBolt(corners[0], corners[2], '#FFD758', {
      jitter: 12,
      width: 7.2,
      delay: impactAt + 75,
      dur: 1040,
      branches: 2,
    });
    fx.addBolt(corners[1], corners[3], '#38BDF8', {
      jitter: 12,
      width: 7.2,
      delay: impactAt + 105,
      dur: 1040,
      branches: 2,
      coreHex: '#E0F2FE',
    });

    fx.spawnParticles(hitPt.x, hitPt.y, 28, ['#FFD758', '#38BDF8', '#E0F2FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 85,
      speedMax: 255,
      sizeMin: 14,
      sizeMax: 26,
    });

    fx.addUpdater((mt) => {
      dynamicG.clear();
      orbG.clear();

      if (mt < chargeEnd) {
        const p = easeOutExpo(mt / chargeEnd);
        const sc = 0.25 + p * 0.95;
        orb.alpha = 1;
        orb.position.set(
          handPt.x + (Math.random() - 0.5) * 3.5,
          handPt.y + (Math.random() - 0.5) * 3.5
        );
        orb.scale.set(sc);
        orbStar.rotation = mt * 0.025;

        orbG.circle(0, 0, 14).fill({ color: 0xffffff, alpha: 0.92 });
        orbG.circle(0, 0, 19).stroke({ width: 2.4, color: hexToInt('#38BDF8'), alpha: 0.9 });

        for (let k = 0; k < 3; k++) {
          const a = rand(0, Math.PI * 2);
          const outerPt = { x: handPt.x + Math.cos(a) * 44, y: handPt.y + Math.sin(a) * 44 };
          const pullPts = sampleJaggedPath(outerPt, handPt, 4, 8);
          drawLayeredBolt(dynamicG, pullPts, {
            colorHex: k === 0 ? '#FFD758' : '#38BDF8',
            coreHex: '#FFFFFF',
            width: 3.4,
            alpha: 0.85,
          });
        }
      } else if (mt <= impactAt) {
        const u = easeInOutCubic((mt - chargeEnd) / (impactAt - chargeEnd));
        const pos = quadBezier(handPt, throwCp, hitPt, u);

        orb.alpha = 1;
        orb.position.set(pos.x, pos.y);
        orb.scale.set(1.18 + Math.sin(mt * 0.06) * 0.12);
        orbStar.rotation = mt * 0.04;

        orbG.circle(0, 0, 15).fill({ color: 0xffffff, alpha: 0.96 });
        orbG.circle(0, 0, 22).stroke({ width: 3, color: hexToInt('#FFD758'), alpha: 0.95 });

        const tailPts = [];
        const steps = 9;
        const startU = Math.max(0, u - 0.65);
        for (let i = 0; i <= steps; i++) {
          const su = startU + ((u - startU) * i) / steps;
          const tp = quadBezier(handPt, throwCp, hitPt, su);
          const jit = i > 0 && i < steps ? (Math.random() - 0.5) * 14 : 0;
          tailPts.push({ x: tp.x + nx * jit, y: tp.y + ny * jit });
        }
        drawLayeredBolt(dynamicG, tailPts, {
          colorHex: '#38BDF8',
          coreHex: '#FFD758',
          width: 9,
          alpha: 0.95,
        });
      } else {
        orb.alpha = 0;
        cageSigil.container.visible = true;
      }
    });
  },

  // 4. โทสะของสายฟ้า (Wrath of Lightning): ฟ้าผ่า 3 สาย 3 สีทะลวงฟ้า + Astrolabe จุดตก + คลื่น 3 ชั้น
  wrath_of_lightning(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1740);
    const hitPt = hitPoints[0] || fxCenter;
    const skyPt = { x: hitPt.x + rand(-18, 18), y: hitPt.y - 300 };

    fx.addAstrolabe(
      hitPt.x,
      hitPt.y,
      62,
      {
        primaryHex: '#FFD758',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#A78BFA',
        intense: true,
        outerSpeed: -1.45,
        midSpeed: 2.1,
        arcInterval: 55,
      },
      1420
    );

    fx.addPillar(hitPt.x, hitPt.y + 14, '#38BDF8', 74, 320, 0, 480);
    fx.addPillar(hitPt.x, hitPt.y + 14, '#FFD758', 42, 320, 0, 560);

    fx.addBolt(skyPt, hitPt, '#FFD758', {
      jitter: 25,
      width: 18,
      delay: 0,
      dur: 840,
      branches: 4,
      coreHex: '#FFF7AE',
    });
    fx.addBolt({ x: skyPt.x + 20, y: skyPt.y }, hitPt, '#38BDF8', {
      jitter: 22,
      width: 10.5,
      delay: 28,
      dur: 760,
      branches: 3,
      coreHex: '#E0F2FE',
    });
    fx.addBolt({ x: skyPt.x - 20, y: skyPt.y }, hitPt, '#A78BFA', {
      jitter: 19,
      width: 7.5,
      delay: 52,
      dur: 700,
      branches: 2,
      coreHex: '#F3E8FF',
    });

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 44, 224, 0, 620, 0.98);
    fx.addShockwave(hitPt.x, hitPt.y, '#FFD758', 16, 102, 0, 740, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 12, 84, 85, 680, 0.9);
    fx.addShockwave(hitPt.x, hitPt.y, '#A78BFA', 10, 64, 155, 620, 0.85);

    fx.spawnParticles(hitPt.x, hitPt.y, 12, ['#18181B', '#3F3F46'], {
      kind: 'smoke',
      speedMin: 28,
      speedMax: 94,
      sizeMin: 54,
      sizeMax: 98,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 38, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 120,
      speedMax: 325,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 14, ['#FFD758', '#38BDF8', '#FFFFFF'], {
      kind: 'star',
      speedMin: 60,
      speedMax: 200,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 5. ★ REVAMP: อัสนีบาตทลายนภา (Cataclysmic Horizon) — วงแหวนดาราจักรอัสนี Astrolabe 3 ชั้น + ฟ้าผ่า 9 สาย 3 สี
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR, ts }) {
    fx.setDuration(2200);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 18, ['#1E1B2E', '#0F172A', '#312E81'], {
      kind: 'smoke',
      speedMin: 18,
      speedMax: 78,
      spread: areaR * 0.65,
      sizeMin: 82,
      sizeMax: 145,
      lifeMin: 1200,
      lifeMax: 2050,
    });

    fx.addAstrolabe(
      fxCenter.x,
      fxCenter.y,
      areaR * 1.02,
      {
        primaryHex: '#FFD758',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#A78BFA',
        intense: true,
        outerSpeed: 0.72,
        midSpeed: -1.18,
        arcInterval: 62,
      },
      2050
    );

    const strikeThemes = [
      { hex: '#FFD758', core: '#FFF7AE' },
      { hex: '#38BDF8', core: '#E0F2FE' },
      { hex: '#A78BFA', core: '#F3E8FF' },
    ];

    const strikes = [
      fxCenter,
      ...hitPoints,
      { x: fxCenter.x - ts * 1.35, y: fxCenter.y - ts * 0.9 },
      { x: fxCenter.x + ts * 1.35, y: fxCenter.y + ts * 0.85 },
      { x: fxCenter.x + ts * 1.05, y: fxCenter.y - ts * 1.2 },
      { x: fxCenter.x - ts * 1.1, y: fxCenter.y + ts * 1.15 },
      { x: fxCenter.x, y: fxCenter.y - ts * 1.45 },
      { x: fxCenter.x, y: fxCenter.y + ts * 1.35 },
    ].slice(0, 9);

    strikes.forEach((pt, idx) => {
      const theme = strikeThemes[idx % strikeThemes.length];
      const d = 50 + idx * 82;
      fx.addPillar(pt.x, pt.y + 12, theme.hex, 38, 285, d, 380);
      fx.addBolt({ x: pt.x + rand(-42, 42), y: pt.y - 290 }, pt, theme.hex, {
        jitter: 25,
        width: 15,
        delay: d,
        dur: 740,
        branches: 3,
        coreHex: theme.core,
      });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 34, 185, d, 540, 0.95);
      fx.addShockwave(pt.x, pt.y, theme.hex, 12, 74, d, 560, 0.9);
      fx.spawnParticles(pt.x, pt.y, 12, [theme.hex, theme.core, '#FFFFFF'], {
        kind: 'spark',
        delayBase: d,
        speedMin: 110,
        speedMax: 300,
        sizeMin: 14,
        sizeMax: 28,
      });
    });

    fx.addShockwave(fxCenter.x, fxCenter.y, '#FFD758', 22, areaR * 1.15, 40, 1080, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#38BDF8', 18, areaR * 1.24, 170, 1080, 0.92);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#A78BFA', 14, areaR * 1.34, 300, 1060, 0.88);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 44, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'star',
      speedMin: 70,
      speedMax: 290,
      delayBase: 80,
      sizeMin: 16,
      sizeMax: 34,
    });
  },
};