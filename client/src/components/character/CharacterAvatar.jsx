import { useEffect, useState } from 'react';

export default function CharacterAvatar({
  src,
  icon = '✨',
  alt = '',
  palette = ['#F2C679', '#FFF3D1', '#C88D48'],
  size = 44,
  dead = false,
  glow = false,
}) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [src]);

  const c1 = palette?.[0] || '#F2C679';
  const c2 = palette?.[1] || c1;
  const c3 = palette?.[2] || c1;
  const borderPad = size >= 52 ? 3 : 2.5;
  const showImage = Boolean(src) && !imgFailed && !dead;

  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: '50%',
        padding: borderPad,
        flexShrink: 0,
        background: dead
          ? 'linear-gradient(135deg, #475569, #334155)'
          : `conic-gradient(from 30deg, ${c1}, ${c2}, ${c3}, ${c2}, ${c1})`,
        boxShadow: glow
          ? `0 0 18px ${c2}66, inset 0 0 6px rgba(0,0,0,0.6)`
          : '0 4px 12px rgba(0, 0, 0, 0.45)',
        display: 'grid',
        placeItems: 'center',
        position: 'relative',
      }}
    >
      <div
        style={{
          width: '100%',
          height: '100%',
          borderRadius: '50%',
          overflow: 'hidden',
          background: `radial-gradient(circle at 30% 25%, ${c1}55, #141724 80%)`,
          border: '1.5px solid rgba(12, 14, 22, 0.85)',
          display: 'grid',
          placeItems: 'center',
        }}
      >
        {showImage ? (
          <img
            src={src}
            alt={alt}
            onError={() => setImgFailed(true)}
            style={{
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              objectPosition: '50% 22%',
              display: 'block',
            }}
          />
        ) : (
          <span style={{ fontSize: Math.round(size * 0.48), lineHeight: 1 }}>
            {dead ? '💀' : icon}
          </span>
        )}
      </div>
    </div>
  );
}