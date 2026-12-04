import { Container, Graphics, Sprite, Text } from 'pixi.js';
import {
  getCrescentTexture,
  getGlowTexture,
  getShardTexture,
  getSmokeTexture,
  getSparkTexture,
  getStarTexture,
  getTaperedCutTexture,
  hexToInt,
} from './pixiTextures.js';

function rand(min, max) {
  return min + Math.random() * (max - min);
}

function sampleJaggedMini(p1, p2, segments = 4, jitter = 8) {
  const pts = [{ x: p1.x, y: p1.y }];
  const dx = p2.x - p1.x;
  const dy = p2.y - p1.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  for (let i = 1; i < segments; i++) {
    const t = i / segments;
    const off = (Math.random() - 0.5) * 2 * jitter * Math.sin(t * Math.PI);
    pts.push({ x: p1.x + dx * t + nx * off, y: p1.y + dy * t + ny * off });
  }
  pts.push({ x: p2.x, y: p2.y });
  return pts;
}

function strokeMiniBolt(g, pts, colorHex, width = 3.2, alpha = 0.88) {
  if (!pts || pts.length < 2) return;
  const trace = () => {
    g.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y);
  };
  trace();
  g.stroke({ width: width * 1.4, color: hexToInt(colorHex), alpha: alpha * 0.45, cap: 'round', join: 'round' });
  trace();
  g.stroke({ width: Math.max(1.4, width * 0.45), color: 0xffffff, alpha, cap: 'round', join: 'round' });
}

// ระบุรูปแบบวงแหวนหรือจังหวะชาร์จจากสกิลและเจ้าของสกิล
export function resolveSigilVariant(style = '', characterId = '') {
  if (style === 'monster_strike') return 'monster_melee';
  if (style === 'monster_blast') return 'monster_ranged';
  if (
    characterId === 'elysia' ||
    [
      'starfall_bolts',
      'celestial_aegis_dome',
      'supernova_detonation',
      'starlight_mend',
      'astral_stasis',
      'astral_dragons_breath',
    ].includes(style)
  ) {
    return 'elysia';
  }
  if (
    characterId === 'nadia' ||
    [
      'thorn_whip',
      'natures_wrath',
      'vine_ensnarement',
      'sylvan_shield',
      'blossom_of_benevolence',
      'wrath_of_the_ancient_tree',
    ].includes(style)
  ) {
    return 'nadia';
  }
  if (
    characterId === 'demian' ||
    [
      'vicious_chord',
      'symphony_of_healing',
      'ballad_of_valor',
      'melody_of_mesmerism',
      'epic_tale_of_resilience',
      'grand_finale',
    ].includes(style)
  ) {
    return 'demian';
  }
  if (
    characterId === 'maple' ||
    [
      'razor_dash',
      'vanish_strike',
      'shadow_evasion',
      'blink_step',
      'phantom_eclipse',
    ].includes(style)
  ) {
    return 'maple';
  }
  if (
    characterId === 'elrando' ||
    [
      'luminous_bolt',
      'forked_lightning',
      'lightning_shackles',
      'wrath_of_lightning',
      'cataclysmic_horizon',
    ].includes(style)
  ) {
    return 'elrando';
  }
  return 'elrando';
}

