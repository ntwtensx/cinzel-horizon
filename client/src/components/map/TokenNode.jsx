import { useEffect, useMemo, useRef, useState } from 'react';
import { Group, Circle, Text, Rect, Line, Image as KonvaImage } from 'react-konva';
import Konva from 'konva';
import { BOARD_CONFIG, gridToCenterPx, snapToGrid } from '@shared/gameRules.js';
import { CHARACTER_LIST, getCharacterBlueprint } from '@shared/characters/index.js';

// แคชลาย Texture ขอบเหรียญวงกลมแบบแกะสลักตามชุด 3 สี (วาดครั้งเดียวต่อตัวละคร ลื่นบนมือถือ)
const RIM_TEXTURE_CACHE = new Map();

function getOrCreateRimTexture(palette, outerRadius, innerRadius) {
  if (typeof document === 'undefined') return null;

  const key = `${palette.join('|')}_${outerRadius}_${innerRadius}`;
  if (RIM_TEXTURE_CACHE.has(key)) {
    return RIM_TEXTURE_CACHE.get(key);
  }

  const dpr = 2;
  const pad = 4;
  const size = Math.ceil((outerRadius + pad) * 2);
  const canvas = document.createElement('canvas');
  canvas.width = size * dpr;
  canvas.height = size * dpr;

  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);

  const cx = size / 2;
  const cy = size / 2;
  const [c1, c2, c3] = palette;

  ctx.save();
  // สร้างหน้ากากวงแหวน (เฉพาะขอบเหรียญรอบนอกถึงขอบใน)
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius, 0, Math.PI * 2);
  ctx.arc(cx, cy, innerRadius, 0, Math.PI * 2, true);
  ctx.clip();

  // 1. พื้นโลหะไล่สีตามพาเลตต์ 3 สีของตัวละคร
  const metalGrad = ctx.createLinearGradient(
    cx - outerRadius,
    cy - outerRadius,
    cx + outerRadius,
    cy + outerRadius
  );
  metalGrad.addColorStop(0, c2);
  metalGrad.addColorStop(0.28, c1);
  metalGrad.addColorStop(0.55, c3);
  metalGrad.addColorStop(0.82, c2);
  metalGrad.addColorStop(1, c1);
  ctx.fillStyle = metalGrad;
  ctx.fillRect(0, 0, size, size);

  // 2. ลวดลาย Texture โลหะขัดเงา + เกลียวเส้นละเอียดรอบวงแหวน
  for (let i = 0; i < 36; i++) {
    const angle = (i / 36) * Math.PI * 2;
    const isMajor = i % 3 === 0;
    const rStart = innerRadius + (isMajor ? 0.8 : 1.6);
    const rEnd = outerRadius - (isMajor ? 0.8 : 1.8);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * rStart, cy + Math.sin(angle) * rStart);
    ctx.lineTo(cx + Math.cos(angle) * rEnd, cy + Math.sin(angle) * rEnd);
    ctx.strokeStyle = isMajor ? 'rgba(10, 12, 20, 0.42)' : 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = isMajor ? 1.25 : 0.75;
    ctx.stroke();
  }

  // 3. วงเส้นแกะสลักประดับตรงกลางขอบ (Filigree Beading)
  const midR = (outerRadius + innerRadius) / 2;
  ctx.beginPath();
  ctx.arc(cx, cy, midR, 0, Math.PI * 2);
  ctx.setLineDash([2.4, 2.6]);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.setLineDash([]);

  // 4. เงาความนูน 3 มิติ (แสงเฉียงซ้ายบน / เงาขวาล่าง)
  const bevelGrad = ctx.createLinearGradient(
    cx - outerRadius,
    cy - outerRadius,
    cx + outerRadius,
    cy + outerRadius
  );
  bevelGrad.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  bevelGrad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  bevelGrad.addColorStop(1, 'rgba(0, 0, 0, 0.48)');
  ctx.fillStyle = bevelGrad;
  ctx.fillRect(0, 0, size, size);
  ctx.restore();

  // 5. เส้นขอบนอก-ในคมชัด
  ctx.beginPath();
  ctx.arc(cx, cy, outerRadius - 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(10, 12, 20, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx, cy, innerRadius + 0.5, 0, Math.PI * 2);
  ctx.strokeStyle = c2;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // 6. หมุดอัญมณีทรงข้าวหลามตัดประดับ 4 ทิศ (เหนือ ใต้ ออก ตก)
  const gemAngles = [0, Math.PI / 2, Math.PI, (Math.PI * 3) / 2];
  for (const ang of gemAngles) {
    const gx = cx + Math.cos(ang) * midR;
    const gy = cy + Math.sin(ang) * midR;
    ctx.save();
    ctx.translate(gx, gy);
    ctx.rotate(ang + Math.PI / 4);
    ctx.fillStyle = c2;
    ctx.strokeStyle = 'rgba(12, 14, 22, 0.9)';
    ctx.lineWidth = 1.1;
    ctx.fillRect(-2.4, -2.4, 4.8, 4.8);
    ctx.strokeRect(-2.4, -2.4, 4.8, 4.8);
    ctx.restore();
  }

  const entry = { canvas, size };
  RIM_TEXTURE_CACHE.set(key, entry);
  return entry;
}

