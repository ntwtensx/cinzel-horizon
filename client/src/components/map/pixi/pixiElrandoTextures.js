import { Texture } from 'pixi.js';
import { hexToRgba } from './pixiPrimitives.js';

export const ELRANDO_COLORS = {
  STORM_DEEP: '#05091B',
  STORM_NAVY: '#0D1736',
  GOLD: '#FFD758',
  GOLD_CORE: '#FFF7AE',
  CYAN: '#38BDF8',
  ICE: '#E0F2FE',
  VIOLET: '#A78BFA',
  LAVENDER: '#F3E8FF',
  WHITE: '#FFFFFF',
};

const { GOLD, GOLD_CORE, CYAN, ICE, VIOLET, WHITE } = ELRANDO_COLORS;
export const STORM_PALETTE = [GOLD, CYAN, VIOLET, ICE, WHITE];

const TEX_CACHE = new Map();

function getCached(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (TEX_CACHE.has(key)) return TEX_CACHE.get(key);
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);
  const tex = Texture.from(canvas);
  TEX_CACHE.set(key, tex);
  return tex;
}

// 1. ม่านเมฆพายุทมิฬพร้อมเส้นฟ้าแลบในก้อนเมฆ (normal blend ขับสายฟ้าให้ตัดฉากทุกแผนที่)
export function getStormBackdropTexture(variant = 'tempest') {
  return getCached(`elrando:storm_bg:${variant}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.485;

    const base = ctx.createRadialGradient(cx, cy, r * 0.06, cx, cy, r);
    base.addColorStop(0, 'rgba(4, 7, 22, 0.94)');
    base.addColorStop(0.52, 'rgba(11, 18, 44, 0.84)');
    base.addColorStop(0.82, 'rgba(26, 30, 68, 0.44)');
    base.addColorStop(1, 'rgba(4, 7, 22, 0)');
    ctx.fillStyle = base;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    // ก้อนเมฆประจุฟ้า-ม่วง-ทองด้านในพายุ
    const clouds =
      variant === 'judgement'
        ? [[-28, -24, 62, CYAN, 0.34], [30, -16, 60, GOLD, 0.3], [16, 32, 62, VIOLET, 0.32], [-24, 28, 56, CYAN, 0.24]]
        : [[-38, -28, 72, CYAN, 0.32], [38, -22, 70, VIOLET, 0.36], [24, 38, 68, GOLD, 0.28], [-32, 34, 66, '#1D4ED8', 0.34]];

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const [ox, oy, nr, hex, a] of clouds) {
      const ng = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, nr);
      ng.addColorStop(0, hexToRgba(hex, a));
      ng.addColorStop(0.55, hexToRgba(hex, a * 0.32));
      ng.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = ng;
      ctx.beginPath();
      ctx.arc(cx + ox, cy + oy, nr, 0, Math.PI * 2);
      ctx.fill();
    }

    // เส้นฟ้าแลบจางๆ แฝงอยู่ในชั้นเมฆ
    ctx.strokeStyle = hexToRgba(ICE, 0.38);
    ctx.lineWidth = 1.4;
    ctx.lineCap = 'round';
    const veins = [
      [[cx - 64, cy - 28], [cx - 34, cy - 12], [cx - 48, cy + 16], [cx - 18, cy + 38]],
      [[cx + 58, cy - 36], [cx + 32, cy - 8], [cx + 46, cy + 18], [cx + 16, cy + 48]],
      [[cx - 24, cy - 66], [cx + 4, cy - 36], [cx - 12, cy - 14], [cx + 22, cy + 8]],
    ];
    for (const v of veins) {
      ctx.beginPath();
      ctx.moveTo(v[0][0], v[0][1]);
      for (let i = 1; i < v.length; i++) ctx.lineTo(v[i][0], v[i][1]);
      ctx.stroke();
    }
    ctx.restore();
  });
}

// 2. หอกสายฟ้าแหลมเดี่ยวบริสุทธิ์ (Single-Prong Pure Lightning Spear — แทนที่หอกสามง่ามเดิม)
export function getLightningSpearTexture() {
  return getCached('elrando:single_lightning_spear_v3', 288, 96, (ctx, w, h) => {
    const cy = h / 2;

    ctx.save();
    // 1. ออร่าพลาสมาสีฟ้าไอซ์-ทองคลุมตามทรงแหลมของสายฟ้า
    const halo = ctx.createRadialGradient(178, cy, 8, 152, cy, 128);
    halo.addColorStop(0, 'rgba(255, 247, 174, 0.72)');
    halo.addColorStop(0.35, hexToRgba(CYAN, 0.48));
    halo.addColorStop(0.7, hexToRgba(VIOLET, 0.2));
    halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = halo;
    ctx.fillRect(0, 0, w, h);

    // 2. เงาตัดขอบสีครามดำบางๆ เพื่อให้ตัวสายฟ้าแหลมคมชัดบนทุกสีแผนที่
    const traceOuterBolt = () => {
      ctx.beginPath();
      ctx.moveTo(10, cy);               // หางสายฟ้าเรียวแหลมด้านหลัง
      ctx.lineTo(66, cy - 8);
      ctx.lineTo(58, cy - 3.5);
      ctx.lineTo(126, cy - 12);
      ctx.lineTo(116, cy - 5.5);
      ctx.lineTo(176, cy - 19);         // บ่าคมสายฟ้าด้านบน
      ctx.lineTo(168, cy - 10);
      ctx.lineTo(278, cy);              // ปลายหอกสายฟ้าแหลมเดี่ยวคมกริบ!
      ctx.lineTo(168, cy + 10);
      ctx.lineTo(176, cy + 19);         // บ่าคมสายฟ้าด้านล่าง
      ctx.lineTo(116, cy + 5.5);
      ctx.lineTo(126, cy + 12);
      ctx.lineTo(58, cy + 3.5);
      ctx.lineTo(66, cy + 8);
      ctx.closePath();
    };

    ctx.shadowColor = hexToRgba(CYAN, 0.92);
    ctx.shadowBlur = 12;
    traceOuterBolt();
    const bladeGrad = ctx.createLinearGradient(12, cy, 278, cy);
    bladeGrad.addColorStop(0, '#0284C7');
    bladeGrad.addColorStop(0.28, CYAN);
    bladeGrad.addColorStop(0.62, GOLD);
    bladeGrad.addColorStop(0.88, GOLD_CORE);
    bladeGrad.addColorStop(1, WHITE);
    ctx.fillStyle = bladeGrad;
    ctx.fill();

    // ขอบตัดสีเข้มบางๆ ให้รูปทรงสายฟ้าหยักคมกริบ
    ctx.shadowBlur = 0;
    traceOuterBolt();
    ctx.strokeStyle = 'rgba(7, 13, 34, 0.72)';
    ctx.lineWidth = 1.8;
    ctx.stroke();

    // 3. ชั้นแกนพลังงานสีทองสว่างด้านใน
    ctx.beginPath();
    ctx.moveTo(26, cy);
    ctx.lineTo(118, cy - 5.5);
    ctx.lineTo(172, cy - 10.5);
    ctx.lineTo(270, cy);
    ctx.lineTo(172, cy + 10.5);
    ctx.lineTo(118, cy + 5.5);
    ctx.closePath();
    const midGrad = ctx.createLinearGradient(26, cy, 270, cy);
    midGrad.addColorStop(0, hexToRgba(ICE, 0.78));
    midGrad.addColorStop(0.45, GOLD_CORE);
    midGrad.addColorStop(1, WHITE);
    ctx.fillStyle = midGrad;
    ctx.fill();

    // 4. เส้นแกนขาวเจิดจ้าพาดยาวถึงปลายแหลม + ริ้วสายฟ้าเล็กๆ แตกออกด้านข้าง
    ctx.beginPath();
    ctx.moveTo(32, cy);
    ctx.lineTo(268, cy);
    ctx.strokeStyle = WHITE;
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(ICE, 0.9);
    ctx.lineWidth = 1.5;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(118, cy + dir * 5);
      ctx.lineTo(144, cy + dir * 21);
      ctx.lineTo(164, cy + dir * 15);
      ctx.stroke();
    }

    // 5. จุดแฟลร์ขาวตรงปลายแหลมสุด
    const tipGlow = ctx.createRadialGradient(268, cy, 1, 268, cy, 16);
    tipGlow.addColorStop(0, WHITE);
    tipGlow.addColorStop(0.45, hexToRgba(GOLD_CORE, 0.85));
    tipGlow.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = tipGlow;
    ctx.beginPath();
    ctx.arc(268, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });
}

// 3. ลูกบอลสายฟ้า 3 มิติทรงกลมใหญ่คมชัด
export function getLightningSphereTexture(rimHex = CYAN, coreHex = GOLD, deepHex = '#091538') {
  return getCached(`elrando:sphere_v3:${rimHex}:${coreHex}:${deepHex}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 64;

    const halo = ctx.createRadialGradient(cx, cy, r - 4, cx, cy, w / 2 - 2);
    halo.addColorStop(0, hexToRgba(rimHex, 0.62));
    halo.addColorStop(0.5, hexToRgba(rimHex, 0.22));
    halo.addColorStop(1, hexToRgba(rimHex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, w / 2 - 2, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = hexToRgba(deepHex, 0.94);
    ctx.fillRect(0, 0, w, h);

    const sphereGrad = ctx.createRadialGradient(cx - 14, cy - 14, 4, cx, cy, r);
    sphereGrad.addColorStop(0, WHITE);
    sphereGrad.addColorStop(0.24, hexToRgba(coreHex, 0.95));
    sphereGrad.addColorStop(0.58, hexToRgba(rimHex, 0.62));
    sphereGrad.addColorStop(0.88, hexToRgba(deepHex, 0.86));
    sphereGrad.addColorStop(1, hexToRgba(rimHex, 0.92));
    ctx.fillStyle = sphereGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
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

    ctx.beginPath();
    ctx.ellipse(cx - 22, cy - 24, 18, 9, -Math.PI / 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.fill();
    ctx.restore();

    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(rimHex, 0.96);
    ctx.lineWidth = 5.2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, r - 0.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 2.0;
    ctx.stroke();
  });
}

// 4. รอยพื้นไหม้แตกร้าวเรืองประจุไฟฟ้า (normal blend สำหรับจุดฟ้าผ่าใหญ่)
export function getThunderCraterTexture(accentHex = GOLD) {
  return getCached(`elrando:crater:${accentHex}`, 256, 256, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const scorch = ctx.createRadialGradient(cx, cy, 8, cx, cy, 114);
    scorch.addColorStop(0, 'rgba(3, 5, 14, 0.92)');
    scorch.addColorStop(0.45, 'rgba(10, 14, 30, 0.68)');
    scorch.addColorStop(0.78, 'rgba(18, 24, 48, 0.24)');
    scorch.addColorStop(1, 'rgba(3, 5, 14, 0)');
    ctx.fillStyle = scorch;
    ctx.beginPath();
    ctx.arc(cx, cy, 114, 0, Math.PI * 2);
    ctx.fill();

    // รอยแยกประจุไฟฟ้า 8 ทิศ
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.18;
      const pts = [
        [cx + Math.cos(a) * 10, cy + Math.sin(a) * 10],
        [cx + Math.cos(a + 0.12) * 42, cy + Math.sin(a + 0.12) * 42],
        [cx + Math.cos(a - 0.08) * 76, cy + Math.sin(a - 0.08) * 76],
        [cx + Math.cos(a + 0.06) * 104, cy + Math.sin(a + 0.06) * 104],
      ];

      ctx.strokeStyle = hexToRgba(i % 2 === 0 ? accentHex : CYAN, 0.82);
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.moveTo(pts[0][0], pts[0][1]);
      for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k][0], pts[k][1]);
      ctx.stroke();

      ctx.strokeStyle = WHITE;
      ctx.lineWidth = 1.4;
      ctx.stroke();
    }
    ctx.restore();
  });
}

