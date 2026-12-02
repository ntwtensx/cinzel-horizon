import { useEffect, useRef } from 'react';
import { Application, Container, Graphics, Sprite } from 'pixi.js';
import { BOARD_CONFIG, gridToCenterPx } from '@shared/gameRules.js';
import { useMapStore, applyVfxOverrides } from '../../store/useMapStore.js';
import { getVfxTimeline } from '../../utils/vfxTimeline.js';
import {
  createPixiVfxBuilder,
  createStormAstrolabe,
  deflectPoint,
  easeOutCubic,
  easeOutExpo,
  getBeamPillarTexture,
  getGlowTexture,
  getShockwaveTexture,
  getStarTexture,
  hexToInt,
  rand,
} from './pixi/pixiPrimitives.js';
import { PIXI_ELRANDO_HANDLERS, PIXI_PILOT_STYLES } from './pixi/pixiElrandoVfx.js';

// เอฟเฟกต์วงเวทแตกฟ่อบน WebGL เมื่อออก Nat 1
function runPixiFumbleFizzle(fx, { fxOrigin }) {
  fx.setDuration(1150);
  fx.addGlowBurst(fxOrigin.x, fxOrigin.y, '#EF4444', 28, 134, 0, 480, 0.78);
  fx.addShockwave(fxOrigin.x, fxOrigin.y, '#94A3B8', 16, 70, 0, 560, 0.75);
  fx.addShockwave(fxOrigin.x, fxOrigin.y, '#EF4444', 10, 56, 70, 500, 0.72);
  fx.spawnParticles(fxOrigin.x, fxOrigin.y, 16, ['#475569', '#64748B', '#1E293B'], {
    kind: 'smoke',
    speedMin: 24,
    speedMax: 88,
    upDraft: 28,
    sizeMin: 46,
    sizeMax: 88,
    lifeMin: 680,
    lifeMax: 1120,
  });
  fx.spawnParticles(fxOrigin.x, fxOrigin.y, 22, ['#EF4444', '#94A3B8', '#FCA5A5'], {
    kind: 'spark',
    speedMin: 55,
    speedMax: 175,
    gravity: 170,
    sizeMin: 12,
    sizeMax: 24,
    lifeMin: 420,
    lifeMax: 840,
  });
}

