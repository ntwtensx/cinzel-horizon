import {
  playAirWhoosh,
  playLeafFlutter,
  playPunchBoom,
  playSparkleScatter,
  playTwigSnap,
  playVacuumSuck,
  playWaterDroplet,
  playWoodMarimba,
} from './sfxCore.js';

const WOOD_NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
const DROPLET_NOTES = [420, 510, 620, 740, 880];

export const SFX_NADIA_HANDLERS = {
  // 1. แส้หนามพฤกษา — [จังหวะกายภาพล้วน ไม่มีโน้ตดนตรี]: ฟาดแส้แห้งคม -> กิ่งไม้รัดดังกึ๊ก -> กระชากควับ!
  thorn_whip(engine) {
    playAirWhoosh(engine, {
      start: 0.01,
      duration: 0.22,
      startFreq: 480,
      peakFreq: 2600,
      endFreq: 720,
      q: 2.0,
      gain: 0.25,
      soft: false,
      wet: 0.22,
      panStart: -0.4,
      panEnd: 0.4,
    });
    // กิ่งหนามรัดตัว (0.28s)
    playTwigSnap(engine, { start: 0.27, freq: 1950, gain: 0.24, wet: 0.2 });
    playTwigSnap(engine, { start: 0.31, freq: 2450, gain: 0.18, wet: 0.2, pan: 0.25 });

    // กระชากกลับรุนแรง (0.54–0.58s ตรง impactMs = 580ms)
    playAirWhoosh(engine, {
      start: 0.49,
      duration: 0.16,
      startFreq: 720,
      peakFreq: 3200,
      endFreq: 960,
      q: 2.2,
      gain: 0.26,
      soft: false,
      wet: 0.24,
      panStart: 0.4,
      panEnd: -0.4,
    });
    playPunchBoom(engine, { start: 0.55, startFreq: 132, endFreq: 46, duration: 0.28, gain: 0.28, bodyGain: 0.14, wet: 0.25 });
    playTwigSnap(engine, { start: 0.56, freq: 2800, gain: 0.22, wet: 0.22 });
    playLeafFlutter(engine, { start: 0.58, span: 0.36, count: 5, gain: 0.095, wet: 0.3 });
  },

  // 2. พิโรธแห่งพงไพร — [เคาะไม้เปิดประตู 3 จังหวะ -> ลม+มวลน้ำพุ่งยาว -> ตุ้มบุปผา + หยดน้ำแตก]
  natures_wrath(engine) {
    // ไม้ไผ่เคาะ 3 จังหวะเปิดประตูวงรีตั้งฉาก (0 / 0.075 / 0.15s)
    playWoodMarimba(engine, { freq: 349.23, start: 0, duration: 0.22, gain: 0.15, wet: 0.28, pan: -0.3 });
    playWoodMarimba(engine, { freq: 440.0, start: 0.075, duration: 0.22, gain: 0.16, wet: 0.28, pan: 0.3 });
    playWoodMarimba(engine, { freq: 523.25, start: 0.15, duration: 0.28, gain: 0.18, wet: 0.32, pan: 0 });

    // ยิงลำแสงมวลลม-น้ำป่าพุ่งฝ่าอากาศ (0.24s)
    playPunchBoom(engine, { start: 0.24, startFreq: 120, endFreq: 50, duration: 0.26, gain: 0.24, bodyGain: 0.16, wet: 0.35 });
    playAirWhoosh(engine, {
      start: 0.23,
      duration: 0.42,
      startFreq: 340,
      peakFreq: 1850,
      endFreq: 480,
      q: 1.2,
      gain: 0.3,
      soft: true,
      wet: 0.44,
      panStart: -0.4,
      panEnd: 0.4,
    });
    playWaterDroplet(engine, { startFreq: 540, start: 0.26, duration: 0.1, gain: 0.12, pan: -0.2 });
    playWaterDroplet(engine, { startFreq: 680, start: 0.34, duration: 0.1, gain: 0.12, pan: 0.2 });

    // กระแทกเป้าที่ 0.48s: ตุ้มแน่นนุ่ม + เสียงใบไม้กระจาย + หยดน้ำค้างแตกประปราย
    playPunchBoom(engine, { start: 0.47, startFreq: 134, endFreq: 40, duration: 0.44, gain: 0.34, bodyGain: 0.2, wet: 0.38 });
    playLeafFlutter(engine, { start: 0.49, span: 0.65, count: 8, gain: 0.11, wet: 0.4 });
    playSparkleScatter(engine, { start: 0.5, span: 0.68, count: 7, notes: DROPLET_NOTES, gain: 0.11, style: 'droplet' });
  },

  // 3. เถาวัลย์พันธนาการ — [Staccato กิ่งไม้ลั่นแตกกร๊อบแกร๊บรอบทิศ -> รากไม้ยึดพื้นทึบ]
  vine_ensnarement(engine) {
    // เสียงกิ่งไม้เลื้อยงอกแตกเปรี๊ยะๆ เป็นจังหวะไม่สม่ำเสมอรอบวง (ซ้าย-ขวา)
    [
      { t: 0.03, f: 1600, p: -0.6 },
      { t: 0.11, f: 2300, p: 0.55 },
      { t: 0.17, f: 1850, p: -0.35 },
      { t: 0.28, f: 2600, p: 0.45 },
      { t: 0.35, f: 1700, p: -0.5 },
      { t: 0.43, f: 2150, p: 0.2 },
    ].forEach((s) => {
      playTwigSnap(engine, { start: s.t, freq: s.f, gain: 0.2, wet: 0.24, pan: s.p });
    });
    playLeafFlutter(engine, { start: 0.05, span: 0.48, count: 7, gain: 0.1, wet: 0.32 });

    // รัดล็อกเป้าหมายลงพื้นแน่นทึบที่ 0.52s
    playPunchBoom(engine, { start: 0.51, startFreq: 102, endFreq: 36, duration: 0.46, gain: 0.34, bodyGain: 0.2, wet: 0.35 });
    playWoodMarimba(engine, { freq: 261.63, start: 0.52, duration: 0.36, gain: 0.16, wet: 0.3 });
    playTwigSnap(engine, { start: 0.53, freq: 1500, gain: 0.24, wet: 0.22 });
  },

  // 4. ปราการพฤกษา — [กระดิ่งไม้ไผ่เคาะจังหวะธรรมชาติ -> กางเกราะไม้อุ่นทึบ (0.42s)]
  sylvan_shield(engine) {
    // กระดิ่งไม้ไผ่กระทบกันแบบจังหวะไม่เท่ากัน (Organic Bamboo Chime)
    [
      { t: 0.02, f: 392.0, p: -0.45 },
      { t: 0.09, f: 523.25, p: 0.4 },
      { t: 0.19, f: 440.0, p: -0.2 },
      { t: 0.25, f: 587.33, p: 0.35 },
      { t: 0.34, f: 698.46, p: 0 },
    ].forEach((b) => {
      playWoodMarimba(engine, { freq: b.f, start: b.t, duration: 0.38, gain: 0.14, wet: 0.36, pan: b.p });
    });
    playLeafFlutter(engine, { start: 0.08, span: 0.45, count: 6, gain: 0.085, wet: 0.38 });

    // กางโดมพิทักษ์ที่ 0.42s
    playPunchBoom(engine, { start: 0.41, startFreq: 108, endFreq: 52, duration: 0.38, gain: 0.24, bodyGain: 0.12, wet: 0.38 });
    playWoodMarimba(engine, { freq: 349.23, start: 0.42, duration: 0.52, gain: 0.17, wet: 0.42 });
    playWaterDroplet(engine, { startFreq: 580, start: 0.46, duration: 0.12, gain: 0.13, pan: -0.3 });
    playWaterDroplet(engine, { startFreq: 740, start: 0.56, duration: 0.12, gain: 0.12, pan: 0.3 });
  },

  // 5. บุปผาการุณย์ — [หยดน้ำค้างชุ่มฉ่ำ + มาริมบาไม้ ไร้เสียงลมฟุ้งและไร้แรงกระแทก]
  blossom_of_benevolence(engine) {
    [
      { t: 0.02, d: 440, w: 349.23, p: -0.4 },
      { t: 0.16, d: 550, w: 440.0, p: 0.35 },
      { t: 0.3, d: 660, w: 523.25, p: -0.2 },
      { t: 0.42, d: 780, w: 698.46, p: 0.25 },
      { t: 0.58, d: 880, w: 587.33, p: 0 },
    ].forEach((step) => {
      playWaterDroplet(engine, { startFreq: step.d, start: step.t, duration: 0.12, gain: 0.14, wet: 0.42, pan: step.p });
      playWoodMarimba(engine, { freq: step.w, start: step.t + 0.03, duration: 0.48, gain: 0.14, wet: 0.42, pan: -step.p * 0.6 });
    });
    playLeafFlutter(engine, { start: 0.15, span: 0.85, count: 7, gain: 0.07, wet: 0.4 });
    playSparkleScatter(engine, { start: 0.62, span: 0.72, count: 7, notes: DROPLET_NOTES, gain: 0.1, style: 'droplet' });
  },

  // 6. ★ BURST พิโรธแห่งมหาพฤกษา — [รากสั่นสะเทือน -> กลีบผลิด้วยไม้+หยดน้ำ -> สูบเงียบ -> แผ่นดินไหวทุ่งดอกไม้และฝนหยดน้ำค้าง]
  wrath_of_the_ancient_tree(engine) {
    // องก์ 1 (0–0.22s): รากไม้ใหญ่สั่นใต้ดิน + กิ่งไม้แตกขยายวงเวท
    playPunchBoom(engine, { start: 0, startFreq: 84, endFreq: 32, duration: 0.52, gain: 0.32, bodyGain: 0.2, wet: 0.42 });
    playTwigSnap(engine, { start: 0.05, freq: 1400, gain: 0.22, pan: -0.5 });
    playTwigSnap(engine, { start: 0.14, freq: 1850, gain: 0.22, pan: 0.5 });

    // องก์ 2 (0.22–1.18s): กลีบดอกไม้ใหญ่ 3 ชั้นผลิบานทีละกลีบ (ไม้เคาะสลับหยดน้ำตามจังหวะกลีบ) + กลีบ 36 กลีบพัดวน
    const petalTimes = [0.22, 0.31, 0.4, 0.49, 0.58, 0.68, 0.78, 0.89, 1.0, 1.1];
    petalTimes.forEach((t, i) => {
      const pan = Math.sin(i * 1.2) * 0.55;
      if (i % 2 === 0) {
        playWoodMarimba(engine, { freq: WOOD_NOTES[i % WOOD_NOTES.length], start: t, duration: 0.36, gain: 0.14, wet: 0.38, pan });
      } else {
        playWaterDroplet(engine, { startFreq: DROPLET_NOTES[i % DROPLET_NOTES.length], start: t, duration: 0.11, gain: 0.13, wet: 0.42, pan });
      }
    });
    playLeafFlutter(engine, { start: 0.24, span: 0.94, count: 14, gain: 0.095, wet: 0.42 });

    // องก์ 2.5 (1.22–1.46s): ดอกไม้หุบสูบอากาศเงียบ
    playVacuumSuck(engine, { start: 1.24, duration: 0.22, startFreq: 1650, endFreq: 130, gain: 0.24, wet: 0.25 });

    // องก์ 3 (1.48s): ระเบิดมหาพฤกษา (แผ่นดินไหวต่ำหนัก + ลมใบไม้พัดกระจาย)
    playPunchBoom(engine, { start: 1.48, startFreq: 118, endFreq: 26, duration: 1.05, gain: 0.46, bodyGain: 0.28, wet: 0.52 });
    playAirWhoosh(engine, { start: 1.48, duration: 0.65, startFreq: 280, peakFreq: 2100, endFreq: 380, q: 1.0, gain: 0.28, soft: true, wet: 0.55 });
    [293.66, 349.23, 440.0, 587.33].forEach((f, i) => {
      playWoodMarimba(engine, { freq: f, start: 1.49 + i * 0.03, duration: 0.65, gain: 0.15, wet: 0.48, pan: (i - 1.5) * 0.3 });
    });

    // องก์ 4 (1.62–2.90s): ทุ่งดอกไม้กระเพื่อมน้ำ — ฝนหยดน้ำค้างและเสียงไม้ไผ่พริ้วเบาๆ
    playSparkleScatter(engine, { start: 1.62, span: 1.2, count: 14, notes: DROPLET_NOTES, gain: 0.11, style: 'droplet' });
    playSparkleScatter(engine, { start: 1.72, span: 1.05, count: 8, notes: WOOD_NOTES, gain: 0.09, style: 'wood' });
    playLeafFlutter(engine, { start: 1.68, span: 1.15, count: 10, gain: 0.075, wet: 0.45 });
  },
};