// 5. วงแหวนขอบฟ้าอัสนีเพรียวคมไล่สี (สำหรับอัลติเมทและเสาฟ้าผ่า)
export function getStormHorizonRingTexture() {
  return getCached('elrando:horizon_ring_v3', 320, 320, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = 142;

    const grad = ctx.createLinearGradient(16, 16, w - 16, h - 16);
    grad.addColorStop(0, GOLD);
    grad.addColorStop(0.35, CYAN);
    grad.addColorStop(0.7, VIOLET);
    grad.addColorStop(1, GOLD);

    ctx.strokeStyle = grad;
    ctx.lineWidth = 3.0;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = hexToRgba(ICE, 0.72);
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.91, 0, Math.PI * 2);
    ctx.stroke();

    // เข็มเข็มทิศสายฟ้า 12 ทิศ + เพชรประจุ 6 มุม
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const major = i % 2 === 0;
      ctx.strokeStyle = major ? WHITE : hexToRgba(GOLD, 0.75);
      ctx.lineWidth = major ? 2.2 : 1.2;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * (r * 0.84), cy + Math.sin(a) * (r * 0.84));
      ctx.lineTo(cx + Math.cos(a) * (r * (major ? 1.04 : 0.96)), cy + Math.sin(a) * (r * (major ? 1.04 : 0.96)));
      ctx.stroke();

      if (major) {
        const px = cx + Math.cos(a) * (r * 0.955);
        const py = cy + Math.sin(a) * (r * 0.955);
        ctx.fillStyle = i % 4 === 0 ? GOLD : CYAN;
        ctx.beginPath();
        ctx.arc(px, py, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = WHITE;
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
  });
}

