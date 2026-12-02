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
  getTaperedCutTexture,
  hexToInt,
  rand,
  sampleJaggedPath,
} from './pixiPrimitives.js';

export const PIXI_PILOT_STYLES = new Set([
  'luminous_bolt',
  'forked_lightning',
  'lightning_shackles',
  'wrath_of_lightning',
  'cataclysmic_horizon',
]);

// วาดหอกง่ามสายฟ้า 3 แฉก (Trident) หันไปทางแกน +X
function drawLightningTrident(g, scale = 1, alpha = 1) {
  if (alpha <= 0.01) return;
  const s = scale;

  // ด้ามหอกยาวเรืองแสง 3 ชั้น
  const shaft = (w, col, a) => {
    g.moveTo(-46 * s, 0).lineTo(44 * s, 0);
    g.stroke({ width: w, color: col, alpha: a * alpha, cap: 'round' });
  };
  shaft(12 * s, hexToInt('#38BDF8'), 0.36);
  shaft(5.2 * s, hexToInt('#FFD758'), 0.92);
  shaft(2.2 * s, 0xffffff, 1.0);

  // คอหอกทรงกากบาทค้ำ 3 แฉก
  g.moveTo(14 * s, -15 * s)
    .quadraticCurveTo(22 * s, 0, 14 * s, 15 * s);
  g.stroke({ width: 5.5 * s, color: hexToInt('#38BDF8'), alpha: 0.55 * alpha, cap: 'round' });
  g.moveTo(14 * s, -15 * s)
    .quadraticCurveTo(22 * s, 0, 14 * s, 15 * s);
  g.stroke({ width: 2.6 * s, color: hexToInt('#FFF7AE'), alpha: 0.95 * alpha, cap: 'round' });

  // แฉกกลาง (ยาวและแหลมที่สุด)
  g.moveTo(20 * s, -4.5 * s)
    .lineTo(54 * s, 0)
    .lineTo(20 * s, 4.5 * s)
    .closePath();
  g.fill({ color: hexToInt('#FFD758'), alpha: 0.92 * alpha });
  g.stroke({ width: 1.6 * s, color: 0xffffff, alpha });

  // แฉกบนและแฉกล่าง (โค้งกางออกแล้วแหลมพุ่งไปข้างหน้า)
  for (const dir of [-1, 1]) {
    g.moveTo(15 * s, dir * 13 * s)
      .quadraticCurveTo(29 * s, dir * 18 * s, 45 * s, dir * 9 * s)
      .quadraticCurveTo(30 * s, dir * 11 * s, 19 * s, dir * 7 * s)
      .closePath();
    g.fill({ color: hexToInt('#38BDF8'), alpha: 0.9 * alpha });
    g.stroke({ width: 1.4 * s, color: 0xffffff, alpha: 0.92 * alpha });
  }
}

// วาดโครงลูกบอลกรงสายฟ้า 3 แกนทรงกลม (ขนาดครึ่งโทเคน)
function drawCageSphereRings(g, radius, tMs, alpha = 1) {
  if (alpha <= 0.01) return;
  const sec = tMs / 1000;

  // วงนอกสุดของกรงบอล
  g.circle(0, 0, radius).stroke({ width: 3.4, color: hexToInt('#38BDF8'), alpha: 0.45 * alpha });
  g.circle(0, 0, radius).stroke({ width: 1.6, color: 0xffffff, alpha: 0.9 * alpha });

  // วงแหวนไฟฟ้า 3 แกนสานเป็นกรงทรงกลมหมุนไขว้กัน
  const axes = [
    { angle: sec * 2.8, tilt: Math.abs(Math.sin(sec * 3.4)) * 0.65 + 0.28, hex: '#FFD758' },
    { angle: -sec * 2.3 + Math.PI / 3, tilt: Math.abs(Math.cos(sec * 2.9)) * 0.65 + 0.28, hex: '#38BDF8' },
    { angle: sec * 3.1 + (Math.PI * 2) / 3, tilt: Math.abs(Math.sin(sec * 4.1 + 1)) * 0.65 + 0.28, hex: '#A78BFA' },
  ];

  for (const ax of axes) {
    const segs = 20;
    const cosA = Math.cos(ax.angle);
    const sinA = Math.sin(ax.angle);
    for (let i = 0; i <= segs; i++) {
      const a = (i / segs) * Math.PI * 2;
      const lx = Math.cos(a) * radius;
      const ly = Math.sin(a) * radius * ax.tilt;
      const rx = lx * cosA - ly * sinA;
      const ry = lx * sinA + ly * cosA;
      if (i === 0) g.moveTo(rx, ry);
      else g.lineTo(rx, ry);
    }
    g.closePath();
    g.stroke({ width: 2.5, color: hexToInt(ax.hex), alpha: 0.88 * alpha });
  }

  // ประจุสายฟ้าหยักช็อตข้ามผิวลูกบอล
  if (Math.random() < 0.78) {
    const a1 = rand(0, Math.PI * 2);
    const a2 = a1 + rand(1.2, 2.6);
    const pts = sampleJaggedPath(
      { x: Math.cos(a1) * radius, y: Math.sin(a1) * radius },
      { x: Math.cos(a2) * radius, y: Math.sin(a2) * radius },
      4,
      radius * 0.34
    );
    drawLayeredBolt(g, pts, { colorHex: '#FFD758', coreHex: '#FFFFFF', width: 3.4, alpha: 0.92 * alpha });
  }
}

