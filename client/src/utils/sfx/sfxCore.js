const MUTE_STORAGE_KEY = 'cinzel_horizon_sfx_muted_v1';
const VOLUME_STORAGE_KEY = 'cinzel_horizon_sfx_volume_v1';

let audioCtx = null;
let dryBusNode = null;
let masterGainNode = null;
let reverbSendNode = null;
let whiteNoiseBuffer = null;
let pinkNoiseBuffer = null;
let warmCurve = null;
let buzzCurve = null;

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

function getHardBuzzCurve() {
  if (buzzCurve) return buzzCurve;
  const n = 1024;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * 5.2);
  }
  buzzCurve = curve;
  return curve;
}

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

// =========================================================================
// ORGANIC NATURE SYNTHS (นาเดีย: ไม้ไผ่ / หยดน้ำ / กิ่งไม้ + ฐานเสียงพฤกษานุ่มคลอ)
// =========================================================================

export function playWoodMarimba(
  engine,
  { freq = 349.23, start = 0, duration = 0.34, gain = 0.16, wet = 0.28, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(freq, 0.012);

  const body = ctx.createOscillator();
  const bodyAmp = ctx.createGain();
  body.type = 'sine';
  body.frequency.setValueAtTime(f0 * 1.03, now);
  body.frequency.exponentialRampToValueAtTime(Math.max(60, f0), now + 0.025);

  bodyAmp.gain.setValueAtTime(0.0001, now);
  bodyAmp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.004);
  bodyAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  body.connect(bodyAmp);
  routeWithReverb(engine, bodyAmp, wet, pan);
  body.start(now);
  body.stop(now + duration + 0.04);

  const mallet = ctx.createOscillator();
  const mAmp = ctx.createGain();
  mallet.type = 'triangle';
  mallet.frequency.setValueAtTime(f0 * 3.96, now);

  mAmp.gain.setValueAtTime(0.0001, now);
  mAmp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain * 0.42), now + 0.002);
  mAmp.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);

  mallet.connect(mAmp);
  routeWithReverb(engine, mAmp, wet * 0.5, pan);
  mallet.start(now);
  mallet.stop(now + 0.06);
}

export function playWaterDroplet(
  engine,
  { startFreq = 460, endFreq = null, start = 0, duration = 0.11, gain = 0.15, wet = 0.36, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(startFreq, 0.03);
  const f1 = endFreq || f0 * 2.18;

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(120, f0), now);
  osc.frequency.exponentialRampToValueAtTime(Math.min(4800, Math.max(200, f1)), now + duration * 0.88);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(amp);
  routeWithReverb(engine, amp, wet, pan);
  osc.start(now);
  osc.stop(now + duration + 0.03);
}

export function playTwigSnap(
  engine,
  { start = 0, freq = 2100, gain = 0.2, wet = 0.2, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  playFilteredNoise(engine, {
    filterType: 'bandpass',
    freq: jitterPitch(freq, 0.15),
    endFreq: Math.max(300, freq * 0.45),
    q: 2.8,
    start,
    duration: 0.042,
    attack: 0.002,
    gain,
    wet,
    pan,
    soft: false,
  });

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(jitterPitch(290, 0.12), now);
  osc.frequency.exponentialRampToValueAtTime(95, now + 0.035);
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain * 0.55), now + 0.003);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);

  osc.connect(amp);
  routeWithReverb(engine, amp, wet * 0.5, pan);
  osc.start(now);
  osc.stop(now + 0.05);
}

