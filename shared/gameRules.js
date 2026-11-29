export const BOARD_CONFIG = {
  TILE_SIZE: 64,       // 1 ช่องกริด = 64px
  FEET_PER_TILE: 1,    // กติกา Cinzel Horizon: 1 ช่อง = 1 ft (รอบตัว 3x3 = รัศมี 1 ft)
  DEFAULT_COLS: 24,
  DEFAULT_ROWS: 16,
  DEFAULT_SPEED_FT: 6, // ระยะเดินมาตรฐาน 6 ช่อง = 6 ft
};

// ค่า Modifier มาตรฐาน DnD 5e (เช่น 16 -> +3, 8 -> -1)
export function getAbilityModifier(score = 10) {
  return Math.floor((score - 10) / 2);
}

// ฟอร์แมตเลข Modifier ให้มีเครื่องหมาย +/- ชัดเจน
export function formatMod(mod) {
  return mod >= 0 ? `+${mod}` : `${mod}`;
}

// ดูดพิกัดเมาส์ให้อยู่กลางช่องกริด
export function snapToGrid(pixelX, pixelY, tileSize = BOARD_CONFIG.TILE_SIZE) {
  const col = Math.max(0, Math.floor(pixelX / tileSize));
  const row = Math.max(0, Math.floor(pixelY / tileSize));
  return {
    col,
    row,
    x: col * tileSize + tileSize / 2,
    y: row * tileSize + tileSize / 2,
  };
}

// ระยะห่างแบบกริด (Chebyshev): รอบตัว 8 ทิศ (3x3) จะห่าง 1 ช่อง = 1 ft พอดี
export function getGridDistanceFt(fromCol, fromRow, toCol, toRow) {
  const tiles = Math.max(Math.abs(toCol - fromCol), Math.abs(toRow - fromRow));
  return tiles * BOARD_CONFIG.FEET_PER_TILE;
}

// ตรวจว่าช่องเป้าหมายอยู่ในรัศมี (เช่น radiusFt = 1 คือพื้นที่ 3x3 รอบตัว)
export function isWithinRadiusFt(originCol, originRow, targetCol, targetRow, radiusFt) {
  return getGridDistanceFt(originCol, originRow, targetCol, targetRow) <= radiusFt;
}

export function gridToCenterPx(col, row, tileSize = BOARD_CONFIG.TILE_SIZE) {
  return {
    x: col * tileSize + tileSize / 2,
    y: row * tileSize + tileSize / 2,
  };
}