import Konva from 'konva';
import {
  buildJaggedPoints,
  buildSineWavePoints,
  createTaperedCutNode,
  easeOutExpo,
  rand,
} from './vfxPrimitives.js';

export const ELRANDO_VFX_HANDLERS = {
  // 1. กระสุนแห่งแสง: บอลประจุสุริยะต้นทาง + ลำแสงพลาสมาพันเกลียวสายฟ้าสีฟ้า + หอกดาวหาง + ระเบิดดาวสุริยะ
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1460);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const deg = (Math.atan2(dy, dx) * 180) / Math.PI;

    fx.addGlowBurst(p1.x, p1.y, '#FFD758', 22, 112, 0, 440, 0.9);
    fx.addRing(p1.x, p1.y, '#38BDF8', 10, 46, 3, 0, 400);

    const beamOuter = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#FFD758',
        strokeWidth: 16,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );
    const beamCore = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#FFFFFF',
        strokeWidth: 4.5,
        lineCap: 'round',
        opacity: 0,
      })
    );
    const electricWrap = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#38BDF8',
        strokeWidth: 3.6,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );
    const crackleBolt = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p1.x, p1.y],
        stroke: '#FFEDB9',
        strokeWidth: 2.2,
        lineCap: 'round',
        opacity: 0,
        globalCompositeOperation: 'lighter',
      })
    );

    let lastCrack = -999;
    fx.addUpdater((mt) => {
      const reach = easeOutExpo(Math.min(1, mt / 185));
      const tip = { x: p1.x + dx * reach, y: p1.y + dy * reach };
      const a = mt < 260 ? 0.94 : Math.max(0, 0.94 * (1 - (mt - 260) / 380));

      beamOuter.points([p1.x, p1.y, tip.x, tip.y]);
      beamCore.points([p1.x, p1.y, tip.x, tip.y]);
      beamOuter.opacity(a * 0.72);
      beamCore.opacity(a);

      electricWrap.points(buildSineWavePoints(p1, tip, 4.5, 14 * a, -mt * 0.055, 28));
      electricWrap.opacity(a * 0.95);

      if (mt - lastCrack > 55 && a > 0.1) {
        lastCrack = mt;
        crackleBolt.points(buildJaggedPoints(p1, tip, 7, 13));
      }
      crackleBolt.opacity(a * 0.75);
    });

    const comet = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
    comet.add(
      createTaperedCutNode(78, 12, '#FFD758', '#FFFFFF'),
      createTaperedCutNode(48, 7, '#38BDF8', '#FFFFFF')
    );
    fx.addProjectile(comet, p1, p2, 185);

    fx.addScorchDecal(p2.x, p2.y, '#FFD758', 92, 165, 1280);
    fx.addGlowBurst(p2.x, p2.y, '#FFFBEB', 28, 156, 165, 500, 0.96);
    fx.addRing(p2.x, p2.y, '#FFD758', 10, 66, 4.4, 165, 560);
    fx.addRing(p2.x, p2.y, '#38BDF8', 8, 52, 2.6, 215, 500, [6, 6]);
    fx.spawnSprites(p2.x, p2.y, 20, ['#FFD758', '#FFEDB9', '#38BDF8', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 165,
      speedMin: 105,
      speedMax: 270,
    });
    fx.spawnSprites(p2.x, p2.y, 12, ['#FFD758', '#38BDF8', '#FFFFFF'], {
      kind: 'star',
      delayBase: 165,
      sizeMin: 12,
      sizeMax: 26,
    });
  },

  // 2. ง่ามสายฟ้า: สายฟ้าชิ่งต่อเป็นทอดๆ เปลี่ยนสีทุกจังหวะชิ่ง (ทองสุริยะ -> ฟ้าไซอัน -> ม่วงพลาสมา) + กิ่งย่อย
  forked_lightning(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1620);
    const chainPalette = [
      { hex: '#FFD758', core: '#FFF7AE' },
      { hex: '#38BDF8', core: '#E0F2FE' },
      { hex: '#A78BFA', core: '#F3E8FF' },
      { hex: '#FCE59A', core: '#FFFFFF' },
    ];

    let prev = fxOrigin;
    const pts = hitPoints.length > 0 ? hitPoints : [fxCenter];
    pts.forEach((pt, idx) => {
      const c = chainPalette[idx % chainPalette.length];
      const d = idx * 110;
      fx.addBolt(prev, pt, c.hex, 24, 11.5, d, 780, true, c.core);
      // สายฟ้าคู่ขนานเส้นบางชิ่งตามเสริมมิติ
      fx.addBolt(prev, pt, idx % 2 === 0 ? '#38BDF8' : '#FFD758', 30, 4.5, d + 35, 620, false, '#FFFFFF');
      fx.addScorchDecal(pt.x, pt.y, c.hex, 98, d, 1400);
      fx.addGlowBurst(pt.x, pt.y, c.hex, 28, 142, d, 500, 0.94);
      fx.addRing(pt.x, pt.y, c.hex, 10, 60, 4, d, 600);
      fx.spawnSprites(pt.x, pt.y, 20, [c.hex, '#FFFFFF', '#FFEDB9', '#38BDF8'], {
        kind: 'spark',
        delayBase: d,
        speedMin: 100,
        speedMax: 265,
      });
      prev = pt;
    });
  },

  // 3. อัสนีจองจำ: วงเข็มทิศสายฟ้าเอลรันโด + เสาเทสลา 4 มุม + รั้วไฟฟ้าช็อตเชื่อมรอบกรงและกากบาท
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1680);
    const hitPt = hitPoints[0] || fxCenter;

    if (Math.hypot(hitPt.x - fxOrigin.x, hitPt.y - fxOrigin.y) > 16) {
      fx.addBolt(fxOrigin, hitPt, '#FFD758', 16, 9, 0, 580, true);
    }

    fx.addScorchDecal(hitPt.x, hitPt.y, '#38BDF8', 114, 60, 1520);
    fx.addCharacterSigil('elrando', hitPt.x, hitPt.y, 46, '#FFD758', '#38BDF8', 48, -72, 1520);

    const corners = [
      { x: hitPt.x - 29, y: hitPt.y - 27 },
      { x: hitPt.x + 29, y: hitPt.y - 27 },
      { x: hitPt.x + 29, y: hitPt.y + 27 },
      { x: hitPt.x - 29, y: hitPt.y + 27 },
    ];

    corners.forEach((c, idx) => {
      fx.addPillar(c.x, c.y + 8, idx % 2 === 0 ? '#FFD758' : '#38BDF8', 9, 46, 35 + idx * 25, 1220, false);
      const next = corners[(idx + 1) % corners.length];
      fx.addBolt(c, next, idx % 2 === 0 ? '#38BDF8' : '#FFD758', 9, 5.4, 65 + idx * 25, 1080, false, '#E0F2FE');
    });

    fx.addBolt(corners[0], corners[2], '#FFD758', 11, 6.8, 105, 1000, false);
    fx.addBolt(corners[1], corners[3], '#38BDF8', 11, 6.8, 135, 1000, false, '#E0F2FE');

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFD758', 26, 124, 70, 580, 0.86);
    fx.spawnSprites(hitPt.x, hitPt.y, 24, ['#FFD758', '#38BDF8', '#FFEDB9', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 70,
      speedMin: 75,
      speedMax: 215,
    });
  },

  // 4. โทสะของสายฟ้า: เสาฟ้าผ่ายักษ์ 3 สายพันเกลียวจากขอบฟ้า + เข็มทิศสายฟ้าจุดตก + หลุมรอยไหม้ใหญ่
  wrath_of_lightning(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1680);
    const hitPt = hitPoints[0] || fxCenter;
    const skyPt = { x: hitPt.x + rand(-16, 16), y: hitPt.y - 290 };

    fx.addScorchDecal(hitPt.x, hitPt.y, '#FFD758', 148, 0, 1580);
    fx.addCharacterSigil('elrando', hitPt.x, hitPt.y, 58, '#FFD758', '#38BDF8', -68, 95, 1250);
    fx.addPillar(hitPt.x, hitPt.y + 12, '#38BDF8', 66, 300, 0, 480, true);
    fx.addPillar(hitPt.x, hitPt.y + 12, '#FFD758', 38, 300, 0, 540, true);
    fx.addBolt(skyPt, hitPt, '#FFD758', 24, 17, 0, 820, true);
    fx.addBolt({ x: skyPt.x + 18, y: skyPt.y }, hitPt, '#38BDF8', 21, 9.5, 28, 760, true, '#E0F2FE');
    fx.addBolt({ x: skyPt.x - 18, y: skyPt.y }, hitPt, '#A78BFA', 18, 6.8, 52, 700, false, '#F3E8FF');

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 42, 206, 0, 600, 0.98);
    fx.addRing(hitPt.x, hitPt.y, '#FFD758', 14, 92, 5.8, 0, 740);
    fx.addRing(hitPt.x, hitPt.y, '#38BDF8', 10, 76, 3.4, 85, 680, [10, 6]);
    fx.addRing(hitPt.x, hitPt.y, '#A78BFA', 8, 58, 2.4, 150, 620);

    fx.spawnSprites(hitPt.x, hitPt.y, 12, ['#18181B', '#3F3F46'], {
      kind: 'smoke',
      speedMin: 26,
      speedMax: 90,
      sizeMin: 50,
      sizeMax: 92,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 34, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 120,
      speedMax: 310,
    });
  },

  // 5. ★ อัสนีบาตทลายนภา: เข็มทิศพายุเอลรันโด 2 ชั้นหมุนสวนทาง + ฟ้าผ่า 9 สาย 3 สีกระหน่ำทั่วพื้นที่ 5×5
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR, ts }) {
    fx.setDuration(2020);

    fx.spawnSprites(fxCenter.x, fxCenter.y, 18, ['#1E1B2E', '#1E293B', '#422006'], {
      kind: 'smoke',
      speedMin: 20,
      speedMax: 84,
      spread: areaR * 0.65,
      sizeMin: 80,
      sizeMax: 138,
      lifeMin: 1100,
      lifeMax: 1850,
    });

    fx.addCharacterSigil('elrando', fxCenter.x, fxCenter.y, areaR * 1.0, '#FFD758', '#38BDF8', -58, 86, 1880);
    fx.addCharacterSigil('elrando', fxCenter.x, fxCenter.y, areaR * 0.62, '#A78BFA', '#FFEDB9', 74, -104, 1800);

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
      const d = idx * 78;
      fx.addScorchDecal(pt.x, pt.y, theme.hex, 102, d, 1520);
      fx.addPillar(pt.x, pt.y + 10, theme.hex, 26, 260, d, 320, true);
      fx.addBolt({ x: pt.x + rand(-38, 38), y: pt.y - 270 }, pt, theme.hex, 23, 14, d, 700, true, theme.core);
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 30, 162, d, 500, 0.94);
    });

    fx.addRing(fxCenter.x, fxCenter.y, '#FFD758', 20, areaR * 1.1, 6.8, 0, 1100);
    fx.addRing(fxCenter.x, fxCenter.y, '#38BDF8', 16, areaR * 1.18, 4.6, 140, 1060, [14, 8]);
    fx.addRing(fxCenter.x, fxCenter.y, '#A78BFA', 12, areaR * 1.26, 3.4, 260, 1020);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 48, ['#FFD758', '#38BDF8', '#A78BFA', '#FFEDB9', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 120,
      speedMax: 330,
      sizeMin: 16,
      sizeMax: 34,
    });
  },
};