// เสียงคลอพฤกษานุ่มละมุนอุ่นๆ (Lush Flora Pad — กรอง Lowpass อุ่น ไม่แหลม ไม่เวิ้งว้างแบบอวกาศ)
export function playLushFloraPad(
  engine,
  {
    freqs = [349.23, 440.0, 523.25],
    start = 0,
    duration = 1.05,
    attack = 0.16,
    gain = 0.085,
    wet = 0.58,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const count = Math.max(1, freqs.length);

  freqs.forEach((freq, idx) => {
    const f0 = jitterPitch(freq, 0.006);
    const pan = count > 1 ? ((idx / (count - 1)) * 2 - 1) * 0.42 : 0;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc1.type = 'sine';
    osc2.type = 'triangle';
    osc1.frequency.setValueAtTime(Math.max(60, f0), now);
    osc2.frequency.setValueAtTime(Math.max(60, f0), now);
    osc1.detune.setValueAtTime(-4.5, now);
    osc2.detune.setValueAtTime(4.5, now);

    const o2Gain = ctx.createGain();
    o2Gain.gain.value = 0.35;

    lp.type = 'lowpass';
    lp.Q.value = 0.9;
    lp.frequency.setValueAtTime(620, now);
    lp.frequency.exponentialRampToValueAtTime(1450, now + Math.min(duration * 0.45, attack + 0.25));
    lp.frequency.exponentialRampToValueAtTime(520, now + duration);

    const noteGain = (gain / Math.sqrt(count)) * 0.92;
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, noteGain), now + Math.max(0.025, attack));
    amp.gain.setValueAtTime(noteGain * 0.85, now + Math.max(attack + 0.02, duration * 0.6));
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
  });
}

// =========================================================================
// SCI-FI CELESTIAL SYNTHS (เอลิเซีย: เลเซอร์ / แรงโน้มถ่วง / ฆ้อง / นาฬิกา + เสียงวิ้ดวึ้งวุดวาด)
// =========================================================================

export function playLaserZip(
  engine,
  { start = 0, startFreq = 3200, endFreq = 360, duration = 0.14, gain = 0.11, wet = 0.68, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(startFreq, 0.05);

  const osc = ctx.createOscillator();
  const bp = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(Math.max(150, f0), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + duration);

  bp.type = 'bandpass';
  bp.Q.value = 3.4;
  bp.frequency.setValueAtTime(Math.min(6000, f0 * 1.15), now);
  bp.frequency.exponentialRampToValueAtTime(Math.max(160, endFreq * 1.3), now + duration);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.006);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(bp);
  bp.connect(amp);
  routeWithReverb(engine, amp, wet, pan);
  osc.start(now);
  osc.stop(now + duration + 0.04);
}

// เสียง "วุด-วาด!" แหวกอวกาศแบบสเตอริโอ Doppler (Resonant Sweep + Whistle Tail)
export function playCosmicWhooshSweep(
  engine,
  {
    start = 0,
    duration = 0.34,
    startFreq = 460,
    peakFreq = 3600,
    endFreq = 320,
    whistleStart = 1950,
    whistlePeak = 3100,
    whistleEnd = 540,
    q = 3.2,
    gain = 0.18,
    wet = 0.78,
    panStart = -0.65,
    panEnd = 0.65,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  // ชั้น 1: ลมอวกาศ High-Q กวาดถี่ๆ พุ่งผ่านซ้าย-ขวา ("วู้ด-วาด!")
  const src = ctx.createBufferSource();
  src.buffer = getPinkNoiseBuffer(ctx);
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.Q.value = q;
  bp.frequency.setValueAtTime(Math.max(90, startFreq), now);
  bp.frequency.exponentialRampToValueAtTime(Math.max(140, peakFreq), now + duration * 0.42);
  bp.frequency.exponentialRampToValueAtTime(Math.max(90, endFreq), now + duration);

  const nAmp = ctx.createGain();
  nAmp.gain.setValueAtTime(0.0001, now);
  nAmp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + duration * 0.32);
  nAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  src.connect(bp);
  bp.connect(nAmp);

  // ชั้น 2: เสียงหวีดแสงดาวโค้งตามแนวลม ("วิ้ด-วู้ด!")
  const osc = ctx.createOscillator();
  const oAmp = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(Math.max(120, jitterPitch(whistleStart, 0.04)), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(180, whistlePeak), now + duration * 0.38);
  osc.frequency.exponentialRampToValueAtTime(Math.max(100, whistleEnd), now + duration);

  oAmp.gain.setValueAtTime(0.0001, now);
  oAmp.gain.exponentialRampToValueAtTime(Math.max(0.0008, gain * 0.36), now + duration * 0.28);
  oAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(oAmp);

  const mix = ctx.createGain();
  mix.gain.value = 1.0;
  nAmp.connect(mix);
  oAmp.connect(mix);

  let out = mix;
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, panStart)), now);
    panner.pan.linearRampToValueAtTime(Math.max(-0.9, Math.min(0.9, panEnd)), now + duration);
    mix.connect(panner);
    out = panner;
  }
  routeWithReverb(engine, out, wet, 0);

  src.start(now, Math.random() * 0.7);
  osc.start(now);
  src.stop(now + duration + 0.05);
  osc.stop(now + duration + 0.05);
}

