import Konva from 'konva';
import { createCurvedClawNode } from './vfxPrimitives.js';

export const MONSTER_VFX_HANDLERS = {
  // กรงเล็บจู่โจม: รอยกรงเล็บโค้ง 3 แถบสีแดงฉาน-ส้มเพลิง + หมอกเลือดเข้ม + สะเก็ดไฟ
  monster_strike(fx, { fxCenter, hitPoints }) {
    fx.setDuration(1280);
    const hitPt = hitPoints[0] || fxCenter;

    const clawG = new Konva.Group({ x: hitPt.x, y: hitPt.y, rotation: -32, scaleX: 0.25, scaleY: 0.25, opacity: 0 });
    clawG.add(createCurvedClawNode('#E11D48', '#FEF08A'));
    fx.addSlash(clawG, 0, 540, 28);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#FB7185', 24, 132, 0, 480, 0.88);
    fx.addRing(hitPt.x, hitPt.y, '#F97316', 12, 54, 3.5, 40, 520);
    fx.spawnSprites(hitPt.x, hitPt.y, 8, ['#4C0519', '#881337'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 80,
      sizeMin: 42,
      sizeMax: 76,
    });
    fx.spawnSprites(hitPt.x, hitPt.y, 22, ['#FB7185', '#E11D48', '#F97316', '#FEF08A'], {
      kind: 'spark',
      speedMin: 85,
      speedMax: 245,
    });
  },
};

export function runFallbackVfx(fx, { fxCenter, areaR, color }) {
  fx.setDuration(1250);
  fx.addGlowBurst(fxCenter.x, fxCenter.y, color, 24, 130, 0, 520, 0.85);
  fx.addRing(fxCenter.x, fxCenter.y, color, 12, areaR, 3.8, 0, 800);
  fx.spawnSprites(fxCenter.x, fxCenter.y, 18, [color, '#FFFBEB'], { kind: 'spark' });
}