import { useEffect, useMemo, useRef, useState } from 'react';
import { Stage, Layer, Rect, Line, Circle, Group, Text, Label, Tag } from 'react-konva';
import Konva from 'konva';
import {
  BOARD_CONFIG,
  getGridDistanceFt,
  gridToCenterPx,
  snapToGrid,
} from '@shared/gameRules.js';
import { useMapStore } from '../../store/useMapStore.js';
import { useRoomStore } from '../../store/useRoomStore.js';
import { useCombatStore } from '../../store/useCombatStore.js';
import { socketActions } from '../../hooks/useSocketSync.js';
import TokenNode from './TokenNode.jsx';

function getTouchDistance(t1, t2) {
  return Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
}

function getTouchCenter(t1, t2) {
  return {
    x: (t1.clientX + t2.clientX) / 2,
    y: (t1.clientY + t2.clientY) / 2,
  };
}

function PingRipple({ ping }) {
  const ringRef = useRef(null);

  useEffect(() => {
    const node = ringRef.current;
    if (!node) return;
    const tween = new Konva.Tween({
      node,
      duration: 1.25,
      radius: 56,
      opacity: 0,
      easing: Konva.Easings.EaseOut,
    });
    tween.play();
    return () => tween.destroy();
  }, []);

  return (
    <Group x={ping.x} y={ping.y} listening={false}>
      <Circle
        ref={ringRef}
        radius={8}
        stroke={ping.color || '#F2C679'}
        strokeWidth={3}
        opacity={0.95}
      />
      <Circle radius={4} fill={ping.color || '#F2C679'} />
      <Text
        text={ping.playerName}
        x={-40}
        y={10}
        width={80}
        align="center"
        fontSize={11}
        fontFamily="Noto Sans Thai"
        fill="#F2C679"
      />
    </Group>
  );
}

// ตัวเลขดาเมจ / ฮีล / สถานะลอยขึ้นจากตัวเป้าหมายเมื่อร่ายสกิล
function VfxFloatText({ x, y, text, color }) {
  const textRef = useRef(null);

  useEffect(() => {
    const node = textRef.current;
    if (!node) return;
    const tween = new Konva.Tween({
      node,
      duration: 1.35,
      y: y - 54,
      opacity: 0,
      easing: Konva.Easings.EaseOut,
    });
    tween.play();
    return () => tween.destroy();
  }, [y]);

  return (
    <Text
      ref={textRef}
      x={x - 56}
      y={y - 26}
      width={112}
      align="center"
      text={text}
      fontSize={17}
      fontStyle="bold"
      fontFamily="Cinzel"
      fill={color || '#F2C679'}
      shadowColor="#000000"
      shadowBlur={8}
      listening={false}
    />
  );
}

