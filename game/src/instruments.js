// Lit flight instruments for Aurora Flight: Ring Run, drawn with Canvas 2D.
// Two surfaces share the same gauge painters: a compact three-gauge strip
// that sits under the chase view, and the full cockpit overlay with its
// frame, dashboard and a six-gauge cluster.

'use strict';

const GAUGE_FACE = '#0a1f16';
const GAUGE_RIM = '#39d98a';
const GAUGE_TICK = '#b9ffd9';
const GAUGE_NEEDLE = '#ffd75e';
const GAUGE_TEXT = '#eafff2';

// One round gauge shell: dark face, glowing rim, tick ring and a label.
function gaugeShell(ctx, cx, cy, radius, label) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.fillStyle = GAUGE_FACE;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = GAUGE_RIM;
  ctx.shadowColor = 'rgba(57,217,138,.8)';
  ctx.shadowBlur = 9;
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = GAUGE_TEXT;
  ctx.font = `700 ${Math.round(radius * 0.24)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText(label, cx, cy + radius * 0.62);
  ctx.restore();
}

function gaugeTicks(ctx, cx, cy, radius, count, startAngle, sweep) {
  ctx.save();
  ctx.strokeStyle = GAUGE_TICK;
  ctx.lineWidth = 2;
  for (let i = 0; i <= count; i++) {
    const angle = startAngle + (sweep * i) / count;
    const inner = radius * 0.78;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(angle) * inner, cy + Math.sin(angle) * inner);
    ctx.lineTo(cx + Math.cos(angle) * radius * 0.92, cy + Math.sin(angle) * radius * 0.92);
    ctx.stroke();
  }
  ctx.restore();
}

function gaugeNeedle(ctx, cx, cy, radius, angle) {
  ctx.save();
  ctx.strokeStyle = GAUGE_NEEDLE;
  ctx.lineWidth = 3.5;
  ctx.lineCap = 'round';
  ctx.shadowColor = 'rgba(255,215,94,.8)';
  ctx.shadowBlur = 6;
  ctx.beginPath();
  ctx.moveTo(cx - Math.cos(angle) * radius * 0.18, cy - Math.sin(angle) * radius * 0.18);
  ctx.lineTo(cx + Math.cos(angle) * radius * 0.72, cy + Math.sin(angle) * radius * 0.72);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(cx, cy, radius * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = GAUGE_NEEDLE;
  ctx.fill();
  ctx.restore();
}

function gaugeValue(ctx, cx, cy, radius, text) {
  ctx.save();
  ctx.fillStyle = GAUGE_TEXT;
  ctx.font = `700 ${Math.round(radius * 0.3)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText(text, cx, cy + radius * 0.34);
  ctx.restore();
}

// Airspeed: 0..200 knots mapped over 270 degrees.
function drawSpeedometer(ctx, cx, cy, radius, knots) {
  gaugeShell(ctx, cx, cy, radius, 'KNOTS');
  const start = Math.PI * 0.75;
  const sweep = Math.PI * 1.5;
  gaugeTicks(ctx, cx, cy, radius, 10, start, sweep);
  const frac = Math.max(0, Math.min(1, knots / 200));
  gaugeNeedle(ctx, cx, cy, radius, start + sweep * frac);
  gaugeValue(ctx, cx, cy, radius, String(Math.round(knots)));
}

// Altimeter: 0..1000 ft per revolution, like the real thing.
function drawAltimeter(ctx, cx, cy, radius, feet) {
  gaugeShell(ctx, cx, cy, radius, 'ALT FT');
  gaugeTicks(ctx, cx, cy, radius, 10, -Math.PI / 2, Math.PI * 2);
  const frac = ((feet % 1000) + 1000) % 1000 / 1000;
  gaugeNeedle(ctx, cx, cy, radius, -Math.PI / 2 + frac * Math.PI * 2);
  gaugeValue(ctx, cx, cy, radius, String(Math.round(feet)));
}

