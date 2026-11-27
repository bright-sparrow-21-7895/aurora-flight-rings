// Aurora Flight: Ring Run — game logic: flight model, chase and cockpit
// cameras, the ring-scoring loop, the three game states (ready, flying,
// finished) and the deterministic screenshot poses (?shot=...&seed=...).
// Loaded last; uses THREE, the world builders and the instrument painters.

'use strict';

const params = new URLSearchParams(location.search);
const SEED = Number(params.get('seed') ?? 1) || 1;
const SHOT = params.get('shot');           // null in a normal game
const RING_SCORE = 150;
const RING_TIME_BONUS = 3;
const FLIGHT_TIME = 60;

// ---------------------------------------------------------------- setup

const canvas = document.getElementById('scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(1);
renderer.setSize(window.innerWidth, window.innerHeight);

const camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.1, 9000);
window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

const world = buildWorld(SEED);
const scene = world.scene;
const plane = world.plane;
const rings = world.rings;

// ---------------------------------------------------------------- state

const flight = {
  pos: new THREE.Vector3(0, 5.1, 330),
  heading: 0,          // radians, 0 = north, growing clockwise
  pitch: 0,            // radians, positive = nose up
  roll: 0,             // radians, positive = banked right
  speed: 0,            // metres per second
  throttle: 0,
  score: 0,
  ringsPassed: 0,
  nextRing: 0,
  timeLeft: FLIGHT_TIME,
  cockpit: false,
  crashed: false,
};

let gameState = 'ready';   // 'ready' | 'flying' | 'finished'
const keys = new Set();
let messageTimer = 0;

const hud = {
  alt: document.querySelector('#hud-alt .value'),
  spd: document.querySelector('#hud-spd .value'),
  hdg: document.querySelector('#hud-hdg .value'),
  score: document.querySelector('#hud-score .value'),
  time: document.querySelector('#hud-time .value'),
  message: document.getElementById('message'),
  startScreen: document.getElementById('start-screen'),
  endScreen: document.getElementById('end-screen'),
  finalScore: document.getElementById('final-score'),
  finalDetail: document.getElementById('final-detail'),
  panel: document.getElementById('panel-canvas'),
  cockpitCanvas: document.getElementById('cockpit-canvas'),
  left: document.getElementById('hud-left'),
  right: document.getElementById('hud-right'),
};

// ---------------------------------------------------------------- input

window.addEventListener('keydown', (event) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
    event.preventDefault();
  }
  keys.add(event.code);
  if (event.code === 'Enter' && gameState === 'ready') startFlight();
  if (event.code === 'KeyR' && gameState !== 'ready') resetFlight();
  if (event.code === 'KeyC' && gameState === 'flying') flight.cockpit = !flight.cockpit;
});
window.addEventListener('keyup', (event) => keys.delete(event.code));
hud.startScreen.addEventListener('click', () => { if (gameState === 'ready') startFlight(); });
hud.endScreen.addEventListener('click', () => { if (gameState === 'finished') resetFlight(); });

// ---------------------------------------------------------------- flow

function startFlight() {
  gameState = 'flying';
  flight.throttle = 0.78;
  hud.startScreen.style.display = 'none';
}

function resetFlight() {
  flight.pos.set(0, 5.1, 330);
  flight.heading = 0;
  flight.pitch = 0;
  flight.roll = 0;
  flight.speed = 0;
  flight.throttle = 0;
  flight.score = 0;
  flight.ringsPassed = 0;
  flight.nextRing = 0;
  flight.timeLeft = FLIGHT_TIME;
  flight.crashed = false;
  for (const ring of rings) {
    ring.userData.passed = false;
    ring.material.color.setHex(0x26c6da);
  }
  gameState = 'ready';
  hud.endScreen.style.display = 'none';
  hud.startScreen.style.display = 'flex';
}

function finishFlight() {
  gameState = 'finished';
  hud.finalScore.textContent = String(flight.score);
  hud.finalDetail.textContent =
    `Rings: ${flight.ringsPassed} / ${rings.length}` +
    (flight.crashed ? ' — the valley claims another plane' : ' — time expired');
  hud.endScreen.style.display = 'flex';
}

function flashMessage(text) {
  hud.message.textContent = text;
  hud.message.style.opacity = '1';
  messageTimer = 1.1;
}

// ---------------------------------------------------------------- flight

function forwardVector(out) {
  const cp = Math.cos(flight.pitch);
  out.set(Math.sin(flight.heading) * cp, Math.sin(flight.pitch), -Math.cos(flight.heading) * cp);
  return out;
}

const _forward = new THREE.Vector3();