// เสียง "วิ้ด-วึ้ง~" กวาดพิตช์โค้งระยิบระยับสไตล์เวทดวงดาว (Shimmering Star Glissando)
export function playStarGlissando(
  engine,
  {
    start = 0,
    duration = 0.42,
    startFreq = 680,
    peakFreq = 2480,
    endFreq = 1320,
    vibratoHz = 17,
    gain = 0.095,
    wet = 0.88,
    panStart = -0.45,
    panEnd = 0.45,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  const carrier = ctx.createOscillator();
  const shimmer = ctx.createOscillator();
  const shGain = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const amp = ctx.createGain();

  carrier.type = 'sine';
  shimmer.type = 'triangle';

  const f0 = Math.max(120, jitterPitch(startFreq, 0.03));
  const fp = Math.max(180, jitterPitch(peakFreq, 0.03));
  const fe = Math.max(120, jitterPitch(endFreq, 0.03));

  carrier.frequency.setValueAtTime(f0, now);
  carrier.frequency.exponentialRampToValueAtTime(fp, now + duration * 0.44);
  carrier.frequency.exponentialRampToValueAtTime(fe, now + duration);

  shimmer.frequency.setValueAtTime(f0 * 2.004, now);
  shimmer.frequency.exponentialRampToValueAtTime(fp * 2.004, now + duration * 0.44);
  shimmer.frequency.exponentialRampToValueAtTime(fe * 2.004, now + duration);

  shGain.gain.setValueAtTime(0.26, now);
  shGain.gain.exponentialRampToValueAtTime(0.05, now + duration);

  // Vibrato ไวๆ เพิ่มประกาย "วึ้งง~" แบบเวทแสงดาว
  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(vibratoHz, now);
  lfoGain.gain.setValueAtTime(fp * 0.018, now);
  lfo.connect(lfoGain);
  lfoGain.connect(carrier.frequency);
  lfoGain.connect(shimmer.frequency);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, gain), now + duration * 0.22);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  carrier.connect(amp);
  shimmer.connect(shGain);
  shGain.connect(amp);

  let out = amp;
  if (typeof ctx.createStereoPanner === 'function') {
    const panner = ctx.createStereoPanner();
    panner.pan.setValueAtTime(Math.max(-0.9, Math.min(0.9, panStart)), now);
    panner.pan.linearRampToValueAtTime(Math.max(-0.9, Math.min(0.9, panEnd)), now + duration);
    amp.connect(panner);
    out = panner;
  }
  routeWithReverb(engine, out, wet, 0);

  carrier.start(now);
  shimmer.start(now);
  lfo.start(now);
  carrier.stop(now + duration + 0.06);
  shimmer.stop(now + duration + 0.06);
  lfo.stop(now + duration + 0.06);
}