// Attitude indicator: a ball split sky/ground that rolls and pitches with
// the aeroplane, with a fixed aircraft symbol in front.
function drawAttitude(ctx, cx, cy, radius, pitchRad, rollRad) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.translate(cx, cy);
  ctx.rotate(-rollRad);
  const pitchOffset = Math.max(-radius, Math.min(radius, pitchRad * radius * 1.6));
  ctx.fillStyle = '#2f7fc4';
  ctx.fillRect(-radius, -radius + pitchOffset - radius, radius * 2, radius * 2);
  ctx.fillStyle = '#7a5a34';
  ctx.fillRect(-radius, pitchOffset, radius * 2, radius * 2);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-radius, pitchOffset);
  ctx.lineTo(radius, pitchOffset);
  ctx.stroke();
  ctx.restore();

  gaugeShellRingOnly(ctx, cx, cy, radius);
  ctx.save();
  ctx.strokeStyle = GAUGE_NEEDLE;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - radius * 0.55, cy);
  ctx.lineTo(cx - radius * 0.16, cy);
  ctx.moveTo(cx + radius * 0.16, cy);
  ctx.lineTo(cx + radius * 0.55, cy);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 3.5, 0, Math.PI * 2);
  ctx.fillStyle = GAUGE_NEEDLE;
  ctx.fill();
  ctx.fillStyle = GAUGE_TEXT;
  ctx.font = `700 ${Math.round(radius * 0.22)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText('ATTITUDE', cx, cy + radius * 1.22);
  ctx.restore();
}

function gaugeShellRingOnly(ctx, cx, cy, radius) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = 3;
  ctx.strokeStyle = GAUGE_RIM;
  ctx.shadowColor = 'rgba(57,217,138,.8)';
  ctx.shadowBlur = 9;
  ctx.stroke();
  ctx.restore();
}

// Heading indicator: a compass card that rotates under a fixed lubber line.
function drawHeadingGauge(ctx, cx, cy, radius, headingDeg) {
  gaugeShell(ctx, cx, cy, radius, 'HDG');
  ctx.save();
  ctx.fillStyle = GAUGE_TICK;
  ctx.font = `700 ${Math.round(radius * 0.26)}px Arial`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cardinals = [[0, 'N'], [90, 'E'], [180, 'S'], [270, 'W']];
  for (const [deg, letter] of cardinals) {
    const rel = ((deg - headingDeg) * Math.PI) / 180 - Math.PI / 2;
    ctx.fillText(letter, cx + Math.cos(rel) * radius * 0.5, cy + Math.sin(rel) * radius * 0.5);
  }
  ctx.restore();
  ctx.save();
  ctx.fillStyle = '#ff5a4e';
  ctx.beginPath();
  ctx.moveTo(cx, cy - radius * 0.95);
  ctx.lineTo(cx - 6, cy - radius * 0.72);
  ctx.lineTo(cx + 6, cy - radius * 0.72);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  gaugeValue(ctx, cx, cy, radius, String(Math.round(headingDeg)).padStart(3, '0') + '°');
}

// The compact strip shown in chase view: speed, attitude, altitude.
function drawInstrumentStrip(canvas, flight) {
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.save();
  ctx.fillStyle = 'rgba(4, 20, 14, .66)';
  ctx.strokeStyle = 'rgba(94,234,160,.5)';
  ctx.lineWidth = 1.5;
  const x = 6, y = 6, w = canvas.width - 12, h = canvas.height - 12, r = 12;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  const cy = canvas.height / 2 + 4;
  drawSpeedometer(ctx, 82, cy, 44, flight.knots);
  drawAttitude(ctx, 230, cy - 8, 44, flight.pitch, flight.roll);
  drawAltimeter(ctx, 378, cy, 44, flight.feet);
}

// The full cockpit overlay: window frame, glareshield, dashboard and the
// six-gauge cluster, drawn over the 3D view from inside the cabin.
function drawCockpit(canvas, flight) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const frame = '#14181d';
  const frameEdge = '#2b323a';
  ctx.fillStyle = frame;
  // Roof band and centre post.
  ctx.fillRect(0, 0, w, 54);
  ctx.fillRect(w / 2 - 13, 0, 26, 300);
  // Side pillars, angled inwards.
  ctx.beginPath();
  ctx.moveTo(0, 0); ctx.lineTo(210, 0); ctx.lineTo(120, 430); ctx.lineTo(0, 470);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(w, 0); ctx.lineTo(w - 210, 0); ctx.lineTo(w - 120, 430); ctx.lineTo(w, 470);
  ctx.closePath(); ctx.fill();
  // Dashboard block across the bottom.
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h - 300);
  ctx.quadraticCurveTo(w / 2, h - 395, w, h - 300);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fillStyle = '#10141a';
  ctx.fill();
  ctx.strokeStyle = frameEdge;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, h - 300);
  ctx.quadraticCurveTo(w / 2, h - 395, w, h - 300);
  ctx.stroke();

  // Gauge cluster on the dashboard.
  const baseY = h - 168;
  drawAttitude(ctx, w / 2 - 190, baseY - 14, 74, flight.pitch, flight.roll);
  drawSpeedometer(ctx, w / 2 - 380, baseY, 66, flight.knots);
  drawAltimeter(ctx, w / 2 + 8, baseY, 66, flight.feet);
  drawHeadingGauge(ctx, w / 2 + 196, baseY, 66, flight.headingDeg);
  drawThrottleGauge(ctx, w / 2 + 384, baseY, 66, flight.throttle);
  drawScoreGauge(ctx, w / 2, baseY + 128, flight);

  // Warning-light row: little lit lamps along the glareshield.
  const lamps = [
    ['RING', flight.nextRing ? '#39d98a' : '#234'],
    ['GEAR', '#39d98a'],
    ['FUEL', '#ffc46b'],
    ['TIME', flight.timeLeft <= 10 ? '#ff5a4e' : '#39d98a'],
  ];
  ctx.save();
  ctx.font = '700 15px Arial';
  ctx.textAlign = 'center';
  lamps.forEach(([label, color], i) => {
    const lx = w / 2 - 240 + i * 160;
    const ly = h - 316;
    ctx.beginPath();
    ctx.arc(lx, ly, 13, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#cfe8d8';
    ctx.fillText(label, lx, ly + 32);
  });
  ctx.restore();
}

// Throttle quadrant as a simple vertical-bar gauge in a round shell.
function drawThrottleGauge(ctx, cx, cy, radius, throttle) {
  gaugeShell(ctx, cx, cy, radius, 'THROTTLE');
  ctx.save();
  const barW = radius * 0.3;
  const barH = radius * 0.82;
  ctx.fillStyle = '#1d2b23';
  ctx.fillRect(cx - barW / 2, cy - barH / 2 - radius * 0.08, barW, barH);
  ctx.fillStyle = '#ffc46b';
  const filled = barH * Math.max(0, Math.min(1, throttle));
  ctx.fillRect(cx - barW / 2, cy + barH / 2 - radius * 0.08 - filled, barW, filled);
  ctx.fillStyle = GAUGE_TEXT;
  ctx.font = `700 ${Math.round(radius * 0.26)}px Arial`;
  ctx.textAlign = 'center';
  ctx.fillText(Math.round(throttle * 100) + '%', cx, cy - radius * 0.62);
  ctx.restore();
}

// Score and clock readout, lettered on the dashboard centre.
function drawScoreGauge(ctx, cx, cy, flight) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd75e';
  ctx.font = '800 44px Arial';
  ctx.fillText('SCORE ' + flight.score, cx - 130, cy);
  ctx.fillStyle = '#8fd8ff';
  ctx.fillText('TIME ' + Math.max(0, Math.ceil(flight.timeLeft)), cx + 190, cy);
  ctx.restore();
}
