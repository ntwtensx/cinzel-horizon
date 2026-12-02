import { Container, Graphics, Sprite } from 'pixi.js';
import {
  createPixiRift,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getCrescentTexture,
  getGlowTexture,
  getShardTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  rand,
} from './pixiPrimitives.js';

// เงาร่างนักลอบสังหารโปร่งแสง (ฮู้ด + ผ้าคลุม + แววตาเรืองแสง)
function createPhantomSilhouetteNode(primaryHex = '#38BDF8', cloakHex = '#0F172A', scaleBase = 1) {
  const wrap = new Container();
  wrap.scale.set(scaleBase);

  const glow = new Sprite(getGlowTexture(primaryHex));
  glow.anchor.set(0.5);
  glow.width = 76;
  glow.height = 76;
  glow.alpha = 0.56;
  glow.blendMode = 'add';
  wrap.addChild(glow);

  const g = new Graphics();
  // หัวคลุมฮู้ด + ผ้าคลุมไหล่ทรงนักฆ่า
  g.circle(0, -14, 9).fill({ color: hexToInt(cloakHex), alpha: 0.86 });
  g.circle(0, -14, 9).stroke({ width: 1.8, color: hexToInt(primaryHex), alpha: 0.94 });
  g.moveTo(-15, 19)
    .quadraticCurveTo(-19, -2, 0, -6)
    .quadraticCurveTo(19, -2, 15, 19)
    .lineTo(5, 12)
    .lineTo(0, 22)
    .lineTo(-5, 12)
    .closePath();
  g.fill({ color: hexToInt(cloakHex), alpha: 0.82 });
  g.stroke({ width: 2, color: hexToInt(primaryHex), alpha: 0.92 });

  // แววตานักฆ่าคู่เรืองแสงคมกริบ
  g.moveTo(-5, -14).lineTo(-1.5, -13).stroke({ width: 1.8, color: 0xffffff, alpha: 0.95, cap: 'round' });
  g.moveTo(5, -14).lineTo(1.5, -13).stroke({ width: 1.8, color: 0xffffff, alpha: 0.95, cap: 'round' });

  wrap.addChild(g);
  return wrap;
}

