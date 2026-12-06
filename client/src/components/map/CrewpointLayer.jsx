import { memo, useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import {
  getCrewpointPlayerProgress,
  getCrewpointSparkleScaleFactor,
} from '@shared/crewpoints.js';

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
    if (!root) return undefined;
    root.destroyChildren();
    hoveredRef.current = false;

    const layer = root.getLayer();
    const baseR = Math.max(15, tileSize * 0.33);
    const r = baseR * scaleFactor;

    // กลุ่มหลักของประกายแสงสีขาว (ขยายขนาดนุ่มๆ เมื่อเอาเมาส์ชี้)
    const starHolder = new Konva.Group({ listening: false });

    // 1. รัศมีแสงสีขาวบริสุทธิ์นุ่มๆ ด้านหลัง
    const outerHalo = new Konva.Circle({
      radius: r * 1.25,
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 1,
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientEndRadius: r * 1.25,
      fillRadialGradientColorStops: [
        0,
        'rgba(255, 255, 255, 0.95)',
        0.38,
        'rgba(241, 245, 249, 0.45)',
        1,
        'rgba(255, 255, 255, 0)',
      ],
      opacity: isHidden ? 0.24 : isDimmed ? 0.26 : 0.72,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 2. วงแหวนชีพจรแสงสีขาว (เส้นประเมื่อ GM ซ่อนไว้)
    const pulseRing = new Konva.Circle({
      radius: r * 0.72,
      stroke: isHidden ? '#CBD5E1' : '#FFFFFF',
      strokeWidth: isHidden ? 1.4 : 1.75,
      dash: isHidden ? [5, 5] : undefined,
      opacity: isHidden ? 0.55 : isDimmed ? 0.28 : 0.78,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 3. วงแหวนเรืองแสงตอนชี้เมาส์ (Hover Ring)
    const hoverRing = new Konva.Circle({
      radius: r * 1.02,
      stroke: '#FFFFFF',
      strokeWidth: 2.1,
      shadowColor: '#FFFFFF',
      shadowBlur: 14,
      shadowOpacity: 0.95,
      opacity: 0,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 4. จุดพอยต์แสงสีขาวใจกลาง (White Core Point)
    const corePoint = new Konva.Circle({
      radius: Math.max(2.6, r * 0.16),
      fill: '#FFFFFF',
      shadowColor: '#FFFFFF',
      shadowBlur: 12,
      shadowOpacity: 1,
      opacity: isHidden ? 0.6 : isDimmed ? 0.55 : 1,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 5. ดาว 4 แฉกหลักแสงสีขาววิบวับ
    const mainStar = new Konva.Star({
      numPoints: 4,
      innerRadius: r * 0.15,
      outerRadius: r * 0.7,
      fill: '#FFFFFF',
      stroke: '#F8FAFC',
      strokeWidth: 1.25,
      shadowColor: '#FFFFFF',
      shadowBlur: 14,
      shadowOpacity: 0.95,
      opacity: isHidden ? 0.55 : isDimmed ? 0.48 : 0.98,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 6. ดาว 4 แฉกรองเอียง 45 องศา (สีขาวนวล)
    const subStar = new Konva.Star({
      numPoints: 4,
      innerRadius: r * 0.09,
      outerRadius: r * 0.44,
      rotation: 45,
      fill: '#F1F5F9',
      opacity: isHidden ? 0.35 : isDimmed ? 0.3 : 0.85,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 7. ละอองประกายสีขาว 4 จุดลอยวิบวับรอบพอยต์
    const motes = [];
    for (let i = 0; i < 4; i++) {
      const m = new Konva.Star({
        numPoints: 4,
        innerRadius: 0.9,
        outerRadius: (i % 2 === 0 ? 4.2 : 3.1) * Math.max(0.85, scaleFactor),
        fill: i % 2 === 0 ? '#FFFFFF' : '#E2E8F0',
        opacity: 0.85,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      starHolder.add(m);
      motes.push({
        node: m,
        phase: (i / 4) * Math.PI * 2,
        orbit: r * (0.68 + (i % 2) * 0.24),
        speed: i % 2 === 0 ? 1.55 : -1.25,
      });
    }

    starHolder.add(outerHalo, pulseRing, hoverRing, subStar, mainStar, corePoint);

    // 8. Tooltip ลอยเหนือจุดเมื่อชี้เมาส์
    const tooltipStr = isGM
      ? `${isHidden ? '🙈 ซ่อนอยู่ · ' : '✦ '}${cp.title}${rangeFt > 0 ? ` · ระยะ ${rangeFt} ช่อง` : ''}`
      : rangeFt > 0
        ? `✦ คลิกเพื่อสำรวจ · ระยะ ${rangeFt} ช่อง`
        : '✦ คลิกเพื่อสำรวจ';

    const tooltipGroup = new Konva.Group({
      x: 0,
      y: -r * 1.15,
      opacity: 0,
      listening: false,
    });

    const tooltipText = new Konva.Text({
      text: tooltipStr,
      fontSize: 11,
      fontStyle: 'bold',
      fontFamily: 'Noto Sans Thai',
      fill: '#FFFFFF',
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
      fill: 'rgba(15, 22, 38, 0.84)',
      stroke: 'rgba(255, 255, 255, 0.58)',
      strokeWidth: 1.15,
      shadowColor: '#FFFFFF',
      shadowBlur: 12,
      shadowOpacity: 0.32,
      perfectDrawEnabled: false,
    });
    tooltipGroup.add(tooltipBg, tooltipText);

    // 9. ฮิตบ็อกซ์โปร่งใสให้คลิก/แตะง่าย
    const hitCircle = new Konva.Circle({
      radius: Math.max(22, r * 1.15),
      fill: 'rgba(255, 255, 255, 0.001)',
      perfectDrawEnabled: false,
    });

    root.add(starHolder, tooltipGroup, hitCircle);

    // ป้ายชื่อเล็กด้านล่างเฉพาะฝั่ง GM
    if (isGM) {
      const tagText = `${isHidden ? '🙈 ' : '✦ '}${cp.title}`;
      const label = new Konva.Text({
        text: tagText,
        x: -74,
        y: r * 0.92,
        width: 148,
        align: 'center',
        fontSize: 10.5,
        fontStyle: 'bold',
        fontFamily: 'Noto Sans Thai',
        fill: isHidden ? '#CBD5E1' : '#FFFFFF',
        stroke: '#05070E',
        strokeWidth: 3.2,
        fillAfterStrokeEnabled: true,
        listening: false,
        perfectDrawEnabled: false,
      });
      root.add(label);
    }

    let hoverLerp = 0;
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const sec = frame.time / 1000;
      const dt = Math.min(0.05, (frame.timeDiff || 16) / 1000);
      const spd = isDimmed || isHidden ? 0.48 : 1;

      const targetHover = hoveredRef.current ? 1 : 0;
      hoverLerp += (targetHover - hoverLerp) * Math.min(1, dt * 11);

      // ขยายดาวอย่างนุ่มนวล + เปิดวงแหวนเรืองแสง + Tooltip ลอยเหนือจุด
      const holderScale = 1 + hoverLerp * 0.24;
      starHolder.scale({ x: holderScale, y: holderScale });

      hoverRing.opacity(hoverLerp * 0.88);
      hoverRing.radius(r * (0.94 + hoverLerp * 0.14) + Math.sin(sec * 5) * 1.4);

      tooltipGroup.opacity(hoverLerp);
      tooltipGroup.y(-r * 1.12 - hoverLerp * 8);

      const twinkle = 0.85 + Math.sin(sec * 3.8 * spd) * 0.17;
      mainStar.scale({ x: twinkle, y: twinkle });
      mainStar.rotation(Math.sin(sec * 1.4 * spd) * 14);

      const subScale = 0.78 + Math.cos(sec * 4.5 * spd) * 0.22;
      subStar.scale({ x: subScale, y: subScale });
      subStar.rotation(45 - sec * 24 * spd);

      if (!isHidden) {
        const p = (sec * 0.72 * spd) % 1;
        pulseRing.radius(r * (0.45 + p * 0.82));
        pulseRing.opacity((1 - p) * (isDimmed ? 0.32 : 0.74));
      } else {
        pulseRing.rotation(sec * 18);
      }

      outerHalo.opacity(
        (isHidden ? 0.22 : isDimmed ? 0.24 : 0.56) +
          (Math.sin(sec * 3.1 * spd) + 1) * 0.12 +
          hoverLerp * 0.24
      );

      for (const m of motes) {
        const a = sec * m.speed * spd + m.phase;
        m.node.position({
          x: Math.cos(a) * m.orbit,
          y: Math.sin(a) * m.orbit - Math.sin(sec * 2.5 + m.phase) * 3,
        });
        const mo = (Math.sin(sec * 5.2 * spd + m.phase) + 1) * 0.5;
        m.node.opacity(
          (isHidden ? 0.22 : isDimmed ? 0.24 : 0.42) + mo * (isHidden ? 0.25 : 0.58)
        );
        m.node.rotation(sec * 95 * spd);
      }
    }, layer);

    anim.start();
    return () => {
      anim.stop();
      root.destroyChildren();
    };
  }, [cp.id, cp.title, scaleFactor, rangeFt, isHidden, isDimmed, isGM, tileSize]);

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
  if (!Array.isArray(crewpoints) || crewpoints.length === 0) return null;

  return (
    <>
      {crewpoints.map((cp) => {
        if (!isGM && !cp.visible) return null;
        return (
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
          />
        );
      })}
    </>
  );
}

export default memo(CrewpointLayer);