// ==================== 1. เอลรันโด: Celestial Storm Astrolabe (3 ชั้น + ไฟช็อตเชื่อม 6 หมุด) ====================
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

  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.4;
  bgGlow.height = radius * 2.4;
  bgGlow.alpha = intense ? 0.5 : 0.34;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  // ชั้นนอก: วงแหวนรูน + แถบโค้งขาดช่วง 6 ช่วง + เข็มองศา 24 ทิศ
  const outer = new Container();
  const outerG = new Graphics();
  outerG.blendMode = 'add';
  outerG.circle(0, 0, radius).stroke({ width: intense ? 3 : 2.2, color: primary, alpha: 0.92 });
  outerG.circle(0, 0, radius * 0.87).stroke({ width: 1.4, color: secondary, alpha: 0.72 });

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

  // ชั้นกลาง: ดาราจักร 6 แฉกเชื่อมหมุดสายฟ้า 6 มุม
  const middle = new Container();
  const midG = new Graphics();
  midG.blendMode = 'add';
  const nodePositions = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 - Math.PI / 2;
    nodePositions.push({ x: Math.cos(a) * (radius * 0.78), y: Math.sin(a) * (radius * 0.78) });
  }

  const drawTri = (indices, col, w, al) => {
    const p0 = nodePositions[indices[0]];
    const p1 = nodePositions[indices[1]];
    const p2 = nodePositions[indices[2]];
    midG.moveTo(p0.x, p0.y).lineTo(p1.x, p1.y).lineTo(p2.x, p2.y).closePath();
    midG.stroke({ width: w, color: col, alpha: al, join: 'round' });
  };
  drawTri([0, 2, 4], primary, intense ? 2.8 : 2.1, 0.9);
  drawTri([1, 3, 5], secondary, intense ? 2.6 : 1.9, 0.88);
  midG.circle(0, 0, radius * 0.45).stroke({ width: 1.8, color: tertiary, alpha: 0.78 });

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

  // ชั้นใน: ดวงตาพายุสีครามขอบทอง + กระแสไฟช็อตเชื่อมมุมต่อมุม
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

  const liveArcG = new Graphics();
  liveArcG.blendMode = 'add';
  middle.addChild(liveArcG);

  let lastArcMs = -999;

  return {
    container,
    update(tMs, { outerSpeed = 0.9, midSpeed = -1.35, arcInterval = 70, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      outer.rotation = sec * outerSpeed;
      middle.rotation = sec * midSpeed;
      coreStar.rotation = -sec * 2.2;
      core.scale.set(0.86 + Math.sin(tMs * 0.018) * 0.14);
      bgGlow.alpha = (intense ? 0.45 : 0.3) * (0.65 + chargeRatio * 0.55);

      if (tMs - lastArcMs >= arcInterval) {
        lastArcMs = tMs;
        liveArcG.clear();
        const pairCount = intense ? 3 : 2;
        for (let k = 0; k < pairCount; k++) {
          const i1 = Math.floor(Math.random() * 6);
          const i2 = (i1 + (Math.random() < 0.5 ? 1 : 2)) % 6;
          const pts = sampleJaggedMini(nodePositions[i1], nodePositions[i2], 4, radius * 0.12);
          strokeMiniBolt(
            liveArcG,
            pts,
            k === 0 ? secondaryHex : k === 1 ? primaryHex : tertiaryHex,
            intense ? 4.2 : 3.2,
            0.88
          );
        }
      }
    },
  };
}

