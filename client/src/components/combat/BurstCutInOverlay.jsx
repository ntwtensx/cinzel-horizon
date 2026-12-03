import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import { useMapStore } from '../../store/useMapStore.js';
import { getVfxTimeline } from '../../utils/vfxTimeline.js';

const BURST_CATALOG = {
  grand_finale: {
    characterId: 'demian',
    nameEn: 'GRAND FINALE',
    nameTh: 'ปัจฉิมบทคีตกาล',
    tagline: 'โหมโรงท่วงทำนองสุดท้ายสะเทือนทั่วสนามรบ',
  },
  wrath_of_the_ancient_tree: {
    characterId: 'nadia',
    nameEn: 'WRATH OF THE ANCIENT TREE',
    nameTh: 'มหาพฤกษาพิพากษา',
    tagline: 'ปลุกอาณาจักรพฤกษาศักดิ์สิทธิ์พิพากษาทุกสรรพสิ่ง',
    paletteOverride: ['#581C87', '#F4DDA7', '#A855F7'],
    accentOverride: '#C084FC',
  },
  phantom_eclipse: {
    characterId: 'maple',
    nameEn: 'PHANTOM ECLIPSE',
    nameTh: 'คราสเงาสะบั้นชีพ',
    tagline: 'จันทรุปราคาคลุมเงา คมมีดสะบั้นไร้ร่องรอย',
  },
  cataclysmic_horizon: {
    characterId: 'elrando',
    nameEn: 'CATACLYSMIC HORIZON',
    nameTh: 'อัสนีบาตทลายนภา',
    tagline: 'เรียกมหาพายุอัสนีฟาดฟันทะลุขอบฟ้า',
  },
  astral_dragons_breath: {
    characterId: 'elysia',
    nameEn: "ASTRAL DRAGON'S BREATH",
    nameTh: 'ลมหายใจมังกรดารา',
    tagline: 'เปิดม่านห้วงดาราหลากสี ปลดปล่อยลมหายใจมังกรทะลวงสุดขอบฟ้า',
    paletteOverride: ['#1D2A43', '#EAB37B', '#3BAD82'],
    accentOverride: '#3BAD82',
    isStarryCosmos: true,
  },
};

const COSMOS_CUTIN_STARS = [
  { left: '8%', top: '22%', size: 8, color: '#3BAD82' },
  { left: '16%', top: '72%', size: 6, color: '#F472B6' },
  { left: '24%', top: '18%', size: 9, color: '#EAB37B' },
  { left: '34%', top: '80%', size: 7, color: '#38BDF8' },
  { left: '46%', top: '14%', size: 8, color: '#A855F7' },
  { left: '58%', top: '84%', size: 7, color: '#FDE047' },
  { left: '68%', top: '20%', size: 10, color: '#38BDF8' },
  { left: '76%', top: '74%', size: 8, color: '#F472B6' },
  { left: '84%', top: '26%', size: 9, color: '#3BAD82' },
  { left: '91%', top: '66%', size: 7, color: '#EAB37B' },
  { left: '12%', top: '48%', size: 5, color: '#FFFBEB' },
  { left: '88%', top: '44%', size: 6, color: '#C084FC' },
];