// โหลดรูปตัวละครสำหรับวาดลง Konva (คืนค่า null หากยังไม่วางไฟล์รูป)
function useLoadedImage(src) {
  const [img, setImg] = useState(null);

  useEffect(() => {
    if (!src) {
      setImg(null);
      return;
    }
    let active = true;
    const image = new window.Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => {
      if (active && image.naturalWidth > 0) setImg(image);
    };
    image.onerror = () => {
      if (active) setImg(null);
    };
    image.src = src;
    return () => {
      active = false;
    };
  }, [src]);

  return img;
}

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

  // สัดส่วนเหรียญวงกลมโฉมใหม่ (ขอบนอกลวดลาย + วงรูปด้านใน)
  const outerRadius = tileSize * 0.43; // ~27.5px
  const innerRadius = tileSize * 0.34; // ~21.8px

  // ดึงพิมพ์เขียวสดจาก shared/characters เพื่อให้สี 3 เฉดและรูปอัปเดตทันทีแม้เป็นโทเคนเก่าใน DB
  const blueprint = useMemo(() => {
    if (token.characterId) {
      const byId = getCharacterBlueprint(token.characterId);
      if (byId) return byId;
    }
    return CHARACTER_LIST.find((c) => c.nameTh === token.name || c.name === token.name) || null;
  }, [token.characterId, token.name]);

  const hp = token.hp ?? 0;
  const maxHp = Math.max(1, token.maxHp ?? 1);
  const hpRatio = Math.max(0, Math.min(1, hp / maxHp));
  const hpColor = hpRatio > 0.5 ? '#6EE7B7' : hpRatio > 0.25 ? '#F2C679' : '#FB7185';
  const isDead = hp <= 0;

  // พาเลตต์ 3 สีของเหรียญ (ฮีโร่อิงจากพาเลตต์รูปตัวละคร, มอนสเตอร์/ชาวบ้านมีโทนเฉพาะ)
  const palette = useMemo(() => {
    if (isDead) return ['#475569', '#94A3B8', '#334155'];
    if (blueprint?.palette?.length === 3) return blueprint.palette;
    if (token.role === 'monster') return ['#881337', '#FB7185', '#4C0519'];
    if (token.role === 'npc') return ['#0F766E', '#A7F3D0', '#134E4A'];
    const base = token.color || '#F2C679';
    return [base, '#FFF3D1', '#3B3F58'];
  }, [isDead, blueprint, token.role, token.color]);

  const accentColor = blueprint?.color || palette[1] || token.color || '#F2C679';
  const avatarSrc = blueprint?.avatar || token.avatar || '';
  const portraitImg = useLoadedImage(isDead ? '' : avatarSrc);

  const rimTex = useMemo(
    () => getOrCreateRimTexture(palette, outerRadius, innerRadius),
    [palette, outerRadius, innerRadius]
  );

  // คำนวณสเกลแบบ Cover ให้รูปตัวละครเต็มวงกลมและโฟกัสใบหน้าไม่โดนตัด
  const portraitRect = useMemo(() => {
    if (!portraitImg) return null;
    const diameter = innerRadius * 2;
    const scale = Math.max(
      diameter / portraitImg.naturalWidth,
      diameter / portraitImg.naturalHeight
    );
    const width = portraitImg.naturalWidth * scale;
    const height = portraitImg.naturalHeight * scale;
    const extraH = height - diameter;
    return {
      x: -width / 2,
      y: -innerRadius - extraH * 0.22,
      width,
      height,
    };
  }, [portraitImg, innerRadius]);

  const basePos = gridToCenterPx(token.col, token.row, tileSize);
  const renderX = dragPreview ? dragPreview.x : basePos.x;
  const renderY = dragPreview ? dragPreview.y : basePos.y;

  useEffect(() => {
    const node = groupRef.current;
    if (!node || dragPreview || node.isDragging()) return;
    node.position(basePos);
  }, [basePos.x, basePos.y, positionSyncNonce, dragPreview]);

  const statuses = token.statuses || [];
  const isStealth = statuses.some((s) => s.id === 'stealth');
  const isLocked = statuses.some((s) => s.lockMove);
  const statusIcons = statuses.map((s) => s.icon || '✦').slice(0, 4).join(' ');
  const hasTopStatus = Boolean(statusIcons);

  const hpText = `${hp}/${maxHp}${(token.shield || 0) > 0 ? ` 🛡️${token.shield}` : ''}`;
  const arrowBaseY = hasTopStatus ? -outerRadius - 49 : -outerRadius - 35;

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

    const accepted = onDragFinish(token, clampedCol, clampedRow);
    e.target.position(accepted === false ? basePos : finalPx);
  };

  return (
    <Group
      ref={groupRef}
      x={renderX}
      y={renderY}
      opacity={isDead ? 0.46 : isStealth ? 0.6 : 1}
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
        <FloatingTurnArrow baseY={arrowBaseY} color={accentColor} />
      )}

      {/* ไอคอนสถานะบัฟ/ดีบัฟเหนือหลอดเลือด */}
      {hasTopStatus && (
        <Text
          text={statusIcons}
          x={-48}
          y={-outerRadius - 37}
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
        y={-outerRadius - 22}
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
        y={-outerRadius - 9}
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
        y={-outerRadius - 9}
        width={48 * hpRatio}
        height={6}
        cornerRadius={3}
        fill={hpColor}
        listening={false}
      />

      {/* วงแสงเรืองอ่อนๆ ตามสีประจำตัวเมื่อถึงเทิร์นหรือถูกเลือก */}
      {(isActiveTurn || isSelected) && !isDead && (
        <Circle
          radius={outerRadius + 4}
          stroke={isSelected ? '#F2C679' : accentColor}
          strokeWidth={isSelected ? 2.2 : 1.8}
          dash={isSelected ? [6, 4] : undefined}
          shadowColor={isSelected ? '#F2C679' : accentColor}
          shadowBlur={16}
          shadowOpacity={0.9}
          listening={false}
        />
      )}

      {/* วงประสีเหลืองเตือนเมื่อติดล็อกขา */}
      {isLocked && !isDead && (
        <Circle
          radius={outerRadius + 2.5}
          stroke="#FACC15"
          strokeWidth={2}
          dash={[4, 3]}
          shadowColor="#FACC15"
          shadowBlur={10}
          listening={false}
        />
      )}

      {/* วงเกราะป้องกันเมื่อมีโล่ */}
      {(token.shield || 0) > 0 && !isDead && (
        <Circle
          radius={outerRadius + 1.5}
          stroke="#6EE7B7"
          strokeWidth={2}
          shadowColor="#6EE7B7"
          shadowBlur={12}
          listening={false}
        />
      )}

      {/* เงาใต้เหรียญ */}
      <Circle
        radius={outerRadius}
        fill="#10131E"
        shadowColor="#000000"
        shadowBlur={14}
        shadowOpacity={0.7}
        shadowOffsetY={4}
      />

      {/* พื้นหลังวงกลมด้านใน + รูปภาพตัวละครตัดขอบวงกลม */}
      <Group
        clipFunc={(ctx) => {
          ctx.arc(0, 0, innerRadius, 0, Math.PI * 2, false);
        }}
        listening={false}
      >
        <Circle
          radius={innerRadius}
          fillRadialGradientStartPoint={{ x: -6, y: -6 }}
          fillRadialGradientStartRadius={2}
          fillRadialGradientEndPoint={{ x: 0, y: 0 }}
          fillRadialGradientEndRadius={innerRadius}
          fillRadialGradientColorStops={[0, palette[0], 1, '#121521']}
        />

        {portraitImg && portraitRect ? (
          <KonvaImage
            image={portraitImg}
            x={portraitRect.x}
            y={portraitRect.y}
            width={portraitRect.width}
            height={portraitRect.height}
          />
        ) : (
          <Text
            text={isDead ? '💀' : token.icon || '✨'}
            fontSize={22}
            width={innerRadius * 2}
            height={innerRadius * 2}
            offsetX={innerRadius}
            offsetY={innerRadius}
            align="center"
            verticalAlign="middle"
          />
        )}

        {/* เงาขอบในให้รูปกลืนกับกรอบโลหะอย่างเป็นธรรมชาติ */}
        <Circle
          radius={innerRadius}
          stroke="rgba(8, 10, 16, 0.72)"
          strokeWidth={3}
        />
      </Group>

      {/* เลเยอร์ขอบเหรียญ Texture ลวดลายแกะสลัก + หมุด 4 ทิศตามพาเลตต์ 3 สี */}
      {rimTex && (
        <KonvaImage
          image={rimTex.canvas}
          x={-rimTex.size / 2}
          y={-rimTex.size / 2}
          width={rimTex.size}
          height={rimTex.size}
          listening={false}
        />
      )}

      {/* ป้ายชื่อด้านล่างเหรียญ */}
      <Text
        text={token.name}
        x={-52}
        y={outerRadius + 5}
        width={104}
        align="center"
        fontSize={11}
        fontFamily="Noto Sans Thai"
        fill={isDead ? '#94A3B8' : '#F5EFE6'}
        shadowColor="#000000"
        shadowBlur={5}
        listening={false}
      />
    </Group>
  );
}