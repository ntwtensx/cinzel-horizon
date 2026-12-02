import { Container, Graphics, Sprite, Texture } from 'pixi.js';

const TEXTURE_CACHE = new Map();

export function rand(min, max) {
  return min + Math.random() * (max - min);
}

export function easeOutExpo(x) {
  return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function easeOutCubic(x) {
  const c = Math.min(1, Math.max(0, x));
  return 1 - Math.pow(1 - c, 3);
}

export function easeInOutCubic(x) {
  const c = Math.min(1, Math.max(0, x));
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
}

export function hexToInt(hex) {
  if (typeof hex === 'number') return hex;
  const clean = String(hex || '#FFD758').replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, 'F').slice(0, 6);
  const parsed = parseInt(full, 16);
  return Number.isNaN(parsed) ? 0xffd758 : parsed;
}

export function hexToRgba(hex, alpha = 1) {
  const num = hexToInt(hex);
  const r = (num >> 16) & 255;
  const g = (num >> 8) & 255;
  const b = num & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// เบี่ยงจุดหมายออกด้านข้างเมื่อทอย MISS
export function deflectPoint(origin, target, offsetPx = 46, side = 1) {
  if (!origin || !target) return target;
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const len = Math.hypot(dx, dy);
  if (len < 10) return { x: target.x + offsetPx * side, y: target.y - offsetPx * 0.35 };
  const nx = (-dy / len) * side;
  const ny = (dx / len) * side;
  return {
    x: target.x + nx * offsetPx + (dx / len) * 20,
    y: target.y + ny * offsetPx + (dy / len) * 20,
  };
}

// ==================== Offscreen Canvas -> PixiJS GPU Texture Cache ====================
function getCachedTexture(key, w, h, drawFn) {
  if (typeof document === 'undefined') return Texture.WHITE;
  if (TEXTURE_CACHE.has(key)) return TEXTURE_CACHE.get(key);

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (ctx) drawFn(ctx, w, h);

  const tex = Texture.from(canvas);
  TEXTURE_CACHE.set(key, tex);
  return tex;
}

export function getGlowTexture(hex) {
  return getCachedTexture(`glow:${hex}`, 128, 128, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    g.addColorStop(0, 'rgba(255, 255, 255, 1)');
    g.addColorStop(0.2, hexToRgba(hex, 0.85));
    g.addColorStop(0.55, hexToRgba(hex, 0.25));
    g.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

// คลื่นพลัง 3 ชั้นแบบ GPU (แสงฟุ้งนอก + วงสีหลัก + เส้นแกนขาวคมกริบ)
export function getShockwaveTexture(hex) {
  return getCachedTexture(`shock:${hex}`, 192, 192, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const r = w * 0.42;

    // ชั้นนอก: แสงฟุ้ง Soft Glow
    const halo = ctx.createRadialGradient(cx, cy, r - 18, cx, cy, r + 14);
    halo.addColorStop(0, hexToRgba(hex, 0));
    halo.addColorStop(0.55, hexToRgba(hex, 0.45));
    halo.addColorStop(0.75, hexToRgba(hex, 0.22));
    halo.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r + 14, 0, Math.PI * 2);
    ctx.fill();

    // ชั้นกลาง: วงคลื่นสีหลัก
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = hexToRgba(hex, 0.92);
    ctx.lineWidth = 6.5;
    ctx.stroke();

    // ชั้นใน: แกนขาวคมกริบวิ่งนำหน้า
    ctx.beginPath();
    ctx.arc(cx, cy, r + 1.5, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
    ctx.lineWidth = 2.2;
    ctx.stroke();
  });
}

export function getSparkTexture(hex) {
  return getCachedTexture(`spark:${hex}`, 96, 32, (ctx, w, h) => {
    const cy = h / 2;
    const grad = ctx.createLinearGradient(0, cy, w, cy);
    grad.addColorStop(0, hexToRgba(hex, 0));
    grad.addColorStop(0.32, hexToRgba(hex, 0.8));
    grad.addColorStop(0.78, '#FFFFFF');
    grad.addColorStop(1, hexToRgba(hex, 0));

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(2, cy);
    ctx.quadraticCurveTo(w * 0.65, 2, w - 2, cy);
    ctx.quadraticCurveTo(w * 0.65, h - 2, 2, cy);
    ctx.closePath();
    ctx.fill();
  });
}

export function getStarTexture(hex) {
  return getCachedTexture(`star:${hex}`, 96, 96, (ctx, w, h) => {
    const cx = w / 2;
    const cy = h / 2;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, cx);
    g.addColorStop(0, '#FFFFFF');
    g.addColorStop(0.28, hexToRgba(hex, 0.9));
    g.addColorStop(1, hexToRgba(hex, 0));

    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, 3);
    ctx.quadraticCurveTo(cx + 4, cy - 4, w - 3, cy);
    ctx.quadraticCurveTo(cx + 4, cy + 4, cx, h - 3);
    ctx.quadraticCurveTo(cx - 4, cy + 4, 3, cy);
    ctx.quadraticCurveTo(cx - 4, cy - 4, cx, 3);
    ctx.closePath();
    ctx.fill();
  });
}

