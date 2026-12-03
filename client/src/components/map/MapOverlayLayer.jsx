import { useMemo } from 'react';
import {
  Circle,
  Group,
  Image as KonvaImage,
  Label,
  Line,
  Rect,
  Tag,
  Text,
} from 'react-konva';
import { isTileFogged, parseTileKey, tileKey } from '@shared/mapPresets.js';
import { getGlowSprite } from './vfx/vfxPrimitives.js';

function mergePreviewKeys(baseKeys = [], previewKeys = [], toolMode = 'none', targetLayer = 'wall') {
  const set = new Set(baseKeys || []);
  if (!previewKeys || previewKeys.length === 0) return Array.from(set);

  const isAdd =
    (targetLayer === 'wall' && toolMode === 'wall_add') ||
    (targetLayer === 'low_obstacle' && toolMode === 'low_obstacle_add') ||
    (targetLayer === 'fog' && toolMode === 'fog_hide');

  // โหมด wall_remove ลบได้ทั้งกำแพงทึบและสิ่งกีดขวางเตี้ยพร้อมกัน
  const isRemove =
    ((targetLayer === 'wall' || targetLayer === 'low_obstacle') && toolMode === 'wall_remove') ||
    (targetLayer === 'fog' && toolMode === 'fog_reveal') ||
    (targetLayer === 'wall' && toolMode === 'low_obstacle_add') ||
    (targetLayer === 'low_obstacle' && toolMode === 'wall_add');

  if (!isAdd && !isRemove) return Array.from(set);

  for (const key of previewKeys) {
    if (isAdd) set.add(key);
    if (isRemove) set.delete(key);
  }
  return Array.from(set);
}

// เลเยอร์ช่องกำแพงทึบ (กันเดิน + บังสายตา)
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

// เลเยอร์สิ่งกีดขวางเตี้ย (โต๊ะ, แม่น้ำ, เหว — กันเดินทับ แต่มองทะลุและยิงข้ามได้)
export function MapLowObstaclesOverlay({
  lowObstacleTiles = [],
  previewKeys = [],
  toolMode = 'none',
  tileSize,
}) {
  const coords = useMemo(() => {
    const merged = mergePreviewKeys(lowObstacleTiles, previewKeys, toolMode, 'low_obstacle');
    const out = [];
    for (const key of merged) {
      const pos = parseTileKey(key);
      if (pos) out.push({ key, col: pos.col, row: pos.row });
    }
    return out;
  }, [lowObstacleTiles, previewKeys, toolMode]);

  if (coords.length === 0) return null;

  const pad = 3;
  const inner = tileSize - pad * 2;

  return (
    <Group listening={false}>
      {coords.map(({ key, col, row }) => {
        const x = col * tileSize + pad;
        const y = row * tileSize + pad;
        return (
          <Group key={`lowobs-${key}`} x={x} y={y}>
            <Rect
              width={inner}
              height={inner}
              cornerRadius={6}
              fill="rgba(14, 38, 58, 0.45)"
              stroke="rgba(56, 189, 248, 0.72)"
              strokeWidth={1.5}
              dash={[5, 4]}
              perfectDrawEnabled={false}
            />
            <Line
              points={[8, inner * 0.36, inner * 0.36, inner * 0.28, inner * 0.64, inner * 0.44, inner - 8, inner * 0.36]}
              stroke="rgba(125, 211, 252, 0.52)"
              strokeWidth={1.5}
              lineCap="round"
              lineJoin="round"
              perfectDrawEnabled={false}
            />
            <Line
              points={[8, inner * 0.68, inner * 0.36, inner * 0.6, inner * 0.64, inner * 0.76, inner - 8, inner * 0.68]}
              stroke="rgba(125, 211, 252, 0.42)"
              strokeWidth={1.5}
              lineCap="round"
              lineJoin="round"
              perfectDrawEnabled={false}
            />
          </Group>
        );
      })}
    </Group>
  );
}

