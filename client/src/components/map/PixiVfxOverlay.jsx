import { useEffect, useRef, useState } from 'react';
import { Application, Container, Graphics, Sprite } from 'pixi.js';
import {
  BOARD_CONFIG,
  getTokenCenterPx,
  getTokenOccupiedTiles,
  getTokenSpan,
  gridToCenterPx,
} from '@shared/gameRules.js';
import { isTileFogged, tileKey } from '@shared/mapPresets.js';
import { computeSceneVisibility } from '@shared/visionEngine.js';
import { useAuthStore } from '../../store/useAuthStore.js';
import { useMapStore, applyVfxOverrides } from '../../store/useMapStore.js';
import { getVfxTimeline } from '../../utils/vfxTimeline.js';
import {
  createPixiCharacterSigil,
  createPixiVfxBuilder,
  deflectPoint,
  easeOutCubic,
  easeOutExpo,
  getBeamPillarTexture,
  getCrescentTexture,
  getGlowTexture,
  getPetalTexture,
  getShardTexture,
  getShockwaveTexture,
  getStarTexture,
  hexToInt,
  rand,
  resolveSigilVariant,
} from './pixi/pixiPrimitives.js';
import { PIXI_ELRANDO_HANDLERS } from './pixi/pixiElrandoVfx.js';
import { PIXI_NADIA_HANDLERS } from './pixi/pixiNadiaVfx.js';
import { PIXI_DEMIAN_HANDLERS } from './pixi/pixiDemianVfx.js';
import { PIXI_MAPLE_HANDLERS } from './pixi/pixiMapleVfx.js';
import { PIXI_ELYSIA_HANDLERS } from './pixi/pixiElysiaVfx.js';
import { PIXI_MONSTER_HANDLERS, runPixiFallbackVfx } from './pixi/pixiMonsterVfx.js';

const PIXI_VFX_REGISTRY = {
  ...PIXI_ELRANDO_HANDLERS,
  ...PIXI_NADIA_HANDLERS,
  ...PIXI_DEMIAN_HANDLERS,
  ...PIXI_MAPLE_HANDLERS,
  ...PIXI_ELYSIA_HANDLERS,
  ...PIXI_MONSTER_HANDLERS,
};

const ELYSIA_STYLES = new Set(Object.keys(PIXI_ELYSIA_HANDLERS));
const PLAIN_FOOT_RING_STYLES = new Set(['natures_wrath']);

const ELYSIA_STAR_PALETTE = [
  '#3BAD82',
  '#EAB37B',
  '#38BDF8',
  '#A855F7',
  '#F472B6',
  '#FDE047',
  '#FFFBEB',
];

function resolveChargePalette(variant, style, baseColor, isCrit, isFumble) {
  if (isFumble) {
    return { primary: '#94A3B8', secondary: '#EF4444', tertiary: '#64748B' };
  }
  if (ELYSIA_STYLES.has(style)) {
    return { primary: '#3BAD82', secondary: '#EAB37B', tertiary: '#A855F7' };
  }
  if (style === 'wrath_of_the_ancient_tree') {
    return { primary: '#C084FC', secondary: '#F4DDA7', tertiary: '#E879F9' };
  }
  if (variant === 'nadia') {
    return { primary: baseColor || '#34D399', secondary: '#F4DDA7', tertiary: '#F472B6' };
  }
  if (variant === 'demian') {
    return { primary: baseColor || '#ECC35A', secondary: '#F43F5E', tertiary: '#6EE7B7' };
  }
  if (variant === 'maple') {
    return { primary: baseColor || '#38BDF8', secondary: '#818CF8', tertiary: '#CFF0FE' };
  }
  if (variant === 'monster_ranged' || String(style || '').startsWith('monster_')) {
    const main = baseColor || '#E11D48';
    return { primary: main, secondary: '#FFFBEB', tertiary: main };
  }
  return {
    primary: baseColor || '#FFD758',
    secondary: isCrit ? '#FACC15' : '#38BDF8',
    tertiary: '#A78BFA',
  };
}