// สร้างอินสแตนซ์ 1 สกิล (เฟส 3 Astrolabe ชาร์จพลัง -> เฟส 4 รันเอฟเฟกต์หลักบน GPU)
function createPixiSkillInstance(vfx, curTokens, tileSize) {
  const tl = getVfxTimeline(vfx);
  if (!tl.hasSkillVfx || !PIXI_PILOT_STYLES.has(tl.style)) return null;

  const style = tl.style;
  const isBurst = tl.isBurst;
  const isCrit = tl.outcome === 'crit';
  const isFumble = tl.outcome === 'fumble';
  const isMissed = Boolean(vfx.missed) && !isFumble;
  const color = vfx.color || '#FFD758';

  const castStart = tl.castStartMs;
  const launchDelay = tl.launchMs;

  const casterTok = curTokens.find((t) => t.id === vfx.casterId);
  const origin = vfx.origin
    ? gridToCenterPx(vfx.origin.col, vfx.origin.row, tileSize)
    : casterTok
      ? gridToCenterPx(casterTok.col, casterTok.row, tileSize)
      : null;
  const dest = vfx.dest ? gridToCenterPx(vfx.dest.col, vfx.dest.row, tileSize) : origin;

  let pathPts = (vfx.path || []).map((p) => gridToCenterPx(p.col, p.row, tileSize));
  if (pathPts.length === 0 && (vfx.targets || []).length > 0) {
    pathPts = vfx.targets
      .map((t) => curTokens.find((tok) => tok.id === t.tokenId))
      .filter(Boolean)
      .map((tok) => gridToCenterPx(tok.col, tok.row, tileSize));
  }

  const center = vfx.center
    ? gridToCenterPx(vfx.center.col, vfx.center.row, tileSize)
    : pathPts[0] || dest || origin;

  if (!center && !origin) return null;

  const fxOrigin = origin || center;
  const fxDest = dest || fxOrigin;
  const baseCenter = center || origin;
  const baseHitPoints = pathPts.length > 0 ? pathPts : [baseCenter];

  // เบี่ยงวิถีออกด้านข้างเมื่อทอย MISS
  const missSide = Math.random() < 0.5 ? 1 : -1;
  const shouldDeflect =
    isMissed && (vfx.shape === 'single' || vfx.shape === 'chain' || !vfx.shape);
  const fxCenter = shouldDeflect
    ? deflectPoint(fxOrigin, baseCenter, tileSize * 0.65, missSide)
    : baseCenter;
  const hitPoints = shouldDeflect
    ? baseHitPoints.map((pt, i) =>
        deflectPoint(fxOrigin, pt, tileSize * 0.65, i % 2 === 0 ? missSide : -missSide)
      )
    : baseHitPoints;

  const areaR = Math.max(tileSize * 0.95, ((vfx.radiusFt ?? 1) + 0.55) * tileSize);

  const wrapper = new Container();
  const castGroup = new Container();
  const mainGroup = new Container();
  castGroup.visible = castStart === 0;
  mainGroup.visible = launchDelay === 0;
  wrapper.addChild(castGroup, mainGroup);

  // ==================== เฟส 3: วงแหวน Astrolabe ชาร์จพลังใต้เท้าผู้ร่าย ====================
  let castSigil = null;
  let focusRingG = null;
  let releaseWave = null;
  let castColumn = null;
  let coreGlow = null;
  let chargeOrbG = null;
  const gatherMotes = [];
  const castRadius = isBurst ? 74 : isCrit ? 58 : 48;
  const primaryCastHex = isFumble ? '#94A3B8' : color;
  const secondaryCastHex = isFumble ? '#EF4444' : isCrit ? '#FACC15' : '#38BDF8';
  const tertiaryCastHex = isFumble ? '#64748B' : '#A78BFA';

  if (launchDelay > castStart && fxOrigin) {
    castSigil = createStormAstrolabe(fxOrigin.x, fxOrigin.y, castRadius, {
      primaryHex: primaryCastHex,
      secondaryHex: secondaryCastHex,
      tertiaryHex: tertiaryCastHex,
      intense: isBurst || isCrit,
    });
    castGroup.addChild(castSigil.container);

    focusRingG = new Graphics();
    focusRingG.position.set(fxOrigin.x, fxOrigin.y);
    focusRingG.blendMode = 'add';
    castGroup.addChild(focusRingG);

    releaseWave = new Sprite(getShockwaveTexture(isFumble ? '#EF4444' : secondaryCastHex));
    releaseWave.anchor.set(0.5);
    releaseWave.position.set(fxOrigin.x, fxOrigin.y);
    releaseWave.alpha = 0;
    releaseWave.blendMode = 'add';
    castGroup.addChild(releaseWave);

    castColumn = new Sprite(getBeamPillarTexture(primaryCastHex));
    castColumn.anchor.set(0.5, 1);
    castColumn.position.set(fxOrigin.x, fxOrigin.y + 18);
    castColumn.width = isBurst ? 68 : 40;
    castColumn.height = isBurst ? 185 : 118;
    castColumn.alpha = 0;
    castColumn.blendMode = 'add';
    castGroup.addChild(castColumn);

    coreGlow = new Sprite(getGlowTexture(primaryCastHex));
    coreGlow.anchor.set(0.5);
    coreGlow.position.set(fxOrigin.x, fxOrigin.y);
    const cgSize = isBurst ? 148 : 96;
    coreGlow.width = cgSize;
    coreGlow.height = cgSize;
    coreGlow.alpha = 0;
    coreGlow.blendMode = 'add';
    castGroup.addChild(coreGlow);

    chargeOrbG = new Graphics();
    chargeOrbG.position.set(fxOrigin.x, fxOrigin.y);
    chargeOrbG.blendMode = 'add';
    castGroup.addChild(chargeOrbG);

    const moteCount = isBurst ? 20 : isCrit ? 15 : 12;
    const rainbow = ['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC'];
    for (let i = 0; i < moteCount; i++) {
      const mHex = isCrit
        ? rainbow[i % rainbow.length]
        : i % 3 === 0
          ? primaryCastHex
          : i % 3 === 1
            ? secondaryCastHex
            : tertiaryCastHex;
      const mSp = new Sprite(getStarTexture(mHex));
      mSp.anchor.set(0.5);
      const sz = isBurst ? rand(18, 30) : rand(13, 22);
      mSp.width = sz;
      mSp.height = sz;
      mSp.alpha = 0;
      mSp.blendMode = 'add';
      castGroup.addChild(mSp);
      gatherMotes.push({
        node: mSp,
        ang: (i / moteCount) * Math.PI * 2 + rand(-0.2, 0.2),
        startDist: rand(castRadius * 1.25, castRadius * 2.15),
        spin: rand(2.4, 4.8),
      });
    }
  }

  // ==================== เฟส 4: เอฟเฟกต์หลักของเอลรันโด (หรือวงเวทแตกเมื่อ Nat 1) ====================
  const fx = createPixiVfxBuilder(mainGroup);
  if (isFumble) {
    runPixiFumbleFizzle(fx, { fxOrigin });
  } else {
    const handler = PIXI_ELRANDO_HANDLERS[style];
    if (handler) {
      handler(fx, { fxOrigin, fxDest, fxCenter, hitPoints, areaR, ts: tileSize, color, data: vfx });
    }
    if (isCrit) {
      fx.spawnParticles(fxOrigin.x, fxOrigin.y, 20, ['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC'], {
        kind: 'star',
        speedMin: 75,
        speedMax: 210,
        sizeMin: 16,
        sizeMax: 30,
      });
    }
  }

  let elapsedMs = 0;
  let finished = false;

  return {
    id: vfx.id,
    wrapper,
    update(dtMs) {
      if (finished) return true;
      elapsedMs += dtMs;
      const t = elapsedMs;
      const dtSec = Math.min(0.05, dtMs / 1000);

      // อัปเดตเฟส 3: Astrolabe ชาร์จพลัง -> บีบอัด -> ปลดปล่อยคลื่น 3 ชั้น
      if (launchDelay > castStart && castSigil) {
        const castEnd = launchDelay + 380;
        if (t >= castStart && t <= castEnd) {
          castGroup.visible = true;
          const ct = t - castStart;
          const chargeSpan = Math.max(1, launchDelay - castStart);
          const chargeP = Math.min(1, ct / chargeSpan);
          const isReleasing = t >= launchDelay;
          const relP = isReleasing ? Math.min(1, (t - launchDelay) / 380) : 0;

          let sigilScale;
          if (!isReleasing) {
            if (chargeP < 0.78) {
              sigilScale = 0.18 + easeOutExpo(chargeP / 0.78) * 0.92;
            } else {
              const squeezeP = (chargeP - 0.78) / 0.22;
              sigilScale = 1.1 - Math.sin(squeezeP * Math.PI) * 0.16;
            }
          } else {
            sigilScale = isFumble
              ? Math.max(0.2, 1.05 * (1 - relP * 0.65))
              : 1.04 + easeOutExpo(relP) * 0.24;
          }

          if (isFumble && !isReleasing && chargeP > 0.55) {
            castSigil.container.position.set(
              fxOrigin.x + Math.sin(ct * 0.12) * 5,
              fxOrigin.y + Math.cos(ct * 0.1) * 4
            );
          } else {
            castSigil.container.position.set(fxOrigin.x, fxOrigin.y);
          }

          castSigil.container.scale.set(sigilScale);
          castSigil.update(ct, {
            outerSpeed: isBurst ? 1.65 : 1.25,
            midSpeed: isBurst ? -2.25 : -1.75,
            arcInterval: isBurst ? 55 : 70,
            chargeRatio: chargeP,
          });

          const fadeA = !isReleasing ? Math.min(1, ct / 110) : Math.max(0, 1 - relP);
          castSigil.container.alpha = fadeA * 0.96;

          // วงรวบประจุหดเข้าหาศูนย์กลาง
          if (focusRingG) {
            focusRingG.clear();
            if (!isReleasing) {
              const ringR = Math.max(4, castRadius * (1.72 - easeOutCubic(chargeP) * 1.24));
              focusRingG.circle(0, 0, ringR).stroke({
                width: isBurst ? 3.8 : 2.6,
                color: hexToInt(secondaryCastHex),
                alpha: Math.sin(chargeP * Math.PI) * 0.92,
              });
            }
          }

          // คลื่นพลัง 3 ชั้นระเบิดปลดปล่อยตรงวินาที launchDelay
          if (releaseWave) {
            if (isReleasing) {
              const maxSz = (isBurst ? 148 : 96) * 2.3;
              const sz = 28 + easeOutExpo(relP) * maxSz;
              releaseWave.width = sz;
              releaseWave.height = sz;
              releaseWave.alpha = Math.pow(1 - relP, 1.35) * 0.96;
            } else {
              releaseWave.alpha = 0;
            }
          }

          if (castColumn) {
            castColumn.alpha = !isReleasing
              ? Math.pow(chargeP, 1.25) * 0.82
              : (1 - relP) * 0.45;
          }

          if (coreGlow) {
            const cScale = !isReleasing ? 0.65 + chargeP * 0.7 : 1.35 + relP * 0.4;
            coreGlow.scale.set(cScale);
            coreGlow.alpha = !isReleasing
              ? Math.pow(chargeP, 1.3) * (isBurst ? 0.95 : 0.84)
              : (1 - relP) * 0.82;
          }

          if (chargeOrbG) {
            chargeOrbG.clear();
            const orbR = !isReleasing
              ? 3 + Math.pow(chargeP, 1.4) * (isBurst ? 17 : 11)
              : Math.max(0.5, (isBurst ? 19 : 14) * (1 - relP));
            const orbA = !isReleasing ? Math.pow(chargeP, 1.45) * 0.96 : (1 - relP) * 0.8;
            if (orbA > 0.02) {
              chargeOrbG.circle(0, 0, orbR).fill({ color: isFumble ? 0x94a3b8 : 0xffffff, alpha: orbA });
              chargeOrbG.circle(0, 0, orbR + 2.5).stroke({
                width: 2.6,
                color: hexToInt(primaryCastHex),
                alpha: orbA * 0.9,
              });
            }
          }

          for (const gm of gatherMotes) {
            const dist = gm.startDist * (1 - Math.pow(chargeP, 1.25));
            gm.node.position.set(
              fxOrigin.x + Math.cos(gm.ang + chargeP * 2.8) * dist,
              fxOrigin.y + Math.sin(gm.ang + chargeP * 2.8) * dist
            );
            gm.node.rotation = (ct / 1000) * gm.spin;
            gm.node.alpha = !isReleasing ? Math.sin(chargeP * Math.PI) * 0.96 : 0;
          }
        } else if (t > castEnd) {
          castGroup.visible = false;
        }
      }

      // อัปเดตเฟส 4: เอฟเฟกต์หลัก
      const mt = t - launchDelay;
      if (mt < 0) return false;
      mainGroup.visible = true;

      const done = fx.update(mt, dtSec);
      if (isMissed && !done) {
        mainGroup.alpha = Math.min(mainGroup.alpha, 0.8);
      }
      if (done) {
        finished = true;
        return true;
      }
      return false;
    },
  };
}

