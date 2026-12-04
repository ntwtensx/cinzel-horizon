import { Container, Graphics, Sprite, Text } from 'pixi.js';
import {
  drawStrokePath,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getBeamPillarTexture,
  getGlowTexture,
  getStarTexture,
  hexToInt,
  rand,
  sampleSpiralPath,
} from './pixiPrimitives.js';
import {
  DEMIAN_COLORS,
  GLASS_JEWEL_PALETTE,
  OPERA_PALETTE,
  getGoldenClefTexture,
  getOperaHarpTexture,
  getOperaStageBackdropTexture,
  getOperaStarFlareTexture,
  getRoyalCrownTexture,
  getStageConfettiTexture,
  getVelvetCrescentTexture,
  getWinePetalTexture,
} from './pixiDemianTextures.js';

const {
  STAGE_BLACK,
  VELVET_PLUM,
  WINE_DEEP,
  WINE_RED,
  ROSE_CRIMSON,
  ROSE_PINK,
  GOLD,
  GOLD_BRIGHT,
  AMBER,
  EMERALD,
  MINT,
  VIOLET,
  CYAN,
  IVORY,
} = DEMIAN_COLORS;

function addWaveStack(fx, x, y, specs) {
  for (const [hex, r0, r1, delay, dur, peak] of specs) {
    fx.addShockwave(x, y, hex, r0, r1, delay, dur, peak);
  }
}

function addOperaBackdrop(fx, x, y, maxDiameter, { delay = 0, dur = 1850, peak = 0.84, variant = 'finale', rotSpeed = 0.14 } = {}) {
  const sp = new Sprite(getOperaStageBackdropTexture(variant));
  sp.anchor.set(0.5);
  sp.position.set(x, y);
  sp.alpha = 0;
  sp.blendMode = 'normal';
  fx.addChild(sp);

  fx.addUpdater((mt) => {
    const lt = mt - delay;
    if (lt < 0 || lt > dur) {
      sp.alpha = 0;
      return;
    }
    const p = lt / dur;
    const sz = maxDiameter * (0.28 + easeOutExpo(Math.min(1, p / 0.2)) * 0.72);
    sp.width = sp.height = sz;
    sp.rotation = (lt / 1000) * rotSpeed;
    sp.alpha = (p < 0.14 ? p / 0.14 : p < 0.76 ? 1 : Math.max(0, 1 - (p - 0.76) / 0.24)) * peak;
  });

  return sp;
}