export const PIXI_MAPLE_HANDLERS = {
  // 1. ★ REBURST: พุ่งคมมีดสายลม (Razor Dash) — พุ่งทิ้งเงาร่าง 3 ร่างค้างอากาศ (0-280ms) -> ตวัด Iaijutsu คู่ (310/450ms)
  razor_dash(fx, { fxOrigin, fxDest, fxCenter, hitPoints }) {
    fx.setDuration(1840);
    const p1 = fxOrigin;
    const pDest = fxDest;
    const hitPt = hitPoints[0] || fxCenter;
    const dx = pDest.x - p1.x;
    const dy = pDest.y - p1.y;
    const distDash = Math.hypot(dx, dy);
    const rad = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);

    const dashDur = 280;
    const slash1At = 310;
    const slash2At = 450;

    // เงาร่างนักฆ่า 3 ร่างโผล่ตามแนวพุ่งและค้างนิ่งกลางอากาศให้เห็นชัดก่อนสลายเป็นหมอก
    const ghostColors = ['#38BDF8', '#818CF8', '#CFF0FE'];
    const ghostRatios = [0.18, 0.5, 0.82];
    const afterimages = ghostRatios.map((ratio, idx) => {
      const gx = distDash > 8 ? p1.x + dx * ratio : p1.x - Math.cos(rad) * (28 - idx * 12);
      const gy = distDash > 8 ? p1.y + dy * ratio : p1.y - Math.sin(rad) * (28 - idx * 12);
      const appearAt = idx * 80;
      const node = createPhantomSilhouetteNode(ghostColors[idx], '#0F172A', 0.92 + idx * 0.06);
      node.position.set(gx, gy);
      node.alpha = 0;
      fx.addChild(node);

      fx.addGlowBurst(gx, gy, ghostColors[idx], 52, 16, appearAt, 520, 0.72);
      fx.spawnParticles(gx, gy, 4, ['#548CA6', '#1E293B'], {
        kind: 'smoke',
        speedMax: 32,
        sizeMin: 32,
        sizeMax: 56,
        delayBase: appearAt,
      });

      return { node, appearAt };
    });

    // เส้นตัดลม 3 แนวตามทางพุ่ง
    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailG);

    fx.addUpdater((mt) => {
      for (const g of afterimages) {
        const lt = mt - g.appearAt;
        if (lt < 0 || lt > 720) {
          g.node.alpha = 0;
          continue;
        }
        const fade = lt < 90 ? lt / 90 : lt < 380 ? 0.86 : Math.max(0, 0.86 * (1 - (lt - 380) / 340));
        g.node.alpha = fade;
      }

      trailG.clear();
      if (distDash <= 8 || mt > 760) return;
      const nx = -dy / distDash;
      const ny = dx / distDash;
      const reach = easeOutCubic(Math.min(1, mt / dashDur));
      const a = mt < 340 ? 0.92 : Math.max(0, 0.92 * (1 - (mt - 340) / 420));

      const lanes = [
        { off: -11, hex: '#38BDF8', w: 2.8 },
        { off: 0, hex: '#CFF0FE', w: 6.4 },
        { off: 11, hex: '#818CF8', w: 2.8 },
      ];
      for (const tr of lanes) {
        const sx = p1.x + nx * tr.off;
        const sy = p1.y + ny * tr.off;
        trailG.moveTo(sx, sy).lineTo(sx + dx * reach, sy + dy * reach);
        trailG.stroke({ width: tr.w, color: hexToInt(tr.hex), alpha: a, cap: 'round' });
      }
    });

    // จังหวะ Iaijutsu คมที่ 1 (310ms): จันทร์เสี้ยวฟ้าเงินตวัดเฉือน
    const arc1 = new Sprite(getCrescentTexture('#38BDF8', '#FFFFFF', 175));
    arc1.anchor.set(0.5);
    arc1.position.set(hitPt.x, hitPt.y);
    arc1.width = 136;
    arc1.height = 136;
    arc1.rotation = rad - 1.08;
    arc1.blendMode = 'add';
    fx.addSlash(arc1, slash1At, 540, 2.4);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#38BDF8', 20, 128, slash1At, 420, 0.88);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 10, 56, slash1At, 460, 0.85);
    fx.spawnParticles(hitPt.x, hitPt.y, 14, ['#CFF0FE', '#38BDF8', '#FFFFFF'], {
      kind: 'spark',
      delayBase: slash1At,
      speedMin: 95,
      speedMax: 245,
    });

    // จังหวะ Iaijutsu คมที่ 2 (450ms — Impact): จันทร์เสี้ยวครามตวัดสวน + เส้นเฉือนปิดฉาก
    const arc2 = new Sprite(getCrescentTexture('#818CF8', '#CFF0FE', 168));
    arc2.anchor.set(0.5);
    arc2.position.set(hitPt.x, hitPt.y);
    arc2.width = 122;
    arc2.height = 122;
    arc2.rotation = rad + 0.92;
    arc2.blendMode = 'add';
    fx.addSlash(arc2, slash2At, 560, -2.5);

    const cutFinish = new Sprite(getTaperedCutTexture('#CFF0FE', '#FFFFFF'));
    cutFinish.anchor.set(0.5);
    cutFinish.position.set(hitPt.x, hitPt.y);
    cutFinish.width = 140;
    cutFinish.height = 26;
    cutFinish.rotation = rad + 0.18;
    cutFinish.blendMode = 'add';
    fx.addSlash(cutFinish, slash2At + 35, 500);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 28, 162, slash2At, 520, 0.95);
    fx.addShockwave(hitPt.x, hitPt.y, '#818CF8', 12, 74, slash2At, 540, 0.92);
    fx.spawnParticles(hitPt.x, hitPt.y, 20, ['#CFF0FE', '#38BDF8', '#818CF8'], {
      kind: 'shard',
      speedMin: 85,
      speedMax: 245,
      delayBase: slash2At,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 24, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 110,
      speedMax: 295,
      delayBase: slash2At,
    });
  },

  // 2. ★ REBURST: คมมีดเร้นเงา (Vanish Strike) — สลายเงา -> ล็อกเป้า -> ร่างเงาตัดหลัง -> หยุดเก็บดาบ 120ms -> ระเบิดรอยฟัน 3 เส้น
  vanish_strike(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2120);
    const hitPt = hitPoints[0] || fxCenter;
    const dx = hitPt.x - fxOrigin.x;
    const dy = hitPt.y - fxOrigin.y;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;

    const lockStart = 200;
    const passStartAt = 420;
    const passEndAt = 680;
    const glintAt = 750;
    const burstAt = 800; // ตรง impactMs = 800ms

    // 0-240ms: เมเปิ้ลสลายร่างเป็นหมอกครามดำตรงจุดเริ่มต้น
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 18, ['#0F172A', '#312E81', '#548CA6'], {
      kind: 'smoke',
      speedMin: 16,
      speedMax: 68,
      sizeMin: 46,
      sizeMax: 88,
      lifeMin: 600,
      lifeMax: 1050,
    });
    fx.addShockwave(fxOrigin.x, fxOrigin.y, '#818CF8', 46, 5, 0, 380, 0.88);

    // 200-800ms: ตราเล็งลอบสังหารสีคริมสันล็อกกลางเป้าหมาย
    const lockSigil = fx.addSigil(
      'maple',
      hitPt.x,
      hitPt.y,
      44,
      {
        primaryHex: '#FB7185',
        secondaryHex: '#818CF8',
        tertiaryHex: '#CFF0FE',
        outerSpeed: -1.7,
        midSpeed: 2.3,
      },
      1050
    );
    lockSigil.container.visible = false;

    // 420-680ms: ร่างเงาลอบสังหารพุ่งวาบเฉือนตัดหลังเป้าหมาย แล้วหยุดยืนเก็บดาบที่ปลายทาง
    const startPass = { x: hitPt.x - ux * 68, y: hitPt.y - uy * 68 };
    const endPass = { x: hitPt.x + ux * 74, y: hitPt.y + uy * 74 };
    const phantom = createPhantomSilhouetteNode('#FB7185', '#090B14', 1.08);
    phantom.alpha = 0;

    // ประกายเก็บดาบแบบอนิเมะ (750ms)
    const sheathStar = new Sprite(getStarTexture('#FFFFFF'));
    sheathStar.anchor.set(0.5);
    sheathStar.position.set(endPass.x, endPass.y - 6);
    sheathStar.width = 58;
    sheathStar.height = 58;
    sheathStar.alpha = 0;
    sheathStar.blendMode = 'add';

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG, phantom, sheathStar);

    // แนวเส้นฟันบางๆ 3 เส้นที่ค้างรอจังหวะระเบิดระหว่าง 580-800ms
    const wireAngles = [0.7, -0.7, 0];

    fx.addUpdater((mt) => {
      dynamicG.clear();
      lockSigil.container.visible = mt >= lockStart && mt <= burstAt + 120;

      // ร่างเงาพุ่งตัดหลัง (420 -> 680ms) แล้วหยุดนิ่งเก็บดาบจนถึง 880ms
      if (mt >= passStartAt && mt <= burstAt + 220) {
        const moveP = easeOutCubic(Math.min(1, (mt - passStartAt) / (passEndAt - passStartAt)));
        const px = startPass.x + (endPass.x - startPass.x) * moveP;
        const py = startPass.y + (endPass.y - startPass.y) * moveP;
        phantom.position.set(px, py);
        phantom.alpha =
          mt < passStartAt + 70
            ? (mt - passStartAt) / 70
            : mt < burstAt + 40
              ? 0.94
              : Math.max(0, 0.94 * (1 - (mt - (burstAt + 40)) / 180));

        // หางผ้าคลุมเงาคริมสัน-น้ำแข็งตอนพุ่งตัดผ่าน
        if (mt <= passEndAt + 120) {
          const tailFade = mt <= passEndAt ? 1 : Math.max(0, 1 - (mt - passEndAt) / 120);
          const tailP = Math.max(0, moveP - 0.65);
          const tx = startPass.x + (endPass.x - startPass.x) * tailP;
          const ty = startPass.y + (endPass.y - startPass.y) * tailP;
          dynamicG.moveTo(tx, ty).lineTo(px, py);
          dynamicG.stroke({ width: 16, color: hexToInt('#FB7185'), alpha: 0.4 * tailFade, cap: 'round' });
          dynamicG.moveTo(tx, ty).lineTo(px, py);
          dynamicG.stroke({ width: 4.5, color: hexToInt('#CFF0FE'), alpha: 0.88 * tailFade, cap: 'round' });
        }
      } else {
        phantom.alpha = 0;
      }

      // เส้นรอยคมมีดบางๆ 3 เส้นค้างกลางตัวศัตรูช่วงหยุดหายใจ (580-800ms)
      if (mt >= 580 && mt < burstAt) {
        const tension = (mt - 580) / (burstAt - 580);
        const halfL = 54 + tension * 18;
        for (let i = 0; i < wireAngles.length; i++) {
          const a = wireAngles[i];
          dynamicG
            .moveTo(hitPt.x - Math.cos(a) * halfL, hitPt.y - Math.sin(a) * halfL)
            .lineTo(hitPt.x + Math.cos(a) * halfL, hitPt.y + Math.sin(a) * halfL);
          dynamicG.stroke({
            width: 1.5 + tension * 1.4,
            color: i === 0 ? hexToInt('#FB7185') : 0xffffff,
            alpha: 0.45 + tension * 0.52,
            cap: 'round',
          });
        }
      }

      // แสงแวบคลิกเก็บดาบ (750-870ms)
      if (mt >= glintAt && mt <= glintAt + 130) {
        const gp = (mt - glintAt) / 130;
        sheathStar.alpha = Math.sin(gp * Math.PI);
        sheathStar.scale.set(0.45 + Math.sin(gp * Math.PI) * 0.95);
        sheathStar.rotation = gp * 2.2;
      } else {
        sheathStar.alpha = 0;
      }
    });

    // 800ms (ระเบิดพร้อมกัน!): รอยฟันกากบาท 3 เส้น + ช็อกเวฟ + เศษกระจกและประกาย
    const cut1 = new Sprite(getTaperedCutTexture('#FB7185', '#FFF1F2'));
    cut1.anchor.set(0.5);
    cut1.position.set(hitPt.x, hitPt.y);
    cut1.width = 148;
    cut1.height = 34;
    cut1.rotation = 0.7;
    cut1.blendMode = 'add';
    fx.addSlash(cut1, burstAt, 640);

    const cut2 = new Sprite(getTaperedCutTexture('#38BDF8', '#FFFFFF'));
    cut2.anchor.set(0.5);
    cut2.position.set(hitPt.x, hitPt.y);
    cut2.width = 148;
    cut2.height = 34;
    cut2.rotation = -0.7;
    cut2.blendMode = 'add';
    fx.addSlash(cut2, burstAt + 20, 640);

    const cut3 = new Sprite(getTaperedCutTexture('#818CF8', '#FFFFFF'));
    cut3.anchor.set(0.5);
    cut3.position.set(hitPt.x, hitPt.y);
    cut3.width = 166;
    cut3.height = 28;
    cut3.rotation = 0;
    cut3.blendMode = 'add';
    fx.addSlash(cut3, burstAt + 40, 580);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 32, 184, burstAt, 560, 0.98);
    fx.addGlowBurst(hitPt.x, hitPt.y, '#CFF0FE', 22, 136, burstAt + 25, 500, 0.9);
    fx.addShockwave(hitPt.x, hitPt.y, '#FB7185', 12, 86, burstAt, 620, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 10, 68, burstAt + 55, 560, 0.88);
    fx.spawnParticles(hitPt.x, hitPt.y, 26, ['#CFF0FE', '#FB7185', '#818CF8'], {
      kind: 'shard',
      delayBase: burstAt,
      speedMin: 90,
      speedMax: 265,
      sizeMin: 14,
      sizeMax: 26,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 24, ['#FB7185', '#CFF0FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: burstAt,
      speedMin: 120,
      speedMax: 315,
    });
  },

  // 3. ★ REBURST: เงาเลือนหลบหลีก (Shadow Evasion) — กระจกหกเหลี่ยมค่อยๆ ร้าวรอบร่างหลอก (0-240ms) -> แตกละเอียดช้าๆ ตอนถอยหลบ
  shadow_evasion(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1860);
    const shatterAt = 240;

    // เงาร่างหลอกในกรอบกระจกหกเหลี่ยมที่รับแรงกระแทกแล้วร้าวขยายออกก่อนแตก
    const decoyWrap = new Container();
    decoyWrap.position.set(fxOrigin.x, fxOrigin.y);
    const decoySilhouette = createPhantomSilhouetteNode('#CFF0FE', '#1E293B', 1.02);
    const mirrorG = new Graphics();
    mirrorG.blendMode = 'add';
    decoyWrap.addChild(decoySilhouette, mirrorG);

    const dashG = new Graphics();
    dashG.blendMode = 'add';
    fx.addChild(dashG, decoyWrap);

    const hexPts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 6;
      hexPts.push(Math.cos(a) * 42, Math.sin(a) * 42);
    }

    // ตราเงาเมเปิ้ลปลายทางโผล่ตอนดีดตัวถอยถึงจุดหมาย
    const destSigil = fx.addSigil(
      'maple',
      fxDest.x,
      fxDest.y,
      42,
      { primaryHex: '#CFF0FE', secondaryHex: '#818CF8', tertiaryHex: '#38BDF8', outerSpeed: 1.15, midSpeed: -1.55 },
      1680
    );
    destSigil.container.visible = false;

    fx.addUpdater((mt) => {
      mirrorG.clear();
      dashG.clear();

      if (mt < shatterAt) {
        // 0-240ms: กระจกสั่นรับแรงกระแทกและรอยร้าวค่อยๆ ลามจากจุดกลางออก 6 แฉก
        const p = mt / shatterAt;
        const vib = p > 0.35 ? (Math.random() - 0.5) * 4.5 * p : 0;
        decoyWrap.alpha = Math.min(1, mt / 55);
        decoyWrap.position.set(fxOrigin.x + vib, fxOrigin.y + vib * 0.7);
        decoyWrap.scale.set(0.88 + easeOutExpo(Math.min(1, p / 0.4)) * 0.14);

        mirrorG.poly(hexPts).fill({ color: hexToInt('#548CA6'), alpha: 0.28 + p * 0.14 });
        mirrorG.poly(hexPts).stroke({ width: 2.8, color: hexToInt('#CFF0FE'), alpha: 0.96 });

        const crackLen = 42 * easeOutCubic(p);
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2 + 0.12;
          const midR = crackLen * 0.55;
          const mx = Math.cos(a + 0.18) * midR;
          const my = Math.sin(a + 0.18) * midR;
          const ex = Math.cos(a) * crackLen;
          const ey = Math.sin(a) * crackLen;
          mirrorG.moveTo(0, 0).lineTo(mx, my).lineTo(ex, ey);
          mirrorG.stroke({ width: 1.8 + p * 1.2, color: 0xffffff, alpha: 0.95 });
        }
      } else {
        decoyWrap.alpha = 0;
      }

      // 240-720ms: เส้นเงาดีดตัวถอยหลังไปที่ fxDest
      if (mt >= shatterAt && mt <= shatterAt + 520) {
        const lt = mt - shatterAt;
        const reach = easeOutCubic(Math.min(1, lt / 200));
        const fade = lt < 220 ? 0.92 : Math.max(0, 0.92 * (1 - (lt - 220) / 300));
        if (Math.hypot(fxDest.x - fxOrigin.x, fxDest.y - fxOrigin.y) > 6 && fade > 0.01) {
          const curX = fxOrigin.x + (fxDest.x - fxOrigin.x) * reach;
          const curY = fxOrigin.y + (fxDest.y - fxOrigin.y) * reach;
          dashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
          dashG.stroke({ width: 10, color: hexToInt('#818CF8'), alpha: fade * 0.55, cap: 'round' });
          dashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
          dashG.stroke({ width: 3.6, color: hexToInt('#CFF0FE'), alpha: fade, cap: 'round' });
        }
      }

      if (mt >= shatterAt + 120) {
        destSigil.container.visible = true;
      }
    });

    // 240ms: กระจกแตกละเอียดเป็นเศษกระจกสีเงิน-ครามปลิวช้าๆ สวยๆ
    fx.addGlowBurst(fxOrigin.x, fxOrigin.y, '#CFF0FE', 22, 134, shatterAt, 460, 0.9);
    fx.addShockwave(fxOrigin.x, fxOrigin.y, '#CFF0FE', 10, 72, shatterAt, 560, 0.92);
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 32, ['#CFF0FE', '#90C4DA', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      speedMin: 48,
      speedMax: 185,
      drag: 0.96,
      delayBase: shatterAt,
      lifeMin: 740,
      lifeMax: 1320,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(fxOrigin.x, fxOrigin.y, 12, ['#334155', '#548CA6'], {
      kind: 'smoke',
      delayBase: shatterAt,
      speedMin: 20,
      speedMax: 74,
      sizeMin: 42,
      sizeMax: 82,
    });

    fx.addShockwave(fxDest.x, fxDest.y, '#CFF0FE', 10, 62, shatterAt + 140, 620, 0.9);
    fx.spawnParticles(fxDest.x, fxDest.y, 20, ['#CFF0FE', '#818CF8', '#FFFFFF'], {
      kind: 'star',
      delayBase: shatterAt + 140,
    });
  },

  // 4. ★ REBURST: ย่างก้าวพริบตา (Blink Step) — กรีดรอยแยกแนวตั้งดูดเข้า (0-240ms) -> พุ่งข้ามมิติ -> ฉีกเปิดปลายทาง (340ms)
  blink_step(fx, { fxOrigin, fxDest }) {
    fx.setDuration(1860);
    const arriveAt = 340;

    // รอยแยกต้นทางค่อยๆ กรีดเปิดและดูดเข้า
    fx.addSigil(
      'maple',
      fxOrigin.x,
      fxOrigin.y,
      42,
      { primaryHex: '#818CF8', secondaryHex: '#548CA6', tertiaryHex: '#CFF0FE', outerSpeed: 1.6, midSpeed: -2.2 },
      980
    );
    fx.addBloom(createPixiRift(fxOrigin.x, fxOrigin.y, '#818CF8', '#CFF0FE', 1.18), 0, 1.16, 0, 960);

    // รอยแยกปลายทางฉีกเปิดตอนเมเปิ้ลโผล่ที่ 340ms
    const destSigil = fx.addSigil(
      'maple',
      fxDest.x,
      fxDest.y,
      48,
      { primaryHex: '#CFF0FE', secondaryHex: '#38BDF8', tertiaryHex: '#818CF8', outerSpeed: -1.8, midSpeed: 2.4 },
      1680
    );
    destSigil.container.visible = false;
    fx.addBloom(createPixiRift(fxDest.x, fxDest.y, '#38BDF8', '#FFFFFF', 1.44), arriveAt, 1.28, 0, 1280);

    // เศษคริสตัล 10 ชิ้นถูกดูดเข้าหารอยแยกต้นทางช่วง 0-240ms
    const pullShards = Array.from({ length: 10 }).map((_, i) => {
      const sp = new Sprite(getShardTexture(i % 2 === 0 ? '#CFF0FE' : '#818CF8', '#FFFFFF'));
      sp.anchor.set(0.5);
      const sz = rand(12, 20);
      sp.width = sz * 1.15;
      sp.height = sz * 0.7;
      sp.alpha = 0;
      sp.blendMode = 'add';
      fx.addChild(sp);
      return {
        node: sp,
        ang: (i / 10) * Math.PI * 2 + rand(-0.2, 0.2),
        dist0: rand(44, 68),
      };
    });

    const flashG = new Graphics();
    flashG.blendMode = 'add';
    fx.addChild(flashG);

    fx.addUpdater((mt) => {
      flashG.clear();

      // ดูดเศษคริสตัลเข้ารอยแยกต้นทาง (0-240ms)
      for (const ps of pullShards) {
        if (mt < 250) {
          const p = easeInOutCubic(mt / 250);
          const r = ps.dist0 * (1 - p);
          ps.node.position.set(
            fxOrigin.x + Math.cos(ps.ang + p * 1.6) * r,
            fxOrigin.y + Math.sin(ps.ang + p * 1.6) * r
          );
          ps.node.rotation = ps.ang + p * 4;
          ps.node.alpha = Math.sin(p * Math.PI) * 0.95;
        } else {
          ps.node.alpha = 0;
        }
      }

      // แฟลชปริซึม 3 ชั้นพุ่งเชื่อมจากต้นทาง -> ปลายทาง (210-640ms)
      if (mt >= 210 && mt <= 640) {
        const lt = mt - 210;
        const reach = easeOutExpo(Math.min(1, lt / 130));
        const a = lt < 180 ? 1 : Math.max(0, 1 - (lt - 180) / 250);
        const curX = fxOrigin.x + (fxDest.x - fxOrigin.x) * reach;
        const curY = fxOrigin.y + (fxDest.y - fxOrigin.y) * reach;
        flashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashG.stroke({ width: 14, color: hexToInt('#818CF8'), alpha: a * 0.62, cap: 'round' });
        flashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashG.stroke({ width: 5.5, color: hexToInt('#CFF0FE'), alpha: a * 0.94, cap: 'round' });
        flashG.moveTo(fxOrigin.x, fxOrigin.y).lineTo(curX, curY);
        flashG.stroke({ width: 2.2, color: 0xffffff, alpha: a, cap: 'round' });
      }

      if (mt >= arriveAt) {
        destSigil.container.visible = true;
      }
    });

    fx.addShockwave(fxOrigin.x, fxOrigin.y, '#818CF8', 48, 6, 20, 380, 0.9);
    fx.addGlowBurst(fxDest.x, fxDest.y, '#CFF0FE', 24, 152, arriveAt, 520, 0.95);
    fx.addShockwave(fxDest.x, fxDest.y, '#CFF0FE', 10, 84, arriveAt, 720, 0.96);
    fx.addShockwave(fxDest.x, fxDest.y, '#818CF8', 6, 62, arriveAt + 75, 640, 0.88);
    fx.spawnParticles(fxDest.x, fxDest.y, 28, ['#CFF0FE', '#38BDF8', '#818CF8', '#FFFFFF'], {
      kind: 'shard',
      delayBase: arriveAt,
      speedMin: 68,
      speedMax: 225,
      sizeMin: 12,
      sizeMax: 24,
    });
    fx.spawnParticles(fxDest.x, fxDest.y, 16, ['#CFF0FE', '#38BDF8', '#FFFFFF'], {
      kind: 'star',
      delayBase: arriveAt + 20,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 5. ★ REBURST 3 องก์: คราสเงาสะบั้นชีพ (Phantom Eclipse)
  // องก์ 1 (0-550ms): วงจันทรุปราคาครามดำค่อยๆ แผ่คลุม 5×5 + ร่างเงา 4 ร่างโผล่ล้อม 4 มุม
  // องก์ 2 (550-1350ms): ร่างเงาวาร์ปเฉือนสลับมุม 6 จังหวะ ทิ้งเส้นคมมีดสีเงิน-ฟ้าค้างกลางอากาศ
  // องก์ 3 (1350-3050ms): หยุดหายใจ 150ms + แสงเก็บดาบ (1470ms) -> จันทร์เสี้ยวยักษ์คริมสัน-น้ำแข็งผ่ากลางวง + กระจกคราสแตกทั้ง 5×5!
  phantom_eclipse(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(3050);
    const climaxAt = 1550; // ตรง impactMs = 1560ms

    // องก์ 1: หมอกเงาครามดำหนาทึบ + ตราคมมีดเมเปิ้ลยักษ์
    fx.spawnParticles(fxCenter.x, fxCenter.y, 22, ['#090B12', '#1E1B4B', '#312E81'], {
      kind: 'smoke',
      speedMin: 18,
      speedMax: 84,
      spread: areaR * 0.66,
      sizeMin: 78,
      sizeMax: 146,
      lifeMin: 1500,
      lifeMax: 2800,
    });

    fx.addSigil(
      'maple',
      fxCenter.x,
      fxCenter.y,
      areaR * 1.05,
      {
        primaryHex: '#38BDF8',
        secondaryHex: '#818CF8',
        tertiaryHex: '#CFF0FE',
        intense: true,
        outerSpeed: 0.56,
        midSpeed: -0.92,
      },
      2880
    );

    // ดวงจันทร์คราสกลางวง (ขยายในองก์ 1 -> หดเกร็งช่วงหยุดหายใจ -> แตกกระจายที่ 1550ms)
    const eclipseWrap = new Container();
    eclipseWrap.position.set(fxCenter.x, fxCenter.y);
    const ecG = new Graphics();
    eclipseWrap.addChild(ecG);
    fx.addChild(eclipseWrap);

    // ร่างเงา 4 มุมล้อมกรอบ 5×5 โผล่ขึ้นในองก์ 1 (140-440ms)
    const cornerRadius = areaR * 0.88;
    const cornerPhantoms = [
      { ang: -Math.PI * 0.75, appearAt: 140 },
      { ang: -Math.PI * 0.25, appearAt: 210 },
      { ang: Math.PI * 0.25, appearAt: 280 },
      { ang: Math.PI * 0.75, appearAt: 350 },
    ].map((c) => {
      const px = fxCenter.x + Math.cos(c.ang) * cornerRadius;
      const py = fxCenter.y + Math.sin(c.ang) * cornerRadius;
      const node = createPhantomSilhouetteNode('#38BDF8', '#090B14', 1.04);
      node.position.set(px, py);
      node.alpha = 0;
      fx.addChild(node);
      fx.addShockwave(px, py, '#818CF8', 6, 36, c.appearAt, 360, 0.8);
      return { node, x: px, y: py, appearAt: c.appearAt };
    });

    // องก์ 2: คอมโบวาร์ปเฉือนสลับมุม 6 จังหวะ (550 / 680 / 810 / 940 / 1070 / 1200ms)
    const chordSpecs = [
      { a1: -Math.PI * 0.82, a2: Math.PI * 0.14, startAt: 550, hex: '#38BDF8' },
      { a1: Math.PI * 0.14, a2: -Math.PI * 0.22, startAt: 680, hex: '#CFF0FE' },
      { a1: -Math.PI * 0.22, a2: Math.PI * 0.76, startAt: 810, hex: '#818CF8' },
      { a1: Math.PI * 0.76, a2: -Math.PI * 0.56, startAt: 940, hex: '#38BDF8' },
      { a1: -Math.PI * 0.56, a2: Math.PI * 0.44, startAt: 1070, hex: '#CFF0FE' },
      { a1: Math.PI * 0.44, a2: -Math.PI * 0.94, startAt: 1200, hex: '#FB7185' },
    ].map((ch) => {
      const rEdge = areaR * 0.98;
      const pStart = { x: fxCenter.x + Math.cos(ch.a1) * rEdge, y: fxCenter.y + Math.sin(ch.a1) * rEdge };
      const pEnd = { x: fxCenter.x + Math.cos(ch.a2) * rEdge, y: fxCenter.y + Math.sin(ch.a2) * rEdge };
      const mid = { x: (pStart.x + pEnd.x) / 2, y: (pStart.y + pEnd.y) / 2 };
      const rad = Math.atan2(pEnd.y - pStart.y, pEnd.x - pStart.x);

      // ประกายเฉือนคมมีดสั้นๆ ตรงจุดตัดแต่ละครั้ง
      const miniCut = new Sprite(getTaperedCutTexture(ch.hex, '#FFFFFF'));
      miniCut.anchor.set(0.5);
      miniCut.position.set(mid.x, mid.y);
      miniCut.rotation = rad;
      miniCut.width = areaR * 1.9;
      miniCut.height = 24;
      miniCut.blendMode = 'add';
      fx.addSlash(miniCut, ch.startAt + 35, 360);

      fx.spawnParticles(mid.x, mid.y, 8, [ch.hex, '#FFFFFF'], {
        kind: 'spark',
        delayBase: ch.startAt + 35,
        speedMin: 80,
        speedMax: 210,
        sizeMin: 11,
        sizeMax: 20,
      });

      return { ...ch, pStart, pEnd, glideDur: 115 };
    });

    // ร่างเงาตัววิ่งเฉือนในองก์ 2
    const dashPhantom = createPhantomSilhouetteNode('#CFF0FE', '#060916', 1.14);
    dashPhantom.alpha = 0;

    // ประกายเก็บดาบกลางวงตอนจังหวะหยุดหายใจ (1470ms)
    const centerGlint = new Sprite(getStarTexture('#FFFFFF'));
    centerGlint.anchor.set(0.5);
    centerGlint.position.set(fxCenter.x, fxCenter.y);
    centerGlint.width = 92;
    centerGlint.height = 92;
    centerGlint.alpha = 0;
    centerGlint.blendMode = 'add';

    const slashWireG = new Graphics();
    slashWireG.blendMode = 'add';
    fx.addChild(slashWireG, dashPhantom, centerGlint);

    fx.addUpdater((mt) => {
      ecG.clear();
      slashWireG.clear();

      // 1. วาดดวงจันทร์คราส (ขยาย 0-550ms -> เกร็ง 1350-1550ms -> แตกหายที่ 1550ms)
      if (mt < climaxAt + 120) {
        const openP = easeOutExpo(Math.min(1, mt / 520));
        const tenseP = mt >= 1350 && mt < climaxAt ? (mt - 1350) / (climaxAt - 1350) : 0;
        const shatterFade = mt >= climaxAt ? Math.max(0, 1 - (mt - climaxAt) / 120) : 1;
        const sc = (0.18 + openP * 0.82) * (1 - tenseP * 0.08) * (1 + (1 - shatterFade) * 0.18);
        eclipseWrap.scale.set(sc);
        eclipseWrap.rotation = -(mt / 1000) * 0.35;

        const rOuter = areaR * 0.94;
        ecG.circle(0, 0, rOuter).fill({ color: 0x050712, alpha: 0.66 * shatterFade });
        ecG.circle(0, 0, rOuter).stroke({
          width: 10,
          color: hexToInt(tenseP > 0 ? '#FB7185' : '#818CF8'),
          alpha: 0.56 * shatterFade,
        });
        ecG.circle(0, 0, rOuter).stroke({ width: 3.6, color: hexToInt('#38BDF8'), alpha: 0.95 * shatterFade });

        // ดวงจันทร์มืดซ้อนกลางคราส
        ecG.circle(10, -8, areaR * 0.45).fill({ color: 0x04060d, alpha: 0.94 * shatterFade });
        ecG.circle(10, -8, areaR * 0.45).stroke({
          width: 3.2,
          color: hexToInt(tenseP > 0 ? '#FB7185' : '#CFF0FE'),
          alpha: 0.94 * shatterFade,
        });

        // รอยร้าวบนดวงจันทร์คราสช่วงใกล้แตก (1380-1550ms)
        if (tenseP > 0.15) {
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * Math.PI * 2 + 0.3;
            const len = rOuter * 0.85 * tenseP;
            ecG.moveTo(0, 0).lineTo(Math.cos(a) * len, Math.sin(a) * len);
            ecG.stroke({ width: 2.2, color: 0xffffff, alpha: tenseP * 0.85 * shatterFade });
          }
        }
      }

      // 2. ร่างเงา 4 มุมล้อมวง (ค้างตั้งแต่โผล่จนถึงองก์ 3)
      for (const cp of cornerPhantoms) {
        if (mt < cp.appearAt || mt > climaxAt + 180) {
          cp.node.alpha = 0;
        } else if (mt < climaxAt) {
          const a = Math.min(0.86, ((mt - cp.appearAt) / 140) * 0.86);
          cp.node.alpha = a;
        } else {
          cp.node.alpha = Math.max(0, 0.86 * (1 - (mt - climaxAt) / 180));
        }
      }

      // 3. องก์ 2: วาร์ปเฉือน 6 จังหวะ + เส้นคมมีดค้างกลางอากาศจนถึงวินาทีระเบิด 1550ms
      let activeGlide = false;
      for (const ch of chordSpecs) {
        if (mt < ch.startAt) continue;

        const lt = mt - ch.startAt;
        if (lt <= ch.glideDur) {
          activeGlide = true;
          const u = easeOutCubic(lt / ch.glideDur);
          const curX = ch.pStart.x + (ch.pEnd.x - ch.pStart.x) * u;
          const curY = ch.pStart.y + (ch.pEnd.y - ch.pStart.y) * u;
          dashPhantom.alpha = 0.96;
          dashPhantom.position.set(curX, curY);

          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(curX, curY);
          slashWireG.stroke({ width: 10, color: hexToInt(ch.hex), alpha: 0.55, cap: 'round' });
          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(curX, curY);
          slashWireG.stroke({ width: 3.2, color: 0xffffff, alpha: 0.96, cap: 'round' });
        } else if (mt < climaxAt + 240) {
          // เส้นคมมีดค้างกลางอากาศ -> สว่างวาบช่วงหยุดหายใจ -> แตกหายหลังคลื่นผ่า
          const isPause = mt >= 1350 && mt < climaxAt;
          const postFade = mt >= climaxAt ? Math.max(0, 1 - (mt - climaxAt) / 240) : 1;
          const glowW = isPause ? 5.2 : 2.6;
          const alpha = (isPause ? 0.92 : 0.62) * postFade;

          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(ch.pEnd.x, ch.pEnd.y);
          slashWireG.stroke({ width: glowW * 1.9, color: hexToInt(ch.hex), alpha: alpha * 0.45, cap: 'round' });
          slashWireG.moveTo(ch.pStart.x, ch.pStart.y).lineTo(ch.pEnd.x, ch.pEnd.y);
          slashWireG.stroke({ width: glowW * 0.72, color: 0xffffff, alpha, cap: 'round' });
        }
      }
      if (!activeGlide) {
        dashPhantom.alpha = 0;
      }

      // 4. แสงแวบเก็บดาบกลางวง (1460-1610ms)
      if (mt >= 1460 && mt <= 1610) {
        const gp = (mt - 1460) / 150;
        centerGlint.alpha = Math.sin(gp * Math.PI);
        centerGlint.scale.set(0.4 + Math.sin(gp * Math.PI) * 1.35);
        centerGlint.rotation = gp * 2.6;
      } else {
        centerGlint.alpha = 0;
      }
    });

    // องก์ 3 (1550ms ไคลแมกซ์): จันทร์เสี้ยวยักษ์คริมสัน-น้ำแข็งผ่ากลางวงทีเดียว + กระจกคราสแตกละเอียดทั้ง 5×5!
    const giantCrescent1 = new Sprite(getCrescentTexture('#FB7185', '#FFFFFF', 215));
    giantCrescent1.anchor.set(0.5);
    giantCrescent1.position.set(fxCenter.x, fxCenter.y);
    giantCrescent1.width = areaR * 2.55;
    giantCrescent1.height = areaR * 2.55;
    giantCrescent1.rotation = -0.95;
    giantCrescent1.blendMode = 'add';
    fx.addSlash(giantCrescent1, climaxAt, 820, 2.9);

    const giantCrescent2 = new Sprite(getCrescentTexture('#38BDF8', '#CFF0FE', 195));
    giantCrescent2.anchor.set(0.5);
    giantCrescent2.position.set(fxCenter.x, fxCenter.y);
    giantCrescent2.width = areaR * 2.25;
    giantCrescent2.height = areaR * 2.25;
    giantCrescent2.rotation = 2.15;
    giantCrescent2.blendMode = 'add';
    fx.addSlash(giantCrescent2, climaxAt + 35, 780, -2.6);

    const finalCleave = new Sprite(getTaperedCutTexture('#FB7185', '#FFFFFF'));
    finalCleave.anchor.set(0.5);
    finalCleave.position.set(fxCenter.x, fxCenter.y);
    finalCleave.width = areaR * 2.8;
    finalCleave.height = 56;
    finalCleave.rotation = -0.32;
    finalCleave.blendMode = 'add';
    fx.addSlash(finalCleave, climaxAt + 15, 760);

    // ระเบิดรอยฟันเสริมลงบนศัตรูทุกตัวในวง
    for (const pt of hitPoints) {
      if (Math.hypot(pt.x - fxCenter.x, pt.y - fxCenter.y) < 12) continue;
      fx.addGlowBurst(pt.x, pt.y, '#FB7185', 22, 130, climaxAt + 30, 500, 0.92);
      fx.addShockwave(pt.x, pt.y, '#CFF0FE', 8, 56, climaxAt + 30, 500, 0.85);
    }

    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FFFFFF', 56, areaR * 2.5, climaxAt, 760, 0.98);
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FB7185', 44, areaR * 2.2, climaxAt + 40, 860, 0.9);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#FB7185', 22, areaR * 1.24, climaxAt, 1080, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#38BDF8', 18, areaR * 1.34, climaxAt + 110, 1060, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#818CF8', 14, areaR * 1.44, climaxAt + 220, 1020, 0.88);

    // กระจกจันทรุปราคาแตกละเอียดกระจายเต็มพื้นที่ 5×5
    fx.spawnParticles(fxCenter.x, fxCenter.y, 48, ['#CFF0FE', '#38BDF8', '#818CF8', '#FB7185', '#FFFFFF'], {
      kind: 'shard',
      speedMin: 85,
      speedMax: 310,
      drag: 0.955,
      delayBase: climaxAt,
      lifeMin: 850,
      lifeMax: 1450,
      spread: areaR * 0.42,
      sizeMin: 14,
      sizeMax: 32,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 40, ['#FB7185', '#CFF0FE', '#818CF8', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 120,
      speedMax: 340,
      delayBase: climaxAt,
      sizeMin: 14,
      sizeMax: 28,
    });
  },
};