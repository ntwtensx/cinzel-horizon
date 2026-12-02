import { Container, Graphics, Sprite } from 'pixi.js';
import {
  createPixiRift,
  easeOutCubic,
  easeOutExpo,
  getCrescentTexture,
  getGlowTexture,
  getTaperedCutTexture,
  hexToInt,
  rand,
} from './pixiPrimitives.js';

// วาดเงาร่างนักลอบสังหารโปร่งแสง (ใช้สำหรับ Vanish Strike & Decoy ใน Shadow Evasion)
function createPhantomSilhouetteNode(primaryHex = '#38BDF8', cloakHex = '#1E1B4B', scaleBase = 1) {
  const wrap = new Container();
  wrap.scale.set(scaleBase);

  const glow = new Sprite(getGlowTexture(primaryHex));
  glow.anchor.set(0.5);
  glow.width = 72;
  glow.height = 72;
  glow.alpha = 0.55;
  glow.blendMode = 'add';
  wrap.addChild(glow);

  const g = new Graphics();
  // หัวคลุมฮู้ด + ผ้าคลุมไหล่ทรงนักฆ่า
  g.circle(0, -14, 9).fill({ color: hexToInt(cloakHex), alpha: 0.82 });
  g.circle(0, -14, 9).stroke({ width: 1.8, color: hexToInt(primaryHex), alpha: 0.92 });
  g.moveTo(-14, 18)
    .quadraticCurveTo(-18, -2, 0, -6)
    .quadraticCurveTo(18, -2, 14, 18)
    .lineTo(4, 12)
    .lineTo(0, 20)
    .lineTo(-4, 12)
    .closePath();
  g.fill({ color: hexToInt(cloakHex), alpha: 0.78 });
  g.stroke({ width: 2, color: hexToInt(primaryHex), alpha: 0.9 });
  wrap.addChild(g);

  return wrap;
}

