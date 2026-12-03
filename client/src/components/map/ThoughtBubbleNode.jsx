import { useEffect, useMemo, useRef } from 'react';
import { Circle, Group, Line, Rect, Text } from 'react-konva';
import Konva from 'konva';

const FONT_SIZE = 10.5;
const LINE_HEIGHT = 14.5;
const MAX_TEXT_W = 148;
const PAD_X = 10;
const PAD_Y = 6;

const RAINBOW_THOUGHT_STOPS = [
  0, '#F472B6',
  0.22, '#FDE047',
  0.46, '#4ADE80',
  0.72, '#38BDF8',
  1, '#C084FC',
];

const RAINBOW_ACTION_STOPS = [
  0, '#FB923C',
  0.22, '#F472B6',
  0.48, '#A855F7',
  0.74, '#38BDF8',
  1, '#34D399',
];

let measureCtx = null;

function getMeasureCtx() {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const canvas = document.createElement('canvas');
    measureCtx = canvas.getContext('2d');
  }
  if (measureCtx) {
    measureCtx.font = `700 ${FONT_SIZE}px "Noto Sans Thai", sans-serif`;
  }
  return measureCtx;
}

// ตัดข้อความรองรับทั้งภาษาไทย (ไม่มีเว้นวรรค) และอังกฤษ สูงสุด 2 บรรทัดพร้อมคำนวณขนาดกล่องพอดีคำ
function layoutThoughtText(rawText) {
  const ctx = getMeasureCtx();
  const measure = (str) => (ctx ? ctx.measureText(str).width : str.length * 6.5);

  const chars = Array.from(String(rawText || '').trim());
  if (chars.length === 0) {
    return { lines: [], textWidth: 40, boxWidth: 60, boxHeight: 24 };
  }

  const lines = [];
  let current = '';

  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    const next = current + ch;
    if (measure(next) <= MAX_TEXT_W || current.length === 0) {
      current = next;
      continue;
    }

    if (lines.length === 0) {
      const lastSpace = current.lastIndexOf(' ');
      if (lastSpace > current.length * 0.55) {
        lines.push(current.slice(0, lastSpace).trim());
        current = `${current.slice(lastSpace + 1)}${ch}`.trimStart();
      } else {
        lines.push(current.trim());
        current = ch.trimStart();
      }
    } else {
      let trimmed = current.trimEnd();
      while (trimmed.length > 1 && measure(`${trimmed}…`) > MAX_TEXT_W) {
        trimmed = trimmed.slice(0, -1);
      }
      lines.push(`${trimmed}…`);
      current = '';
      break;
    }
  }

  if (current.trim() && lines.length < 2) {
    lines.push(current.trim());
  }

  const widest = Math.max(...lines.map((l) => measure(l)), 28);
  const textWidth = Math.min(MAX_TEXT_W, Math.ceil(widest) + 2);
  const boxWidth = textWidth + PAD_X * 2;
  const boxHeight = Math.round(lines.length * LINE_HEIGHT + PAD_Y * 2);

  return { lines, textWidth, boxWidth, boxHeight };
}

