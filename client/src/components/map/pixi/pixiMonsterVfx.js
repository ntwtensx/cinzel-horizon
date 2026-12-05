import { Container, Graphics, Sprite } from 'pixi.js';
import {
  drawLayeredBolt,
  easeOutCubic,
  easeOutExpo,
  getBeamPillarTexture,
  getCrescentTexture,
  getCurvedClawTexture,
  getOrbTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  sampleJaggedPath,
} from './pixiPrimitives.js';

function parseHexRgb(hex, fallback = '#E11D48') {
  const safe = /^#[0-9a-fA-F]{6}$/.test(String(hex || '').trim())
    ? String(hex).trim()
    : fallback;
  const n = parseInt(safe.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

function mixHex(hexA, hexB, t) {
  const a = parseHexRgb(hexA);
  const b = parseHexRgb(hexB);
  const k = Math.max(0, Math.min(1, t));
  const r = Math.round(a.r + (b.r - a.r) * k);
  const g = Math.round(a.g + (b.g - a.g) * k);
  const bl = Math.round(a.b + (b.b - a.b) * k);
  return `#${((1 << 24) + (r << 16) + (g << 8) + bl).toString(16).slice(1).toUpperCase()}`;
}

function buildDynamicPalette(baseColor, fallback = '#E11D48') {
  const main = /^#[0-9a-fA-F]{6}$/.test(String(baseColor || '').trim())
    ? String(baseColor).trim().toUpperCase()
    : fallback;
  return {
    main,
    bright: mixHex(main, '#FFFBEB', 0.52),
    core: mixHex(main, '#FFFFFF', 0.8),
    deep: mixHex(main, '#09040E', 0.62),
    smoke: mixHex(main, '#120818', 0.78),
  };
}

export const PIXI_MONSTER_HANDLERS = {
  // ท่าพื้นฐาน 1: กรงเล็บจู่โจมประชิด
  monster_strike(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1360);
    const pal = buildDynamicPalette(color, '#E11D48');
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const dx = hitPt.x - p1.x;
    const dy = hitPt.y - p1.y;
    const dist = Math.hypot(dx, dy);
    const rad = Math.atan2(dy, dx);

    if (dist > 12) {
      const nx = -dy / dist;
      const ny = dx / dist;
      const lungeG = new Graphics();
      lungeG.blendMode = 'add';
      fx.addChild(lungeG);

      fx.addUpdater((mt) => {
        lungeG.clear();
        if (mt > 340) return;
        const reach = easeOutExpo(Math.min(1, mt / 110));
        const alpha = mt < 130 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 130) / 210));
        const lanes = [
          { off: -11, hex: pal.main, w: 3.4 },
          { off: 0, hex: pal.bright, w: 8.2 },
          { off: 11, hex: pal.main, w: 3.4 },
        ];
        for (const l of lanes) {
          const sx = p1.x + nx * l.off;
          const sy = p1.y + ny * l.off;
          lungeG.moveTo(sx, sy).lineTo(sx + dx * reach, sy + dy * reach);
          lungeG.stroke({ width: l.w, color: hexToInt(l.hex), alpha, cap: 'round' });
        }
      });
    }

    const clawSp = new Sprite(getCurvedClawTexture(pal.main, pal.core));
    clawSp.anchor.set(0.5);
    clawSp.position.set(hitPt.x, hitPt.y);
    clawSp.width = 112;
    clawSp.height = 92;
    clawSp.rotation = rad - 0.58;
    clawSp.blendMode = 'add';
    fx.addSlash(clawSp, 35, 560, 0.65);

    const rendSp = new Sprite(getTaperedCutTexture(pal.bright, pal.core));
    rendSp.anchor.set(0.5);
    rendSp.position.set(hitPt.x, hitPt.y);
    rendSp.width = 104;
    rendSp.height = 26;
    rendSp.rotation = rad + 0.66;
    rendSp.blendMode = 'add';
    fx.addSlash(rendSp, 115, 480);

    fx.addGlowBurst(hitPt.x, hitPt.y, pal.main, 28, 152, 35, 500, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, pal.bright, 12, 66, 50, 540, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, pal.main, 8, 50, 115, 480, 0.85);

    fx.spawnParticles(hitPt.x, hitPt.y, 12, [pal.deep, pal.smoke, '#1F0910'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 86,
      delayBase: 35,
      sizeMin: 46,
      sizeMax: 86,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 26, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      speedMin: 95,
      speedMax: 270,
      delayBase: 40,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // ท่าพื้นฐาน 2: พลังทมิฬทำลายล้าง
  monster_blast(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1560);
    const pal = buildDynamicPalette(color, '#A855F7');
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const flightDur = 215;

    fx.addGlowBurst(p1.x, p1.y, pal.main, 22, 115, 0, 420, 0.9);
    fx.addShockwave(p1.x, p1.y, pal.bright, 10, 52, 0, 380, 0.88);
    fx.spawnParticles(p1.x, p1.y, 8, [pal.smoke, pal.deep], {
      kind: 'smoke',
      speedMin: 18,
      speedMax: 64,
      sizeMin: 38,
      sizeMax: 68,
    });

    const orb = new Container();
    orb.position.set(p1.x, p1.y);

    const orbAura = new Sprite(getOrbTexture(pal.main, pal.bright));
    orbAura.anchor.set(0.5);
    orbAura.width = 82;
    orbAura.height = 82;
    orbAura.blendMode = 'add';

    const voidCore = new Graphics();
    voidCore.circle(0, 0, 14).fill({ color: 0x09040e, alpha: 0.95 });
    voidCore.circle(0, 0, 15).stroke({ width: 3, color: hexToInt(pal.bright), alpha: 0.96 });

    const orbStar = new Sprite(getStarTexture(pal.core));
    orbStar.anchor.set(0.5);
    orbStar.width = 34;
    orbStar.height = 34;
    orbStar.blendMode = 'add';

    orb.addChild(orbAura, voidCore, orbStar);

    const beamTrailG = new Graphics();
    beamTrailG.blendMode = 'add';
    fx.addChild(beamTrailG, orb);

    fx.addUpdater((mt) => {
      beamTrailG.clear();
      if (mt <= flightDur) {
        const u = easeOutCubic(mt / flightDur);
        const cur = { x: p1.x + dx * u, y: p1.y + dy * u };
        orb.alpha = 1;
        orb.position.set(cur.x, cur.y);
        orb.scale.set(0.95 + Math.sin(mt * 0.055) * 0.14);
        orbStar.rotation = mt * 0.032;

        beamTrailG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
        beamTrailG.stroke({ width: 22, color: hexToInt(pal.deep), alpha: 0.56, cap: 'round' });
        beamTrailG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
        beamTrailG.stroke({ width: 9, color: hexToInt(pal.main), alpha: 0.9, cap: 'round' });

        const corruptPts = sampleJaggedPath(p1, cur, 6, 14);
        drawLayeredBolt(beamTrailG, corruptPts, {
          colorHex: pal.main,
          coreHex: pal.core,
          width: 6.5,
          alpha: 0.92,
        });
      } else {
        orb.alpha = 0;
        const after = mt - flightDur;
        if (after < 280) {
          const fade = 1 - after / 280;
          beamTrailG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamTrailG.stroke({ width: 14 * fade, color: hexToInt(pal.deep), alpha: fade * 0.5, cap: 'round' });
          beamTrailG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamTrailG.stroke({ width: 5 * fade, color: hexToInt(pal.bright), alpha: fade * 0.8, cap: 'round' });
        }
      }
    });

    fx.addGlowBurst(p2.x, p2.y, pal.bright, 32, 188, flightDur, 560, 0.96);
    fx.addGlowBurst(p2.x, p2.y, pal.main, 26, 168, flightDur + 35, 620, 0.88);
    fx.addShockwave(p2.x, p2.y, pal.main, 14, 92, flightDur, 640, 0.96);
    fx.addShockwave(p2.x, p2.y, pal.bright, 10, 74, flightDur + 65, 600, 0.9);
    fx.addShockwave(p2.x, p2.y, pal.core, 8, 52, flightDur + 125, 520, 0.82);

    fx.spawnParticles(p2.x, p2.y, 14, [pal.smoke, pal.deep], {
      kind: 'smoke',
      delayBase: flightDur,
      speedMin: 24,
      speedMax: 96,
      sizeMin: 56,
      sizeMax: 102,
    });
    fx.spawnParticles(p2.x, p2.y, 26, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: flightDur,
      speedMin: 100,
      speedMax: 280,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 14, [pal.main, pal.bright], {
      kind: 'shard',
      delayBase: flightDur + 20,
      speedMin: 75,
      speedMax: 215,
      sizeMin: 12,
      sizeMax: 22,
    });
  },

  // =========================================================================
  // หมวดเวทย์ (5 ท่า ปรับสี VFX ได้อิสระ)
  // =========================================================================

  // เวทย์ 1: เวทย์ฟื้นฟูเดี่ยว
  monster_magic_heal(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1450);
    const pal = buildDynamicPalette(color, '#4ADE80');
    const targetPt = hitPoints[0] || fxCenter || fxOrigin;

    const pillar = new Sprite(getBeamPillarTexture(pal.main, pal.core));
    pillar.anchor.set(0.5, 0.88);
    pillar.position.set(targetPt.x, targetPt.y + 18);
    pillar.width = 76;
    pillar.height = 175;
    pillar.blendMode = 'add';
    pillar.alpha = 0;

    const ringG = new Graphics();
    ringG.blendMode = 'add';
    fx.addChild(pillar, ringG);

    fx.addUpdater((mt) => {
      ringG.clear();
      if (mt < 920) {
        const u = mt / 920;
        pillar.alpha = u < 0.25 ? (u / 0.25) * 0.78 : Math.max(0, 0.78 * (1 - (u - 0.25) / 0.75));
        pillar.scale.x = 0.85 + Math.sin(u * Math.PI) * 0.3;

        for (let i = 0; i < 3; i++) {
          const phase = (mt - i * 140) / 680;
          if (phase < 0 || phase > 1) continue;
          const ry = targetPt.y + 16 - easeOutCubic(phase) * 72;
          const rx = 24 + Math.sin(phase * Math.PI) * 14;
          const a = (1 - phase) * 0.9;
          ringG.ellipse(targetPt.x, ry, rx, rx * 0.36);
          ringG.stroke({ width: 2.6, color: hexToInt(i === 1 ? pal.core : pal.main), alpha: a });
        }
      } else {
        pillar.alpha = 0;
      }
    });

    fx.addGlowBurst(targetPt.x, targetPt.y, pal.main, 22, 138, 80, 620, 0.85);
    fx.addShockwave(targetPt.x, targetPt.y, pal.main, 12, 64, 120, 640, 0.9);
    fx.addShockwave(targetPt.x, targetPt.y, pal.core, 8, 48, 220, 560, 0.75);

    fx.spawnParticles(targetPt.x, targetPt.y + 10, 22, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      speedMin: 28,
      speedMax: 95,
      upDraft: 120,
      sizeMin: 12,
      sizeMax: 24,
      lifeMin: 560,
      lifeMax: 1120,
    });
  },

  // เวทย์ 2: ยิงลำแสงเส้นตรงแบบดุดัน
  monster_magic_beam(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#E11D48');
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const beamG = new Graphics();
    beamG.blendMode = 'add';

    const darkEdgeG = new Graphics();
    fx.addChild(darkEdgeG, beamG);

    fx.addGlowBurst(p1.x, p1.y, pal.main, 22, 128, 0, 520, 0.95);
    fx.addShockwave(p1.x, p1.y, pal.bright, 8, 56, 0, 420, 0.9);

    fx.addUpdater((mt) => {
      beamG.clear();
      darkEdgeG.clear();
      if (mt > 780) return;

      const reach = easeOutExpo(Math.min(1, mt / 115));
      const cur = { x: p1.x + dx * reach, y: p1.y + dy * reach };
      const pulse = 1 + Math.sin(mt * 0.085) * 0.16;
      const fade = mt < 340 ? 1 : Math.max(0, 1 - (mt - 340) / 440);

      // ขอบเงาดำเข้มให้ลำแสงดูโหดและคมชัด
      darkEdgeG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      darkEdgeG.stroke({ width: 34 * pulse * fade, color: 0x09040e, alpha: 0.72 * fade, cap: 'round' });

      beamG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      beamG.stroke({ width: 28 * pulse * fade, color: hexToInt(pal.deep), alpha: 0.7 * fade, cap: 'round' });
      beamG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      beamG.stroke({ width: 16 * pulse * fade, color: hexToInt(pal.main), alpha: 0.95 * fade, cap: 'round' });
      beamG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      beamG.stroke({ width: 6.5 * pulse * fade, color: hexToInt(pal.core), alpha: 0.98 * fade, cap: 'round' });

      if (fade > 0.18) {
        const bolt1 = sampleJaggedPath(p1, cur, 9, 16);
        drawLayeredBolt(beamG, bolt1, {
          colorHex: pal.bright,
          coreHex: '#FFFFFF',
          width: 4.5,
          alpha: fade * 0.92,
        });
        const bolt2 = sampleJaggedPath(p1, cur, 7, 22);
        drawLayeredBolt(beamG, bolt2, {
          colorHex: pal.main,
          coreHex: pal.core,
          width: 3.2,
          alpha: fade * 0.72,
        });
      }
    });

    const impactAt = 120;
    fx.addGlowBurst(p2.x, p2.y, pal.main, 36, 205, impactAt, 640, 0.98);
    fx.addShockwave(p2.x, p2.y, pal.main, 14, 98, impactAt, 620, 0.96);
    fx.addShockwave(p2.x, p2.y, pal.core, 8, 72, impactAt + 75, 540, 0.9);

    fx.spawnParticles(p2.x, p2.y, 12, [pal.smoke, pal.deep], {
      kind: 'smoke',
      delayBase: impactAt,
      speedMin: 28,
      speedMax: 98,
      sizeMin: 52,
      sizeMax: 96,
    });
    fx.spawnParticles(p2.x, p2.y, 30, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 115,
      speedMax: 310,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 16, [pal.main, pal.bright], {
      kind: 'shard',
      delayBase: impactAt + 20,
      speedMin: 85,
      speedMax: 230,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // เวทย์ 3: เวทระเบิดพื้นที่ 3×3
  monster_magic_blast3x3(fx, { fxOrigin, fxCenter, areaR = 96, color }) {
    fx.setDuration(1750);
    const pal = buildDynamicPalette(color, '#F97316');
    const c = fxCenter || fxOrigin;
    const blastR = Math.max(96, areaR);
    const detonateAt = 340;

    const ringG = new Graphics();
    ringG.blendMode = 'add';
    fx.addChild(ringG);

    const orb = new Sprite(getOrbTexture(pal.main, pal.core));
    orb.anchor.set(0.5);
    orb.position.set(fxOrigin.x, fxOrigin.y);
    orb.width = 74;
    orb.height = 74;
    orb.blendMode = 'add';
    fx.addChild(orb);

    fx.addUpdater((mt) => {
      ringG.clear();
      if (mt <= detonateAt) {
        const u = easeOutCubic(mt / detonateAt);
        const arcY = Math.sin(u * Math.PI) * -58;
        orb.alpha = 1;
        orb.position.set(
          fxOrigin.x + (c.x - fxOrigin.x) * u,
          fxOrigin.y + (c.y - fxOrigin.y) * u + arcY
        );
        orb.scale.set(0.8 + u * 0.55);

        // วงล็อกเป้าหมาย 3×3 กำลังอัดตัวก่อนระเบิด
        const shrinkR = blastR * (1.2 - u * 0.25);
        ringG.circle(c.x, c.y, shrinkR);
        ringG.stroke({ width: 3.2, color: hexToInt(pal.main), alpha: 0.35 + u * 0.55 });
        ringG.circle(c.x, c.y, shrinkR * 0.72);
        ringG.stroke({ width: 1.8, color: hexToInt(pal.core), alpha: 0.3 + u * 0.45 });
      } else {
        orb.alpha = 0;
        const after = mt - detonateAt;
        if (after < 460) {
          const fade = 1 - after / 460;
          ringG.circle(c.x, c.y, blastR * (0.9 + (1 - fade) * 0.22));
          ringG.fill({ color: hexToInt(pal.main), alpha: fade * 0.26 });
          ringG.stroke({ width: 4.5 * fade, color: hexToInt(pal.core), alpha: fade * 0.9 });
        }
      }
    });

    fx.addGlowBurst(c.x, c.y, pal.main, 42, blastR * 2.5, detonateAt, 760, 0.98);
    fx.addGlowBurst(c.x, c.y, pal.core, 24, blastR * 1.5, detonateAt + 35, 580, 0.92);
    fx.addShockwave(c.x, c.y, pal.main, 16, blastR * 1.18, detonateAt, 700, 0.98);
    fx.addShockwave(c.x, c.y, pal.bright, 12, blastR * 0.95, detonateAt + 75, 650, 0.92);
    fx.addShockwave(c.x, c.y, pal.core, 8, blastR * 0.72, detonateAt + 145, 560, 0.84);

    fx.spawnParticles(c.x, c.y, 18, [pal.smoke, pal.deep], {
      kind: 'smoke',
      delayBase: detonateAt,
      speedMin: 34,
      speedMax: 135,
      sizeMin: 58,
      sizeMax: 112,
    });
    fx.spawnParticles(c.x, c.y, 38, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: detonateAt,
      speedMin: 110,
      speedMax: 340,
      sizeMin: 14,
      sizeMax: 30,
    });
    fx.spawnParticles(c.x, c.y, 20, [pal.main, pal.bright], {
      kind: 'shard',
      delayBase: detonateAt + 20,
      speedMin: 95,
      speedMax: 265,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // เวทย์ 4: วาร์ปไปจุดหมายแล้วระเบิด 3×3
  monster_magic_warp_blast3x3(fx, { fxOrigin, fxDest, fxCenter, areaR = 96, color }) {
    fx.setDuration(1720);
    const pal = buildDynamicPalette(color, '#A855F7');
    const p1 = fxOrigin;
    const p2 = fxDest || fxCenter || fxOrigin;
    const blastR = Math.max(96, areaR);
    const warpHitAt = 270;

    // รอยแยกมิติจุดเริ่มต้น
    fx.addGlowBurst(p1.x, p1.y, pal.main, 22, 118, 0, 360, 0.9);
    fx.addShockwave(p1.x, p1.y, pal.bright, 56, 10, 0, 260, 0.92);
    fx.spawnParticles(p1.x, p1.y, 16, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      speedMin: 45,
      speedMax: 145,
      sizeMin: 12,
      sizeMax: 22,
    });

    const streakG = new Graphics();
    streakG.blendMode = 'add';
    fx.addChild(streakG);

    fx.addUpdater((mt) => {
      streakG.clear();
      if (mt > 540) return;
      const u = easeOutExpo(Math.min(1, mt / warpHitAt));
      const fade = mt < warpHitAt ? 1 : Math.max(0, 1 - (mt - warpHitAt) / 270);
      const cur = { x: p1.x + (p2.x - p1.x) * u, y: p1.y + (p2.y - p1.y) * u };

      streakG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      streakG.stroke({ width: 20 * fade, color: hexToInt(pal.deep), alpha: 0.65 * fade, cap: 'round' });
      streakG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      streakG.stroke({ width: 8 * fade, color: hexToInt(pal.core), alpha: 0.94 * fade, cap: 'round' });

      const bolt = sampleJaggedPath(p1, cur, 7, 15);
      drawLayeredBolt(streakG, bolt, {
        colorHex: pal.main,
        coreHex: pal.core,
        width: 4.5,
        alpha: fade * 0.9,
      });
    });

    // ระเบิด 3×3 รอบจุดที่วาร์ปลง
    fx.addGlowBurst(p2.x, p2.y, pal.main, 40, blastR * 2.45, warpHitAt, 760, 0.98);
    fx.addGlowBurst(p2.x, p2.y, pal.core, 22, blastR * 1.45, warpHitAt + 30, 560, 0.9);
    fx.addShockwave(p2.x, p2.y, pal.main, 16, blastR * 1.18, warpHitAt, 700, 0.98);
    fx.addShockwave(p2.x, p2.y, pal.bright, 10, blastR * 0.92, warpHitAt + 80, 620, 0.9);
    fx.addShockwave(p2.x, p2.y, pal.core, 8, blastR * 0.65, warpHitAt + 150, 540, 0.82);

    fx.spawnParticles(p2.x, p2.y, 16, [pal.smoke, pal.deep], {
      kind: 'smoke',
      delayBase: warpHitAt,
      speedMin: 35,
      speedMax: 135,
      sizeMin: 56,
      sizeMax: 108,
    });
    fx.spawnParticles(p2.x, p2.y, 36, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: warpHitAt,
      speedMin: 110,
      speedMax: 330,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 18, [pal.main, pal.bright], {
      kind: 'shard',
      delayBase: warpHitAt + 20,
      speedMin: 88,
      speedMax: 255,
      sizeMin: 14,
      sizeMax: 24,
    });
  },

  // เวทย์ 5: เวทย์ใหญ่ยิงลำแสงเส้นตรงกว้าง 3 ช่องสุดขอบแมพ
  monster_magic_mega_beam(fx, ctx) {
    const { fxOrigin, fxCenter, hitPoints = [], color } = ctx;
    const tileSize = ctx.ts || ctx.tileSize || 64;
    const widthFt = ctx.data?.widthFt || ctx.widthFt || 3;
    const endPt = ctx.fxDest || ctx.dest || fxCenter || hitPoints[0] || fxOrigin;
    fx.setDuration(2450);
    const pal = buildDynamicPalette(color, '#E11D48');

    const p1 = fxOrigin;
    const dx = endPt.x - p1.x;
    const dy = endPt.y - p1.y;
    const beamWidthPx = Math.max(120, Number(widthFt || 3) * tileSize * 0.84);
    const chargeEnd = 220;
    const holdEnd = 1380;
    const fadeEnd = 2150;

    const darkG = new Graphics();
    const beamG = new Graphics();
    beamG.blendMode = 'add';
    fx.addChild(darkG, beamG);

    fx.addGlowBurst(p1.x, p1.y, pal.main, 34, 240, 0, 920, 0.98);
    fx.addShockwave(p1.x, p1.y, pal.main, 14, 128, chargeEnd, 760, 0.96);
    fx.addShockwave(p1.x, p1.y, pal.core, 10, 96, chargeEnd + 90, 680, 0.9);

    fx.addUpdater((mt) => {
      darkG.clear();
      beamG.clear();
      if (mt > fadeEnd) return;

      if (mt < chargeEnd) {
        const u = mt / chargeEnd;
        const r = 74 * (1.2 - u * 0.75);
        beamG.circle(p1.x, p1.y, r);
        beamG.stroke({ width: 5, color: hexToInt(pal.main), alpha: 0.4 + u * 0.6 });
        beamG.circle(p1.x, p1.y, r * 0.55);
        beamG.fill({ color: hexToInt(pal.core), alpha: 0.3 + u * 0.6 });
        return;
      }

      const fireT = mt - chargeEnd;
      const reach = easeOutExpo(Math.min(1, fireT / 190));
      const cur = { x: p1.x + dx * reach, y: p1.y + dy * reach };
      const pulse = 1 + Math.sin(mt * 0.065) * 0.1;
      const fade =
        mt <= holdEnd
          ? 1
          : Math.max(0, 1 - (mt - holdEnd) / Math.max(1, fadeEnd - holdEnd));

      const wOuter = beamWidthPx * pulse * (0.45 + 0.55 * fade);
      const wMid = wOuter * 0.66;
      const wCore = wOuter * 0.28;

      darkG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      darkG.stroke({ width: wOuter * 1.12, color: 0x09040e, alpha: 0.62 * fade, cap: 'round' });

      beamG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      beamG.stroke({ width: wOuter, color: hexToInt(pal.deep), alpha: 0.68 * fade, cap: 'round' });
      beamG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      beamG.stroke({ width: wMid, color: hexToInt(pal.main), alpha: 0.94 * fade, cap: 'round' });
      beamG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
      beamG.stroke({ width: wCore, color: hexToInt(pal.core), alpha: 0.98 * fade, cap: 'round' });

      if (fade > 0.2) {
        const boltA = sampleJaggedPath(p1, cur, 12, beamWidthPx * 0.26);
        drawLayeredBolt(beamG, boltA, {
          colorHex: pal.bright,
          coreHex: '#FFFFFF',
          width: 6,
          alpha: fade * 0.88,
        });
        const boltB = sampleJaggedPath(p1, cur, 10, beamWidthPx * 0.34);
        drawLayeredBolt(beamG, boltB, {
          colorHex: pal.main,
          coreHex: pal.core,
          width: 4.5,
          alpha: fade * 0.72,
        });
      }
    });

    const targetsToBlast = hitPoints.length > 0 ? hitPoints : [endPt];
    targetsToBlast.forEach((pt, idx) => {
      const delay = chargeEnd + 160 + idx * 45;
      fx.addGlowBurst(pt.x, pt.y, pal.main, 34, 195, delay, 700, 0.96);
      fx.addShockwave(pt.x, pt.y, pal.bright, 14, 96, delay, 650, 0.94);
      fx.spawnParticles(pt.x, pt.y, 24, [pal.main, pal.bright, pal.core], {
        kind: 'spark',
        delayBase: delay,
        speedMin: 110,
        speedMax: 320,
        sizeMin: 14,
        sizeMax: 28,
      });
    });
  },

  // =========================================================================
  // หมวดกายภาพ (3 ท่า ปรับสี VFX ได้อิสระ)
  // =========================================================================

  // กายภาพ 1: โจมตีต่อเนื่อง 2 ที
  monster_phys_double_hit(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#FB7185');
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const rad = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);

    // จังหวะที่ 1 ฟาดขวา->ซ้าย
    const slash1 = new Sprite(getCurvedClawTexture(pal.main, pal.core));
    slash1.anchor.set(0.5);
    slash1.position.set(hitPt.x, hitPt.y);
    slash1.width = 116;
    slash1.height = 94;
    slash1.rotation = rad - 0.65;
    slash1.blendMode = 'add';
    fx.addSlash(slash1, 25, 420, 0.62);

    fx.addGlowBurst(hitPt.x, hitPt.y, pal.main, 22, 136, 30, 380, 0.92);
    fx.addShockwave(hitPt.x, hitPt.y, pal.bright, 10, 62, 40, 420, 0.9);
    fx.spawnParticles(hitPt.x, hitPt.y, 18, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 35,
      speedMin: 90,
      speedMax: 250,
      sizeMin: 12,
      sizeMax: 24,
    });

    // จังหวะที่ 2 ไขว้ฉีกซ้ำแรงกว่าเดิม
    const slash2 = new Sprite(getCurvedClawTexture(pal.bright, '#FFFFFF'));
    slash2.anchor.set(0.5);
    slash2.position.set(hitPt.x, hitPt.y);
    slash2.width = 128;
    slash2.height = 104;
    slash2.rotation = rad + 0.72;
    slash2.scale.y = -1;
    slash2.blendMode = 'add';
    fx.addSlash(slash2, 240, 520, 0.65);

    const cutCross = new Sprite(getTaperedCutTexture(pal.main, pal.core));
    cutCross.anchor.set(0.5);
    cutCross.position.set(hitPt.x, hitPt.y);
    cutCross.width = 122;
    cutCross.height = 30;
    cutCross.rotation = rad - 0.12;
    cutCross.blendMode = 'add';
    fx.addSlash(cutCross, 260, 460);

    fx.addGlowBurst(hitPt.x, hitPt.y, pal.bright, 28, 168, 245, 520, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, pal.main, 12, 80, 255, 540, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, pal.core, 8, 56, 310, 460, 0.85);
    fx.spawnParticles(hitPt.x, hitPt.y, 26, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 250,
      speedMin: 110,
      speedMax: 290,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // กายภาพ 2: อยู่ไกลพุ่งประชิดเข้าโจมตี
  monster_phys_dash_strike(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#F97316');
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const dx = hitPt.x - p1.x;
    const dy = hitPt.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const rad = Math.atan2(dy, dx);
    const nx = -dy / dist;
    const ny = dx / dist;
    const dashDur = 210;

    // แรงถีบจุดเริ่มต้น
    fx.addShockwave(p1.x, p1.y, pal.main, 10, 62, 0, 380, 0.9);
    fx.spawnParticles(p1.x, p1.y, 12, [pal.smoke, pal.deep], {
      kind: 'smoke',
      speedMin: 26,
      speedMax: 92,
      sizeMin: 42,
      sizeMax: 78,
    });

    const dashG = new Graphics();
    dashG.blendMode = 'add';
    fx.addChild(dashG);

    fx.addUpdater((mt) => {
      dashG.clear();
      if (mt > 540) return;
      const reach = easeOutExpo(Math.min(1, mt / dashDur));
      const fade = mt < dashDur ? 1 : Math.max(0, 1 - (mt - dashDur) / 330);
      const lanes = [
        { off: -16, hex: pal.deep, w: 5 },
        { off: -7, hex: pal.main, w: 7 },
        { off: 0, hex: pal.core, w: 11 },
        { off: 7, hex: pal.main, w: 7 },
        { off: 16, hex: pal.deep, w: 5 },
      ];
      for (const l of lanes) {
        const sx = p1.x + nx * l.off;
        const sy = p1.y + ny * l.off;
        dashG.moveTo(sx, sy).lineTo(sx + dx * reach, sy + dy * reach);
        dashG.stroke({ width: l.w * fade, color: hexToInt(l.hex), alpha: 0.92 * fade, cap: 'round' });
      }
    });

    // ฟาดประชิดปลายทาง
    const impactSlash = new Sprite(getTaperedCutTexture(pal.main, pal.core));
    impactSlash.anchor.set(0.5);
    impactSlash.position.set(hitPt.x, hitPt.y);
    impactSlash.width = 136;
    impactSlash.height = 36;
    impactSlash.rotation = rad;
    impactSlash.blendMode = 'add';
    fx.addSlash(impactSlash, dashDur - 15, 520, 0.65);

    const clawSp = new Sprite(getCurvedClawTexture(pal.bright, '#FFFFFF'));
    clawSp.anchor.set(0.5);
    clawSp.position.set(hitPt.x, hitPt.y);
    clawSp.width = 120;
    clawSp.height = 98;
    clawSp.rotation = rad - 0.48;
    clawSp.blendMode = 'add';
    fx.addSlash(clawSp, dashDur + 20, 540, 0.68);

    fx.addGlowBurst(hitPt.x, hitPt.y, pal.main, 30, 185, dashDur, 560, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, pal.main, 12, 86, dashDur, 580, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, pal.core, 8, 60, dashDur + 70, 500, 0.86);
    fx.spawnParticles(hitPt.x, hitPt.y, 28, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: dashDur,
      speedMin: 115,
      speedMax: 300,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // กายภาพ 3: ฟันกวาดด้านหน้าพื้นที่ 2×2
  monster_phys_cleave2x2(fx, { fxOrigin, fxCenter, hitPoints = [], color, ts, tileSize }) {
    const cellPx = ts || tileSize || 64;
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#FACC15');
    const c = fxCenter || hitPoints[0] || fxOrigin;
    const rad = Math.atan2(c.y - fxOrigin.y, c.x - fxOrigin.x);
    const cleaveSize = Math.max(138, cellPx * 2.25);

    const crescent = new Sprite(getCrescentTexture(pal.main, pal.core));
    crescent.anchor.set(0.5);
    crescent.position.set(c.x, c.y);
    crescent.width = cleaveSize;
    crescent.height = cleaveSize * 0.82;
    crescent.rotation = rad;
    crescent.blendMode = 'add';
    fx.addSlash(crescent, 40, 580, 0.58);

    const clawSweep = new Sprite(getCurvedClawTexture(pal.bright, '#FFFFFF'));
    clawSweep.anchor.set(0.5);
    clawSweep.position.set(c.x, c.y);
    clawSweep.width = cleaveSize * 0.95;
    clawSweep.height = cleaveSize * 0.72;
    clawSweep.rotation = rad - 0.35;
    clawSweep.blendMode = 'add';
    fx.addSlash(clawSweep, 105, 520, 0.65);

    // เส้นคลื่นฟาดวงกว้าง 2×2
    const arcG = new Graphics();
    arcG.blendMode = 'add';
    fx.addChild(arcG);

    fx.addUpdater((mt) => {
      arcG.clear();
      if (mt > 540) return;
      const u = easeOutExpo(Math.min(1, mt / 200));
      const fade = mt < 200 ? 0.95 : Math.max(0, 0.95 * (1 - (mt - 200) / 340));
      const r = cellPx * (0.7 + u * 0.65);
      const startA = rad - 1.15;
      const endA = rad - 1.15 + 2.3 * u;
      arcG.arc(fxOrigin.x, fxOrigin.y, r, startA, endA);
      arcG.stroke({ width: 16 * fade, color: hexToInt(pal.main), alpha: fade * 0.8, cap: 'round' });
      arcG.arc(fxOrigin.x, fxOrigin.y, r, startA, endA);
      arcG.stroke({ width: 6 * fade, color: hexToInt(pal.core), alpha: fade, cap: 'round' });
    });

    fx.addGlowBurst(c.x, c.y, pal.main, 34, cleaveSize * 1.35, 65, 580, 0.96);
    fx.addShockwave(c.x, c.y, pal.main, 14, cellPx * 1.25, 75, 600, 0.95);
    fx.addShockwave(c.x, c.y, pal.core, 10, cellPx * 0.95, 135, 520, 0.85);

    fx.spawnParticles(c.x, c.y, 12, [pal.smoke, pal.deep], {
      kind: 'smoke',
      delayBase: 70,
      speedMin: 28,
      speedMax: 105,
      sizeMin: 50,
      sizeMax: 92,
    });
    fx.spawnParticles(c.x, c.y, 32, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 75,
      speedMin: 105,
      speedMax: 300,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // เวทย์ 6: คำสาปชิ่งวิญญาณ (Plague Chain)
  monster_magic_plague_chain(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#4ADE80');
    const pts = hitPoints.length > 0 ? hitPoints : [fxCenter];
    const nodes = [fxOrigin, ...pts];

    const boltG = new Graphics();
    boltG.blendMode = 'add';
    fx.addChild(boltG);
    let lastRegen = -999;
    let segPaths = [];

    fx.addUpdater((mt) => {
      boltG.clear();
      if (mt > 920) return;
      if (mt - lastRegen > 68) {
        lastRegen = mt;
        segPaths = [];
        for (let i = 0; i < nodes.length - 1; i++) {
          segPaths.push(sampleJaggedPath(nodes[i], nodes[i + 1], 8, 16));
        }
      }
      for (let i = 0; i < segPaths.length; i++) {
        const startAt = i * 115;
        if (mt < startAt) continue;
        const localT = mt - startAt;
        const fade = localT < 260 ? 1 : Math.max(0, 1 - (localT - 260) / 420);
        if (fade <= 0) continue;
        drawLayeredBolt(boltG, segPaths[i], {
          outerColor: hexToInt(pal.main),
          midColor: hexToInt(pal.bright),
          coreColor: hexToInt(pal.core),
          outerWidth: 12 * fade,
          midWidth: 6 * fade,
          coreWidth: 2.5 * fade,
          alpha: fade,
        });
      }
    });

    pts.forEach((pt, idx) => {
      const delay = 100 + idx * 125;
      fx.addGlowBurst(pt.x, pt.y, pal.main, 22, 134, delay, 520, 0.94);
      fx.addShockwave(pt.x, pt.y, pal.bright, 10, 62, delay + 20, 520, 0.9);
      fx.spawnParticles(pt.x, pt.y, 14, [pal.main, pal.bright, pal.core], {
        kind: 'spark',
        delayBase: delay,
        speedMin: 60,
        speedMax: 185,
        sizeMin: 12,
        sizeMax: 24,
      });
      fx.spawnParticles(pt.x, pt.y, 6, [pal.deep, pal.smoke], {
        kind: 'smoke',
        delayBase: delay + 20,
        speedMin: 18,
        speedMax: 64,
        sizeMin: 36,
        sizeMax: 68,
      });
    });
  },

  // เวทย์ 7: อาณาเขตต้องสาป (Blight Zone 3×3)
  monster_magic_blight_zone(fx, { fxCenter, areaR = 96, color }) {
    fx.setDuration(1680);
    const pal = buildDynamicPalette(color, '#4ADE80');
    const c = fxCenter;
    const r = Math.max(76, areaR);

    const ringG = new Graphics();
    ringG.blendMode = 'add';
    fx.addChild(ringG);
    fx.addUpdater((mt) => {
      ringG.clear();
      const p = Math.min(1, mt / 1450);
      const expand = easeOutExpo(Math.min(1, mt / 360));
      const fade = p < 0.7 ? 1 : Math.max(0, (1 - p) / 0.3);
      const curR = r * expand;
      ringG.circle(c.x, c.y, curR).fill({ color: hexToInt(pal.deep), alpha: fade * 0.32 });
      ringG.circle(c.x, c.y, curR).stroke({ width: 5, color: hexToInt(pal.main), alpha: fade * 0.85 });
      ringG.circle(c.x, c.y, curR * 0.72).stroke({ width: 2.5, color: hexToInt(pal.bright), alpha: fade * 0.72 });
    });

    fx.addGlowBurst(c.x, c.y, pal.main, 32, r * 2.2, 40, 740, 0.9);
    fx.addShockwave(c.x, c.y, pal.main, 16, r * 1.12, 30, 720, 0.94);
    fx.addShockwave(c.x, c.y, pal.bright, 12, r * 0.88, 190, 680, 0.84);
    fx.spawnParticles(c.x, c.y, 18, [pal.deep, pal.smoke, pal.main], {
      kind: 'smoke',
      delayBase: 60,
      speedMin: 22,
      speedMax: 92,
      sizeMin: 48,
      sizeMax: 94,
    });
    fx.spawnParticles(c.x, c.y, 26, [pal.main, pal.bright, pal.core], {
      kind: 'star',
      delayBase: 90,
      speedMin: 48,
      speedMax: 165,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // เวทย์ 8: มนต์สูบชีวา (Soul Siphon — เส้นดูดพลังย้อนกลับเข้าตัวผู้ร่าย)
  monster_magic_soul_siphon(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#EC4899');
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;

    const tetherG = new Graphics();
    tetherG.blendMode = 'add';
    fx.addChild(tetherG);

    const orbs = [];
    for (let i = 0; i < 6; i++) {
      const orb = new Sprite(getOrbTexture(i % 2 === 0 ? pal.main : pal.bright));
      orb.anchor.set(0.5);
      orb.width = 24;
      orb.height = 24;
      orb.blendMode = 'add';
      orb.alpha = 0;
      fx.addChild(orb);
      orbs.push({ node: orb, delay: 110 + i * 95, sway: (i % 2 === 0 ? 1 : -1) * (16 + i * 3) });
    }

    const dx = p1.x - p2.x;
    const dy = p1.y - p2.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / dist;
    const ny = dx / dist;

    fx.addUpdater((mt) => {
      tetherG.clear();
      if (mt < 1020) {
        const fade = mt < 180 ? mt / 180 : mt > 760 ? Math.max(0, (1020 - mt) / 260) : 1;
        const pts = sampleJaggedPath(p2, p1, 10, 10);
        drawLayeredBolt(tetherG, pts, {
          outerColor: hexToInt(pal.main),
          midColor: hexToInt(pal.bright),
          coreColor: hexToInt(pal.core),
          outerWidth: 10 * fade,
          midWidth: 5 * fade,
          coreWidth: 2 * fade,
          alpha: fade * 0.9,
        });
      }
      for (const o of orbs) {
        const lt = mt - o.delay;
        if (lt < 0 || lt > 520) {
          o.node.alpha = 0;
          continue;
        }
        const u = easeOutCubic(lt / 520);
        const arc = Math.sin(u * Math.PI) * o.sway;
        o.node.position.set(p2.x + dx * u + nx * arc, p2.y + dy * u + ny * arc);
        o.node.alpha = Math.sin(u * Math.PI) * 0.96;
      }
    });

    fx.addGlowBurst(p2.x, p2.y, pal.main, 26, 148, 80, 560, 0.95);
    fx.addShockwave(p2.x, p2.y, pal.bright, 12, 68, 90, 520, 0.9);
    fx.addGlowBurst(p1.x, p1.y, '#6EE7B7', 22, 128, 420, 620, 0.9);
    fx.addShockwave(p1.x, p1.y, '#6EE7B7', 10, 56, 460, 540, 0.86);
    fx.spawnParticles(p2.x, p2.y, 18, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 90,
      speedMin: 65,
      speedMax: 195,
    });
  },

  // กายภาพ 4: ศรพิฆาตระยะไกล (Piercing Shot)
  monster_phys_piercing_shot(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1240);
    const pal = buildDynamicPalette(color, '#94A3B8');
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const rad = Math.atan2(dy, dx);

    const arrowG = new Graphics();
    arrowG.blendMode = 'add';
    fx.addChild(arrowG);
    const lanceSp = new Sprite(getTaperedCutTexture(pal.bright, pal.core));
    lanceSp.anchor.set(0.5);
    lanceSp.width = 92;
    lanceSp.height = 16;
    lanceSp.rotation = rad;
    lanceSp.blendMode = 'add';
    lanceSp.alpha = 0;
    fx.addChild(lanceSp);

    fx.addUpdater((mt) => {
      arrowG.clear();
      if (mt <= 210) {
        const u = easeOutCubic(Math.min(1, mt / 170));
        const cx = p1.x + dx * u;
        const cy = p1.y + dy * u;
        const tailU = Math.max(0, u - 0.34);
        arrowG.moveTo(p1.x + dx * tailU, p1.y + dy * tailU).lineTo(cx, cy);
        arrowG.stroke({ width: 7, color: hexToInt(pal.main), alpha: 0.85, cap: 'round' });
        arrowG.moveTo(p1.x + dx * tailU, p1.y + dy * tailU).lineTo(cx, cy);
        arrowG.stroke({ width: 2.8, color: hexToInt(pal.core), alpha: 1, cap: 'round' });
        lanceSp.position.set(cx, cy);
        lanceSp.alpha = 1;
      } else {
        lanceSp.alpha = Math.max(0, 1 - (mt - 210) / 140);
      }
    });

    fx.addGlowBurst(p2.x, p2.y, pal.main, 22, 134, 155, 420, 0.95);
    fx.addShockwave(p2.x, p2.y, pal.bright, 10, 58, 160, 440, 0.92);
    fx.spawnParticles(p2.x, p2.y, 24, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 160,
      speedMin: 110,
      speedMax: 290,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // กายภาพ 5: โซ่กระชากเหยื่อ (Snaring Hook)
  monster_phys_snaring_hook(fx, { fxOrigin, fxCenter, hitPoints = [], color }) {
    fx.setDuration(1380);
    const pal = buildDynamicPalette(color, '#F97316');
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const rad = Math.atan2(dy, dx);

    const chainG = new Graphics();
    chainG.blendMode = 'add';
    fx.addChild(chainG);

    fx.addUpdater((mt) => {
      chainG.clear();
      if (mt > 660) return;
      let tipX = p2.x;
      let tipY = p2.y;
      let alpha = 0.96;
      if (mt < 160) {
        const u = easeOutExpo(mt / 160);
        tipX = p1.x + dx * u;
        tipY = p1.y + dy * u;
      } else if (mt > 340) {
        const pullU = easeOutCubic(Math.min(1, (mt - 340) / 320));
        tipX = p2.x - dx * pullU * 0.78;
        tipY = p2.y - dy * pullU * 0.78;
        alpha = Math.max(0, 1 - pullU * 0.9);
      }
      const pts = sampleJaggedPath(p1, { x: tipX, y: tipY }, 9, mt < 260 ? 5 : 2);
      drawLayeredBolt(chainG, pts, {
        outerColor: hexToInt(pal.main),
        midColor: hexToInt(pal.bright),
        coreColor: hexToInt(pal.core),
        outerWidth: 9,
        midWidth: 4.5,
        coreWidth: 2,
        alpha,
      });
    });

    const hookSp = new Sprite(getCrescentTexture(pal.main, pal.core, 160));
    hookSp.anchor.set(0.5);
    hookSp.position.set(p2.x, p2.y);
    hookSp.width = 96;
    hookSp.height = 96;
    hookSp.rotation = rad;
    hookSp.blendMode = 'add';
    fx.addSlash(hookSp, 155, 420, 0.5);

    fx.addGlowBurst(p2.x, p2.y, pal.main, 22, 132, 155, 460, 0.94);
    fx.addShockwave(p2.x, p2.y, pal.bright, 10, 62, 165, 480, 0.9);
    fx.spawnParticles(p2.x, p2.y, 22, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 160,
      speedMin: 85,
      speedMax: 245,
    });
  },

  // กายภาพ 6: กระทืบปฐพีสั่นสะเทือน (Earthshaker Slam)
  monster_phys_earthshaker(fx, { fxOrigin, areaR = 112, color }) {
    fx.setDuration(1560);
    const pal = buildDynamicPalette(color, '#FACC15');
    const c = fxOrigin;
    const r = Math.max(92, areaR);

    const crackG = new Graphics();
    crackG.blendMode = 'add';
    fx.addChild(crackG);
    const crackPaths = [];
    for (let i = 0; i < 8; i++) {
      const ang = (i / 8) * Math.PI * 2 + 0.18;
      crackPaths.push(
        sampleJaggedPath(c, { x: c.x + Math.cos(ang) * r, y: c.y + Math.sin(ang) * r }, 6, 10)
      );
    }

    fx.addUpdater((mt) => {
      crackG.clear();
      if (mt < 60 || mt > 980) return;
      const fade = mt < 340 ? 1 : Math.max(0, 1 - (mt - 340) / 640);
      for (const pts of crackPaths) {
        drawLayeredBolt(crackG, pts, {
          outerColor: hexToInt(pal.main),
          midColor: hexToInt(pal.bright),
          coreColor: hexToInt(pal.core),
          outerWidth: 8 * fade,
          midWidth: 4 * fade,
          coreWidth: 1.8 * fade,
          alpha: fade,
        });
      }
    });

    fx.addGlowBurst(c.x, c.y, pal.main, 34, r * 2.1, 45, 580, 0.96);
    fx.addShockwave(c.x, c.y, pal.main, 16, r * 1.15, 50, 620, 0.96);
    fx.addShockwave(c.x, c.y, pal.core, 12, r * 0.92, 130, 560, 0.88);
    fx.spawnParticles(c.x, c.y, 18, [pal.deep, pal.smoke, "#292524"], {
      kind: 'smoke',
      delayBase: 55,
      speedMin: 35,
      speedMax: 130,
      sizeMin: 52,
      sizeMax: 98,
    });
    fx.spawnParticles(c.x, c.y, 32, [pal.main, pal.bright, pal.core], {
      kind: 'spark',
      delayBase: 60,
      speedMin: 110,
      speedMax: 310,
    });
  },

  // ยุทธวิธี 1: เสียงคำรามสะท้านขวัญ (Dread Howl)
  monster_tact_dread_howl(fx, { fxOrigin, areaR = 148, color }) {
    fx.setDuration(1520);
    const pal = buildDynamicPalette(color, '#C084FC');
    const c = fxOrigin;
    const r = Math.max(115, areaR);

    fx.addGlowBurst(c.x, c.y, pal.main, 26, r * 1.8, 30, 640, 0.9);
    fx.addShockwave(c.x, c.y, pal.main, 14, r * 1.08, 20, 620, 0.95);
    fx.addShockwave(c.x, c.y, pal.bright, 14, r * 1.16, 190, 640, 0.9);
    fx.addShockwave(c.x, c.y, pal.core, 12, r * 1.22, 360, 660, 0.84);
    fx.spawnParticles(c.x, c.y, 16, [pal.deep, pal.smoke], {
      kind: 'smoke',
      delayBase: 40,
      speedMin: 45,
      speedMax: 155,
      sizeMin: 46,
      sizeMax: 90,
    });
    fx.spawnParticles(c.x, c.y, 24, [pal.main, pal.bright, pal.core], {
      kind: 'star',
      delayBase: 70,
      speedMin: 80,
      speedMax: 240,
    });
  },

  // ยุทธวิธี 2: เกราะอสูร (Abyssal Ward)
  monster_tact_abyssal_ward(fx, { fxOrigin, color }) {
    fx.setDuration(1420);
    const pal = buildDynamicPalette(color, '#38BDF8');
    const c = fxOrigin;
    const hexG = new Graphics();
    hexG.blendMode = 'add';
    fx.addChild(hexG);

    fx.addUpdater((mt) => {
      hexG.clear();
      if (mt > 1180) return;
      const p = mt / 1180;
      const scale = 0.65 + easeOutExpo(Math.min(1, mt / 320)) * 0.4;
      const fade = p < 0.65 ? 1 : Math.max(0, (1 - p) / 0.35);
      const r = 46 * scale;
      const rot = mt * 0.0018;
      for (let i = 0; i <= 6; i++) {
        const a = rot + (i / 6) * Math.PI * 2;
        const px = c.x + Math.cos(a) * r;
        const py = c.y + Math.sin(a) * r;
        if (i === 0) hexG.moveTo(px, py);
        else hexG.lineTo(px, py);
      }
      hexG.stroke({ width: 5, color: hexToInt(pal.main), alpha: fade * 0.92 });
      hexG.circle(c.x, c.y, r * 0.82).stroke({ width: 2.2, color: hexToInt(pal.core), alpha: fade * 0.78 });
    });

    fx.addGlowBurst(c.x, c.y, pal.main, 22, 134, 40, 620, 0.92);
    fx.addShockwave(c.x, c.y, pal.bright, 12, 68, 60, 560, 0.92);
    fx.addShockwave(c.x, c.y, pal.core, 10, 54, 180, 520, 0.85);
    fx.spawnParticles(c.x, c.y, 18, [pal.main, pal.bright, pal.core], {
      kind: 'star',
      delayBase: 70,
      speedMin: 40,
      speedMax: 135,
    });
  },

  // ยุทธวิธี 3: ม่านเงาพรางตัว (Shadow Prowl)
  monster_tact_shadow_prowl(fx, { fxOrigin, color }) {
    fx.setDuration(1360);
    const pal = buildDynamicPalette(color, '#6366F1');
    const c = fxOrigin;
    const veilSp = new Sprite(getCrescentTexture(pal.main, pal.bright, 200));
    veilSp.anchor.set(0.5);
    veilSp.position.set(c.x, c.y);
    veilSp.width = 112;
    veilSp.height = 112;
    veilSp.blendMode = 'add';
    fx.addSlash(veilSp, 30, 520, 2.2);

    fx.addGlowBurst(c.x, c.y, pal.main, 20, 118, 20, 520, 0.82);
    fx.addShockwave(c.x, c.y, pal.main, 12, 66, 30, 540, 0.84);
    fx.spawnParticles(c.x, c.y, 18, [pal.deep, pal.smoke, "#0F172A"], {
      kind: 'smoke',
      delayBase: 20,
      speedMin: 18,
      speedMax: 84,
      sizeMin: 46,
      sizeMax: 92,
    });
    fx.spawnParticles(c.x, c.y, 16, [pal.main, pal.bright], {
      kind: 'star',
      delayBase: 60,
      speedMin: 35,
      speedMax: 120,
    });
  },
};

export function runPixiFallbackVfx(fx, { fxCenter, areaR, color }) {
  fx.setDuration(1280);
  fx.addGlowBurst(fxCenter.x, fxCenter.y, color || '#F2C679', 24, 142, 0, 520, 0.88);
  fx.addShockwave(fxCenter.x, fxCenter.y, color || '#F2C679', 12, Math.max(64, areaR), 0, 760, 0.92);
  fx.spawnParticles(fxCenter.x, fxCenter.y, 20, [color || '#F2C679', '#FFFBEB'], {
    kind: 'spark',
    speedMin: 75,
    speedMax: 215,
  });
}