export function playGravityWarp(
  engine,
  { start = 0, startFreq = 165, endFreq = 44, duration = 0.55, wobbleHz = 9, gain = 0.16, wet = 0.82 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(wobbleHz, now);
  lfo.frequency.linearRampToValueAtTime(wobbleHz * 2.2, now + duration);
  lfoGain.gain.setValueAtTime(220, now);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.Q.value = 4.6;
  lp.frequency.setValueAtTime(860, now);
  lp.frequency.exponentialRampToValueAtTime(140, now + duration);
  lfo.connect(lfoGain);
  lfoGain.connect(lp.frequency);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + duration * 0.35);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  [-8, 8].forEach((cents) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(Math.max(32, startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(26, endFreq), now + duration);
    osc.detune.setValueAtTime(cents, now);
    osc.connect(lp);
    osc.start(now);
    osc.stop(now + duration + 0.06);
  });

  lp.connect(amp);
  routeWithReverb(engine, amp, wet, 0);
  lfo.start(now);
  lfo.stop(now + duration + 0.06);
}

export function playCelestialGong(
  engine,
  { freq = 220, start = 0, duration = 1.65, gain = 0.13, wet = 0.92, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(freq, 0.008);

  const partials = [
    { r: 0.5, w: 0.72, d: 1.0 },
    { r: 1.0, w: 1.0, d: 0.92 },
    { r: 1.56, w: 0.45, d: 0.68 },
    { r: 2.31, w: 0.28, d: 0.46 },
    { r: 3.14, w: 0.16, d: 0.32 },
  ];

  partials.forEach((p, idx) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(Math.max(35, f0 * p.r), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(35, f0 * p.r * 0.992), now + duration * p.d);

    const d = duration * p.d;
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain * p.w * 0.55), now + 0.008);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + d);

    osc.connect(amp);
    routeWithReverb(engine, amp, wet, pan + (idx % 2 === 0 ? -0.18 : 0.18));
    osc.start(now);
    osc.stop(now + d + 0.06);
  });
}

export function playClockTick(
  engine,
  { start = 0, high = true, gain = 0.18, wet = 0.26, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  playFilteredNoise(engine, {
    filterType: 'highpass',
    freq: high ? 4600 : 3100,
    q: 2.4,
    start,
    duration: 0.016,
    attack: 0.001,
    gain: gain * 1.1,
    wet: wet * 0.7,
    pan,
    soft: false,
  });

  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = 'triangle';
  osc.frequency.setValueAtTime(high ? 2750 : 1920, now);
  osc.frequency.exponentialRampToValueAtTime(high ? 1400 : 980, now + 0.028);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain * 0.55), now + 0.002);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);

  osc.connect(amp);
  routeWithReverb(engine, amp, wet, pan);
  osc.start(now);
  osc.stop(now + 0.045);
}