// วงแสงอุ่นจากคบเพลิง/ตะเกียงของโทเคน (ใช้ Sprite Cache แทน shadowBlur เพื่อ 60fps บนมือถือ)
export function MapLightGlowOverlay({ tokens = [], ambientLight = 'bright', tileSize }) {
  const litTokens = useMemo(
    () => (tokens || []).filter((t) => Number(t?.lightRadiusFt || 0) > 0 && (t.hp ?? 1) > 0),
    [tokens]
  );

  if (litTokens.length === 0) return null;

  const baseOpacity = ambientLight === 'dark' ? 0.52 : ambientLight === 'dim' ? 0.4 : 0.24;

  return (
    <Group listening={false}>
      {litTokens.map((tok) => {
        const cx = tok.col * tileSize + tileSize / 2;
        const cy = tok.row * tileSize + tileSize / 2;
        const color = tok.lightColor || '#FB923C';
        const sprite = getGlowSprite(color);
        const radiusPx = (Number(tok.lightRadiusFt) + 1.4) * tileSize;
        if (!sprite) return null;

        return (
          <KonvaImage
            key={`light-${tok.id}`}
            image={sprite}
            x={cx}
            y={cy}
            width={radiusPx * 2}
            height={radiusPx * 2}
            offsetX={radiusPx}
            offsetY={radiusPx}
            opacity={baseOpacity}
            globalCompositeOperation="lighter"
            perfectDrawEnabled={false}
          />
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

// ประตูเปิด-ปิดได้ภายในฉาก (GM แตะ 1 คลิกเพื่อสลับ เปิด ↔ ปิด)
export function MapDoorsOverlay({
  doors = [],
  isGM = false,
  visionMode = 'manual',
  visionStates = null,
  fogEnabled = false,
  fogTiles = [],
  onToggleDoor,
  listening = true,
  tileSize,
}) {
  const visibleDoors = useMemo(() => {
    if (!Array.isArray(doors) || doors.length === 0) return [];
    if (isGM) return doors;
    if (visionMode === 'dynamic' && visionStates) {
      return doors.filter((d) => {
        const st = visionStates.get(tileKey(d.col, d.row));
        return st && st !== 'unseen';
      });
    }
    if (fogEnabled && fogTiles?.length) {
      return doors.filter((d) => !isTileFogged(fogEnabled, fogTiles, d.col, d.row));
    }
    return doors;
  }, [doors, isGM, visionMode, visionStates, fogEnabled, fogTiles]);

  if (visibleDoors.length === 0) return null;

  const pad = 4;
  const inner = tileSize - pad * 2;

  return (
    <Group listening={listening}>
      {visibleDoors.map((door) => {
        const x = door.col * tileSize + pad;
        const y = door.row * tileSize + pad;
        const isOpen = Boolean(door.open);

        const handlePick = (e) => {
          if (!isGM || !onToggleDoor) return;
          e.cancelBubble = true;
          onToggleDoor(door);
        };

        return (
          <Group
            key={`door-${door.id}`}
            x={x}
            y={y}
            onClick={handlePick}
            onTap={handlePick}
          >
            <Rect
              width={inner}
              height={inner}
              cornerRadius={7}
              fill={isOpen ? 'rgba(74, 222, 128, 0.14)' : 'rgba(69, 36, 16, 0.86)'}
              stroke={isOpen ? '#4ADE80' : '#F59E0B'}
              strokeWidth={isOpen ? 1.8 : 2.2}
              dash={isOpen ? [5, 4] : undefined}
              perfectDrawEnabled={false}
            />
            {isOpen ? (
              <Line
                points={[6, inner - 5, inner - 6, 7]}
                stroke="rgba(134, 239, 172, 0.65)"
                strokeWidth={2}
                dash={[4, 4]}
                listening={false}
                perfectDrawEnabled={false}
              />
            ) : (
              <Line
                points={[6, inner / 2, inner - 6, inner / 2]}
                stroke="#FDE68A"
                strokeWidth={3}
                lineCap="round"
                listening={false}
                perfectDrawEnabled={false}
              />
            )}
            <Text
              text={isOpen ? '🔓' : '🚪'}
              x={0}
              y={inner * 0.14}
              width={inner}
              align="center"
              fontSize={16}
              listening={false}
              perfectDrawEnabled={false}
            />
            <Text
              text={isOpen ? 'OPEN' : 'DOOR'}
              x={0}
              y={inner - 13}
              width={inner}
              align="center"
              fontSize={8.5}
              fontStyle="bold"
              fontFamily="Cinzel"
              fill={isOpen ? '#86EFAC' : '#FDE68A'}
              stroke="#080A12"
              strokeWidth={2}
              fillAfterStrokeEnabled
              listening={false}
              perfectDrawEnabled={false}
            />
          </Group>
        );
      })}
    </Group>
  );
}

// หมุดประตูวาร์ปเชื่อมระหว่างฉาก (GM แตะเพื่อเปิดการ์ดวาร์ปข้ามฉากได้ทันที / ซ่อนในหมอกและช่อง unseen ฝั่งผู้เล่น)
export function MapPortalsOverlay({
  portals = [],
  scenes = [],
  isGM = false,
  visionMode = 'manual',
  visionStates = null,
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
    if (isGM) return portals;
    if (visionMode === 'dynamic' && visionStates) {
      return portals.filter((p) => {
        const st = visionStates.get(tileKey(p.col, p.row));
        return st && st !== 'unseen';
      });
    }
    if (fogEnabled && fogTiles?.length) {
      return portals.filter((p) => !isTileFogged(fogEnabled, fogTiles, p.col, p.row));
    }
    return portals;
  }, [portals, isGM, visionMode, visionStates, fogEnabled, fogTiles]);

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

// เลเยอร์หมอกบังตาแบบวาดมือ (Manual Fog of War)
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

// เลเยอร์แนวสายตาและความมืดอัตโนมัติ 3 ชั้น (Dynamic Vision: bright / dim / explored / unseen)
export function MapDynamicVisionOverlay({
  visionStates,
  cols,
  rows,
  isGM = false,
  tileSize,
}) {
  const tiles = useMemo(() => {
    if (!visionStates || visionStates.size === 0) return [];
    const out = [];
    for (let c = 0; c < cols; c++) {
      for (let r = 0; r < rows; r++) {
        const key = tileKey(c, r);
        const st = visionStates.get(key) || 'unseen';
        if (st === 'bright') continue;
        out.push({ key, col: c, row: r, state: st });
      }
    }
    return out;
  }, [visionStates, cols, rows]);

  if (tiles.length === 0) return null;

  return (
    <Group listening={false}>
      {tiles.map(({ key, col, row, state }) => {
        let fill = '#05070E';
        let opacity = 0.97;

        if (isGM) {
          // GM มองเห็นทั้งฉากได้เสมอ แต่แยกความเข้มเงาให้รู้ขอบเขตสายตาผู้เล่น
          if (state === 'unseen') {
            fill = '#080B1A';
            opacity = 0.48;
          } else if (state === 'explored') {
            fill = '#0C1226';
            opacity = 0.25;
          } else {
            fill = '#101830';
            opacity = 0.12;
          }
        } else {
          if (state === 'unseen') {
            fill = '#05070E';
            opacity = 0.97;
          } else if (state === 'explored') {
            fill = '#070A16';
            opacity = 0.68;
          } else {
            // dim light หรือ Darkvision: มองเห็นสลัวๆ
            fill = '#090D1D';
            opacity = 0.36;
          }
        }

        return (
          <Rect
            key={`vis-${key}`}
            x={col * tileSize}
            y={row * tileSize}
            width={tileSize + 1}
            height={tileSize + 1}
            fill={fill}
            opacity={opacity}
            perfectDrawEnabled={false}
          />
        );
      })}
    </Group>
  );
}

// กรอบไฮไลต์ช่องที่ปลายเมาส์/นิ้วของ GM กำลังชี้ในโหมดพู่กันหรือโหมดปักหมุด
export function MapBrushCursor({ hoverTile, toolMode = 'none', tileSize }) {
  if (!hoverTile || toolMode === 'none') return null;

  const colorMap = {
    wall_add: { fill: 'rgba(248, 113, 113, 0.28)', stroke: '#F87171' },
    low_obstacle_add: { fill: 'rgba(56, 189, 248, 0.28)', stroke: '#38BDF8' },
    wall_remove: { fill: 'rgba(253, 224, 71, 0.22)', stroke: '#FACC15' },
    door: { fill: 'rgba(245, 158, 11, 0.28)', stroke: '#F59E0B' },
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