export default function PixiVfxOverlay({ stageRef }) {
  const hostRef = useRef(null);
  const appRef = useRef(null);
  const worldRef = useRef(null);
  const activeMapRef = useRef(new Map());
  const seenIdsRef = useRef(new Set());

  const vfxList = useMapStore((s) => s.vfxList);
  const tokens = useMapStore((s) => s.tokens);
  const vfxOverrides = useMapStore((s) => s.vfxOverrides);

  const stateRef = useRef({ tokens, vfxOverrides });
  stateRef.current = { tokens, vfxOverrides };

  // บูต PixiJS v8 Application (WebGL) และผูก Ticker ซิงค์กล้อง 1:1 กับ Konva Stage
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    let initialized = false;
    const app = new Application();

    const getViewportSize = () => {
      const vv = window.visualViewport;
      return {
        width: Math.round(vv?.width || window.innerWidth),
        height: Math.round(vv?.height || window.innerHeight),
      };
    };

    const handleResize = () => {
      if (!initialized || destroyed) return;
      const { width, height } = getViewportSize();
      app.renderer.resize(width, height);
    };

    (async () => {
      const { width, height } = getViewportSize();
      try {
        await app.init({
          width,
          height,
          backgroundAlpha: 0,
          antialias: true,
          resolution: Math.min(window.devicePixelRatio || 1, 1.5),
          autoDensity: true,
          powerPreference: 'high-performance',
        });
      } catch (err) {
        console.warn('PixiVfxOverlay init failed:', err);
        return;
      }

      if (destroyed) {
        app.destroy({ removeView: true }, { children: true, texture: false, textureSource: false });
        return;
      }

      initialized = true;
      appRef.current = app;

      app.canvas.style.width = '100%';
      app.canvas.style.height = '100%';
      app.canvas.style.display = 'block';
      app.canvas.style.pointerEvents = 'none';
      host.appendChild(app.canvas);

      const world = new Container();
      app.stage.addChild(world);
      worldRef.current = world;

      // ลูป 60fps: ซิงค์พิกัดกล้อง/ซูม/Screen Shake จาก Konva Stage 1:1 + อัปเดตเอฟเฟกต์ทั้งหมด
      app.ticker.add((ticker) => {
        const stage = stageRef?.current;
        if (stage) {
          const sx = stage.scaleX() || 1;
          const sy = stage.scaleY() || 1;
          // ดึงค่าแรงสั่น Screen Shake จาก VFX Layer (index 2) ของ Konva มาซิงค์ให้สั่นพร้อมกันเป๊ะ
          const layers = stage.getLayers?.();
          const shakeLayer = layers?.[2] || layers?.[0];
          const ox = shakeLayer ? shakeLayer.offsetX() || 0 : 0;
          const oy = shakeLayer ? shakeLayer.offsetY() || 0 : 0;

          world.scale.set(sx, sy);
          world.position.set(stage.x() - ox * sx, stage.y() - oy * sy);
        }

        const dtMs = Math.min(50, ticker.deltaMS || 16.67);
        const activeMap = activeMapRef.current;

        for (const [id, inst] of activeMap.entries()) {
          const isDone = inst.update(dtMs);
          if (isDone) {
            world.removeChild(inst.wrapper);
            inst.wrapper.destroy({ children: true, texture: false, textureSource: false });
            activeMap.delete(id);
          }
        }
      });

      window.addEventListener('resize', handleResize);
      window.visualViewport?.addEventListener('resize', handleResize);
    })();

    return () => {
      destroyed = true;
      window.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('resize', handleResize);

      for (const inst of activeMapRef.current.values()) {
        inst.wrapper.destroy({ children: true, texture: false, textureSource: false });
      }
      activeMapRef.current.clear();
      seenIdsRef.current.clear();
      worldRef.current = null;

      if (initialized) {
        app.destroy({ removeView: true }, { children: true, texture: false, textureSource: false });
        appRef.current = null;
      }
    };
  }, [stageRef]);

  // ตรวจจับสกิลใหม่ที่เข้าคิว vfxList แล้วส่งเข้าเอนจิน PixiJS เฉพาะท่า Pilot ของเอลรันโด
  useEffect(() => {
    const world = worldRef.current;
    if (!world) return;

    const currentIds = new Set(vfxList.map((v) => v.id));
    const displayTokens = applyVfxOverrides(
      stateRef.current.tokens,
      stateRef.current.vfxOverrides
    );

    // สร้างเอฟเฟกต์ใหม่ที่ยังไม่เคยสปอว์น
    for (const vfx of vfxList) {
      if (seenIdsRef.current.has(vfx.id)) continue;
      const tl = getVfxTimeline(vfx);
      if (!tl.hasSkillVfx || !PIXI_PILOT_STYLES.has(tl.style)) continue;

      seenIdsRef.current.add(vfx.id);
      const inst = createPixiSkillInstance(vfx, displayTokens, BOARD_CONFIG.TILE_SIZE);
      if (inst) {
        world.addChild(inst.wrapper);
        activeMapRef.current.set(vfx.id, inst);
      }
    }

    // เก็บกวาดเอฟเฟกต์ที่ถูกเคลียร์ออกจาก vfxList แล้ว
    for (const [id, inst] of activeMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        world.removeChild(inst.wrapper);
        inst.wrapper.destroy({ children: true, texture: false, textureSource: false });
        activeMapRef.current.delete(id);
        seenIdsRef.current.delete(id);
      }
    }
  }, [vfxList]);

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      style={{
        position: 'absolute',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 2,
        overflow: 'hidden',
      }}
    />
  );
}