import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Group,
  Image as KonvaImage,
  Line,
  Rect,
  RegularPolygon,
  Star,
  Text,
} from 'react-konva';
import Konva from 'konva';
import { getStatTheme } from '@shared/statTheme.js';
import { getGlowSprite } from './vfx/vfxPrimitives.js';

// เหลี่ยมสามเหลี่ยมด้านในทรง D20 (รัศมี 21)
const D20_INNER_TRI = [0, -15, 13.5, 9.5, -13.5, 9.5];

export default function OverheadDiceVfx({
  x,
  y,
  roll,
  color,
  outcome,
  spinMs = 560,
  isFreeRoll = false,
}) {
  const rootRef = useRef(null);
  const dieGroupRef = useRef(null);
  const polyRef = useRef(null);
  const glowRef = useRef(null);
  const auraOuterRef = useRef(null);
  const auraInnerRef = useRef(null);
  const burstRef = useRef(null);
  const bonusGroupRef = useRef(null);
  const discardGroupRef = useRef(null);
  const badgeGroupRef = useRef(null);
  const badgeRectRef = useRef(null);
  const badgeTextRef = useRef(null);
  const rainbowStarsRef = useRef(null);

  const [displayText, setDisplayText] = useState(() => String(Math.ceil(Math.random() * 20)));
  const [phase, setPhase] = useState('spin'); // 'spin' | 'bonus' | 'locked'

  const statKey = String(roll?.statKey || 'D20').toUpperCase();
  const statTheme = useMemo(() => getStatTheme(statKey), [statKey]);

  const modNum = Number(roll?.mod || 0);
  const hasBonusStep = Boolean(
    isFreeRoll &&
      modNum !== 0 &&
      roll?.base !== null &&
      roll?.base !== undefined
  );
  const bonusDurationMs = hasBonusStep ? 400 : 0;
  const revealMs = spinMs + bonusDurationMs;

  const isCrit = outcome === 'crit' || Boolean(roll?.isNat20);
  const isFumble = outcome === 'fumble' || Boolean(roll?.isNat1);
  const isSuccess = !isCrit && !isFumble && outcome === 'success';
  const isFailed = !isCrit && !isFumble && outcome === 'failed';
  const hasSideBadge = isCrit || isFumble || isSuccess || isFailed;

  const isPairRoll =
    Array.isArray(roll?.rolls) &&
    roll.rolls.length === 2 &&
    (roll.mode === 'avs' || roll.mode === 'dis');

  const discardedRoll = useMemo(() => {
    if (!isPairRoll) return null;
    const [r1, r2] = roll.rolls;
    return r1 === roll.base ? r2 : r1;
  }, [isPairRoll, roll]);

  const palette = useMemo(() => {
    const statColor = roll?.statColor || statTheme.color || color || '#F2C679';
    if (isCrit) {
      return {
        dieFill: '#19142B',
        dieStroke: '#FACC15',
        dieText: '#FFFBEB',
        auraColor: '#FACC15',
        badgeText: '★ NAT 20!',
        badgeBg: '#161128',
        badgeStroke: '#FACC15',
        badgeTextColor: '#FFFBEB',
        badgeWidth: 96,
      };
    }
    if (isFumble) {
      return {
        dieFill: '#475569',
        dieStroke: '#94A3B8',
        dieText: '#E2E8F0',
        auraColor: '#EF4444',
        badgeText: '☠ NAT 1!',
        badgeBg: '#475569',
        badgeStroke: '#EF4444',
        badgeTextColor: '#E2E8F0',
        badgeWidth: 84,
      };
    }
    if (isSuccess) {
      return {
        dieFill: '#0B2D24',
        dieStroke: '#FACC15',
        dieText: '#FFFBEB',
        auraColor: '#34D399',
        badgeText: '✓ SUCCESS',
        badgeBg: '#064E3B',
        badgeStroke: '#FACC15',
        badgeTextColor: '#6EE7B7',
        badgeWidth: 94,
      };
    }
    if (isFailed) {
      return {
        dieFill: '#334155',
        dieStroke: '#EF4444',
        dieText: '#FCA5A5',
        auraColor: '#EF4444',
        badgeText: '✕ FAILED',
        badgeBg: '#334155',
        badgeStroke: '#F87171',
        badgeTextColor: '#FCA5A5',
        badgeWidth: 86,
      };
    }
    return {
      dieFill: '#141828',
      dieStroke: statColor,
      dieText: '#FFFBEB',
      auraColor: statColor,
      badgeText: '',
      badgeBg: '#141828',
      badgeStroke: statColor,
      badgeTextColor: '#FFFBEB',
      badgeWidth: 86,
    };
  }, [isCrit, isFumble, isSuccess, isFailed, roll?.statColor, statTheme.color, color]);

  // ใช้ Sprite แสงฟุ้งจาก Cache แทน shadowBlur (ลื่น 60fps บนมือถือ)
  const glowColor = phase === 'locked' ? palette.auraColor : statTheme.color;
  const glowSprite = useMemo(() => getGlowSprite(glowColor), [glowColor]);

  useEffect(() => {
    const root = rootRef.current;
    const dieGroup = dieGroupRef.current;
    const poly = polyRef.current;
    const glow = glowRef.current;
    const burst = burstRef.current;
    const auraOuter = auraOuterRef.current;
    const auraInner = auraInnerRef.current;
    const bonusGroup = bonusGroupRef.current;
    const discardGroup = discardGroupRef.current;
    const badgeGroup = badgeGroupRef.current;
    const badgeRect = badgeRectRef.current;
    const badgeText = badgeTextRef.current;
    const starsGroup = rainbowStarsRef.current;
    if (!root || !dieGroup || !poly) return;

    const layer = root.getLayer();
    let lastFlip = 0;
    let enteredBonus = false;
    let locked = false;

    const anim = new Konva.Animation((frame) => {
      if (!frame) return;
      const t = frame.time;

      // จังหวะ 1: หมุนสุ่มเลข
      if (t < spinMs) {
        dieGroup.rotation(t * 0.96);
        const pulse = 1 + Math.sin(t * 0.025) * 0.09;
        dieGroup.scale({ x: pulse, y: pulse });
        if (glow) glow.opacity(0.45 + Math.sin(t * 0.02) * 0.14);
        if (t - lastFlip > 52) {
          lastFlip = t;
          setDisplayText(String(1 + Math.floor(Math.random() * 20)));
        }
        return;
      }

      // จังหวะ 2 (ทอยอิสระที่มีโบนัส): ล็อกหน้าเต๋าเพียวๆ แล้วป้าย +โบนัส พุ่งสไลด์เข้ารวมร่าง
      if (hasBonusStep && t < revealMs) {
        if (!enteredBonus) {
          enteredBonus = true;
          setPhase('bonus');
          setDisplayText(String(roll?.base ?? roll?.total ?? '★'));
          dieGroup.rotation(0);
        }
        const bp = Math.min(1, (t - spinMs) / bonusDurationMs);
        const pop = 1.18 - bp * 0.12;
        dieGroup.scale({ x: pop, y: pop });
        if (glow) glow.opacity(0.65 + bp * 0.25);

        if (bonusGroup) {
          // สไลด์จากขวา (x: 42) พุ่งเข้ากลางลูกเต๋า (x: 0)
          const easeIn = bp * bp;
          bonusGroup.x(42 * (1 - easeIn));
          bonusGroup.opacity(bp < 0.2 ? bp / 0.2 : bp < 0.82 ? 1 : Math.max(0, 1 - (bp - 0.82) / 0.18));
          const bsc = 1.15 - easeIn * 0.45;
          bonusGroup.scale({ x: bsc, y: bsc });
        }
        return;
      }

      // จังหวะ 3: ระเบิดแสง & แสดงเลขผลลัพธ์สุทธิ
      if (!locked) {
        locked = true;
        setPhase('locked');
        setDisplayText(String(roll?.total ?? '★'));
        dieGroup.rotation(0);
        if (bonusGroup) bonusGroup.opacity(0);
      }

      const dt = t - revealMs;

      if (dt < 230) {
        const s = 1.42 - (dt / 230) * 0.32;
        dieGroup.scale({ x: s, y: s });
      } else {
        dieGroup.scale({ x: 1.1, y: 1.1 });
      }

      if (isFumble && dt < 360) {
        const decay = 1 - dt / 360;
        dieGroup.x(Math.sin(dt * 0.09) * 5 * decay);
      } else {
        dieGroup.x(0);
      }

      if (glow) {
        const gFlash = dt < 240 ? 0.96 - (dt / 240) * 0.32 : 0.64;
        glow.opacity(gFlash);
        const gScale = dt < 240 ? 1.25 - (dt / 240) * 0.25 : 1;
        glow.scale({ x: gScale, y: gScale });
      }

      if (burst) {
        if (dt < 540) {
          const p = dt / 540;
          burst.radius(16 + p * (isCrit ? 58 : isFumble ? 50 : 44));
          burst.opacity(1 - p);
        } else {
          burst.opacity(0);
        }
      }

      if (discardGroup && isPairRoll) {
        const dp = Math.min(1, dt / 200);
        discardGroup.opacity(dp * 0.85);
        discardGroup.x(-22 - dp * 14);
      }

      if (badgeGroup && hasSideBadge) {
        const popP = Math.min(1, dt / 240);
        const overshoot = popP < 0.72 ? (popP / 0.72) * 1.12 : 1.12 - ((popP - 0.72) / 0.28) * 0.12;
        badgeGroup.opacity(Math.min(1, dt / 110));
        badgeGroup.scale({ x: Math.max(0.05, overshoot), y: Math.max(0.05, overshoot) });
        badgeGroup.x(20 + Math.min(1, popP) * 10);
      }

      if (isCrit) {
        const hue = (dt * 0.42) % 360;
        const hue2 = (hue + 95) % 360;
        const hue3 = (hue + 210) % 360;
        const c1 = `hsl(${hue}, 96%, 64%)`;
        const c2 = `hsl(${hue2}, 96%, 68%)`;
        const c3 = `hsl(${hue3}, 96%, 72%)`;

        poly.stroke(c1);
        if (burst) burst.stroke(c2);
        if (auraOuter) {
          auraOuter.opacity(0.88);
          auraOuter.stroke(c1);
          auraOuter.rotation((dt / 1000) * 120);
        }
        if (auraInner) {
          auraInner.opacity(0.68);
          auraInner.stroke(c3);
          auraInner.rotation(-(dt / 1000) * 150);
        }
        if (badgeRect) badgeRect.stroke(c1);
        if (badgeText) badgeText.fill(c2);
        if (starsGroup) {
          starsGroup.opacity(dt < 900 ? 0.95 : Math.max(0, 1 - (dt - 900) / 360));
          starsGroup.rotation((dt / 1000) * 95);
          const sc = 0.65 + Math.min(1, dt / 260) * 0.52;
          starsGroup.scale({ x: sc, y: sc });
        }
      } else if (isFumble) {
        const pulse = 0.68 + Math.sin(dt * 0.022) * 0.28;
        if (auraOuter) {
          auraOuter.opacity(pulse);
          auraOuter.scale({
            x: 1 + Math.sin(dt * 0.018) * 0.08,
            y: 1 + Math.sin(dt * 0.018) * 0.08,
          });
          auraOuter.rotation(-(dt / 1000) * 48);
        }
        if (auraInner) {
          auraInner.opacity(0.5 + Math.sin(dt * 0.028) * 0.25);
        }
      } else if (isSuccess) {
        if (auraOuter) {
          auraOuter.opacity(0.75);
          auraOuter.rotation((dt / 1000) * 55);
        }
      } else if (isFailed) {
        if (auraOuter) auraOuter.opacity(0.45);
      } else {
        if (auraOuter) {
          auraOuter.opacity(0.62);
          auraOuter.rotation((dt / 1000) * 42);
        }
      }

      const holdMs = isCrit || isFumble ? 1050 : 880;
      const fadeMs = 460;
      if (dt > holdMs) {
        const fade = Math.max(0, 1 - (dt - holdMs) / fadeMs);
        root.opacity(fade);
        root.y(y - (dt - holdMs) * 0.045);
        if (fade <= 0) {
          anim.stop();
        }
      }
    }, layer);

    anim.start();
    return () => anim.stop();
  }, [
    roll,
    y,
    spinMs,
    revealMs,
    hasBonusStep,
    bonusDurationMs,
    isCrit,
    isFumble,
    isSuccess,
    isFailed,
    hasSideBadge,
    isPairRoll,
  ]);

  const statPrefix = statKey && statKey !== 'D20' ? `${statKey} ` : '';
  const modLabel =
    phase === 'locked'
      ? modNum !== 0
        ? `${statPrefix}${roll?.base ?? ''}${modNum > 0 ? `+${modNum}` : modNum}`
        : statPrefix.trim()
      : '';

  const bonusPillText = `${modNum >= 0 ? `+${modNum}` : modNum}${statKey !== 'D20' ? ` ${statKey}` : ''}`;

  return (
    <Group ref={rootRef} x={x} y={y} listening={false}>
      {/* แสงฟุ้งจาก Sprite Cache (แทน shadowBlur 6 ชั้น) */}
      {glowSprite && (
        <KonvaImage
          ref={glowRef}
          image={glowSprite}
          width={98}
          height={98}
          offsetX={49}
          offsetY={49}
          opacity={0.45}
          globalCompositeOperation="lighter"
          perfectDrawEnabled={false}
        />
      )}

      {/* วงแหวนออร่าด้านในและนอก */}
      <Circle
        ref={auraInnerRef}
        radius={25}
        fill={isFumble ? 'rgba(220, 38, 38, 0.34)' : undefined}
        stroke={isCrit ? '#38BDF8' : palette.auraColor}
        strokeWidth={isFumble ? 4 : 2}
        opacity={0}
        globalCompositeOperation="lighter"
        perfectDrawEnabled={false}
      />
      <Circle
        ref={auraOuterRef}
        radius={29}
        stroke={palette.auraColor}
        strokeWidth={isFumble ? 3.2 : isCrit ? 3 : 2.2}
        dash={isFumble ? [6, 4] : [10, 5]}
        opacity={0}
        globalCompositeOperation="lighter"
        perfectDrawEnabled={false}
      />

      {/* ดาวสีรุ้ง 6 แฉกเฉพาะ NAT 20 */}
      {isCrit && (
        <Group ref={rainbowStarsRef} opacity={0} scaleX={0.5} scaleY={0.5}>
          {['#FB7185', '#FACC15', '#34D399', '#38BDF8', '#C084FC', '#F472B6'].map((hex, i) => {
            const ang = (i / 6) * Math.PI * 2;
            return (
              <Star
                key={i}
                x={Math.cos(ang) * 35}
                y={Math.sin(ang) * 35}
                numPoints={4}
                innerRadius={2.2}
                outerRadius={6.5}
                fill={hex}
                globalCompositeOperation="lighter"
                perfectDrawEnabled={false}
              />
            );
          })}
        </Group>
      )}

      {/* คลื่นระเบิดแสง Shockwave */}
      <Circle
        ref={burstRef}
        radius={16}
        stroke={palette.auraColor}
        strokeWidth={3.6}
        opacity={0}
        globalCompositeOperation="lighter"
        perfectDrawEnabled={false}
      />

      {/* ลูกเต๋าใบที่ 2 ที่ถูกตัดทิ้ง (เฉพาะโหมด AVS / DIS) */}
      {isPairRoll && discardedRoll !== null && (
        <Group ref={discardGroupRef} x={-22} y={4} opacity={0}>
          <RegularPolygon
            sides={6}
            radius={13}
            fill="#121523"
            stroke="rgba(148, 163, 184, 0.55)"
            strokeWidth={1.6}
            perfectDrawEnabled={false}
          />
          <Text
            text={String(discardedRoll)}
            x={-14}
            y={-6}
            width={28}
            align="center"
            fontSize={11}
            fontStyle="bold"
            fontFamily="Cinzel"
            fill="#94A3B8"
            perfectDrawEnabled={false}
          />
          {/* เส้นขีดฆ่าลูกที่ถูกทิ้ง */}
          <Line
            points={[-9, -7, 9, 7]}
            stroke="#FB7185"
            strokeWidth={2}
            lineCap="round"
            perfectDrawEnabled={false}
          />
          <Text
            text={roll.mode.toUpperCase()}
            x={-18}
            y={-23}
            width={36}
            align="center"
            fontSize={8.5}
            fontStyle="bold"
            fontFamily="Cinzel"
            fill={roll.mode === 'avs' ? '#6EE7B7' : '#FB7185'}
            stroke="#090B12"
            strokeWidth={2}
            fillAfterStrokeEnabled
            perfectDrawEnabled={false}
          />
        </Group>
      )}

      {/* ตัวลูกเต๋า 20 หน้า (กรอบหกเหลี่ยม + เหลี่ยมสามเหลี่ยมภายใน) */}
      <Group ref={dieGroupRef}>
        <RegularPolygon
          ref={polyRef}
          sides={6}
          radius={21}
          fill={phase === 'locked' ? palette.dieFill : '#1A1F34'}
          stroke={phase === 'locked' ? palette.dieStroke : statTheme.color}
          strokeWidth={phase === 'locked' ? 3.2 : 2.4}
          perfectDrawEnabled={false}
        />
        <Line
          points={D20_INNER_TRI}
          closed
          stroke={phase === 'locked' ? palette.dieStroke : statTheme.secondary}
          strokeWidth={1.1}
          opacity={0.48}
          perfectDrawEnabled={false}
        />
        {phase === 'locked' && isFumble && (
          <Line
            points={[-10, -9, -1, 0, -4, 4, 8, 12]}
            stroke="#FB7185"
            strokeWidth={1.8}
            lineCap="round"
            perfectDrawEnabled={false}
          />
        )}
      </Group>

      {/* ตัวเลขกลางลูกเต๋า */}
      <Text
        text={displayText}
        x={-28}
        y={-11}
        width={56}
        align="center"
        fontSize={phase === 'locked' ? 19 : 15}
        fontStyle="bold"
        fontFamily="Cinzel"
        fill={phase === 'locked' ? palette.dieText : statTheme.secondary}
        stroke="#0A0C12"
        strokeWidth={3}
        fillAfterStrokeEnabled
        perfectDrawEnabled={false}
      />

      {/* จังหวะ 2: แท็ก +โบนัส พุ่งสไลด์เข้ารวมร่างกับลูกเต๋า */}
      {hasBonusStep && (
        <Group ref={bonusGroupRef} x={42} y={-11} opacity={0}>
          <Rect
            x={-30}
            y={0}
            width={60}
            height={22}
            cornerRadius={11}
            fill={statTheme.color}
            stroke="#FFFBEB"
            strokeWidth={1.5}
            perfectDrawEnabled={false}
          />
          <Text
            text={bonusPillText}
            x={-30}
            y={4}
            width={60}
            align="center"
            fontSize={11}
            fontStyle="bold"
            fontFamily="Cinzel"
            fill="#0D101B"
            perfectDrawEnabled={false}
          />
        </Group>
      )}

      {/* ป้ายสถานะข้างลูกเต๋า (SUCCESS / FAILED / NAT 20 / NAT 1) */}
      {hasSideBadge && (
        <Group ref={badgeGroupRef} x={20} y={-13} opacity={0} scaleX={0.2} scaleY={0.2}>
          <Rect
            ref={badgeRectRef}
            width={palette.badgeWidth}
            height={25}
            cornerRadius={12}
            fill={palette.badgeBg}
            stroke={palette.badgeStroke}
            strokeWidth={isFumble || isCrit ? 2.4 : 1.8}
            perfectDrawEnabled={false}
          />
          <Text
            ref={badgeTextRef}
            text={palette.badgeText}
            x={0}
            y={5}
            width={palette.badgeWidth}
            align="center"
            fontSize={11.5}
            fontStyle="bold"
            fontFamily="Cinzel"
            fill={palette.badgeTextColor}
            stroke="#090B12"
            strokeWidth={2.2}
            fillAfterStrokeEnabled
            perfectDrawEnabled={false}
          />
        </Group>
      )}

      {/* ป้ายสูตรย่อยด้านใต้ลูกเต๋า (เช่น DEX 14+4) */}
      {modLabel && (
        <Text
          text={modLabel}
          x={-54}
          y={24}
          width={108}
          align="center"
          fontSize={10.5}
          fontStyle="bold"
          fontFamily="Cinzel"
          fill={
            isFumble
              ? '#CBD5E1'
              : isFailed
                ? '#FCA5A5'
                : isSuccess
                  ? '#FDE68A'
                  : palette.dieStroke
          }
          stroke="#0A0C12"
          strokeWidth={2.5}
          fillAfterStrokeEnabled
          perfectDrawEnabled={false}
        />
      )}
    </Group>
  );
}