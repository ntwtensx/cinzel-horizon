import {
  CURRENCY,
  formatCincoin,
  resolveRarityMeta,
} from '@shared/inventory.js';
import './inventory.css';

// ==================== เหรียญทอง Cincoin (ซินคอยน์) SVG ====================
export function CincoinIcon({ size = 18 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      style={{ flexShrink: 0, display: 'block' }}
    >
      <circle cx="12" cy="12" r="10" fill="url(#cincoinGrad)" stroke="#FEF08A" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="7.2" stroke="#92400E" strokeWidth="1" strokeDasharray="2 1.6" opacity="0.7" />
      <path
        d="M12 6.6L13.5 10.2L17.2 12L13.5 13.8L12 17.4L10.5 13.8L6.8 12L10.5 10.2L12 6.6Z"
        fill="#FFFBEB"
        stroke="#B45309"
        strokeWidth="0.7"
      />
      <defs>
        <linearGradient id="cincoinGrad" x1="3" y1="2" x2="21" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#FEF08A" />
          <stop offset="50%" stopColor="#EAB308" />
          <stop offset="100%" stopColor="#B45309" />
        </linearGradient>
      </defs>
    </svg>
  );
}

export function CincoinBadge({ amount = 0, large = false, showName = true }) {
  return (
    <span className={`inv-coin-badge ${large ? 'inv-coin-badge--lg' : ''}`}>
      <CincoinIcon size={large ? 20 : 16} />
      <span>{formatCincoin(amount)}</span>
      {showName && <span className="inv-coin-unit">{CURRENCY.name}</span>}
    </span>
  );
}

// ==================== ไอคอนหมวดหมู่ไอเทม 10 แบบ ====================
export function ItemIcon({ icon = 'bag', size = 20 }) {
  const common = {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
  };

  switch (icon) {
    case 'sword':
      return (
        <svg {...common}>
          <path d="M14.5 17.5L3 6V3h3l11.5 11.5" />
          <path d="M13 19l6-6" />
          <path d="M16 16l4 4" />
          <path d="M19 21l2-2" />
        </svg>
      );
    case 'shield':
      return (
        <svg {...common}>
          <path d="M12 3l7 3v5c0 5-3 8.5-7 10-4-1.5-7-5-7-10V6l7-3z" />
          <path d="M12 7v10" opacity="0.65" />
        </svg>
      );
    case 'potion':
      return (
        <svg {...common}>
          <path d="M9 3h6" />
          <path d="M10 3v5l-4.5 7.5A3 3 0 008.1 20h7.8a3 3 0 002.6-4.5L14 8V3" />
          <path d="M7.5 15h9" opacity="0.7" />
        </svg>
      );
    case 'scroll':
      return (
        <svg {...common}>
          <path d="M8 21h10a2 2 0 002-2v-2H8v2a2 2 0 01-2 2z" />
          <path d="M18 17V5a2 2 0 00-2-2H6a2 2 0 00-2 2v14a2 2 0 002 2" />
          <path d="M8 7h6M8 11h6" opacity="0.75" />
        </svg>
      );
    case 'gem':
      return (
        <svg {...common}>
          <path d="M6 3h12l4 6-10 12L2 9l4-6z" />
          <path d="M2 9h20M12 21L8 9l4-6 4 6-4 12z" opacity="0.65" />
        </svg>
      );
    case 'key':
      return (
        <svg {...common}>
          <circle cx="8" cy="15" r="4" />
          <path d="M10.8 12.2L20 3" />
          <path d="M16 7l3 3M18 5l2.5 2.5" />
        </svg>
      );
    case 'ring':
      return (
        <svg {...common}>
          <circle cx="12" cy="14" r="6" />
          <path d="M9 6l3-3 3 3-3 2-3-2z" />
        </svg>
      );
    case 'herb':
      return (
        <svg {...common}>
          <path d="M12 21V9" />
          <path d="M12 13C7 13 4 9 4 4c5 0 8 3 8 9z" />
          <path d="M12 15c5 0 8-3.5 8-8.5-4.5 0-8 3-8 8.5z" />
        </svg>
      );
    case 'relic':
      return (
        <svg {...common}>
          <polygon points="12 2 15 9 22 12 15 15 12 22 9 15 2 12 9 9 12 2" />
          <circle cx="12" cy="12" r="2.2" />
        </svg>
      );
    case 'bag':
    default:
      return (
        <svg {...common}>
          <path d="M9 5l1.5 2h3L15 5" />
          <path d="M7 9a5 5 0 0110 0l1.5 8.5A3 3 0 0115.6 21H8.4a3 3 0 01-2.9-3.5L7 9z" />
          <path d="M9 12h6" opacity="0.65" />
        </svg>
      );
  }
}

// ==================== การ์ดแสดงผลไอเทมกลาง (ใช้ร่วมกันทุกหน้าจอ) ====================
export function ItemCard({
  item,
  compact = false,
  selected = false,
  onClick = null,
  actions = null,
  showQty = true,
}) {
  if (!item) return null;

  const meta = resolveRarityMeta(item.rarity, item.color);
  const hasDesc = Boolean(item.description && item.description.trim());
  const isGlow = Boolean(meta.glow);

  const cardStyle = {
    '--item-color': meta.color,
    '--item-border': `${meta.color}55`,
    '--item-bg': `${meta.color}20`,
    '--item-shimmer': `${meta.color}28`,
  };

  return (
    <div
      className={[
        'inv-card',
        isGlow ? 'inv-card--glow' : '',
        onClick ? 'inv-card--clickable' : '',
        selected ? 'inv-card--selected' : '',
      ]
        .filter(Boolean)
        .join(' ')}
      style={cardStyle}
      onClick={onClick || undefined}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      <div className="inv-card-top">
        <div className="inv-card-icon-box">
          <ItemIcon icon={item.icon} size={compact ? 18 : 20} />
        </div>
        <div className="inv-card-meta">
          <div className="inv-card-name-row">
            <span className="inv-card-name">{item.name}</span>
            {showQty && <span className="inv-card-qty">×{item.qty ?? 1}</span>}
          </div>
          <span className="inv-card-rarity">{meta.label}</span>
        </div>
      </div>

      {!compact && hasDesc && <p className="inv-card-desc">{item.description}</p>}

      {actions && (
        <div className="inv-card-actions" onClick={(e) => e.stopPropagation()}>
          {actions}
        </div>
      )}
    </div>
  );
}

export default ItemCard;