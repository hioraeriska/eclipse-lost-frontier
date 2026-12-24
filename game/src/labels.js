// World-space nameplates: project 3D anchors to the HUD canvas so
// landmarks, people and threats read instantly in any screenshot.
// Pure presentation — no game state lives here.

// Column-major 4x4 (same layout the renderer builds) times a point.
export function project(mvp, x, y, z, width, height) {
  const cx = mvp[0] * x + mvp[4] * y + mvp[8] * z + mvp[12];
  const cy = mvp[1] * x + mvp[5] * y + mvp[9] * z + mvp[13];
  const cw = mvp[3] * x + mvp[7] * y + mvp[11] * z + mvp[15];
  if (cw <= 0.1) return null; // behind the camera
  const sx = (cx / cw * 0.5 + 0.5) * width;
  const sy = (0.5 - cy / cw * 0.5) * height;
  if (sx < 110 || sx > width - 275 || sy < 112 || sy > height - 30) return null;
  return { x: sx, y: sy, depth: cw };
}

function pill(ctx, x, y, label, accent, scale) {
  const size = Math.round(13 * scale);
  ctx.font = '800 ' + size + 'px system-ui, sans-serif';
  const w = ctx.measureText(label).width + 18 * scale;
  const h = 22 * scale;
  ctx.fillStyle = 'rgba(6,16,28,0.78)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, y - h / 2, w, h, h / 2);
  ctx.fill();
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  // little stem down to the anchor point
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2);
  ctx.lineTo(x, y + h / 2 + 9 * scale);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.7)';
  ctx.shadowBlur = 3;
  ctx.fillText(label, x, y + size * 0.36);
  ctx.shadowBlur = 0;
}

// items: {x,y,z,label,accent,maxDist,scale} — nearest wins when crowded.
export function drawLabels(ctx, mvp, width, height, eye, items, limit = 14) {
  const placed = [];
  const sorted = items
    .map(it => ({ ...it, d: Math.hypot(it.x - eye.x, it.z - eye.z) }))
    .filter(it => it.d <= (it.maxDist || 240))
    .sort((a, b) => a.d - b.d);
  for (const it of sorted) {
    if (placed.length >= limit) break;
    const p = project(mvp, it.x, it.y, it.z, width, height);
    if (!p) continue;
    // keep pills from stacking on top of each other
    if (placed.some(q => Math.abs(q.x - p.x) < 92 && Math.abs(q.y - p.y) < 30)) continue;
    const scale = it.scale || Math.max(0.72, Math.min(1.25, 90 / Math.max(p.depth, 30)));
    pill(ctx, p.x, p.y, it.label, it.accent || 'rgba(255,209,102,0.85)', scale);
    placed.push(p);
    if (typeof it.hp === 'number') {
      const bw = 64 * scale;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(p.x - bw / 2, p.y + 16 * scale, bw, 6);
      ctx.fillStyle = it.hp > 0.35 ? '#ff5964' : '#ffd166';
      ctx.fillRect(p.x - bw / 2 + 1, p.y + 16 * scale + 1, (bw - 2) * Math.max(0, Math.min(1, it.hp)), 4);
    }
  }
  return placed.length;
}
