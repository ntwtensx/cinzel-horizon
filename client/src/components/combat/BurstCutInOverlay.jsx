import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles } from 'lucide-react';
import { getCharacterBlueprint } from '@shared/characters/index.js';
import { useMapStore } from '../../store/useMapStore.js';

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
};

export default function BurstCutInOverlay() {
  const vfxList = useMapStore((s) => s.vfxList);
  const [cutIn, setCutIn] = useState(null);
  const [imgFailed, setImgFailed] = useState(false);

  const lastIdRef = useRef('');
  const timerRef = useRef(null);

  useEffect(() => {
    const latest = vfxList[vfxList.length - 1];
    if (!latest || latest.id === lastIdRef.current) return;

    const key = latest.abilityId || latest.style || '';
    const meta = BURST_CATALOG[key];
    if (!meta) return;

    lastIdRef.current = latest.id;
    const bp = getCharacterBlueprint(meta.characterId);
    const palette = bp?.palette || ['#7C3B4F', '#ECC35A', '#4F374F'];

    setImgFailed(false);
    setCutIn({
      id: latest.id,
      nameEn: meta.nameEn,
      nameTh: meta.nameTh,
      tagline: meta.tagline,
      characterNameTh: bp?.nameTh || '',
      characterTitle: bp?.title || '',
      avatar: bp?.avatar || '',
      icon: bp?.icon || '★',
      accent: bp?.color || palette[1] || '#FACC15',
      palette,
    });

    clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setCutIn(null);
    }, 1150);
  }, [vfxList]);

  useEffect(() => () => clearTimeout(timerRef.current), []);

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
            background: 'radial-gradient(circle at 50% 50%, rgba(5, 7, 14, 0.25) 0%, rgba(5, 7, 14, 0.72) 100%)',
          }}
        >
          {/* แถบคัตอินเฉียงพาดกลางหน้าจอ */}
          <motion.div
            initial={{ x: '-22%', scaleY: 0.35, opacity: 0 }}
            animate={{ x: '0%', scaleY: 1, opacity: 1 }}
            exit={{ x: '18%', scaleY: 0.25, opacity: 0 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
            style={{
              width: '112vw',
              transform: 'rotate(-3.2deg)',
              position: 'relative',
              overflow: 'hidden',
              background: `linear-gradient(100deg, #090B12 0%, ${cutIn.palette[0]}EE 24%, ${cutIn.palette[2]}F2 56%, #0B0D16 100%)`,
              borderTop: `3px solid ${cutIn.palette[1]}`,
              borderBottom: `3px solid ${cutIn.accent}`,
              boxShadow: `0 0 65px ${cutIn.accent}88, inset 0 0 42px rgba(0, 0, 0, 0.65)`,
              padding: 'clamp(14px, 2.8vh, 26px) clamp(24px, 7vw, 96px)',
            }}
          >
            {/* เส้นแสงความเร็ว + แสงวูบพาดผ่าน */}
            <div className="burst-cutin-lines" style={{ position: 'absolute', inset: 0, opacity: 0.65 }} />
            <div className="burst-cutin-glint" />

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
              {/* กรอบภาพตัวละครซูมคมชัดพร้อมวงแสงสีประจำตัว */}
              <motion.div
                initial={{ scale: 1.28, x: -30 }}
                animate={{ scale: 1.04, x: 0 }}
                transition={{ duration: 0.78, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  width: 'clamp(92px, 18vw, 152px)',
                  height: 'clamp(92px, 18vw, 152px)',
                  borderRadius: '50%',
                  padding: 4,
                  flexShrink: 0,
                  background: `conic-gradient(from 25deg, ${cutIn.palette[0]}, ${cutIn.palette[1]}, ${cutIn.palette[2]}, ${cutIn.palette[1]}, ${cutIn.palette[0]})`,
                  boxShadow: `0 0 36px ${cutIn.accent}`,
                }}
              >
                <div
                  style={{
                    width: '100%',
                    height: '100%',
                    borderRadius: '50%',
                    overflow: 'hidden',
                    background: '#121521',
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

              {/* ข้อความชื่อท่าไม้ตายฟอนต์ Cinzel เรืองแสง */}
              <motion.div
                initial={{ x: 42, opacity: 0 }}
                animate={{ x: 0, opacity: 1 }}
                transition={{ duration: 0.28, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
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
                    textShadow: `0 0 24px ${cutIn.accent}, 0 3px 12px rgba(0, 0, 0, 0.92)`,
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
                    style={{ fontWeight: 400, fontSize: '0.84rem', color: 'rgba(245, 239, 230, 0.82)', marginLeft: 8 }}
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