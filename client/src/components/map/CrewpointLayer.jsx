import { memo, useEffect, useMemo, useRef } from 'react';
import { Group, Layer } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import {
  getCrewpointPlayerProgress,
  getCrewpointSparkleScaleFactor,
} from '@shared/crewpoints.js';

// ==================== Pre-baked Offscreen Sprites (คำนวณแสงฟุ้งครั้งเดียวตอนโหลด — 0 shadowBlur ตอนรัน) ====================
let CACHED_SPRITES = null;

function drawFourPointStar(ctx, cx, cy, outerR, innerR) {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 4 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

function getSparkleSprites() {
  if (CACHED_SPRITES) return CACHED_SPRITES;
  if (typeof document === 'undefined') return null;

  // 1. ดาว 4 แฉกหลักสีขาว + รัศมีแสงนุ่ม + แกนกลางสว่าง (128x128)
  const mainCanvas = document.createElement('canvas');
  mainCanvas.width = 128;
  mainCanvas.height = 128;
  const mctx = mainCanvas.getContext('2d');
  if (mctx) {
    const grad = mctx.createRadialGradient(64, 64, 2, 64, 64, 58);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    grad.addColorStop(0.28, 'rgba(248, 250, 252, 0.42)');
    grad.addColorStop(0.62, 'rgba(241, 245, 249, 0.14)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    mctx.fillStyle = grad;
    mctx.fillRect(0, 0, 128, 128);

    mctx.save();
    mctx.shadowColor = '#FFFFFF';
    mctx.shadowBlur = 16;
    mctx.fillStyle = '#FFFFFF';
    drawFourPointStar(mctx, 64, 64, 38, 7.5);
    mctx.fill();

    mctx.beginPath();
    mctx.arc(64, 64, 6.5, 0, Math.PI * 2);
    mctx.fillStyle = '#FFFFFF';
    mctx.fill();
    mctx.restore();
  }

  // 2. ดาว 4 แฉกรองเอียง 45 องศา (64x64)
  const subCanvas = document.createElement('canvas');
  subCanvas.width = 64;
  subCanvas.height = 64;
  const sctx = subCanvas.getContext('2d');
  if (sctx) {
    sctx.save();
    sctx.translate(32, 32);
    sctx.rotate(Math.PI / 4);
    sctx.shadowColor = '#FFFFFF';
    sctx.shadowBlur = 8;
    sctx.fillStyle = '#F8FAFC';
    drawFourPointStar(sctx, 0, 0, 22, 4.4);
    sctx.fill();
    sctx.restore();
  }

  // 3. วงแหวนแสงสีขาวขอบฟุ้ง (128x128 — ใช้ขยายด้วย scaleX/Y แทนการวาด Vector ใหม่)
  const ringCanvas = document.createElement('canvas');
  ringCanvas.width = 128;
  ringCanvas.height = 128;
  const rctx = ringCanvas.getContext('2d');
  if (rctx) {
    rctx.save();
    rctx.shadowColor = '#FFFFFF';
    rctx.shadowBlur = 10;
    rctx.strokeStyle = '#FFFFFF';
    rctx.lineWidth = 2.6;
    rctx.beginPath();
    rctx.arc(64, 64, 46, 0, Math.PI * 2);
    rctx.stroke();
    rctx.restore();
  }

  // 4. ละอองประกายสีขาวขนาดเล็ก (32x32)
  const moteCanvas = document.createElement('canvas');
  moteCanvas.width = 32;
  moteCanvas.height = 32;
  const mtctx = moteCanvas.getContext('2d');
  if (mtctx) {
    mtctx.save();
    mtctx.shadowColor = '#FFFFFF';
    mtctx.shadowBlur = 5;
    mtctx.fillStyle = '#FFFFFF';
    drawFourPointStar(mtctx, 16, 16, 10, 2.2);
    mtctx.fill();
    mtctx.restore();
  }

  CACHED_SPRITES = {
    main: mainCanvas,
    sub: subCanvas,
    ring: ringCanvas,
    mote: moteCanvas,
  };
  return CACHED_SPRITES;
}

function SingleSparkleNode({
  cp,
  tileSize,
  cols,
  rows,
  isGM,
  actorKey,
  interactive,
  onSelect,
  onMove,
  animRegistryRef,
}) {
  const groupRef = useRef(null);
  const fxRef = useRef(null);
  const hoveredRef = useRef(false);

  const center = gridToCenterPx(cp.col, cp.row, tileSize);
  const scaleFactor = getCrewpointSparkleScaleFactor(cp.sparkleScale || 'md');
  const progress = getCrewpointPlayerProgress(cp, actorKey);
  const isHidden = !cp.visible;
  const isDimmed = !isGM && progress.allDone;
  const rangeFt = Number(cp.interactionRangeFt || 0);

  useEffect(() => {
    const root = fxRef.current;
    const sprites = getSparkleSprites();
    if (!root || !sprites) return undefined;

    root.destroyChildren();
    hoveredRef.current = false;

    const baseR = Math.max(15, tileSize * 0.33);
    const r = baseR * scaleFactor;
    const starSize = r * 2.4;
    const subSize = r * 1.45;
    const ringSize = r * 2.55;
    const moteBaseSize = Math.max(10, 12 * scaleFactor);

    const starHolder = new Konva.Group({ listening: false });

    // 1. วงแหวนชีพจร (ใช้ Image sprite แทน Vector Circle)
    const pulseRing = isHidden
      ? new Konva.Circle({
          radius: r * 0.72,
          stroke: '#CBD5E1',
          strokeWidth: 1.4,
          dash: [5, 5],
          opacity: 0.55,
          listening: false,
          perfectDrawEnabled: false,
          shadowForStrokeEnabled: false,
        })
      : new Konva.Image({
          image: sprites.ring,
          width: ringSize,
          height: ringSize,
          offsetX: ringSize / 2,
          offsetY: ringSize / 2,
          opacity: isDimmed ? 0.25 : 0.72,
          listening: false,
          perfectDrawEnabled: false,
        });

    // 2. วงแหวนเรืองแสงตอน Hover (ซ่อนไว้เมื่อไม่ได้ชี้)
    const hoverRing = new Konva.Image({
      image: sprites.ring,
      width: ringSize * 1.05,
      height: ringSize * 1.05,
      offsetX: (ringSize * 1.05) / 2,
      offsetY: (ringSize * 1.05) / 2,
      opacity: 0,
      visible: false,
      listening: false,
      perfectDrawEnabled: false,
    });

    // 3. ดาว 4 แฉกรอง (Sprite)
    const subStar = new Konva.Image({
      image: sprites.sub,
      width: subSize,
      height: subSize,
      offsetX: subSize / 2,
      offsetY: subSize / 2,
      opacity: isHidden ? 0.35 : isDimmed ? 0.32 : 0.88,
      listening: false,
      perfectDrawEnabled: false,
    });

    // 4. ดาว 4 แฉกหลัก + รัศมีแสงขาว (Sprite — zero runtime shadowBlur)
    const mainStar = new Konva.Image({
      image: sprites.main,
      width: starSize,
      height: starSize,
      offsetX: starSize / 2,
      offsetY: starSize / 2,
      opacity: isHidden ? 0.52 : isDimmed ? 0.5 : 0.98,
      listening: false,
      perfectDrawEnabled: false,
    });

    // 5. ละอองประกายสีขาว 3 จุด (ลดจาก 4 เหลือ 3 แต่ใช้ Sprite เบาๆ ดูโปร่งสวยและเร็วกว่า)
    const motes = [];
    for (let i = 0; i < 3; i++) {
      const mSize = moteBaseSize * (i === 0 ? 1.05 : 0.82);
      const m = new Konva.Image({
        image: sprites.mote,
        width: mSize,
        height: mSize,
        offsetX: mSize / 2,
        offsetY: mSize / 2,
        opacity: 0.78,
        listening: false,
        perfectDrawEnabled: false,
      });
      starHolder.add(m);
      motes.push({
        node: m,
        phase: (i / 3) * Math.PI * 2,
        orbit: r * (0.68 + (i % 2) * 0.2),
        speed: i % 2 === 0 ? 1.45 : -1.15,
      });
    }

    starHolder.add(pulseRing, hoverRing, subStar, mainStar);

    // 6. Tooltip ลอยเหนือจุด (ปิด visible เมื่อไม่ได้ชี้ — ไม่กินแรงวาด Text ในเฟรมปกติ)
    const tooltipStr = isGM
      ? `${isHidden ? '🙈 ซ่อนอยู่ · ' : '✦ '}${cp.title}${rangeFt > 0 ? ` · ระยะ ${rangeFt} ช่อง` : ''}`
      : rangeFt > 0
        ? `✦ คลิกเพื่อสำรวจ · ระยะ ${rangeFt} ช่อง`
        : '✦ คลิกเพื่อสำรวจ';

    const tooltipGroup = new Konva.Group({
      x: 0,
      y: -r * 1.12,
      opacity: 0,
      visible: false,
      listening: false,
    });

    const tooltipText = new Konva.Text({
      text: tooltipStr,
      fontSize: 11,
      fontStyle: 'bold',
      fontFamily: 'Noto Sans Thai',
      fill: '#FFFFFF',
      listening: false,
      perfectDrawEnabled: false,
    });
    const tw = Math.max(106, tooltipText.width() + 20);
    const th = 24;
    tooltipText.position({ x: -tw / 2, y: -th + 6 });
    tooltipText.width(tw);
    tooltipText.align('center');

    const tooltipBg = new Konva.Rect({
      x: -tw / 2,
      y: -th,
      width: tw,
      height: th,
      cornerRadius: 12,
      fill: 'rgba(13, 19, 34, 0.9)',
      stroke: 'rgba(255, 255, 255, 0.62)',
      strokeWidth: 1.2,
      listening: false,
      perfectDrawEnabled: false,
      shadowForStrokeEnabled: false,
    });
    tooltipGroup.add(tooltipBg, tooltipText);

    // 7. ฮิตบ็อกซ์โปร่งใสตัวเดียวที่รับอีเวนต์คลิก/ชี้เมาส์
    const hitCircle = new Konva.Circle({
      radius: Math.max(22, r * 1.15),
      fill: 'rgba(255, 255, 255, 0.001)',
      perfectDrawEnabled: false,
    });

    root.add(starHolder, tooltipGroup, hitCircle);

    // ป้ายชื่อเล็กเฉพาะฝั่ง GM
    if (isGM) {
      const label = new Konva.Text({
        text: `${isHidden ? '🙈 ' : '✦ '}${cp.title}`,
        x: -74,
        y: r * 0.92,
        width: 148,
        align: 'center',
        fontSize: 10.5,
        fontStyle: 'bold',
        fontFamily: 'Noto Sans Thai',
        fill: isHidden ? '#CBD5E1' : '#FFFFFF',
        stroke: '#05070E',
        strokeWidth: 3,
        fillAfterStrokeEnabled: true,
        listening: false,
        perfectDrawEnabled: false,
        shadowForStrokeEnabled: false,
      });
      root.add(label);
    }

    // ลงทะเบียนเข้า Master Loop กลางตัวเดียว
    let hoverLerp = 0;
    const baseSpd = isDimmed || isHidden ? 0.48 : 1;
    const phaseOffset = (Math.abs(cp.col * 7 + cp.row * 13) % 10) * 0.62;

    const entry = {
      needsHighFps: () => hoveredRef.current || hoverLerp > 0.015,
      update: (sec, dt) => {
        const targetHover = hoveredRef.current ? 1 : 0;
        if (Math.abs(targetHover - hoverLerp) > 0.005) {
          hoverLerp += (targetHover - hoverLerp) * Math.min(1, dt * 12);
          if (Math.abs(targetHover - hoverLerp) <= 0.005) hoverLerp = targetHover;
        }

        const holderScale = 1 + hoverLerp * 0.24;
        starHolder.scaleX(holderScale);
        starHolder.scaleY(holderScale);

        if (hoverLerp > 0.02) {
          if (!hoverRing.visible()) hoverRing.visible(true);
          hoverRing.opacity(hoverLerp * 0.85);
          const hrScale = 0.85 + hoverLerp * 0.16 + Math.sin(sec * 5) * 0.03;
          hoverRing.scaleX(hrScale);
          hoverRing.scaleY(hrScale);

          if (!tooltipGroup.visible()) tooltipGroup.visible(true);
          tooltipGroup.opacity(hoverLerp);
          tooltipGroup.y(-r * 1.12 - hoverLerp * 8);
        } else {
          if (hoverRing.visible()) hoverRing.visible(false);
          if (tooltipGroup.visible()) tooltipGroup.visible(false);
        }

        const tSec = sec + phaseOffset;
        const twinkle = 0.88 + Math.sin(tSec * 3.6 * baseSpd) * 0.14;
        mainStar.scaleX(twinkle);
        mainStar.scaleY(twinkle);
        mainStar.rotation(Math.sin(tSec * 1.3 * baseSpd) * 12);

        const subScale = 0.8 + Math.cos(tSec * 4.2 * baseSpd) * 0.18;
        subStar.scaleX(subScale);
        subStar.scaleY(subScale);
        subStar.rotation(-tSec * 22 * baseSpd);

        if (!isHidden) {
          const p = (tSec * 0.68 * baseSpd) % 1;
          const pScale = 0.35 + p * 0.8;
          pulseRing.scaleX(pScale);
          pulseRing.scaleY(pScale);
          pulseRing.opacity((1 - p) * (isDimmed ? 0.3 : 0.68));
        } else {
          pulseRing.rotation(tSec * 16);
        }

        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          const a = tSec * m.speed * baseSpd + m.phase;
          m.node.x(Math.cos(a) * m.orbit);
          m.node.y(Math.sin(a) * m.orbit - Math.sin(tSec * 2.4 + m.phase) * 2.6);
          const mo = (Math.sin(tSec * 4.8 * baseSpd + m.phase) + 1) * 0.5;
          m.node.opacity(
            (isHidden ? 0.2 : isDimmed ? 0.22 : 0.36) + mo * (isHidden ? 0.24 : 0.56)
          );
        }
      },
    };

    const registry = animRegistryRef.current;
    registry.set(cp.id, entry);

    // วาดเฟรมแรกทันทีไม่ให้ค้างรอ
    entry.update(performance.now() / 1000, 0.016);
    root.getLayer()?.batchDraw();

    return () => {
      registry.delete(cp.id);
      root.destroyChildren();
    };
  }, [cp.id, cp.title, cp.col, cp.row, scaleFactor, rangeFt, isHidden, isDimmed, isGM, tileSize, animRegistryRef]);

  return (
    <Group
      ref={groupRef}
      x={center.x}
      y={center.y}
      draggable={Boolean(isGM && interactive)}
      listening={Boolean(interactive)}
      onMouseEnter={(e) => {
        if (!interactive) return;
        hoveredRef.current = true;
        const container = e.target.getStage()?.container();
        if (container) container.style.cursor = 'pointer';
      }}
      onMouseLeave={(e) => {
        hoveredRef.current = false;
        const container = e.target.getStage()?.container();
        if (container) container.style.cursor = '';
      }}
      onClick={(e) => {
        e.cancelBubble = true;
        onSelect?.(cp);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect?.(cp);
      }}
      onDragEnd={(e) => {
        if (!isGM) return;
        e.cancelBubble = true;
        const node = e.target;
        const nextCol = Math.max(0, Math.min(cols - 1, Math.floor(node.x() / tileSize)));
        const nextRow = Math.max(0, Math.min(rows - 1, Math.floor(node.y() / tileSize)));
        const snapped = gridToCenterPx(nextCol, nextRow, tileSize);
        node.position(snapped);
        if (nextCol !== Math.round(cp.col) || nextRow !== Math.round(cp.row)) {
          onMove?.(cp.id, nextCol, nextRow);
        }
      }}
    >
      <Group ref={fxRef} />
    </Group>
  );
}

function CrewpointLayer({
  crewpoints = [],
  tileSize = 64,
  cols = 20,
  rows = 14,
  isGM = false,
  actorKey = '',
  interactive = true,
  onSelect,
  onMove,
}) {
  const layerRef = useRef(null);
  const animRegistryRef = useRef(new Map());

  const visibleList = useMemo(() => {
    if (!Array.isArray(crewpoints)) return [];
    return isGM ? crewpoints : crewpoints.filter((cp) => cp.visible);
  }, [crewpoints, isGM]);

  // Master Animation Loop ตัวเดียวสำหรับทุก Crewpoint บน Layer แยกอิสระ
  useEffect(() => {
    const layer = layerRef.current;
    if (!layer || visibleList.length === 0) return undefined;

    let lastStepAt = 0;
    let modalCheckAt = 0;
    let modalOpenCached = false;

    const anim = new Konva.Animation((frame) => {
      if (!frame) return false;
      if (typeof document !== 'undefined' && document.hidden) return false;

      const now = frame.time;
      // หยุดอัปเดตแอนิเมชันชั่วคราวเมื่อมี Modal/Studio เต็มจอเปิดทับอยู่ (เช็กทุก 250ms เพื่อไม่กินแรง DOM)
      if (now - modalCheckAt > 250) {
        modalCheckAt = now;
        modalOpenCached =
          typeof document !== 'undefined' &&
          Boolean(document.querySelector('[data-modal-layer="true"]'));
      }
      if (modalOpenCached) return false;

      const registry = animRegistryRef.current;
      if (registry.size === 0) return false;

      let highFps = false;
      for (const entry of registry.values()) {
        if (entry.needsHighFps()) {
          highFps = true;
          break;
        }
      }

      // ปกติคุมที่ ~30fps (33ms) เพื่อลดโหลด CPU ครึ่งหนึ่ง / ตอนชี้เมาส์ Hover ปลดเป็น 60fps เต็มสปีด
      const minInterval = highFps ? 0 : 33;
      const elapsed = now - lastStepAt;
      if (elapsed < minInterval) return false;

      lastStepAt = now;
      const sec = now / 1000;
      const dt = Math.min(0.06, Math.max(0.016, elapsed / 1000));

      for (const entry of registry.values()) {
        entry.update(sec, dt);
      }
      return true;
    }, layer);

    anim.start();
    return () => {
      anim.stop();
    };
  }, [visibleList.length]);

  if (visibleList.length === 0) return null;

  return (
    <Layer
      ref={layerRef}
      listening={Boolean(interactive)}
      hitGraphEnabled={Boolean(interactive)}
    >
      {visibleList.map((cp) => (
        <SingleSparkleNode
          key={cp.id}
          cp={cp}
          tileSize={tileSize}
          cols={cols}
          rows={rows}
          isGM={isGM}
          actorKey={actorKey}
          interactive={interactive}
          onSelect={onSelect}
          onMove={onMove}
          animRegistryRef={animRegistryRef}
        />
      ))}
    </Layer>
  );
}

export default memo(CrewpointLayer);