export default function BattleCanvas({ stageRef }) {
  const room = useRoomStore((s) => s.room);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const selectToken = useRoomStore((s) => s.selectToken);

  const map = useMapStore((s) => s.map);
  const tokens = useMapStore((s) => s.tokens);
  const dragPreviews = useMapStore((s) => s.dragPreviews);
  const pings = useMapStore((s) => s.pings);
  const vfxList = useMapStore((s) => s.vfxList);
  const commitTokenMove = useMapStore((s) => s.commitTokenMove);

  const combatActive = useCombatStore((s) => s.active);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const activeTurnTokenId = combatActive ? order[turnIndex]?.tokenId : null;

  const [viewport, setViewport] = useState({
    width: window.innerWidth,
    height: window.innerHeight,
  });
  const [ruler, setRuler] = useState(null);

  const initializedRef = useRef(false);
  const lastDistRef = useRef(0);
  const lastCenterRef = useRef(null);

  const tileSize = BOARD_CONFIG.TILE_SIZE;
  const cols = map?.cols || BOARD_CONFIG.DEFAULT_COLS;
  const rows = map?.rows || BOARD_CONFIG.DEFAULT_ROWS;
  const boardW = cols * tileSize;
  const boardH = rows * tileSize;

  useEffect(() => {
    const updateSize = () => {
      const vv = window.visualViewport;
      setViewport({
        width: Math.round(vv?.width || window.innerWidth),
        height: Math.round(vv?.height || window.innerHeight),
      });
    };
    window.addEventListener('resize', updateSize);
    window.visualViewport?.addEventListener('resize', updateSize);
    return () => {
      window.removeEventListener('resize', updateSize);
      window.visualViewport?.removeEventListener('resize', updateSize);
    };
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage || initializedRef.current) return;
    initializedRef.current = true;

    const isMobile = window.innerWidth <= 640;
    const initScale = isMobile ? 0.68 : 1;
    stage.scale({ x: initScale, y: initScale });
    stage.position({
      x: Math.round((window.innerWidth - boardW * initScale) / 2),
      y: Math.round((window.innerHeight - boardH * initScale) / 2),
    });
  }, [stageRef, boardW, boardH]);

  const gridLines = useMemo(() => {
    const lines = [];
    for (let c = 0; c <= cols; c++) {
      lines.push({ key: `v-${c}`, points: [c * tileSize, 0, c * tileSize, boardH] });
    }
    for (let r = 0; r <= rows; r++) {
      lines.push({ key: `h-${r}`, points: [0, r * tileSize, boardW, r * tileSize] });
    }
    return lines;
  }, [cols, rows, tileSize, boardW, boardH]);

  const emitPingAtPointer = () => {
    const stage = stageRef.current;
    if (!stage || !room?.code) return;
    const pointer = stage.getPointerPosition();
    if (!pointer) return;

    const transform = stage.getAbsoluteTransform().copy().invert();
    const pos = transform.point(pointer);
    if (pos.x >= 0 && pos.x <= boardW && pos.y >= 0 && pos.y <= boardH) {
      socketActions.sendPing({
        roomCode: room.code,
        x: pos.x,
        y: pos.y,
        color: '#F2C679',
      });
    }
  };

  const handleWheel = (e) => {
    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    const oldScale = stage.scaleX();
    const pointer = stage.getPointerPosition();
    const mousePointTo = {
      x: (pointer.x - stage.x()) / oldScale,
      y: (pointer.y - stage.y()) / oldScale,
    };

    const scaleBy = 1.08;
    const rawScale = e.evt.deltaY < 0 ? oldScale * scaleBy : oldScale / scaleBy;
    const newScale = Math.max(0.38, Math.min(2.2, rawScale));

    stage.scale({ x: newScale, y: newScale });
    stage.position({
      x: pointer.x - mousePointTo.x * newScale,
      y: pointer.y - mousePointTo.y * newScale,
    });
  };

  const handleTouchMove = (e) => {
    const touches = e.evt.touches;
    if (!touches || touches.length !== 2) return;

    e.evt.preventDefault();
    const stage = stageRef.current;
    if (!stage) return;

    if (stage.isDragging()) {
      stage.stopDrag();
    }

    const p1 = touches[0];
    const p2 = touches[1];
    const newCenter = getTouchCenter(p1, p2);
    const dist = getTouchDistance(p1, p2);

    if (!lastCenterRef.current || !lastDistRef.current) {
      lastCenterRef.current = newCenter;
      lastDistRef.current = dist;
      return;
    }

    const oldScale = stage.scaleX();
    const pointTo = {
      x: (newCenter.x - stage.x()) / oldScale,
      y: (newCenter.y - stage.y()) / oldScale,
    };

    const nextScale = Math.max(0.38, Math.min(2.2, oldScale * (dist / lastDistRef.current)));
    const dx = newCenter.x - lastCenterRef.current.x;
    const dy = newCenter.y - lastCenterRef.current.y;

    stage.scale({ x: nextScale, y: nextScale });
    stage.position({
      x: newCenter.x - pointTo.x * nextScale + dx,
      y: newCenter.y - pointTo.y * nextScale + dy,
    });

    lastDistRef.current = dist;
    lastCenterRef.current = newCenter;
  };

  const handleTouchEnd = () => {
    lastDistRef.current = 0;
    lastCenterRef.current = null;
  };

  const handleDragStep = (token, pos, shouldEmit) => {
    const snapped = snapToGrid(pos.x, pos.y, tileSize);
    const targetCol = Math.max(0, Math.min(cols - 1, snapped.col));
    const targetRow = Math.max(0, Math.min(rows - 1, snapped.row));
    const distFt = getGridDistanceFt(token.col, token.row, targetCol, targetRow);

    setRuler({
      from: gridToCenterPx(token.col, token.row, tileSize),
      to: pos,
      targetCol,
      targetRow,
      distFt,
      maxFt: token.speedFt || BOARD_CONFIG.DEFAULT_SPEED_FT,
    });

    if (shouldEmit && room?.code) {
      socketActions.dragPreview({
        roomCode: room.code,
        tokenId: token.id,
        x: pos.x,
        y: pos.y,
      });
    }
  };

  const handleDragFinish = (token, col, row) => {
    setRuler(null);
    commitTokenMove(token.id, col, row);

    if (room?.code) {
      socketActions.moveCommit({
        roomCode: room.code,
        tokenId: token.id,
        col,
        row,
      });
    }
  };

  const overSpeed = ruler && ruler.distFt > ruler.maxFt;
  const rulerColor = overSpeed ? '#FB7185' : '#F2C679';

  return (
    <Stage
      ref={stageRef}
      width={viewport.width}
      height={viewport.height}
      draggable
      onWheel={handleWheel}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onContextMenu={(e) => {
        e.evt.preventDefault();
        emitPingAtPointer();
      }}
      onDblTap={(e) => {
        if (e.target === e.target.getStage()) {
          emitPingAtPointer();
        }
      }}
      onMouseDown={(e) => {
        if (e.target === e.target.getStage()) selectToken(null);
      }}
      onTouchStart={(e) => {
        if (e.evt.touches?.length === 1 && e.target === e.target.getStage()) {
          selectToken(null);
        }
      }}
      style={{ cursor: 'grab' }}
    >
      {/* เลเยอร์ 1: พื้นกระดานและเส้นกริด */}
      <Layer listening={false}>
        <Rect
          x={0}
          y={0}
          width={boardW}
          height={boardH}
          fill="#191C29"
          cornerRadius={14}
          stroke="rgba(242, 198, 121, 0.35)"
          strokeWidth={2}
          shadowColor="#000000"
          shadowBlur={40}
          shadowOpacity={0.65}
        />

        {gridLines.map((line) => (
          <Line
            key={line.key}
            points={line.points}
            stroke="rgba(242, 198, 121, 0.09)"
            strokeWidth={1}
          />
        ))}

        {ruler && (
          <Rect
            x={ruler.targetCol * tileSize + 2}
            y={ruler.targetRow * tileSize + 2}
            width={tileSize - 4}
            height={tileSize - 4}
            cornerRadius={8}
            fill={overSpeed ? 'rgba(251, 113, 133, 0.16)' : 'rgba(242, 198, 121, 0.15)'}
            stroke={rulerColor}
            strokeWidth={1.5}
          />
        )}
      </Layer>

      {/* เลเยอร์ 2: ตัวละครทั้งหมดบนกระดาน */}
      <Layer>
        {tokens.map((token) => (
          <TokenNode
            key={token.id}
            token={token}
            dragPreview={dragPreviews[token.id]}
            isSelected={selectedTokenId === token.id}
            isActiveTurn={activeTurnTokenId === token.id}
            cols={cols}
            rows={rows}
            onSelect={selectToken}
            onDragStep={handleDragStep}
            onDragFinish={handleDragFinish}
          />
        ))}
      </Layer>

      {/* เลเยอร์ 3: ไม้บรรทัดระยะ, หมุดแสง Ping และตัวเลขดาเมจ/ฮีล VFX */}
      <Layer listening={false}>
        {ruler && ruler.distFt > 0 && (
          <Group>
            <Line
              points={[ruler.from.x, ruler.from.y, ruler.to.x, ruler.to.y]}
              stroke={rulerColor}
              strokeWidth={3}
              dash={[8, 6]}
              lineCap="round"
            />
            <Label
              x={(ruler.from.x + ruler.to.x) / 2}
              y={(ruler.from.y + ruler.to.y) / 2 - 14}
            >
              <Tag
                fill="#12141E"
                stroke={rulerColor}
                strokeWidth={1.5}
                cornerRadius={8}
                pointerDirection="down"
                pointerWidth={8}
                pointerHeight={5}
              />
              <Text
                text={`${ruler.distFt} / ${ruler.maxFt} ft`}
                padding={6}
                fontSize={12}
                fontStyle="bold"
                fontFamily="Cinzel"
                fill={rulerColor}
              />
            </Label>
          </Group>
        )}

        {pings.map((ping) => (
          <PingRipple key={ping.id} ping={ping} />
        ))}

        {vfxList.map((vfx) =>
          (vfx.targets || []).map((t, idx) => {
            const targetToken = tokens.find((tok) => tok.id === t.tokenId);
            if (!targetToken) return null;
            const pos = gridToCenterPx(targetToken.col, targetToken.row, tileSize);
            return (
              <VfxFloatText
                key={`${vfx.id}-${t.tokenId}-${idx}`}
                x={pos.x}
                y={pos.y - idx * 18}
                text={t.text}
                color={t.color}
              />
            );
          })
        )}
      </Layer>
    </Stage>
  );
}