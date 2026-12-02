import { useEffect, useMemo, useState } from 'react';
import { Group, Image as KonvaImage, Line, Rect } from 'react-konva';
import { getMapPreset } from '@shared/mapPresets.js';

function clipRoundedBoard(ctx, width, height, radius = 14) {
  ctx.beginPath();
  ctx.moveTo(radius, 0);
  ctx.lineTo(width - radius, 0);
  ctx.quadraticCurveTo(width, 0, width, radius);
  ctx.lineTo(width, height - radius);
  ctx.quadraticCurveTo(width, height, width - radius, height);
  ctx.lineTo(radius, height);
  ctx.quadraticCurveTo(0, height, 0, height - radius);
  ctx.lineTo(0, radius);
  ctx.quadraticCurveTo(0, 0, radius, 0);
  ctx.closePath();
}

function computeImagePlacement(img, boardW, boardH, fit = 'cover') {
  const imgW = img.naturalWidth || img.width || 1;
  const imgH = img.naturalHeight || img.height || 1;

  if (fit === 'stretch') {
    return { x: 0, y: 0, width: boardW, height: boardH, crop: undefined };
  }

  if (fit === 'contain') {
    const scale = Math.min(boardW / imgW, boardH / imgH);
    const drawW = imgW * scale;
    const drawH = imgH * scale;
    return {
      x: (boardW - drawW) / 2,
      y: (boardH - drawH) / 2,
      width: drawW,
      height: drawH,
      crop: undefined,
    };
  }

  // ค่าเริ่มต้น 'cover': ครอปกึ่งกลางเต็มพื้นที่กระดานโดยไม่ยืดเบี้ยว
  const boardRatio = boardW / boardH;
  const imgRatio = imgW / imgH;

  if (imgRatio > boardRatio) {
    const cropW = imgH * boardRatio;
    return {
      x: 0,
      y: 0,
      width: boardW,
      height: boardH,
      crop: {
        x: (imgW - cropW) / 2,
        y: 0,
        width: cropW,
        height: imgH,
      },
    };
  }

  const cropH = imgW / boardRatio;
  return {
    x: 0,
    y: 0,
    width: boardW,
    height: boardH,
    crop: {
      x: 0,
      y: (imgH - cropH) / 2,
      width: imgW,
      height: cropH,
    },
  };
}

export default function MapBackgroundLayer({ map, cols, rows, tileSize }) {
  const [bgImage, setBgImage] = useState(null);

  const boardW = cols * tileSize;
  const boardH = rows * tileSize;
  const preset = getMapPreset(map?.presetId);
  const bgUrl = map?.backgroundUrl || '';
  const bgFit = map?.backgroundFit || 'cover';
  const bgOpacity = map?.backgroundOpacity ?? 1;
  const gridOpacity = map?.gridOpacity ?? preset.defaultGridOpacity ?? 0.12;
  const gridColor = map?.gridColor || preset.gridColor || '#F2C679';

  useEffect(() => {
    if (!bgUrl) {
      setBgImage(null);
      return;
    }

    let cancelled = false;
    const img = new window.Image();
    img.decoding = 'async';
    img.onload = () => {
      if (!cancelled) setBgImage(img);
    };
    img.onerror = () => {
      if (!cancelled) setBgImage(null);
    };
    img.src = bgUrl;

    return () => {
      cancelled = true;
    };
  }, [bgUrl]);

  const gridLines = useMemo(() => {
    const lines = [];
    for (let c = 1; c < cols; c++) {
      lines.push({ key: `v-${c}`, points: [c * tileSize, 0, c * tileSize, boardH] });
    }
    for (let r = 1; r < rows; r++) {
      lines.push({ key: `h-${r}`, points: [0, r * tileSize, boardW, r * tileSize] });
    }
    return lines;
  }, [cols, rows, tileSize, boardW, boardH]);

  const imagePlacement = useMemo(() => {
    if (!bgImage) return null;
    return computeImagePlacement(bgImage, boardW, boardH, bgFit);
  }, [bgImage, boardW, boardH, bgFit]);

  return (
    <Group listening={false}>
      {/* เงารองใต้กระดาน */}
      <Rect
        x={-8}
        y={-6}
        width={boardW + 16}
        height={boardH + 18}
        fill="rgba(0, 0, 0, 0.42)"
        cornerRadius={18}
        perfectDrawEnabled={false}
      />

      {/* พื้นกระดาน + ภาพพื้นหลัง + เส้นตาราง (ครอปมุมโค้ง 14px พอดีขอบ) */}
      <Group clipFunc={(ctx) => clipRoundedBoard(ctx, boardW, boardH, 14)}>
        {/* สีพื้นหลังของฉากสำเร็จรูป */}
        <Rect
          x={0}
          y={0}
          width={boardW}
          height={boardH}
          fillRadialGradientStartPoint={{ x: boardW * 0.5, y: boardH * 0.48 }}
          fillRadialGradientStartRadius={0}
          fillRadialGradientEndPoint={{ x: boardW * 0.5, y: boardH * 0.5 }}
          fillRadialGradientEndRadius={Math.max(boardW, boardH) * 0.72}
          fillRadialGradientColorStops={[0, preset.accentColor, 1, preset.baseColor]}
          perfectDrawEnabled={false}
        />

        {/* ภาพพื้นหลังแผนที่ (URL หรือไฟล์ WebP ที่อัปโหลด) */}
        {bgImage && imagePlacement && (
          <KonvaImage
            image={bgImage}
            x={imagePlacement.x}
            y={imagePlacement.y}
            width={imagePlacement.width}
            height={imagePlacement.height}
            crop={imagePlacement.crop}
            opacity={bgOpacity}
            perfectDrawEnabled={false}
          />
        )}

        {/* เส้นตารางกริด (ซ่อนได้ถ้า GM ปรับความทึบเป็น 0%) */}
        {gridOpacity > 0.005 &&
          gridLines.map((line) => (
            <Line
              key={line.key}
              points={line.points}
              stroke={gridColor}
              opacity={gridOpacity}
              strokeWidth={1}
              perfectDrawEnabled={false}
              shadowForStrokeEnabled={false}
            />
          ))}
      </Group>

      {/* ขอบเฟรมกระดานสีประจำฉาก */}
      <Rect
        x={0}
        y={0}
        width={boardW}
        height={boardH}
        cornerRadius={14}
        stroke={preset.borderColor || 'rgba(242, 198, 121, 0.35)'}
        strokeWidth={2}
        perfectDrawEnabled={false}
        shadowForStrokeEnabled={false}
      />
    </Group>
  );
}