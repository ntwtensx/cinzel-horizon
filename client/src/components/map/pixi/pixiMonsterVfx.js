import { Container, Graphics, Sprite } from 'pixi.js';
import {
  drawLayeredBolt,
  easeOutCubic,
  easeOutExpo,
  getCurvedClawTexture,
  getOrbTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
  sampleJaggedPath,
} from './pixiPrimitives.js';

export const PIXI_MONSTER_HANDLERS = {
  // 1. ⚔️ โหมดประชิด (monster_strike — ใช้คู่กับ Predatory Telegraph ไร้กงล้อ): เส้นกระโจน Motion Blur + กรงเล็บโค้ง 3 แถบ + รอยฉีกเฉียง
  monster_strike(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1360);
    const p1 = fxOrigin;
    const hitPt = hitPoints[0] || fxCenter;
    const dx = hitPt.x - p1.x;
    const dy = hitPt.y - p1.y;
    const dist = Math.hypot(dx, dy);
    const rad = Math.atan2(dy, dx);

    // เส้นกระโจน Motion Blur สีเลือด-ส้มพุ่งฉีกอากาศจากมอนสเตอร์เข้าหาเหยื่อ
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
          { off: -11, hex: '#E11D48', w: 3.4 },
          { off: 0, hex: '#FB7185', w: 8.2 },
          { off: 11, hex: '#F97316', w: 3.4 },
        ];
        for (const l of lanes) {
          const sx = p1.x + nx * l.off;
          const sy = p1.y + ny * l.off;
          lungeG.moveTo(sx, sy).lineTo(sx + dx * reach, sy + dy * reach);
          lungeG.stroke({ width: l.w, color: hexToInt(l.hex), alpha, cap: 'round' });
        }
      });
    }

    // กรงเล็บโค้ง 3 แถบตวัดหนักหน่วง
    const clawSp = new Sprite(getCurvedClawTexture('#E11D48', '#FEF08A'));
    clawSp.anchor.set(0.5);
    clawSp.position.set(hitPt.x, hitPt.y);
    clawSp.width = 112;
    clawSp.height = 92;
    clawSp.rotation = rad - 0.58;
    clawSp.blendMode = 'add';
    fx.addSlash(clawSp, 35, 560, 0.65);

    // รอยฉีกเฉียงซ้อนจังหวะสองเพิ่มน้ำหนักแรงข่วน
    const rendSp = new Sprite(getTaperedCutTexture('#F97316', '#FFE4E6'));
    rendSp.anchor.set(0.5);
    rendSp.position.set(hitPt.x, hitPt.y);
    rendSp.width = 104;
    rendSp.height = 26;
    rendSp.rotation = rad + 0.66;
    rendSp.blendMode = 'add';
    fx.addSlash(rendSp, 115, 480);

    fx.addGlowBurst(hitPt.x, hitPt.y, '#E11D48', 28, 152, 35, 500, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, '#F97316', 12, 66, 50, 540, 0.94);
    fx.addShockwave(hitPt.x, hitPt.y, '#E11D48', 8, 50, 115, 480, 0.85);

    fx.spawnParticles(hitPt.x, hitPt.y, 12, ['#4C0519', '#881337', '#1F0910'], {
      kind: 'smoke',
      speedMin: 24,
      speedMax: 86,
      delayBase: 35,
      sizeMin: 46,
      sizeMax: 86,
    });
    fx.spawnParticles(hitPt.x, hitPt.y, 26, ['#FB7185', '#E11D48', '#F97316', '#FEF08A'], {
      kind: 'spark',
      speedMin: 95,
      speedMax: 270,
      delayBase: 40,
      sizeMin: 14,
      sizeMax: 26,
    });
  },

  // 2. 🔥 โหมดยิงพลัง (monster_blast — ใช้คู่กับตราผนึกอสูร): ลูกพลังทมิฬแกนดำ-ม่วงแดงพุ่งทะลวงพร้อมสายฟ้ามืด + ระเบิดคลื่น 3 ชั้น
  monster_blast(fx, { fxOrigin, fxCenter, hitPoints }) {
    fx.setDuration(1560);
    const p1 = fxOrigin;
    const p2 = hitPoints[0] || fxCenter;
    const dx = p2.x - p1.x;
    const dy = p2.y - p1.y;
    const flightDur = 215;

    // แรงสะท้อนปากกระบอกทมิฬต้นทาง
    fx.addGlowBurst(p1.x, p1.y, '#A855F7', 22, 115, 0, 420, 0.9);
    fx.addShockwave(p1.x, p1.y, '#E11D48', 10, 52, 0, 380, 0.88);
    fx.spawnParticles(p1.x, p1.y, 8, ['#1E1B2E', '#4C0519'], {
      kind: 'smoke',
      speedMin: 18,
      speedMax: 64,
      sizeMin: 38,
      sizeMax: 68,
    });

    // ลูกพลังทมิฬ (Void Core + ม่วงอเมทิสต์ + ขอบเลือดเพลิง)
    const orb = new Container();
    orb.position.set(p1.x, p1.y);

    const orbAura = new Sprite(getOrbTexture('#A855F7', '#FB7185'));
    orbAura.anchor.set(0.5);
    orbAura.width = 82;
    orbAura.height = 82;
    orbAura.blendMode = 'add';

    const voidCore = new Graphics();
    voidCore.circle(0, 0, 14).fill({ color: 0x09040e, alpha: 0.95 });
    voidCore.circle(0, 0, 15).stroke({ width: 3, color: hexToInt('#FB7185'), alpha: 0.96 });

    const orbStar = new Sprite(getStarTexture('#FEF08A'));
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

        // หางลำแสงทมิฬ + ประกายสายฟ้ามืดหยักตามแนวพุ่ง
        beamTrailG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
        beamTrailG.stroke({ width: 22, color: hexToInt('#581C87'), alpha: 0.52, cap: 'round' });
        beamTrailG.moveTo(p1.x, p1.y).lineTo(cur.x, cur.y);
        beamTrailG.stroke({ width: 9, color: hexToInt('#E11D48'), alpha: 0.88, cap: 'round' });

        const corruptPts = sampleJaggedPath(p1, cur, 6, 14);
        drawLayeredBolt(beamTrailG, corruptPts, {
          colorHex: '#A855F7',
          coreHex: '#FDA4AF',
          width: 6.5,
          alpha: 0.92,
        });
      } else {
        orb.alpha = 0;
        const after = mt - flightDur;
        if (after < 280) {
          const fade = 1 - after / 280;
          beamTrailG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamTrailG.stroke({ width: 14 * fade, color: hexToInt('#7E22CE'), alpha: fade * 0.5, cap: 'round' });
          beamTrailG.moveTo(p1.x, p1.y).lineTo(p2.x, p2.y);
          beamTrailG.stroke({ width: 5 * fade, color: hexToInt('#FB7185'), alpha: fade * 0.8, cap: 'round' });
        }
      }
    });

    // ระเบิดพลังทมิฬปลายทาง (คลื่น 3 ชั้น 3 สี + หมอกมืด + เศษผลึกและประกายไฟ)
    fx.addGlowBurst(p2.x, p2.y, '#FB7185', 32, 188, flightDur, 560, 0.96);
    fx.addGlowBurst(p2.x, p2.y, '#A855F7', 26, 168, flightDur + 35, 620, 0.88);
    fx.addShockwave(p2.x, p2.y, '#E11D48', 14, 92, flightDur, 640, 0.96);
    fx.addShockwave(p2.x, p2.y, '#A855F7', 10, 74, flightDur + 65, 600, 0.9);
    fx.addShockwave(p2.x, p2.y, '#FEF08A', 8, 52, flightDur + 125, 520, 0.82);

    fx.spawnParticles(p2.x, p2.y, 14, ['#1E1B2E', '#3B0764', '#4C0519'], {
      kind: 'smoke',
      delayBase: flightDur,
      speedMin: 24,
      speedMax: 96,
      sizeMin: 56,
      sizeMax: 102,
    });
    fx.spawnParticles(p2.x, p2.y, 26, ['#E11D48', '#A855F7', '#FB7185', '#FEF08A'], {
      kind: 'spark',
      delayBase: flightDur,
      speedMin: 100,
      speedMax: 280,
      sizeMin: 14,
      sizeMax: 28,
    });
    fx.spawnParticles(p2.x, p2.y, 14, ['#A855F7', '#FB7185', '#F472B6'], {
      kind: 'shard',
      delayBase: flightDur + 20,
      speedMin: 75,
      speedMax: 215,
      sizeMin: 12,
      sizeMax: 22,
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