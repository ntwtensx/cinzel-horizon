const MUTE_STORAGE_KEY = 'cinzel_horizon_sfx_muted_v1';
const VOLUME_STORAGE_KEY = 'cinzel_horizon_sfx_volume_v1';

let audioCtx = null;
let dryBusNode = null;
let masterGainNode = null;
let reverbSendNode = null;
let whiteNoiseBuffer = null;
let pinkNoiseBuffer = null;
let warmCurve = null;

function readInitialMute() {
  try {
    return localStorage.getItem(MUTE_STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

function readInitialVolume() {
  try {
    const raw = localStorage.getItem(VOLUME_STORAGE_KEY);
    if (raw === null) return 0.78;
    const parsed = Number(raw);
    if (Number.isNaN(parsed)) return 0.78;
    return Math.max(0, Math.min(1, parsed));
  } catch {
    return 0.78;
  }
}

let isMuted = readInitialMute();
let sfxVolume = readInitialVolume();

export function getSfxMuted() {
  return isMuted;
}

export function getSfxVolume() {
  return sfxVolume;
}

function computeEffectiveGain() {
  if (isMuted || sfxVolume <= 0) return 0;
  return Math.pow(sfxVolume, 1.25) * 0.96;
}

export function applyMasterGain() {
  if (!masterGainNode || !audioCtx) return;
  masterGainNode.gain.setTargetAtTime(computeEffectiveGain(), audioCtx.currentTime, 0.015);
}

export function setSfxMuted(next) {
  isMuted = Boolean(next);
  if (!isMuted && sfxVolume <= 0) {
    sfxVolume = 0.65;
    try {
      localStorage.setItem(VOLUME_STORAGE_KEY, String(sfxVolume));
    } catch {
      // ignore
    }
  }
  try {
    localStorage.setItem(MUTE_STORAGE_KEY, isMuted ? '1' : '0');
  } catch {
    // ignore
  }
  applyMasterGain();
  return isMuted;
}

export function setSfxVolume(nextVolume) {
  const clamped = Math.max(0, Math.min(1, Number(nextVolume) || 0));
  sfxVolume = Math.round(clamped * 100) / 100;

  if (sfxVolume > 0 && isMuted) {
    isMuted = false;
    try {
      localStorage.setItem(MUTE_STORAGE_KEY, '0');
    } catch {
      // ignore
    }
  }
  try {
    localStorage.setItem(VOLUME_STORAGE_KEY, String(sfxVolume));
  } catch {
    // ignore
  }
  applyMasterGain();
  return sfxVolume;
}

function getWarmSaturationCurve() {
  if (warmCurve) return warmCurve;
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 1.85);
  }
  warmCurve = curve;
  return curve;
}

// เสียงก้องฮอลล์แฟนตาซีแบบสเตอริโอ (นุ่มลึกไม่แหลมกัดหู)
function createFantasyHallImpulse(ctx, durationSec = 2.35, decay = 2.65) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const impulse = ctx.createBuffer(2, length, rate);

  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    let lp = 0;
    let lp2 = 0;
    for (let i = 0; i < length; i++) {
      const p = i / length;
      const env = Math.pow(1 - p, decay);
      const white = Math.random() * 2 - 1;
      const damp = 0.16 + (1 - p) * 0.24;
      lp += damp * (white - lp);
      lp2 += 0.22 * (lp - lp2);
      // Pre-delay นุ่มๆ 18ms ให้เสียง Dry พุ่งชัดก่อนเสียงก้องตามมา
      const preDelayFade = i < rate * 0.018 ? i / (rate * 0.018) : 1;
      data[i] = lp2 * env * preDelayFade;
    }
  }
  return impulse;
}

