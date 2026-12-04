import {
  getPinkNoiseBuffer,
  jitterPitch,
  playAirWhoosh,
  playCelestialGong,
  playClockTick,
  playCosmicWhooshSweep,
  playCosmosPad,
  playCrystalChime,
  playGlassHarmonica,
  playGravityWarp,
  playLaserZip,
  playPunchBoom,
  playSparkleScatter,
  playStarGlissando,
  playVacuumSuck,
  routeWithReverb,
} from './sfxCore.js';

const COSMIC_SHIMMER = [932.33, 1244.51, 1479.98, 1864.66, 2217.46];
const ARCANE_RING_NOTES = [659.25, 739.99, 830.61, 932.33, 987.77, 1244.51, 1318.51];

// ==================== ตัวช่วยเฉพาะท่าไม้ตายเอลิเซีย ====================

// 1. เสียง "วิ้งงง!!" เจิดจ้าจังหวะปลดปล่อยลำแสงมังกรดารา
function playStarlightWingFlash(engine, { start = 1.295, gain = 0.11 } = {}) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  // คอร์ดประกายดาวความถี่สูง (E6, A#6, B6, E7) Attack ฉับพลันแล้วก้องใส
  const flashFreqs = [1318.51, 1864.66, 1975.53, 2637.02];
  flashFreqs.forEach((f, i) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = i === 3 ? 'triangle' : 'sine';
    const baseF = jitterPitch(f, 0.005);
    osc.frequency.setValueAtTime(baseF * 0.96, now);
    osc.frequency.exponentialRampToValueAtTime(baseF, now + 0.028);

    const dur = 0.95 + i * 0.12;
    const peak = gain * (i === 0 ? 0.72 : i === 3 ? 0.55 : 0.62);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak), now + 0.005);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, peak * 0.35), now + 0.22);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + dur);

    osc.connect(amp);
    routeWithReverb(engine, amp, 0.92, (i - 1.5) * 0.32);
    osc.start(now);
    osc.stop(now + dur + 0.06);
  });

  // เสียงหวีดแสงดาวพุ่งขึ้นสูงทันที ("วิ้ง—!")
  playStarGlissando(engine, {
    start,
    duration: 0.42,
    startFreq: 1174.66,
    peakFreq: 3520.0,
    endFreq: 2637.02,
    vibratoHz: 22,
    gain: 0.115,
    wet: 0.9,
    panStart: -0.4,
    panEnd: 0.4,
  });
}

