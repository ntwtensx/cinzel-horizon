import Konva from 'konva';
import {
  buildSineWavePoints,
  createTaperedCutNode,
  rand,
} from './vfxPrimitives.js';

export const ELRANDO_VFX_HANDLERS = {
  // 1. กระสุนแห่งแสง: หอกดาวหางสุริยะห่อหุ้มเกลียวไฟฟ้าสีฟ้า-ทอง พุ่งเร็ว + แฉกดาวระเบิด + รอยไหม้
  luminous_bolt(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1340);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const deg = (Math.atan2(p2.y - p1.y, p2.x - p1.x) * 180) / Math.PI;

    const beamGold = fx.addNode(
      new Konva.Line({
        points: [p1.x, p1.y, p2.x, p2.y],
        stroke: '#FFD758',
        strokeWidth: 9,
        opacity: 0.72,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    const electricWrap = fx.addNode(
      new Konva.Line({
        points: buildSineWavePoints(p1, p2, 4, 12, 0),
        stroke: '#38BDF8',
        strokeWidth: 3.2,
        lineCap: 'round',
        globalCompositeOperation: 'lighter',
      })
    );
    fx.addUpdater((mt) => {
      const a = mt < 190 ? 0.85 : Math.max(0, 0.85 * (1 - (mt - 190) / 360));
      beamGold.opacity(a * 0.82);
      electricWrap.points(buildSineWavePoints(p1, p2, 4.5, 13 * a, mt * 0.05));
      electricWrap.opacity(a);
    });

    const comet = new Konva.Group({ x: p1.x, y: p1.y, rotation: deg });
    comet.add(
      createTaperedCutNode(70, 10, '#FFD758', '#FFFFFF'),
      createTaperedCutNode(42, 6, '#38BDF8', '#FFFFFF')
    );
    fx.addProjectile(comet, p1, p2, 185);

    fx.addScorchDecal(p2.x, p2.y, '#FFD758', 86, 145, 1250);
    fx.addGlowBurst(p2.x, p2.y, '#FFFBEB', 26, 142, 145, 480, 0.96);
    fx.addRing(p2.x, p2.y, '#FFD758', 10, 60, 4, 145, 540);
    fx.addRing(p2.x, p2.y, '#38BDF8', 8, 46, 2.4, 195, 480, [6, 6]);
    fx.spawnSprites(p2.x, p2.y, 16, ['#FFD758', '#FFEDB9', '#38BDF8', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 145,
      speedMin: 100,
      speedMax: 260,
    });
    fx.spawnSprites(p2.x, p2.y, 10, ['#FFD758', '#38BDF8', '#FFFFFF'], {
      kind: 'star',
      delayBase: 145,
      sizeMin: 12,
      sizeMax: 24,
    });
  },

  // 2. ง่ามสายฟ้า: สายฟ้าชิ่งต่อเป็นทอดๆ เปลี่ยนสีทุกจังหวะชิ่ง (ทองสุริยะ -> ฟ้าไซอัน -> ม่วงพลาสมา)
  forked_lightning(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1560);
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
      const d = idx * 105;
      fx.addBolt(prev, pt, c.hex, 23, 11, d, 760, true, c.core);
      fx.addScorchDecal(pt.x, pt.y, c.hex, 94, d, 1380);
      fx.addGlowBurst(pt.x, pt.y, c.hex, 26, 134, d, 480, 0.94);
      fx.addRing(pt.x, pt.y, c.hex, 10, 56, 3.8, d, 580);
      fx.spawnSprites(pt.x, pt.y, 18, [c.hex, '#FFFFFF', '#FFEDB9', '#38BDF8'], {
        kind: 'spark',
        delayBase: d,
        speedMin: 95,
        speedMax: 255,
      });
      prev = pt;
    });
  },

  // 3. อัสนีจองจำ: กรงเสาเทสลา 4 มุมล้อมศัตรู + กระแสไฟสีทอง-ฟ้าไซอันช็อตเชื่อมรอบกรงและกากบาท
  lightning_shackles(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1620);
    const hitPt = hitPoints[0] || fxCenter;

    if (Math.hypot(hitPt.x - fxOrigin.x, hitPt.y - fxOrigin.y) > 16) {
      fx.addBolt(fxOrigin, hitPt, '#FFD758', 16, 8.5, 0, 560, false);
    }

    fx.addScorchDecal(hitPt.x, hitPt.y, '#38BDF8', 110, 60, 1500);
    fx.addArcaneCircle(hitPt.x, hitPt.y, 44, '#FFD758', '#38BDF8', 4, 48, -68, 1480);

    // เสาเทสลา 4 มุมปักลงล้อมเป้าหมาย
    const corners = [
      { x: hitPt.x - 28, y: hitPt.y - 26 },
      { x: hitPt.x + 28, y: hitPt.y - 26 },
      { x: hitPt.x + 28, y: hitPt.y + 26 },
      { x: hitPt.x - 28, y: hitPt.y + 26 },
    ];

    corners.forEach((c, idx) => {
      fx.addPillar(c.x, c.y + 8, idx % 2 === 0 ? '#FFD758' : '#38BDF8', 8, 42, 40 + idx * 25, 1180, false);
      const next = corners[(idx + 1) % corners.length];
      fx.addBolt(c, next, idx % 2 === 0 ? '#38BDF8' : '#FFD758', 8, 5, 70 + idx * 25, 1020, false, '#E0F2FE');
    });

    // กากบาทไฟฟ้าช็อตพาดกลางกรง
    fx.addBolt(corners[0], corners[2], '#FFD758', 11, 6.5, 110, 960, false);
    fx.addBolt(corners[1], corners[3], '#38BDF8', 11, 6.5, 140, 960, false, '#E0F2FE');

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFD758', 24, 118, 70, 560, 0.84);
    fx.spawnSprites(hitPt.x, hitPt.y, 22, ['#FFD758', '#38BDF8', '#FFEDB9', '#FFFFFF'], {
      kind: 'spark',
      delayBase: 70,
      speedMin: 72,
      speedMax: 205,
    });
  },

  // 4. โทสะของสายฟ้า: เสาฟ้าผ่ายักษ์ฟาดผ่าฟ้า (แกนขาว-ทอง-ฟ้าไซอัน) + ควันถ่าน + คลื่นกระแทก 3 ชั้น
  wrath_of_lightning(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1620);
    const hitPt = hitPoints[0] || fxCenter;
    const skyPt = { x: hitPt.x + rand(-16, 16), y: hitPt.y - 280 };

    fx.addScorchDecal(hitPt.x, hitPt.y, '#FFD758', 142, 0, 1550);
    fx.addPillar(hitPt.x, hitPt.y + 12, '#38BDF8', 62, 290, 0, 460, true);
    fx.addPillar(hitPt.x, hitPt.y + 12, '#FFD758', 36, 290, 0, 520, true);
    fx.addBolt(skyPt, hitPt, '#FFD758', 24, 16, 0, 800, true);
    fx.addBolt({ x: skyPt.x + 16, y: skyPt.y }, hitPt, '#38BDF8', 20, 9, 30, 740, true, '#E0F2FE');
    fx.addBolt({ x: skyPt.x - 16, y: skyPt.y }, hitPt, '#A78BFA', 18, 6.5, 55, 680, false, '#F3E8FF');

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FFFFFF', 40, 196, 0, 580, 0.98);
    fx.addRing(hitPt.x, hitPt.y, '#FFD758', 14, 88, 5.5, 0, 720);
    fx.addRing(hitPt.x, hitPt.y, '#38BDF8', 10, 72, 3.2, 85, 660, [10, 6]);
    fx.addRing(hitPt.x, hitPt.y, '#A78BFA', 8, 54, 2.2, 150, 600);

    fx.spawnSprites(hitPt.x, hitPt.y, 10, ['#18181B', '#3F3F46'], {
      kind: 'smoke',
      speedMin: 26,
      speedMax: 88,
      sizeMin: 48,
      sizeMax: 88,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 32, ['#FFD758', '#38BDF8', '#A78BFA', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 115,
      speedMax: 300,
    });
  },

  // 5. ★ อัสนีบาตทลายนภา: พายุหมุน 3 สี (ทอง-ฟ้าไซอัน-ม่วงพลาสมา) + ฟ้าผ่า 9 สายกระหน่ำทั่วพื้นที่ 5×5
  cataclysmic_horizon(fx, { fxCenter, hitPoints, areaR, ts }) {
    fx.setDuration(1960);

    fx.spawnSprites(fxCenter.x, fxCenter.y, 18, ['#1E1B2E', '#1E293B', '#422006'], {
      kind: 'smoke',
      speedMin: 20,
      speedMax: 82,
      spread: areaR * 0.65,
      sizeMin: 78,
      sizeMax: 136,
      lifeMin: 1080,
      lifeMax: 1800,
    });

    fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.98, '#FFD758', '#38BDF8', 8, -58, 86, 1820);
    fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.64, '#A78BFA', '#FFEDB9', 6, 72, -96, 1740);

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
      fx.addScorchDecal(pt.x, pt.y, theme.hex, 98, d, 1480);
      fx.addBolt({ x: pt.x + rand(-38, 38), y: pt.y - 260 }, pt, theme.hex, 23, 13.5, d, 680, true, theme.core);
      fx.addGlowBurst(pt.x, pt.y, theme.hex, 28, 156, d, 480, 0.92);
    });

    fx.addRing(fxCenter.x, fxCenter.y, '#FFD758', 20, areaR * 1.08, 6.5, 0, 1080);
    fx.addRing(fxCenter.x, fxCenter.y, '#38BDF8', 16, areaR * 1.15, 4.5, 140, 1040, [14, 8]);
    fx.addRing(fxCenter.x, fxCenter.y, '#A78BFA', 12, areaR * 1.22, 3.2, 260, 1000);
    fx.spawnSprites(fxCenter.x, fxCenter.y, 46, ['#FFD758', '#38BDF8', '#A78BFA', '#FFEDB9', '#FFFFFF'], {
      kind: 'spark',
      speedMin: 115,
      speedMax: 320,
      sizeMin: 16,
      sizeMax: 32,
    });
  },
};