export function playPulsingBeam(
  engine,
  { start = 0, duration = 1.25, baseFreq = 128, endFreq = 72, pulseHz = 18, gain = 0.18, wet = 0.78 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const bp = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc1.type = 'sawtooth';
  osc2.type = 'square';
  osc1.frequency.setValueAtTime(baseFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(Math.max(36, endFreq), now + duration);
  osc2.frequency.setValueAtTime(baseFreq * 1.503, now);
  osc2.frequency.exponentialRampToValueAtTime(Math.max(54, endFreq * 1.503), now + duration);

  bp.type = 'bandpass';
  bp.Q.value = 1.9;
  bp.frequency.setValueAtTime(1600, now);
  bp.frequency.exponentialRampToValueAtTime(320, now + duration);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(pulseHz, now);
  lfo.frequency.linearRampToValueAtTime(pulseHz * 0.55, now + duration);
  lfoGain.gain.setValueAtTime(gain * 0.42, now);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.02);
  amp.gain.setValueAtTime(gain * 0.88, now + duration * 0.55);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  lfo.connect(lfoGain);
  lfoGain.connect(amp.gain);

  osc1.connect(bp);
  osc2.connect(bp);
  bp.connect(amp);
  routeWithReverb(engine, amp, wet, 0);

  osc1.start(now);
  osc2.start(now);
  lfo.start(now);
  osc1.stop(now + duration + 0.06);
  osc2.stop(now + duration + 0.06);
  lfo.stop(now + duration + 0.06);
}

// =========================================================================
// EXISTING SIGNATURE SYNTHS & CORE BUILDING BLOCKS (คงครบทุก Export เดิม)
// =========================================================================

export function playWoodFlute(
  engine,
  {
    freq = 698.46,
    endFreq = null,
    start = 0,
    duration = 0.72,
    attack = 0.065,
    gain = 0.11,
    breathGain = 0.055,
    wet = 0.52,
    pan = 0,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(freq, 0.008);

  const osc = ctx.createOscillator();
  const overtone = ctx.createOscillator();
  const overGain = ctx.createGain();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const lp = ctx.createBiquadFilter();
  const amp = ctx.createGain();

  osc.type = 'sine';
  overtone.type = 'triangle';
  osc.frequency.setValueAtTime(Math.max(80, f0), now);
  overtone.frequency.setValueAtTime(Math.max(160, f0 * 2), now);

  if (endFreq !== null) {
    const fe = Math.max(80, endFreq);
    osc.frequency.exponentialRampToValueAtTime(fe, now + duration * 0.85);
    overtone.frequency.exponentialRampToValueAtTime(fe * 2, now + duration * 0.85);
  }

  overGain.gain.setValueAtTime(0.16, now);
  overGain.gain.exponentialRampToValueAtTime(0.03, now + duration);

  lfo.frequency.setValueAtTime(5.2, now);
  lfoGain.gain.setValueAtTime(0.5, now);
  lfoGain.gain.linearRampToValueAtTime(f0 * 0.011, now + Math.min(0.28, duration * 0.5));
  lfo.connect(lfoGain);
  lfoGain.connect(osc.frequency);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(3400, f0 * 3.8), now);
  lp.frequency.exponentialRampToValueAtTime(Math.max(520, f0 * 1.9), now + duration);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + Math.max(0.015, attack));
  amp.gain.setValueAtTime(gain * 0.88, now + Math.max(attack + 0.02, duration * 0.62));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  osc.connect(lp);
  overtone.connect(overGain);
  overGain.connect(lp);
  lp.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  osc.start(now);
  overtone.start(now);
  lfo.start(now);
  osc.stop(now + duration + 0.06);
  overtone.stop(now + duration + 0.06);
  lfo.stop(now + duration + 0.06);

  if (breathGain > 0) {
    const src = ctx.createBufferSource();
    src.buffer = getPinkNoiseBuffer(ctx);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = 3.2;
    bp.frequency.setValueAtTime(Math.min(3600, f0 * 2.4), now);

    const bAmp = ctx.createGain();
    const bDur = Math.min(0.28, duration * 0.65);
    bAmp.gain.setValueAtTime(0.0001, now);
    bAmp.gain.exponentialRampToValueAtTime(breathGain, now + 0.025);
    bAmp.gain.exponentialRampToValueAtTime(0.0001, now + bDur);

    src.connect(bp);
    bp.connect(bAmp);
    routeWithReverb(engine, bAmp, wet * 0.65, pan);
    src.start(now, Math.random() * 0.8);
    src.stop(now + bDur + 0.04);
  }
}

export function playLeafFlutter(
  engine,
  { start = 0, span = 0.75, count = 8, gain = 0.085, wet = 0.34 } = {}
) {
  for (let i = 0; i < count; i++) {
    const t = start + (i / Math.max(1, count)) * span + Math.random() * 0.04;
    const pan = Math.sin(i * 1.35) * 0.65;
    const fStart = 900 + Math.random() * 1400;
    const fEnd = fStart * (0.55 + Math.random() * 0.75);
    playFilteredNoise(engine, {
      filterType: 'bandpass',
      freq: fStart,
      endFreq: fEnd,
      q: 2.8,
      start: t,
      duration: 0.085 + Math.random() * 0.075,
      attack: 0.018,
      gain: gain * (0.65 + Math.random() * 0.5),
      wet,
      pan,
      soft: true,
    });
  }
}