export function ensureAudioEngine() {
  if (typeof window === 'undefined') return null;

  if (!audioCtx) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    audioCtx = new Ctx();

    const compressor = audioCtx.createDynamicsCompressor();
    compressor.threshold.value = -12;
    compressor.knee.value = 16;
    compressor.ratio.value = 6.5;
    compressor.attack.value = 0.003;
    compressor.release.value = 0.2;

    const masterGain = audioCtx.createGain();
    masterGain.gain.value = computeEffectiveGain();

    const dryBus = audioCtx.createGain();
    dryBus.gain.value = 1.0;

    const wetInput = audioCtx.createGain();
    wetInput.gain.value = 0.62;

    const wetHp = audioCtx.createBiquadFilter();
    wetHp.type = 'highpass';
    wetHp.frequency.value = 180;

    const wetLp = audioCtx.createBiquadFilter();
    wetLp.type = 'lowpass';
    wetLp.frequency.value = 4200;

    const convolver = audioCtx.createConvolver();
    convolver.buffer = createFantasyHallImpulse(audioCtx, 2.35, 2.65);

    dryBus.connect(compressor);
    wetInput.connect(convolver);
    convolver.connect(wetHp);
    wetHp.connect(wetLp);
    wetLp.connect(compressor);

    compressor.connect(masterGain);
    masterGain.connect(audioCtx.destination);

    dryBusNode = dryBus;
    masterGainNode = masterGain;
    reverbSendNode = wetInput;
  }

  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }

  return { ctx: audioCtx, dry: dryBusNode, wet: reverbSendNode };
}

export function unlockAudio() {
  try {
    ensureAudioEngine();
    applyMasterGain();
  } catch {
    // ignore
  }
}

export function getWhiteNoiseBuffer(ctx) {
  if (whiteNoiseBuffer && whiteNoiseBuffer.sampleRate === ctx.sampleRate) {
    return whiteNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 2.4);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  whiteNoiseBuffer = buffer;
  return buffer;
}

// Pink Noise นุ่มและอุ่นกว่า White Noise มาก เหมาะกับลม กลีบดอกไม้ ลำแสง และฟ้าร้อง
export function getPinkNoiseBuffer(ctx) {
  if (pinkNoiseBuffer && pinkNoiseBuffer.sampleRate === ctx.sampleRate) {
    return pinkNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 2.6);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.99886 * b0 + white * 0.0555179;
    b1 = 0.99332 * b1 + white * 0.0750759;
    b2 = 0.96900 * b2 + white * 0.1538520;
    b3 = 0.86650 * b3 + white * 0.3104856;
    b4 = 0.55000 * b4 + white * 0.5329522;
    b5 = -0.7616 * b5 - white * 0.0168980;
    data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
    b6 = white * 0.115926;
  }
  pinkNoiseBuffer = buffer;
  return buffer;
}

export function routeWithReverb(engine, node, wetAmount = 0.35, pan = 0) {
  let out = node;
  if (pan !== 0 && typeof engine.ctx.createStereoPanner === 'function') {
    const panner = engine.ctx.createStereoPanner();
    panner.pan.value = Math.max(-0.9, Math.min(0.9, pan));
    node.connect(panner);
    out = panner;
  }
  out.connect(engine.dry);
  if (wetAmount > 0 && engine.wet) {
    const send = engine.ctx.createGain();
    send.gain.value = wetAmount;
    out.connect(send);
    send.connect(engine.wet);
  }
}

export function jitterPitch(freq, pct = 0.018) {
  return freq * (1 + (Math.random() - 0.5) * 2 * pct);
}

