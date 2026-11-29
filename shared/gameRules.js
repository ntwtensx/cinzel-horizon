export const BOARD_CONFIG = {
  TILE_SIZE: 64,        // 1 ช่องกริด = 64px
  FEET_PER_TILE: 5,     // มาตรฐาน DnD 5e: 1 ช่อง = 5 ฟุต
  DEFAULT_COLS: 24,     // ความกว้างกระดานเริ่มต้น
  DEFAULT_ROWS: 16,     // ความสูงกระดานเริ่มต้น
  DEFAULT_SPEED_FT: 30, // ระยะเดินมาตรฐาน (6 ช่อง)
};

// คำนวณค่า Modifier แบบ 5e (เช่น Stat 16 = +3)
export function getAbilityModifier(score = 10) {
  return Math.floor((score - 10) / 2);
}

// ดูดพิกัดเมาส์ให้ตรงกลางช่องกริด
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

// คำนวณระยะเดินแบบ 5e (แนวทแยงนับ 1 ช่อง = 5 ft ตามกฎพื้นฐาน 5e)
export function getGridDistanceFt(fromCol, fromRow, toCol, toRow) {
  const tiles = Math.max(Math.abs(toCol - fromCol), Math.abs(toRow - fromRow));
  return tiles * BOARD_CONFIG.FEET_PER_TILE;
}

// แปลงช่องกริดเป็นพิกัดกึ่งกลางสำหรับวาด Token
export function gridToCenterPx(col, row, tileSize = BOARD_CONFIG.TILE_SIZE) {
  return {
    x: col * tileSize + tileSize / 2,
    y: row * tileSize + tileSize / 2,
  };
}