// 6. ประกายดาวไฟฟ้า 8 แฉกคมจัดสำหรับจังหวะปะทะ
export function getElectricFlareTexture(hex = GOLD) {
  return getCached(`elrando:flare:${hex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;

    const halo = ctx.createRadialGradient(cx, cy, 2, cx, cy, 56);
    halo.addColorStop(0, WHITE);
    halo.addColorStop(0.24, hexToRgba(hex, 0.92));
    halo.addColorStop(0.55, hexToRgba(hex, 0.3));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, 56, 0, Math.PI * 2);
    ctx.fill();

    const draw4Ray = (outerR, innerR, fill, rot = 0) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(rot);
      ctx.beginPath();
      ctx.moveTo(0, -outerR);
      ctx.quadraticCurveTo(innerR, -innerR, outerR, 0);
      ctx.quadraticCurveTo(innerR, innerR, 0, outerR);
      ctx.quadraticCurveTo(-innerR, innerR, -outerR, 0);
      ctx.quadraticCurveTo(-innerR, -innerR, 0, -outerR);
      ctx.closePath();
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.restore();
    };

    draw4Ray(42, 4.4, hexToRgba(hex, 0.8), Math.PI / 4);
    draw4Ray(62, 5.8, hexToRgba(hex, 0.96), 0);
    draw4Ray(46, 2.8, WHITE, 0);
  });
}