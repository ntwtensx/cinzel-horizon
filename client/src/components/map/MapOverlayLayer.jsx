import { useMemo } from 'react';
import { Group, Line, Rect } from 'react-konva';
import { parseTileKey } from '@shared/mapPresets.js';

function mergePreviewKeys(baseKeys = [], previewKeys = [], toolMode = 'none', targetLayer = 'wall') {
  const set = new Set(baseKeys || []);
  if (!previewKeys || previewKeys.length === 0) return Array.from(set);

  const isAdd =
    (targetLayer === 'wall' && toolMode === 'wall_add') ||
    (targetLayer === 'fog' && toolMode === 'fog_hide');
  const isRemove =
    (targetLayer === 'wall' && toolMode === 'wall_remove') ||
    (targetLayer === 'fog' && toolMode === 'fog_reveal');

  if (!isAdd && !isRemove) return Array.from(set);

  for (const key of previewKeys) {
    if (isAdd) set.add(key);
    if (isRemove) set.delete(key);
  }
  return Array.from(set);
}

// เลเยอร์ช่องกำแพง / สิ่งกีดขวาง (วางเหนือพื้นแผนที่ ใต้โทเคน)
export function MapWallsOverlay({
  blockedTiles = [],
  previewKeys = [],
  toolMode = 'none',
  tileSize,
}) {
  const wallCoords = useMemo(() => {
    const merged = mergePreviewKeys(blockedTiles, previewKeys, toolMode, 'wall');
    const out = [];
    for (const key of merged) {
      const pos = parseTileKey(key);
      if (pos) out.push({ key, col: pos.col, row: pos.row });
    }
    return out;
  }, [blockedTiles, previewKeys, toolMode]);

  if (wallCoords.length === 0) return null;

  const pad = 2;
  const inner = tileSize - pad * 2;

  return (
    <Group listening={false}>
      {wallCoords.map(({ key, col, row }) => {
        const x = col * tileSize + pad;
        const y = row * tileSize + pad;
        return (
          <Group key={`wall-${key}`} x={x} y={y}>
            <Rect
              width={inner}
              height={inner}
              cornerRadius={6}
              fill="rgba(10, 12, 22, 0.78)"
              stroke="rgba(248, 113, 113, 0.72)"
              strokeWidth={1.5}
              perfectDrawEnabled={false}
            />
            <Line
              points={[6, inner - 6, inner - 6, 6]}
              stroke="rgba(248, 113, 113, 0.42)"
              strokeWidth={1.6}
              lineCap="round"
              perfectDrawEnabled={false}
            />
            <Line
              points={[6, inner * 0.48, inner * 0.48, 6]}
              stroke="rgba(248, 113, 113, 0.3)"
              strokeWidth={1.4}
              lineCap="round"
              perfectDrawEnabled={false}
            />
            <Line
              points={[inner * 0.52, inner - 6, inner - 6, inner * 0.52]}
              stroke="rgba(248, 113, 113, 0.3)"
              strokeWidth={1.4}
              lineCap="round"
              perfectDrawEnabled={false}
            />
          </Group>
        );
      })}
    </Group>
  );
}

// เลเยอร์หมอกบังตา Fog of War (ผู้เล่นเห็นมืดทึบ 97% / GM เห็นโปร่งแสงมองทะลุจัดฉากได้)
export function MapFogOverlay({
  fogEnabled = false,
  fogTiles = [],
  previewKeys = [],
  toolMode = 'none',
  isGM = false,
  tileSize,
}) {
  const isPaintingFogAdd = toolMode === 'fog_hide' && previewKeys.length > 0;
  const shouldRender = Boolean(fogEnabled || isPaintingFogAdd);

  const fogCoords = useMemo(() => {
    if (!shouldRender) return [];
    const merged = mergePreviewKeys(fogTiles, previewKeys, toolMode, 'fog');
    const out = [];
    for (const key of merged) {
      const pos = parseTileKey(key);
      if (pos) out.push({ key, col: pos.col, row: pos.row });
    }
    return out;
  }, [shouldRender, fogTiles, previewKeys, toolMode]);

  if (!shouldRender || fogCoords.length === 0) return null;

  return (
    <Group listening={false}>
      {fogCoords.map(({ key, col, row }) => (
        <Rect
          key={`fog-${key}`}
          x={col * tileSize}
          y={row * tileSize}
          width={tileSize + 1}
          height={tileSize + 1}
          fill={isGM ? 'rgba(18, 13, 36, 0.56)' : '#060811'}
          opacity={isGM ? 1 : 0.97}
          stroke={isGM ? 'rgba(192, 132, 252, 0.34)' : undefined}
          strokeWidth={isGM ? 1 : 0}
          perfectDrawEnabled={false}
        />
      ))}
    </Group>
  );
}

// กรอบไฮไลต์ช่องที่ปลายเมาส์/นิ้วของ GM กำลังชี้ในโหมดพู่กัน
export function MapBrushCursor({ hoverTile, toolMode = 'none', tileSize }) {
  if (!hoverTile || toolMode === 'none') return null;

  const colorMap = {
    wall_add: { fill: 'rgba(248, 113, 113, 0.28)', stroke: '#F87171' },
    wall_remove: { fill: 'rgba(253, 224, 71, 0.22)', stroke: '#FACC15' },
    fog_hide: { fill: 'rgba(192, 132, 252, 0.3)', stroke: '#C084FC' },
    fog_reveal: { fill: 'rgba(74, 222, 128, 0.24)', stroke: '#4ADE80' },
  };
  const style = colorMap[toolMode] || colorMap.wall_add;

  return (
    <Rect
      x={hoverTile.col * tileSize + 2}
      y={hoverTile.row * tileSize + 2}
      width={tileSize - 4}
      height={tileSize - 4}
      cornerRadius={7}
      fill={style.fill}
      stroke={style.stroke}
      strokeWidth={2.2}
      dash={[5, 4]}
      listening={false}
      perfectDrawEnabled={false}
    />
  );
}