// game.js — Amber Ridge Rush: a top-down 2D circuit racer.
// Original code written for this game. Fixed 1/60s timestep, seeded PRNG only.
// No wall-clock or unseeded randomness anywhere; gameplay is fully deterministic per seed.
import { buildTrack, mulberry32 } from './track.js';

const W = 1280, H = 760;
const STEP = 1 / 60;
const TOTAL_LAPS = 3;
const params = new URLSearchParams(location.search);
const SEED = parseInt(params.get('seed') || '1', 10) || 1;
const SHOT = params.get('shot') || '';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W; canvas.height = H;

const track = buildTrack(SEED);
const rand = mulberry32(SEED * 7919 + 13);
const CP_FRACS = [0.25, 0.5, 0.75];
const CP_NAMES = ['SECTOR 1', 'SECTOR 2', 'SECTOR 3'];

const CARS = [
  { name: 'YOU', color: '#f59e0b', dark: '#b45309', num: '7', human: true, offset: -34, base: 0 },
  { name: 'NOVA', color: '#3b82f6', dark: '#1d4ed8', num: '12', human: false, offset: 30, base: 428 },
  { name: 'FERN', color: '#22c55e', dark: '#15803d', num: '23', human: false, offset: -30, base: 414 },
  { name: 'ORCHID', color: '#a855f7', dark: '#7e22ce', num: '88', human: false, offset: 34, base: 440 },
];

function fmt(t) {
  if (t == null || !isFinite(t)) return '--:--.--';
  const m = Math.floor(t / 60), s = t - m * 60;
  return String(m).padStart(2, '0') + ':' + s.toFixed(2).padStart(5, '0');
}
function ordinal(n) { return n === 1 ? '1st' : n === 2 ? '2nd' : n === 3 ? '3rd' : '4th'; }

function makeCar(def, gridRow, gridCol) {
  const back = 46 + gridRow * 64;
  const s = track.total - back;
  const p = track.pointAt(s);
  const lat = gridCol === 0 ? -38 : 38;
  return {
    def, x: p.x + p.nx * lat, y: p.y + p.ny * lat,
    angle: p.angle, speed: 0, lap: 0, nextCp: 0,
    u: -back, prevU: -back, lapStart: 0, lapTimes: [],
    finished: false, finishTime: null, offTrack: false,
    steerVis: 0, marks: [],
  };
}

const game = {
  state: 'title', // title | countdown | racing | paused | finished
  countT: 0, raceTime: 0, bestLap: null, curLapStart: 0,
  cars: [], player: null, keys: {}, camX: 1300, camY: 950, camScale: 0.45,
  marks: [], buttons: [], msg: '', msgT: 0, flash: 0,
};

function resetRace() {
  game.cars = [
    makeCar(CARS[0], 0, 0), makeCar(CARS[1], 0, 1),
    makeCar(CARS[2], 1, 0), makeCar(CARS[3], 1, 1),
  ];
  game.player = game.cars[0];
  game.raceTime = 0; game.bestLap = null; game.curLapStart = 0;
  game.marks = []; game.msg = ''; game.msgT = 0;
}

function startCountdown() {
  resetRace();
  game.state = 'countdown';
  game.countT = 3.6;
}

function placeShotCars() {
  // Deterministic mid-race tableau for the play screenshot.
  resetRace();
  game.state = 'racing';
  game.raceTime = 94.80;
  game.curLapStart = 63.20;
  game.bestLap = 30.42;
  const spots = [
    { s: 0.55, speed: 430, lap: 1, nextCp: 2, uExtra: 0 },
    { s: 0.55, speed: 445, lap: 1, nextCp: 2, uExtra: 190 },
    { s: 0.55, speed: 402, lap: 1, nextCp: 2, uExtra: -260 },
    { s: 0.55, speed: 418, lap: 1, nextCp: 2, uExtra: -520 },
  ];
  game.cars.forEach((car, i) => {
    const sp = spots[i];
    const s = track.total * sp.s + sp.uExtra;
    const p = track.pointAt(s);
    const lat = car.def.offset;
    car.x = p.x + p.nx * lat; car.y = p.y + p.ny * lat;
    car.angle = p.angle; car.speed = sp.speed; car.lap = sp.lap; car.nextCp = sp.nextCp;
    car.u = track.total * sp.lap + s; car.prevU = car.u;
    car.lapTimes = [31.60];
  });
  // Bake a trail of skid marks behind each car for a lived-in look.
  game.cars.forEach((car) => {
    for (let k = 1; k <= 14; k++) {
      const p = track.pointAt(car.u - k * 26 - track.total * car.lap);
      game.marks.push({ x: p.x + p.nx * car.def.offset, y: p.y + p.ny * car.def.offset, a: p.angle });
    }
  });
  game.msg = 'LAP 2 — MID RACE';
  game.msgT = 99;
}

