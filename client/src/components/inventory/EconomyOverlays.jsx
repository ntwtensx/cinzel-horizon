import { useInventoryStore } from '../../store/useInventoryStore.js';
import { ItemCard } from './ItemCard.jsx';
import './inventory.css';

export default function EconomyOverlays() {
  const showcaseItem = useInventoryStore((s) => s.showcaseItem);
  const clearShowcaseItem = useInventoryStore((s) => s.clearShowcaseItem);
  const lootFeeds = useInventoryStore((s) => s.lootFeeds);

  return (
    <>
      {/* ฟีดแจ้งเตือนการเก็บของ / โอนซินคอยน์ / ปิดดีล */}
      {lootFeeds.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: 'calc(104px + var(--safe-top))',
            right: 14,
            zIndex: 62,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            maxWidth: 'min(340px, calc(100vw - 28px))',
            pointerEvents: 'none',
          }}
        >
          {lootFeeds.map((f) => (
            <div
              key={f.id}
              style={{
                padding: '7px 12px',
                borderRadius: 11,
                border: `1px solid ${f.color || '#F4DDA7'}55`,
                borderLeft: `3px solid ${f.color || '#F4DDA7'}`,
                background: 'rgba(10, 14, 26, 0.92)',
                backdropFilter: 'blur(8px)',
                boxShadow: '0 8px 24px rgba(0, 0, 0, 0.45)',
                color: '#F8FAFC',
                fontSize: 12.5,
                fontWeight: 600,
                lineHeight: 1.4,
                animation: 'invFadeIn 160ms ease-out',
              }}
            >
              {f.text}
            </div>
          ))}
        </div>
      )}

      {/* การ์ดโชว์ไอเทมกลางจอเมื่อมีคนกด "👁️ โชว์" */}
      {showcaseItem?.item && (
        <div
          style={{
            position: 'fixed',
            left: '50%',
            top: 'calc(92px + var(--safe-top))',
            transform: 'translateX(-50%)',
            zIndex: 88,
            width: 'min(360px, calc(100vw - 28px))',
            padding: 12,
            borderRadius: 16,
            border: `1px solid ${showcaseItem.item.color || '#F4DDA7'}77`,
            background: 'linear-gradient(160deg, rgba(16, 21, 38, 0.96), rgba(9, 13, 25, 0.98))',
            boxShadow: '0 18px 50px rgba(0, 0, 0, 0.72)',
            animation: 'invFadeIn 180ms ease-out',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
              marginBottom: 8,
            }}
          >
            <span
              style={{
                fontSize: 12.5,
                fontWeight: 700,
                color: showcaseItem.senderColor || '#F4DDA7',
              }}
            >
              👁️ {showcaseItem.senderIcon || '🛡️'} {showcaseItem.senderName} หยิบไอเทมขึ้นมาให้ดู
            </span>
            <button
              type="button"
              className="inv-btn inv-btn--sm"
              onClick={clearShowcaseItem}
              style={{ padding: '2px 7px' }}
            >
              ✕
            </button>
          </div>
          <ItemCard item={showcaseItem.item} />
        </div>
      )}
    </>
  );
}