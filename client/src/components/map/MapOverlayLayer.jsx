import { useMemo } from 'react';
import { Circle, Group, Label, Line, Rect, Tag, Text } from 'react-konva';
import { isTileFogged, parseTileKey } from '@shared/mapPresets.js';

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

// หมุดจุดทางเข้าปาร์ตี้ (Spawn Point — แสดงเฉพาะฝั่ง GM เพื่อไม่ให้รกจอผู้เล่น)
export function MapSpawnOverlay({ spawnPoint, isGM = false, tileSize }) {
  if (!isGM || !spawnPoint) return null;

  const col = Number(spawnPoint.col);
  const row = Number(spawnPoint.row);
  if (!Number.isFinite(col) || !Number.isFinite(row)) return null;

  const x = col * tileSize;
  const y = row * tileSize;
  const pad = 4;

  return (
    <Group x={x} y={y} listening={false}>
      <Rect
        x={pad}
        y={pad}
        width={tileSize - pad * 2}
        height={tileSize - pad * 2}
        cornerRadius={9}
        fill="rgba(74, 222, 128, 0.14)"
        stroke="#4ADE80"
        strokeWidth={1.8}
        dash={[5, 4]}
        perfectDrawEnabled={false}
      />
      <Text
        text="🚩"
        x={0}
        y={tileSize * 0.18}
        width={tileSize}
        align="center"
        fontSize={16}
        perfectDrawEnabled={false}
      />
      <Text
        text="SPAWN"
        x={0}
        y={tileSize - 17}
        width={tileSize}
        align="center"
        fontSize={9}
        fontStyle="bold"
        fontFamily="Cinzel"
        fill="#86EFAC"
        stroke="#080A12"
        strokeWidth={2.2}
        fillAfterStrokeEnabled
        perfectDrawEnabled={false}
      />
    </Group>
  );
}

// หมุดประตูวาร์ปเชื่อมระหว่างฉาก (GM แตะเพื่อเปิดการ์ดวาร์ปข้ามฉากได้ทันที / ซ่อนในหมอกฝั่งผู้เล่น)
export function MapPortalsOverlay({
  portals = [],
  scenes = [],
  isGM = false,
  fogEnabled = false,
  fogTiles = [],
  selectedPortalId = null,
  onSelectPortal,
  listening = true,
  tileSize,
}) {
  const sceneNameMap = useMemo(
    () => Object.fromEntries((scenes || []).map((s) => [s.sceneId, s.name])),
    [scenes]
  );

  const visiblePortals = useMemo(() => {
    if (!Array.isArray(portals) || portals.length === 0) return [];
    if (isGM || !fogEnabled || !fogTiles?.length) return portals;
    return portals.filter((p) => !isTileFogged(fogEnabled, fogTiles, p.col, p.row));
  }, [portals, isGM, fogEnabled, fogTiles]);

  if (visiblePortals.length === 0) return null;

  return (
    <Group listening={listening}>
      {visiblePortals.map((portal) => {
        const cx = portal.col * tileSize + tileSize / 2;
        const cy = portal.row * tileSize + tileSize / 2;
        const isSelected = Boolean(isGM && selectedPortalId === portal.id);
        const accent = portal.color || '#38BDF8';
        const labelText = portal.label || sceneNameMap[portal.targetSceneId] || 'ประตูวาร์ป';

        const handlePick = (e) => {
          if (!isGM || !onSelectPortal) return;
          e.cancelBubble = true;
          onSelectPortal(portal);
        };

        return (
          <Group
            key={`portal-${portal.id}`}
            x={cx}
            y={cy}
            onClick={handlePick}
            onTap={handlePick}
          >
            <Circle
              radius={tileSize * 0.42}
              fill="rgba(10, 16, 32, 0.84)"
              stroke={isSelected ? '#FACC15' : accent}
              strokeWidth={isSelected ? 3 : 2}
              dash={isSelected ? undefined : [6, 4]}
              perfectDrawEnabled={false}
            />
            <Circle
              radius={tileSize * 0.28}
              fill={`${accent}2E`}
              stroke={`${accent}99`}
              strokeWidth={1.2}
              perfectDrawEnabled={false}
            />
            <Text
              text={portal.icon || '🚪'}
              x={-14}
              y={-11}
              width={28}
              align="center"
              fontSize={19}
              listening={false}
              perfectDrawEnabled={false}
            />
            <Label x={0} y={tileSize * 0.44} listening={false}>
              <Tag
                fill="rgba(10, 13, 24, 0.9)"
                stroke={isSelected ? '#FACC15' : `${accent}88`}
                strokeWidth={1.2}
                cornerRadius={6}
                pointerDirection="up"
                pointerWidth={6}
                pointerHeight={4}
              />
              <Text
                text={labelText}
                padding={4}
                fontSize={10}
                fontStyle="bold"
                fontFamily="Noto Sans Thai"
                fill={isSelected ? '#FDE68A' : '#E0F2FE'}
              />
            </Label>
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

// กรอบไฮไลต์ช่องที่ปลายเมาส์/นิ้วของ GM กำลังชี้ในโหมดพู่กันหรือโหมดปักหมุด
export function MapBrushCursor({ hoverTile, toolMode = 'none', tileSize }) {
  if (!hoverTile || toolMode === 'none') return null;

  const colorMap = {
    wall_add: { fill: 'rgba(248, 113, 113, 0.28)', stroke: '#F87171' },
    wall_remove: { fill: 'rgba(253, 224, 71, 0.22)', stroke: '#FACC15' },
    fog_hide: { fill: 'rgba(192, 132, 252, 0.3)', stroke: '#C084FC' },
    fog_reveal: { fill: 'rgba(74, 222, 128, 0.24)', stroke: '#4ADE80' },
    spawn: { fill: 'rgba(74, 222, 128, 0.28)', stroke: '#4ADE80' },
    portal: { fill: 'rgba(56, 189, 248, 0.28)', stroke: '#38BDF8' },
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