function placeEndShot() {
  resetRace();
  game.state = 'finished';
  game.raceTime = 91.56;
  game.bestLap = 29.86;
  const p = game.player;
  p.lapTimes = [31.24, 30.46, 29.86];
  p.finished = true; p.finishTime = 91.56; p.lap = 3;
  game.cars[1].finished = true; game.cars[1].finishTime = 93.41; game.cars[1].lap = 3;
  game.cars[1].lapTimes = [32.10, 30.90, 30.41];
  game.cars[2].finished = true; game.cars[2].finishTime = 96.05; game.cars[2].lap = 3;
  game.cars[2].lapTimes = [33.02, 31.44, 31.59];
  game.cars[3].finished = true; game.cars[3].finishTime = 98.77; game.cars[3].lap = 3;
  game.cars[3].lapTimes = [33.80, 32.10, 32.87];
  const fin = track.pointAt(120);
  game.cars.forEach((car, i) => {
    car.x = fin.x + fin.nx * (car.def.offset) - fin.tx * i * 52;
    car.y = fin.y + fin.ny * (car.def.offset) - fin.ty * i * 52;
    car.angle = fin.angle; car.speed = 0;
  });
}

resetRace();
if (SHOT === 'play') placeShotCars();
else if (SHOT === 'end') placeEndShot();

