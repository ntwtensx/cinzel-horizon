import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Stage,
  Layer,
  Rect,
  Line,
  Circle,
  RegularPolygon,
  Group,
  Text,
  Label,
  Tag,
} from 'react-konva';
import Konva from 'konva';
import {
  BOARD_CONFIG,
  getGridDistanceFt,
  gridToCenterPx,
  snapToGrid,
} from '@shared/gameRules.js';
import { useAuthStore } from '../../store/useAuthStore.js';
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

function OverheadDiceVfx({ x, y, roll, color }) {
  const rootRef = useRef(null);
  const polyRef = useRef(null);
  const burstRef = useRef(null);
  const [displayText, setDisplayText] = useState(() => String(Math.ceil(Math.random() * 20)));
  const [phase, setPhase] = useState('spin');

  const accent = roll?.isNat20
    ? '#FACC15'
    : roll?.isNat1
      ? '#FB7185'
      : color || '#F2C679';

  useEffect(() => {
    const root = rootRef.current;
    const poly = polyRef.current;
    const burst = burstRef.current;
    if (!root || !poly) return;

    const layer = root.getLayer();
    let lastFlip = 0;
    let burstTriggered = false;

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;

      if (t < 600) {
        poly.rotation(t * 0.95);
        const pulse = 1 + Math.sin(t * 0.024) * 0.1;
        poly.scale({ x: pulse, y: pulse });
        if (t - lastFlip > 55) {
          lastFlip = t;
          setDisplayText(String(1 + Math.floor(Math.random() * 20)));
        }
      } else {
        if (!burstTriggered) {
          burstTriggered = true;
          setPhase('burst');
          setDisplayText(String(roll?.total ?? '★'));
          poly.rotation(0);
        }

        const dt = t - 600;
        if (burst && dt < 520) {
          const p = dt / 520;
          burst.radius(14 + p * 46);
          burst.opacity(1 - p);
        } else if (burst) {
          burst.opacity(0);
        }

        if (dt < 220) {
          const s = 1.42 - (dt / 220) * 0.34;
          poly.scale({ x: s, y: s });
        } else {
          poly.scale({ x: 1.08, y: 1.08 });
        }

        if (dt > 700) {
          const fade = Math.max(0, 1 - (dt - 700) / 480);
          root.opacity(fade);
          root.y(y - (dt - 700) * 0.045);
        }
      }
    }, layer);

    anim.start();
    return () => anim.stop();
  }, [roll, y]);

  const modLabel =
    phase === 'burst' && !roll?.auto && roll?.mod
      ? `${roll.base}${roll.mod > 0 ? `+${roll.mod}` : roll.mod}`
      : '';

  return (
    <Group ref={rootRef} x={x} y={y} listening={false}>
      <Circle
        ref={burstRef}
        radius={14}
        stroke={accent}
        strokeWidth={3.5}
        opacity={0}
        shadowColor={accent}
        shadowBlur={24}
      />

      <RegularPolygon
        ref={polyRef}
        sides={6}
        radius={20}
        fill={phase === 'burst' ? '#151828' : '#1E2236'}
        stroke={accent}
        strokeWidth={phase === 'burst' ? 3 : 2.2}
        shadowColor={accent}
        shadowBlur={phase === 'burst' ? 28 : 18}
        shadowOpacity={0.95}
      />

      <Text
        text={displayText}
        x={-28}
        y={-11}
        width={56}
        align="center"
        fontSize={phase === 'burst' ? 19 : 15}
        fontStyle="bold"
        fontFamily="Cinzel"
        fill={phase === 'burst' ? '#FFFBEB' : accent}
        stroke="#0A0C12"
        strokeWidth={3}
        fillAfterStrokeEnabled
      />

      {modLabel && (
        <Text
          text={roll?.isNat20 ? 'NAT 20!' : roll?.isNat1 ? 'NAT 1!' : modLabel}
          x={-44}
          y={22}
          width={88}
          align="center"
          fontSize={10.5}
          fontStyle="bold"
          fontFamily="Cinzel"
          fill={accent}
          stroke="#0A0C12"
          strokeWidth={2.5}
          fillAfterStrokeEnabled
        />
      )}
    </Group>
  );
}

