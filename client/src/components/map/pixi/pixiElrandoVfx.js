import { Container, Graphics, Sprite, Texture } from 'pixi.js';
import {
  drawLayeredBolt,
  easeInOutCubic,
  easeOutCubic,
  easeOutExpo,
  getGlowTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  hexToRgba,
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

const ELRANDO_TEX_CACHE = new Map();

function getLocalTexture(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (ELRANDO_TEX_CACHE.has(key)) return ELRANDO_TEX_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);
  const tex = Texture.from(canvas);
  ELRANDO_TEX_CACHE.set(key, tex);
  return tex;
}

// ==================== Texture 1: หอกสามง่ามสายฟ้าทรงอาวุธจริง (3 แฉกแยกห่างชัด มีเงี่ยงและขอบตัดสี) ====================
function getLightningTridentTexture() {
  return getLocalTexture('elrando:trident_v2', 256, 128, (ctx) => {
    const cy = 64;

    ctx.save();
    // แสงเรืองขอบอาวุธแบบคุมระยะ ไม่ให้ฟุ้งกลืนรูปทรง 3 แฉก
    ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
    ctx.shadowBlur = 10;

    // 1. ท้ายด้ามปลายแหลม + ด้ามหอกยาวสีทองโลหะ
    const shaftGrad = ctx.createLinearGradient(14, cy - 5, 164, cy + 5);
    shaftGrad.addColorStop(0, '#92400E');
    shaftGrad.addColorStop(0.25, '#F59E0B');
    shaftGrad.addColorStop(0.55, '#FEF08A');
    shaftGrad.addColorStop(0.85, '#F59E0B');
    shaftGrad.addColorStop(1, '#FFFBEB');

    // ปุ่มปลายด้าม
    ctx.beginPath();
    ctx.moveTo(10, cy);
    ctx.lineTo(28, cy - 7);
    ctx.lineTo(34, cy);
    ctx.lineTo(28, cy + 7);
    ctx.closePath();
    ctx.fillStyle = '#F59E0B';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#090E1F';
    ctx.stroke();

    // ลำด้ามหลัก
    ctx.beginPath();
    ctx.roundRect(28, cy - 4.2, 132, 8.4, 3);
    ctx.fillStyle = shaftGrad;
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#090E1F';
    ctx.stroke();

    // เส้นแกนขาวคมกลางด้าม
    ctx.beginPath();
    ctx.moveTo(32, cy - 1);
    ctx.lineTo(156, cy - 1);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.6;
    ctx.stroke();

    // 2. โคนสามง่ามโค้งกว้างรูปตัวยู (แยก 3 แฉกให้ห่างกันชัดเจน 76px)
    ctx.beginPath();
    ctx.moveTo(154, cy - 6);
    ctx.bezierCurveTo(156, cy - 34, 166, cy - 40, 184, cy - 38);
    ctx.lineTo(184, cy - 29);
    ctx.bezierCurveTo(170, cy - 30, 166, cy - 22, 165, cy - 5);
    ctx.lineTo(165, cy + 5);
    ctx.bezierCurveTo(166, cy + 22, 170, cy + 30, 184, cy + 29);
    ctx.lineTo(184, cy + 38);
    ctx.bezierCurveTo(166, cy + 40, 156, cy + 34, 154, cy + 6);
    ctx.closePath();
    ctx.fillStyle = shaftGrad;
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#090E1F';
    ctx.stroke();

    // 3. ง่ามบนและง่ามล่าง (แยกห่างจากง่ามกลางชัดเจน + มีเงี่ยงหอก)
    const sideBladeGrad = ctx.createLinearGradient(178, 0, 238, 0);
    sideBladeGrad.addColorStop(0, '#0284C7');
    sideBladeGrad.addColorStop(0.45, '#38BDF8');
    sideBladeGrad.addColorStop(0.85, '#E0F2FE');
    sideBladeGrad.addColorStop(1, '#FFFFFF');

    for (const dir of [-1, 1]) {
      const yBase = cy + dir * 34;
      ctx.beginPath();
      ctx.moveTo(178, yBase - dir * 4);
      ctx.lineTo(206, yBase - dir * 4);
      ctx.lineTo(202, yBase - dir * 10); // เงี่ยงด้านใน
      ctx.lineTo(238, yBase - dir * 2);  // ปลายแหลม
      ctx.lineTo(200, yBase + dir * 11); // เงี่ยงด้านนอก
      ctx.lineTo(205, yBase + dir * 5);
      ctx.lineTo(178, yBase + dir * 5);
      ctx.closePath();
      ctx.fillStyle = sideBladeGrad;
      ctx.fill();
      ctx.lineWidth = 2.4;
      ctx.strokeStyle = '#090E1F';
      ctx.stroke();

      // สันแสงขาวกลางง่ามข้าง
      ctx.beginPath();
      ctx.moveTo(182, yBase);
      ctx.lineTo(232, yBase - dir * 2);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // 4. ง่ามกลาง (ยาวและใหญ่ที่สุด — สีทองอร่ามแกนขาวมีเงี่ยงคู่)
    const midBladeGrad = ctx.createLinearGradient(156, cy, 248, cy);
    midBladeGrad.addColorStop(0, '#F59E0B');
    midBladeGrad.addColorStop(0.42, '#FFD758');
    midBladeGrad.addColorStop(0.82, '#FFFBEB');
    midBladeGrad.addColorStop(1, '#FFFFFF');

    ctx.beginPath();
    ctx.moveTo(156, cy - 5.5);
    ctx.lineTo(204, cy - 5.5);
    ctx.lineTo(198, cy - 13.5); // เงี่ยงบน
    ctx.lineTo(250, cy);        // ปลายหอกหลัก
    ctx.lineTo(198, cy + 13.5); // เงี่ยงล่าง
    ctx.lineTo(204, cy + 5.5);
    ctx.lineTo(156, cy + 5.5);
    ctx.closePath();
    ctx.fillStyle = midBladeGrad;
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#090E1F';
    ctx.stroke();

    // สันแสงขาวกลางง่ามหลัก
    ctx.beginPath();
    ctx.moveTo(162, cy);
    ctx.lineTo(244, cy);
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.1;
    ctx.stroke();

    // เพชรคริสตัลกลางคอหอก
    ctx.beginPath();
    ctx.moveTo(148, cy);
    ctx.lineTo(160, cy - 9);
    ctx.lineTo(172, cy);
    ctx.lineTo(160, cy + 9);
    ctx.closePath();
    ctx.fillStyle = '#38BDF8';
    ctx.fill();
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#FFFFFF';
    ctx.stroke();

    ctx.restore();
  });
}

// ==================== Texture 2: ลูกบอลสายฟ้า 3 มิติทรงกลมใหญ่ชัดเจน (ไม่เบลอเป็นจุดแสง) ====================
function getLightningSphereTexture(rimHex = '#38BDF8', coreHex = '#FFD758', deepHex = '#0B1739') {
  return getLocalTexture(`elrando:sphere:${rimHex}:${coreHex}:${deepHex}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 64; // ตัวลูกบอลจริงกินพื้นที่ ~67% ของรูป ทำให้ทรงกลมใหญ่คมชัด

    // 1. ออร่าขอบนอกแบบคุมระยะไม่ให้กลืนขอบทรงกลม
    const halo = ctx.createRadialGradient(cx, cy, r - 4, cx, cy, w / 2 - 2);
    halo.addColorStop(0, hexToRgba(rimHex, 0.58));
    halo.addColorStop(0.5, hexToRgba(rimHex, 0.22));
    halo.addColorStop(1, hexToRgba(rimHex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    // 2. ตัวทรงกลมทึบโปร่งแสงแบบ 3 มิติ (Clip ภายในวงกลมเป๊ะ)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    // พื้นสีครามเข้มให้ตัดกับฉากและทำให้มองเห็นเป็นลูกบอลกลมตัน
    ctx.fillStyle = hexToRgba(deepHex, 0.92);
    ctx.fillRect(0, 0, w, h);

    // แสงไล่เฉดทรงกลม 3 มิติ (เยื้องซ้ายบนเล็กน้อยเหมือนโดนแสง)
    const sphereGrad = ctx.createRadialGradient(cx - 14, cy - 14, 4, cx, cy, r);
    sphereGrad.addColorStop(0, '#FFFFFF');
    sphereGrad.addColorStop(0.24, hexToRgba(coreHex, 0.95));
    sphereGrad.addColorStop(0.58, hexToRgba(rimHex, 0.62));
    sphereGrad.addColorStop(0.88, hexToRgba(deepHex, 0.85));
    sphereGrad.addColorStop(1, hexToRgba(rimHex, 0.92));
    ctx.fillStyle = sphereGrad;
    ctx.fillRect(0, 0, w, h);

    // เส้นสายฟ้าพลาสมาด้านในลูกบอล
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    const arcs = [
      [[cx - 38, cy - 10], [cx - 12, cy - 22], [cx + 8, cy + 4], [cx + 38, cy - 14]],
      [[cx - 32, cy + 26], [cx - 4, cy + 12], [cx + 16, cy + 28], [cx + 42, cy + 12]],
      [[cx - 18, cy - 44], [cx - 6, cy - 8], [cx - 22, cy + 22], [cx + 6, cy + 46]],
    ];
    for (const path of arcs) {
      ctx.beginPath();
      ctx.moveTo(path[0][0], path[0][1]);
      for (let i = 1; i < path.length; i++) ctx.lineTo(path[i][0], path[i][1]);
      ctx.stroke();
    }

    // แสงเงาโค้งกระจกมุมซ้ายบน (Glossy Rim Highlight ทำให้ดูเป็นลูกบอลกลมทันที)
    ctx.beginPath();
    ctx.ellipse(cx - 22, cy - 24, 18, 9, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fill();

    // เงาขอบด้านล่างขวาเพิ่มความนูน 3 มิติ
    const rimShadow = ctx.createRadialGradient(cx - 18, cy - 18, r * 0.55, cx, cy, r);
    rimShadow.addColorStop(0, 'rgba(0,0,0,0)');
    rimShadow.addColorStop(1, 'rgba(6, 10, 28, 0.52)');
    ctx.fillStyle = rimShadow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 3. ขอบทรงกลมเรืองแสงคมกริบ 2 ชั้น (Fresnel Rim)
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(rimHex, 0.95);
    ctx.lineWidth = 5.5;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    ctx.lineWidth = 2.1;
    ctx.stroke();
  });
}

// วาดโครงเส้นกรงสายฟ้า 3 แกนโอบรอบผิวลูกบอล 3 มิติ (ไม่กลืนลูกบอล)
function drawCageOverlayRings(g, radius, tMs, alpha = 1) {
  if (alpha <= 0.01) return;
  const sec = tMs / 1000;

  const axes = [
    { angle: sec * 2.5, tilt: Math.abs(Math.sin(sec * 3.1)) * 0.58 + 0.28, hex: '#FFD758' },
    { angle: -sec * 2.1 + Math.PI / 3, tilt: Math.abs(Math.cos(sec * 2.6)) * 0.58 + 0.28, hex: '#E0F2FE' },
    { angle: sec * 2.9 + (Math.PI * 2) / 3, tilt: Math.abs(Math.sin(sec * 3.6 + 1)) * 0.58 + 0.28, hex: '#38BDF8' },
  ];

  for (const ax of axes) {
    const segs = 22;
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
    g.stroke({ width: 2.2, color: hexToInt(ax.hex), alpha: 0.88 * alpha });
  }

  // ประจุสายฟ้าแลบช็อตตามขอบนอกลูกบอล
  if (Math.random() < 0.75) {
    const a1 = rand(0, Math.PI * 2);
    const a2 = a1 + rand(1.1, 2.2);
    const pts = sampleJaggedPath(
      { x: Math.cos(a1) * (radius * 1.04), y: Math.sin(a1) * (radius * 1.04) },
      { x: Math.cos(a2) * (radius * 1.04), y: Math.sin(a2) * (radius * 1.04) },
      4,
      radius * 0.26
    );
    drawLayeredBolt(g, pts, { colorHex: '#FFD758', coreHex: '#FFFFFF', width: 2.8, alpha: 0.9 * alpha });
  }
}

export const PIXI_ELRANDO_HANDLERS = {
  // 1. ★ REBURST: กระสุนแห่งแสง (Luminous Bolt) — บอลสายฟ้ากลม 3 ลูกวนรอบตัว -> ยืดเป็นกระสุนแหลมคมพุ่งยิงทีละนัด
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2120);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;

    const specs = [
      {
        phase0: -Math.PI * 0.7,
        fireAt: 460,
        flightDur: 230,
        colorHex: '#FFD758',
        coreHex: '#FFF7AE',
        deepHex: '#451A03',
      },
      {
        phase0: -Math.PI * 0.7 + (Math.PI * 2) / 3,
        fireAt: 610,
        flightDur: 230,
        colorHex: '#38BDF8',
        coreHex: '#E0F2FE',
        deepHex: '#0C244A',
      },
      {
        phase0: -Math.PI * 0.7 + (Math.PI * 4) / 3,
        fireAt: 760,
        flightDur: 230,
        colorHex: '#A78BFA',
        coreHex: '#F3E8FF',
        deepHex: '#2E1065',
      },
    ];

    const trailG = new Graphics();
    trailG.blendMode = 'add';
    fx.addChild(trailG);

    const units = specs.map((spec, idx) => {
      // ร่างลูกบอลสายฟ้าทรงกลม 3 มิติชัดเจนตอนหมุนวนรอบตัว (ใช้ normal blend ไม่กลืนเป็นจุดเบลอ)
      const orbNode = new Container();
      const sphereSp = new Sprite(getLightningSphereTexture(spec.colorHex, spec.coreHex, spec.deepHex));
      sphereSp.anchor.set(0.5);
      sphereSp.width = 30;
      sphereSp.height = 30;
      sphereSp.blendMode = 'normal';

      const orbStar = new Sprite(getStarTexture('#FFFFFF'));
      orbStar.anchor.set(0.5);
      orbStar.width = 18;
      orbStar.height = 18;
      orbStar.alpha = 0.75;
      orbStar.blendMode = 'add';

      orbNode.addChild(sphereSp, orbStar);
      fx.addChild(orbNode);

      // ร่างกระสุนแหลมคมตอนพุ่งยิงออกไป
      const needleNode = new Container();
      needleNode.alpha = 0;

      const bladeOuter = new Sprite(getTaperedCutTexture(spec.colorHex, '#FFFFFF'));
      bladeOuter.anchor.set(0.5);
      bladeOuter.width = 78;
      bladeOuter.height = 24;
      bladeOuter.blendMode = 'add';

      const bladeSpark = new Sprite(getSparkTexture(spec.coreHex));
      bladeSpark.anchor.set(0.5);
      bladeSpark.x = 6;
      bladeSpark.width = 64;
      bladeSpark.height = 16;
      bladeSpark.blendMode = 'add';

      const tipFlare = new Sprite(getStarTexture('#FFFFFF'));
      tipFlare.anchor.set(0.5);
      tipFlare.x = 24;
      tipFlare.width = 28;
      tipFlare.height = 28;
      tipFlare.blendMode = 'add';

      needleNode.addChild(bladeOuter, bladeSpark, tipFlare);
      fx.addChild(needleNode);

      const hitAt = spec.fireAt + spec.flightDur;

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
          const spawnP = easeOutExpo(Math.min(1, mt / 160));
          const orbitR = 14 + spawnP * 30;
          const ang = u.phase0 + sec * 6.5 + sec * sec * 4.8;
          const ox = p1.x + Math.cos(ang) * orbitR;
          const oy = p1.y + Math.sin(ang) * orbitR;

          u.orbNode.alpha = Math.min(1, mt / 90);
          u.orbNode.position.set(ox, oy);
          const preFireScale = u.fireAt - mt < 80 ? 1 + (1 - (u.fireAt - mt) / 80) * 0.32 : 1;
          u.orbNode.scale.set(spawnP * preFireScale);
          u.orbStar.rotation = sec * 6;
          u.needleNode.alpha = 0;

          u.history.push({ x: ox, y: oy });
          if (u.history.length > 7) u.history.shift();
          if (u.history.length >= 2) {
            drawLayeredBolt(trailG, u.history, {
              colorHex: u.colorHex,
              coreHex: u.coreHex,
              width: 4.2,
              alpha: 0.7,
            });
          }

          if (Math.random() < 0.35) {
            const link = sampleJaggedPath(p1, { x: ox, y: oy }, 3, 6);
            drawLayeredBolt(trailG, link, {
              colorHex: u.colorHex,
              coreHex: '#FFFFFF',
              width: 2.4,
              alpha: 0.56,
            });
          }
          continue;
        }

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

  // 2. ★ REBURST v2: ง่ามสายฟ้า (Forked Lightning) — หอกสามง่ามจริง 3 แฉกชัดเจน (โหมดสีปกติไม่กลืนแสง) -> ปาเสียบเป้าแรก -> ค้างปักให้เห็นชัด -> แตกชิ่งศัตรูใกล้เคียง
  forked_lightning(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(2220);
    const p1 = fxOrigin;
    const primaryPt = hitPoints[0] || fxCenter;
    const secondaryPts = hitPoints.slice(1);
    const dx = primaryPt.x - p1.x;
    const dy = primaryPt.y - p1.y;
    const ang = Math.atan2(dy, dx);

    const forgeEnd = 320;   // 0-320ms ก่อรูปหอกสามง่าม 3 แฉกเต็มขนาดพร้อมง้างปา
    const impactAt = 580;   // 320-580ms ปาหอกพุ่งตรงเข้าเสียบเป้าหมายแรก (ตรง impactMs = 580ms)
    const impaledEnd = 840; // 580-840ms ปักสั่นคาเป้าหมาย 260ms ให้ตาเห็นทรงสามง่ามชัดๆ ก่อนแตกสลาย

    const holdPt = {
      x: p1.x - Math.cos(ang) * 16,
      y: p1.y - Math.sin(ang) * 16,
    };

    // หางสายฟ้าอยู่เลเยอร์หลังสุด (จะได้ไม่พาดทับบดบังตัวหอกสามง่าม)
    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';

    // ตัวหอกสามง่ามจริง (Container วางทับบนสุด)
    const trident = new Container();
    trident.position.set(holdPt.x, holdPt.y);
    trident.rotation = ang;

    const backHalo = new Sprite(getGlowTexture('#38BDF8'));
    backHalo.anchor.set(0.5);
    backHalo.x = 12;
    backHalo.width = 110;
    backHalo.height = 72;
    backHalo.alpha = 0.42;
    backHalo.blendMode = 'add';

    // Sprite หอกสามง่ามคมชัดโหมด Normal Blend (ไม่ขาวโพลน เห็น 3 แฉกและเงี่ยงหอก 100%)
    const tridentSprite = new Sprite(getLightningTridentTexture());
    tridentSprite.anchor.set(0.56, 0.5);
    tridentSprite.width = 148;
    tridentSprite.height = 74;
    tridentSprite.blendMode = 'normal';

    // กระแสไฟเล็กๆ แลบเชื่อมปลายง่ามทั้ง 3
    const prongArcG = new Graphics();
    prongArcG.blendMode = 'add';

    trident.addChild(backHalo, tridentSprite, prongArcG);
    fx.addChild(dynamicG, trident);

    // แรงส่งตอนปาหอกออก
    fx.addShockwave(p1.x, p1.y, '#38BDF8', 8, 48, forgeEnd, 280, 0.88);
    fx.addGlowBurst(p1.x, p1.y, '#FFD758', 18, 86, forgeEnd, 260, 0.86);

    // เป้าหมายแรก: หอกสามง่ามปักแล้วแตกกระจายเป็นสายฟ้า
    fx.addGlowBurst(primaryPt.x, primaryPt.y, '#FFFFFF', 32, 186, impactAt, 540, 0.94);
    fx.addShockwave(primaryPt.x, primaryPt.y, '#FFD758', 14, 94, impactAt, 660, 0.96);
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

    if (secondaryPts.length > 0) {
      let prev = primaryPt;
      secondaryPts.forEach((pt, idx) => {
        const c = chainPalette[idx % chainPalette.length];
        const d = impactAt + 85 + idx * 120;

        fx.addBolt(prev, pt, c.hex, {
          jitter: 26,
          width: 12.5,
          delay: d,
          dur: 840,
          branches: 3,
          coreHex: c.core,
        });
        fx.addBolt(prev, pt, c.sec, {
          jitter: 32,
          width: 5.4,
          delay: d + 30,
          dur: 700,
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
          1080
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
      [-0.78, 0, 0.78].forEach((offsetAng, idx) => {
        const forkEnd = {
          x: primaryPt.x + Math.cos(ang + offsetAng) * 82,
          y: primaryPt.y + Math.sin(ang + offsetAng) * 82,
        };
        const c = chainPalette[idx % chainPalette.length];
        fx.addBolt(primaryPt, forkEnd, c.hex, {
          jitter: 18,
          width: 8.5,
          delay: impactAt + 55 + idx * 35,
          dur: 660,
          branches: 2,
          coreHex: c.core,
        });
        fx.addGlowBurst(forkEnd.x, forkEnd.y, c.hex, 12, 62, impactAt + 65 + idx * 35, 360, 0.78);
      });
    }

    fx.addUpdater((mt) => {
      dynamicG.clear();
      prongArcG.clear();

      if (mt < forgeEnd) {
        // 0-320ms: ก่อรูปหอกสามง่ามเต็มขนาดแล้วง้างถอยหลังเล็กน้อยก่อนซัดออก
        const p = easeOutExpo(mt / forgeEnd);
        const pullback = Math.sin(p * Math.PI * 0.5) * 14;
        trident.alpha = Math.min(1, mt / 70);
        trident.position.set(
          holdPt.x - Math.cos(ang) * pullback,
          holdPt.y - Math.sin(ang) * pullback
        );
        trident.scale.set(0.45 + p * 0.65);

        // ประจุไฟฟ้าแลบเชื่อมระหว่างปลายง่ามบน-กลาง-ล่าง
        if (Math.random() < 0.78) {
          const pts1 = sampleJaggedPath({ x: 48, y: -20 }, { x: 58, y: 0 }, 3, 5);
          const pts2 = sampleJaggedPath({ x: 58, y: 0 }, { x: 48, y: 20 }, 3, 5);
          drawLayeredBolt(prongArcG, pts1, { colorHex: '#38BDF8', coreHex: '#FFFFFF', width: 2.8, alpha: 0.9 });
          drawLayeredBolt(prongArcG, pts2, { colorHex: '#FFD758', coreHex: '#FFFFFF', width: 2.8, alpha: 0.9 });
        }
      } else if (mt <= impactAt) {
        // 320-580ms: ปาหอกสามง่ามพุ่งตรงเข้าเสียบเป้าหมายแรก (หางสายฟ้าตามหลังท้ายด้าม ไม่ทับตัวหอก)
        const u = easeInOutCubic((mt - forgeEnd) / (impactAt - forgeEnd));
        const curX = holdPt.x + (primaryPt.x - holdPt.x) * u;
        const curY = holdPt.y + (primaryPt.y - holdPt.y) * u;

        trident.alpha = 1;
        trident.position.set(curX, curY);
        trident.scale.set(1.14);

        // หางสายฟ้าเชื่อมจากจุดที่ผ่านไปแล้วมาจบที่ "ท้ายด้ามหอก" เท่านั้น
        const buttPt = {
          x: curX - Math.cos(ang) * 62,
          y: curY - Math.sin(ang) * 62,
        };
        const tailU = Math.max(0, u - 0.58);
        const tailPt = {
          x: holdPt.x + (primaryPt.x - holdPt.x) * tailU,
          y: holdPt.y + (primaryPt.y - holdPt.y) * tailU,
        };
        if (Math.hypot(buttPt.x - tailPt.x, buttPt.y - tailPt.y) > 8) {
          const wakePts = sampleJaggedPath(tailPt, buttPt, 6, 11);
          drawLayeredBolt(dynamicG, wakePts, {
            colorHex: '#38BDF8',
            coreHex: '#FFD758',
            width: 8.5,
            alpha: 0.92,
          });
        }
      } else if (mt <= impaledEnd) {
        // 580-840ms: ปักคาเป้าหมายแรกและสั่นสะเทือนด้วยไฟฟ้าก่อนแตกสลายเป็นสายฟ้าชิ่ง
        const afterP = (mt - impactAt) / (impaledEnd - impactAt);
        const vib = (1 - afterP) * 4.5;
        trident.position.set(
          primaryPt.x - Math.cos(ang) * 18 + (Math.random() - 0.5) * vib,
          primaryPt.y - Math.sin(ang) * 18 + (Math.random() - 0.5) * vib
        );
        trident.scale.set(1.14);
        trident.alpha = afterP < 0.62 ? 1 : Math.max(0, 1 - (afterP - 0.62) / 0.38);
      } else {
        trident.alpha = 0;
      }
    });
  },

  // 3. ★ REBURST v2: อัสนีจองจำ (Lightning Shackles) — ลูกบอลสายฟ้าทรงกลม 3 มิติขนาดใหญ่ชัด (ตัวบอล ~44px / รวมออร่า ~64px) ปาเป็นเส้นตรง -> ขยายเป็นโดมกรงครอบล็อกศัตรู
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints, ts }) {
    fx.setDuration(2260);
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const ang = Math.atan2(hitPt.y - p1.y, hitPt.x - p1.x);
    const dist = Math.hypot(hitPt.x - p1.x, hitPt.y - p1.y) || 1;

    // ขนาดตัวลูกบอลกลมใหญ่ชัดเจน: เส้นผ่านศูนย์กลางตัวบอลจริง ~44px (กรอบ Sprite 66px บนกริด 64px)
    const spriteSize = Math.max(62, Math.round(ts * 1.04));
    const visualSphereR = Math.round(spriteSize * 0.34); // ~22px รัศมีจริงของทรงกลม (44px เส้นผ่านศูนย์กลาง)

    const handPt = {
      x: p1.x + Math.cos(ang) * Math.min(30, dist * 0.28),
      y: p1.y + Math.sin(ang) * Math.min(30, dist * 0.28),
    };

    const chargeEnd = 360; // 0-360ms ปั้นลูกบอลกรงสายฟ้าขนาดใหญ่ด้านหน้า
    const impactAt = 680;  // 360-680ms ปาพุ่งเป็นเส้นตรงเป๊ะเข้าชนศัตรู (ตรง impactMs = 680ms)

    // หางสายฟ้าอยู่เลเยอร์หลังสุด (ไม่พาดทับหน้าลูกบอล)
    const dynamicG = new Graphics();
    dynamicG.blendMode = 'add';

    // ตัวลูกบอลสายฟ้าทรงกลม 3 มิติขนาดใหญ่
    const cageOrb = new Container();
    cageOrb.position.set(handPt.x, handPt.y);

    // ทรงกลม 3 มิติโหมด Normal Blend เพื่อให้เห็นความกลมใหญ่, ขอบคม และแสงเงาชัดเจน
    const sphereSp = new Sprite(getLightningSphereTexture('#38BDF8', '#FFD758', '#091538'));
    sphereSp.anchor.set(0.5);
    sphereSp.width = spriteSize;
    sphereSp.height = spriteSize;
    sphereSp.blendMode = 'normal';

    // เส้นวงแหวนกรง 3 แกนหมุนโอบรอบผิวลูกบอล
    const cageG = new Graphics();
    cageG.blendMode = 'add';

    cageOrb.addChild(sphereSp, cageG);
    fx.addChild(dynamicG, cageOrb);

    // แรงส่งตอนปาลูกบอลออก
    fx.addShockwave(handPt.x, handPt.y, '#38BDF8', 12, 52, chargeEnd, 280, 0.88);

    // จังหวะปะทะ (680ms): ลูกบอลขยายเป็นโดมไฟฟ้าครอบล็อกศัตรู + วง Astrolabe + เสาเทสลา 4 มุม + โซ่ช็อต
    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 34, 195, impactAt, 540, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, '#FFD758', 16, 94, impactAt, 660, 0.96);
    fx.addShockwave(hitPt.x, hitPt.y, '#38BDF8', 12, 76, impactAt + 60, 580, 0.9);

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
        // 0-360ms: ลูกบอลกลมใหญ่ขยายพองตัวขึ้นเต็มขนาดด้านหน้าเอลรันโด
        const p = easeOutExpo(mt / chargeEnd);
        const sc = 0.28 + p * 0.78;
        cageOrb.alpha = 1;
        cageOrb.position.set(
          handPt.x + (Math.random() - 0.5) * 2.5,
          handPt.y + (Math.random() - 0.5) * 2.5
        );
        cageOrb.scale.set(sc);
        sphereSp.rotation = mt * 0.0025;
        drawCageOverlayRings(cageG, visualSphereR, mt, 1);

        // เส้นประจุดึงจากรอบนอกมาจบที่ขอบลูกบอล
        for (let k = 0; k < 3; k++) {
          const a = rand(0, Math.PI * 2);
          const outerPt = { x: handPt.x + Math.cos(a) * 58, y: handPt.y + Math.sin(a) * 58 };
          const rimPt = {
            x: handPt.x + Math.cos(a) * visualSphereR * sc,
            y: handPt.y + Math.sin(a) * visualSphereR * sc,
          };
          const pullPts = sampleJaggedPath(outerPt, rimPt, 4, 8);
          drawLayeredBolt(dynamicG, pullPts, {
            colorHex: k === 0 ? '#FFD758' : '#38BDF8',
            coreHex: '#FFFFFF',
            width: 3.2,
            alpha: 0.84,
          });
        }
      } else if (mt <= impactAt) {
        // 360-680ms: ปาพุ่งเป็นเส้นตรงเป๊ะ (หางสายฟ้าเชื่อมจากด้านหลังลูกบอล ไม่พาดบังหน้าบอล)
        const u = easeInOutCubic((mt - chargeEnd) / (impactAt - chargeEnd));
        const curX = handPt.x + (hitPt.x - handPt.x) * u;
        const curY = handPt.y + (hitPt.y - handPt.y) * u;

        cageOrb.alpha = 1;
        cageOrb.position.set(curX, curY);
        cageOrb.scale.set(1.08 + Math.sin(mt * 0.05) * 0.06);
        sphereSp.rotation = mt * 0.004;
        drawCageOverlayRings(cageG, visualSphereR, mt * 1.4, 1);

        // หางสายฟ้าเชื่อมจากด้านหลังมาจบที่ขอบหลังของลูกบอล
        const backEdgePt = {
          x: curX - Math.cos(ang) * visualSphereR,
          y: curY - Math.sin(ang) * visualSphereR,
        };
        const tailU = Math.max(0, u - 0.58);
        const tailPt = {
          x: handPt.x + (hitPt.x - handPt.x) * tailU,
          y: handPt.y + (hitPt.y - handPt.y) * tailU,
        };
        if (Math.hypot(backEdgePt.x - tailPt.x, backEdgePt.y - tailPt.y) > 8) {
          const wakePts = sampleJaggedPath(tailPt, backEdgePt, 6, 10);
          drawLayeredBolt(dynamicG, wakePts, {
            colorHex: '#38BDF8',
            coreHex: '#FFD758',
            width: 8.5,
            alpha: 0.92,
          });
        }
      } else if (mt < impactAt + 280) {
        // 680-960ms: ลูกบอลขยายใหญ่เป็นโดมไฟฟ้าครอบล็อกตัวศัตรูแล้วค่อยๆ จางให้เห็นกรงเสาเทสลา 4 มุม
        const ep = easeOutExpo((mt - impactAt) / 280);
        cageOrb.alpha = Math.max(0, 1 - ep * 0.88);
        cageOrb.position.set(hitPt.x, hitPt.y);
        cageOrb.scale.set(1.12 + ep * 1.35);
        drawCageOverlayRings(cageG, visualSphereR, mt * 1.6, 1 - ep * 0.6);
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

    const warnG = new Graphics();
    warnG.blendMode = 'add';
    fx.addChild(warnG);

    fx.addUpdater((mt) => {
      warnG.clear();
      if (mt >= strikeAt + 80) return;
      const p = Math.min(1, mt / strikeAt);
      const alpha = mt < strikeAt ? Math.min(1, mt / 70) : Math.max(0, 1 - (mt - strikeAt) / 80);

      const rOuter = 68 - easeOutCubic(p) * 32;
      warnG.circle(hitPt.x, hitPt.y, rOuter).stroke({ width: 2.8, color: hexToInt('#FFD758'), alpha: alpha * 0.9 });
      warnG.circle(hitPt.x, hitPt.y, rOuter * 0.62).stroke({ width: 1.8, color: hexToInt('#38BDF8'), alpha: alpha * 0.85 });

      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + p * 1.2;
        warnG
          .moveTo(hitPt.x + Math.cos(a) * (rOuter - 8), hitPt.y + Math.sin(a) * (rOuter - 8))
          .lineTo(hitPt.x + Math.cos(a) * (rOuter + 12), hitPt.y + Math.sin(a) * (rOuter + 12));
        warnG.stroke({ width: 2.5, color: 0xffffff, alpha });
      }

      if (Math.random() < 0.72) {
        const previewPts = sampleJaggedPath(skyPt, hitPt, 7, 16);
        drawLayeredBolt(warnG, previewPts, { colorHex: '#38BDF8', coreHex: '#FFFFFF', width: 3.2, alpha: alpha * 0.65 });
      }
    });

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
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR }) {
    fx.setDuration(3050);
    const climaxAt = 1350;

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

    // ดวงตาพายุตรงกลางใช้ทรงกลม 3 มิติบีบอัดขยายแสงก่อนระเบิด
    const eyeCore = new Sprite(getLightningSphereTexture('#38BDF8', '#FFD758', '#091538'));
    eyeCore.anchor.set(0.5);
    eyeCore.position.set(fxCenter.x, fxCenter.y);
    eyeCore.alpha = 0;
    eyeCore.blendMode = 'normal';
    fx.addChild(eyeCore);

    fx.addUpdater((mt) => {
      if (mt < 520) {
        eyeCore.alpha = 0;
      } else if (mt < climaxAt) {
        const p = (mt - 520) / (climaxAt - 520);
        const sz = 28 + Math.pow(p, 1.35) * 116 + Math.sin(mt * 0.045) * 8;
        eyeCore.width = sz;
        eyeCore.height = sz;
        eyeCore.alpha = 0.35 + p * 0.65;
      } else {
        const fade = Math.max(0, 1 - (mt - climaxAt) / 280);
        eyeCore.alpha = fade;
      }
    });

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