// ==================== 1. เสียง "ตุ้ม!" แน่นขลัง (Sub Drop + Warm Body + Soft Click Transient) ====================
export function playPunchBoom(
  engine,
  {
    start = 0,
    startFreq = 148,
    endFreq = 34,
    duration = 0.55,
    gain = 0.38,
    bodyGain = 0.16,
    warm = true,
    wet = 0.42,
    pan = 0,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  // ชั้น A: Sub-Bass Drop อัดแน่น
  const sub = ctx.createOscillator();
  const subAmp = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(Math.max(24, startFreq), now);
  sub.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + duration * 0.72);

  subAmp.gain.setValueAtTime(0.0001, now);
  subAmp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.008);
  subAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  let tailNode = subAmp;
  if (warm) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = getWarmSaturationCurve();
    sub.connect(shaper);
    shaper.connect(subAmp);
  } else {
    sub.connect(subAmp);
  }
  routeWithReverb(engine, tailNode, wet * 0.55, pan);
  sub.start(now);
  sub.stop(now + duration + 0.05);

  // ชั้น B: แรงอัดอากาศต่ำ (Lowpass Pink Noise Burst) ให้ความรู้สึก "ตุ้ม!" ไม่ใช่แค่บี๊บต่ำ
  if (bodyGain > 0) {
    const src = ctx.createBufferSource();
    src.buffer = getPinkNoiseBuffer(ctx);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(95, now + Math.min(0.45, duration));
    lp.Q.value = 1.1;

    const amp = ctx.createGain();
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.001, bodyGain), now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.55, duration));

    src.connect(lp);
    lp.connect(amp);
    routeWithReverb(engine, amp, wet, pan);
    src.start(now, Math.random() * 0.6);
    src.stop(now + Math.min(0.55, duration) + 0.05);
  }
}

// ==================== 2. เสียงลมฝ่าอากาศ / พุ่งแหวกอากาศ (Air Whoosh / Beam Sweep) ====================
export function playAirWhoosh(
  engine,
  {
    start = 0,
    duration = 0.36,
    startFreq = 320,
    peakFreq = 2200,
    endFreq = 460,
    q = 1.6,
    gain = 0.24,
    soft = true,
    wet = 0.55,
    panStart = -0.35,
    panEnd = 0.35,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const src = ctx.createBufferSource();
  src.buffer = soft ? getPinkNoiseBuffer(ctx) : getWhiteNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = q;
  filter.frequency.setValueAtTime(Math.max(70, startFreq), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(90, peakFreq), now + duration * 0.38);
  filter.frequency.exponentialRampToValueAtTime(Math.max(70, endFreq), now + duration);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + duration * 0.26);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(amp);

  let out = amp;
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, panStart)), now);
    panner.pan.linearRampToValueAtTime(Math.max(-0.9, Math.min(0.9, panEnd)), now + duration);
    amp.connect(panner);
    out = panner;
  }
  routeWithReverb(engine, out, wet, 0);

  src.start(now, Math.random() * 0.7);
  src.stop(now + duration + 0.05);
}

// ==================== 3. เสียง "วูบ—" ดูดอากาศย้อนกลับก่อนระเบิด (Reverse Vacuum Suck) ====================
export function playVacuumSuck(
  engine,
  { start = 0, duration = 0.16, startFreq = 1900, endFreq = 120, gain = 0.24, wet = 0.2 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  // แรงดูดลมย้อนกลับ (ค่อยๆ ดังขึ้นแล้วตัดฉับก่อนระเบิด)
  const src = ctx.createBufferSource();
  src.buffer = getPinkNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = 2.6;
  bp.frequency.setValueAtTime(Math.max(80, startFreq), now);
  bp.frequency.exponentialRampToValueAtTime(Math.max(70, endFreq), now + duration);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + duration * 0.88);
  amp.gain.linearRampToValueAtTime(0.0001, now + duration);

  src.connect(bp);
  bp.connect(amp);
  routeWithReverb(engine, amp, wet);
  src.start(now, Math.random() * 0.5);
  src.stop(now + duration + 0.03);

  // โทน Sine ดิ่งลงต่ำแบบยุบหลุมดำ
  const osc = ctx.createOscillator();
  const oAmp = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340, now);
  osc.frequency.exponentialRampToValueAtTime(42, now + duration);
  oAmp.gain.setValueAtTime(0.0001, now);
  oAmp.gain.exponentialRampToValueAtTime(gain * 0.75, now + duration * 0.84);
  oAmp.gain.linearRampToValueAtTime(0.0001, now + duration);

  osc.connect(oAmp);
  routeWithReverb(engine, oAmp, 0.1);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

