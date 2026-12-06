import { memo, useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';
import { gridToCenterPx } from '@shared/gameRules.js';
import { getCrewpointPlayerProgress, getCrewpointSparkleTheme } from '@shared/crewpoints.js';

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

  const center = gridToCenterPx(cp.col, cp.row, tileSize);
  const theme = getCrewpointSparkleTheme(cp.sparkleTheme);
  const progress = getCrewpointPlayerProgress(cp, actorKey);
  const isHidden = !cp.visible;
  const isDimmed = !isGM && progress.allDone;

  useEffect(() => {
    const root = fxRef.current;
    if (!root) return undefined;
    root.destroyChildren();
    const layer = root.getLayer();
    const r = Math.max(16, tileSize * 0.34);

    // 1. รัศมีแสงนุ่มด้านหลังเพื่อให้ประกายแสงเด่นชัดบนทุกพื้นหลังแมพ
    const outerHalo = new Konva.Circle({
      radius: r * 1.15,
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 1,
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientEndRadius: r * 1.15,
      fillRadialGradientColorStops: [
        0,
        theme.secondary,
        0.42,
        theme.primary,
        1,
        'rgba(0, 0, 0, 0)',
      ],
      opacity: isHidden ? 0.28 : isDimmed ? 0.25 : 0.65,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 2. วงแหวนชีพจร (หรือเส้นประหาก GM ซ่อนจุดนี้อยู่)
    const pulseRing = new Konva.Circle({
      radius: r * 0.72,
      stroke: isHidden ? '#94A3B8' : theme.primary,
      strokeWidth: isHidden ? 1.5 : 1.8,
      dash: isHidden ? [5, 5] : undefined,
      opacity: isHidden ? 0.65 : isDimmed ? 0.3 : 0.75,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 3. ประกายดาว 4 แฉกหลักวิบวับตรงกลาง
    const mainStar = new Konva.Star({
      numPoints: 4,
      innerRadius: r * 0.16,
      outerRadius: r * 0.68,
      fill: '#FFFFFF',
      stroke: theme.primary,
      strokeWidth: 1.5,
      shadowColor: theme.primary,
      shadowBlur: 12,
      shadowOpacity: 0.9,
      opacity: isHidden ? 0.55 : isDimmed ? 0.48 : 0.98,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 4. ดาว 4 แฉกชั้นรองเอียง 45 องศา
    const subStar = new Konva.Star({
      numPoints: 4,
      innerRadius: r * 0.1,
      outerRadius: r * 0.42,
      rotation: 45,
      fill: theme.secondary,
      opacity: isHidden ? 0.35 : isDimmed ? 0.3 : 0.85,
      globalCompositeOperation: 'lighter',
      perfectDrawEnabled: false,
    });

    // 5. ละอองประกายเล็กๆ 4 จุดวิบวับรอบๆ
    const motes = [];
    for (let i = 0; i < 4; i++) {
      const m = new Konva.Star({
        numPoints: 4,
        innerRadius: 1,
        outerRadius: i % 2 === 0 ? 4.2 : 3.2,
        fill: i % 2 === 0 ? '#FFFFFF' : theme.secondary,
        opacity: 0.8,
        globalCompositeOperation: 'lighter',
        perfectDrawEnabled: false,
      });
      root.add(m);
      motes.push({
        node: m,
        phase: (i / 4) * Math.PI * 2,
        orbit: r * (0.68 + (i % 2) * 0.24),
        speed: i % 2 === 0 ? 1.55 : -1.25,
      });
    }

    // 6. ฮิตบ็อกซ์โปร่งใสให้คลิก/แตะง่ายบนมือถือและคอม
    const hitCircle = new Konva.Circle({
      radius: Math.max(22, tileSize * 0.42),
      fill: 'rgba(255, 255, 255, 0.001)',
      perfectDrawEnabled: false,
    });

    root.add(outerHalo, pulseRing, subStar, mainStar, hitCircle);

    // ป้ายชื่อขนาดเล็กเฉพาะฝั่ง GM (จะได้รู้ว่าจุดไหนคืออะไรและเปิด/ปิดอยู่)
    if (isGM) {
      const tagText = `${isHidden ? '🙈 ' : '✦ '}${cp.title}`;
      const label = new Konva.Text({
        text: tagText,
        x: -70,
        y: r * 0.85,
        width: 140,
        align: 'center',
        fontSize: 10.5,
        fontStyle: 'bold',
        fontFamily: 'Noto Sans Thai',
        fill: isHidden ? '#CBD5E1' : '#FFFBEB',
        stroke: '#05070E',
        strokeWidth: 3.2,
        fillAfterStrokeEnabled: true,
        listening: false,
        perfectDrawEnabled: false,
      });
      root.add(label);
    }

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const sec = frame.time / 1000;
      const spd = isDimmed || isHidden ? 0.45 : 1;

      const twinkle = 0.84 + Math.sin(sec * 3.8 * spd) * 0.18;
      mainStar.scale({ x: twinkle, y: twinkle });
      mainStar.rotation(Math.sin(sec * 1.4 * spd) * 14);

      const subScale = 0.78 + Math.cos(sec * 4.5 * spd) * 0.22;
      subStar.scale({ x: subScale, y: subScale });
      subStar.rotation(45 - sec * 24 * spd);

      if (!isHidden) {
        const p = (sec * 0.75 * spd) % 1;
        pulseRing.radius(r * (0.45 + p * 0.78));
        pulseRing.opacity((1 - p) * (isDimmed ? 0.32 : 0.72));
      } else {
        pulseRing.rotation(sec * 18);
      }

      outerHalo.opacity(
        (isHidden ? 0.22 : isDimmed ? 0.2 : 0.52) + (Math.sin(sec * 3.1 * spd) + 1) * 0.12
      );

      for (const m of motes) {
        const a = sec * m.speed * spd + m.phase;
        m.node.position({
          x: Math.cos(a) * m.orbit,
          y: Math.sin(a) * m.orbit - Math.sin(sec * 2.5 + m.phase) * 3,
        });
        const mo = (Math.sin(sec * 5.2 * spd + m.phase) + 1) * 0.5;
        m.node.opacity((isHidden ? 0.2 : isDimmed ? 0.22 : 0.35) + mo * (isHidden ? 0.25 : 0.65));
        m.node.rotation(sec * 95 * spd);
      }
    }, layer);

    anim.start();
    return () => {
      anim.stop();
      root.destroyChildren();
    };
  }, [cp.id, cp.title, cp.sparkleTheme, isHidden, isDimmed, isGM, tileSize, theme.primary, theme.secondary]);

  return (
    <Group
      ref={groupRef}
      x={center.x}
      y={center.y}
      draggable={Boolean(isGM && interactive)}
      listening={Boolean(interactive)}
      onMouseEnter={(e) => {
        if (!interactive) return;
        const container = e.target.getStage()?.container();
        if (container) container.style.cursor = 'pointer';
      }}
      onMouseLeave={(e) => {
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