// ==================== 2. เอลิเซีย: Astral Cosmos Sigil (วงแหวนดารา 12 แฉกหลากสี + ดาว 4 แฉกสีเหลือง + วงโคจรดาวไร้สายฟ้าช็อต) ====================
export function createAstralCosmosSigil(
  x,
  y,
  radius,
  {
    primaryHex = '#3BAD82',
    secondaryHex = '#FDE047',
    tertiaryHex = '#A855F7',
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
  const cyan = hexToInt('#38BDF8');
  const rose = hexToInt('#F472B6');
  const cosmosPalette = ['#3BAD82', '#FDE047', '#38BDF8', '#A855F7', '#F472B6', '#FFFBEB'];

  // ฐานอวกาศโปร่งบาง + แสงฟุ้งดารา
  const cosmicDisc = new Graphics();
  cosmicDisc.circle(0, 0, radius * 1.04).fill({ color: 0x05091a, alpha: intense ? 0.52 : 0.38 });
  container.addChild(cosmicDisc);

  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.35;
  bgGlow.height = radius * 2.35;
  bgGlow.alpha = intense ? 0.44 : 0.3;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  // ชั้นนอก: วงแหวนดาราเพรียวคม 2 ชั้น + ขีดองศา 12 ทิศ + ดาวหลากสี 6 ดวงบนขอบวง
  const outer = new Container();
  const outerG = new Graphics();
  outerG.blendMode = 'add';
  outerG.circle(0, 0, radius).stroke({ width: intense ? 2.6 : 2.0, color: primary, alpha: 0.94 });
  outerG.circle(0, 0, radius * 0.9).stroke({ width: 1.3, color: secondary, alpha: 0.8 });
  outerG.circle(0, 0, radius * 0.82).stroke({ width: 1.0, color: tertiary, alpha: 0.62 });

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const isMajor = i % 2 === 0;
    const r1 = radius * (isMajor ? 0.82 : 0.88);
    const r2 = radius * (isMajor ? 1.04 : 0.96);
    outerG.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
    outerG.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
    outerG.stroke({
      width: isMajor ? 2.0 : 1.1,
      color: isMajor ? 0xfffbeb : secondary,
      alpha: isMajor ? 0.9 : 0.6,
      cap: 'round',
    });
  }
  outer.addChild(outerG);

  const rimStars = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const st = new Sprite(getStarTexture(cosmosPalette[i % cosmosPalette.length]));
    st.anchor.set(0.5);
    st.position.set(Math.cos(a) * (radius * 0.95), Math.sin(a) * (radius * 0.95));
    const sz = Math.max(13, radius * 0.32);
    st.width = sz;
    st.height = sz;
    st.blendMode = 'add';
    outer.addChild(st);
    rimStars.push({ node: st, baseSz: sz, phase: i * 1.05 });
  }
  container.addChild(outer);

  // ชั้นกลาง: ดารา 12 แฉก (สี่เหลี่ยม 3 ชั้นซ้อนมุม 30° สีมรกต · ทอง · ฟ้า) + วงโคจรชมพู
  const middle = new Container();
  const midG = new Graphics();
  midG.blendMode = 'add';
  const polyColors = [primary, secondary, cyan];
  const polyR = radius * 0.78;
  for (let p = 0; p < 3; p++) {
    const rot = (p * Math.PI) / 6;
    for (let i = 0; i < 4; i++) {
      const a = rot + (i * Math.PI) / 2;
      const px = Math.cos(a) * polyR;
      const py = Math.sin(a) * polyR;
      if (i === 0) midG.moveTo(px, py);
      else midG.lineTo(px, py);
    }
    midG.closePath().stroke({
      width: intense ? 1.9 : 1.5,
      color: polyColors[p],
      alpha: 0.86,
      join: 'round',
    });
  }
  midG.circle(0, 0, radius * 0.5).stroke({ width: 1.35, color: rose, alpha: 0.72 });
  middle.addChild(midG);
  container.addChild(middle);

  // แกนกลาง: ดาว 4 แฉกสีเหลืองทอง-ขาวเจิดจ้าในกรอบวงเวท
  const core = new Container();
  const coreG = new Graphics();
  coreG.circle(0, 0, radius * 0.25).fill({ color: 0x070d24, alpha: 0.72 });
  coreG.circle(0, 0, radius * 0.25).stroke({ width: 1.8, color: secondary, alpha: 0.92 });
  core.addChild(coreG);

  const coreStarOuter = new Sprite(getStarTexture('#FDE047'));
  coreStarOuter.anchor.set(0.5);
  coreStarOuter.width = radius * 0.74;
  coreStarOuter.height = radius * 0.74;
  coreStarOuter.blendMode = 'add';

  const coreStarInner = new Sprite(getStarTexture('#FFFFFF'));
  coreStarInner.anchor.set(0.5);
  coreStarInner.width = radius * 0.44;
  coreStarInner.height = radius * 0.44;
  coreStarInner.rotation = Math.PI / 4;
  coreStarInner.blendMode = 'add';

  core.addChild(coreStarOuter, coreStarInner);
  container.addChild(core);

  // ประกายดาวหลากสี 6 ดวงโคจรเป็นวงรีรอบวงแหวนดารา
  const orbitStars = Array.from({ length: 6 }).map((_, i) => {
    const sp = new Sprite(getStarTexture(cosmosPalette[(i + 1) % cosmosPalette.length]));
    sp.anchor.set(0.5);
    const sz = Math.max(10, radius * 0.24);
    sp.width = sz;
    sp.height = sz;
    sp.blendMode = 'add';
    container.addChild(sp);
    return {
      node: sp,
      baseSz: sz,
      ang0: (i / 6) * Math.PI * 2,
      tilt: i % 2 === 0 ? 0.62 : 1.0,
      tiltRot: (i * Math.PI) / 3,
      orbitR: radius * (i % 2 === 0 ? 1.12 : 0.66),
      speed: i % 2 === 0 ? 1.35 : -1.75,
      phase: i * 1.1,
    };
  });

  return {
    container,
    update(tMs, { outerSpeed = 0.72, midSpeed = -1.15, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      outer.rotation = sec * outerSpeed;
      middle.rotation = sec * midSpeed;

      const corePulse = 0.84 + Math.min(1, chargeRatio) * 0.24 + Math.sin(tMs * 0.015) * 0.08;
      core.scale.set(corePulse);
      coreStarOuter.rotation = sec * 1.65;
      coreStarInner.rotation = Math.PI / 4 - sec * 2.2;
      bgGlow.alpha = (intense ? 0.44 : 0.3) * (0.65 + chargeRatio * 0.52);

      for (const rs of rimStars) {
        const tw = 0.78 + Math.sin(tMs * 0.012 + rs.phase) * 0.28;
        rs.node.width = rs.baseSz * tw;
        rs.node.height = rs.baseSz * tw;
        rs.node.rotation = -outer.rotation + sec * 1.8;
      }

      for (const os of orbitStars) {
        const a = os.ang0 + sec * os.speed;
        const lx = Math.cos(a) * os.orbitR;
        const ly = Math.sin(a) * os.orbitR * os.tilt;
        const cosT = Math.cos(os.tiltRot);
        const sinT = Math.sin(os.tiltRot);
        os.node.position.set(lx * cosT - ly * sinT, lx * sinT + ly * cosT);
        os.node.rotation = sec * 2.8 + os.phase;
        const tw = 0.62 + Math.abs(Math.sin(tMs * 0.011 + os.phase)) * 0.45;
        os.node.width = os.baseSz * tw;
        os.node.height = os.baseSz * tw;
        os.node.alpha = 0.55 + tw * 0.42;
      }
    },
  };
}