export function playGlassHarmonica(
  engine,
  { freq = 830.61, start = 0, duration = 1.25, attack = 0.14, gain = 0.08, wet = 0.92, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f = jitterPitch(freq, 0.005);

  [-4.5, 4.5].forEach((cents, idx) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f, now);
    osc.detune.setValueAtTime(cents, now);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, gain * 0.65), now + Math.max(0.02, attack));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(amp);
    routeWithReverb(engine, amp, wet, pan + (idx === 0 ? -0.18 : 0.18));
    osc.start(now);
    osc.stop(now + duration + 0.06);
  });

  const harm = ctx.createOscillator();
  const hAmp = ctx.createGain();
  harm.type = 'sine';
  harm.frequency.setValueAtTime(f * 2.998, now);
  hAmp.gain.setValueAtTime(0.0001, now);
  hAmp.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain * 0.18), now + attack * 1.2);
  hAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.68);
  harm.connect(hAmp);
  routeWithReverb(engine, hAmp, wet, pan);
  harm.start(now);
  harm.stop(now + duration * 0.72 + 0.05);
}

export function playCosmosPad(
  engine,
  {
    freq = 164.81,
    endFreq = null,
    start = 0,
    duration = 1.4,
    attack = 0.18,
    gain = 0.095,
    wet = 0.9,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  [
    { ratio: 1, detune: -9, pan: -0.45, type: 'triangle', w: 0.65 },
    { ratio: 1, detune: 9, pan: 0.45, type: 'triangle', w: 0.65 },
    { ratio: 1.5, detune: 4, pan: 0, type: 'sine', w: 0.42 },
  ].forEach((v) => {
    const osc = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const amp = ctx.createGain();

    osc.type = v.type;
    osc.frequency.setValueAtTime(Math.max(40, freq * v.ratio), now);
    osc.detune.setValueAtTime(v.detune, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq * v.ratio), now + duration);
    }

    lp.type = 'lowpass';
    lp.Q.value = 1.8;
    lp.frequency.setValueAtTime(420, now);
    lp.frequency.exponentialRampToValueAtTime(1650, now + duration * 0.45);
    lp.frequency.exponentialRampToValueAtTime(360, now + duration);

    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0008, gain * v.w), now + Math.max(0.03, attack));
    amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(lp);
    lp.connect(amp);
    routeWithReverb(engine, amp, wet, v.pan);
    osc.start(now);
    osc.stop(now + duration + 0.08);
  });
}

export function playTeslaBuzz(
  engine,
  {
    start = 0,
    duration = 0.42,
    startFreq = 118,
    endFreq = 148,
    chopHz = 42,
    gain = 0.14,
    wet = 0.36,
    pan = 0,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

  const osc = ctx.createOscillator();
  const shaper = ctx.createWaveShaper();
  const bp = ctx.createBiquadFilter();
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  const amp = ctx.createGain();

  osc.type = 'sawtooth';
  osc.frequency.setValueAtTime(Math.max(40, startFreq), now);
  osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);

  shaper.curve = getHardBuzzCurve();

  bp.type = 'bandpass';
  bp.Q.value = 1.4;
  bp.frequency.setValueAtTime(1150, now);
  bp.frequency.exponentialRampToValueAtTime(2400, now + duration);

  lfo.type = 'square';
  lfo.frequency.setValueAtTime(chopHz, now);
  lfoGain.gain.setValueAtTime(gain * 0.45, now);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.015);
  amp.gain.setValueAtTime(gain * 0.9, now + duration * 0.78);
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  lfo.connect(lfoGain);
  lfoGain.connect(amp.gain);

  osc.connect(shaper);
  shaper.connect(bp);
  bp.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  osc.start(now);
  lfo.start(now);
  osc.stop(now + duration + 0.05);
  lfo.stop(now + duration + 0.05);
}