export const PIXI_DEMIAN_HANDLERS = {
  // ==================== 1. คอร์ดพิณเชือดเฉือน (Vicious Chord) — พิณทองคำโอเปร่า + คลื่นเสียงแกนไวน์แดงคมกริบ ====================
  vicious_chord(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1980);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const dist = Math.hypot(dx, dy) || 1;
    const rad = Math.atan2(dy, dx);
    const nx = -dy / dist;
    const ny = dx / dist;

    const launchAt = 260;
    const impactAt = 620; // ตรง impactMs = 620ms
    const flightDur = impactAt - launchAt;

    addOperaBackdrop(fx, p2.x, p2.y, 178, { delay: impactAt - 80, dur: 1360, peak: 0.78, variant: 'valor', rotSpeed: 0.18 });
    fx.addGlowBurst(p1.x, p1.y, GOLD, 20, 114, 0, 500, 0.84);
    fx.addShockwave(p1.x, p1.y, GOLD, 10, 56, launchAt, 360, 0.86);

    // 1. โครงพิณทองคำโอเปร่า + สายพิณ 5 สายสั่นสดตอนดีด (0-560ms)
    const harpWrap = new Container();
    harpWrap.position.set(p1.x, p1.y);
    harpWrap.rotation = rad;
    harpWrap.alpha = 0;

    const harpSp = new Sprite(getOperaHarpTexture());
    harpSp.anchor.set(0.5);
    harpSp.width = 76;
    harpSp.height = 92;
    harpSp.blendMode = 'normal';

    const harpStrG = new Graphics();
    harpStrG.blendMode = 'add';
    harpWrap.addChild(harpSp, harpStrG);

    // 2. หางริบบิ้นคลื่นเสียงโค้งพริ้ว 3 เส้น
    const ribbonG = new Graphics();
    ribbonG.blendMode = 'add';

    // 3. คลื่นจันทร์เสี้ยว 3 ชั้นแกนสีไวน์แดงกำมะหยี่ขอบทอง-กุหลาบ (normal blend คมชัดไม่ขาวโพลน)
    const waveHead = new Container();
    waveHead.position.set(p1.x, p1.y);
    waveHead.rotation = rad;
    waveHead.alpha = 0;

    const crestSpecs = [
      { edge: VIOLET, core: VELVET_PLUM, rim: ROSE_CRIMSON, deg: 180, x: -8, w: 122, h: 138 },
      { edge: ROSE_CRIMSON, core: WINE_DEEP, rim: GOLD_BRIGHT, deg: 168, x: 2, w: 104, h: 116 },
      { edge: GOLD, core: WINE_RED, rim: IVORY, deg: 150, x: 11, w: 80, h: 90 },
    ];
    for (const cs of crestSpecs) {
      const sp = new Sprite(getVelvetCrescentTexture(cs.edge, cs.core, cs.rim, cs.deg));
      sp.anchor.set(0.5);
      sp.x = cs.x;
      sp.width = cs.w;
      sp.height = cs.h;
      sp.blendMode = 'normal';
      waveHead.addChild(sp);
    }

    const waveGlow = new Sprite(getGlowTexture(GOLD));
    waveGlow.anchor.set(0.5);
    waveGlow.x = 6;
    waveGlow.width = waveGlow.height = 84;
    waveGlow.alpha = 0.52;
    waveGlow.blendMode = 'add';
    waveHead.addChildAt(waveGlow, 0);

    fx.addChild(ribbonG, harpWrap, waveHead);

    // 4. โน้ตดนตรี 7 ตัวปลิวลากตามเส้นทางคลื่นเสียง
    const trailNotes = ['♪', '♫', '♯', '♬', '♪', '♫', '✦'].map((glyph, i) => {
      const ratio = 0.14 + (i / 6) * 0.78;
      const side = i % 2 === 0 ? 1 : -1;
      const lat = side * rand(16, 36);
      const basePos = { x: p1.x + dx * ratio + nx * lat, y: p1.y + dy * ratio + ny * lat };
      const palette = [GOLD, ROSE_CRIMSON, VIOLET, IVORY];
      const node = new Text({
        text: glyph,
        style: {
          fontFamily: 'Cinzel, Noto Sans Thai, serif',
          fontSize: Math.round(rand(16, 24)),
          fontWeight: 'bold',
          fill: palette[i % palette.length],
          stroke: { color: 0x09040d, width: 2.5 },
        },
      });
      node.anchor.set(0.5);
      node.position.set(basePos.x, basePos.y);
      node.alpha = 0;
      node.blendMode = 'add';
      fx.addChild(node);
      return { node, basePos, spawnAt: launchAt + Math.round(ratio * flightDur), driftX: nx * side * rand(10, 24), driftY: rand(-26, -46), phase: i * 1.1 };
    });

    const trailHistory = [];
    const ribbonLanes = [
      { lat: -22, amp: 13, freq: 0.025, hex: VIOLET, w: 4.8 },
      { lat: 0, amp: 11, freq: 0.032, hex: GOLD, w: 6.2 },
      { lat: 22, amp: 13, freq: 0.028, hex: ROSE_CRIMSON, w: 4.8 },
    ];
    const strColors = [ROSE_CRIMSON, GOLD, IVORY, GOLD, VIOLET];

    fx.addUpdater((mt) => {
      harpStrG.clear();
      if (mt < 560) {
        const hp = mt / 560;
        const hAlpha = hp < 0.14 ? hp / 0.14 : Math.max(0, 1 - (hp - 0.14) / 0.86);
        harpWrap.alpha = hAlpha;
        harpWrap.scale.set(0.62 + easeOutExpo(Math.min(1, hp / 0.24)) * 0.44);

        for (let i = 0; i < 5; i++) {
          const yOff = -24 + i * 12;
          const xEnd = 18 - Math.abs(i - 2) * 3.6;
          const vib = Math.sin(mt * 0.095 + i * 1.35) * 6.5 * (1 - hp);
          harpStrG.moveTo(-12, yOff).quadraticCurveTo(3, yOff + vib, xEnd, yOff);
          harpStrG.stroke({ width: 1.9, color: hexToInt(strColors[i]), alpha: hAlpha * 0.96 });
        }
      } else {
        harpWrap.alpha = 0;
      }

      ribbonG.clear();
      if (mt >= launchAt && mt <= impactAt + 420) {
        const ft = mt - launchAt;
        const u = easeOutCubic(Math.min(1, ft / flightDur));
        const overRun = ft > flightDur ? ((ft - flightDur) / 420) * 32 : 0;
        const curX = p1.x + dx * u + Math.cos(rad) * overRun;
        const curY = p1.y + dy * u + Math.sin(rad) * overRun;

        waveHead.position.set(curX, curY);
        waveHead.alpha = ft <= flightDur ? Math.min(1, ft / 55) : Math.max(0, 1 - (ft - flightDur) / 240);
        const sc = 0.62 + u * 0.6 + (ft > flightDur ? ((ft - flightDur) / 240) * 0.22 : 0);
        waveHead.scale.set(sc * 0.96, sc * 1.12);

        if (ft <= flightDur + 80) {
          trailHistory.push({ x: curX, y: curY });
          if (trailHistory.length > 15) trailHistory.shift();
        }

        const ribbonFade = ft <= flightDur ? 1 : Math.max(0, 1 - (ft - flightDur) / 380);
        if (trailHistory.length >= 3 && ribbonFade > 0.02) {
          const segCount = trailHistory.length - 1;
          for (const lane of ribbonLanes) {
            for (let i = 0; i < segCount; i++) {
              const frac = (i + 1) / segCount;
              const a = trailHistory[i];
              const b = trailHistory[i + 1];
              const wA = Math.sin(mt * lane.freq + i * 0.72) * lane.amp * (1 - frac * 0.35);
              const wB = Math.sin(mt * lane.freq + (i + 1) * 0.72) * lane.amp * (1 - frac * 0.35);
              ribbonG
                .moveTo(a.x + nx * (lane.lat * frac + wA), a.y + ny * (lane.lat * frac + wA))
                .lineTo(b.x + nx * (lane.lat * frac + wB), b.y + ny * (lane.lat * frac + wB));
              ribbonG.stroke({ width: Math.max(1.2, lane.w * frac), color: hexToInt(lane.hex), alpha: frac * frac * 0.82 * ribbonFade, cap: 'round' });
            }
          }
        }
      } else {
        waveHead.alpha = 0;
      }

      for (const tn of trailNotes) {
        const lt = mt - tn.spawnAt;
        if (lt < 0 || lt > 860) { tn.node.alpha = 0; continue; }
        const p = lt / 860;
        tn.node.position.set(tn.basePos.x + tn.driftX * p + Math.sin(p * 6 + tn.phase) * 7, tn.basePos.y + tn.driftY * p);
        tn.node.alpha = p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.35) * 0.94;
      }
    });

    // จังหวะปะทะ (620ms): คลื่นเสียงแกนไวน์แดงผ่าสะท้อน 2 ชั้น + ช็อกเวฟ 3 สี + โน้ตแตกกระจาย
    const hitSlash = new Container();
    hitSlash.position.set(p2.x, p2.y);
    hitSlash.rotation = rad - 0.45;
    for (const [edge, core, rim, deg, sz] of [[ROSE_CRIMSON, WINE_DEEP, IVORY, 180, 142], [GOLD, WINE_RED, IVORY, 155, 102]]) {
      const sp = new Sprite(getVelvetCrescentTexture(edge, core, rim, deg));
      sp.anchor.set(0.5);
      sp.width = sp.height = sz;
      sp.blendMode = 'normal';
      hitSlash.addChild(sp);
    }
    fx.addSlash(hitSlash, impactAt, 560, 2.3);

    fx.addGlowBurst(p2.x, p2.y, ROSE_CRIMSON, 26, 166, impactAt, 520, 0.92);
    addWaveStack(fx, p2.x, p2.y, [[GOLD, 12, 86, impactAt, 620, 0.94], [ROSE_CRIMSON, 10, 68, impactAt + 60, 560, 0.86], [VIOLET, 8, 54, impactAt + 120, 520, 0.8]]);
    fx.spawnFloatGlyphs(p2.x, p2.y, ['♪', '♫', '♯', '♬'], [GOLD, ROSE_CRIMSON, VIOLET, IVORY], 7, 50, impactAt);
    fx.spawnParticles(p2.x, p2.y, 26, [GOLD, ROSE_CRIMSON, VIOLET, IVORY], { kind: 'spark', delayBase: impactAt, speedMin: 90, speedMax: 265 });
    fx.spawnParticles(p2.x, p2.y, 14, [GOLD, ROSE_CRIMSON, IVORY], { kind: 'star', delayBase: impactAt + 20, sizeMin: 12, sizeMax: 24 });
  },

  // ==================== 2. ซิมโฟนีเยียวยา (Symphony of Healing) — ม่านมรกต-ทอง + กุญแจซอลทองคำนำริบบิ้น 5 เส้น ====================
  symphony_of_healing(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2100);
    const bloomAt = 380; // ซิงค์ตรง impactMs = 420ms

    addOperaBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.45, { dur: 1960, peak: 0.78, variant: 'emerald', rotSpeed: 0.16 });
    fx.addSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.96, { primaryHex: MINT, secondaryHex: GOLD, tertiaryHex: CYAN, outerSpeed: 0.44, midSpeed: -0.68 }, 1940);

    const sweepG = new Graphics();
    sweepG.blendMode = 'add';

    const leadClef = new Sprite(getGoldenClefTexture(GOLD, EMERALD));
    leadClef.anchor.set(0.5);
    leadClef.alpha = 0;
    leadClef.blendMode = 'normal';
    fx.addChild(sweepG, leadClef);

    const staffColors = [EMERALD, MINT, GOLD, CYAN, IVORY];

    fx.addUpdater((mt) => {
      sweepG.clear();
      if (mt > 1800) { leadClef.alpha = 0; return; }
      const openP = easeOutCubic(Math.min(1, mt / 460));
      const fade = mt < 1280 ? 0.92 : Math.max(0, 0.92 * (1 - (mt - 1280) / 520));
      const sweepRad = openP * Math.PI * 1.88;
      const baseRot = (mt / 1000) * 0.85;

      staffColors.forEach((hex, idx) => {
        const r = areaR * (0.48 + idx * 0.1) * (0.35 + openP * 0.65);
        const startA = baseRot + idx * 0.32;
        sweepG.moveTo(fxCenter.x + Math.cos(startA) * r, fxCenter.y + Math.sin(startA) * r);
        sweepG.arc(fxCenter.x, fxCenter.y, r, startA, startA + Math.max(0.25, sweepRad));
        sweepG.stroke({ width: idx === 2 ? 4.2 : 2.6, color: hexToInt(hex), alpha: fade, cap: 'round' });
      });

      const clefR = areaR * 0.72 * (0.35 + openP * 0.65);
      const clefA = baseRot + 0.64 + sweepRad;
      const cSz = 42 + openP * 24;
      leadClef.position.set(fxCenter.x + Math.cos(clefA) * clefR, fxCenter.y + Math.sin(clefA) * clefR);
      leadClef.width = leadClef.height = cSz;
      leadClef.alpha = fade;
    });

    fx.addGlowBurst(fxCenter.x, fxCenter.y, MINT, 40, areaR * 1.9, 120, 960, 0.64);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [[GOLD, 16, areaR * 1.06, 150, 920, 0.9], [EMERALD, 14, areaR * 1.12, bloomAt, 940, 0.94]]);

    hitPoints.forEach((pt, idx) => {
      const d = bloomAt + idx * 55;
      fx.addPillar(pt.x, pt.y + 18, MINT, 36, 180, d, 1100);
      fx.addPillar(pt.x, pt.y + 18, GOLD, 16, 180, d + 20, 960);
      fx.addGlowBurst(pt.x, pt.y, GOLD, 20, 108, d + 20, 720, 0.82);
      addWaveStack(fx, pt.x, pt.y, [[MINT, 10, 54, d + 20, 680, 0.9], [GOLD, 8, 42, d + 120, 620, 0.82]]);
    });

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞', '♬'], [MINT, GOLD, CYAN, IVORY], 14, areaR * 0.86, 200);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 34, [MINT, EMERALD, GOLD, CYAN, IVORY], {
      kind: 'glow', delayBase: 220, speedMin: 16, speedMax: 74, upDraft: 84, spread: areaR * 0.64, sizeMin: 14, sizeMax: 28,
    });
  },

  // ==================== 3. ลำนำผู้กล้า (Ballad of Valor) — มงกุฎทองคำ 3 มิติประดับทับทิม-มรกตลดระดับสวมเหนือหัวเพื่อน ====================
  ballad_of_valor(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2120);
    const crownLandAt = 500; // ตรง impactMs = 520ms

    addOperaBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.45, { dur: 1980, peak: 0.78, variant: 'valor', rotSpeed: 0.14 });

    const sunburst = new Container();
    sunburst.position.set(fxCenter.x, fxCenter.y);
    const sunG = new Graphics();
    sunG.blendMode = 'add';
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const half = 0.095;
      const rayLen = i % 2 === 0 ? areaR * 0.98 : areaR * 0.74;
      sunG.moveTo(0, 0).lineTo(Math.cos(a - half) * rayLen, Math.sin(a - half) * rayLen).lineTo(Math.cos(a + half) * rayLen, Math.sin(a + half) * rayLen).closePath();
      sunG.fill({ color: hexToInt(i % 3 === 0 ? AMBER : i % 2 === 0 ? GOLD : ROSE_CRIMSON), alpha: i % 3 === 0 ? 0.32 : 0.38 });
    }
    sunburst.addChild(sunG);
    fx.addSpinner(sunburst, 0.56, 1, 1920);

    fx.addSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.9, { primaryHex: GOLD, secondaryHex: AMBER, tertiaryHex: ROSE_CRIMSON, intense: true, outerSpeed: -0.52, midSpeed: 0.8 }, 1900);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, AMBER, 42, areaR * 1.78, 0, 920, 0.74);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [
      [GOLD, 16, areaR * 1.08, 0, 860, 0.96],
      [AMBER, 12, areaR * 0.98, 180, 840, 0.88],
      [ROSE_CRIMSON, 10, areaR * 0.88, 360, 820, 0.82],
    ]);

    const crowns = hitPoints.map((pt, idx) => {
      const formAt = 160 + idx * 35;
      const landAt = crownLandAt + idx * 35;
      fx.addPillar(pt.x, pt.y + 20, GOLD, 36, 195, landAt - 20, 1060);
      fx.addShockwave(pt.x, pt.y, GOLD, 10, 64, landAt, 720, 0.94);
      fx.addGlowBurst(pt.x, pt.y - 26, IVORY, 16, 102, landAt, 520, 0.9);

      const crownWrap = new Container();
      crownWrap.position.set(pt.x, pt.y - 78);
      crownWrap.alpha = 0;

      const crownSp = new Sprite(getRoyalCrownTexture());
      crownSp.anchor.set(0.5);
      crownSp.width = 64;
      crownSp.height = 52;
      crownSp.blendMode = 'normal';

      // ริบบิ้นแตรศึกโค้งโอบสองข้างมงกุฎ
      const hornG = new Graphics();
      hornG.blendMode = 'add';
      hornG.moveTo(-28, 10).quadraticCurveTo(-38, -6, -24, -20).stroke({ width: 2.4, color: hexToInt(GOLD), alpha: 0.9, cap: 'round' });
      hornG.moveTo(28, 10).quadraticCurveTo(38, -6, 24, -20).stroke({ width: 2.4, color: hexToInt(GOLD), alpha: 0.9, cap: 'round' });

      const topStar = new Sprite(getOperaStarFlareTexture(GOLD_BRIGHT));
      topStar.anchor.set(0.5);
      topStar.position.set(0, -18);
      topStar.width = topStar.height = 30;
      topStar.blendMode = 'add';

      crownWrap.addChild(hornG, crownSp, topStar);
      fx.addChild(crownWrap);

      return { node: crownWrap, star: topStar, topY: pt.y - 78, restY: pt.y - 34, formAt, landAt };
    });

    fx.addUpdater((mt) => {
      for (const c of crowns) {
        if (mt < c.formAt || mt > c.landAt + 1220) { c.node.alpha = 0; continue; }
        if (mt < c.landAt) {
          const p = easeInOutCubic((mt - c.formAt) / (c.landAt - c.formAt));
          c.node.y = c.topY + (c.restY - c.topY) * p;
          c.node.scale.set(0.5 + p * 0.56);
          c.node.alpha = Math.min(0.98, p * 1.5);
        } else {
          const after = mt - c.landAt;
          const p = after / 1220;
          const pop = after < 160 ? 1.06 + Math.sin((after / 160) * Math.PI) * 0.14 : 1.04;
          c.node.y = c.restY + Math.sin(after * 0.008) * 3;
          c.node.scale.set(pop);
          c.node.alpha = p < 0.65 ? 0.98 : Math.max(0, (1 - (p - 0.65) / 0.35) * 0.98);
        }
        c.star.rotation = (mt / 1000) * 2.8;
      }
    });

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♫', '★', '𝄞'], [GOLD, AMBER, IVORY], 12, areaR * 0.8, 120);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 34, [GOLD, AMBER, ROSE_CRIMSON, IVORY], {
      kind: 'star', delayBase: crownLandAt - 60, speedMin: 46, speedMax: 185, upDraft: 84, spread: areaR * 0.58, sizeMin: 14, sizeMax: 28,
    });
  },

  // ==================== 4. ท่วงทำนองต้องมนต์ (Melody of Mesmerism) — ม่านราตรีพลัม + ก้นหอยสะกดจิต + กลีบกุหลาบไวน์แดงหมุนวน ====================
  melody_of_mesmerism(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2080);

    addOperaBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.45, { dur: 1960, peak: 0.86, variant: 'mesmerism', rotSpeed: -0.22 });
    fx.addSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.92, { primaryHex: ROSE_PINK, secondaryHex: VIOLET, tertiaryHex: GOLD, outerSpeed: 0.34, midSpeed: -0.56 }, 1920);

    // ก้นหอยสะกดจิต 3 สีหมุนเนิบๆ
    const hypno = new Container();
    hypno.position.set(fxCenter.x, fxCenter.y);
    const hypG = new Graphics();
    hypG.blendMode = 'add';
    [ROSE_PINK, VIOLET, GOLD].forEach((hex, idx) => {
      drawStrokePath(hypG, sampleSpiralPath(0, 0, 8, areaR * 0.98, 3.0, (idx * Math.PI * 2) / 3, 46), {
        colorHex: hex, width: idx === 0 ? 5.2 : 3.2, alpha: 0.9,
      });
    });
    hypno.addChild(hypG);
    fx.addSpinner(hypno, -1.12, 1, 1920);

    // กลีบกุหลาบสีไวน์แดง-ชมพู 18 กลีบหมุนวนดูดเข้าสู่วังวนสะกดจิต
    const swirlPetals = Array.from({ length: 18 }).map((_, i) => {
      const sp = new Sprite(getWinePetalTexture(i % 2 === 0 ? WINE_RED : VELVET_PLUM, i % 3 === 0 ? ROSE_CRIMSON : ROSE_PINK));
      sp.anchor.set(0.5);
      const sz = rand(16, 26);
      sp.width = sz * 1.3;
      sp.height = sz * 0.88;
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);
      return { node: sp, ang0: (i / 18) * Math.PI * 2, r0: rand(areaR * 0.35, areaR * 0.96), speed: -rand(1.2, 2.0), phase: rand(0, Math.PI * 2) };
    });

    const pulseG = new Graphics();
    pulseG.blendMode = 'add';
    fx.addChild(pulseG);

    fx.addUpdater((mt) => {
      pulseG.clear();
      const masterA = mt > 1860 ? 0 : mt < 1340 ? Math.min(1, mt / 200) : Math.max(0, 1 - (mt - 1340) / 520);
      const sec = mt / 1000;

      for (const sp of swirlPetals) {
        if (masterA <= 0.01) { sp.node.alpha = 0; continue; }
        const a = sp.ang0 + sec * sp.speed;
        const r = Math.max(12, sp.r0 * (1 - (mt / 2080) * 0.38) + Math.sin(sec * 3 + sp.phase) * 8);
        sp.node.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r);
        sp.node.rotation = a + Math.PI * 0.4 + sec * 1.6;
        sp.node.alpha = 0.9 * masterA;
      }

      if (masterA <= 0.01) return;
      for (const pt of hitPoints) {
        for (let k = 0; k < 2; k++) {
          const cycle = ((mt + k * 340) % 680) / 680;
          const r = 48 - cycle * 36;
          pulseG.circle(pt.x, pt.y, Math.max(4, r)).stroke({ width: 2.4, color: hexToInt(k === 0 ? ROSE_PINK : VIOLET), alpha: Math.sin(cycle * Math.PI) * 0.88 * masterA });
        }
      }
    });

    for (const pt of hitPoints) {
      fx.addGlowBurst(pt.x, pt.y, ROSE_PINK, 22, 114, 240, 760, 0.8);
      fx.addShockwave(pt.x, pt.y, VIOLET, 52, 10, 380, 720, 0.9);
      fx.spawnFloatGlyphs(pt.x, pt.y - 16, ['♪', '✦', '♫'], [ROSE_PINK, VIOLET, GOLD], 5, 32, 240);
    }
    fx.spawnParticles(fxCenter.x, fxCenter.y, 26, [ROSE_PINK, VIOLET, GOLD, ROSE_CRIMSON], { kind: 'glow', speedMin: 18, speedMax: 78, spread: areaR * 0.56 });
  },

  // ==================== 5. ตำนานแห่งความยืนหยัด (Epic Tale of Resilience) — หน้าต่างกระจกสีวิหารโกธิค 12 ช่องจุดไฟทีละช่อง ====================
  epic_tale_of_resilience(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(2080);
    const lockAt = 540; // ตรง impactMs = 540ms
    const rOuter = areaR * 0.94;

    addOperaBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.45, { dur: 1940, peak: 0.78, variant: 'finale', rotSpeed: -0.1 });

    // โครงกระจกสีโกธิคโหมด Normal (เห็นเส้นตะกั่วดำ-ทองและสีอัญมณีชัด) + ชั้นแสงลอดด้านบน
    const glassG = new Graphics();
    glassG.position.set(fxCenter.x, fxCenter.y);
    glassG.blendMode = 'normal';

    const glassGlowG = new Graphics();
    glassGlowG.position.set(fxCenter.x, fxCenter.y);
    glassGlowG.blendMode = 'add';
    fx.addChild(glassG, glassGlowG);

    fx.addSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.98, { primaryHex: GOLD, secondaryHex: CYAN, tertiaryHex: ROSE_PINK, outerSpeed: -0.32, midSpeed: 0.52 }, 1900);

    fx.addUpdater((mt) => {
      glassG.clear();
      glassGlowG.clear();
      if (mt > 1900) return;

      const fade = mt < 1400 ? 1 : Math.max(0, 1 - (mt - 1400) / 500);
      const rot = (mt / 1000) * 0.24;
      glassG.rotation = rot;
      glassGlowG.rotation = rot;
      const lockFlash = mt >= lockAt && mt < lockAt + 240 ? Math.sin(((mt - lockAt) / 240) * Math.PI) : 0;

      // พื้นกรอบหน้าต่างวงกลมสีตะกั่วเข้ม
      const rimP = Math.min(1, mt / lockAt);
      glassG.circle(0, 0, rOuter + 3).fill({ color: hexToInt(STAGE_BLACK), alpha: 0.34 * rimP * fade });

      for (let i = 0; i < 12; i++) {
        const panelAt = i * 40; // ช่องที่ 0 -> 11 สว่างไล่ตามเข็มนาฬิกาครบที่ 480ms แล้วล็อกที่ 540ms
        if (mt < panelAt) continue;

        const litP = easeOutExpo(Math.min(1, (mt - panelAt) / 140));
        const a0 = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const a1 = ((i + 1) / 12) * Math.PI * 2 - Math.PI / 2 - 0.025;
        const aMid = (a0 + a1) / 2;
        const colHex = GLASS_JEWEL_PALETTE[i % GLASS_JEWEL_PALETTE.length];

        // เนื้อกระจกสีอัญมณี + โครงตะกั่วสีดำ-ทอง
        glassG.moveTo(0, 0).lineTo(Math.cos(a0) * rOuter, Math.sin(a0) * rOuter).arc(0, 0, rOuter, a0, a1).closePath();
        glassG.fill({ color: hexToInt(colHex), alpha: (0.48 + lockFlash * 0.22) * litP * fade });
        glassG.stroke({ width: 2.6, color: hexToInt(STAGE_BLACK), alpha: 0.85 * litP * fade });

        // โค้งซุ้มโกธิคด้านในแต่ละช่องกระจก
        const archR = rOuter * 0.68;
        glassGlowG
          .moveTo(Math.cos(a0 + 0.04) * (rOuter * 0.48), Math.sin(a0 + 0.04) * (rOuter * 0.48))
          .quadraticCurveTo(Math.cos(aMid) * (rOuter * 0.92), Math.sin(aMid) * (rOuter * 0.92), Math.cos(a1 - 0.04) * (rOuter * 0.48), Math.sin(a1 - 0.04) * (rOuter * 0.48));
        glassGlowG.stroke({ width: 1.5 + lockFlash * 1.2, color: hexToInt(lockFlash > 0.3 ? IVORY : GOLD), alpha: 0.88 * litP * fade });

        // แสงอัญมณีส่องลอดกระจก
        glassGlowG.circle(Math.cos(aMid) * archR, Math.sin(aMid) * archR, 5.5).fill({ color: hexToInt(IVORY), alpha: (0.42 + lockFlash * 0.48) * litP * fade });
      }

      // ขอบวงนอกและวงในทองคำคมชัด
      glassG.circle(0, 0, rOuter + 2).stroke({ width: 3.6 + lockFlash * 1.8, color: hexToInt(GOLD), alpha: (0.5 + rimP * 0.48) * fade });
      glassG.circle(0, 0, rOuter * 0.46).fill({ color: hexToInt(WINE_DEEP), alpha: 0.55 * rimP * fade });
      glassG.circle(0, 0, rOuter * 0.46).stroke({ width: 2.2, color: hexToInt(GOLD_BRIGHT), alpha: rimP * 0.92 * fade });
    });

    fx.addGlowBurst(fxCenter.x, fxCenter.y, GOLD, 30, areaR * 1.95, lockAt, 640, 0.84);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [[GOLD, 18, areaR * 1.14, lockAt, 820, 0.96], [CYAN, 14, areaR * 1.0, lockAt + 90, 760, 0.86]]);

    for (const pt of hitPoints) {
      const allySig = fx.addSigil('demian', pt.x, pt.y, 40, { primaryHex: GOLD, secondaryHex: CYAN, tertiaryHex: IVORY, outerSpeed: -0.9, midSpeed: 1.25 }, 1820);
      allySig.container.visible = false;
      fx.addUpdater((mt) => { if (mt >= lockAt) allySig.container.visible = true; });
      fx.addGlowBurst(pt.x, pt.y, GOLD, 18, 102, lockAt, 580, 0.84);
      fx.addShockwave(pt.x, pt.y, CYAN, 10, 52, lockAt + 20, 620, 0.88);
    }
    fx.spawnParticles(fxCenter.x, fxCenter.y, 32, [GOLD, CYAN, ROSE_PINK, IVORY], { kind: 'star', delayBase: lockAt, speedMin: 28, speedMax: 125, upDraft: 56, spread: areaR * 0.58 });
  },

  // ==================== 6. ★ BURST 3 องก์: ปัจฉิมบทคีตกาล (Grand Finale) — เวทีกำมะหยี่ + Impact Frame + กุญแจซอลยักษ์ + พลุคอนเฟตติ ====================
  grand_finale(fx, { fxCenter, areaR }) {
    fx.setDuration(2980);
    const climaxAt = 1250; // ตรง impactMs = 1260ms
    const impactFrameStart = 1155;

    // องก์ 1: พื้นเวทีโอเปร่ากำมะหยี่สีไวน์แดงขอบทอง (normal blend)
    addOperaBackdrop(fx, fxCenter.x, fxCenter.y, areaR * 2.75, { dur: 2900, peak: 0.9, variant: 'finale', rotSpeed: 0.1 });

    // วงแหวน Equalizer 2 ชั้นประจำเวที
    fx.addSigil('demian', fxCenter.x, fxCenter.y, areaR * 1.04, { primaryHex: GOLD, secondaryHex: ROSE_CRIMSON, tertiaryHex: MINT, intense: true, outerSpeed: 0.52, midSpeed: -0.84 }, 2840);
    fx.addSigil('demian', fxCenter.x, fxCenter.y, areaR * 0.64, { primaryHex: CYAN, secondaryHex: VIOLET, tertiaryHex: IVORY, outerSpeed: -0.84, midSpeed: 1.24 }, 2760);

    // ม่านกดมืดเฉพาะช่วง Impact Frame (1155-1250ms) เพื่อให้สปอตไลต์กลางเวทีวาบโดดเด่นก่อนระเบิด
    const impactVeilG = new Graphics();
    impactVeilG.blendMode = 'normal';
    fx.addChild(impactVeilG);

    // สปอตไลต์เวที 5 สี (แยกตัวกลางไว้โดดเด่นช่วง Impact Frame)
    const beamSpecs = [
      { hex: ROSE_CRIMSON, width: 58, height: 325, startDeg: -68, endDeg: -22, isCenter: false },
      { hex: EMERALD, width: 46, height: 305, startDeg: -48, endDeg: -40, isCenter: false },
      { hex: CYAN, width: 46, height: 305, startDeg: 48, endDeg: 40, isCenter: false },
      { hex: VIOLET, width: 58, height: 325, startDeg: 68, endDeg: 22, isCenter: false },
      { hex: GOLD, width: 102, height: 355, startDeg: 0, endDeg: 0, isCenter: true },
    ];
    const spotlightNodes = beamSpecs.map((b, idx) => {
      const sp = new Sprite(getBeamPillarTexture(b.hex));
      sp.anchor.set(0.5, 1);
      sp.position.set(fxCenter.x, fxCenter.y + 28);
      sp.width = b.width;
      sp.height = b.height;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return { ...b, node: sp, idx };
    });

    const stageFxG = new Graphics();
    stageFxG.blendMode = 'add';
    fx.addChild(stageFxG);

    // องก์ 2: จังหวะ Crescendo 3 บีต (640 / 870 / 1100ms) + ตรากุญแจซอลทองคำ 4 ตราหมุนวนพุ่งขึ้นฟ้า
    const crescendoBeats = [640, 870, 1100];
    const beatColors = [GOLD, ROSE_CRIMSON, CYAN];
    crescendoBeats.forEach((bt, idx) => {
      fx.addShockwave(fxCenter.x, fxCenter.y, beatColors[idx], 16, areaR * (0.68 + idx * 0.16), bt, 480, 0.9);
      fx.addGlowBurst(fxCenter.x, fxCenter.y, beatColors[idx], 26, areaR * (0.95 + idx * 0.2), bt, 360, 0.72);
      fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '𝄞'], [beatColors[idx], IVORY], 5, areaR * 0.7, bt);
    });

    const risingClefs = Array.from({ length: 4 }).map((_, i) => {
      const sp = new Sprite(getGoldenClefTexture(i % 2 === 0 ? GOLD : GOLD_BRIGHT, i % 2 === 0 ? ROSE_CRIMSON : VIOLET));
      sp.anchor.set(0.5);
      sp.width = sp.height = 46;
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);
      return { node: sp, phase: (i / 4) * Math.PI * 2 };
    });

    // องก์ 3: ตรากุญแจซอลทองคำขนาดยักษ์กลางเวที + คอนเฟตติริบบิ้นโลหะ 34 ชิ้นโปรยปรายเต็ม 5×5
    const grandClef = new Sprite(getGoldenClefTexture(GOLD, ROSE_CRIMSON));
    grandClef.anchor.set(0.5);
    grandClef.position.set(fxCenter.x, fxCenter.y);
    grandClef.alpha = 0;
    grandClef.blendMode = 'normal';
    fx.addChild(grandClef);

    const confettiPieces = Array.from({ length: 34 }).map((_, i) => {
      const hex = OPERA_PALETTE[i % OPERA_PALETTE.length];
      const sp = new Sprite(getStageConfettiTexture(hex));
      sp.anchor.set(0.5);
      const baseW = rand(14, 24);
      sp.width = baseW;
      sp.height = baseW * 0.5;
      sp.alpha = 0;
      sp.blendMode = 'normal';
      fx.addChild(sp);
      const ang = (i / 34) * Math.PI * 2 + rand(-0.2, 0.2);
      return {
        node: sp,
        baseW,
        baseH: baseW * 0.5,
        dirX: Math.cos(ang),
        dirY: Math.sin(ang),
        dist: rand(areaR * 0.45, areaR * 1.45),
        lift: rand(36, 98),
        gravity: rand(75, 135),
        delay: climaxAt + rand(0, 140),
        life: rand(1050, 1620),
        spin: (i % 2 === 0 ? 1 : -1) * rand(4.5, 9.5),
        tumble: rand(0.015, 0.028),
        phase: rand(0, Math.PI * 2),
      };
    });

    fx.addUpdater((mt) => {
      impactVeilG.clear();
      stageFxG.clear();
      const sec = mt / 1000;

      const sweepP = easeInOutCubic(Math.min(1, mt / 540));
      let beatBoost = 0;
      for (const bt of crescendoBeats) {
        if (mt >= bt && mt < bt + 200) beatBoost = Math.max(beatBoost, Math.sin(((mt - bt) / 200) * Math.PI));
      }

      const inImpactFrame = mt >= impactFrameStart && mt < climaxAt;
      const impactP = inImpactFrame ? (mt - impactFrameStart) / (climaxAt - impactFrameStart) : 0;
      const finaleBlast = mt >= climaxAt ? Math.max(0, 1 - (mt - climaxAt) / 1480) : 0;

      // Impact Frame: หรี่เวทีมืดลงชั่วขณะเหลือสปอตไลต์ทองส่องตรงกลางจุดเดียว + วงบีบพลังทอง
      if (inImpactFrame) {
        impactVeilG.circle(fxCenter.x, fxCenter.y, areaR * 1.38).fill({ color: hexToInt(STAGE_BLACK), alpha: Math.sin(impactP * Math.PI * 0.88) * 0.68 });
        const rIn = Math.max(14, areaR * (0.95 - impactP * 0.8));
        stageFxG.circle(fxCenter.x, fxCenter.y, rIn).stroke({ width: 3 + impactP * 4, color: hexToInt(GOLD_BRIGHT), alpha: 0.92 });
      }

      // 1. สปอตไลต์ 5 สี
      for (const b of spotlightNodes) {
        const sway = mt < climaxAt ? Math.sin(sec * 3.2 + b.idx * 1.1) * 6 : 0;
        b.node.rotation = ((b.startDeg + (b.endDeg - b.startDeg) * sweepP + sway) * Math.PI) / 180;
        if (mt < climaxAt) {
          if (inImpactFrame) {
            b.node.width = b.isCenter ? b.width * (1.1 + impactP * 0.35) : b.width * 0.6;
            b.node.alpha = b.isCenter ? 0.96 : 0.14;
          } else {
            b.node.width = b.width * (0.72 + sweepP * 0.34 + beatBoost * 0.32);
            b.node.alpha = Math.min(0.84, (mt / 180) * 0.68 + beatBoost * 0.22);
          }
        } else {
          b.node.width = b.width * (1.28 + (1 - finaleBlast) * 0.52);
          b.node.alpha = finaleBlast * 0.94;
        }
      }

      // 2. เส้นบรรทัด 5 เส้นคลี่กางเป็นวง
      if (mt < climaxAt + 620) {
        const openP = easeOutCubic(Math.min(1, mt / 540));
        const fade = mt < climaxAt ? (inImpactFrame ? 0.25 : 0.85) : Math.max(0, 0.85 * (1 - (mt - climaxAt) / 620));
        [GOLD, ROSE_CRIMSON, VIOLET, EMERALD, CYAN].forEach((hex, idx) => {
          const r = areaR * (0.42 + idx * 0.12) * (0.3 + openP * 0.7);
          const a0 = sec * (idx % 2 === 0 ? 1.1 : -0.95) + idx * 0.6;
          stageFxG.moveTo(fxCenter.x + Math.cos(a0) * r, fxCenter.y + Math.sin(a0) * r);
          stageFxG.arc(fxCenter.x, fxCenter.y, r, a0, a0 + Math.max(0.4, openP * Math.PI * 1.65));
          stageFxG.stroke({ width: 2.8 + beatBoost * 2.2, color: hexToInt(hex), alpha: fade, cap: 'round' });
        });
      }

      // 3. กุญแจซอลทองคำ 4 ตราหมุนวนพุ่งขึ้นฟ้าในองก์ 2
      for (const rc of risingClefs) {
        if (mt < 540 || mt > climaxAt + 160) { rc.node.alpha = 0; continue; }
        const p = (mt - 540) / (climaxAt + 160 - 540);
        const a = rc.phase + p * Math.PI * 2.4;
        const r = areaR * (0.72 - p * 0.48);
        rc.node.position.set(fxCenter.x + Math.cos(a) * r, fxCenter.y + Math.sin(a) * r * 0.7 - p * 84);
        rc.node.alpha = p < 0.15 ? p / 0.15 : Math.max(0, 1 - (p - 0.15) / 0.85);
      }

      // 4. องก์ 3 (1250ms+): รัศมีระเบิดเวที 16 แฉก + ตรากุญแจซอลทองคำยักษ์กลางเวที
      if (mt >= climaxAt) {
        const bt = mt - climaxAt;
        if (bt < 680) {
          const bp = bt / 680;
          const rayLen = areaR * (0.3 + easeOutExpo(bp) * 1.24);
          const rFade = bp < 0.12 ? bp / 0.12 : Math.pow(1 - (bp - 0.12) / 0.88, 1.45);
          for (let i = 0; i < 16; i++) {
            const a = (i / 16) * Math.PI * 2 + bp * 0.24;
            const lm = i % 2 === 0 ? 1 : 0.72;
            stageFxG.moveTo(fxCenter.x, fxCenter.y).lineTo(fxCenter.x + Math.cos(a) * rayLen * lm, fxCenter.y + Math.sin(a) * rayLen * lm);
            stageFxG.stroke({ width: (i % 2 === 0 ? 9.5 : 4.6) * rFade, color: hexToInt(OPERA_PALETTE[i % OPERA_PALETTE.length]), alpha: 0.76 * rFade, cap: 'round' });
          }
        }

        const clefP = Math.min(1, bt / 1550);
        const pop = bt < 220 ? easeOutExpo(bt / 220) * 1.14 : 1.14 - Math.min(0.14, ((bt - 220) / 360) * 0.14);
        const sz = areaR * 1.12 * pop;
        grandClef.width = grandClef.height = Math.max(1, sz);
        grandClef.rotation = Math.sin(bt * 0.004) * 0.08;
        grandClef.alpha = clefP < 0.62 ? 0.96 : Math.max(0, (1 - (clefP - 0.62) / 0.38) * 0.96);
      } else {
        grandClef.alpha = 0;
      }

      // 5. คอนเฟตติริบบิ้นโลหะ 34 ชิ้นปลิวโปรยปราย
      for (const cf of confettiPieces) {
        const lt = mt - cf.delay;
        if (lt < 0 || lt > cf.life) { cf.node.alpha = 0; continue; }
        const p = lt / cf.life;
        const e = easeOutCubic(p);
        const yArc = -Math.sin(Math.min(1, p * 1.2) * Math.PI) * cf.lift + p * p * cf.gravity;
        cf.node.position.set(
          fxCenter.x + cf.dirX * cf.dist * e + Math.sin(lt * 0.008 + cf.phase) * 10,
          fxCenter.y + cf.dirY * cf.dist * e * 0.84 + yArc
        );
        cf.node.rotation = (lt / 1000) * cf.spin + cf.phase;
        cf.node.width = cf.baseW;
        cf.node.height = Math.max(2, cf.baseH * (0.25 + Math.abs(Math.cos(lt * cf.tumble + cf.phase)) * 0.75));
        cf.node.alpha = p < 0.12 ? p / 0.12 : Math.pow(1 - (p - 0.12) / 0.88, 1.25);
      }
    });

    // องก์ 3 (1250ms): ระเบิดม่านแสงทอง + พลุประกายดาว + คลื่นผลักศัตรู 4 สี
    fx.addPillar(fxCenter.x, fxCenter.y + 30, IVORY, 146, 365, climaxAt, 880, 0);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, IVORY, 54, areaR * 2.55, climaxAt, 900, 0.96);
    addWaveStack(fx, fxCenter.x, fxCenter.y, [
      [GOLD, 22, areaR * 1.2, climaxAt, 1080, 0.98],
      [ROSE_CRIMSON, 18, areaR * 1.3, climaxAt + 110, 1060, 0.94],
      [VIOLET, 14, areaR * 1.4, climaxAt + 215, 1040, 0.9],
      [EMERALD, 16, areaR * 1.48, climaxAt + 315, 1020, 0.86],
    ]);

    fx.spawnFloatGlyphs(fxCenter.x, fxCenter.y, ['♪', '♫', '♬', '𝄞', '★'], OPERA_PALETTE, 18, areaR * 0.96, climaxAt + 20);
    fx.spawnParticles(fxCenter.x, fxCenter.y, 46, OPERA_PALETTE, { kind: 'star', delayBase: climaxAt, speedMin: 85, speedMax: 325, sizeMin: 16, sizeMax: 36 });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 28, OPERA_PALETTE, { kind: 'spark', delayBase: climaxAt + 30, speedMin: 105, speedMax: 315, sizeMin: 14, sizeMax: 26 });
  },
};