// ==================== 4. เสียงพิณแก้ว / พิณพฤกษาละมุนๆ (Soft Harp — ไม่มีเสียง Sawtooth แข็ง) ====================
export function playSoftHarp(
  engine,
  { freq = 523.25, start = 0, duration = 1.05, gain = 0.11, wet = 0.78, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const baseF = jitterPitch(freq, 0.01);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lp = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(baseF, now);
  osc2.frequency.setValueAtTime(baseF * 2.002, now); // โอเวอร์โทน 1 อ็อกเทฟเพิ่มความใสละมุน

  const o2Gain = ctx.createGain();
  o2Gain.gain.setValueAtTime(0.28, now);
  o2Gain.gain.exponentialRampToValueAtTime(0.02, now + duration * 0.5);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(5200, baseF * 5.2), now);
  lp.frequency.exponentialRampToValueAtTime(Math.max(380, baseF * 1.4), now + duration * 0.85);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.014);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc1.connect(lp);
  osc2.connect(o2Gain);
  o2Gain.connect(lp);
  lp.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + duration + 0.06);
  osc2.stop(now + duration + 0.06);
}

// ==================== 5. เสียงกระดิ่งคริสตัล / ระฆังดาราใสกังวาน (Crystal Chime) ====================
export function playCrystalChime(
  engine,
  { freq = 1046.5, start = 0, duration = 0.95, gain = 0.085, shimmer = true, wet = 0.86, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f = jitterPitch(freq, 0.008);

  const partials = shimmer ? [1, 2.0, 2.756] : [1, 2.0];
  const weights = [1.0, 0.36, 0.16];

  partials.forEach((ratio, idx) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * ratio, now);

    const d = duration * (idx === 0 ? 1 : idx === 1 ? 0.65 : 0.42);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain * weights[idx]), now + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + d);

    osc.connect(amp);
    routeWithReverb(engine, amp, wet, pan);
    osc.start(now);
    osc.stop(now + d + 0.05);
  });
}

// ==================== 6. เสียงประปรายระยิบระยับ / ลมกลีบดอกไม้ / ไฟฟ้าเปรี๊ยะ (Micro-Particle Scatter) ====================
export function playSparkleScatter(
  engine,
  {
    start = 0,
    span = 0.85,
    count = 8,
    notes = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093],
    gain = 0.045,
    duration = 0.48,
    style = 'chime', // 'chime' | 'harp' | 'crackle'
    wet = 0.85,
  } = {}
) {
  for (let i = 0; i < count; i++) {
    const t = start + (i / Math.max(1, count)) * span + Math.random() * 0.055;
    const pan = (Math.random() - 0.5) * 1.4;
    if (style === 'crackle') {
      playFilteredNoise(engine, {
        filterType: 'highpass',
        freq: 3000 + Math.random() * 2400,
        endFreq: 1800,
        q: 1.6,
        start: t,
        duration: 0.03 + Math.random() * 0.035,
        attack: 0.003,
        gain: gain * (0.7 + Math.random() * 0.6),
        wet: 0.45,
        pan,
        soft: false,
      });
    } else if (style === 'harp') {
      const f = notes[i % notes.length];
      playSoftHarp(engine, {
        freq: f,
        start: t,
        duration: duration * (0.75 + Math.random() * 0.45),
        gain: gain * (0.75 + Math.random() * 0.4),
        wet,
        pan,
      });
    } else {
      const f = notes[Math.floor(Math.random() * notes.length)];
      playCrystalChime(engine, {
        freq: f,
        start: t,
        duration: duration * (0.7 + Math.random() * 0.5),
        gain: gain * (0.65 + Math.random() * 0.5),
        shimmer: false,
        wet,
        pan,
      });
    }
  }
}