export default function BurstCutInOverlay() {
  const vfxList = useMapStore((s) => s.vfxList);
  const [cutIn, setCutIn] = useState(null);
  const [imgFailed, setImgFailed] = useState(false);

  const lastIdRef = useRef('');
  const startTimerRef = useRef(null);
  const hideTimerRef = useRef(null);

  useEffect(() => {
    const latest = vfxList[vfxList.length - 1];
    if (!latest || latest.id === lastIdRef.current) return;

    const key = latest.abilityId || latest.style || '';
    const meta = BURST_CATALOG[key];
    if (!meta) return;

    lastIdRef.current = latest.id;
    const tl = getVfxTimeline(latest);
    const bp = getCharacterBlueprint(meta.characterId);
    const palette = meta.paletteOverride || bp?.palette || ['#7C3B4F', '#ECC35A', '#4F374F'];
    const accent = meta.accentOverride || bp?.color || palette[1] || '#FACC15';

    const payload = {
      id: latest.id,
      nameEn: meta.nameEn,
      nameTh: meta.nameTh,
      tagline: meta.tagline,
      characterNameTh: bp?.nameTh || '',
      avatar: bp?.avatar || '',
      icon: bp?.icon || '★',
      accent,
      palette,
      isStarryCosmos: Boolean(meta.isStarryCosmos),
    };

    clearTimeout(startTimerRef.current);
    clearTimeout(hideTimerRef.current);

    const showBanner = () => {
      setImgFailed(false);
      setCutIn(payload);
      hideTimerRef.current = setTimeout(() => {
        setCutIn(null);
      }, tl.cutInDurationMs || 950);
    };

    if (tl.cutInStartMs > 0) {
      startTimerRef.current = setTimeout(showBanner, tl.cutInStartMs);
    } else {
      showBanner();
    }
  }, [vfxList]);

  useEffect(
    () => () => {
      clearTimeout(startTimerRef.current);
      clearTimeout(hideTimerRef.current);
    },
    []
  );

  return (
    <AnimatePresence>
      {cutIn && (
        <motion.div
          key={cutIn.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.18 }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 55,
            pointerEvents: 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: cutIn.isStarryCosmos
              ? 'radial-gradient(circle at 50% 50%, rgba(11, 16, 40, 0.42) 0%, rgba(3, 5, 16, 0.88) 100%)'
              : 'radial-gradient(circle at 50% 50%, rgba(5, 7, 14, 0.25) 0%, rgba(5, 7, 14, 0.72) 100%)',
          }}
        >
          <motion.div
            initial={{ x: '-22%', scaleY: 0.35, opacity: 0 }}
            animate={{ x: '0%', scaleY: 1, opacity: 1 }}
            exit={{ x: '18%', scaleY: 0.25, opacity: 0 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            style={{
              width: '112vw',
              transform: 'rotate(-3.2deg)',
              position: 'relative',
              overflow: 'hidden',
              background: cutIn.isStarryCosmos
                ? 'radial-gradient(circle at 24% 38%, rgba(59, 173, 130, 0.42) 0%, transparent 40%), radial-gradient(circle at 72% 62%, rgba(168, 85, 247, 0.42) 0%, transparent 44%), radial-gradient(circle at 50% 20%, rgba(56, 189, 248, 0.28) 0%, transparent 38%), radial-gradient(circle at 82% 24%, rgba(244, 114, 182, 0.32) 0%, transparent 34%), linear-gradient(100deg, #040612 0%, #0D1636 28%, #1D2A43 56%, #1B1038 80%, #040612 100%)'
                : `linear-gradient(100deg, #090B12 0%, ${cutIn.palette[0]}EE 24%, ${cutIn.palette[2]}F2 56%, #0B0D16 100%)`,
              borderTop: `3px solid ${cutIn.palette[1]}`,
              borderBottom: `3px solid ${cutIn.accent}`,
              boxShadow: cutIn.isStarryCosmos
                ? '0 0 78px rgba(59, 173, 130, 0.65), 0 0 42px rgba(168, 85, 247, 0.55), inset 0 0 48px rgba(4, 6, 18, 0.85)'
                : `0 0 65px ${cutIn.accent}88, inset 0 0 42px rgba(0, 0, 0, 0.65)`,
              padding: 'clamp(14px, 2.8vh, 26px) clamp(24px, 7vw, 96px)',
            }}
          >
            <div className="burst-cutin-lines" style={{ position: 'absolute', inset: 0, opacity: 0.65 }} />
            <div className="burst-cutin-glint" />

            {/* ดวงดาวหลากสีระยิบระยับเฉพาะคัตอินเอลิเซีย */}
            {cutIn.isStarryCosmos &&
              COSMOS_CUTIN_STARS.map((st, idx) => (
                <motion.span
                  key={idx}
                  initial={{ scale: 0.4, opacity: 0.35 }}
                  animate={{ scale: [0.65, 1.35, 0.75], opacity: [0.45, 1, 0.6] }}
                  transition={{ duration: 0.65, repeat: Infinity, delay: idx * 0.06 }}
                  style={{
                    position: 'absolute',
                    left: st.left,
                    top: st.top,
                    fontSize: st.size * 1.9,
                    lineHeight: 1,
                    color: st.color,
                    textShadow: `0 0 12px ${st.color}, 0 0 6px #FFFFFF`,
                    pointerEvents: 'none',
                  }}
                >
                  ✦
                </motion.span>
              ))}

            <div
              style={{
                position: 'relative',
                zIndex: 2,
                maxWidth: 940,
                margin: '0 auto',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: 'clamp(14px, 3.2vw, 34px)',
              }}
            >
              <motion.div
                initial={{ scale: 1.28, x: -30 }}
                animate={{ scale: 1.04, x: 0 }}
                transition={{ duration: 0.72, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  width: 'clamp(92px, 18vw, 152px)',
                  height: 'clamp(92px, 18vw, 152px)',
                  borderRadius: '50%',
                  padding: 4,
                  flexShrink: 0,
                  background: cutIn.isStarryCosmos
                    ? 'conic-gradient(from 25deg, #3BAD82, #38BDF8, #A855F7, #F472B6, #EAB37B, #3BAD82)'
                    : `conic-gradient(from 25deg, ${cutIn.palette[0]}, ${cutIn.palette[1]}, ${cutIn.palette[2]}, ${cutIn.palette[1]}, ${cutIn.palette[0]})`,
                  boxShadow: cutIn.isStarryCosmos
                    ? '0 0 42px rgba(59, 173, 130, 0.9), 0 0 26px rgba(168, 85, 247, 0.75)'
                    : `0 0 36px ${cutIn.accent}`,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    overflow: 'hidden',
                    background: '#0A0F24',
                    border: '2px solid rgba(10, 12, 20, 0.9)',
                    display: 'grid',
                    placeItems: 'center',
                  }}
                >
                  {cutIn.avatar && !imgFailed ? (
                    <img
                      src={cutIn.avatar}
                      alt={cutIn.characterNameTh}
                      onError={() => setImgFailed(true)}
                      style={{
                        width: '100%',
                        height: '100%',
                        objectFit: 'cover',
                        objectPosition: '50% 18%',
                      }}
                    />
                  ) : (
                    <span style={{ fontSize: 'clamp(2.2rem, 6vw, 3.4rem)' }}>{cutIn.icon}</span>
                  )}
                </div>
              </motion.div>

              <motion.div
                initial={{ x: 42, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.25, delay: 0.04, ease: [0.16, 1, 0.3, 1] }}
                style={{ minWidth: 0, textAlign: 'left' }}
              >
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 6,
                    fontSize: 'clamp(0.7rem, 1.8vw, 0.84rem)',
                    fontWeight: 800,
                    letterSpacing: '0.14em',
                    color: cutIn.palette[1],
                    textTransform: 'uppercase',
                    marginBottom: 4,
                  }}
                >
                  <Sparkles size={14} />
                  <span>BURST 100% · {cutIn.characterNameTh}</span>
                </div>

                <div
                  className="font-display"
                  style={{
                    fontSize: 'clamp(1.25rem, 4.4vw, 2.55rem)',
                    fontWeight: 800,
                    lineHeight: 1.08,
                    color: '#FFFBEB',
                    textShadow: cutIn.isStarryCosmos
                      ? '0 0 28px #3BAD82, 0 0 18px #A855F7, 0 3px 12px rgba(0, 0, 0, 0.96)'
                      : `0 0 24px ${cutIn.accent}, 0 3px 12px rgba(0, 0, 0, 0.92)`,
                  }}
                >
                  {cutIn.nameEn}
                </div>

                <div
                  style={{
                    marginTop: 5,
                    fontSize: 'clamp(0.86rem, 2.3vw, 1.15rem)',
                    fontWeight: 700,
                    color: cutIn.palette[1],
                    textShadow: '0 2px 8px rgba(0,0,0,0.85)',
                  }}
                >
                  {cutIn.nameTh}{' '}
                  <span
                    className="hide-mobile"
                    style={{ fontWeight: 400, fontSize: '0.84rem', color: 'rgba(245, 239, 230, 0.86)', marginLeft: 8 }}
                  >
                    — {cutIn.tagline}
                  </span>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}