export function playBowedString(
  engine,
  {
    freq = 293.66,
    endFreq = null,
    start = 0,
    duration = 0.95,
    attack = 0.11,
    gain = 0.1,
    brightness = 2400,
    wet = 0.8,
    pan = 0,
  } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f0 = jitterPitch(freq, 0.006);

  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(5.6, now);
  lfoGain.gain.setValueAtTime(f0 * 0.009, now);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.Q.value = 1.6;
  filter.frequency.setValueAtTime(Math.min(brightness, f0 * 6), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(420, f0 * 2.2), now + duration);

  const amp = ctx.createGain();
  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + Math.max(0.02, attack));
  amp.gain.setValueAtTime(gain * 0.86, now + Math.max(attack + 0.02, duration * 0.68));
  amp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  [-6, 6].forEach((cents) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f0, now);
    osc.detune.setValueAtTime(cents, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    lfoGain.connect(osc.frequency);
    osc.connect(filter);
    osc.start(now);
    osc.stop(now + duration + 0.06);
  });

  lfo.connect(lfoGain);
  filter.connect(amp);
  routeWithReverb(engine, amp, wet, pan);

  lfo.start(now);
  lfo.stop(now + duration + 0.06);
}

export function playSteelDraw(
  engine,
  { start = 0, duration = 0.28, baseFreq = 1950, gain = 0.13, wet = 0.24, pan = 0 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);
  const f = jitterPitch(baseFreq, 0.02);

  const ratios = [1.0, 1.47, 2.13, 2.89];
  const weights = [1.0, 0.65, 0.42, 0.26];

  ratios.forEach((r, idx) => {
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(f * r, now);
    osc.frequency.exponentialRampToValueAtTime(f * r * 0.96, now + duration);

    const d = duration * (1 - idx * 0.14);
    amp.gain.setValueAtTime(0.0001, now);
    amp.gain.exponentialRampToValueAtTime(Math.max(0.0005, gain * weights[idx] * 0.55), now + 0.004);
    amp.gain.exponentialRampToValueAtTime(0.0001, now + d);

    osc.connect(amp);
    routeWithReverb(engine, amp, wet, pan);
    osc.start(now);
    osc.stop(now + d + 0.03);
  });

  playFilteredNoise(engine, {
    filterType: 'highpass',
    freq: 4200,
    endFreq: 2400,
    q: 2.0,
    start,
    duration: Math.min(0.11, duration * 0.45),
    attack: 0.002,
    gain: gain * 1.15,
    wet: wet * 0.6,
    pan,
    soft: false,
  });
}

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

  const sub = ctx.createOscillator();
  const subAmp = ctx.createGain();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(Math.max(24, startFreq), now);
  sub.frequency.exponentialRampToValueAtTime(Math.max(22, endFreq), now + duration * 0.72);

  subAmp.gain.setValueAtTime(0.0001, now);
  subAmp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.008);
  subAmp.gain.exponentialRampToValueAtTime(0.0001, now + duration);

  if (warm) {
    const shaper = ctx.createWaveShaper();
    shaper.curve = getWarmSaturationCurve();
    sub.connect(shaper);
    shaper.connect(subAmp);
  } else {
    sub.connect(subAmp);
  }
  routeWithReverb(engine, subAmp, wet * 0.55, pan);
  sub.start(now);
  sub.stop(now + duration + 0.05);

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

