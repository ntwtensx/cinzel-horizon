import { useRef } from 'react';
import { Group, Circle, Text, Rect } from 'react-konva';
import { BOARD_CONFIG, gridToCenterPx, snapToGrid } from '@shared/gameRules.js';

export default function TokenNode({
  token,
  dragPreview,
  isSelected,
  isActiveTurn,
  cols,
  rows,
  onSelect,
  onDragStep,
  onDragFinish,
}) {
  const lastEmitRef = useRef(0);
  const tileSize = BOARD_CONFIG.TILE_SIZE;
  const radius = tileSize * 0.37;

  const basePos = gridToCenterPx(token.col, token.row, tileSize);
  const renderX = dragPreview ? dragPreview.x : basePos.x;
  const renderY = dragPreview ? dragPreview.y : basePos.y;

  const hpRatio = Math.max(0, Math.min(1, token.hp / Math.max(1, token.maxHp)));
  const hpColor = hpRatio > 0.5 ? '#6EE7B7' : hpRatio > 0.25 ? '#F2C679' : '#FB7185';
  const statuses = token.statuses || [];
  const isStealth = statuses.some((s) => s.id === 'stealth');
  const isLocked = statuses.some((s) => s.lockMove);
  const statusIcons = statuses.map((s) => s.icon || '✦').slice(0, 4).join('');

  const handleDragStart = (e) => {
    e.cancelBubble = true;
    onSelect(token.id);
    onDragStep(token, { x: e.target.x(), y: e.target.y() }, false);
  };

  const handleDragMove = (e) => {
    e.cancelBubble = true;
    const x = e.target.x();
    const y = e.target.y();
    const now = performance.now();

    const shouldEmit = now - lastEmitRef.current >= 40;
    if (shouldEmit) lastEmitRef.current = now;

    onDragStep(token, { x, y }, shouldEmit);
  };

  const handleDragEnd = (e) => {
    e.cancelBubble = true;
    const snapped = snapToGrid(e.target.x(), e.target.y(), tileSize);
    const clampedCol = Math.max(0, Math.min(cols - 1, snapped.col));
    const clampedRow = Math.max(0, Math.min(rows - 1, snapped.row));
    const finalPx = gridToCenterPx(clampedCol, clampedRow, tileSize);

    e.target.position(finalPx);
    onDragFinish(token, clampedCol, clampedRow);
  };

  return (
    <Group
      x={renderX}
      y={renderY}
      opacity={token.hp <= 0 ? 0.38 : isStealth ? 0.58 : 1}
      draggable
      onClick={(e) => {
        e.cancelBubble = true;
        onSelect(token.id);
      }}
      onTap={(e) => {
        e.cancelBubble = true;
        onSelect(token.id);
      }}
      onDragStart={handleDragStart}
      onDragMove={handleDragMove}
      onDragEnd={handleDragEnd}
    >
      {/* วงแสงเทิร์นปัจจุบัน */}
      {isActiveTurn && (
        <Circle
          radius={radius + 9}
          stroke="#FACC15"
          strokeWidth={2.5}
          shadowColor="#FACC15"
          shadowBlur={18}
          shadowOpacity={0.95}
          listening={false}
        />
      )}

      {/* วงแสงออร่าเมื่อถูกคลิกเลือกเป็นเป้าหมาย */}
      {isSelected && (
        <Circle
          radius={radius + 5}
          stroke="#F2C679"
          strokeWidth={2}
          dash={[6, 4]}
          shadowColor="#F2C679"
          shadowBlur={12}
          shadowOpacity={0.85}
          listening={false}
        />
      )}

      {/* วงเกราะป้องกันเมื่อมีโล่ (เช่น Sylvan Shield / Epic Tale) */}
      {(token.shield || 0) > 0 && (
        <Circle
          radius={radius + 2}
          stroke="#6EE7B7"
          strokeWidth={2}
          shadowColor="#6EE7B7"
          shadowBlur={10}
          listening={false}
        />
      )}

      {/* ตัวเหรียญพื้นเข้ม */}
      <Circle
        radius={radius}
        fill="#1D2030"
        stroke={isLocked ? '#FACC15' : token.color || '#F2C679'}
        strokeWidth={3}
        shadowColor="#000000"
        shadowBlur={10}
        shadowOpacity={0.55}
        shadowOffsetY={3}
      />

      {/* ไอคอนตัวละคร */}
      <Text
        text={token.hp <= 0 ? '💀' : token.icon || '✨'}
        fontSize={22}
        width={radius * 2}
        height={radius * 2}
        offsetX={radius}
        offsetY={radius}
        align="center"
        verticalAlign="middle"
        listening={false}
      />

      {/* แถบไอคอนสถานะด้านบนหัว */}
      {(statusIcons || (token.shield || 0) > 0) && (
        <Text
          text={`${(token.shield || 0) > 0 ? `🛡️${token.shield} ` : ''}${statusIcons}`}
          x={-44}
          y={-radius - 16}
          width={88}
          align="center"
          fontSize={12}
          fill="#F5EFE6"
          shadowColor="#000000"
          shadowBlur={4}
          listening={false}
        />
      )}

      {/* หลอดเลือด */}
      <Rect
        x={-22}
        y={radius + 3}
        width={44}
        height={5}
        cornerRadius={3}
        fill="rgba(10, 12, 18, 0.85)"
        listening={false}
      />
      <Rect
        x={-22}
        y={radius + 3}
        width={44 * hpRatio}
        height={5}
        cornerRadius={3}
        fill={hpColor}
        listening={false}
      />

      {/* ป้ายชื่อตัวละคร */}
      <Text
        text={token.name}
        x={-48}
        y={radius + 10}
        width={96}
        align="center"
        fontSize={11}
        fontFamily="Noto Sans Thai"
        fill="#F5EFE6"
        shadowColor="#000000"
        shadowBlur={4}
        listening={false}
      />
    </Group>
  );
}