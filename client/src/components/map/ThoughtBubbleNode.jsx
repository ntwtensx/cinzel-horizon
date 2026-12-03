import { useEffect, useMemo, useRef } from 'react';
import { Circle, Group, Line, Rect, Text } from 'react-konva';
import Konva from 'konva';

const FONT_SIZE = 10.5;
const LINE_HEIGHT = 14.5;
const MAX_TEXT_W = 148;
const PAD_X = 10;
const PAD_Y = 6;

let measureCtx = null;

function getMeasureCtx() {
  if (typeof document === 'undefined') return null;
  if (!measureCtx) {
    const canvas = document.createElement('canvas');
    measureCtx = canvas.getContext('2d');
  }
  if (measureCtx) {
    measureCtx.font = `600 ${FONT_SIZE}px "Noto Sans Thai", sans-serif`;
  }
  return measureCtx;
}

// ตัดข้อความรองรับทั้งภาษาไทย (ไม่มีเว้นวรรค) และอังกฤษ สูงสุด 2 บรรทัดพร้อมคำนวณขนาดกล่องพอดีคำ
function layoutThoughtText(rawText) {
  const ctx = getMeasureCtx();
  const measure = (str) => (ctx ? ctx.measureText(str).width : str.length * 6.4);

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
      // พยายามตัดที่ช่องว่างใกล้ปลายบรรทัดถ้ามี เพื่อไม่ให้ตัดกลางคำอังกฤษ
      const lastSpace = current.lastIndexOf(' ');
      if (lastSpace > current.length * 0.55) {
        lines.push(current.slice(0, lastSpace).trim());
        current = `${current.slice(lastSpace + 1)}${ch}`.trimStart();
      } else {
        lines.push(current.trim());
        current = ch.trimStart();
      }
    } else {
      // บรรทัดที่ 2 เกินความกว้างแล้ว -> ตัดท้ายด้วย "..."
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
  const cleanText = String(text || '').trim();
  const isAction = type === 'action';

  const prefix = isAction ? '✨ ' : '💭 ';
  const layout = useMemo(() => {
    if (!cleanText || isDead) return null;
    return layoutThoughtText(`${prefix}${cleanText}`);
  }, [cleanText, prefix, isDead]);

  // อนิเมชั่นเด้งเปิดเบาๆ เมื่อข้อความเปลี่ยน + ลอยขึ้นลงนุ่มๆ (ไม่ใช้ shadowBlur เพื่อความลื่นบนมือถือ)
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

    const layer = node.getLayer();
    const bobAnim = new Konva.Animation((frame) => {
      if (!frame) return;
      const offset = Math.sin(frame.time * 0.0028) * 2.4;
      node.y(baseY + offset);
    }, layer);
    bobAnim.start();

    return () => {
      popTween.destroy();
      bobAnim.stop();
    };
  }, [cleanText, type, baseY, layout]);

  if (!layout || isDead) return null;

  const { lines, textWidth, boxWidth, boxHeight } = layout;
  const boxTopY = -boxHeight - (isAction ? 8 : 11);

  const bgFill = isAction ? 'rgba(24, 18, 12, 0.92)' : 'rgba(17, 15, 32, 0.92)';
  const strokeColor = isAction ? '#F2C679' : '#C084FC';
  const textFill = isAction ? '#FEF3C7' : '#F3E8FF';

  return (
    <Group ref={groupRef} y={baseY} listening={false}>
      {/* หางกล่อง: ฟองความคิด 2 เม็ดสำหรับ thought / สามเหลี่ยมชี้ลงสำหรับ action */}
      {isAction ? (
        <Line
          points={[-5, boxTopY + boxHeight - 1, 5, boxTopY + boxHeight - 1, 0, boxTopY + boxHeight + 6]}
          closed
          fill={bgFill}
          stroke={strokeColor}
          strokeWidth={1.3}
          perfectDrawEnabled={false}
        />
      ) : (
        <>
          <Circle
            x={-2}
            y={boxTopY + boxHeight + 4}
            radius={3.4}
            fill={bgFill}
            stroke={strokeColor}
            strokeWidth={1.2}
            perfectDrawEnabled={false}
          />
          <Circle
            x={2}
            y={boxTopY + boxHeight + 9.5}
            radius={2.1}
            fill={bgFill}
            stroke={strokeColor}
            strokeWidth={1.1}
            perfectDrawEnabled={false}
          />
        </>
      )}

      {/* เงาใต้กล่องแบบ Flat Alpha */}
      <Rect
        x={-boxWidth / 2}
        y={boxTopY + 2}
        width={boxWidth}
        height={boxHeight}
        cornerRadius={isAction ? 9 : 13}
        fill="rgba(0, 0, 0, 0.35)"
        perfectDrawEnabled={false}
      />

      {/* ตัวกล่องข้อความ */}
      <Rect
        x={-boxWidth / 2}
        y={boxTopY}
        width={boxWidth}
        height={boxHeight}
        cornerRadius={isAction ? 9 : 13}
        fill={bgFill}
        stroke={strokeColor}
        strokeWidth={1.4}
        perfectDrawEnabled={false}
      />

      {/* ข้อความด้านใน (สูงสุด 2 บรรทัด จัดกึ่งกลาง) */}
      <Text
        text={lines.join('\n')}
        x={-textWidth / 2}
        y={boxTopY + PAD_Y}
        width={textWidth}
        align="center"
        fontSize={FONT_SIZE}
        lineHeight={LINE_HEIGHT / FONT_SIZE}
        fontStyle="600"
        fontFamily="Noto Sans Thai"
        fill={textFill}
        perfectDrawEnabled={false}
      />
    </Group>
  );
}