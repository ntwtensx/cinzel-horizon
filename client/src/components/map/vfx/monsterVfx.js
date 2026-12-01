import Konva from 'konva';
import { createCurvedClawNode, createTaperedCutNode } from './vfxPrimitives.js';

export const MONSTER_VFX_HANDLERS = {
  // กรงเล็บจู่โจม: รอยกรงเล็บโค้ง 3 แถบสีแดงฉาน-ส้มเพลิง + รอยฉีกตัดไขว้ + หมอกเลือดเข้ม
  monster_strike(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1340);
    const hitPt = hitPoints[0] || fxCenter;

    const claw1 = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: -34, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    claw1.add(createCurvedClawNode('#E11D48', '#FEF08A'));
    fx.addSlash(claw1, 0, 560, 32);

    // รอยกรงเล็บตัดเฉียงซ้อนเพิ่มความดุดัน
    const rendCut = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: 38, scaleX: 0.2, scaleY: 0.2, opacity: 0 });
    rendCut.add(createTaperedCutNode(84, 11, '#F97316', '#FFE4E6'));
    fx.addSlash(rendCut, 90, 480);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 26, 142, 0, 500, 0.9);
    fx.addRing(hitPt.x, hitPt.y, '#F97316', 12, 58, 3.8, 35, 540);
    fx.addRing(hitPt.x, hitPt.y, '#E11D48', 8, 44, 2.5, 95, 480, [6, 5]);
    fx.spawnSprites(hitPt.x, hitPt.y, 10, ['#4C0519', '#881337'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 84,
      sizeMin: 44,
      sizeMax: 80,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 24, ['#FB7185', '#E11D48', '#F97316', '#FEF08A'], {
      kind: 'spark',
      speedMin: 90,
      speedMax: 255,
    });
  },
};

export function runFallbackVfx(fx, { fxCenter, areaR, color }) {
  fx.setDuration(1280);
  fx.addArcaneCircle(fxCenter.x, fxCenter.y, areaR * 0.78, color, '#FFFBEB', 6, 36, -54, 1100);
  fx.addGlowBurst(fxCenter.x, fxCenter.y, color, 24, 134, 0, 520, 0.85);
  fx.addRing(fxCenter.x, fxCenter.y, color, 12, areaR, 3.8, 0, 800);
  fx.spawnSprites(fxCenter.x, fxCenter.y, 18, [color, '#FFFBEB'], { kind: 'spark' });
}