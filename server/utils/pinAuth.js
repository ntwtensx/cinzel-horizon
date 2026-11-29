import crypto from 'node:crypto';

const PIN_PATTERN = /^\d{4}$/;

export function isValidPin(pin) {
  return PIN_PATTERN.test(String(pin ?? '').trim());
}

export function hashPin(pin) {
  const clean = String(pin).trim();
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(clean, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPin(pin, storedHash) {
  if (!isValidPin(pin) || !storedHash || !storedHash.includes(':')) {
    return false;
  }

  const [salt, keyHex] = storedHash.split(':');
  const inputBuffer = crypto.scryptSync(String(pin).trim(), salt, 32);
  const storedBuffer = Buffer.from(keyHex, 'hex');

  if (inputBuffer.length !== storedBuffer.length) {
    return false;
  }
  return crypto.timingSafeEqual(inputBuffer, storedBuffer);
}

// ตรวจรหัสผ่านแอดมิน (ตั้งค่า GM_PASSCODE ใน Render Environment ได้เลย ค่าตั้งต้นคือ 2026)
export function verifyGmPasscode(input) {
  const expected = String(process.env.GM_PASSCODE || '2026').trim();
  const provided = String(input ?? '').trim();

  if (!provided || provided.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}