function updateFlight(dt) {
  // Controls: W/S throttle, arrows pitch and bank.
  if (keys.has('KeyW')) flight.throttle = Math.min(1, flight.throttle + dt * 0.55);
  if (keys.has('KeyS')) flight.throttle = Math.max(0, flight.throttle - dt * 0.55);
  const pitchTarget = keys.has('ArrowUp') ? 0.42 : keys.has('ArrowDown') ? -0.42 : 0;
  const rollTarget = keys.has('ArrowRight') ? 0.85 : keys.has('ArrowLeft') ? -0.85 : 0;
  flight.pitch += (pitchTarget - flight.pitch) * Math.min(1, dt * 3.2);
  flight.roll += (rollTarget - flight.roll) * Math.min(1, dt * 3.4);

  // Speed chases the throttle setting; banking bleeds a little speed.
  const targetSpeed = 13 + flight.throttle * 50;
  flight.speed += (targetSpeed - flight.speed) * Math.min(1, dt * 0.9);
  flight.heading += Math.sin(flight.roll) * dt * 0.62 * Math.min(1, flight.speed / 30);

  forwardVector(_forward);
  flight.pos.addScaledVector(_forward, flight.speed * dt);
  // A slow plane sinks.
  if (flight.speed < 21 && flight.pos.y > 3) flight.pos.y -= (21 - flight.speed) * dt * 0.55;
  flight.pos.y = Math.min(flight.pos.y, 420);
  flight.pos.x = Math.max(-2000, Math.min(2000, flight.pos.x));
  flight.pos.z = Math.max(-2000, Math.min(2000, flight.pos.z));

  // Ground strike ends the flight.
  const ground = terrainHeight(SEED, flight.pos.x, flight.pos.z);
  if (flight.pos.y <= ground + 2.05) {
    flight.pos.y = ground + 2.05;
    if (flight.speed > 16 || ground > 3) {
      flight.crashed = true;
      finishFlight();
    }
  }

  // Ring scoring: the next ring is the only live one.
  const ring = rings[flight.nextRing];
  if (ring) {
    const dist = flight.pos.distanceTo(ring.position);
    if (dist < 10.5) {
      ring.userData.passed = true;
      ring.material.color.setHex(0x39d98a);
      flight.ringsPassed += 1;
      flight.nextRing += 1;
      flight.score += RING_SCORE;
      flight.timeLeft += RING_TIME_BONUS;
      flashMessage(`+${RING_SCORE}  RING ${flight.ringsPassed} OF ${rings.length}!`);
      if (flight.nextRing >= rings.length) finishFlight();
    } else if (flight.pos.z < ring.position.z - 26 && flight.heading < Math.PI) {
      // Flown well past it while heading north: count it missed.
      ring.material.color.setHex(0x8a8f94);
      flight.nextRing += 1;
      flashMessage('RING MISSED');
      if (flight.nextRing >= rings.length) finishFlight();
    }
  }

  flight.timeLeft -= dt;
  if (flight.timeLeft <= 0) {
    flight.timeLeft = 0;
    finishFlight();
  }
}

// Pose the plane mesh from the flight state.
function posePlane() {
  plane.position.copy(flight.pos);
  plane.rotation.order = 'YXZ';
  plane.rotation.y = -flight.heading;
  plane.rotation.x = flight.pitch;
  plane.rotation.z = -flight.roll;
  plane.visible = !flight.cockpit;
}

// ---------------------------------------------------------------- camera

const _camTarget = new THREE.Vector3(0, 30, 180);
const _lookTarget = new THREE.Vector3();

function updateCamera(dt, snap) {
  forwardVector(_forward);
  if (flight.cockpit) {
    camera.position.copy(flight.pos).addScaledVector(_forward, 0.6);
    camera.position.y += 1.35;
    _lookTarget.copy(flight.pos).addScaledVector(_forward, 120);
    _lookTarget.y += flight.pitch * 40;
    camera.lookAt(_lookTarget);
    return;
  }
  const back = _forward.clone();
  back.y = 0;
  back.normalize().multiplyScalar(-17);
  const desired = flight.pos.clone().add(back);
  desired.y = flight.pos.y + 6.5;
  if (snap) _camTarget.copy(desired);
  else _camTarget.lerp(desired, 1 - Math.exp(-dt * 4.5));
  camera.position.copy(_camTarget);
  _lookTarget.copy(flight.pos).addScaledVector(_forward, 26);
  _lookTarget.y += 2;
  camera.lookAt(_lookTarget);
}

// ---------------------------------------------------------------- hud

function flightReadout() {
  return {
    feet: Math.max(0, flight.pos.y * 3.281),
    knots: flight.speed * 1.944,
    headingDeg: ((flight.heading * 180 / Math.PI) % 360 + 360) % 360,
    pitch: flight.pitch,
    roll: flight.roll,
    throttle: flight.throttle,
    score: flight.score,
    timeLeft: flight.timeLeft,
    nextRing: flight.nextRing < rings.length,
  };
}