// ---------- input ----------
const KEYMAP = { ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' };
addEventListener('keydown', (e) => {
  if (KEYMAP[e.code]) { game.keys[KEYMAP[e.code]] = true; e.preventDefault(); }
  if (e.code === 'Enter' || e.code === 'Space') {
    if (game.state === 'title' || game.state === 'finished') startCountdown();
    e.preventDefault();
  }
  if (e.code === 'KeyP' || e.code === 'Escape') {
    if (game.state === 'racing') game.state = 'paused';
    else if (game.state === 'paused') game.state = 'racing';
  }
  if (e.code === 'KeyR' && game.state === 'finished') startCountdown();
});
addEventListener('keyup', (e) => { if (KEYMAP[e.code]) game.keys[KEYMAP[e.code]] = false; });
canvas.addEventListener('click', (e) => {
  const r = canvas.getBoundingClientRect();
  const mx = (e.clientX - r.left) * (W / r.width), my = (e.clientY - r.top) * (H / r.height);
  for (const b of game.buttons) {
    if (mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h) { b.fn(); return; }
  }
  if (game.state === 'title' || game.state === 'finished') startCountdown();
});

// ---------- physics ----------
function stepCar(car, dt) {
  const near = track.nearest(car.x, car.y);
  car.offTrack = Math.abs(near.lateral) > track.halfWidth;
  let accel = 0, steer = 0;
  if (car.def.human) {
    if (game.state === 'racing') {
      if (game.keys.up) accel = 460;
      if (game.keys.down) accel = car.speed > 8 ? -620 : -260;
      if (game.keys.left) steer = -1;
      if (game.keys.right) steer = 1;
    }
  } else {
    // AI: chase a point ahead on the centreline, eased by corner sharpness.
    const look = track.pointAt(near.s + 150);
    const tx = look.x + look.nx * car.def.offset - car.x;
    const ty = look.y + look.ny * car.def.offset - car.y;
    const want = Math.atan2(ty, tx);
    let diff = want - car.angle;
    while (diff > Math.PI) diff -= 2 * Math.PI;
    while (diff < -Math.PI) diff += 2 * Math.PI;
    steer = Math.max(-1, Math.min(1, diff * 2.2));
    const ahead = track.pointAt(near.s + 260);
    const straight = Math.max(0, Math.min(1, (look.tx * ahead.tx + look.ty * ahead.ty)));
    const target = car.def.base * 0.95 * (0.66 + 0.34 * straight);
    accel = car.speed < target ? 430 : -300;
    if (game.state !== 'racing') accel = 0;
  }
  if (car.finished) accel = Math.min(accel, 0);
  // Speed-sensitive steering: nimble at low speed, calmer at full speed.
  const spd = Math.abs(car.speed);
  const sf = Math.min(1, spd / 240);
  const turnRate = 2.6 - Math.min(1, spd / 540) * 1.05;
  car.angle += steer * turnRate * sf * (car.speed >= 0 ? 1 : -1) * dt;
  car.speed += accel * dt;
  // Drag + off-track penalty.
  car.speed -= car.speed * (car.offTrack ? 0.9 : 0.22) * dt;
  if (car.offTrack) car.speed = Math.max(-120, Math.min(car.speed, 165));
  car.speed = Math.max(-130, Math.min(car.speed, 540));
  car.x += Math.cos(car.angle) * car.speed * dt;
  car.y += Math.sin(car.angle) * car.speed * dt;
  // Edge bounce: pushed back inside, speed cut.
  const n2 = track.nearest(car.x, car.y);
  if (Math.abs(n2.lateral) > track.halfWidth + 24) {
    const push = Math.abs(n2.lateral) - (track.halfWidth + 24);
    const sgn = n2.lateral > 0 ? -1 : 1;
    car.x += n2.point.nx * sgn * push;
    car.y += n2.point.ny * sgn * push;
    car.speed *= 0.55;
    car.angle += (rand() - 0.5) * 0.0; // no-op, keeps angle deterministic
  }
  // Skid marks while cornering hard at speed.
  if (spd > 260 && steer !== 0 && game.marks.length < 900) {
    game.marks.push({ x: car.x - Math.cos(car.angle) * 14, y: car.y - Math.sin(car.angle) * 14, a: car.angle });
  }
  // Progress / laps via unwrapped distance.
  const ds = car.speed * dt;
  car.prevU = car.u;
  car.u += ds;
  // Checkpoint + finish crossings (only forward progress counts).
  if (ds > 0 && !car.finished) {
    const lapBase = car.lap * track.total;
    if (car.nextCp < 3) {
      const cpU = lapBase + CP_FRACS[car.nextCp] * track.total;
      if (car.prevU < cpU && car.u >= cpU) {
        car.nextCp++;
        if (car.def.human) { game.msg = CP_NAMES[car.nextCp - 1] + ' CLEAR'; game.msgT = 1.6; }
      }
    } else {
      const finU = (car.lap + 1) * track.total;
      if (car.prevU < finU && car.u >= finU) {
        const lapTime = game.raceTime - car.lapStart;
        car.lapTimes.push(lapTime);
        if (car.def.human) {
          if (game.bestLap == null || lapTime < game.bestLap) game.bestLap = lapTime;
          game.curLapStart = game.raceTime;
        }
        car.lapStart = game.raceTime;
        car.lap++;
        car.nextCp = 0;
        if (car.lap >= TOTAL_LAPS) {
          car.finished = true;
          car.finishTime = game.raceTime;
          if (car.def.human) {
            game.state = 'finished';
            game.msg = '';
          }
        } else if (car.def.human) {
          game.msg = 'LAP ' + (car.lap + 1) + ' / ' + TOTAL_LAPS;
          game.msgT = 1.8;
        }
      }
    }
  }
}

function rankOf(car) {
  const order = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.u - a.u;
  });
  return order.indexOf(car) + 1;
}

function step(dt) {
  if (SHOT) return; // screenshot modes are frozen tableaus
  if (game.state === 'countdown') {
    game.countT -= dt;
    if (game.countT <= 0) { game.state = 'racing'; game.flash = 0.6; }
    return;
  }
  if (game.state !== 'racing') return;
  game.raceTime += dt;
  if (game.msgT > 0) game.msgT -= dt;
  if (game.flash > 0) game.flash -= dt;
  for (const car of game.cars) stepCar(car, dt);
}