export const PIXI_ELRANDO_HANDLERS = {
  // 1. ★ REBURST: กระสุนแห่งแสง (Luminous Bolt) — บอลสายฟ้า 3 ลูกวนรอบตัว -> ยืดเป็นกระสุนแหลมคมพุ่งยิงทีละนัด
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2120);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;

    // นิยามลูกสายฟ้า 3 ลูก: 0-460ms โคจรรอบตัว -> ยิงทีละลูกที่ 460 / 610 / 760ms (พุ่ง 230ms)
    const specs = [
      {
        phase0: -Math.PI * 0.7,
        fireAt: 460,
        flightDur: 230,
        colorHex: '#FFD758',
        coreHex: '#FFF7AE',
      },
      {
        phase0: -Math.PI * 0.7 + (Math.PI * 2) / 3,
        fireAt: 610,
        flightDur: 230,
        colorHex: '#38BDF8',
        coreHex: '#E0F2FE',
      },
      {
        phase0: -Math.PI * 0.7 + (Math.PI * 4) / 3,
        fireAt: 760,
        flightDur: 230,
        colorHex: '#A78BFA',
        coreHex: '#FFFFFF',
      },
    ];

    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailG);

    const units = specs.map((spec, idx) => {
      // ร่างลูกบอลสายฟ้าตอนหมุนวนรอบตัว
      const orbNode = new Container();
      const orbGlow = new Sprite(getOrbTexture(spec.colorHex, spec.coreHex));
      orbGlow.anchor.set(0.5);
      orbGlow.width = 46;
      orbGlow.height = 46;
      orbGlow.blendMode = 'add';

      const orbStar = new Sprite(getStarTexture('#FFFFFF'));
      orbStar.anchor.set(0.5);
      orbStar.width = 24;
      orbStar.height = 24;
      orbStar.blendMode = 'add';

      const orbCore = new Graphics();
      orbCore.circle(0, 0, 7.5).fill({ color: 0xffffff, alpha: 0.96 });
      orbCore.circle(0, 0, 10).stroke({ width: 2.2, color: hexToInt(spec.colorHex), alpha: 0.92 });
      orbNode.addChild(orbGlow, orbCore, orbStar);
      fx.addChild(orbNode);

      // ร่างกระสุนแหลมคมตอนพุ่งยิงออกไป
      const needleNode = new Container();
      needleNode.alpha = 0;

      const bladeOuter = new Sprite(getTaperedCutTexture(spec.colorHex, '#FFFFFF'));
      bladeOuter.anchor.set(0.5);
      bladeOuter.width = 76;
      bladeOuter.height = 24;
      bladeOuter.blendMode = 'add';

      const bladeSpark = new Sprite(getSparkTexture(spec.coreHex));
      bladeSpark.anchor.set(0.5);
      bladeSpark.x = 6;
      bladeSpark.width = 62;
      bladeSpark.height = 16;
      bladeSpark.blendMode = 'add';

      const tipFlare = new Sprite(getStarTexture('#FFFFFF'));
      tipFlare.anchor.set(0.5);
      tipFlare.x = 24;
      tipFlare.width = 30;
      tipFlare.height = 30;
      tipFlare.blendMode = 'add';

      needleNode.addChild(bladeOuter, bladeSpark, tipFlare);
      fx.addChild(needleNode);

      const hitAt = spec.fireAt + spec.flightDur;

      // เอฟเฟกต์ปะทะปลายทางของแต่ละนัด
      fx.addGlowBurst(p2.x, p2.y, spec.colorHex, 24, idx === 2 ? 175 : 138, hitAt, 480, 0.95);
      fx.addShockwave(p2.x, p2.y, spec.colorHex, 10, idx === 2 ? 84 : 62, hitAt, 540, 0.94);
      fx.spawnParticles(p2.x, p2.y, idx === 2 ? 22 : 14, [spec.colorHex, spec.coreHex, '#FFFFFF'], {
        kind: 'spark',
        delayBase: hitAt,
        speedMin: 100,
        speedMax: 275,
        sizeMin: 13,
        sizeMax: 26,
      });

      return {
        ...spec,
        idx,
        orbNode,
        orbStar,
        needleNode,
        tipFlare,
        hitAt,
        launchPos: null,
        launchFlashed: false,
        history: [],
      };
    });

    // ปิดท้ายนัดที่ 3 ด้วยดาวประกายและคลื่นขาวคม
    fx.addShockwave(p2.x, p2.y, '#FFFFFF', 16, 98, 990, 620, 0.92);
    fx.spawnParticles(p2.x, p2.y, 18, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'star',
      delayBase: 985,
      speedMin: 60,
      speedMax: 215,
      sizeMin: 14,
      sizeMax: 28,
    });

    fx.addUpdater((mt) => {
      trailG.clear();
      const sec = mt / 1000;

      for (const u of units) {
        if (mt < u.fireAt) {
          // ช่วงวนรอบตัวเอลรันโด: ขยายวงออกมาแล้วเร่งความเร็วการหมุนขึ้นเรื่อยๆ
          const spawnP = easeOutExpo(Math.min(1, mt / 160));
          const orbitR = 12 + spawnP * 30;
          const ang = u.phase0 + sec * 6.8 + sec * sec * 5.2;
          const ox = p1.x + Math.cos(ang) * orbitR;
          const oy = p1.y + Math.sin(ang) * orbitR;

          u.orbNode.alpha = Math.min(1, mt / 90);
          u.orbNode.position.set(ox, oy);
          const preFireScale = u.fireAt - mt < 80 ? 1 + (1 - (u.fireAt - mt) / 80) * 0.35 : 1;
          u.orbNode.scale.set(spawnP * preFireScale);
          u.orbStar.rotation = sec * 6;
          u.needleNode.alpha = 0;

          // บันทึกหางวงโคจร 7 เฟรม
          u.history.push({ x: ox, y: oy });
          if (u.history.length > 7) u.history.shift();
          if (u.history.length >= 2) {
            drawLayeredBolt(trailG, u.history, {
              colorHex: u.colorHex,
              coreHex: u.coreHex,
              width: 4.5,
              alpha: 0.72,
            });
          }

          // สายฟ้าเส้นเล็กโยงจากตัวเอลรันโดไปหล่อเลี้ยงบอลที่กำลังวน
          if (Math.random() < 0.35) {
            const link = sampleJaggedPath(p1, { x: ox, y: oy }, 3, 6);
            drawLayeredBolt(trailG, link, {
              colorHex: u.colorHex,
              coreHex: '#FFFFFF',
              width: 2.6,
              alpha: 0.6,
            });
          }
          continue;
        }

        // จังหวะปล่อยนัดนี้: ล็อกพิกัดเริ่มต้นและเปิดแฟลชยิงออก 1 ครั้ง
        if (!u.launchPos) {
          u.launchPos = { x: u.orbNode.x, y: u.orbNode.y };
        }
        if (!u.launchFlashed) {
          u.launchFlashed = true;
          fx.addGlowBurst(u.launchPos.x, u.launchPos.y, u.colorHex, 16, 76, mt, 240, 0.9);
          fx.addShockwave(u.launchPos.x, u.launchPos.y, u.colorHex, 6, 32, mt, 220, 0.8);
        }

        const flightT = mt - u.fireAt;
        if (flightT <= u.flightDur) {
          // แปลงรูปจากบอลเป็นกระสุนแหลมคมพุ่งทะลวงตรงเข้าหาเป้าหมาย
          u.orbNode.alpha = 0;
          const p = easeOutCubic(flightT / u.flightDur);
          const curX = u.launchPos.x + (p2.x - u.launchPos.x) * p;
          const curY = u.launchPos.y + (p2.y - u.launchPos.y) * p;
          const ang = Math.atan2(p2.y - u.launchPos.y, p2.x - u.launchPos.x);

          u.needleNode.alpha = 1;
          u.needleNode.position.set(curX, curY);
          u.needleNode.rotation = ang;
          u.needleNode.scale.set(1.12, 0.92 + Math.sin(flightT * 0.06) * 0.12);
          u.tipFlare.rotation = mt * 0.03;

          // หางสายฟ้าแหลมคมไล่ตามหลังกระสุน
          const tailP = Math.max(0, p - 0.58);
          const tailPt = {
            x: u.launchPos.x + (p2.x - u.launchPos.x) * tailP,
            y: u.launchPos.y + (p2.y - u.launchPos.y) * tailP,
          };
          const boltPts = sampleJaggedPath(tailPt, { x: curX, y: curY }, 5, 7);
          drawLayeredBolt(trailG, boltPts, {
            colorHex: u.colorHex,
            coreHex: u.coreHex,
            width: 8.2,
            alpha: 0.96,
          });
        } else {
          u.orbNode.alpha = 0;
          u.needleNode.alpha = 0;
          // หางสายฟ้าจางค้างกลางอากาศสั้นๆ หลังปะทะ
          const after = flightT - u.flightDur;
          if (after < 240) {
            const fade = 1 - after / 240;
            const afterPts = sampleJaggedPath(u.launchPos, p2, 6, 8 * fade);
            drawLayeredBolt(trailG, afterPts, {
              colorHex: u.colorHex,
              coreHex: u.coreHex,
              width: 5 * fade,
              alpha: fade * 0.68,
            });
          }
        }
      }
    });
  },

  // 2. ★ REBURST: ง่ามสายฟ้า (Forked Lightning) — ก่อรูปหอกง่าม 3 แฉก -> ปาเสียบเป้าแรก -> แตกเป็นสายฟ้าชิ่งศัตรูใกล้เคียง
  forked_lightning(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2150);
    const p1 = fxOrigin;
    const primaryPt = hitPoints[0] || fxCenter;
    const secondaryPts = hitPoints.slice(1);
    const dx = primaryPt.x - p1.x;
    const dy = primaryPt.y - p1.y;
    const ang = Math.atan2(dy, dx);

    const forgeEnd = 300;  // 0-300ms ก่อรูปหอกง่าม 3 แฉกชัดเจน
    const impactAt = 560;  // 300-560ms ปาหอกพุ่งตรงเข้าเสียบเป้าหมายแรก

    // จุดถือหอกง้างด้านหลังตัวเล็กน้อยเพื่อส่งแรงปา
    const holdPt = {
      x: p1.x - Math.cos(ang) * 14,
      y: p1.y - Math.sin(ang) * 14,
    };

    const trident = new Container();
    trident.position.set(holdPt.x, holdPt.y);
    trident.rotation = ang;

    const tridentGlow = new Sprite(getGlowTexture('#38BDF8'));
    tridentGlow.anchor.set(0.5);
    tridentGlow.x = 18;
    tridentGlow.width = 96;
    tridentGlow.height = 56;
    tridentGlow.alpha = 0.72;
    tridentGlow.blendMode = 'add';

    const tridentG = new Graphics();
    tridentG.blendMode = 'add';

    const tridentTipStar = new Sprite(getStarTexture('#FFF7AE'));
    tridentTipStar.anchor.set(0.5);
    tridentTipStar.x = 46;
    tridentTipStar.width = 34;
    tridentTipStar.height = 34;
    tridentTipStar.blendMode = 'add';

    trident.addChild(tridentGlow, tridentG, tridentTipStar);

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG, trident);

    // แรงส่งตอนปาหอกออก
    fx.addShockwave(p1.x, p1.y, '#38BDF8', 8, 46, forgeEnd, 280, 0.88);
    fx.addGlowBurst(p1.x, p1.y, '#FFD758', 18, 84, forgeEnd, 260, 0.88);

    // เป้าหมายแรก: หอกง่ามปักแล้วแตกกระจายเป็นสายฟ้า
    fx.addGlowBurst(primaryPt.x, primaryPt.y, '#FFFFFF', 34, 198, impactAt, 560, 0.98);
    fx.addShockwave(primaryPt.x, primaryPt.y, '#FFD758', 14, 92, impactAt, 660, 0.96);
    fx.addShockwave(primaryPt.x, primaryPt.y, '#38BDF8', 10, 74, impactAt + 55, 600, 0.9);
    fx.spawnParticles(primaryPt.x, primaryPt.y, 28, ['#FFD758', '#38BDF8', '#E0F2FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 115,
      speedMax: 300,
      sizeMin: 14,
      sizeMax: 28,
    });

    const chainPalette = [
      { hex: '#38BDF8', sec: '#A78BFA', core: '#E0F2FE' },
      { hex: '#A78BFA', sec: '#FFD758', core: '#F3E8FF' },
      { hex: '#FFD758', sec: '#38BDF8', core: '#FFF7AE' },
    ];

    // แตกสายฟ้าชิ่งออกจากเป้าหมายแรกไปหาเป้าหมายใกล้เคียงทุกตัว
    if (secondaryPts.length > 0) {
      let prev = primaryPt;
      secondaryPts.forEach((pt, idx) => {
        const c = chainPalette[idx % chainPalette.length];
        const d = impactAt + 75 + idx * 115;

        fx.addBolt(prev, pt, c.hex, {
          jitter: 26,
          width: 12.5,
          delay: d,
          dur: 820,
          branches: 3,
          coreHex: c.core,
        });
        fx.addBolt(prev, pt, c.sec, {
          jitter: 32,
          width: 5.4,
          delay: d + 30,
          dur: 680,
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
            arcInterval: 80,
          },
          1050
        );
        fx.addGlowBurst(pt.x, pt.y, c.hex, 26, 150, d, 520, 0.94);
        fx.addShockwave(pt.x, pt.y, c.hex, 10, 68, d, 580, 0.94);
        fx.spawnParticles(pt.x, pt.y, 20, [c.hex, c.sec, c.core, '#FFFFFF'], {
          kind: 'spark',
          delayBase: d,
          speedMin: 100,
          speedMax: 270,
          sizeMin: 13,
          sizeMax: 26,
        });
        prev = pt;
      });
    } else {
      // กรณีมีศัตรูตัวเดียว: หอกง่ามยังแตกสายฟ้า 3 แฉกกระจายออกรอบจุดปักให้สมชื่อ "ง่ามสายฟ้า"
      [-0.75, 0, 0.75].forEach((offsetAng, idx) => {
        const forkEnd = {
          x: primaryPt.x + Math.cos(ang + offsetAng) * 76,
          y: primaryPt.y + Math.sin(ang + offsetAng) * 76,
        };
        const c = chainPalette[idx % chainPalette.length];
        fx.addBolt(primaryPt, forkEnd, c.hex, {
          jitter: 18,
          width: 8.5,
          delay: impactAt + 40 + idx * 35,
          dur: 640,
          branches: 2,
          coreHex: c.core,
        });
        fx.addGlowBurst(forkEnd.x, forkEnd.y, c.hex, 12, 62, impactAt + 50 + idx * 35, 360, 0.78);
      });
    }

    fx.addUpdater((mt) => {
      dynamicG.clear();
      tridentG.clear();

      if (mt < forgeEnd) {
        // 0-300ms: หล่อหอกง่าม 3 แฉกสว่างชัดข้างตัวพร้อมประจุไฟฟ้าวิ่งตามแฉก
        const p = easeOutExpo(mt / forgeEnd);
        const pullback = Math.sin(p * Math.PI * 0.5) * 10;
        trident.alpha = Math.min(1, mt / 80);
        trident.position.set(
          holdPt.x - Math.cos(ang) * pullback,
          holdPt.y - Math.sin(ang) * pullback
        );
        drawLightningTrident(tridentG, 0.45 + p * 0.72, 1);
        tridentTipStar.rotation = mt * 0.025;
        tridentTipStar.scale.set(0.5 + p * 0.7);

        // ประจุไฟวิ่งเชื่อมระหว่าง 3 แฉกหอก
        if (Math.random() < 0.75) {
          const arcA = { x: 42 * (0.45 + p * 0.72), y: -12 * (0.45 + p * 0.72) };
          const arcB = { x: 42 * (0.45 + p * 0.72), y: 12 * (0.45 + p * 0.72) };
          const cPts = sampleJaggedPath(arcA, arcB, 4, 8);
          drawLayeredBolt(tridentG, cPts, { colorHex: '#38BDF8', coreHex: '#FFFFFF', width: 3.2, alpha: 0.9 });
        }
      } else if (mt <= impactAt) {
        // 300-560ms: ปาหอกง่ามพุ่งตรงทะลวงอากาศเข้าเสียบเป้าหมายแรก
        const u = easeInOutCubic((mt - forgeEnd) / (impactAt - forgeEnd));
        const curX = holdPt.x + (primaryPt.x - holdPt.x) * u;
        const curY = holdPt.y + (primaryPt.y - holdPt.y) * u;

        trident.alpha = 1;
        trident.position.set(curX, curY);
        drawLightningTrident(tridentG, 1.24, 1);
        tridentTipStar.rotation = mt * 0.04;

        // หางสายฟ้าพุ่งตามด้ามหอกเป็นทางตรง
        const tailU = Math.max(0, u - 0.65);
        const tailPt = {
          x: holdPt.x + (primaryPt.x - holdPt.x) * tailU,
          y: holdPt.y + (primaryPt.y - holdPt.y) * tailU,
        };
        const wakePts = sampleJaggedPath(tailPt, { x: curX, y: curY }, 6, 12);
        drawLayeredBolt(dynamicG, wakePts, {
          colorHex: '#FFD758',
          coreHex: '#E0F2FE',
          width: 9.5,
          alpha: 0.94,
        });
      } else if (mt < impactAt + 140) {
        // ปักคาเป้าหมายแรกสั้นๆ แล้วสลายแตกเป็นสายฟ้าชิ่ง
        const fade = 1 - (mt - impactAt) / 140;
        trident.alpha = fade;
        trident.position.set(primaryPt.x, primaryPt.y);
        drawLightningTrident(tridentG, 1.24 + (1 - fade) * 0.28, fade);
      } else {
        trident.alpha = 0;
      }
    });
  },

  // 3. ★ REBURST: อัสนีจองจำ (Lightning Shackles) — บอลกรงสายฟ้าขนาดครึ่งโทเคนปาเป็นเส้นตรง -> ขยายครอบล็อกศัตรู
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints, ts }) {
    fx.setDuration(2240);
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const ang = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);
    const dist = Math.hypot(hitPt.x - p1.x, hitPt.y - p1.y) || 1;

    // ขนาดรัศมีกรงบอล = ครึ่งหนึ่งของโทเคน (เส้นผ่านศูนย์กลาง ~36px บนกริด 64px)
    const cageRadius = Math.max(17, Math.round(ts * 0.28));

    const handPt = {
      x: p1.x + Math.cos(ang) * Math.min(26, dist * 0.28),
      y: p1.y + Math.sin(ang) * Math.min(26, dist * 0.28),
    };

    const chargeEnd = 360; // 0-360ms ปั้นลูกบอลกรงสายฟ้า 3 แกนด้านหน้า
    const impactAt = 680;  // 360-680ms ปาพุ่งเป็นเส้นตรงเป๊ะเข้าชนศัตรู

    // ตัวลูกบอลกรงสายฟ้า
    const cageOrb = new Container();
    cageOrb.position.set(handPt.x, handPt.y);

    const orbAura = new Sprite(getOrbTexture('#38BDF8', '#FFD758'));
    orbAura.anchor.set(0.5);
    orbAura.width = cageRadius * 3.8;
    orbAura.height = cageRadius * 3.8;
    orbAura.blendMode = 'add';

    const orbStar = new Sprite(getStarTexture('#FFFFFF'));
    orbStar.anchor.set(0.5);
    orbStar.width = cageRadius * 1.9;
    orbStar.height = cageRadius * 1.9;
    orbStar.blendMode = 'add';

    const cageG = new Graphics();
    cageG.blendMode = 'add';
    cageOrb.addChild(orbAura, cageG, orbStar);

    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';
    fx.addChild(dynamicG, cageOrb);

    // แรงปล่อยตอนปาบอลกรงสายฟ้าออกไป
    fx.addShockwave(handPt.x, handPt.y, '#38BDF8', 10, 48, chargeEnd, 280, 0.88);

    // จังหวะปะทะ (680ms): กรงขยายครอบศัตรู + วง Astrolabe + เสาเทสลา 4 มุม + โซ่ไฟฟ้าช็อต
    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 34, 195, impactAt, 540, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#FFD758', 14, 92, impactAt, 660, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 12, 74, impactAt + 60, 580, 0.9);

    const cageSigil = fx.addAstrolabe(
      hitPt.x,
      hitPt.y,
      48,
      {
        primaryHex: '#FFD758',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#A78BFA',
        outerSpeed: 1.15,
        midSpeed: -1.7,
        arcInterval: 72,
      },
      2100
    );
    cageSigil.container.visible = false;

    const corners = [
      { x: hitPt.x - 34, y: hitPt.y - 32 },
      { x: hitPt.x + 34, y: hitPt.y - 32 },
      { x: hitPt.x + 34, y: hitPt.y + 32 },
      { x: hitPt.x - 34, y: hitPt.y + 32 },
    ];

    corners.forEach((c, idx) => {
      const d = impactAt + idx * 28;
      fx.addPillar(c.x, c.y + 10, idx % 2 === 0 ? '#FFD758' : '#38BDF8', 15, 62, d, 1320);
      fx.addGlowBurst(c.x, c.y, idx % 2 === 0 ? '#FFD758' : '#38BDF8', 8, 44, d, 440, 0.86);

      const next = corners[(idx + 1) % corners.length];
      fx.addBolt(c, next, idx % 2 === 0 ? '#38BDF8' : '#FFD758', {
        jitter: 10,
        width: 6.4,
        delay: d + 20,
        dur: 1260,
        branches: 1,
        coreHex: '#E0F2FE',
      });
    });

    fx.addBolt(corners[0], corners[2], '#FFD758', {
      jitter: 12,
      width: 7.4,
      delay: impactAt + 85,
      dur: 1180,
      branches: 2,
    });
    fx.addBolt(corners[1], corners[3], '#38BDF8', {
      jitter: 12,
      width: 7.4,
      delay: impactAt + 115,
      dur: 1180,
      branches: 2,
      coreHex: '#E0F2FE',
    });

    fx.spawnParticles(hitPt.x, hitPt.y, 30, ['#FFD758', '#38BDF8', '#E0F2FE', '#FFFFFF'], {
      kind: 'spark',
      delayBase: impactAt,
      speedMin: 90,
      speedMax: 265,
      sizeMin: 14,
      sizeMax: 26,
    });

    fx.addUpdater((mt) => {
      dynamicG.clear();
      cageG.clear();

      if (mt < chargeEnd) {
        // 0-360ms: ปั้นลูกบอลกรงสายฟ้าขนาดครึ่งโทเคนสั่นเปรี๊ยะด้านหน้า
        const p = easeOutExpo(mt / chargeEnd);
        const sc = 0.22 + p * 0.82;
        cageOrb.alpha = 1;
        cageOrb.position.set(
          handPt.x + (Math.random() - 0.5) * 3,
          handPt.y + (Math.random() - 0.5) * 3
        );
        cageOrb.scale.set(sc);
        orbStar.rotation = mt * 0.025;

        cageG.circle(0, 0, cageRadius * 0.42).fill({ color: 0xffffff, alpha: 0.92 });
        drawCageSphereRings(cageG, cageRadius, mt, 1);

        // เส้นสายฟ้าดูดประจุรอบนอกเข้ามาปั้นกรงบอล
        for (let k = 0; k < 3; k++) {
          const a = rand(0, Math.PI * 2);
          const outerPt = { x: handPt.x + Math.cos(a) * 52, y: handPt.y + Math.sin(a) * 52 };
          const pullPts = sampleJaggedPath(outerPt, handPt, 4, 9);
          drawLayeredBolt(dynamicG, pullPts, {
            colorHex: k === 0 ? '#FFD758' : '#38BDF8',
            coreHex: '#FFFFFF',
            width: 3.4,
            alpha: 0.84,
          });
        }
      } else if (mt <= impactAt) {
        // 360-680ms: ปาพุ่งเป็นเส้นตรงเป๊ะ (Straight Line) ทิ้งหางกระแสไฟฟ้า
        const u = easeInOutCubic((mt - chargeEnd) / (impactAt - chargeEnd));
        const curX = handPt.x + (hitPt.x - handPt.x) * u;
        const curY = handPt.y + (hitPt.y - handPt.y) * u;

        cageOrb.alpha = 1;
        cageOrb.position.set(curX, curY);
        cageOrb.scale.set(1.06 + Math.sin(mt * 0.055) * 0.08);
        orbStar.rotation = mt * 0.042;

        cageG.circle(0, 0, cageRadius * 0.46).fill({ color: 0xffffff, alpha: 0.96 });
        drawCageSphereRings(cageG, cageRadius, mt * 1.4, 1);

        // หางสายฟ้าเส้นตรงไล่หลังลูกบอลกรง
        const tailU = Math.max(0, u - 0.62);
        const tailPt = {
          x: handPt.x + (hitPt.x - handPt.x) * tailU,
          y: handPt.y + (hitPt.y - handPt.y) * tailU,
        };
        const wakePts = sampleJaggedPath(tailPt, { x: curX, y: curY }, 7, 11);
        drawLayeredBolt(dynamicG, wakePts, {
          colorHex: '#38BDF8',
          coreHex: '#FFD758',
          width: 9.2,
          alpha: 0.95,
        });
      } else if (mt < impactAt + 220) {
        // ขยายลูกบอลกรงสายฟ้าคลุมล็อกตัวศัตรูทันทีตอนปะทะ
        const ep = easeOutExpo((mt - impactAt) / 220);
        cageOrb.alpha = Math.max(0, 1 - ep * 0.9);
        cageOrb.position.set(hitPt.x, hitPt.y);
        cageOrb.scale.set(1.1 + ep * 1.55);
        drawCageSphereRings(cageG, cageRadius, mt * 1.6, 1 - ep * 0.7);
        cageSigil.container.visible = true;
      } else {
        cageOrb.alpha = 0;
        cageSigil.container.visible = true;
      }
    });
  },

  // 4. ★ REBURST: โทสะของสายฟ้า (Wrath of Lightning) — วงเล็งล็อกเป้า + ฟ้าแลบเตือน (0-260ms) -> เสาฟ้าผ่า 3 สีฟาดเต็มแรง
  wrath_of_lightning(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1980);
    const hitPt = hitPoints[0] || fxCenter;
    const skyPt = { x: hitPt.x + rand(-16, 16), y: hitPt.y - 310 };
    const strikeAt = 260;

    // วงเล็งล็อกเป้า + แสงเตือนจากด้านบนก่อนฟ้าผ่าลงมา (0-260ms)
    const warnG = new Graphics();
    warnG.blendMode = 'add';
    fx.addChild(warnG);

    fx.addUpdater((mt) => {
      warnG.clear();
      if (mt >= strikeAt + 80) return;
      const p = Math.min(1, mt / strikeAt);
      const alpha = mt < strikeAt ? Math.min(1, mt / 70) : Math.max(0, 1 - (mt - strikeAt) / 80);

      // วงเล็งหดล็อกเข้าหาตัวเป้าหมาย
      const rOuter = 68 - easeOutCubic(p) * 32;
      warnG.circle(hitPt.x, hitPt.y, rOuter).stroke({ width: 2.8, color: hexToInt('#FFD758'), alpha: alpha * 0.9 });
      warnG.circle(hitPt.x, hitPt.y, rOuter * 0.62).stroke({ width: 1.8, color: hexToInt('#38BDF8'), alpha: alpha * 0.85 });

      // ขีดเล็ง 4 ทิศ
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + p * 1.2;
        warnG
          .moveTo(hitPt.x + Math.cos(a) * (rOuter - 8), hitPt.y + Math.sin(a) * (rOuter - 8))
          .lineTo(hitPt.x + Math.cos(a) * (rOuter + 12), hitPt.y + Math.sin(a) * (rOuter + 12));
        warnG.stroke({ width: 2.5, color: 0xffffff, alpha });
      }

      // แสงฟ้าแลบเตือนเส้นบางพาดลงมาจากฟ้า
      if (Math.random() < 0.72) {
        const previewPts = sampleJaggedPath(skyPt, hitPt, 7, 16);
        drawLayeredBolt(warnG, previewPts, { colorHex: '#38BDF8', coreHex: '#FFFFFF', width: 3.2, alpha: alpha * 0.65 });
      }
    });

    // จังหวะฟาดเต็มแรงที่ 260ms
    const strikeSigil = fx.addAstrolabe(
      hitPt.x,
      hitPt.y,
      64,
      {
        primaryHex: '#FFD758',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#A78BFA',
        intense: true,
        outerSpeed: -1.45,
        midSpeed: 2.1,
        arcInterval: 55,
      },
      1800
    );
    strikeSigil.container.visible = false;
    fx.addUpdater((mt) => {
      if (mt >= strikeAt) strikeSigil.container.visible = true;
    });

    fx.addPillar(hitPt.x, hitPt.y + 14, '#38BDF8', 78, 330, strikeAt, 520);
    fx.addPillar(hitPt.x, hitPt.y + 14, '#FFD758', 46, 330, strikeAt, 600);

    fx.addBolt(skyPt, hitPt, '#FFD758', {
      jitter: 26,
      width: 19,
      delay: strikeAt,
      dur: 860,
      branches: 4,
      coreHex: '#FFF7AE',
    });
    fx.addBolt({ x: skyPt.x + 22, y: skyPt.y }, hitPt, '#38BDF8', {
      jitter: 22,
      width: 11,
      delay: strikeAt + 30,
      dur: 780,
      branches: 3,
      coreHex: '#E0F2FE',
    });
    fx.addBolt({ x: skyPt.x - 22, y: skyPt.y }, hitPt, '#A78BFA', {
      jitter: 20,
      width: 8,
      delay: strikeAt + 55,
      dur: 720,
      branches: 2,
      coreHex: '#F3E8FF',
    });

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 46, 234, strikeAt, 640, 0.98);
    fx.addShockwave(hitPt.x, hitPt.y, '#FFD758', 16, 108, strikeAt, 760, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 12, 88, strikeAt + 90, 700, 0.9);
    fx.addShockwave(hitPt.x, hitPt.y, '#A78BFA', 10, 68, strikeAt + 165, 640, 0.85);

    fx.spawnParticles(hitPt.x, hitPt.y, 12, ['#18181B', '#3F3F46'], {
      kind: 'smoke',
      delayBase: strikeAt,
      speedMin: 28,
      speedMax: 94,
      sizeMin: 54,
      sizeMax: 98,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 40, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'spark',
      delayBase: strikeAt,
      speedMin: 120,
      speedMax: 330,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 16, ['#FFD758', '#38BDF8', '#FFFFFF'], {
      kind: 'star',
      delayBase: strikeAt,
      speedMin: 60,
      speedMax: 205,
      sizeMin: 14,
      sizeMax: 28,
    });
  },

  // 5. ★ REBURST 3 องก์: อัสนีบาตทลายนภา (Cataclysmic Horizon)
  // องก์ 1 (0-550ms): Astrolabe 3 ชั้นกางเต็ม 5×5 + เสาประจุ 6 มุมปักพื้น
  // องก์ 2 (550-1300ms): ฟ้าผ่าไล่ 6 มุมรอบนอกส่งประจุวิ่งชาร์จเข้าดวงตาพายุตรงกลาง
  // องก์ 3 (1350-3050ms): เสาอัสนีบาตยักษ์ 1 ลำทะลวงใจกลางดวงตาพายุ + ช็อกเวฟ 3 สีเต็มขอบฟ้า
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(3050);
    const climaxAt = 1350;

    // องก์ 1: เมฆพายุหนาทึบ + วงแหวน Astrolabe 3 ชั้นขนาดใหญ่เต็ม 5×5
    fx.spawnParticles(fxCenter.x, fxCenter.y, 20, ['#1E1B2E', '#0F172A', '#312E81'], {
      kind: 'smoke',
      speedMin: 18,
      speedMax: 78,
      spread: areaR * 0.7,
      sizeMin: 86,
      sizeMax: 152,
      lifeMin: 1600,
      lifeMax: 2850,
    });

    fx.addAstrolabe(
      fxCenter.x,
      fxCenter.y,
      areaR * 1.05,
      {
        primaryHex: '#FFD758',
        secondaryHex: '#38BDF8',
        tertiaryHex: '#A78BFA',
        intense: true,
        outerSpeed: 0.72,
        midSpeed: -1.18,
        arcInterval: 58,
      },
      2920
    );

    // พิกัด 6 มุมรอบวงดาราจักร
    const hexPts = Array.from({ length: 6 }).map((_, i) => {
      const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
      return {
        x: fxCenter.x + Math.cos(a) * (areaR * 0.84),
        y: fxCenter.y + Math.sin(a) * (areaR * 0.84),
      };
    });

    const strikeThemes = [
      { hex: '#FFD758', core: '#FFF7AE' },
      { hex: '#38BDF8', core: '#E0F2FE' },
      { hex: '#A78BFA', core: '#F3E8FF' },
    ];

    // องก์ 1 (120-370ms): เสาประจุ 6 ต้นปักลง 6 มุมและเชื่อมกระแสไฟรอบขอบ
    hexPts.forEach((pt, idx) => {
      const dropAt = 120 + idx * 42;
      const theme = strikeThemes[idx % strikeThemes.length];
      fx.addPillar(pt.x, pt.y + 10, theme.hex, 18, 84, dropAt, 1250);
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 12, 54, dropAt, 480, 0.82);

      const nextPt = hexPts[(idx + 1) % 6];
      fx.addBolt(pt, nextPt, theme.hex, {
        jitter: 14,
        width: 5.5,
        delay: dropAt + 30,
        dur: climaxAt - dropAt,
        branches: 1,
        coreHex: theme.core,
      });
    });

    // องก์ 2 (550-1200ms): ฟ้าผ่าไล่ 6 มุมทีละมุม -> ส่งประจุวิ่งเข้าชาร์จดวงตาพายุใจกลาง
    hexPts.forEach((pt, idx) => {
      const strikeT = 550 + idx * 130;
      const theme = strikeThemes[idx % strikeThemes.length];
      fx.addPillar(pt.x, pt.y + 12, theme.hex, 34, 280, strikeT, 360);
      fx.addBolt({ x: pt.x + rand(-28, 28), y: pt.y - 290 }, pt, theme.hex, {
        jitter: 22,
        width: 13.5,
        delay: strikeT,
        dur: 520,
        branches: 3,
        coreHex: theme.core,
      });
      // ส่งสายฟ้าชาร์จจากมุมที่โดนผ่าพุ่งตรงเข้าสู่ดวงตาพายุใจกลาง
      fx.addBolt(pt, fxCenter, theme.hex, {
        jitter: 14,
        width: 8.2,
        delay: strikeT + 35,
        dur: Math.max(220, climaxAt - strikeT),
        branches: 1,
        coreHex: '#FFFFFF',
      });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 24, 130, strikeT, 440, 0.92);
      fx.addShockwave(pt.x, pt.y, theme.hex, 10, 62, strikeT, 480, 0.88);
      fx.spawnParticles(pt.x, pt.y, 10, [theme.hex, theme.core, '#FFFFFF'], {
        kind: 'spark',
        delayBase: strikeT,
        speedMin: 95,
        speedMax: 240,
        sizeMin: 12,
        sizeMax: 24,
      });
    });

    // แกนดวงตาพายุตรงกลางค่อยๆ บีบอัดขยายแสงตลอดองก์ 2 ก่อนระเบิดที่ 1350ms
    const eyeCore = new Sprite(getOrbTexture('#38BDF8', '#FFD758'));
    eyeCore.anchor.set(0.5);
    eyeCore.position.set(fxCenter.x, fxCenter.y);
    eyeCore.alpha = 0;
    eyeCore.blendMode = 'add';
    fx.addChild(eyeCore);

    fx.addUpdater((mt) => {
      if (mt < 520) {
        eyeCore.alpha = 0;
      } else if (mt < climaxAt) {
        const p = (mt - 520) / (climaxAt - 520);
        const sz = 28 + Math.pow(p, 1.35) * 140 + Math.sin(mt * 0.045) * 10;
        eyeCore.width = sz;
        eyeCore.height = sz;
        eyeCore.alpha = 0.25 + p * 0.72;
      } else {
        const fade = Math.max(0, 1 - (mt - climaxAt) / 360);
        eyeCore.alpha = fade;
      }
    });

    // องก์ 3 (1350ms ไคลแมกซ์): เสาอัสนีบาตยักษ์ 1 ลำทะลวงลงกลางดวงตาพายุ!
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#38BDF8', 132, 370, climaxAt, 760);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#FFD758', 82, 370, climaxAt, 880);
    fx.addPillar(fxCenter.x, fxCenter.y + 22, '#FFFFFF', 36, 370, climaxAt, 660);

    const skyMain = { x: fxCenter.x, y: fxCenter.y - 360 };
    fx.addBolt(skyMain, fxCenter, '#FFD758', {
      jitter: 30,
      width: 26,
      delay: climaxAt,
      dur: 1050,
      branches: 5,
      coreHex: '#FFF7AE',
    });
    fx.addBolt({ x: skyMain.x - 28, y: skyMain.y }, fxCenter, '#38BDF8', {
      jitter: 26,
      width: 15,
      delay: climaxAt + 25,
      dur: 980,
      branches: 4,
      coreHex: '#E0F2FE',
    });
    fx.addBolt({ x: skyMain.x + 28, y: skyMain.y }, fxCenter, '#A78BFA', {
      jitter: 24,
      width: 11,
      delay: climaxAt + 50,
      dur: 920,
      branches: 3,
      coreHex: '#F3E8FF',
    });

    // ฟ้าผ่าเสริมซ้ำใส่เป้าหมายทุกตัวในวงพร้อมแรงระเบิด
    hitPoints.forEach((pt, idx) => {
      if (Math.hypot(pt.x - fxCenter.x, pt.y - fxCenter.y) < 16) return;
      const theme = strikeThemes[idx % strikeThemes.length];
      fx.addBolt(fxCenter, pt, theme.hex, {
        jitter: 18,
        width: 10,
        delay: climaxAt + 40 + idx * 35,
        dur: 760,
        branches: 2,
        coreHex: theme.core,
      });
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 24, 140, climaxAt + 45 + idx * 35, 520, 0.92);
    });

    // คลื่นพายุ 3 ชั้น 3 สีขยายกวาดเต็มขอบฟ้า
    fx.addGlowBurst(fxCenter.x, fxCenter.y, '#FFFFFF', 54, areaR * 2.55, climaxAt, 820, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#FFD758', 24, areaR * 1.22, climaxAt, 1180, 0.98);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#38BDF8', 18, areaR * 1.32, climaxAt + 140, 1180, 0.94);
    fx.addShockwave(fxCenter.x, fxCenter.y, '#A78BFA', 14, areaR * 1.42, climaxAt + 280, 1160, 0.9);

    fx.spawnParticles(fxCenter.x, fxCenter.y, 46, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'spark',
      delayBase: climaxAt,
      speedMin: 120,
      speedMax: 340,
      sizeMin: 15,
      sizeMax: 30,
    });
    fx.spawnParticles(fxCenter.x, fxCenter.y, 42, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'star',
      delayBase: climaxAt + 30,
      speedMin: 75,
      speedMax: 300,
      sizeMin: 16,
      sizeMax: 36,
    });
  },
};