// 2. เสียงลำแสงมังกรดาราลากยาวอลังการ 4 ชั้น (เบสคำราม + เนื้อลำแสงสเตอริโอ + วิ้งค้างยาว + ลมพลังงานฝ่าอากาศ)
function playAstralMegaBeam(engine, { start = 1.3, duration = 1.85 } = {}) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  // ชั้น A: ฐาน Sub-Bass คำรามลากยาว (E2 -> B1) สร้างความอลังการหนักแน่น
  const sub = ctx.createOscillator();
  const subAmp = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(82.41, now);
  sub.frequency.exponentialRampToValueAtTime(61.74, now + duration * 0.75);
  sub.frequency.exponentialRampToValueAtTime(52.0, now + duration);

  subAmp.gain.setValueAtTime(0.0001, now);
  subAmp.gain.exponentialRampToValueAtTime(0.26, now + 0.035);
  subAmp.gain.setValueAtTime(0.24, now + duration * 0.56);
  subAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  sub.connect(subAmp);
  routeWithReverb(engine, subAmp, 0.48, 0);
  sub.start(now);
  sub.stop(now + duration + 0.08);

  // ชั้น B: เนื้อลำแสงเวทดาราสเตอริโอกว้าง 3 เสียงเปิดฟิลเตอร์ลากยาวพร้อมคลื่นสั่น
  const beamLfo = ctx.createOscillator();
  const beamLfoGain = ctx.createGain();
  beamLfo.type = 'sine';
  beamLfo.frequency.setValueAtTime(8.5, now);
  beamLfo.frequency.linearRampToValueAtTime(5.2, now + duration);
  beamLfoGain.gain.setValueAtTime(420, now);

  const voices = [
    { freq: 164.81, end: 146.83, detune: -9, pan: -0.58, type: 'sawtooth', gain: 0.082 },
    { freq: 164.81, end: 146.83, detune: 9, pan: 0.58, type: 'sawtooth', gain: 0.082 },
    { freq: 246.94, end: 220.0, detune: 3, pan: 0, type: 'triangle', gain: 0.075 },
  ];

  voices.forEach((v) => {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = v.type;
    osc.frequency.setValueAtTime(v.freq, now);
    osc.frequency.exponentialRampToValueAtTime(v.end, now + duration);
    osc.detune.setValueAtTime(v.detune, now);

    lp.type = 'lowpass';
    lp.Q.value = 2.1;
    lp.frequency.setValueAtTime(520, now);
    lp.frequency.exponentialRampToValueAtTime(3400, now + 0.16);
    lp.frequency.setValueAtTime(2800, now + duration * 0.52);
    lp.frequency.exponentialRampToValueAtTime(340, now + duration);
    beamLfoGain.connect(lp.frequency);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(v.gain, now + 0.03);
    amp.gain.setValueAtTime(v.gain * 0.9, now + duration * 0.58);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(lp);
    lp.connect(amp);
    routeWithReverb(engine, amp, 0.84, v.pan);
    osc.start(now);
    osc.stop(now + duration + 0.08);
  });

  beamLfo.connect(beamLfoGain);
  beamLfo.start(now);
  beamLfo.stop(now + duration + 0.08);

  // ชั้น C: เสียง "วิ้งงง~" ความถี่สูงระยิบค้างลากยาวตลอดแนวลำแสง (E6 + B6 + E7)
  const shimmerLfo = ctx.createOscillator();
  const shimmerLfoGain = ctx.createGain();
  shimmerLfo.type = 'sine';
  shimmerLfo.frequency.setValueAtTime(14.5, now);
  shimmerLfo.frequency.linearRampToValueAtTime(9.0, now + duration);
  shimmerLfoGain.gain.setValueAtTime(14, now);
  shimmerLfo.connect(shimmerLfoGain);

  [
    { freq: 1318.51, pan: -0.45, gain: 0.052 },
    { freq: 1975.53, pan: 0.45, gain: 0.044 },
    { freq: 2637.02, pan: 0, gain: 0.032 },
  ].forEach((sh) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(sh.freq, now);
    shimmerLfoGain.connect(osc.frequency);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(sh.gain, now + 0.045);
    amp.gain.setValueAtTime(sh.gain * 0.86, now + duration * 0.6);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    routeWithReverb(engine, amp, 0.92, sh.pan);
    osc.start(now);
    osc.stop(now + duration + 0.08);
  });

  shimmerLfo.start(now);
  shimmerLfo.stop(now + duration + 0.08);

  // ชั้น D: กระแสลมพลังงานพลาสมาไหลเชี่ยวลากยาว (Pink Noise Loop)
  const noiseSrc = ctx.createBufferSource();
  noiseSrc.buffer = getPinkNoiseBuffer(ctx);
  noiseSrc.loop = true;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 1.05;
  bp.frequency.setValueAtTime(3200, now);
  bp.frequency.exponentialRampToValueAtTime(1350, now + 0.36);
  bp.frequency.setValueAtTime(1180, now + duration * 0.56);
  bp.frequency.exponentialRampToValueAtTime(240, now + duration);

  const nAmp = ctx.createGain();
  nAmp.gain.setValueAtTime(0.0001, now);
  nAmp.gain.exponentialRampToValueAtTime(0.28, now + 0.025);
  nAmp.gain.setValueAtTime(0.22, now + duration * 0.56);
  nAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  noiseSrc.connect(bp);
  bp.connect(nAmp);
  routeWithReverb(engine, nAmp, 0.82, 0);
  noiseSrc.start(now, Math.random() * 0.6);
  noiseSrc.stop(now + duration + 0.08);
}