// ---------- drawing ----------
function drawRoad() {
  const pts = track.pts;
  // Asphalt.
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath();
  ctx.strokeStyle = '#3a3f46'; ctx.lineWidth = track.halfWidth * 2;
  ctx.stroke();
  ctx.strokeStyle = '#454b53'; ctx.lineWidth = track.halfWidth * 2 - 14;
  ctx.stroke();
  // Red/white curbs on both edges.
  for (const side of [-1, 1]) {
    for (let i = 0; i < pts.length; i += 12) {
      const a = pts[i], b = pts[(i + 12) % pts.length];
      ctx.beginPath();
      ctx.moveTo(a.x + a.nx * side * track.halfWidth, a.y + a.ny * side * track.halfWidth);
      ctx.lineTo(b.x + b.nx * side * track.halfWidth, b.y + b.ny * side * track.halfWidth);
      ctx.strokeStyle = ((i / 12) % 2 === 0) ? '#e11d48' : '#f8fafc';
      ctx.lineWidth = 9;
      ctx.stroke();
    }
  }
  // Centre dashes.
  ctx.setLineDash([26, 34]);
  ctx.beginPath();
  pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath();
  ctx.strokeStyle = 'rgba(248,250,252,0.55)'; ctx.lineWidth = 4;
  ctx.stroke();
  ctx.setLineDash([]);
  // Baked skid marks.
  ctx.strokeStyle = 'rgba(15,15,18,0.28)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const s of track.skidSeeds) {
    ctx.beginPath();
    ctx.moveTo(s.x - Math.cos(s.a) * s.len / 2, s.y - Math.sin(s.a) * s.len / 2);
    ctx.lineTo(s.x + Math.cos(s.a) * s.len / 2, s.y + Math.sin(s.a) * s.len / 2);
    ctx.stroke();
  }
  // Start / finish checker line.
  const st = track.start;
  const cw = 13;
  for (let r = -3; r < 3; r++) {
    for (let c = 0; c < 2; c++) {
      const on = (r + c) % 2 === 0;
      ctx.fillStyle = on ? '#f8fafc' : '#111827';
      const cx = st.x + st.nx * (r * cw + cw / 2) + st.tx * (c * cw - cw);
      const cy = st.y + st.ny * (r * cw + cw / 2) + st.ty * (c * cw - cw);
      ctx.save();
      ctx.translate(cx, cy); ctx.rotate(st.angle);
      ctx.fillRect(-cw / 2, -cw / 2, cw, cw);
      ctx.restore();
    }
  }
}

function drawCar(car) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(2, 4, 24, 13, 0, 0, 6.2832); ctx.fill();
  // Body.
  ctx.fillStyle = car.def.dark;
  roundRect(-24, -12, 48, 24, 7); ctx.fill();
  ctx.fillStyle = car.def.color;
  roundRect(-24, -10, 48, 20, 6); ctx.fill();
  // Nose + rear wing.
  ctx.fillStyle = car.def.color;
  ctx.beginPath(); ctx.moveTo(24, -8); ctx.lineTo(30, 0); ctx.lineTo(24, 8); ctx.closePath(); ctx.fill();
  ctx.fillStyle = car.def.dark;
  ctx.fillRect(-26, -13, 5, 26);
  // Cockpit + windshield.
  ctx.fillStyle = '#0f172a';
  roundRect(-4, -8, 14, 16, 4); ctx.fill();
  ctx.fillStyle = '#bae6fd';
  ctx.fillRect(8, -7, 5, 14);
  // Wheels.
  ctx.fillStyle = '#111827';
  ctx.fillRect(12, -14, 10, 5); ctx.fillRect(12, 9, 10, 5);
  ctx.fillRect(-16, -14, 10, 5); ctx.fillRect(-16, 9, 10, 5);
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(car.def.num, -12, 0);
  ctx.restore();
  // Name tag for AI cars.
  if (!car.def.human) {
    ctx.fillStyle = 'rgba(15,23,42,0.75)';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(car.def.name, car.x, car.y - 24);
  }
}

