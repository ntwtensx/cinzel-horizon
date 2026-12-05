import {
  Castle,
  Landmark,
  Map as MapIcon,
  MapPin,
  Mountain,
  Swords,
  Tent,
  Trees,
  Waves,
} from 'lucide-react';
import { resolveSceneLocationIcon } from '@shared/mapPresets.js';

// ไอคอนดาวสี่แฉกคมชัดเฉพาะฉากภายในอาคาร (อินทิเรีย)
function FourPointStarIcon({ size = 24, color = 'currentColor', strokeWidth = 1.8 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ display: 'block', flexShrink: 0 }}
    >
      <path
        d="M12 1.8L14.85 9.15L22.2 12L14.85 14.85L12 22.2L9.15 14.85L1.8 12L9.15 9.15L12 1.8Z"
        fill={color}
        fillOpacity="0.22"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinejoin="round"
      />
      <path
        d="M12 6.8L13.35 10.65L17.2 12L13.35 13.35L12 17.2L10.65 13.35L6.8 12L10.65 10.65L12 6.8Z"
        fill={color}
      />
    </svg>
  );
}

export default function SceneLocationIcon({
  iconId,
  presetId,
  size = 24,
  color = 'currentColor',
  strokeWidth = 1.9,
}) {
  const resolved = resolveSceneLocationIcon(iconId, presetId);
  const props = { size, color, strokeWidth, style: { flexShrink: 0 } };

  switch (resolved) {
    case 'interior':
      return <FourPointStarIcon size={size} color={color} strokeWidth={strokeWidth} />;
    case 'forest':
      return <Trees {...props} />;
    case 'place':
      return <MapPin {...props} />;
    case 'dungeon':
      return <Mountain {...props} />;
    case 'town':
      return <Castle {...props} />;
    case 'camp':
      return <Tent {...props} />;
    case 'water':
      return <Waves {...props} />;
    case 'ruins':
      return <Landmark {...props} />;
    case 'arena':
      return <Swords {...props} />;
    case 'map':
    default:
      return <MapIcon {...props} />;
  }
}
