import { Router } from 'express';

const router = Router();
const RENDER_FREE_RAM_MB = 512;

function toMb(bytes) {
  return Math.round((bytes / (1024 * 1024)) * 10) / 10;
}

function formatUptime(totalSec) {
  const sec = Math.floor(totalSec);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m ${s}s`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

// GET /api/health — ใช้เปิดดูค่า RAM จริงบน Render และใช้เป็นปลายทาง Cron-job Keep-Alive
router.get('/', (_req, res) => {
  const mem = process.memoryUsage();
  const rssMb = toMb(mem.rss);
  const heapUsedMb = toMb(mem.heapUsed);
  const heapTotalMb = toMb(mem.heapTotal);
  const externalMb = toMb(mem.external);
  const rssUsagePct = Math.round((rssMb / RENDER_FREE_RAM_MB) * 1000) / 10;
  const uptimeSec = Math.floor(process.uptime());

  let status = 'healthy';
  if (rssUsagePct >= 85) status = 'critical';
  else if (rssUsagePct >= 70) status = 'warning';

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    status,
    uptimeSec,
    uptimeText: formatUptime(uptimeSec),
    memory: {
      rssMb,
      heapUsedMb,
      heapTotalMb,
      externalMb,
      planLimitMb: RENDER_FREE_RAM_MB,
      rssUsagePct,
    },
    nodeVersion: process.version,
    timestamp: new Date().toISOString(),
  });
});

export default router;