export const SFX_ELYSIA_HANDLERS = {
  // 1. ศรดาราโปรยปราย: ดาวตกรัว "ปิ้ว-วุด-วาด!" แพนซ้าย-ขวา -> นัดปิดท้าย "วิ้ด-วึ้ง!" ลงพื้นระเบิดแสงที่ 0.52s
  starfall_bolts(engine) {
    playCosmicWhooshSweep(engine, {
      start: 0.04,
      duration: 0.24,
      startFreq: 520,
      peakFreq: 3800,
      endFreq: 420,
      whistleStart: 2200,
      whistlePeak: 3100,
      whistleEnd: 680,
      gain: 0.16,
      panStart: -0.7,
      panEnd: 0.5,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.21,
      duration: 0.24,
      startFreq: 620,
      peakFreq: 4100,
      endFreq: 460,
      whistleStart: 2600,
      whistlePeak: 3500,
      whistleEnd: 740,
      gain: 0.17,
      panStart: 0.7,
      panEnd: -0.5,
    });

    for (let i = 0; i < 9; i++) {
      const hitT = 0.145 + i * 0.038;
      const flyT = Math.max(0, hitT - 0.12);
      const pan = Math.sin(i * 1.65) * 0.65;

      playLaserZip(engine, {
        start: flyT,
        startFreq: 2600 + (i % 4) * 520,
        endFreq: 320 + (i % 3) * 90,
        duration: 0.13,
        gain: 0.1,
        wet: 0.65,
        pan,
      });

      if (i % 2 === 0) {
        playPunchBoom(engine, {
          start: hitT,
          startFreq: 145,
          endFreq: 56,
          duration: 0.13,
          gain: 0.13,
          bodyGain: 0.05,
          wet: 0.42,
          pan,
        });
      }
    }

    playStarGlissando(engine, {
      start: 0.34,
      duration: 0.22,
      startFreq: 2800,
      peakFreq: 1900,
      endFreq: 660,
      vibratoHz: 20,
      gain: 0.1,
      panStart: -0.35,
      panEnd: 0,
    });
    playLaserZip(engine, { start: 0.37, startFreq: 4200, endFreq: 260, duration: 0.16, gain: 0.16, wet: 0.72 });
    playPunchBoom(engine, { start: 0.51, startFreq: 164, endFreq: 36, duration: 0.48, gain: 0.36, bodyGain: 0.18, wet: 0.68 });
    playCelestialGong(engine, { freq: 466.16, start: 0.52, duration: 1.05, gain: 0.1, wet: 0.88 });
    playSparkleScatter(engine, { start: 0.58, span: 0.72, count: 8, notes: COSMIC_SHIMMER, gain: 0.036, style: 'chime' });
  },

  // 2. ม่านดารากาลพิทักษ์: เฟืองดาราล็อก 3 แกร๊ก + เสียงวงโคจรหมุน "วึ้ง-วุด!" 2 แกน -> กางโดมฆ้องอวกาศที่ 0.48s
  celestial_aegis_dome(engine) {
    playClockTick(engine, { start: 0.04, high: true, gain: 0.18, pan: -0.45 });
    playClockTick(engine, { start: 0.18, high: false, gain: 0.2, pan: 0.45 });
    playClockTick(engine, { start: 0.34, high: true, gain: 0.22, pan: 0 });

    playStarGlissando(engine, {
      start: 0.06,
      duration: 0.44,
      startFreq: 520,
      peakFreq: 1680,
      endFreq: 987.77,
      vibratoHz: 15,
      gain: 0.085,
      panStart: -0.6,
      panEnd: 0.6,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.32,
      duration: 0.36,
      startFreq: 420,
      peakFreq: 2900,
      endFreq: 560,
      whistleStart: 980,
      whistlePeak: 2200,
      whistleEnd: 830,
      gain: 0.16,
      panStart: 0.55,
      panEnd: -0.55,
    });

    playPunchBoom(engine, { start: 0.47, startFreq: 118, endFreq: 48, duration: 0.48, gain: 0.26, bodyGain: 0.1, wet: 0.72 });
    playCelestialGong(engine, { freq: 329.63, start: 0.48, duration: 1.45, gain: 0.12, wet: 0.92 });
    playCosmosPad(engine, { freq: 164.81, endFreq: 164.81, start: 0.48, duration: 1.35, attack: 0.12, gain: 0.1, wet: 0.92 });
  },

  // 3. มหานวดาราปะทุ: แรงโน้มถ่วงดึงดิ่ง + เสียง "วุด-วาด-วิ้ด!" หมุนวนดูดเข้าแกน -> "วูบ—" เงียบ -> "ตู้ม!" + กาแล็กซี่หมุนวึ้ง
  supernova_detonation(engine) {
    playGravityWarp(engine, { start: 0, startFreq: 185, endFreq: 42, duration: 0.49, wobbleHz: 11, gain: 0.19, wet: 0.8 });
    playCosmicWhooshSweep(engine, {
      start: 0.02,
      duration: 0.24,
      startFreq: 480,
      peakFreq: 3200,
      endFreq: 680,
      whistleStart: 1200,
      whistlePeak: 2600,
      whistleEnd: 780,
      gain: 0.18,
      panStart: -0.7,
      panEnd: 0.65,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.24,
      duration: 0.24,
      startFreq: 640,
      peakFreq: 3900,
      endFreq: 520,
      whistleStart: 1600,
      whistlePeak: 3400,
      whistleEnd: 620,
      gain: 0.2,
      panStart: 0.7,
      panEnd: -0.65,
    });

    playVacuumSuck(engine, { start: 0.5, duration: 0.135, startFreq: 2800, endFreq: 85, gain: 0.32, wet: 0.14 });

    playPunchBoom(engine, { start: 0.64, startFreq: 192, endFreq: 22, duration: 1.12, gain: 0.52, bodyGain: 0.32, wet: 0.78 });
    playCosmicWhooshSweep(engine, {
      start: 0.64,
      duration: 0.62,
      startFreq: 3600,
      peakFreq: 2100,
      endFreq: 220,
      whistleStart: 2800,
      whistlePeak: 1480,
      whistleEnd: 440,
      q: 1.8,
      gain: 0.26,
      panStart: -0.5,
      panEnd: 0.5,
    });
    playStarGlissando(engine, {
      start: 0.66,
      duration: 0.85,
      startFreq: 659.25,
      peakFreq: 2217.46,
      endFreq: 1318.51,
      vibratoHz: 14,
      gain: 0.095,
      panStart: 0.5,
      panEnd: -0.5,
    });
    playCelestialGong(engine, { freq: 164.81, start: 0.64, duration: 1.95, gain: 0.16, wet: 0.94 });
    playCosmosPad(engine, { freq: 246.94, endFreq: 123.47, start: 0.68, duration: 1.75, attack: 0.22, gain: 0.1, wet: 0.94 });
    playSparkleScatter(engine, { start: 0.92, span: 1.25, count: 12, notes: COSMIC_SHIMMER, gain: 0.034, style: 'glass' });
  },

  // 4. หยาดแสงดารา: เกลียวแสงคู่ลอยขึ้นฟ้าด้วยเสียง "วิ้ด-วึ้ง~" สวนซ้าย-ขวา ผสานแก้วคริสตัล
  starlight_mend(engine) {
    playStarGlissando(engine, {
      start: 0.02,
      duration: 0.52,
      startFreq: 659.25,
      peakFreq: 1864.66,
      endFreq: 1318.51,
      vibratoHz: 16,
      gain: 0.09,
      panStart: -0.55,
      panEnd: 0.55,
    });
    playStarGlissando(engine, {
      start: 0.14,
      duration: 0.56,
      startFreq: 932.33,
      peakFreq: 2489.02,
      endFreq: 1479.98,
      vibratoHz: 18,
      gain: 0.08,
      panStart: 0.55,
      panEnd: -0.55,
    });
    playGlassHarmonica(engine, { freq: 932.33, start: 0.32, duration: 0.88, attack: 0.08, gain: 0.08, wet: 0.92, pan: -0.2 });
    playGlassHarmonica(engine, { freq: 1318.51, start: 0.34, duration: 0.92, attack: 0.08, gain: 0.075, wet: 0.92, pan: 0.2 });
  },

  // 5. ตราตรึงห้วงดารา: นาฬิกาเหล็กเดินช้าลง + เสียง "วุด!" บีบกรอบเพชร -> หยุดกึก! ฆ้องดารา + แรงโน้มถ่วงค้าง
  astral_stasis(engine) {
    playClockTick(engine, { start: 0.02, high: true, gain: 0.2, pan: -0.25 });
    playClockTick(engine, { start: 0.11, high: false, gain: 0.2, pan: 0.25 });
    playClockTick(engine, { start: 0.23, high: true, gain: 0.21, pan: -0.1 });
    playCosmicWhooshSweep(engine, {
      start: 0.26,
      duration: 0.16,
      startFreq: 2800,
      peakFreq: 1400,
      endFreq: 260,
      whistleStart: 2200,
      whistlePeak: 1200,
      whistleEnd: 380,
      gain: 0.16,
      panStart: -0.45,
      panEnd: 0,
    });
    playClockTick(engine, { start: 0.38, high: false, gain: 0.22, pan: 0 });

    playPunchBoom(engine, { start: 0.42, startFreq: 140, endFreq: 26, duration: 0.72, gain: 0.36, bodyGain: 0.14, wet: 0.74 });
    playCelestialGong(engine, { freq: 293.66, start: 0.42, duration: 1.75, gain: 0.15, wet: 0.94 });
    playGravityWarp(engine, { start: 0.44, startFreq: 95, endFreq: 48, duration: 0.85, wobbleHz: 4, gain: 0.11, wet: 0.88 });
  },

  // 6. ★ BURST ลมหายใจมังกรดารา: เสียงเวทร่ายวงแหวนอลังการ (0-1.18s) -> วูบเงียบ -> "วิ้งงง!!" + ลำแสงมังกรดาราลากยาวสุดแมพ! (1.30-3.15s)
  astral_dragons_breath(engine) {
    // องก์ 1 (0–0.62s): กางประตูวงแหวนเวทดารา — เสียงเวทขลังก้องกว้าง + อาร์เปจจิโอรูนเวทหมุนรอบวง
    playCosmosPad(engine, {
      freq: 164.81,
      endFreq: 246.94,
      start: 0,
      duration: 1.22,
      attack: 0.16,
      gain: 0.12,
      wet: 0.94,
    });
    playCelestialGong(engine, { freq: 164.81, start: 0.02, duration: 1.35, gain: 0.1, wet: 0.94 });
    playAirWhoosh(engine, {
      start: 0.02,
      duration: 0.58,
      startFreq: 320,
      peakFreq: 1800,
      endFreq: 680,
      q: 1.4,
      gain: 0.16,
      soft: true,
      wet: 0.86,
      panStart: -0.65,
      panEnd: 0.65,
    });

    // อาร์เปจจิโอรูนเวท 7 โน้ตไล่ขึ้นแพนวนเป็นวงแหวน
    ARCANE_RING_NOTES.forEach((f, i) => {
      const t = 0.04 + i * 0.072;
      const pan = Math.sin(i * 0.95) * 0.65;
      playCrystalChime(engine, {
        freq: f,
        start: t,
        duration: 0.82,
        gain: 0.068,
        shimmer: true,
        wet: 0.9,
        pan,
      });
      if (i % 2 === 0) {
        playGlassHarmonica(engine, {
          freq: f,
          start: t + 0.02,
          duration: 0.92,
          attack: 0.09,
          gain: 0.058,
          wet: 0.92,
          pan: -pan * 0.6,
        });
      }
    });

    // องก์ 2 (0.54–1.18s): ชาร์จรวมพลังเวทเข้าสู่แกนดาว 4 แฉก — ไล่พิตช์และประกายเวทเร่งความเข้มข้น
    playCosmosPad(engine, {
      freq: 246.94,
      endFreq: 493.88,
      start: 0.54,
      duration: 0.64,
      attack: 0.14,
      gain: 0.125,
      wet: 0.88,
    });
    playCosmicWhooshSweep(engine, {
      start: 0.56,
      duration: 0.32,
      startFreq: 480,
      peakFreq: 3200,
      endFreq: 860,
      whistleStart: 1244.51,
      whistlePeak: 2489.02,
      whistleEnd: 1479.98,
      gain: 0.17,
      panStart: 0.65,
      panEnd: -0.65,
    });
    playStarGlissando(engine, {
      start: 0.82,
      duration: 0.36,
      startFreq: 987.77,
      peakFreq: 2959.96,
      endFreq: 2637.02,
      vibratoHz: 20,
      gain: 0.1,
      panStart: -0.5,
      panEnd: 0.5,
    });
    playSparkleScatter(engine, {
      start: 0.6,
      span: 0.54,
      count: 9,
      notes: COSMIC_SHIMMER,
      gain: 0.04,
      duration: 0.35,
      style: 'chime',
    });

    // วูบดูดอากาศสั้นฉับ (1.18–1.295s) เพื่อดันจังหวะ "วิ้ง!!" ให้โดดเด่นสุดขีด
    playVacuumSuck(engine, { start: 1.18, duration: 0.115, startFreq: 3200, endFreq: 105, gain: 0.3, wet: 0.16 });

    // องก์ 3 (1.30–3.15s): "วิ้งงง!!" เจิดจ้า + แรงระเบิดต่ำลึก + ลำแสงมังกรดาราลากยาวอลังการ!
    playStarlightWingFlash(engine, { start: 1.295, gain: 0.115 });
    playPunchBoom(engine, {
      start: 1.3,
      startFreq: 192,
      endFreq: 22,
      duration: 1.55,
      gain: 0.54,
      bodyGain: 0.34,
      wet: 0.84,
    });
    playCelestialGong(engine, { freq: 164.81, start: 1.3, duration: 2.15, gain: 0.16, wet: 0.94 });
    playAstralMegaBeam(engine, { start: 1.3, duration: 1.85 });

    // เสียงหัวลำแสงดาว 4 แฉกพุ่งพาดผ่านกระดานจากซ้ายไปขวา
    playCosmicWhooshSweep(engine, {
      start: 1.3,
      duration: 0.88,
      startFreq: 4400,
      peakFreq: 2400,
      endFreq: 320,
      whistleStart: 3520,
      whistlePeak: 2217.46,
      whistleEnd: 659.25,
      q: 1.5,
      gain: 0.28,
      panStart: -0.7,
      panEnd: 0.7,
    });

    // องก์ 4 (2.05–3.30s): หางแสงดาราค้างกังวานพร้อมประกายดาวลอยตาม
    playGlassHarmonica(engine, { freq: 1318.51, start: 2.05, duration: 1.25, attack: 0.18, gain: 0.065, wet: 0.94, pan: -0.3 });
    playGlassHarmonica(engine, { freq: 1975.53, start: 2.15, duration: 1.2, attack: 0.18, gain: 0.055, wet: 0.94, pan: 0.3 });
    playSparkleScatter(engine, {
      start: 1.95,
      span: 1.32,
      count: 14,
      notes: COSMIC_SHIMMER,
      gain: 0.036,
      duration: 0.72,
      style: 'chime',
    });
  },
};