// วงแหวนธรรมดาเส้นเรียบใต้เท้า (ใช้ตอนสกิลเปิดวงเวทหลักเป็นวงรีตั้งฉากด้านหน้าแทน)
function createSimpleGroundRingSigil(x, y, radius, { primaryHex, secondaryHex }) {
  const container = new Container();
  container.position.set(x, y);

  const g = new Graphics();
  g.blendMode = 'add';
  const primInt = hexToInt(primaryHex || '#86EFAC');
  const secInt = hexToInt(secondaryHex || '#FDE9C9');

  g.circle(0, 0, radius).stroke({ width: 4.2, color: primInt, alpha: 0.22 });
  g.circle(0, 0, radius).stroke({ width: 1.7, color: primInt, alpha: 0.9 });
  g.circle(0, 0, radius * 0.84).stroke({ width: 1.0, color: secInt, alpha: 0.56 });
  container.addChild(g);

  return {
    container,
    update(ct, { outerSpeed = 0.6 } = {}) {
      container.rotation = (ct / 1000) * outerSpeed;
    },
  };
}

function isVfxVisibleToViewer(vfx, curTokens, map, session) {
  if (!session || session.mode === 'gm' || !map) return true;

  const casterTok = curTokens.find((t) => t.id === vfx.casterId) || null;
  if (casterTok?.role === 'hero') return true;

  const targetTokens = (vfx.targets || [])
    .map((t) => curTokens.find((tok) => tok.id === t.tokenId))
    .filter(Boolean);
  if (targetTokens.some((tok) => tok.role === 'hero')) return true;

  const fogEnabled = Boolean(map.fogEnabled);
  const fogTiles = map.fogTiles || [];
  const visionMode = map.visionMode || 'manual';

  let visibleKeys = null;
  if (visionMode === 'dynamic') {
    const myCharId = session.character?.blueprint?.id || '';
    const myNameTh = session.character?.blueprint?.nameTh || '';
    const myHero = curTokens.find(
      (t) =>
        (myCharId && t.characterId === myCharId) ||
        (myNameTh && t.name === myNameTh)
    );
    const viewers =
      myHero && (myHero.hp ?? 0) > 0
        ? [myHero]
        : curTokens.filter((t) => t.role === 'hero' && (t.hp ?? 0) > 0);
    visibleKeys = computeSceneVisibility(map, curTokens, viewers).visibleKeys;
  }

  const isCellVisible = (col, row) => {
    const c = Math.round(Number(col));
    const r = Math.round(Number(row));
    if (!Number.isFinite(c) || !Number.isFinite(r)) return false;
    if (fogEnabled && fogTiles.length > 0 && isTileFogged(fogEnabled, fogTiles, c, r)) {
      return false;
    }
    if (visionMode === 'dynamic' && visibleKeys && !visibleKeys.has(tileKey(c, r))) {
      return false;
    }
    return true;
  };

  if (casterTok && getTokenOccupiedTiles(casterTok).some((cell) => isCellVisible(cell.col, cell.row))) {
    return true;
  }
  if (vfx.origin && isCellVisible(vfx.origin.col, vfx.origin.row)) {
    return true;
  }
  if (vfx.center && isCellVisible(vfx.center.col, vfx.center.row)) {
    return true;
  }
  for (const tok of targetTokens) {
    if (getTokenOccupiedTiles(tok).some((cell) => isCellVisible(cell.col, cell.row))) {
      return true;
    }
  }
  for (const p of vfx.path || []) {
    if (isCellVisible(p.col, p.row)) return true;
  }

  return false;
}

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

