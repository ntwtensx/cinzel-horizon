import { useEffect, useRef } from 'react';
import { Group, Circle, Text, Rect, Line } from 'react-konva';
import Konva from 'konva';
import { BOARD_CONFIG, gridToCenterPx, snapToGrid } from '@shared/gameRules.js';

function FloatingTurnArrow({ baseY, color }) {
  const arrowRef = useRef(null);

  useEffect(() => {
    const node = arrowRef.current;
    if (!node) return;
    const layer = node.getLayer();
    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const offset = Math.sin(frame.time * 0.0052) * 5;
      node.y(baseY + offset);
    }, layer);
    anim.start();
    return () => anim.stop();
  }, [baseY]);

  return (
    <Group ref={arrowRef} y={baseY} listening={false}>
      <Line
        points={[-8, -12, 8, -12, 0, 2]}
        closed
        fill={color || '#FACC15'}
        stroke="#FFFBEB"
        strokeWidth={1.6}
        shadowColor={color || '#FACC15'}
        shadowBlur={16}
        shadowOpacity={0.95}
      />
    </Group>
  );
}

export default function TokenNode({
  token,
  dragPreview,
  positionSyncNonce,
  isSelected,
  isActiveTurn,
  canDrag,
  cols,
  rows,
  onSelect,
  onDragStep,
  onDragFinish,
}) {
  const groupRef = useRef(null);
  const lastEmitRef = useRef(0);
  const tileSize = BOARD_CONFIG.TILE_SIZE;
  const radius = tileSize * 0.37;

  const basePos = gridToCenterPx(token.col, token.row, tileSize);
  const renderX = dragPreview ? dragPreview.x : basePos.x;
  const renderY = dragPreview ? dragPreview.y : basePos.y;

  // บังคับดึงตำแหน่ง Konva กลับช่องจริงทุกครั้งที่ Server ปฏิเสธการเดินหรือส่งพิกัดใหม่
  useEffect(() => {
    const node = groupRef.current;
    if (!node || dragPreview || node.isDragging()) return;
    node.position(basePos);
  }, [basePos.x, basePos.y, positionSyncNonce, dragPreview]);

  const hp = token.hp ?? 0;
  const maxHp = Math.max(1, token.maxHp ?? 1);
  const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
  const hpColor = hpRatio > 0.5 ? '#6EE7B7' : hpRatio > 0.25 ? '#F2C679' : '#FB7185';

  const statuses = token.statuses || [];
  const isDead = hp <= 0;
  const isStealth = statuses.some((s) => s.id === 'stealth');
  const isLocked = statuses.some((s) => s.lockMove);
  const statusIcons = statuses.map((s) => s.icon || '✦').slice(0, 4).join(' ');
  const hasTopStatus = Boolean(statusIcons);

  const hpText = `${hp}/${maxHp}${(token.shield || 0) > 0 ? ` 🛡️${token.shield}` : ''}`;
  const arrowBaseY = hasTopStatus ? -radius - 50 : -radius - 36;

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

    // หากถูกปฏิเสธ (เช่น ระยะเดินไม่พอ) ดีดรูปโทเคนกลับช่องเดิมทันที
    const accepted = onDragFinish(token, clampedCol, clampedRow);
    e.target.position(accepted === false ? basePos : finalPx);
  };

  return (
    <Group
      ref={groupRef}
      x={renderX}
      y={renderY}
      opacity={isDead ? 0.42 : isStealth ? 0.58 : 1}
      draggable={canDrag}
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
      {/* ลูกศรเรืองแสงลอยขึ้นลงบนหัวเมื่อถึงเทิร์นตัวนี้ */}
      {isActiveTurn && !isDead && (
        <FloatingTurnArrow baseY={arrowBaseY} color={token.color || '#FACC15'} />
      )}

      {/* ไอคอนสถานะบัฟ/ดีบัฟเหนือหลอดเลือด */}
      {hasTopStatus && (
        <Text
          text={statusIcons}
          x={-48}
          y={-radius - 38}
          width={96}
          align="center"
          fontSize={12}
          fill="#F5EFE6"
          shadowColor="#000000"
          shadowBlur={5}
          listening={false}
        />
      )}

      {/* เลขเลือด & โล่บนหัว (ซ่อน AC) */}
      <Text
        text={isDead ? 'สิ้นชีพ' : hpText}
        x={-48}
        y={-radius - 23}
        width={96}
        align="center"
        fontSize={10.5}
        fontStyle="bold"
        fontFamily="Noto Sans Thai"
        fill={isDead ? '#FDA4AF' : '#F5EFE6'}
        shadowColor="#000000"
        shadowBlur={5}
        listening={false}
      />

      {/* หลอดเลือดบนหัวโทเคน */}
      <Rect
        x={-24}
        y={-radius - 10}
        width={48}
        height={6}
        cornerRadius={3}
        fill="rgba(8, 10, 16, 0.9)"
        stroke="rgba(255, 255, 255, 0.16)"
        strokeWidth={0.8}
        listening={false}
      />
      <Rect
        x={-24}
        y={-radius - 10}
        width={48 * hpRatio}
        height={6}
        cornerRadius={3}
        fill={hpColor}
        listening={false}
      />

      {/* วงประสีเหลืองเตือนเมื่อโทเคนติดล็อกขาขยับไม่ได้ */}
      {isLocked && !isDead && (
        <Circle
          radius={radius + 4}
          stroke="#FACC15"
          strokeWidth={2}
          dash={[4, 3]}
          shadowColor="#FACC15"
          shadowBlur={10}
          listening={false}
        />
      )}

      {/* เส้นประวงเลือกเป้าหมายเมื่อคลิกโทเคน */}
      {isSelected && (
        <Circle
          radius={radius + 6}
          stroke="#F2C679"
          strokeWidth={2}
          dash={[6, 4]}
          shadowColor="#F2C679"
          shadowBlur={12}
          shadowOpacity={0.85}
          listening={false}
        />
      )}

      {/* วงเกราะป้องกันเมื่อมีโล่ */}
      {(token.shield || 0) > 0 && !isDead && (
        <Circle
          radius={radius + 2}
          stroke="#6EE7B7"
          strokeWidth={2}
          shadowColor="#6EE7B7"
          shadowBlur={10}
          listening={false}
        />
      )}

      {/* เหรียญโทเคนหลัก */}
      <Circle
        radius={radius}
        fill="#1D2030"
        stroke={isDead ? '#64748B' : isLocked ? '#FACC15' : token.color || '#F2C679'}
        strokeWidth={3}
        shadowColor="#000000"
        shadowBlur={10}
        shadowOpacity={0.55}
        shadowOffsetY={3}
      />

      {/* ไอคอนตัวละคร */}
      <Text
        text={isDead ? '💀' : token.icon || '✨'}
        fontSize={22}
        width={radius * 2}
        height={radius * 2}
        offsetX={radius}
        offsetY={radius}
        align="center"
        verticalAlign="middle"
        listening={false}
      />

      {/* ป้ายชื่อด้านล่างเหรียญ */}
      <Text
        text={token.name}
        x={-52}
        y={radius + 6}
        width={104}
        align="center"
        fontSize={11}
        fontFamily="Noto Sans Thai"
        fill={isDead ? '#94A3B8' : '#F5EFE6'}
        shadowColor="#000000"
        shadowBlur={4}
        listening={false}
      />
    </Group>
  );
}