function VfxFloatText({ x, y, text, color, kind, delayMs = 0 }) {
  const groupRef = useRef(null);

  useEffect(() => {
    const node = groupRef.current;
    if (!node) return;

    node.opacity(0);
    node.scale({ x: 0.55, y: 0.55 });

    let popTween = null;
    let floatTween = null;

    const timer = setTimeout(() => {
      if (!groupRef.current) return;
      node.opacity(1);

      popTween = new Konva.Tween({
        node,
        duration: 0.2,
        scaleX: 1.18,
        scaleY: 1.18,
        easing: Konva.Easings.BackEaseOut,
        onFinish: () => {
          if (!groupRef.current) return;
          floatTween = new Konva.Tween({
            node,
            duration: 1.15,
            y: y - 58,
            scaleX: 1,
            scaleY: 1,
            opacity: 0,
            easing: Konva.Easings.EaseOut,
          });
          floatTween.play();
        },
      });
      popTween.play();
    }, delayMs);

    return () => {
      clearTimeout(timer);
      popTween?.destroy();
      floatTween?.destroy();
    };
  }, [y, delayMs]);

  const isBig = kind === 'crit' || kind === 'miss' || kind === 'damage';

  return (
    <Group ref={groupRef} x={x} y={y - 24} listening={false}>
      <Text
        x={-84}
        y={-14}
        width={168}
        align="center"
        text={text}
        fontSize={kind === 'crit' ? 25 : isBig ? 22 : 16}
        fontStyle="bold"
        fontFamily={kind === 'status' ? 'Noto Sans Thai' : 'Cinzel'}
        fill={color || '#F2C679'}
        stroke="#090B12"
        strokeWidth={4.5}
        fillAfterStrokeEnabled
        shadowColor={color || '#000000'}
        shadowBlur={kind === 'crit' ? 18 : 10}
      />
    </Group>
  );
}