function createPixiSkillInstance(vfx, curTokens, tileSize) {
  const tl = getVfxTimeline(vfx);
  if (!tl.hasSkillVfx) return null;

  const style = tl.style;
  const isBurst = tl.isBurst;
  const isCrit = tl.outcome === 'crit';
  const isFumble = tl.outcome === 'fumble';
  const isMissed = Boolean(vfx.missed) && !isFumble;
  const color =
    style === 'wrath_of_the_ancient_tree'
      ? '#C084FC'
      : vfx.color || '#F2C679';

  const castStart = tl.castStartMs;
  const launchDelay = tl.launchMs;

  const casterTok = curTokens.find((t) => t.id === vfx.casterId) || null;
  const casterSpan = getTokenSpan(casterTok);
  const isElysia = ELYSIA_STYLES.has(style) || casterTok?.characterId === 'elysia';
  const usePlainFootRing = PLAIN_FOOT_RING_STYLES.has(style);
  const sigilVariant = resolveSigilVariant(style, casterTok?.characterId || '');
  const isMeleePredator = sigilVariant === 'monster_melee' || String(style || '').startsWith('monster_phys_');

  const origin = vfx.origin
    ? getTokenCenterPx({ col: vfx.origin.col, row: vfx.origin.row, size: casterSpan }, tileSize)
    : casterTok
      ? getTokenCenterPx(casterTok, tileSize)
      : null;

  let pathPts = (vfx.path || []).map((p) => {
    const targetTok = p.tokenId ? curTokens.find((tok) => tok.id === p.tokenId) : null;
    const span = getTokenSpan(targetTok);
    return getTokenCenterPx({ col: p.col, row: p.row, size: span }, tileSize);
  });

  if (pathPts.length === 0 && (vfx.targets || []).length > 0) {
    pathPts = vfx.targets
      .map((t) => curTokens.find((tok) => tok.id === t.tokenId))
      .filter(Boolean)
      .map((tok) => getTokenCenterPx(tok, tileSize));
  }

  const shape = vfx.shape || '';
  const isSelfShape = shape === 'self' || shape === 'self_aura';
  const isTokenTargetShape = shape === 'single' || shape === 'chain' || !shape;

  const center = isSelfShape && origin
    ? origin
    : isTokenTargetShape && pathPts.length > 0
      ? pathPts[0]
      : vfx.center
        ? gridToCenterPx(vfx.center.col, vfx.center.row, tileSize)
        : pathPts[0] || origin;

  const dest =
    shape === 'line' && vfx.dest
      ? gridToCenterPx(vfx.dest.col, vfx.dest.row, tileSize)
      : shape === 'tile' && vfx.dest
        ? getTokenCenterPx({ col: vfx.dest.col, row: vfx.dest.row, size: casterSpan }, tileSize)
        : isTokenTargetShape && pathPts.length > 0
          ? pathPts[0]
          : vfx.dest
            ? gridToCenterPx(vfx.dest.col, vfx.dest.row, tileSize)
            : center || origin;

  if (!center && !origin) return null;

  const fxOrigin = origin || center;
  const fxDest = dest || fxOrigin;
  const baseCenter = center || origin;
  const baseHitPoints = pathPts.length > 0 ? pathPts : [baseCenter];

  const missSide = Math.random() < 0.5 ? 1 : -1;
  const shouldDeflect =
    isMissed && (shape === 'single' || shape === 'chain' || !shape);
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

  // ==================== เฟส 3: วงแหวนชาร์จใต้เท้า ====================
  let castSkyBackdrop = null;
  let castSigil = null;
  let focusRingG = null;
  let releaseWave = null;
  let releaseWave2 = null;
  let releaseBlade = null;
  let castColumn = null;
  let coreGlow = null;
  let chargeOrbG = null;
  const gatherMotes = [];

  const bossCastScale = casterSpan === 2 ? 1.5 : 1;
  const castRadius =
    (isBurst ? 78 : isCrit ? 60 : isMeleePredator ? 40 : isElysia ? 54 : 48) * bossCastScale;
  const pal = resolveChargePalette(sigilVariant, style, color, isCrit, isFumble);

  if (launchDelay > castStart && fxOrigin) {
    if (isElysia && !isFumble) {
      castSkyBackdrop = new Graphics();
      castSkyBackdrop.position.set(fxOrigin.x, fxOrigin.y);
      castSkyBackdrop.blendMode = 'normal';
      castGroup.addChild(castSkyBackdrop);
    }

    castSigil = usePlainFootRing
      ? createSimpleGroundRingSigil(fxOrigin.x, fxOrigin.y, castRadius * 0.82, {
          primaryHex: pal.primary,
          secondaryHex: pal.secondary,
        })
      : createPixiCharacterSigil(sigilVariant, fxOrigin.x, fxOrigin.y, castRadius, {
          primaryHex: pal.primary,
          secondaryHex: pal.secondary,
          tertiaryHex: pal.tertiary,
          intense: isBurst || isCrit || isElysia,
        });
    castGroup.addChild(castSigil.container);

    if (!isMeleePredator) {
      focusRingG = new Graphics();
      focusRingG.position.set(fxOrigin.x, fxOrigin.y);
      focusRingG.blendMode = 'add';
      castGroup.addChild(focusRingG);

      releaseWave = new Sprite(getShockwaveTexture(isFumble ? '#EF4444' : pal.secondary));
      releaseWave.anchor.set(0.5);
      releaseWave.position.set(fxOrigin.x, fxOrigin.y);
      releaseWave.alpha = 0;
      releaseWave.blendMode = 'add';
      castGroup.addChild(releaseWave);

      if ((sigilVariant === 'demian' || isElysia) && !isFumble) {
        releaseWave2 = new Sprite(
          getShockwaveTexture(isElysia ? '#A855F7' : pal.primary)
        );
        releaseWave2.anchor.set(0.5);
        releaseWave2.position.set(fxOrigin.x, fxOrigin.y);
        releaseWave2.alpha = 0;
        releaseWave2.blendMode = 'add';
        castGroup.addChild(releaseWave2);
      }

      if (sigilVariant === 'maple' && !isFumble) {
        releaseBlade = new Sprite(getCrescentTexture(pal.primary, '#FFFFFF', 210));
        releaseBlade.anchor.set(0.5);
        releaseBlade.position.set(fxOrigin.x, fxOrigin.y);
        releaseBlade.alpha = 0;
        releaseBlade.blendMode = 'add';
        castGroup.addChild(releaseBlade);
      }

      if (!usePlainFootRing) {
        castColumn = new Sprite(getBeamPillarTexture(isElysia ? '#38BDF8' : pal.primary));
        castColumn.anchor.set(0.5, 1);
        castColumn.position.set(fxOrigin.x, fxOrigin.y + 18);
        castColumn.width = (isBurst ? 72 : 42) * bossCastScale;
        castColumn.height = (isBurst ? 195 : 124) * bossCastScale;
        castColumn.alpha = 0;
        castColumn.blendMode = 'add';
        castGroup.addChild(castColumn);

        coreGlow = new Sprite(getGlowTexture(pal.primary));
        coreGlow.anchor.set(0.5);
        coreGlow.position.set(fxOrigin.x, fxOrigin.y);
        const cgSize = (isBurst ? 156 : 100) * bossCastScale;
        coreGlow.width = cgSize;
        coreGlow.height = cgSize;
        coreGlow.alpha = 0;
        coreGlow.blendMode = 'add';
        castGroup.addChild(coreGlow);

        chargeOrbG = new Graphics();
        chargeOrbG.position.set(fxOrigin.x, fxOrigin.y);
        chargeOrbG.blendMode = 'add';
        castGroup.addChild(chargeOrbG);
      }

      const moteCount = usePlainFootRing
        ? 6
        : isElysia
          ? isBurst
            ? 28
            : 20
          : isBurst
            ? 20
            : isCrit
              ? 15
              : 12;
      const rainbow = ['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC'];
      for (let i = 0; i < moteCount; i++) {
        const mHex = isElysia && !isFumble
          ? ELYSIA_STAR_PALETTE[i % ELYSIA_STAR_PALETTE.length]
          : isCrit
            ? rainbow[i % rainbow.length]
            : i % 3 === 0
              ? pal.primary
              : i % 3 === 1
                ? pal.secondary
                : pal.tertiary;

        let tex = getStarTexture(mHex);
        const sz = isBurst ? rand(18, 32) : isElysia ? rand(14, 26) : rand(13, 22);
        let w = sz;
        let h = sz;

        if (sigilVariant === 'nadia') {
          tex = getPetalTexture(mHex, '#FFFBEB');
          w = sz * 1.25;
          h = sz * 0.72;
        } else if (sigilVariant === 'maple') {
          tex = getShardTexture(mHex, '#FFFFFF');
          w = sz * 1.15;
          h = sz * 0.7;
        } else if (sigilVariant === 'monster_ranged') {
          tex = getGlowTexture(mHex);
        }

        const mSp = new Sprite(tex);
        mSp.anchor.set(0.5);
        mSp.width = w;
        mSp.height = h;
        mSp.alpha = 0;
        mSp.blendMode = 'add';
        castGroup.addChild(mSp);
        gatherMotes.push({
          node: mSp,
          ang: (i / moteCount) * Math.PI * 2 + rand(-0.2, 0.2),
          startDist: rand(castRadius * 1.25, castRadius * 2.25),
          spin: rand(2.6, 5.2),
        });
      }
    }
  }

  // ==================== เฟส 4: เอฟเฟกต์หลักทุกตัวละครบน GPU ====================
  const fx = createPixiVfxBuilder(mainGroup);
  const suppressFailedBeam = style === 'monster_magic_mega_beam' && isMissed;
  if (isFumble || suppressFailedBeam) {
    runPixiFumbleFizzle(fx, { fxOrigin });
  } else {
    const handler = PIXI_VFX_REGISTRY[style] || runPixiFallbackVfx;
    handler(fx, { fxOrigin, fxDest, fxCenter, hitPoints, areaR, ts: tileSize, color, data: vfx });

    if (sigilVariant === 'nadia') {
      fx.spawnParticles(fxOrigin.x, fxOrigin.y, 12, [pal.primary, pal.secondary, pal.tertiary], {
        kind: 'petal',
        speedMin: 55,
        speedMax: 155,
        sizeMin: 14,
        sizeMax: 24,
      });
    }

    if (isElysia) {
      fx.spawnParticles(fxOrigin.x, fxOrigin.y, isBurst ? 26 : 16, ELYSIA_STAR_PALETTE, {
        kind: 'star',
        speedMin: 60,
        speedMax: 195,
        sizeMin: 14,
        sizeMax: 28,
      });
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

      if (launchDelay > castStart && castSigil) {
        const castEnd = launchDelay + (isMeleePredator ? 160 : 380);
        if (t >= castStart && t <= castEnd) {
          castGroup.visible = true;
          const ct = t - castStart;
          const chargeSpan = Math.max(1, launchDelay - castStart);
          const chargeP = Math.min(1, ct / chargeSpan);
          const isReleasing = t >= launchDelay;
          const relSpan = isMeleePredator ? 160 : 380;
          const relP = isReleasing ? Math.min(1, (t - launchDelay) / relSpan) : 0;

          if (isMeleePredator) {
            castSigil.container.position.set(
              fxOrigin.x + (isFumble && chargeP > 0.55 ? Math.sin(ct * 0.12) * 4 : 0),
              fxOrigin.y
            );
            castSigil.container.alpha = !isReleasing
              ? Math.min(1, ct / 70)
              : Math.max(0, 1 - relP);
            castSigil.update(ct, { chargeRatio: chargeP });
          } else {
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
              outerSpeed: isBurst ? 1.55 : 1.1,
              midSpeed: isBurst ? -2.1 : -1.55,
              arcInterval: isBurst ? 55 : 70,
              chargeRatio: chargeP,
            });

            const fadeA = !isReleasing ? Math.min(1, ct / 110) : Math.max(0, 1 - relP);
            castSigil.container.alpha = fadeA * 0.96;

            if (castSkyBackdrop) {
              castSkyBackdrop.clear();
              const skyR = castRadius * sigilScale * 1.28;
              castSkyBackdrop
                .circle(0, 0, skyR)
                .fill({ color: 0x060a1c, alpha: fadeA * 0.82 });
              castSkyBackdrop
                .circle(0, 0, skyR * 0.84)
                .fill({ color: 0x1d2a43, alpha: fadeA * 0.45 });
              castSkyBackdrop.circle(0, 0, skyR).stroke({
                width: 2.2,
                color: hexToInt('#A855F7'),
                alpha: fadeA * 0.55,
              });
            }

            if (focusRingG) {
              focusRingG.clear();
              if (!isReleasing) {
                const ringR = Math.max(4, castRadius * (1.72 - easeOutCubic(chargeP) * 1.24));
                focusRingG.circle(0, 0, ringR).stroke({
                  width: usePlainFootRing ? 1.6 : isBurst ? 3.8 : 2.6,
                  color: hexToInt(pal.secondary),
                  alpha: Math.sin(chargeP * Math.PI) * (usePlainFootRing ? 0.65 : 0.92),
                });
                if (isElysia) {
                  focusRingG.circle(0, 0, ringR * 0.84).stroke({
                    width: 2,
                    color: hexToInt('#38BDF8'),
                    alpha: Math.sin(chargeP * Math.PI) * 0.78,
                  });
                }
              }
            }

            if (releaseWave) {
              if (isReleasing) {
                const maxSz = (isBurst ? 154 : 102) * 2.3 * bossCastScale;
                const sz = 28 + easeOutExpo(relP) * maxSz;
                releaseWave.width = sz;
                releaseWave.height = sz;
                releaseWave.alpha = Math.pow(1 - relP, 1.35) * (usePlainFootRing ? 0.52 : 0.96);
              } else {
                releaseWave.alpha = 0;
              }
            }

            if (releaseWave2) {
              if (isReleasing && relP > 0.1) {
                const p2 = Math.min(1, (relP - 0.1) / 0.9);
                const maxSz = (isBurst ? 138 : 92) * 2.25 * bossCastScale;
                const sz = 22 + easeOutExpo(p2) * maxSz;
                releaseWave2.width = sz;
                releaseWave2.height = sz;
                releaseWave2.alpha = Math.pow(1 - p2, 1.35) * 0.88;
              } else {
                releaseWave2.alpha = 0;
              }
            }

            if (releaseBlade) {
              if (isReleasing) {
                const maxSz = (isBurst ? 138 : 94) * 2.1 * bossCastScale;
                const sz = 40 + easeOutExpo(relP) * maxSz;
                releaseBlade.width = sz;
                releaseBlade.height = sz;
                releaseBlade.rotation = relP * 4.4;
                releaseBlade.alpha = Math.pow(1 - relP, 1.45) * 0.92;
              } else {
                releaseBlade.alpha = 0;
              }
            }

            if (castColumn) {
              castColumn.alpha = !isReleasing
                ? Math.pow(chargeP, 1.25) * 0.8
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
                chargeOrbG
                  .circle(0, 0, orbR)
                  .fill({ color: isFumble ? 0x94a3b8 : 0xffffff, alpha: orbA });
                chargeOrbG.circle(0, 0, orbR + 2.5).stroke({
                  width: 2.6,
                  color: hexToInt(pal.primary),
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
              gm.node.alpha = !isReleasing ? Math.sin(chargeP * Math.PI) * 0.98 : 0;
            }
          }
        } else if (t > castEnd) {
          castGroup.visible = false;
        }
      }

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
  const lastWidthRef = useRef(typeof window !== 'undefined' ? window.innerWidth : 0);

  const [appReady, setAppReady] = useState(false);

  const vfxList = useMapStore((s) => s.vfxList);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    let destroyed = false;
    let initialized = false;
    const app = new Application();

    const getViewportSize = () => ({
      width: Math.round(window.innerWidth),
      height: Math.round(window.innerHeight),
    });

    const handleResize = () => {
      if (!initialized || destroyed) return;
      const activeTag = document.activeElement?.tagName;
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      const { width, height } = getViewportSize();
      if (isTyping && Math.abs(width - lastWidthRef.current) < 4) {
        return;
      }
      lastWidthRef.current = width;
      app.renderer.resize(width, height);
    };

    (async () => {
      const { width, height } = getViewportSize();
      lastWidthRef.current = width;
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

      app.ticker.add((ticker) => {
        const activeMap = activeMapRef.current;
        if (activeMap.size === 0) {
          app.renderer.render(app.stage);
          app.ticker.stop();
          return;
        }

        const stage = stageRef?.current;
        if (stage) {
          const sx = stage.scaleX() || 1;
          const sy = stage.scaleY() || 1;
          const layers = stage.getLayers?.();
          const shakeLayer = layers?.[2] || layers?.[0];
          const ox = shakeLayer ? shakeLayer.offsetX() || 0 : 0;
          const oy = shakeLayer ? shakeLayer.offsetY() || 0 : 0;

          world.scale.set(sx, sy);
          world.position.set(stage.x() - ox * sx, stage.y() - oy * sy);
        }

        const dtMs = Math.min(50, ticker.deltaMS || 16.67);

        for (const [id, inst] of activeMap.entries()) {
          const isDone = inst.update(dtMs);
          if (isDone) {
            world.removeChild(inst.wrapper);
            inst.wrapper.destroy({ children: true, texture: false, textureSource: false });
            activeMap.delete(id);
          }
        }

        if (activeMap.size === 0) {
          app.renderer.render(app.stage);
          app.ticker.stop();
        }
      });

      app.renderer.render(app.stage);
      app.ticker.stop();

      window.addEventListener('resize', handleResize);
      window.addEventListener('orientationchange', handleResize);
      setAppReady(true);
    })();

    return () => {
      destroyed = true;
      setAppReady(false);
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);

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

  useEffect(() => {
    const world = worldRef.current;
    const app = appRef.current;
    if (!appReady || !world || !app) return;

    const currentIds = new Set(vfxList.map((v) => v.id));
    const mapState = useMapStore.getState();
    const session = useAuthStore.getState().session;
    const displayTokens = applyVfxOverrides(mapState.tokens, mapState.vfxOverrides);

    let spawnedAny = false;
    for (const vfx of vfxList) {
      if (seenIdsRef.current.has(vfx.id)) continue;
      seenIdsRef.current.add(vfx.id);

      const tl = getVfxTimeline(vfx);
      if (!tl.hasSkillVfx) continue;

      if (!isVfxVisibleToViewer(vfx, displayTokens, mapState.map, session)) {
        continue;
      }

      const inst = createPixiSkillInstance(vfx, displayTokens, BOARD_CONFIG.TILE_SIZE);
      if (inst) {
        world.addChild(inst.wrapper);
        activeMapRef.current.set(vfx.id, inst);
        spawnedAny = true;
      }
    }

    let removedAny = false;
    for (const [id, inst] of activeMapRef.current.entries()) {
      if (!currentIds.has(id)) {
        world.removeChild(inst.wrapper);
        inst.wrapper.destroy({ children: true, texture: false, textureSource: false });
        activeMapRef.current.delete(id);
        removedAny = true;
      }
    }

    for (const seenId of seenIdsRef.current) {
      if (!currentIds.has(seenId)) {
        seenIdsRef.current.delete(seenId);
      }
    }

    if (activeMapRef.current.size > 0) {
      if (spawnedAny && !app.ticker.started) {
        app.ticker.start();
      }
    } else if (removedAny) {
      app.renderer.render(app.stage);
      if (app.ticker.started) {
        app.ticker.stop();
      }
    }
  }, [vfxList, appReady]);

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