// ==================== 3. เดเมียน: Harmonic Rose Seal (คลื่น Equalizer เด้งสด + บรรทัด 5 เส้น + โน้ตโคจร) ====================
export function createHarmonicRoseSigil(
  x,
  y,
  radius,
  {
    primaryHex = '#ECC35A',
    secondaryHex = '#F43F5E',
    tertiaryHex = '#6EE7B7',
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

  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.3;
  bgGlow.height = radius * 2.3;
  bgGlow.alpha = intense ? 0.45 : 0.32;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  // วงบรรทัดดนตรี 3 เส้น + โน้ตดนตรี 4 ตัวโคจร
  const outer = new Container();
  const staffG = new Graphics();
  staffG.blendMode = 'add';
  [1.0, 0.92, 0.84].forEach((sc, idx) => {
    staffG.circle(0, 0, radius * sc).stroke({
      width: idx === 0 ? 2.4 : 1.25,
      color: idx === 1 ? secondary : primary,
      alpha: idx === 1 ? 0.9 : 0.72,
    });
  });
  outer.addChild(staffG);

  const noteGlyphs = ['♪', '♫', '𝄞', '♬'];
  const noteColors = [primaryHex, secondaryHex, tertiaryHex, '#FFFBEB'];
  const noteNodes = noteGlyphs.map((glyph, idx) => {
    const a = (idx / 4) * Math.PI * 2;
    const t = new Text({
      text: glyph,
      style: {
        fontFamily: 'Cinzel, Noto Sans Thai, serif',
        fontSize: Math.max(13, Math.round(radius * 0.3)),
        fontWeight: 'bold',
        fill: noteColors[idx],
      },
    });
    t.anchor.set(0.5);
    t.position.set(Math.cos(a) * (radius * 0.93), Math.sin(a) * (radius * 0.93));
    t.blendMode = 'add';
    outer.addChild(t);
    return { node: t, phase: idx * 1.5 };
  });
  container.addChild(outer);

  // ชั้นกลาง: โค้งหน้าต่างกุหลาบ Bezier 8 แฉกโปร่งแสง
  const rose = new Container();
  const roseG = new Graphics();
  roseG.blendMode = 'add';
  for (let i = 0; i < 8; i++) {
    const a0 = (i / 8) * Math.PI * 2;
    const aMid = a0 + Math.PI / 8;
    const a1 = ((i + 1) / 8) * Math.PI * 2;
    const rIn = radius * 0.32;
    const rPeak = radius * 0.78;
    roseG
      .moveTo(Math.cos(a0) * rIn, Math.sin(a0) * rIn)
      .quadraticCurveTo(
        Math.cos(aMid) * rPeak,
        Math.sin(aMid) * rPeak,
        Math.cos(a1) * rIn,
        Math.sin(a1) * rIn
      );
    roseG.stroke({
      width: 1.8,
      color: i % 2 === 0 ? primary : secondary,
      alpha: 0.85,
    });
  }
  roseG.circle(0, 0, radius * 0.32).stroke({ width: 2, color: 0xfffbeb, alpha: 0.88 });
  rose.addChild(roseG);
  container.addChild(rose);

  // วง Equalizer 24 แท่งเด้งตามจังหวะดนตรีแบบ Real-time
  const eqG = new Graphics();
  eqG.blendMode = 'add';
  container.addChild(eqG);

  return {
    container,
    update(tMs, { outerSpeed = 0.72, midSpeed = -1.05, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      outer.rotation = sec * outerSpeed;
      rose.rotation = sec * midSpeed;
      bgGlow.alpha = (intense ? 0.44 : 0.3) * (0.65 + chargeRatio * 0.5);

      for (const n of noteNodes) {
        const pulse = 0.88 + Math.sin(tMs * 0.012 + n.phase) * 0.22;
        n.node.scale.set(pulse);
        n.node.rotation = -outer.rotation;
      }

      eqG.clear();
      const bars = 24;
      const baseR = radius * 0.56;
      const ampMax = radius * (intense ? 0.32 : 0.24) * (0.5 + chargeRatio * 0.65);
      for (let i = 0; i < bars; i++) {
        const a = (i / bars) * Math.PI * 2 + sec * 0.45;
        const wave =
          Math.abs(Math.sin(tMs * 0.011 + i * 0.75)) * 0.65 +
          Math.abs(Math.cos(tMs * 0.017 - i * 1.15)) * 0.35;
        const h = Math.max(3, wave * ampMax);
        const r1 = baseR - h * 0.32;
        const r2 = baseR + h * 0.68;
        eqG.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        eqG.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        eqG.stroke({
          width: intense ? 3.2 : 2.4,
          color: i % 3 === 0 ? primary : i % 3 === 1 ? secondary : tertiary,
          alpha: 0.72 + wave * 0.25,
          cap: 'round',
        });
      }
    },
  };
}

// ==================== 4. เมเปิ้ล: Crescent Blade Sigil (หลุมเงาจันทรุปราคา + จันทร์เสี้ยวคู่ + เศษกระจกมิติโคจร) ====================
export function createCrescentBladeSigil(
  x,
  y,
  radius,
  {
    primaryHex = '#38BDF8',
    secondaryHex = '#818CF8',
    tertiaryHex = '#CFF0FE',
    intense = false,
  } = {}
) {
  const container = new Container();
  container.position.set(x, y);
  container.scale.set(0.15);
  container.alpha = 0;

  const primary = hexToInt(primaryHex);
  const tertiary = hexToInt(tertiaryHex);

  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.25;
  bgGlow.height = radius * 2.25;
  bgGlow.alpha = intense ? 0.44 : 0.3;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  // แกนกลาง: หลุมเงาจันทรุปราคาสีครามดำขอบเงินเรืองแสง
  const voidCore = new Graphics();
  voidCore.circle(0, 0, radius * 0.5).fill({ color: 0x060916, alpha: 0.72 });
  voidCore.circle(0, 0, radius * 0.5).stroke({ width: 2.4, color: primary, alpha: 0.92 });
  voidCore.circle(radius * 0.1, -radius * 0.08, radius * 0.38).fill({ color: 0x03050c, alpha: 0.88 });
  voidCore.circle(radius * 0.1, -radius * 0.08, radius * 0.38).stroke({ width: 1.4, color: tertiary, alpha: 0.85 });
  container.addChild(voidCore);

  // จันทร์เสี้ยวคู่หมุนสวนทาง
  const cres1 = new Sprite(getCrescentTexture(primaryHex, '#FFFFFF', 155));
  cres1.anchor.set(0.5);
  cres1.width = radius * 2.35;
  cres1.height = radius * 2.35;
  cres1.blendMode = 'add';

  const cres2 = new Sprite(getCrescentTexture(secondaryHex, tertiaryHex, 145));
  cres2.anchor.set(0.5);
  cres2.width = radius * 1.9;
  cres2.height = radius * 1.9;
  cres2.rotation = Math.PI;
  cres2.blendMode = 'add';

  container.addChild(cres1, cres2);

  // ปลายคมมีด 4 ทิศ
  const bladeRing = new Container();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    const tip = new Sprite(getTaperedCutTexture(tertiaryHex, '#FFFFFF'));
    tip.anchor.set(0.5);
    tip.position.set(Math.cos(a) * (radius * 0.96), Math.sin(a) * (radius * 0.96));
    tip.rotation = a;
    tip.width = radius * 0.56;
    tip.height = Math.max(9, radius * 0.18);
    tip.blendMode = 'add';
    bladeRing.addChild(tip);
  }
  container.addChild(bladeRing);

  // เศษกระจกมิติ 6 ชิ้นลอยโคจรและกระพริบแสงรอบวงแหวน
  const shardOrbit = new Container();
  const shards = [];
  for (let i = 0; i < 6; i++) {
    const shHex = i % 2 === 0 ? tertiaryHex : secondaryHex;
    const sp = new Sprite(getShardTexture(shHex, '#FFFFFF'));
    sp.anchor.set(0.5);
    const sz = Math.max(11, radius * 0.28);
    sp.width = sz * 1.15;
    sp.height = sz * 0.72;
    sp.blendMode = 'add';
    shardOrbit.addChild(sp);
    shards.push({
      node: sp,
      baseA: (i / 6) * Math.PI * 2,
      rBase: radius * (0.76 + (i % 2) * 0.34),
      phase: i * 1.1,
    });
  }
  container.addChild(shardOrbit);

  return {
    container,
    update(tMs, { outerSpeed = 1.6, midSpeed = -2.1, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      cres1.rotation = sec * outerSpeed;
      cres2.rotation = Math.PI + sec * midSpeed;
      bladeRing.rotation = sec * (outerSpeed * 0.65);
      voidCore.scale.set(0.92 + Math.sin(tMs * 0.015) * 0.08);
      bgGlow.alpha = (intense ? 0.45 : 0.3) * (0.65 + chargeRatio * 0.5);

      for (const s of shards) {
        const a = s.baseA + sec * (s.phase % 2 === 0 ? 1.25 : -0.95);
        const r = s.rBase + Math.sin(tMs * 0.008 + s.phase) * 5;
        s.node.position.set(Math.cos(a) * r, Math.sin(a) * r);
        s.node.rotation = a + sec * 3.2;
        s.node.alpha = 0.55 + Math.abs(Math.sin(tMs * 0.012 + s.phase)) * 0.45;
      }
    },
  };
}

// ==================== 5. นาเดีย: Botanical Filigree (เถาวัลย์ติดหนาม + กลีบบัว 6 กลีบค่อยๆ ผลิบานตามจังหวะชาร์จ) ====================
export function createBotanicalFiligreeSigil(
  x,
  y,
  radius,
  {
    primaryHex = '#34D399',
    secondaryHex = '#F4DDA7',
    tertiaryHex = '#F472B6',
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

  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.3;
  bgGlow.height = radius * 2.3;
  bgGlow.alpha = intense ? 0.46 : 0.32;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  // วงเถาวัลย์คลื่นโค้งติดหนามกุหลาบ + ดอกตูม 6 ทิศ
  const outer = new Container();
  const vineG = new Graphics();
  vineG.blendMode = 'add';

  const segs = 48;
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const r = radius * 0.94 + Math.sin(a * 6) * (radius * 0.08);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) vineG.moveTo(px, py);
    else vineG.lineTo(px, py);
  }
  vineG.closePath().stroke({ width: intense ? 3.2 : 2.5, color: primary, alpha: 0.92 });
  vineG.circle(0, 0, radius * 0.82).stroke({ width: 1.3, color: secondary, alpha: 0.72 });

  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const rBase = radius * 0.94;
    const side = i % 2 === 0 ? 1 : -1;
    const tx = Math.cos(a + 0.06) * (rBase + side * radius * 0.14);
    const ty = Math.sin(a + 0.06) * (rBase + side * radius * 0.14);
    const b1x = Math.cos(a - 0.06) * rBase;
    const b1y = Math.sin(a - 0.06) * rBase;
    const b2x = Math.cos(a + 0.05) * rBase;
    const b2y = Math.sin(a + 0.05) * rBase;

    vineG.moveTo(b1x, b1y).lineTo(tx, ty).lineTo(b2x, b2y).closePath();
    vineG.fill({ color: tertiary, alpha: 0.9 });

    if (i % 2 === 0) {
      const bud = new Sprite(getStarTexture(secondaryHex));
      bud.anchor.set(0.5);
      bud.position.set(Math.cos(a) * (radius * 1.04), Math.sin(a) * (radius * 1.04));
      const sz = Math.max(12, radius * 0.28);
      bud.width = sz;
      bud.height = sz;
      bud.blendMode = 'add';
      outer.addChild(bud);
    }
  }
  outer.addChild(vineG);
  container.addChild(outer);

  const lotus = new Container();
  const petalNodes = [];
  for (let i = 0; i < 6; i++) {
    const pg = new Graphics();
    pg.blendMode = 'add';
    pg.moveTo(0, 0)
      .bezierCurveTo(radius * 0.28, -radius * 0.24, radius * 0.64, -radius * 0.16, radius * 0.82, 0)
      .bezierCurveTo(radius * 0.64, radius * 0.16, radius * 0.28, radius * 0.24, 0, 0)
      .closePath();
    pg.fill({ color: primary, alpha: 0.22 });
    pg.stroke({ width: 1.8, color: i % 2 === 0 ? secondary : tertiary, alpha: 0.9 });
    pg.rotation = (i * Math.PI) / 3;
    lotus.addChild(pg);
    petalNodes.push(pg);
  }
  lotus.addChild(
    new Graphics()
      .circle(0, 0, radius * 0.24)
      .fill({ color: primary, alpha: 0.28 })
      .stroke({ width: 1.8, color: secondary, alpha: 0.92 })
  );
  container.addChild(lotus);

  return {
    container,
    update(tMs, { outerSpeed = 0.58, midSpeed = -0.82, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      outer.rotation = sec * outerSpeed;
      lotus.rotation = sec * midSpeed;
      bgGlow.alpha = (intense ? 0.44 : 0.3) * (0.6 + chargeRatio * 0.55);

      const bloom = 0.46 + Math.min(1, chargeRatio) * 0.58 + Math.sin(tMs * 0.01) * 0.04;
      for (let i = 0; i < petalNodes.length; i++) {
        petalNodes[i].scale.set(bloom, 0.72 + bloom * 0.34);
      }
    },
  };
}

// ==================== 6. มอนสเตอร์โหมดยิงพลัง (monster_blast): ตราผนึกอสูรสีเลือด-ม่วงฉีกขาด ====================
export function createDemonSealSigil(
  x,
  y,
  radius,
  { primaryHex = '#E11D48', secondaryHex = '#A855F7', intense = false } = {}
) {
  const container = new Container();
  container.position.set(x, y);
  container.scale.set(0.15);
  container.alpha = 0;

  const primary = hexToInt(primaryHex);
  const secondary = hexToInt(secondaryHex);

  const bgGlow = new Sprite(getGlowTexture(primaryHex));
  bgGlow.anchor.set(0.5);
  bgGlow.width = radius * 2.4;
  bgGlow.height = radius * 2.4;
  bgGlow.alpha = 0.45;
  bgGlow.blendMode = 'add';
  container.addChild(bgGlow);

  const outer = new Container();
  const fangG = new Graphics();
  fangG.blendMode = 'add';
  const spikes = 22;
  for (let i = 0; i <= spikes; i++) {
    const a = (i / spikes) * Math.PI * 2;
    const isPeak = i % 2 === 0;
    const r = radius * (isPeak ? 1.06 + (i % 4 === 0 ? 0.1 : 0) : 0.78);
    const px = Math.cos(a) * r;
    const py = Math.sin(a) * r;
    if (i === 0) fangG.moveTo(px, py);
    else fangG.lineTo(px, py);
  }
  fangG.closePath().fill({ color: 0x3b0764, alpha: 0.34 });
  fangG.stroke({ width: 2.6, color: primary, alpha: 0.94 });
  outer.addChild(fangG);
  container.addChild(outer);

  const inner = new Container();
  const innerG = new Graphics();
  innerG.blendMode = 'add';
  innerG.circle(0, 0, radius * 0.64).stroke({ width: 2.2, color: secondary, alpha: 0.88 });
  for (let i = -1; i <= 1; i++) {
    const off = i * (radius * 0.22);
    innerG
      .moveTo(-radius * 0.56, off - radius * 0.18)
      .quadraticCurveTo(0, off - radius * 0.34, radius * 0.56, off + radius * 0.14);
    innerG.stroke({ width: i === 0 ? 4.2 : 2.8, color: i === 0 ? 0xfef08a : primary, alpha: 0.92, cap: 'round' });
  }
  inner.addChild(innerG);
  container.addChild(inner);

  return {
    container,
    update(tMs, { outerSpeed = -1.25, midSpeed = 1.65, chargeRatio = 1 } = {}) {
      const sec = tMs / 1000;
      outer.rotation = sec * outerSpeed;
      inner.rotation = sec * midSpeed;
      const jitter = 1 + Math.sin(tMs * 0.045) * 0.06;
      container.scale.set(container.scale.x * (0.97 + jitter * 0.03));
      bgGlow.alpha = (intense ? 0.54 : 0.4) * (0.65 + chargeRatio * 0.55);
    },
  };
}

// ==================== 7. มอนสเตอร์โหมดประชิด (monster_strike): Predatory Telegraph ไร้กงล้อ! ====================
export function createPredatoryTelegraph(x, y, radius) {
  const container = new Container();
  container.position.set(x, y);
  container.alpha = 0;

  const smokes = [];
  const smokeCols = ['#4C0519', '#881337', '#1F0910'];
  for (let i = 0; i < 6; i++) {
    const sp = new Sprite(getSmokeTexture(smokeCols[i % smokeCols.length]));
    sp.anchor.set(0.5);
    const sz = radius * rand(1.1, 1.65);
    sp.width = sz;
    sp.height = sz;
    sp.alpha = 0.6;
    container.addChild(sp);
    smokes.push({
      node: sp,
      ang: (i / 6) * Math.PI * 2 + rand(-0.2, 0.2),
      startR: radius * rand(0.95, 1.35),
      rotSpd: rand(-1.5, 1.5),
    });
  }

  const eyeGlint = new Container();
  eyeGlint.position.set(0, -radius * 0.42);

  const glintGlow = new Sprite(getGlowTexture('#E11D48'));
  glintGlow.anchor.set(0.5);
  glintGlow.width = radius * 1.8;
  glintGlow.height = radius * 1.8;
  glintGlow.blendMode = 'add';

  const glintStar = new Sprite(getStarTexture('#FEF08A'));
  glintStar.anchor.set(0.5);
  glintStar.width = radius * 1.45;
  glintStar.height = radius * 1.45;
  glintStar.blendMode = 'add';

  const glintSlash = new Sprite(getSparkTexture('#FB7185'));
  glintSlash.anchor.set(0.5);
  glintSlash.width = radius * 2.1;
  glintSlash.height = radius * 0.34;
  glintSlash.blendMode = 'add';

  eyeGlint.addChild(glintGlow, glintSlash, glintStar);
  container.addChild(eyeGlint);

  return {
    container,
    isPredatory: true,
    update(tMs, { chargeRatio = 1 } = {}) {
      const p = Math.min(1, Math.max(0, chargeRatio));
      const sec = tMs / 1000;

      for (const sm of smokes) {
        const dist = sm.startR * (1 - p * 0.72);
        sm.node.position.set(Math.cos(sm.ang + sec * 0.8) * dist, Math.sin(sm.ang + sec * 0.8) * dist);
        sm.node.rotation = sec * sm.rotSpd;
        sm.node.alpha = Math.sin(p * Math.PI) * 0.65;
      }

      const flare = Math.pow(Math.sin(p * Math.PI), 0.7);
      eyeGlint.alpha = flare;
      eyeGlint.scale.set(0.55 + flare * 0.75);
      glintStar.rotation = sec * 2.2;
      glintSlash.scale.x = 0.6 + flare * 0.85;
    },
  };
}

// ตัวกลางเลือกสร้างวงแหวนตาม variant
export function createPixiCharacterSigil(variant, x, y, radius, opts = {}) {
  switch (variant) {
    case 'elysia':
      return createAstralCosmosSigil(x, y, radius, opts);
    case 'nadia':
      return createBotanicalFiligreeSigil(x, y, radius, opts);
    case 'demian':
      return createHarmonicRoseSigil(x, y, radius, opts);
    case 'maple':
      return createCrescentBladeSigil(x, y, radius, opts);
    case 'monster_ranged':
      return createDemonSealSigil(x, y, radius, opts);
    case 'monster_melee':
      return createPredatoryTelegraph(x, y, radius);
    case 'elrando':
    default:
      return createStormAstrolabe(x, y, radius, opts);
  }
}