export default function ThoughtBubbleNode({
  text = '',
  type = 'thought',
  baseY = -64,
  isDead = false,
}) {
  const groupRef = useRef(null);
  const outerGlowRef = useRef(null);
  const innerGlowRef = useRef(null);
  const mainBoxRef = useRef(null);

  const cleanText = String(text || '').trim();
  const isAction = type === 'action';

  const prefix = isAction ? '✨ ' : '💭 ';
  const layout = useMemo(() => {
    if (!cleanText || isDead) return null;
    return layoutThoughtText(`${prefix}${cleanText}`);
  }, [cleanText, prefix, isDead]);

  // อนิเมชั่นเด้งเปิด + ลอยขึ้นลงนุ่มๆ + ไล่เฉดแสงสายรุ้งไหลวนรอบกล่อง (ไม่ใช้ shadowBlur)
  useEffect(() => {
    const node = groupRef.current;
    if (!node || !layout) return;

    node.scale({ x: 0.82, y: 0.82 });
    node.opacity(0);

    const popTween = new Konva.Tween({
      node,
      duration: 0.2,
      scaleX: 1,
      scaleY: 1,
      opacity: 1,
      easing: Konva.Easings.BackEaseOut,
    });
    popTween.play();

    const cx = layout.boxWidth / 2;
    const cy = layout.boxHeight / 2;
    const rx = layout.boxWidth * 0.62;
    const ry = Math.max(layout.boxHeight * 0.78, 18);

    const layer = node.getLayer();
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;

      // ลอยขึ้นลงเบาๆ
      node.y(baseY + Math.sin(t * 0.0028) * 2.4);

      // หมุนทิศทางแสงสายรุ้งรอบขอบกล่องอย่างนุ่มนวล
      const ang = t * 0.0014;
      const dx = Math.cos(ang) * rx;
      const dy = Math.sin(ang) * ry;
      const startPt = { x: cx + dx, y: cy + dy };
      const endPt = { x: cx - dx, y: cy - dy };

      if (mainBoxRef.current) {
        mainBoxRef.current.strokeLinearGradientStartPoint(startPt);
        mainBoxRef.current.strokeLinearGradientEndPoint(endPt);
      }
      if (innerGlowRef.current) {
        innerGlowRef.current.strokeLinearGradientStartPoint(startPt);
        innerGlowRef.current.strokeLinearGradientEndPoint(endPt);
      }
      if (outerGlowRef.current) {
        outerGlowRef.current.strokeLinearGradientStartPoint(startPt);
        outerGlowRef.current.strokeLinearGradientEndPoint(endPt);
      }
    }, layer);
    anim.start();

    return () => {
      popTween.destroy();
      anim.stop();
    };
  }, [cleanText, type, baseY, layout]);

  if (!layout || isDead) return null;

  const { lines, textWidth, boxWidth, boxHeight } = layout;
  const boxTopY = -boxHeight - (isAction ? 8 : 11);
  const cornerRadius = isAction ? 9 : 14;
  const rainbowStops = isAction ? RAINBOW_ACTION_STOPS : RAINBOW_THOUGHT_STOPS;

  const initStart = { x: 0, y: 0 };
  const initEnd = { x: boxWidth, y: boxHeight };

  return (
    <Group ref={groupRef} y={baseY} listening={false}>
      {/* หางกล่อง: ฟองความคิด 2 เม็ดสำหรับ thought / สามเหลี่ยมชี้ลงสำหรับ action */}
      {isAction ? (
        <>
          <Line
            points={[-6, boxTopY + boxHeight - 1, 6, boxTopY + boxHeight - 1, 0, boxTopY + boxHeight + 7.5]}
            closed
            fill="rgba(56, 189, 248, 0.32)"
            perfectDrawEnabled={false}
          />
          <Line
            points={[-5, boxTopY + boxHeight - 1, 5, boxTopY + boxHeight - 1, 0, boxTopY + boxHeight + 6]}
            closed
            fill="rgba(255, 255, 255, 0.97)"
            stroke="#38BDF8"
            strokeWidth={1.35}
            perfectDrawEnabled={false}
          />
        </>
      ) : (
        <>
          <Circle
            x={-2}
            y={boxTopY + boxHeight + 4}
            radius={5.2}
            fill="rgba(192, 132, 252, 0.28)"
            perfectDrawEnabled={false}
          />
          <Circle
            x={-2}
            y={boxTopY + boxHeight + 4}
            radius={3.4}
            fill="rgba(255, 255, 255, 0.97)"
            stroke="#C084FC"
            strokeWidth={1.25}
            perfectDrawEnabled={false}
          />
          <Circle
            x={2}
            y={boxTopY + boxHeight + 9.5}
            radius={3.5}
            fill="rgba(56, 189, 248, 0.26)"
            perfectDrawEnabled={false}
          />
          <Circle
            x={2}
            y={boxTopY + boxHeight + 9.5}
            radius={2.1}
            fill="rgba(255, 255, 255, 0.97)"
            stroke="#38BDF8"
            strokeWidth={1.1}
            perfectDrawEnabled={false}
          />
        </>
      )}

      {/* ชั้นเรืองแสงสายรุ้งวงนอก (ฟุ้งนุ่มๆ แทน shadowBlur) */}
      <Rect
        ref={outerGlowRef}
        x={-boxWidth / 2 - 2}
        y={boxTopY - 2}
        width={boxWidth + 4}
        height={boxHeight + 4}
        cornerRadius={cornerRadius + 2}
        strokeLinearGradientStartPoint={initStart}
        strokeLinearGradientEndPoint={initEnd}
        strokeLinearGradientColorStops={rainbowStops}
        strokeWidth={7}
        opacity={0.22}
        perfectDrawEnabled={false}
      />

      {/* ชั้นเรืองแสงสายรุ้งวงใน */}
      <Rect
        ref={innerGlowRef}
        x={-boxWidth / 2 - 1}
        y={boxTopY - 1}
        width={boxWidth + 2}
        height={boxHeight + 2}
        cornerRadius={cornerRadius + 1}
        strokeLinearGradientStartPoint={initStart}
        strokeLinearGradientEndPoint={initEnd}
        strokeLinearGradientColorStops={rainbowStops}
        strokeWidth={3.8}
        opacity={0.44}
        perfectDrawEnabled={false}
      />

      {/* ตัวกล่องสีขาวมุกพร้อมขอบสายรุ้งคมชัด */}
      <Rect
        ref={mainBoxRef}
        x={-boxWidth / 2}
        y={boxTopY}
        width={boxWidth}
        height={boxHeight}
        cornerRadius={cornerRadius}
        fill="rgba(255, 255, 255, 0.96)"
        strokeLinearGradientStartPoint={initStart}
        strokeLinearGradientEndPoint={initEnd}
        strokeLinearGradientColorStops={rainbowStops}
        strokeWidth={1.8}
        perfectDrawEnabled={false}
      />

      {/* ข้อความสีเข้มอ่านชัดบนพื้นขาว */}
      <Text
        text={lines.join('\n')}
        x={-textWidth / 2}
        y={boxTopY + PAD_Y}
        width={textWidth}
        align="center"
        fontSize={FONT_SIZE}
        lineHeight={LINE_HEIGHT / FONT_SIZE}
        fontStyle="700"
        fontFamily="Noto Sans Thai"
        fill="#1E1B4B"
        perfectDrawEnabled={false}
      />
    </Group>
  );
}