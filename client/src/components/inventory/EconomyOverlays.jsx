import {
  ArrowLeftRight,
  Coins,
  Dices,
  Eye,
  Package,
  Sparkles,
  X,
} from 'lucide-react';
import { useInventoryStore } from '../../store/useInventoryStore.js';
import { ItemCard } from './ItemCard.jsx';
import './inventory.css';

function FeedIcon({ sfx, color }) {
  const iconColor = color || '#fde68a';
  switch (sfx) {
    case 'coin_clink':
      return <Coins size={15} color={iconColor} style={{ flexShrink: 0 }} />;
    case 'trade_seal':
      return <ArrowLeftRight size={15} color={iconColor} style={{ flexShrink: 0 }} />;
    case 'dice':
      return <Dices size={15} color={iconColor} style={{ flexShrink: 0 }} />;
    case 'item_grab':
      return <Package size={15} color={iconColor} style={{ flexShrink: 0 }} />;
    default:
      return <Sparkles size={15} color={iconColor} style={{ flexShrink: 0 }} />;
  }
}

function cleanFeedText(raw) {
  return String(raw || '')
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, '')
    .replace(/[:;()]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export default function EconomyOverlays() {
  const showcaseItem = useInventoryStore((s) => s.showcaseItem);
  const clearShowcaseItem = useInventoryStore((s) => s.clearShowcaseItem);
  const lootFeeds = useInventoryStore((s) => s.lootFeeds);

  return (
    <>
      {lootFeeds.length > 0 && (
        <div
          style={{
            position: 'fixed',
            top: 'calc(100px + var(--safe-top))',
            right: 'calc(12px + var(--safe-right))',
            zIndex: 62,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            maxWidth: 'min(336px, calc(100vw - 24px))',
            pointerEvents: 'none',
          }}
        >
          {lootFeeds.map((f) => {
            const accent = f.color || '#fde68a';
            const text = cleanFeedText(f.text);
            if (!text) return null;

            return (
              <div
                key={f.id}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 8,
                  padding: '8px 12px',
                  borderRadius: 12,
                  border: `1px solid ${accent}48`,
                  borderLeft: `3px solid ${accent}`,
                  background: 'rgba(12, 16, 28, 0.92)',
                  backdropFilter: 'blur(10px)',
                  WebkitBackdropFilter: 'blur(10px)',
                  boxShadow: '0 10px 26px rgba(0, 0, 0, 0.45)',
                  color: '#f8fafc',
                  fontSize: 12.5,
                  fontWeight: 600,
                  lineHeight: 1.4,
                  animation: 'invFadeIn 160ms ease-out',
                }}
              >
                <FeedIcon sfx={f.sfx} color={accent} />
                <span style={{ minWidth: 0, wordBreak: 'break-word' }}>{text}</span>
              </div>
            );
          })}
        </div>
      )}

      {showcaseItem?.item && (
        <div
          className="inv-modal"
          style={{
            position: 'fixed',
            left: '50%',
            top: 'calc(90px + var(--safe-top))',
            transform: 'translateX(-50%)',
            zIndex: 88,
            width: 'min(360px, calc(100vw - 24px))',
            maxHeight: 'none',
            padding: 12,
            borderRadius: 16,
            gap: 10,
            animation: 'invFadeIn 180ms ease-out',
          }}
        >
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 8,
            }}
          >
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 7,
                minWidth: 0,
                fontSize: 13,
                fontWeight: 700,
                color: showcaseItem.senderColor || '#fde68a',
              }}
            >
              <Eye size={15} style={{ flexShrink: 0 }} />
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {showcaseItem.senderName} แสดงสิ่งของ
              </span>
            </div>

            <button
              type="button"
              className="inv-btn inv-btn--icon"
              onClick={clearShowcaseItem}
              aria-label="ปิดหน้าต่าง"
              style={{ width: 28, height: 28, minHeight: 28 }}
            >
              <X size={14} />
            </button>
          </div>

          <ItemCard item={showcaseItem.item} />
        </div>
      )}
    </>
  );
}