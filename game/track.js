// track.js — Amber Ridge Rush: closed-loop circuit geometry.
// All original code, written for this game. Seeded PRNG only; no wall-clock or unseeded randomness.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Hand-designed control points for the Amber Ridge circuit (world 2600 x 1800).
const CONTROL = [
  [430, 540], [770, 300], [1260, 260], [1760, 330], [2140, 580],
  [2290, 960], [2060, 1310], [1760, 1430], [1910, 1620], [1440, 1690],
  [950, 1610], [560, 1430], [380, 1090], [300, 790],
];

function catmull(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return 0.5 * ((2 * p1) + (-p0 + p2) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (-p0 + 3 * p1 - 3 * p2 + p3) * t3);
}

export function buildTrack(seed) {
  const rand = mulberry32(seed);
  const n = CONTROL.length;
  const SEG = 60; // samples per control segment
  const pts = [];
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n];
    const p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n];
    const p3 = CONTROL[(i + 2) % n];
    for (let s = 0; s < SEG; s++) {
      const t = s / SEG;
      pts.push({ x: catmull(p0[0], p1[0], p2[0], p3[0], t), y: catmull(p0[1], p1[1], p2[1], p3[1], t) });
    }
  }
  // Cumulative arc length + tangents.
  let total = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    a.dist = total;
    total += d;
  }
  for (let i = 0; i < pts.length; i++) {
    const a = pts[(i - 1 + pts.length) % pts.length];
    const b = pts[(i + 1) % pts.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const len = Math.hypot(dx, dy) || 1;
    pts[i].tx = dx / len; pts[i].ty = dy / len;
    pts[i].nx = -pts[i].ty; pts[i].ny = pts[i].tx;
  }
  const halfWidth = 78;

  function pointAt(s) {
    s = ((s % total) + total) % total;
    // Binary search over dist.
    let lo = 0, hi = pts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (pts[mid].dist <= s) lo = mid; else hi = mid - 1;
    }
    const a = pts[lo], b = pts[(lo + 1) % pts.length];
    const seg = (b.dist - a.dist + total) % total || 1;
    const f = Math.min(1, Math.max(0, (s - a.dist) / seg));
    return {
      x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f,
      tx: a.tx, ty: a.ty, nx: a.nx, ny: a.ny, angle: Math.atan2(a.ty, a.tx),
    };
  }

  function nearest(x, y) {
    // Coarse-to-fine search over samples.
    let best = 0, bestD = Infinity;
    for (let i = 0; i < pts.length; i += 8) {
      const dx = pts[i].x - x, dy = pts[i].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = i; }
    }
    for (let i = best - 8; i <= best + 8; i++) {
      const j = ((i % pts.length) + pts.length) % pts.length;
      const dx = pts[j].x - x, dy = pts[j].y - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) { bestD = d; best = j; }
    }
    const p = pts[best];
    const ox = x - p.x, oy = y - p.y;
    const lateral = ox * p.nx + oy * p.ny;
    return { index: best, s: p.dist, lateral, dist: Math.sqrt(bestD), point: p };
  }

  // Decor: trees and grass tufts, seeded, kept off the road.
  const trees = [];
  for (let i = 0; i < 260; i++) {
    const x = 40 + rand() * 2520, y = 40 + rand() * 1720;
    const near = nearest(x, y);
    if (Math.abs(near.lateral) < halfWidth + 46) continue;
    trees.push({ x, y, r: 13 + rand() * 13, shade: rand() });
  }
  const tufts = [];
  for (let i = 0; i < 500; i++) {
    const x = 20 + rand() * 2560, y = 20 + rand() * 1760;
    const near = nearest(x, y);
    if (Math.abs(near.lateral) < halfWidth + 12) continue;
    tufts.push({ x, y, a: rand() * 6.283 });
  }
  // Pre-baked skid-mark seeds along the racing line (drawn faintly).
  const skidSeeds = [];
  for (let i = 0; i < 90; i++) {
    const s = rand() * total;
    const p = pointAt(s);
    const lat = (rand() - 0.5) * 90;
    skidSeeds.push({ x: p.x + p.nx * lat, y: p.y + p.ny * lat, a: p.angle, len: 26 + rand() * 60 });
  }

  return {
    pts, total, halfWidth, pointAt, nearest, trees, tufts, skidSeeds,
    worldW: 2600, worldH: 1800,
    start: pointAt(0),
  };
}
