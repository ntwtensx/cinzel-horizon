import { MAP_LIMITS } from '@shared/mapPresets.js';
import { TOKEN_FORGE_LIMITS } from '@shared/tokenForge.js';

function loadImageFromFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new window.Image();
    img.onload = () => resolve({ img, objectUrl });
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพนี้ได้'));
    };
    img.src = objectUrl;
  });
}

// ครอปจัตุรัสกึ่งกลาง + ย่อขนาดและแปลงเป็น WebP น้ำหนักเบาสำหรับรูป Portrait ของโทเคน/NPC/บอส
export async function compressPortraitToWebp(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพ (WebP, PNG หรือ JPG)');
  }

  const { img, objectUrl } = await loadImageFromFile(file);
  try {
    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;
    const cropSize = Math.min(srcW, srcH);
    const sx = Math.floor((srcW - cropSize) / 2);
    // ขยับจุดครอปขึ้นเล็กน้อยสำหรับภาพแนวตั้งเพื่อไม่ให้ตัดหัวตัวละคร
    const sy = srcH > srcW ? Math.floor((srcH - cropSize) * 0.25) : 0;

    const attempts = [
      { dim: 320, quality: 0.82 },
      { dim: 280, quality: 0.74 },
      { dim: 240, quality: 0.66 },
      { dim: 192, quality: 0.56 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลภาพ');

    for (const step of attempts) {
      canvas.width = step.dim;
      canvas.height = step.dim;
      ctx.clearRect(0, 0, step.dim, step.dim);
      ctx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, step.dim, step.dim);

      let dataUrl = canvas.toDataURL('image/webp', step.quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', step.quality);
      }

      if (dataUrl.length <= TOKEN_FORGE_LIMITS.MAX_AVATAR_DATA_URL_LENGTH) {
        const approxKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        const format = dataUrl.startsWith('data:image/webp') ? 'WebP' : 'JPEG';
        return { dataUrl, width: step.dim, height: step.dim, approxKb, format };
      }
    }

    throw new Error('รูปภาพมีขนาดใหญ่เกินไป กรุณาเลือกรูปอื่นหรือวางเป็นลิงก์ URL แทน');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

// ย่อขนาดและแปลงภาพแผนที่เป็น WebP สำหรับพื้นหลังฉาก
export async function compressMapImageToWebp(file) {
  if (!file || !file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพ (WebP, PNG หรือ JPG)');
  }

  const { img, objectUrl } = await loadImageFromFile(file);
  try {
    const srcW = img.naturalWidth || img.width || 1;
    const srcH = img.naturalHeight || img.height || 1;

    const attempts = [
      { maxDim: 1600, quality: 0.8 },
      { maxDim: 1400, quality: 0.72 },
      { maxDim: 1200, quality: 0.62 },
      { maxDim: 960, quality: 0.52 },
    ];

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('เบราว์เซอร์ไม่รองรับการประมวลผลภาพ');

    for (const step of attempts) {
      const ratio = Math.min(1, step.maxDim / Math.max(srcW, srcH));
      const dstW = Math.max(1, Math.round(srcW * ratio));
      const dstH = Math.max(1, Math.round(srcH * ratio));
      canvas.width = dstW;
      canvas.height = dstH;
      ctx.clearRect(0, 0, dstW, dstH);
      ctx.drawImage(img, 0, 0, dstW, dstH);

      let dataUrl = canvas.toDataURL('image/webp', step.quality);
      if (!dataUrl.startsWith('data:image/webp')) {
        dataUrl = canvas.toDataURL('image/jpeg', step.quality);
      }

      if (dataUrl.length <= MAP_LIMITS.MAX_BG_DATA_URL_LENGTH) {
        const approxKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
        const format = dataUrl.startsWith('data:image/webp') ? 'WebP' : 'JPEG';
        return { dataUrl, width: dstW, height: dstH, approxKb, format };
      }
    }

    throw new Error('ภาพมีรายละเอียดสูงเกินไป กรุณาลองใช้ภาพขนาดเล็กลงหรือวางเป็นลิงก์ URL แทน');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}