import {
  playAirWhoosh,
  playLeafFlutter,
  playLushFloraPad,
  playPunchBoom,
  playSoftHarp,
  playSparkleScatter,
  playTwigSnap,
  playVacuumSuck,
  playWaterDroplet,
  playWoodFlute,
  playWoodMarimba,
} from './sfxCore.js';

const WOOD_NOTES = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33];
const DROPLET_NOTES = [420, 510, 620, 740, 880];
const FLORA_HARP = [349.23, 440.0, 523.25, 698.46, 880.0];

export const SFX_NADIA_HANDLERS = {
  // 1. แส้หนามพฤกษา: หวดแส้คม + กิ่งไม้รัด + กระชาก พร้อมเสียงขลุ่ยไม้สั้นๆ และพิณอุ่นรับจังหวะดอกไม้บาน
  thorn_whip(engine) {
    playAirWhoosh(engine, {
      start: 0.01,
      duration: 0.22,
      startFreq: 480,
      peakFreq: 2500,
      endFreq: 700,
      q: 1.9,
      gain: 0.24,
      soft: false,
      wet: 0.28,
      panStart: -0.4,
      panEnd: 0.4,
    });
    playTwigSnap(engine, { start: 0.27, freq: 1950, gain: 0.22, wet: 0.22 });
    playSoftHarp(engine, { freq: 349.23, start: 0.28, duration: 0.36, gain: 0.08, wet: 0.46 });

    // กระชากกลับ + กลีบดอกไม้แตกที่ 0.55s
    playAirWhoosh(engine, {
      start: 0.49,
      duration: 0.16,
      startFreq: 680,
      peakFreq: 3000,
      endFreq: 900,
      q: 2.1,
      gain: 0.25,
      soft: false,
      wet: 0.28,
      panStart: 0.4,
      panEnd: -0.4,
    });
    playPunchBoom(engine, { start: 0.55, startFreq: 132, endFreq: 46, duration: 0.3, gain: 0.28, bodyGain: 0.14, wet: 0.3 });
    playTwigSnap(engine, { start: 0.56, freq: 2700, gain: 0.2, wet: 0.22 });
    playWoodFlute(engine, { freq: 698.46, endFreq: 587.33, start: 0.55, duration: 0.42, attack: 0.04, gain: 0.075, wet: 0.56 });
    playLeafFlutter(engine, { start: 0.57, span: 0.42, count: 6, gain: 0.09, wet: 0.36 });
  },

  // 2. พิโรธแห่งพงไพร: เคาะไม้+พิณเปิดประตูวงรี -> ฐานเสียงพฤกษานุ่มคลอผสานลำแสงลม-น้ำป่า -> ขลุ่ยไม้และหยดน้ำแตกปลายทาง
  natures_wrath(engine) {
    // เปิดประตูวงรีตั้งฉาก: ไม้ไผ่ 3 จังหวะผสานพิณนุ่ม
    playWoodMarimba(engine, { freq: 349.23, start: 0, duration: 0.24, gain: 0.14, wet: 0.32, pan: -0.3 });
    playSoftHarp(engine, { freq: 440.0, start: 0.05, duration: 0.48, gain: 0.085, wet: 0.56, pan: 0.25 });
    playWoodMarimba(engine, { freq: 523.25, start: 0.14, duration: 0.28, gain: 0.16, wet: 0.34, pan: 0 });
    playLushFloraPad(engine, { freqs: [349.23, 440.0, 523.25], start: 0.06, duration: 0.92, attack: 0.14, gain: 0.08, wet: 0.58 });

    // ยิงลำแสงออกจากประตู (0.24s)
    playPunchBoom(engine, { start: 0.24, startFreq: 120, endFreq: 50, duration: 0.26, gain: 0.22, bodyGain: 0.15, wet: 0.38 });
    playAirWhoosh(engine, {
      start: 0.23,
      duration: 0.42,
      startFreq: 340,
      peakFreq: 1850,
      endFreq: 480,
      q: 1.2,
      gain: 0.28,
      soft: true,
      wet: 0.48,
      panStart: -0.4,
      panEnd: 0.4,
    });
    playWaterDroplet(engine, { startFreq: 540, start: 0.27, duration: 0.1, gain: 0.11, pan: -0.2 });
    playWaterDroplet(engine, { startFreq: 680, start: 0.35, duration: 0.1, gain: 0.11, pan: 0.2 });

    // กระแทกเป้าที่ 0.48s: ตุ้มนุ่มแน่น + ขลุ่ยไม้พริ้วคู่ + กลีบใบไม้และหยดน้ำแตก
    playPunchBoom(engine, { start: 0.47, startFreq: 134, endFreq: 40, duration: 0.44, gain: 0.34, bodyGain: 0.18, wet: 0.42 });
    playWoodFlute(engine, { freq: 698.46, endFreq: 880.0, start: 0.47, duration: 0.68, attack: 0.05, gain: 0.09, wet: 0.62, pan: -0.2 });
    playSoftHarp(engine, { freq: 523.25, start: 0.49, duration: 0.78, gain: 0.095, wet: 0.62, pan: 0.25 });
    playLeafFlutter(engine, { start: 0.49, span: 0.65, count: 8, gain: 0.1, wet: 0.42 });
    playSparkleScatter(engine, { start: 0.52, span: 0.65, count: 6, notes: DROPLET_NOTES, gain: 0.1, style: 'droplet' });
  },

  // 3. เถาวัลย์พันธนาการ: ฐานเสียงป่าอุ่นคลอใต้พื้น + กิ่งไม้แตกกร๊อบแกร๊บเลื้อยรอบทิศ -> รัดล็อกแน่นพร้อมดอกไม้ผลิ
  vine_ensnarement(engine) {
    playLushFloraPad(engine, { freqs: [261.63, 349.23, 440.0], start: 0.02, duration: 1.05, attack: 0.18, gain: 0.075, wet: 0.55 });
    [
      { t: 0.03, f: 1600, p: -0.6 },
      { t: 0.11, f: 2300, p: 0.55 },
      { t: 0.18, f: 1850, p: -0.35 },
      { t: 0.29, f: 2550, p: 0.45 },
      { t: 0.37, f: 1700, p: -0.5 },
      { t: 0.44, f: 2150, p: 0.2 },
    ].forEach((s) => {
      playTwigSnap(engine, { start: s.t, freq: s.f, gain: 0.18, wet: 0.24, pan: s.p });
    });
    playLeafFlutter(engine, { start: 0.06, span: 0.46, count: 6, gain: 0.09, wet: 0.34 });

    // รัดล็อกเป้าหมายที่ 0.52s + ดอกไม้บนเถาวัลย์บานเบาๆ
    playPunchBoom(engine, { start: 0.51, startFreq: 102, endFreq: 36, duration: 0.46, gain: 0.32, bodyGain: 0.18, wet: 0.38 });
    playWoodMarimba(engine, { freq: 261.63, start: 0.52, duration: 0.38, gain: 0.15, wet: 0.32 });
    playSoftHarp(engine, { freq: 523.25, start: 0.54, duration: 0.62, gain: 0.085, wet: 0.58, pan: -0.25 });
    playSoftHarp(engine, { freq: 698.46, start: 0.62, duration: 0.62, gain: 0.08, wet: 0.58, pan: 0.25 });
  },

  // 4. ปราการพฤกษา: ฐานเสียงนุ่มอบอุ่นคลอเป็นแกนหลัก + กระดิ่งไม้ไผ่ธรรมชาติ + ขลุ่ยไม้โอบล้อมเกราะ (0.42s)
  sylvan_shield(engine) {
    playLushFloraPad(engine, { freqs: [261.63, 349.23, 440.0, 523.25], start: 0, duration: 1.35, attack: 0.18, gain: 0.095, wet: 0.62 });
    [
      { t: 0.02, f: 392.0, p: -0.45 },
      { t: 0.1, f: 523.25, p: 0.4 },
      { t: 0.2, f: 440.0, p: -0.2 },
      { t: 0.29, f: 587.33, p: 0.35 },
    ].forEach((b) => {
      playWoodMarimba(engine, { freq: b.f, start: b.t, duration: 0.36, gain: 0.13, wet: 0.36, pan: b.p });
    });
    playLeafFlutter(engine, { start: 0.08, span: 0.48, count: 6, gain: 0.08, wet: 0.38 });

    // กางเกราะที่ 0.42s: ตุ้มนุ่ม + ขลุ่ยไม้ละมุน + หยดน้ำค้าง
    playPunchBoom(engine, { start: 0.41, startFreq: 108, endFreq: 52, duration: 0.38, gain: 0.22, bodyGain: 0.1, wet: 0.4 });
    playWoodFlute(engine, { freq: 698.46, start: 0.42, duration: 0.85, attack: 0.08, gain: 0.09, breathGain: 0.035, wet: 0.66 });
    playWaterDroplet(engine, { startFreq: 580, start: 0.46, duration: 0.12, gain: 0.12, pan: -0.3 });
    playWaterDroplet(engine, { startFreq: 740, start: 0.56, duration: 0.12, gain: 0.11, pan: 0.3 });
  },

  // 5. บุปผาการุณย์: เสียงนุ่มนวลเป็นตัวหลัก (LushFloraPad + ทำนองขลุ่ยไม้ + พิณไนลอน) ผสานหยดน้ำค้างชุ่มฉ่ำ
  blossom_of_benevolence(engine) {
    playLushFloraPad(engine, { freqs: [349.23, 440.0, 523.25, 698.46], start: 0, duration: 1.55, attack: 0.22, gain: 0.1, wet: 0.66 });

    // ทำนองขลุ่ยไม้เยียวยานุ่มนวลเป็นเสียงหลัก
    [
      { t: 0.04, f: 698.46, d: 0.56 },
      { t: 0.24, f: 783.99, d: 0.56 },
      { t: 0.42, f: 880.0, d: 0.88 },
    ].forEach((n, i) => {
      playWoodFlute(engine, { freq: n.f, start: n.t, duration: n.d, attack: 0.07, gain: 0.095, breathGain: 0.035, wet: 0.68, pan: (i - 1) * 0.22 });
    });

    // ผสานหยดน้ำค้างและพิณไนลอนประคองจังหวะ
    [
      { t: 0.06, d: 460, w: 349.23, p: -0.4 },
      { t: 0.22, d: 580, w: 440.0, p: 0.35 },
      { t: 0.38, d: 700, w: 523.25, p: -0.25 },
      { t: 0.54, d: 840, w: 698.46, p: 0.25 },
    ].forEach((step) => {
      playWaterDroplet(engine, { startFreq: step.d, start: step.t, duration: 0.12, gain: 0.12, wet: 0.42, pan: step.p });
      playSoftHarp(engine, { freq: step.w, start: step.t + 0.04, duration: 0.85, gain: 0.085, wet: 0.62, pan: -step.p * 0.6 });
    });
    playLeafFlutter(engine, { start: 0.16, span: 0.9, count: 7, gain: 0.065, wet: 0.42 });
  },

  // 6. ★ BURST พิโรธแห่งมหาพฤกษา: ฐานเสียงป่าอบอุ่นคลอตลอดช่วงผลิบาน + ไม้/หยดน้ำ/พิณ -> สูบเงียบ -> ระเบิดทุ่งดอกไม้พร้อมขลุ่ยไม้ประสาน
  wrath_of_the_ancient_tree(engine) {
    // องก์ 1 (0–0.24s): รากไม้สั่นพื้น + ฐานเสียงพฤกษาเริ่มคลอขึ้นมา
    playPunchBoom(engine, { start: 0, startFreq: 84, endFreq: 32, duration: 0.52, gain: 0.32, bodyGain: 0.2, wet: 0.42 });
    playLushFloraPad(engine, { freqs: [174.61, 261.63, 349.23, 440.0], start: 0.06, duration: 1.18, attack: 0.24, gain: 0.095, wet: 0.62 });
    playTwigSnap(engine, { start: 0.05, freq: 1450, gain: 0.2, pan: -0.5 });
    playTwigSnap(engine, { start: 0.14, freq: 1850, gain: 0.2, pan: 0.5 });

    // องก์ 2 (0.22–1.18s): กลีบดอกไม้ใหญ่ 3 ชั้นผลิบานทีละกลีบ (ไม้ไผ่ / หยดน้ำ / พิณสลับกัน + กลีบลอยวน)
    const petalTimes = [0.22, 0.31, 0.4, 0.49, 0.58, 0.68, 0.78, 0.89, 1.0, 1.1];
    petalTimes.forEach((t, i) => {
      const pan = Math.sin(i * 1.2) * 0.55;
      if (i % 3 === 0) {
        playWoodMarimba(engine, { freq: WOOD_NOTES[i % WOOD_NOTES.length], start: t, duration: 0.34, gain: 0.13, wet: 0.38, pan });
      } else if (i % 3 === 1) {
        playWaterDroplet(engine, { startFreq: DROPLET_NOTES[i % DROPLET_NOTES.length], start: t, duration: 0.11, gain: 0.12, wet: 0.42, pan });
      } else {
        playSoftHarp(engine, { freq: FLORA_HARP[i % FLORA_HARP.length], start: t, duration: 0.62, gain: 0.085, wet: 0.6, pan });
      }
    });
    playLeafFlutter(engine, { start: 0.24, span: 0.94, count: 14, gain: 0.09, wet: 0.42 });

    // องก์ 2.5 (1.22–1.46s): ดอกไม้หุบสูบอากาศเงียบ
    playVacuumSuck(engine, { start: 1.24, duration: 0.22, startFreq: 1650, endFreq: 130, gain: 0.24, wet: 0.25 });

    // องก์ 3 (1.48s): ระเบิดมหาพฤกษา — แผ่นดินไหว + คอร์ดพฤกษานุ่มอลังการ + ขลุ่ยไม้ประสาน
    playPunchBoom(engine, { start: 1.48, startFreq: 118, endFreq: 26, duration: 1.05, gain: 0.46, bodyGain: 0.26, wet: 0.52 });
    playAirWhoosh(engine, { start: 1.48, duration: 0.65, startFreq: 280, peakFreq: 2100, endFreq: 380, q: 1.0, gain: 0.26, soft: true, wet: 0.55 });
    playLushFloraPad(engine, { freqs: [261.63, 349.23, 440.0, 523.25, 698.46], start: 1.48, duration: 1.65, attack: 0.12, gain: 0.11, wet: 0.68 });
    [523.25, 698.46, 880.0].forEach((f, i) => {
      playWoodFlute(engine, {
        freq: f,
        start: 1.5 + i * 0.05,
        duration: 1.25,
        attack: 0.08,
        gain: 0.08,
        breathGain: 0.025,
        wet: 0.68,
        pan: (i - 1) * 0.3,
      });
    });

    // องก์ 4 (1.62–2.90s): ทุ่งดอกไม้กระเพื่อมน้ำ — หยดน้ำค้าง + พิณไนลอน + ลมกลีบดอกไม้อุ่นๆ
    playSparkleScatter(engine, { start: 1.62, span: 1.2, count: 12, notes: DROPLET_NOTES, gain: 0.1, style: 'droplet' });
    playSparkleScatter(engine, { start: 1.72, span: 1.15, count: 9, notes: FLORA_HARP, gain: 0.055, style: 'harp', wet: 0.64 });
    playLeafFlutter(engine, { start: 1.68, span: 1.15, count: 10, gain: 0.075, wet: 0.45 });
  },
};