// ==================== 7. เสียงสายฟ้าฉีกอากาศ + เปรี๊ยะไฟฟ้า (Electric Crack & Thunder) ====================
export function playElectricCrack(
  engine,
  { start = 0, duration = 0.42, gain = 0.3, pitch = 1, withThunder = false, wet = 0.65, pan = 0 } = {}
) {
  // เสียงฉีกอากาศเฉียบคม (Snap Crack)
  playFilteredNoise(engine, {
    filterType: 'highpass',
    freq: 2800 * pitch,
    endFreq: 680,
    q: 0.9,
    start,
    duration: Math.min(0.16, duration * 0.45),
    attack: 0.002,
    gain: gain * 1.05,
    wet: wet * 0.75,
    pan,
    soft: false,
  });

  // กระแสไฟฟ้าช็อตแหลมเปรี๊ยะ
  playFMVoice(engine, {
    freq: 980 * pitch,
    endFreq: 190 * pitch,
    ratio: 3.65,
    modIndex: 620,
    modDecay: 0.16,
    type: 'sawtooth',
    start,
    duration: Math.min(0.24, duration * 0.65),
    attack: 0.003,
    gain: gain * 0.38,
    wet,
    pan,
  });

  // ประกายช็อตย่อยประปราย 3–5 จุด
  playSparkleScatter(engine, {
    start: start + 0.02,
    span: duration * 0.72,
    count: withThunder ? 7 : 4,
    gain: gain * 0.42,
    style: 'crackle',
  });

  // ฟ้าร้องคำรามต่ำตามหลัง
  if (withThunder) {
    playPunchBoom(engine, {
      start,
      startFreq: 142,
      endFreq: 26,
      duration: 0.85,
      gain: Math.min(0.46, gain * 1.35),
      bodyGain: 0.24,
      wet: 0.72,
      pan,
    });
    playFilteredNoise(engine, {
      filterType: 'lowpass',
      freq: 460,
      endFreq: 90,
      q: 1.0,
      start: start + 0.04,
      duration: 0.92,
      attack: 0.05,
      gain: gain * 0.9,
      wet: 0.82,
      pan,
      soft: true,
    });
  }
}

// ==================== 8. เสียงจานบินหมุนฮัม (UFO Hover Spin Hum) ====================
export function playUfoSpinHum(
  engine,
  { start = 0, duration = 0.68, startFreq = 260, endFreq = 520, spinHz = 14, gain = 0.12, wet = 0.58 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoFreqGain = ctx.createGain();
  const lfoAmpGain = ctx.createGain();
  const bp = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'triangle';
  osc2.type = 'sine';
  osc1.frequency.setValueAtTime(startFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  osc2.frequency.setValueAtTime(startFreq * 1.505, now);
  osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.505, now + duration);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(spinHz, now);
  lfo.frequency.linearRampToValueAtTime(spinHz * 1.75, now + duration);

  lfoFreqGain.gain.setValueAtTime(22, now);
  lfoAmpGain.gain.setValueAtTime(gain * 0.35, now);

  bp.type = 'bandpass';
  bp.Q.value = 1.8;
  bp.frequency.setValueAtTime(startFreq * 2.2, now);
  bp.frequency.exponentialRampToValueAtTime(endFreq * 2.8, now + duration);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.06);
  amp.gain.setValueAtTime(gain, now + duration * 0.82);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  lfo.connect(lfoFreqGain);
  lfoFreqGain.connect(osc1.frequency);
  lfoFreqGain.connect(osc2.frequency);

  lfo.connect(lfoAmpGain);
  lfoAmpGain.connect(amp.gain);

  osc1.connect(bp);
  osc2.connect(bp);
  bp.connect(amp);
  routeWithReverb(engine, amp, wet);

  osc1.start(now);
  osc2.start(now);
  lfo.start(now);
  osc1.stop(now + duration + 0.06);
  osc2.stop(now + duration + 0.06);
  lfo.stop(now + duration + 0.06);
}

// ==================== 9. เสียงคมมีดกรีดอากาศ (Razor Blade Slice) ====================
export function playBladeSlice(
  engine,
  { start = 0, duration = 0.2, freq = 2100, endFreq = 460, gain = 0.16, wet = 0.52, pan = 0 } = {}
) {
  playAirWhoosh(engine, {
    start,
    duration: duration * 0.85,
    startFreq: 900,
    peakFreq: 4200,
    endFreq: 750,
    q: 2.2,
    gain: gain * 1.15,
    soft: false,
    wet: wet * 0.8,
    panStart: pan - 0.3,
    panEnd: pan + 0.3,
  });
  playFMVoice(engine, {
    freq,
    endFreq,
    ratio: 3.9,
    modIndex: 520,
    modDecay: duration * 0.7,
    start,
    duration,
    attack: 0.004,
    gain: gain * 0.78,
    wet,
    pan,
  });
}

