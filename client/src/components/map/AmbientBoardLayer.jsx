import { useEffect, useRef } from 'react';
import { Group } from 'react-konva';
import Konva from 'konva';

const MOTE_SPRITES = new Map();

function getMoteSprite(hex) {
  if (typeof document === 'undefined') return null;
  if (MOTE_SPRITES.has(hex)) return MOTE_SPRITES.get(hex);

  const canvas = document.createElement('canvas');
  canvas.width = 48;
  canvas.height = 48;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(24, 24, 1, 24, 24, 23);
  grad.addColorStop(0, 'rgba(255, 251, 235, 0.95)');
  grad.addColorStop(0.28, `${hex}B8`);
  grad.addColorStop(0.65, `${hex}28`);
  grad.addColorStop(1, `${hex}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 48, 48);

  MOTE_SPRITES.set(hex, canvas);
  return canvas;
}

export default function AmbientBoardLayer({ boardW, boardH }) {
  const groupRef = useRef(null);

  useEffect(() => {
    const root = groupRef.current;
    if (!root || !boardW || !boardH) return;

    const layer = root.getLayer();
    const colors = ['#F2C679', '#F59E0B', '#FFFBEB', '#A78BFA'];

    // 1. แสงอุ่นแสงเทียนจางๆ กลางโต๊ะผจญภัย
    const hearthGlow = new Konva.Circle({
      x: boardW / 2,
      y: boardH / 2,
      radius: Math.max(boardW, boardH) * 0.52,
      fillRadialGradientStartPoint: { x: 0, y: 0 },
      fillRadialGradientStartRadius: 10,
      fillRadialGradientEndPoint: { x: 0, y: 0 },
      fillRadialGradientEndRadius: Math.max(boardW, boardH) * 0.52,
      fillRadialGradientColorStops: [
        0,
        'rgba(242, 198, 121, 0.08)',
        0.55,
        'rgba(242, 198, 121, 0.02)',
        1,
        'rgba(10, 12, 20, 0.16)',
      ],
    });
    root.add(hearthGlow);

    // 2. ละอองแสงเทียน & หิ่งห้อยลอยช้าๆ ทั่วกระดาน
    const moteCount = 24;
    const motes = [];

    for (let i = 0; i < moteCount; i++) {
      const hex = colors[i % colors.length];
      const sprite = getMoteSprite(hex);
      if (!sprite) continue;

      const size = 10 + Math.random() * 18;
      const startX = Math.random() * boardW;
      const startY = Math.random() * boardH;

      const node = new Konva.Image({
        image: sprite,
        x: startX,
        y: startY,
        width: size,
        height: size,
        offsetX: size / 2,
        offsetY: size / 2,
        opacity: 0.25,
        globalCompositeOperation: 'lighter',
      });
      root.add(node);

      motes.push({
        node,
        x: startX,
        y: startY,
        vy: -(5 + Math.random() * 11),
        vx: (Math.random() - 0.5) * 6,
        swayAmp: 6 + Math.random() * 14,
        swayFreq: 0.5 + Math.random() * 0.9,
        twinkleFreq: 1.1 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
        maxOpacity: hex === '#A78BFA' ? 0.34 : 0.52,
      });
    }

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const sec = frame.time / 1000;
      const dt = Math.min(0.05, (frame.timeDiff || 16) / 1000);

      // แสงเทียนกลางโต๊ะหายใจเบาๆ
      hearthGlow.opacity(0.84 + Math.sin(sec * 1.15) * 0.16);

      for (const m of motes) {
        m.y += m.vy * dt;
        m.x += m.vx * dt;

        if (m.y < -20) {
          m.y = boardH + 20;
          m.x = Math.random() * boardW;
        }
        if (m.x < -20) m.x = boardW + 20;
        if (m.x > boardW + 20) m.x = -20;

        const swayX = Math.sin(sec * m.swayFreq + m.phase) * m.swayAmp;
        const twinkle = 0.22 + ((Math.sin(sec * m.twinkleFreq + m.phase) + 1) / 2) * 0.78;

        m.node.position({ x: m.x + swayX, y: m.y });
        m.node.opacity(twinkle * m.maxOpacity);
      }
    }, layer);

    anim.start();

    return () => {
      anim.stop();
      root.destroyChildren();
    };
  }, [boardW, boardH]);

  return <Group ref={groupRef} listening={false} />;
}