export default function BattleCanvas({ stageRef }) {
  const session = useAuthStore((s) => s.session);
  const room = useRoomStore((s) => s.room);
  const gmBypass = useRoomStore((s) => s.gmBypass);
  const selectedTokenId = useRoomStore((s) => s.selectedTokenId);
  const selectToken = useRoomStore((s) => s.selectToken);

  const map = useMapStore((s) => s.map);
  const tokens = useMapStore((s) => s.tokens);
  const dragPreviews = useMapStore((s) => s.dragPreviews);
  const pings = useMapStore((s) => s.pings);
  const vfxList = useMapStore((s) => s.vfxList);
  const positionSyncNonce = useMapStore((s) => s.positionSyncNonce);
  const commitTokenMove = useMapStore((s) => s.commitTokenMove);

  const combatPhase = useCombatStore((s) => s.phase);
  const order = useCombatStore((s) => s.order);
  const turnIndex = useCombatStore((s) => s.turnIndex);
  const activeEntry = combatPhase === 'active' ? order[turnIndex] : null;
  const activeTurnTokenId = activeEntry?.tokenId || null;

  const isGM = session?.mode === 'gm';
  const myCharacterId = session?.character?.blueprint?.id || '';
  const myNameTh = session?.character?.blueprint?.nameTh || '';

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

  const getRemainingMoveFt = (token) => {
    if (combatPhase === 'active' && activeEntry?.tokenId === token.id) {
      return Number(activeEntry.movementLeftFt ?? token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
    }
    return Number(token.speedFt ?? BOARD_CONFIG.DEFAULT_SPEED_FT);
  };

  // บังคับกติกาเดินทั้งผู้เล่น และ GM ในฉากต่อสู้ (เว้นเปิดปุ่ม gmBypass)
  const canDragToken = (token) => {
    const inCombatPhase = combatPhase === 'active' || combatPhase === 'rolling';

    if (isGM) {
      if (gmBypass || !inCombatPhase) return true;
      if ((token.hp ?? 0) <= 0) return false;
      if (combatPhase === 'rolling') return false;
      if ((token.statuses || []).some((s) => s.lockMove)) return false;
      if (combatPhase === 'active' && token.role !== 'npc') {
        if (activeTurnTokenId !== token.id) return false;
        if (getRemainingMoveFt(token) <= 0) return false;
      }
      return true;
    }

    const isMine =
      (myCharacterId && token.characterId === myCharacterId) ||
      (myNameTh && token.name === myNameTh);
    if (!isMine) return false;
    if ((token.hp ?? 0) <= 0) return false;
    if (combatPhase === 'rolling') return false;
    if (combatPhase === 'active') {
      if (activeTurnTokenId !== token.id) return false;
      if (getRemainingMoveFt(token) <= 0) return false;
    }
    if ((token.statuses || []).some((s) => s.lockMove)) return false;
    return true;
  };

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

    const usePoolForRuler =
      combatPhase === 'active' && token.role !== 'npc' && (!isGM || !gmBypass);
    const maxFt = usePoolForRuler
      ? getRemainingMoveFt(token)
      : token.speedFt || BOARD_CONFIG.DEFAULT_SPEED_FT;

    setRuler({
      from: gridToCenterPx(token.col, token.row, tileSize),
      to: pos,
      targetCol,
      targetRow,
      distFt,
      maxFt,
    });

    if (shouldEmit && room?.code) {
      socketActions.dragPreview({
        roomCode: room.code,
        tokenId: token.id,
        characterId: token.characterId || '',
        x: pos.x,
        y: pos.y,
      });
    }
  };

  const handleDragFinish = (token, col, row) => {
    setRuler(null);

    const enforceMovePool =
      combatPhase === 'active' && token.role !== 'npc' && (!isGM || !gmBypass);

    if (enforceMovePool) {
      const distFt = getGridDistanceFt(token.col, token.row, col, row);
      const moveLeft = getRemainingMoveFt(token);
      if (distFt > moveLeft) {
        useRoomStore
          .getState()
          .setError(
            `👣 ${token.name} ระยะเดินไม่พอ! เหลืออีก ${moveLeft} ft ในเทิร์นนี้ (พยายามเดิน ${distFt} ft)`
          );
        commitTokenMove(token.id, token.col, token.row);
        return false;
      }
    }

    commitTokenMove(token.id, col, row);

    if (room?.code) {
      socketActions.moveCommit({
        roomCode: room.code,
        tokenId: token.id,
        col,
        row,
        gmBypass: isGM ? gmBypass : false,
      });
    }
    return true;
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

      <Layer>
        {tokens.map((token) => (
          <TokenNode
            key={token.id}
            token={token}
            dragPreview={dragPreviews[token.id]}
            positionSyncNonce={positionSyncNonce}
            isSelected={selectedTokenId === token.id}
            isActiveTurn={activeTurnTokenId === token.id}
            canDrag={canDragToken(token)}
            cols={cols}
            rows={rows}
            onSelect={selectToken}
            onDragStep={handleDragStep}
            onDragFinish={handleDragFinish}
          />
        ))}
      </Layer>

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

        {vfxList.map((vfx) => {
          if (!vfx.casterId || !vfx.casterRoll) return null;
          const caster = tokens.find((tok) => tok.id === vfx.casterId);
          if (!caster) return null;
          const pos = gridToCenterPx(caster.col, caster.row, tileSize);
          return (
            <OverheadDiceVfx
              key={`dice-${vfx.id}`}
              x={pos.x}
              y={pos.y - 72}
              roll={vfx.casterRoll}
              color={vfx.color}
            />
          );
        })}

        {vfxList.map((vfx) =>
          (vfx.targets || []).map((t, idx) => {
            const targetToken = tokens.find((tok) => tok.id === t.tokenId);
            if (!targetToken) return null;
            const pos = gridToCenterPx(targetToken.col, targetToken.row, tileSize);
            return (
              <VfxFloatText
                key={`hit-${vfx.id}-${t.tokenId}-${idx}`}
                x={pos.x}
                y={pos.y - idx * 24}
                text={t.text}
                color={t.color}
                kind={t.kind}
                delayMs={vfx.casterRoll ? 580 : 0}
              />
            );
          })
        )}
      </Layer>
    </Stage>
  );
}