export function playVacuumSuck(
  engine,
  { start = 0, duration = 0.16, startFreq = 1900, endFreq = 120, gain = 0.24, wet = 0.2 } = {}
) {
  const { ctx } = engine;
  const now = ctx.currentTime + Math.max(0, start);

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

export function playSoftHarp(
  engine,
  { freq = 523.25, start = 0, duration = 1.05, gain = 0.11, wet = 0.55, pan = 0 } = {}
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
  osc2.frequency.setValueAtTime(baseF * 2.002, now);

  const o2Gain = ctx.createGain();
  o2Gain.gain.setValueAtTime(0.22, now);
  o2Gain.gain.exponentialRampToValueAtTime(0.02, now + duration * 0.48);

  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(Math.min(4200, baseF * 4.4), now);
  lp.frequency.exponentialRampToValueAtTime(Math.max(340, baseF * 1.3), now + duration * 0.85);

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

export function playSparkleScatter(
  engine,
  {
    start = 0,
    span = 0.85,
    count = 8,
    notes = [1046.5, 1174.66, 1318.51, 1567.98, 1760, 2093],
    gain = 0.045,
    duration = 0.48,
    style = 'chime',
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
        wet: 0.38,
        pan,
        soft: false,
      });
    } else if (style === 'droplet') {
      const f = notes[i % notes.length];
      playWaterDroplet(engine, {
        startFreq: f,
        start: t,
        duration: 0.095 + Math.random() * 0.04,
        gain: gain * (0.75 + Math.random() * 0.45),
        wet: 0.36,
        pan,
      });
    } else if (style === 'wood') {
      const f = notes[i % notes.length];
      playWoodMarimba(engine, {
        freq: f,
        start: t,
        duration: 0.24 + Math.random() * 0.14,
        gain: gain * (0.75 + Math.random() * 0.4),
        wet: 0.28,
        pan,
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
    } else if (style === 'glass') {
      const f = notes[Math.floor(Math.random() * notes.length)];
      playGlassHarmonica(engine, {
        freq: f,
        start: t,
        duration: duration * (0.85 + Math.random() * 0.4),
        attack: 0.04,
        gain: gain * (0.7 + Math.random() * 0.45),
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

export function playElectricCrack(
  engine,
  { start = 0, duration = 0.42, gain = 0.3, pitch = 1, withThunder = false, wet = 0.55, pan = 0 } = {}
) {
  playFilteredNoise(engine, {
    filterType: 'highpass',
    freq: 2800 * pitch,
    endFreq: 680,
    q: 0.9,
    start,
    duration: Math.min(0.16, duration * 0.45),
    attack: 0.002,
    gain: gain * 1.05,
    wet: wet * 0.72,
    pan,
    soft: false,
  });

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

  playSparkleScatter(engine, {
    start: start + 0.02,
    span: duration * 0.72,
    count: withThunder ? 7 : 4,
    gain: gain * 0.42,
    style: 'crackle',
  });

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

export function playUfoSpinHum(
  engine,
  { start = 0, duration = 0.68, startFreq = 260, endFreq = 520, spinHz = 14, gain = 0.12, wet = 0.48 } = {}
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

  osc1.type = 'sawtooth';
  osc2.type = 'triangle';
  osc1.frequency.setValueAtTime(startFreq, now);
  osc1.frequency.exponentialRampToValueAtTime(endFreq, now + duration);
  osc2.frequency.setValueAtTime(startFreq * 1.505, now);
  osc2.frequency.exponentialRampToValueAtTime(endFreq * 1.505, now + duration);

  lfo.type = 'sine';
  lfo.frequency.setValueAtTime(spinHz, now);
  lfo.frequency.linearRampToValueAtTime(spinHz * 1.85, now + duration);

  lfoFreqGain.gain.setValueAtTime(24, now);
  lfoAmpGain.gain.setValueAtTime(gain * 0.4, now);

  bp.type = 'bandpass';
  bp.Q.value = 2.0;
  bp.frequency.setValueAtTime(startFreq * 2.4, now);
  bp.frequency.exponentialRampToValueAtTime(endFreq * 3.0, now + duration);

  amp.gain.setValueAtTime(0.0001, now);
  amp.gain.exponentialRampToValueAtTime(Math.max(0.001, gain), now + 0.05);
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

export function playBladeSlice(
  engine,
  { start = 0, duration = 0.18, freq = 2250, endFreq = 480, gain = 0.16, wet = 0.25, pan = 0 } = {}
) {
  playAirWhoosh(engine, {
    start,
    duration: duration * 0.8,
    startFreq: 1100,
    peakFreq: 4600,
    endFreq: 820,
    q: 2.4,
    gain: gain * 1.18,
    soft: false,
    wet: wet * 0.7,
    panStart: pan - 0.3,
    panEnd: pan + 0.3,
  });
  playFMVoice(engine, {
    freq,
    endFreq,
    ratio: 3.9,
    modIndex: 520,
    modDecay: duration * 0.65,
    start,
    duration,
    attack: 0.003,
    gain: gain * 0.74,
    wet,
    pan,
  });
}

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