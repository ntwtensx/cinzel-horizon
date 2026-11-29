async function request(url, options = {}) {
  const res = await fetch(url, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || 'เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์');
  }
  return data;
}

export const characterApi = {
  getRoster() {
    return request('/api/characters');
  },
  getCharacter(id) {
    return request(`/api/characters/${encodeURIComponent(id)}`);
  },
  claimCharacter(id, payload) {
    return request(`/api/characters/${encodeURIComponent(id)}/claim`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  loginCharacter(id, pin) {
    return request(`/api/characters/${encodeURIComponent(id)}/login`, {
      method: 'POST',
      body: JSON.stringify({ pin }),
    });
  },
  verifyGm(passcode) {
    return request('/api/characters/gm/verify', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    });
  },
  resetCharacter(id, payload) {
    return request(`/api/characters/${encodeURIComponent(id)}/reset`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
};