export function getSmokeTexture(hex) {
  return getCachedTexture(`smoke:${hex}`, 128, 128, (ctx, w, h) => {
    const puffs = [
      [64, 64, 48, 0.44],
      [48, 56, 36, 0.34],
      [78, 60, 34, 0.32],
      [60, 78, 36, 0.3],
      [66, 46, 32, 0.28],
    ];
    for (const [x, y, r, a] of puffs) {
      const g = ctx.createRadialGradient(x, y, 2, x, y, r);
      g.addColorStop(0, hexToRgba(hex, a));
      g.addColorStop(0.55, hexToRgba(hex, a * 0.45));
      g.addColorStop(1, hexToRgba(hex, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

export function getBeamPillarTexture(hex) {
  return getCachedTexture(`pillar:${hex}`, 64, 256, (ctx, w, h) => {
    const hGrad = ctx.createLinearGradient(0, 0, w, 0);
    hGrad.addColorStop(0, hexToRgba(hex, 0));
    hGrad.addColorStop(0.28, hexToRgba(hex, 0.65));
    hGrad.addColorStop(0.5, 'rgba(255, 255, 255, 0.96)');
    hGrad.addColorStop(0.72, hexToRgba(hex, 0.65));
    hGrad.addColorStop(1, hexToRgba(hex, 0));
    ctx.fillStyle = hGrad;
    ctx.fillRect(0, 0, w, h);

    // ไล่จางปลายบน-ล่างแบบเนียน
    ctx.globalCompositeOperation = 'destination-in';
    const vGrad = ctx.createLinearGradient(0, 0, 0, h);
    vGrad.addColorStop(0, 'rgba(0,0,0,0)');
    vGrad.addColorStop(0.32, 'rgba(0,0,0,1)');
    vGrad.addColorStop(0.88, 'rgba(0,0,0,1)');
    vGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = vGrad;
    ctx.fillRect(0, 0, w, h);
  });
}

// ==================== ตัววาดสายฟ้าหยัก (PixiJS v8 Graphics) ====================
export function sampleJaggedPath(p1, p2, segments = 8, jitter = 18) {
  const pts = [{ x: p1.x, y: p1.y }];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;

  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const taper = Math.sin(t * Math.PI);
    const offset = (Math.random() - 0.5) * 2 * jitter * (0.35 + taper * 0.85);
    pts.push({
      x: p1.x + dx * t + nx * offset,
      y: p1.y + dy * t + ny * offset,
    });
  }
  pts.push({ x: p2.x, y: p2.y });
  return pts;
}

export function drawLayeredBolt(
  g,
  pts,
  { colorHex = '#FFD758', coreHex = '#FFF7AE', width = 10, alpha = 1 } = {}
) {
  if (!pts || pts.length < 2 || alpha <= 0.01) return;

  const trace = () => {
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      g.lineTo(pts[i].x, pts[i].y);
    }
  };

  // ชั้น 1: แสงฟุ้งนอกหนา
  trace();
  g.stroke({
    width: width * 1.55,
    color: hexToInt(colorHex),
    alpha: alpha * 0.42,
    cap: 'round',
    join: 'round',
  });

  // ชั้น 2: เนื้อสายฟ้าหลัก
  trace();
  g.stroke({
    width: width * 0.62,
    color: hexToInt(coreHex),
    alpha: alpha * 0.9,
    cap: 'round',
    join: 'round',
  });

  // ชั้น 3: แกนขาวสว่างจ้า
  trace();
  g.stroke({
    width: Math.max(1.8, width * 0.24),
    color: 0xffffff,
    alpha,
    cap: 'round',
    join: 'round',
  });
}

// ==================== วงแหวนดาราจักรอัสนี 3 ชั้น (Celestial Storm Astrolabe) ====================
export function createStormAstrolabe(
  x,
  y,
  radius,
  {
    primaryHex = '#FFD758',
    secondaryHex = '#38BDF8',
    tertiaryHex = '#A78BFA',
    intense = false,
  } = {}
) {
  const container = new Container();
  container.position.set(x, y);
  container.scale.set(0.15);
  container.alpha = 0;

  const primary = hexToInt(primaryHex);
  const secondary = hexToInt(secondaryHex);
  const tertiary = hexToInt(tertiaryHex);

  // แสงพื้นฟุ้งนุ่ม
  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.4;
  bgGlow.height = radius * 2.4;
  bgGlow.alpha = intense ? 0.5 : 0.34;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  // --- ชั้นที่ 1 (Outer): วงแหวนอักขระรูนโบราณ + แถบโค้งขาดช่วงหมุนตามเข็ม ---
  const outer = new Container();
  const outerG = new Graphics();
  outerG.blendMode = 'add';

  // วงแหวนหลักและวงรอง
  outerG.circle(0, 0, radius).stroke({ width: intense ? 3 : 2.2, color: primary, alpha: 0.92 });
  outerG.circle(0, 0, radius * 0.87).stroke({ width: 1.4, color: secondary, alpha: 0.72 });

  // แถบวงโค้งรูนหนา 6 ช่วงขาดตอนรอบนอก (ใช้ moveTo ก่อน arc เสมอสำหรับ Pixi v8)
  const arcSpan = (Math.PI * 2) / 12;
  for (let i = 0; i < 6; i++) {
    const startA = i * arcSpan * 2;
    const endA = startA + arcSpan * 1.15;
    const rArc = radius * 1.07;
    outerG.moveTo(Math.cos(startA) * rArc, Math.sin(startA) * rArc);
    outerG.arc(0, 0, rArc, startA, endA);
    outerG.stroke({
      width: intense ? 4 : 2.8,
      color: i % 2 === 0 ? primary : secondary,
      alpha: 0.88,
      cap: 'round',
    });
  }

  // ขีดองศา 24 ทิศ + เข็มเข็มทิศ 8 ทิศ
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const r1 = radius * (isMajor ? 0.81 : 0.88);
    const r2 = radius * (isMajor ? 1.0 : 0.96);
    outerG.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    outerG.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    outerG.stroke({
      width: isMajor ? 2.2 : 1,
      color: isMajor ? 0xffffff : primary,
      alpha: isMajor ? 0.9 : 0.55,
    });
  }

  outer.addChild(outerG);
  container.addChild(outer);

  // --- ชั้นที่ 2 (Middle): ดาราจักร 6 แฉกเชื่อมหมุดสายฟ้า 6 มุมหมุนทวนเข็ม ---
  const middle = new Container();
  const midG = new Graphics();
  midG.blendMode = 'add';

  const nodePositions = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    nodePositions.push({
      x: Math.cos(a) * (radius * 0.78),
      y: Math.sin(a) * (radius * 0.78),
    });
  }

  // สามเหลี่ยมคู่ไขว้เป็นดาราจักร 6 แฉก
  const drawTri = (indices, col, w, al) => {
    const p0 = nodePositions[indices[0]];
    const p1 = nodePositions[indices[1]];
    const p2 = nodePositions[indices[2]];
    midG.moveTo(p0.x, p0.y).lineTo(p1.x, p1.y).lineTo(p2.x, p2.y).closePath();
    midG.stroke({ width: w, color: col, alpha: al, join: 'round' });
  };
  drawTri([0, 2, 4], primary, intense ? 2.8 : 2.1, 0.9);
  drawTri([1, 3, 5], secondary, intense ? 2.6 : 1.9, 0.88);

  // วงโคจรด้านใน
  midG.circle(0, 0, radius * 0.45).stroke({ width: 1.8, color: tertiary, alpha: 0.78 });

  // หมุดสายฟ้า 6 มุมเรืองแสง
  for (let i = 0; i < 6; i++) {
    const np = nodePositions[i];
    const orb = new Sprite(getStarTexture(i % 2 === 0 ? secondaryHex : primaryHex));
    orb.anchor.set(0.5);
    orb.position.set(np.x, np.y);
    const sz = Math.max(14, radius * 0.34);
    orb.width = sz;
    orb.height = sz;
    orb.blendMode = 'add';
    middle.addChild(orb);
  }
  middle.addChild(midG);
  container.addChild(middle);

  // --- ชั้นที่ 3 (Core): ดวงตาพายุสีครามขอบทอง + กระแสไฟช็อตเชื่อมมุมต่อมุมแบบ Real-time ---
  const core = new Container();
  const coreG = new Graphics();
  coreG.circle(0, 0, radius * 0.28).fill({ color: 0x0b1026, alpha: intense ? 0.76 : 0.55 });
  coreG.circle(0, 0, radius * 0.28).stroke({ width: 2.2, color: primary, alpha: 0.95 });
  coreG.circle(0, 0, radius * 0.16).stroke({ width: 1.4, color: secondary, alpha: 0.85 });
  core.addChild(coreG);

  const coreStar = new Sprite(getStarTexture(secondaryHex));
  coreStar.anchor.set(0.5);
  coreStar.width = radius * 0.62;
  coreStar.height = radius * 0.62;
  coreStar.blendMode = 'add';
  core.addChild(coreStar);
  container.addChild(core);

  // เส้นสายฟ้าช็อตเชื่อมมุมต่อมุมระหว่างหมุด 6 จุดแบบมีชีวิต
  const liveArcG = new Graphics();
  liveArcG.blendMode = 'add';
  middle.addChild(liveArcG);

  let lastArcMs = -999;

  return {
    container,
    outer,
    middle,
    core,
    update(tMs, { outerSpeed = 0.9, midSpeed = -1.35, arcInterval = 70, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      outer.rotation = sec * outerSpeed;
      middle.rotation = sec * midSpeed;
      coreStar.rotation = -sec * 2.2;

      const eyePulse = 0.86 + Math.sin(tMs * 0.018) * 0.14;
      core.scale.set(eyePulse);
      bgGlow.alpha = (intense ? 0.45 : 0.3) * (0.65 + chargeRatio * 0.55);

      if (tMs - lastArcMs >= arcInterval) {
        lastArcMs = tMs;
        liveArcG.clear();
        const pairCount = intense ? 3 : 2;
        for (let k = 0; k < pairCount; k++) {
          const i1 = Math.floor(Math.random() * 6);
          const i2 = (i1 + (Math.random() < 0.5 ? 1 : 2)) % 6;
          const pts = sampleJaggedPath(nodePositions[i1], nodePositions[i2], 4, radius * 0.12);
          drawLayeredBolt(liveArcG, pts, {
            colorHex: k === 0 ? secondaryHex : k === 1 ? primaryHex : tertiaryHex,
            coreHex: '#FFFFFF',
            width: intense ? 4.2 : 3.2,
            alpha: 0.88,
          });
        }
      }
    },
  };
}

// ==================== ตัวจัดการเอฟเฟกต์กลางสำหรับ PixiJS (GPU 60fps) ====================
export function createPixiVfxBuilder(rootContainer) {
  const rings = [];
  const glows = [];
  const pillars = [];
  const bolts = [];
  const particles = [];
  const astrolabes = [];
  const updaters = [];
  let duration = 1600;

  const fx = {
    root: rootContainer,

    setDuration(ms) {
      duration = ms;
    },

    getDuration() {
      return duration;
    },

    addChild(node) {
      rootContainer.addChild(node);
      return node;
    },

    addUpdater(fn) {
      updaters.push(fn);
    },

    // คลื่นพลัง 3 ชั้นแบบ GPU
    addShockwave(x, y, hex, startR = 14, endR = 96, delay = 0, dur = 620, peak = 0.95) {
      const sp = new Sprite(getShockwaveTexture(hex));
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      sp.alpha = 0;
      sp.blendMode = 'add';
      rootContainer.addChild(sp);
      rings.push({ node: sp, startSize: startR * 2.35, endSize: endR * 2.35, delay, dur, peak });
      return sp;
    },

    addGlowBurst(x, y, hex, startSize = 24, endSize = 160, delay = 0, dur = 520, peak = 0.9) {
      const sp = new Sprite(getGlowTexture(hex));
      sp.anchor.set(0.5);
      sp.position.set(x, y);
      sp.alpha = 0;
      sp.blendMode = 'add';
      rootContainer.addChild(sp);
      glows.push({ node: sp, startSize, endSize, delay, dur, peak });
      return sp;
    },

    addPillar(x, y, hex, width = 46, height = 270, delay = 0, dur = 480) {
      const sp = new Sprite(getBeamPillarTexture(hex));
      sp.anchor.set(0.5, 1);
      sp.position.set(x, y);
      sp.width = width;
      sp.height = height;
      sp.alpha = 0;
      sp.blendMode = 'add';
      rootContainer.addChild(sp);
      pillars.push({ node: sp, baseW: width, delay, dur });
      return sp;
    },

    addBolt(
      p1,
      p2,
      hex = '#FFD758',
      { jitter = 22, width = 11, delay = 0, dur = 680, branches = 3, coreHex = '#FFF7AE' } = {}
    ) {
      const g = new Graphics();
      g.blendMode = 'add';
      rootContainer.addChild(g);
      bolts.push({ g, p1, p2, hex, coreHex, jitter, width, delay, dur, branches, lastTick: -999 });
      return g;
    },

    addAstrolabe(x, y, radius, opts = {}, dur = 1850) {
      const ast = createStormAstrolabe(x, y, radius, opts);
      rootContainer.addChild(ast.container);
      astrolabes.push({ ast, dur, opts });
      return ast;
    },

    spawnParticles(
      x,
      y,
      count,
      palette,
      {
        kind = 'spark',
        speedMin = 70,
        speedMax = 240,
        upDraft = 0,
        drag = 0.94,
        gravity = 0,
        delayBase = 0,
        lifeMin = 480,
        lifeMax = 1050,
        spread = 8,
        sizeMin = 14,
        sizeMax = 30,
      } = {}
    ) {
      for (let i = 0; i < count; i++) {
        const hex = palette[i % palette.length];
        const ang = rand(0, Math.PI * 2);
        const spd = rand(speedMin, speedMax);
        const sz = rand(sizeMin, sizeMax);

        let tex = getGlowTexture(hex);
        let w = sz;
        let h = sz;
        let blend = 'add';

        if (kind === 'spark') {
          tex = getSparkTexture(hex);
          w = sz * 1.55;
          h = sz * 0.48;
        } else if (kind === 'star') {
          tex = getStarTexture(hex);
        } else if (kind === 'smoke') {
          tex = getSmokeTexture(hex);
          blend = 'normal';
        }

        const sp = new Sprite(tex);
        sp.anchor.set(0.5);
        sp.position.set(x + rand(-spread, spread), y + rand(-spread, spread));
        sp.width = w;
        sp.height = h;
        sp.alpha = 0;
        sp.blendMode = blend;

        const vx = Math.cos(ang) * spd;
        const vy = Math.sin(ang) * spd - upDraft;
        sp.rotation = kind === 'spark' ? Math.atan2(vy, vx) : rand(0, Math.PI * 2);

        rootContainer.addChild(sp);
        particles.push({
          node: sp,
          kind,
          vx,
          vy,
          drag,
          gravity,
          rotSpeed: kind === 'spark' ? 0 : rand(-3.5, 3.5),
          delay: delayBase + rand(0, 110),
          maxLife: rand(lifeMin, lifeMax),
          baseW: w,
          baseH: h,
        });
      }
    },

    update(mt, dtSec) {
      const mp = Math.min(1, mt / duration);

      for (const fn of updaters) fn(mt, dtSec);

      // อัปเดตสายฟ้าหยักแตกแขนง
      for (const b of bolts) {
        const lt = mt - b.delay;
        if (lt < 0 || lt > b.dur) {
          b.g.clear();
          b.g.alpha = 0;
          continue;
        }
        const bp = lt / b.dur;
        const alpha = bp < 0.55 ? 0.78 + Math.random() * 0.22 : Math.max(0, 1 - (bp - 0.55) / 0.45);
        b.g.alpha = alpha;

        if (lt - b.lastTick >= 46) {
          b.lastTick = lt;
          b.g.clear();
          const mainPts = sampleJaggedPath(b.p1, b.p2, 8, b.jitter);
          drawLayeredBolt(b.g, mainPts, {
            colorHex: b.hex,
            coreHex: b.coreHex,
            width: b.width,
            alpha: 1,
          });
          for (let k = 0; k < b.branches; k++) {
            const pick = mainPts[Math.floor(rand(1, mainPts.length - 1))];
            const endPt = { x: pick.x + rand(-62, 62), y: pick.y + rand(-62, 62) };
            const brPts = sampleJaggedPath(pick, endPt, 3, 12);
            drawLayeredBolt(b.g, brPts, {
              colorHex: k === 0 ? b.coreHex : b.hex,
              coreHex: '#FFFFFF',
              width: Math.max(2.5, b.width * 0.34),
              alpha: 0.75,
            });
          }
        }
      }

      // อัปเดตคลื่นพลัง 3 ชั้น
      for (const r of rings) {
        const lt = mt - r.delay;
        if (lt < 0 || lt > r.dur) {
          r.node.alpha = 0;
          continue;
        }
        const rp = lt / r.dur;
        const sz = r.startSize + (r.endSize - r.startSize) * easeOutExpo(rp);
        r.node.width = sz;
        r.node.height = sz;
        r.node.alpha = Math.pow(1 - rp, 1.35) * r.peak;
      }

      // อัปเดตแสงแฟลชฟุ้ง
      for (const g of glows) {
        const lt = mt - g.delay;
        if (lt < 0 || lt > g.dur) {
          g.node.alpha = 0;
          continue;
        }
        const gp = lt / g.dur;
        const sz = g.startSize + (g.endSize - g.startSize) * easeOutExpo(gp);
        g.node.width = sz;
        g.node.height = sz;
        const a = gp < 0.14 ? (gp / 0.14) * g.peak : Math.pow(1 - (gp - 0.14) / 0.86, 1.45) * g.peak;
        g.node.alpha = Math.max(0, a);
      }

      // อัปเดตเสาฟ้าผ่า
      for (const pl of pillars) {
        const lt = mt - pl.delay;
        if (lt < 0 || lt > pl.dur) {
          pl.node.alpha = 0;
          continue;
        }
        const pp = lt / pl.dur;
        const a = pp < 0.16 ? pp / 0.16 : Math.pow(1 - (pp - 0.16) / 0.84, 1.4);
        pl.node.width = pl.baseW * (0.55 + Math.sin(pp * Math.PI) * 0.65);
        pl.node.alpha = a * 0.92;
      }

      // อัปเดต Astrolabe กลางวง
      for (const item of astrolabes) {
        const ap = Math.min(1, mt / item.dur);
        const sc = 0.22 + easeOutExpo(Math.min(1, ap / 0.22)) * 0.78;
        item.ast.container.scale.set(sc);
        item.ast.update(mt, item.opts);
        const a = ap < 0.14 ? ap / 0.14 : ap < 0.68 ? 1 : Math.max(0, 1 - (ap - 0.68) / 0.32);
        item.ast.container.alpha = a * 0.96;
      }

      // อัปเดตอนุภาค GPU
      for (const pt of particles) {
        const lt = mt - pt.delay;
        if (lt < 0 || lt > pt.maxLife) {
          pt.node.alpha = 0;
          continue;
        }
        const pp = lt / pt.maxLife;
        pt.vy += pt.gravity * dtSec;
        pt.node.x += pt.vx * dtSec;
        pt.node.y += pt.vy * dtSec;
        pt.vx *= pt.drag;
        pt.vy *= pt.drag;

        if (pt.kind === 'spark') {
          pt.node.rotation = Math.atan2(pt.vy, pt.vx);
        } else {
          pt.node.rotation += pt.rotSpeed * dtSec;
        }

        const scaleFactor = pt.kind === 'smoke' ? 0.75 + pp * 1.1 : 1 - pp * 0.45;
        pt.node.width = Math.max(1, pt.baseW * scaleFactor);
        pt.node.height = Math.max(1, pt.baseH * scaleFactor);

        const maxAlpha = pt.kind === 'smoke' ? 0.52 : 0.98;
        const fade = pp < 0.12 ? pp / 0.12 : Math.pow(1 - (pp - 0.12) / 0.88, 1.35);
        pt.node.alpha = fade * maxAlpha;
      }

      if (mp > 0.86) {
        rootContainer.alpha = Math.max(0, 1 - (mp - 0.86) / 0.14);
      }

      return mp >= 1;
    },
  };

  return fx;
}