function roundRect(x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(x, y, w, h, fill) {
  ctx.fillStyle = fill || 'rgba(10,14,20,0.72)';
  roundRect(x, y, w, h, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.5; ctx.stroke();
}

function drawHUD() {
  const p = game.player;
  let lapTime = 0;
  if (game.state === 'racing' || game.state === 'paused') lapTime = game.raceTime - game.curLapStart;
  else if (game.state === 'finished') lapTime = p.lapTimes[p.lapTimes.length - 1] || 0;
  // Top-left: lap + times.
  panel(16, 14, 268, 118);
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('LAP ' + Math.min(TOTAL_LAPS, p.lap + 1) + '/' + TOTAL_LAPS, 30, 48);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 19px sans-serif';
  ctx.fillText('LAP  ' + fmt(lapTime), 30, 78);
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText('BEST ' + fmt(game.bestLap), 30, 104);
  // Top-right: speed + position.
  panel(W - 284, 14, 268, 118);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText(String(Math.round(Math.abs(p.speed) * 0.45)), W - 92, 62);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('km/h', W - 52, 62);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(ordinal(rankOf(p)) + ' / 4', W - 30, 104);
  // Top-centre: total time.
  panel(W / 2 - 110, 14, 220, 52);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText(fmt(game.raceTime), W / 2, 50);
  // Centre flash message.
  if (game.msgT > 0 && game.msg) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 34px sans-serif';
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillText(game.msg, W / 2 + 3, 153);
    ctx.fillStyle = '#fde68a';
    ctx.fillText(game.msg, W / 2, 150);
  }
  if (game.flash > 0) {
    ctx.textAlign = 'center';
    ctx.font = 'bold 64px sans-serif';
    ctx.fillStyle = '#4ade80';
    ctx.fillText('GO!', W / 2, 330);
  }
  // Off-track warning.
  if (p.offTrack && game.state === 'racing') {
    ctx.textAlign = 'center';
    ctx.font = 'bold 22px sans-serif';
    ctx.fillStyle = '#f87171';
    ctx.fillText('OFF TRACK — SLOWING DOWN', W / 2, 700);
  }
  drawMinimap();
}

function drawMinimap() {
  const mw = 230, mh = 150, mx = W - mw - 16, my = H - mh - 16;
  panel(mx - 8, my - 8, mw + 16, mh + 16);
  const sx = mw / track.worldW, sy = mh / track.worldH;
  ctx.save();
  ctx.beginPath(); ctx.rect(mx, my, mw, mh); ctx.clip();
  ctx.beginPath();
  track.pts.forEach((p, i) => {
    const X = mx + p.x * sx, Y = my + p.y * sy;
    if (i === 0) ctx.moveTo(X, Y); else ctx.lineTo(X, Y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#94a3b8'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2; ctx.stroke();
  for (const car of game.cars) {
    ctx.beginPath();
    ctx.arc(mx + car.x * sx, my + car.y * sy, car.def.human ? 6 : 4.5, 0, 6.2832);
    ctx.fillStyle = car.def.color;
    ctx.fill();
    ctx.strokeStyle = '#0f172a'; ctx.lineWidth = 1.5; ctx.stroke();
  }
  ctx.restore();
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 12px sans-serif';
  ctx.fillText('AMBER RIDGE', mx + 2, my + mh + 12);
}

function drawTitle() {
  ctx.fillStyle = 'rgba(8,12,18,0.55)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 74px sans-serif';
  ctx.fillText('AMBER RIDGE', W / 2, 250);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 92px sans-serif';
  ctx.fillText('RUSH', W / 2, 340);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText('3 LAPS  •  4 RACERS  •  ONE RIDGE ROAD', W / 2, 388);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '20px sans-serif';
  ctx.fillText('Arrow keys / WASD to drive  •  P to pause  •  Hit all 4 checkpoints each lap', W / 2, 440);
  ctx.fillText('Grass slows you down — stay on the asphalt!', W / 2, 470);
  const bw = 260, bh = 64, bx = W / 2 - bw / 2, by = 520;
  game.buttons = [{ x: bx, y: by, w: bw, h: bh, fn: startCountdown }];
  ctx.fillStyle = '#f59e0b';
  roundRect(bx, by, bw, bh, 14); ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('START RACE', W / 2, by + 42);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px sans-serif';
  ctx.fillText('or press Enter', W / 2, by + 92);
}

function drawCountdown() {
  const n = Math.ceil(game.countT - 0.6);
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(8,12,18,0.45)';
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 120px sans-serif';
  ctx.fillText(n > 0 ? String(n) : 'GO!', W / 2, 380);
  ctx.fillStyle = '#fde68a';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('GET READY', W / 2, 440);
}

function drawPaused() {
  ctx.fillStyle = 'rgba(8,12,18,0.6)';
  ctx.fillRect(0, 0, W, H);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 64px sans-serif';
  ctx.fillText('PAUSED', W / 2, 360);
  ctx.font = '22px sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('Press P or Esc to resume', W / 2, 410);
}

function drawFinished() {
  ctx.fillStyle = 'rgba(8,12,18,0.62)';
  ctx.fillRect(0, 0, W, H);
  const order = [...game.cars].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.u - a.u;
  });
  const pw = 620, ph = 480, px = W / 2 - pw / 2, py = 120;
  panel(px, py, pw, ph, 'rgba(10,14,20,0.92)');
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 44px sans-serif';
  ctx.fillText('RACE COMPLETE', W / 2, py + 62);
  const p = game.player;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('You finished ' + ordinal(rankOf(p)) + ' of 4', W / 2, py + 108);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillStyle = '#a7f3d0';
  ctx.fillText('TOTAL  ' + fmt(game.raceTime) + '     BEST LAP  ' + fmt(game.bestLap), W / 2, py + 148);
  ctx.textAlign = 'left';
  ctx.font = 'bold 22px sans-serif';
  order.forEach((car, i) => {
    const y = py + 196 + i * 44;
    ctx.fillStyle = car.def.color;
    ctx.fillText((i + 1) + '.', px + 56, y);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(car.def.human ? 'YOU' : car.def.name, px + 96, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(car.finished ? fmt(car.finishTime) : 'DNF', px + pw - 56, y);
    ctx.textAlign = 'left';
  });
  const bw = 260, bh = 58, bx = W / 2 - bw / 2, by = py + ph - 76;
  game.buttons = [{ x: bx, y: by, w: bw, h: bh, fn: startCountdown }];
  ctx.fillStyle = '#f59e0b';
  roundRect(bx, by, bw, bh, 12); ctx.fill();
  ctx.fillStyle = '#1c1917';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('RACE AGAIN', W / 2, by + 38);
}

function render() {
  // Camera.
  let cx, cy, scale;
  if (game.state === 'title') { cx = 1300; cy = 950; scale = 0.44; }
  else if (game.state === 'finished' && SHOT === 'end') { cx = 1300; cy = 950; scale = 0.44; }
  else { cx = game.player.x; cy = game.player.y; scale = 1; }
  game.camX = cx; game.camY = cy; game.camScale = scale;
  ctx.fillStyle = '#2f7d32';
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.scale(scale, scale);
  ctx.translate(-cx, -cy);
  // Grass base + tufts.
  ctx.fillStyle = '#3c9a3f';
  ctx.fillRect(0, 0, track.worldW, track.worldH);
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  for (const t of track.tufts) {
    ctx.beginPath();
    ctx.moveTo(t.x, t.y);
    ctx.lineTo(t.x + Math.cos(t.a) * 7, t.y + Math.sin(t.a) * 7);
    ctx.lineWidth = 2; ctx.stroke();
  }
  drawRoad();
  // Dynamic skid marks.
  ctx.strokeStyle = 'rgba(15,15,18,0.35)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const m of game.marks) {
    ctx.beginPath();
    ctx.moveTo(m.x - Math.cos(m.a) * 12, m.y - Math.sin(m.a) * 12);
    ctx.lineTo(m.x + Math.cos(m.a) * 12, m.y + Math.sin(m.a) * 12);
    ctx.stroke();
  }
  // Trees.
  for (const t of track.trees) {
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath(); ctx.ellipse(t.x + 4, t.y + 5, t.r, t.r * 0.8, 0, 0, 6.2832); ctx.fill();
    ctx.fillStyle = t.shade > 0.5 ? '#1d6b2e' : '#27853a';
    ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 6.2832); ctx.fill();
    ctx.fillStyle = '#3fae52';
    ctx.beginPath(); ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.55, 0, 6.2832); ctx.fill();
  }
  for (const car of game.cars) drawCar(car);
  ctx.restore();
  if (game.state === 'title') { drawHUDTitleOnly(); drawTitle(); return; }
  drawHUD();
  if (game.state === 'countdown') drawCountdown();
  if (game.state === 'paused') drawPaused();
  if (game.state === 'finished') drawFinished();
}

function drawHUDTitleOnly() {
  // Small corner badge on the title screen so the game reads as a racer at a glance.
  panel(16, 14, 210, 44);
  ctx.textAlign = 'left';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('3 LAPS  •  4 RACERS', 30, 43);
}

let last = 0, acc = 0;
function frame(ts) {
  if (!last) last = ts;
  let dt = (ts - last) / 1000;
  last = ts;
  if (dt > 0.25) dt = 0.25;
  acc += dt;
  let guard = 0;
  while (acc >= STEP && guard < 8) { step(STEP); acc -= STEP; guard++; }
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__game = game;
window.__track = track;
window.__shotReady = true;