export const PIXI_MAPLE_HANDLERS = {
  // 1. พุ่งคมมีดสายลม: ร่างเงา 4 ร่างตามแนวพุ่ง + เส้นตัดลม 3 เส้น + คมมีดจันทร์เสี้ยวเฉือนสวนกัน 3 จังหวะ
  razor_dash(fx, { fxOrigin, fxDest, fxCenter, hitPoints }) {
    fx.setDuration(1400);
    const p1 = fxOrigin;
    const pDest = fxDest;
    const hitPt = hitPoints[0] || fxCenter;
    const distDash = Math.hypot(pDest.x - p1.x, pDest.y - p1.y);

    if (distDash > 8) {
      const ghostColors = ['#38BDF8', '#90C4DA', '#818CF8', '#CFF0FE'];
      [0.16, 0.4, 0.65, 0.88].forEach((ratio, idx) => {
        const gx = p1.x + (pDest.x - p1.x) * ratio;
        const gy = p1.y + (pDest.y - p1.y) * ratio;
        fx.addGlowBurst(gx, gy, ghostColors[idx], 68, 16, idx * 32, 500, 0.78);
        fx.addShockwave(gx, gy, ghostColors[idx], 26, 5, idx * 32, 420, 0.75);
        fx.spawnParticles(gx, gy, 3, ['#548CA6', '#1E293B'], {
          kind: 'smoke',
          speedMax: 34,
          sizeMin: 34,
          sizeMax: 58,
          delayBase: idx * 30,
        });
      });

      const dx = pDest.x - p1.x;
      const dy = pDest.y - p1.y;
      const nx = -dy / distDash;
      const ny = dx / distDash;

      const trailG = new Graphics();
      trailG.blendMode = 'add';
      fx.addChild(trailG);

      fx.addUpdater((mt) => {
        trailG.clear();
        const reach = easeOutExpo(Math.min(1, mt / 140));
        const a = mt < 180 ? 0.92 : Math.max(0, 0.92 * (1 - (mt - 180) / 360));
        if (a <= 0.01) return;

        const offsets = [
          { off: -10, hex: '#38BDF8', w: 2.8 },
          { off: 0, hex: '#CFF0FE', w: 6.2 },
          { off: 10, hex: '#818CF8', w: 2.8 },
        ];
        for (const tr of offsets) {
          const sx = p1.x + nx * tr.off;
          const sy = p1.y + ny * tr.off;
          trailG.moveTo(sx, sy).lineTo(sx + dx * reach, sy + dy * reach);
          trailG.stroke({ width: tr.w, color: hexToInt(tr.hex), alpha: a, cap: 'round' });
        }
      });
    }

    const rad = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);

    const arc1 = new Sprite(getCrescentTexture('#38BDF8', '#FFFFFF', 172));
    arc1.anchor.set(0.5);
    arc1.position.set(hitPt.x, hitPt.y);
    arc1.width = 128;
    arc1.height = 128;
    arc1.rotation = rad - 1.02;
    arc1.blendMode = 'add';
    fx.addSlash(arc1, 60, 480, 2.9);

    const arc2 = new Sprite(getCrescentTexture('#818CF8', '#CFF0FE', 155));
    arc2.anchor.set(0.5);
    arc2.position.set(hitPt.x, hitPt.y);
    arc2.width = 104;
    arc2.height = 104;
    arc2.rotation = rad + 0.84;
    arc2.blendMode = 'add';
    fx.addSlash(arc2, 120, 460, -2.7);

    const cutFinish = new Sprite(getTaperedCutTexture('#CFF0FE', '#FFFFFF'));
    cutFinish.anchor.set(0.5);
    cutFinish.position.set(hitPt.x, hitPt.y);
    cutFinish.width = 118;
    cutFinish.height = 24;
    cutFinish.rotation = rad + 0.24;
    cutFinish.blendMode = 'add';
    fx.addSlash(cutFinish, 155, 420);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 24, 142, 65, 460, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 10, 56, 75, 480, 0.86);
    fx.spawnParticles(hitPt.x, hitPt.y, 16, ['#CFF0FE', '#38BDF8', '#818CF8'], {
      kind: 'shard',
      speedMin: 80,
      speedMax: 230,
      delayBase: 75,
      sizeMin: 12,
      sizeMax: 22,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 22, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 105,
      speedMax: 285,
      delayBase: 65,
    });
  },

  // 2. ★ PATCH 3.10 UPGRADE: คมมีดเร้นเงา — ร่างเงาพุ่งวาบตัดผ่านหลังเป้าหมาย + ตราเล็งคริมสัน + ฟันกากบาท 3 จังหวะ
  vanish_strike(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1560);
    const hitPt = hitPoints[0] || fxCenter;
    const dx = hitPt.x - fxOrigin.x;
    const dy = hitPt.y - fxOrigin.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    // เงาครามดูดหายจุดเริ่มต้น
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 16, ['#0F172A', '#312E81', '#548CA6'], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 68,
      sizeMin: 46,
      sizeMax: 88,
    });
    fx.addShockwave(fxOrigin.x, fxOrigin.y, '#818CF8', 44, 5, 0, 460, 0.88);

    // ตราเล็งลอบสังหารเฉพาะตัวเมเปิ้ลล็อกกลางเป้าหมาย
    fx.addSigil(
      'maple',
      hitPt.x,
      hitPt.y,
      40,
      {
        primaryHex: '#FB7185',
        secondaryHex: '#818CF8',
        tertiaryHex: '#CFF0FE',
        outerSpeed: -1.9,
        midSpeed: 2.5,
      },
      780
    );

    // ร่างเงาลอบสังหารพุ่งวาบตัดผ่านหลังเป้าหมายจากด้านหนึ่งทะลุออกอีกด้านหนึ่ง
    const passStart = { x: hitPt.x - ux * 58, y: hitPt.y - uy * 58 };
    const passEnd = { x: hitPt.x + ux * 68, y: hitPt.y + uy * 68 };
    const phantom = createPhantomSilhouetteNode('#FB7185', '#0F172A', 1.05);
    phantom.alpha = 0;
    const streakG = new Graphics();
    streakG.blendMode = 'add';
    fx.addChild(streakG, phantom);

    fx.addUpdater((mt) => {
      streakG.clear();
      const lt = mt - 55;
      if (lt < 0 || lt > 360) {
        phantom.alpha = 0;
        return;
      }
      const p = lt / 360;
      const moveP = easeOutCubic(Math.min(1, p / 0.65));
      const px = passStart.x + (passEnd.x - passStart.x) * moveP;
      const py = passStart.y + (passEnd.y - passStart.y) * moveP;
      phantom.position.set(px, py);
      phantom.alpha = p < 0.2 ? p / 0.2 : Math.max(0, 1 - (p - 0.2) / 0.8) * 0.92;

      // หางผ้าคลุมเงาคริมสัน-น้ำแข็งตัดผ่านตัวเป้าหมาย
      const tailP = Math.max(0, moveP - 0.55);
      const tx = passStart.x + (passEnd.x - passStart.x) * tailP;
      const ty = passStart.y + (passEnd.y - passStart.y) * tailP;
      streakG.moveTo(tx, ty).lineTo(px, py);
      streakG.stroke({ width: 16, color: hexToInt('#FB7185'), alpha: phantom.alpha * 0.42, cap: 'round' });
      streakG.moveTo(tx, ty).lineTo(px, py);
      streakG.stroke({ width: 5, color: hexToInt('#CFF0FE'), alpha: phantom.alpha * 0.85, cap: 'round' });
    });

    // ฟันกากบาท 2 สี (คริมสัน + ฟ้าคริสตัล) + ฟันผ่าซ้ำตรงกลาง
    const cut1 = new Sprite(getTaperedCutTexture('#FB7185', '#FFF1F2'));
    cut1.anchor.set(0.5);
    cut1.position.set(hitPt.x, hitPt.y);
    cut1.width = 132;
    cut1.height = 30;
    cut1.rotation = 0.7;
    cut1.blendMode = 'add';
    fx.addSlash(cut1, 115, 560);

    const cut2 = new Sprite(getTaperedCutTexture('#38BDF8', '#FFFFFF'));
    cut2.anchor.set(0.5);
    cut2.position.set(hitPt.x, hitPt.y);
    cut2.width = 132;
    cut2.height = 30;
    cut2.rotation = -0.7;
    cut2.blendMode = 'add';
    fx.addSlash(cut2, 175, 560);

    const cut3 = new Sprite(getTaperedCutTexture('#818CF8', '#FFFFFF'));
    cut3.anchor.set(0.5);
    cut3.position.set(hitPt.x, hitPt.y);
    cut3.width = 148;
    cut3.height = 24;
    cut3.rotation = 0;
    cut3.blendMode = 'add';
    fx.addSlash(cut3, 230, 500);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 28, 158, 120, 520, 0.94);
    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 20, 118, 175, 460, 0.88);
    fx.addShockwave(hitPt.x, hitPt.y, '#FB7185', 10, 68, 170, 520, 0.94);
    fx.spawnParticles(hitPt.x, hitPt.y, 22, ['#CFF0FE', '#FB7185', '#818CF8'], {
      kind: 'shard',
      delayBase: 130,
      speedMin: 85,
      speedMax: 245,
      sizeMin: 14,
      sizeMax: 25,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 20, ['#FB7185', '#CFF0FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 130,
      speedMin: 115,
      speedMax: 295,
    });
  },

  // 3. ★ PATCH 3.10 UPGRADE: เงาเลือนหลบหลีก — เงาร่างหลอก (Decoy Silhouette) ในกระจกหกเหลี่ยมแตกละเอียดตอนดีดตัวถอยหลบ
  shadow_evasion(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1400);

    // เงาร่างหลอก + กระจกหกเหลี่ยมร้าวกลางจุดเดิมก่อนแตกระเบิดเป็นเศษกระจก
    const decoyWrap = new Container();
    decoyWrap.position.set(fxOrigin.x, fxOrigin.y);
    const decoySilhouette = createPhantomSilhouetteNode('#CFF0FE', '#1E293B', 1.0);
    const mirrorG = new Graphics();
    mirrorG.blendMode = 'add';

    const hexPts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      hexPts.push(Math.cos(a) * 38, Math.sin(a) * 38);
    }
    mirrorG.poly(hexPts).fill({ color: hexToInt('#548CA6'), alpha: 0.24 });
    mirrorG.poly(hexPts).stroke({ width: 2.6, color: hexToInt('#CFF0FE'), alpha: 0.94 });

    // รอยร้าวกระจก 6 แฉก
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      mirrorG.moveTo(0, 0).lineTo(Math.cos(a) * 38, Math.sin(a) * 38);
      mirrorG.stroke({ width: 1.6, color: 0xffffff, alpha: 0.9 });
    }
    decoyWrap.addChild(decoySilhouette, mirrorG);
    fx.addSlash(decoyWrap, 0, 390, 0.85);

    fx.addShockwave(fxOrigin.x, fxOrigin.y, '#CFF0FE', 10, 60, 45, 460, 0.88);
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 28, ['#CFF0FE', '#90C4DA', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      speedMin: 70,
      speedMax: 230,
      delayBase: 55,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 12, ['#334155', '#548CA6'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 88,
      sizeMin: 42,
      sizeMax: 80,
    });

    if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6) {
      const dashG = new Graphics();
      dashG.blendMode = 'add';
      fx.addChild(dashG);
      fx.addUpdater((mt) => {
        dashG.clear();
        const a = Math.max(0, 0.9 * (1 - mt / 480));
        if (a <= 0.01) return;
        dashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(fxDest.x, fxDest.y);
        dashG.stroke({ width: 8, color: hexToInt('#818CF8'), alpha: a * 0.55, cap: 'round' });
        dashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(fxDest.x, fxDest.y);
        dashG.stroke({ width: 3.2, color: hexToInt('#CFF0FE'), alpha: a, cap: 'round' });
      });
    }

    fx.addSigil(
      'maple',
      fxDest.x,
      fxDest.y,
      40,
      { primaryHex: '#CFF0FE', secondaryHex: '#818CF8', tertiaryHex: '#38BDF8', outerSpeed: 1.2, midSpeed: -1.6 },
      980
    );
    fx.addShockwave(fxDest.x, fxDest.y, '#CFF0FE', 10, 58, 70, 580, 0.9);
    fx.spawnParticles(fxDest.x, fxDest.y, 18, ['#CFF0FE', '#818CF8', '#FFFFFF'], {
      kind: 'star',
      delayBase: 70,
    });
  },

  // 4. ย่างก้าวพริบตา: ประตูมิติคู่เมเปิ้ล + รอยแยกเว้าโค้ง Bezier + แฟลชปริซึม 3 ชั้นเชื่อม 2 จุด
  blink_step(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1420);

    fx.addSigil(
      'maple',
      fxOrigin.x,
      fxOrigin.y,
      40,
      { primaryHex: '#818CF8', secondaryHex: '#548CA6', tertiaryHex: '#CFF0FE', outerSpeed: 1.7, midSpeed: -2.3 },
      840
    );
    fx.addSigil(
      'maple',
      fxDest.x,
      fxDest.y,
      46,
      { primaryHex: '#CFF0FE', secondaryHex: '#38BDF8', tertiaryHex: '#818CF8', outerSpeed: -1.9, midSpeed: 2.5 },
      1020
    );

    fx.addBloom(createPixiRift(fxOrigin.x, fxOrigin.y, '#818CF8', '#CFF0FE', 1.1), 0, 1.12, 0, 820);
    fx.addBloom(createPixiRift(fxDest.x, fxDest.y, '#38BDF8', '#FFFFFF', 1.36), 55, 1.24, 0, 1020);

    const flashG = new Graphics();
    flashG.blendMode = 'add';
    fx.addChild(flashG);
    fx.addUpdater((mt) => {
      flashG.clear();
      const a = mt < 200 ? 1 : Math.max(0, 1 - (mt - 200) / 360);
      if (a <= 0.01) return;
      flashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(fxDest.x, fxDest.y);
      flashG.stroke({ width: 13, color: hexToInt('#818CF8'), alpha: a * 0.65, cap: 'round' });
      flashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(fxDest.x, fxDest.y);
      flashG.stroke({ width: 5, color: hexToInt('#CFF0FE'), alpha: a * 0.94, cap: 'round' });
      flashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(fxDest.x, fxDest.y);
      flashG.stroke({ width: 2.2, color: 0xffffff, alpha: a, cap: 'round' });
    });

    fx.addShockwave(fxOrigin.x, fxOrigin.y, '#818CF8', 44, 6, 0, 440, 0.88);
    fx.addShockwave(fxDest.x, fxDest.y, '#CFF0FE', 10, 76, 55, 680, 0.95);
    fx.addShockwave(fxDest.x, fxDest.y, '#818CF8', 6, 56, 115, 600, 0.85);
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 14, ['#818CF8', '#548CA6', '#CFF0FE'], {
      kind: 'star',
      sizeMin: 12,
      sizeMax: 22,
    });
    fx.spawnParticles(fxDest.x, fxDest.y, 26, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      delayBase: 55,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 5. ★ คราสเงาสะบั้นชีพ (Burst): จันทรุปราคาดำ + ตราคมมีดเมเปิ้ลยักษ์ + ฟันไขว้รัว 9 เส้นปิดท้ายคริมสัน-น้ำแข็ง
  phantom_eclipse(fx, { fxCenter, areaR }) {
    fx.setDuration(2040);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 18, ['#090B12', '#1E1B4B', '#312E81'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 100,
      spread: areaR * 0.56,
      sizeMin: 74,
      sizeMax: 136,
      lifeMin: 1050,
      lifeMax: 1850,
    });

    fx.addSigil(
      'maple',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.02,
      {
        primaryHex: '#38BDF8',
        secondaryHex: '#818CF8',
        tertiaryHex: '#CFF0FE',
        intense: true,
        outerSpeed: 0.62,
        midSpeed: -0.98,
      },
      1880
    );

    // ดวงจันทร์คราสสีดำขอบคราม-ฟ้าหมุนกลางพื้นที่
    const eclipse = new Container();
    eclipse.position.set(fxCenter.x, fxCenter.y);
    const ecG = new Graphics();
    ecG.circle(0, 0, areaR * 0.92).fill({ color: 0x060912, alpha: 0.62 });
    ecG.circle(0, 0, areaR * 0.92).stroke({ width: 10, color: hexToInt('#818CF8'), alpha: 0.55 });
    ecG.circle(0, 0, areaR * 0.92).stroke({ width: 3.6, color: hexToInt('#38BDF8'), alpha: 0.95 });
    ecG.circle(10, -8, areaR * 0.46).fill({ color: 0x05070e, alpha: 0.92 });
    ecG.circle(10, -8, areaR * 0.46).stroke({ width: 3, color: hexToInt('#CFF0FE'), alpha: 0.92 });
    eclipse.addChild(ecG);
    fx.addSpinner(eclipse, -0.46, 1, 1820);

    const cutColors = ['#CFF0FE', '#38BDF8', '#818CF8', '#90C4DA', '#FB7185'];
    for (let i = 0; i < 9; i++) {
      const rad = (i / 9) * Math.PI + rand(-0.2, 0.2);
      const isFinal = i === 8;
      const cutSp = new Sprite(
        getTaperedCutTexture(isFinal ? '#FB7185' : cutColors[i % 4], '#FFFFFF')
      );
      cutSp.anchor.set(0.5);
      cutSp.position.set(
        fxCenter.x + (isFinal ? 0 : rand(-36, 36)),
        fxCenter.y + (isFinal ? 0 : rand(-36, 36))
      );
      cutSp.rotation = rad;
      cutSp.width = isFinal ? areaR * 2.45 : areaR * 1.98;
      cutSp.height = isFinal ? 46 : 28;
      cutSp.blendMode = 'add';
      fx.addSlash(cutSp, 65 + i * 64, isFinal ? 680 : 480);
    }

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#CFF0FE', 44, areaR * 2.15, 75, 760, 0.84);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FB7185', 36, areaR * 1.8, 580, 580, 0.82);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#38BDF8', 18, areaR * 1.18, 580, 780, 0.96);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#FB7185', 14, areaR * 1.28, 625, 740, 0.9);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 36, ['#CFF0FE', '#38BDF8', '#818CF8', '#FB7185'], {
      kind: 'shard',
      speedMin: 105,
      speedMax: 300,
      delayBase: 140,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 34, ['#CFF0FE', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 120,
      speedMax: 320,
      delayBase: 90,
    });
  },
};