function updateHud() {
  const readout = flightReadout();
  hud.alt.textContent = String(Math.round(flight.pos.y * 3.281));
  hud.spd.textContent = String(Math.round(readout.knots));
  hud.hdg.textContent = String(Math.round(readout.headingDeg)).padStart(3, '0') + '°';
  hud.score.textContent = String(flight.score);
  hud.time.textContent = String(Math.max(0, Math.ceil(flight.timeLeft)));
  if (flight.cockpit) {
    hud.cockpitCanvas.style.display = 'block';
    hud.panel.style.display = 'none';
    hud.left.style.display = 'none';
    hud.right.style.display = 'none';
    drawCockpit(hud.cockpitCanvas, readout);
  } else {
    hud.cockpitCanvas.style.display = 'none';
    hud.panel.style.display = 'block';
    hud.left.style.display = 'flex';
    hud.right.style.display = 'flex';
    drawInstrumentStrip(hud.panel, readout);
  }
}

// Ring highlight: the next ring glows amber and breathes; the rest wait cyan.
function updateRings(time) {
  rings.forEach((ring, i) => {
    if (ring.userData.passed) return;
    if (i === flight.nextRing) {
      ring.material.color.setHex(0xffa726);
      const pulse = 1 + Math.sin(time * 4) * 0.07;
      ring.scale.setScalar(pulse);
    } else if (ring.material.color.getHex() !== 0x8a8f94) {
      ring.material.color.setHex(0x26c6da);
      ring.scale.setScalar(1);
    }
  });
}

// ------------------------------------------------------- screenshot poses

// Aim the plane at a ring from a fixed distance south of it, so the ring
// sits centre-frame over the valley. Deterministic for a given seed.
function poseShotTowardRing(ringIndex, distance, altitudeLift) {
  const ring = rings[ringIndex];
  flight.pos.set(ring.position.x * 0.55, ring.position.y + altitudeLift, ring.position.z + distance);
  const dx = ring.position.x - flight.pos.x;
  const dz = ring.position.z - flight.pos.z;
  flight.heading = Math.atan2(dx, -dz);
  flight.pitch = Math.atan2(ring.position.y - flight.pos.y, Math.hypot(dx, dz));
  flight.nextRing = ringIndex;
}

function applyShotPose(name) {
  hud.startScreen.style.display = 'none';
  if (name === 'start') {
    flight.pos.set(0, 5.1, 330);
    flight.heading = 0;
    flight.throttle = 0.25;
    flight.speed = 0;
    flight.timeLeft = FLIGHT_TIME;
    hud.startScreen.style.display = 'flex';
    hud.startScreen.classList.add('shot-banner');
  } else if (name === 'play') {
    poseShotTowardRing(2, 95, 4);
    flight.roll = 0.18;
    flight.throttle = 0.82;
    flight.speed = 54;
    flight.score = 300;
    flight.ringsPassed = 2;
    flight.timeLeft = 42;
  } else if (name === 'cockpit') {
    poseShotTowardRing(1, 120, 2);
    flight.cockpit = true;
    flight.throttle = 0.74;
    flight.speed = 49;
    flight.score = 150;
    flight.ringsPassed = 1;
    flight.timeLeft = 51;
  } else if (name === 'end') {
    poseShotTowardRing(3, 110, 6);
    flight.throttle = 0.7;
    flight.speed = 47;
    flight.score = 1250;
    flight.ringsPassed = 9;
    flight.nextRing = 9;
    flight.timeLeft = 0;
    for (let i = 0; i < 9; i++) {
      rings[i].userData.passed = true;
      rings[i].material.color.setHex(0x39d98a);
    }
    gameState = 'finished';
    hud.finalScore.textContent = '1250';
    hud.finalDetail.textContent = 'Rings: 9 / 12 — a fine run over Aurora Valley';
    hud.endScreen.style.display = 'flex';
    hud.endScreen.classList.add('shot-banner');
  }
  posePlane();
  updateCamera(0, true);
  updateHud();
}

// ---------------------------------------------------------------- loop

let lastTime = performance.now();
let elapsed = 0;

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - lastTime) / 1000);
  lastTime = now;
  elapsed += dt;

  if (!SHOT && gameState === 'flying') updateFlight(dt);
  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) hud.message.style.opacity = '0';
  }
  plane.userData.prop.rotation.z += dt * (4 + flight.throttle * 55);
  posePlane();
  updateRings(elapsed);
  updateCamera(dt, false);
  updateHud();
  renderer.render(scene, camera);
}

if (SHOT) applyShotPose(SHOT);
posePlane();
updateCamera(0, true);
updateHud();
requestAnimationFrame(frame);