// ==================== Primitives ดั้งเดิม (ปรับปรุงรองรับ Pan + Pink Noise) ====================
export function playSubImpact(
  engine,
  { startFreq = 115, endFreq = 38, start = 0, duration = 0.45, gain = 0.32, wet = 0.2, pan = 0 }
) {
  playPunchBoom(engine, {
    start,
    startFreq,
    endFreq,
    duration,
    gain,
    bodyGain: gain * 0.32,
    warm: true,
    wet,
    pan,
  });
}

export function playFMVoice(
  engine,
  {
    freq = 440,
    endFreq = null,
    ratio = 2.0,
    modIndex = 240,
    modDecay = 0.25,
    type = 'sine',
    modType = 'sine',
    start = 0,
    duration = 0.5,
    attack = 0.01,
    gain = 0.14,
    wet = 0.45,
    pan = 0,
  }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const baseF = jitterPitch(freq, 0.014);

  const carrier = ctx.createOscillator();
  const mod = ctx.createOscillator();
  const modGain = ctx.createGain();
  const amp = ctx.createGain();

  carrier.type = type;
  mod.type = modType;
  carrier.frequency.setValueAtTime(Math.max(25, baseF), now);
  if (endFreq !== null) {
    carrier.frequency.exponentialRampToValueAtTime(Math.max(25, endFreq), now + duration);
  }

  mod.frequency.setValueAtTime(Math.max(20, baseF * ratio), now);
  modGain.gain.setValueAtTime(Math.max(1, modIndex), now);
  modGain.gain.exponentialRampToValueAtTime(0.5, now + Math.min(duration, Math.max(0.02, modDecay)));

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + Math.max(0.003, attack));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  mod.connect(modGain);
  modGain.connect(carrier.frequency);
  carrier.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  carrier.start(now);
  mod.start(now);
  carrier.stop(now + duration + 0.05);
  mod.stop(now + duration + 0.05);
}

export function playPluckString(
  engine,
  { freq = 330, start = 0, duration = 0.65, gain = 0.14, brightness = 2800, wet = 0.55, pan = 0 }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const baseF = jitterPitch(freq, 0.012);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(baseF, now);
  osc2.frequency.setValueAtTime(baseF * 1.003, now);

  filter.type = 'lowpass';
  filter.Q.value = 2.1;
  filter.frequency.setValueAtTime(brightness, now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(180, baseF * 1.3), now + duration * 0.85);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc1.connect(filter);
  osc2.connect(filter);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + duration + 0.05);
  osc2.stop(now + duration + 0.05);
}

export function playFilteredNoise(
  engine,
  {
    filterType = 'bandpass',
    freq = 1200,
    endFreq = null,
    q = 1.6,
    start = 0,
    duration = 0.22,
    attack = 0.01,
    gain = 0.18,
    wet = 0.4,
    pan = 0,
    soft = true,
  }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const src = ctx.createBufferSource();
  src.buffer = soft ? getPinkNoiseBuffer(ctx) : getWhiteNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(60, freq), now);
  if (endFreq !== null) {
    filter.frequency.exponentialRampToValueAtTime(Math.max(60, endFreq), now + duration);
  }
  filter.Q.value = q;

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + Math.max(0.003, attack));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(filter);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  src.start(now, Math.random() * 0.6);
  src.stop(now + duration + 0.05);
}

export function playVibratoPad(
  engine,
  {
    freq = 330,
    endFreq = null,
    type = 'triangle',
    start = 0,
    duration = 0.7,
    gain = 0.12,
    vibHz = 6,
    vibDepth = 12,
    wet = 0.65,
    pan = 0,
  }
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const osc = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const filter = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(Math.max(30, freq), now);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
  }

  lfo.frequency.setValueAtTime(vibHz, now);
  lfoGain.gain.setValueAtTime(vibDepth, now);
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(1900, now);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.08);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(filter);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + duration + 0.06);
  lfo.stop(now + duration + 0.06);
}