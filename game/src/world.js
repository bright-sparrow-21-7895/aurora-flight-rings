// World building for Aurora Flight: Ring Run: sky, lights, the procedural
// valley, the runway, the ring course and the low-poly aeroplane.
// Loaded after random.js; uses the global THREE from three.min.js.

'use strict';

const WORLD_SIZE = 4200;      // terrain extent in metres
const WATER_LEVEL = 1.6;      // lakes sit below this height
const RUNWAY_LENGTH = 760;    // metres, along the Z axis
const RUNWAY_WIDTH = 30;

// Pick a ground colour for a terrain vertex from its height and a noise
// variation, so fields, meadows, forest, rock and snow read at a glance.
function groundColor(seed, x, z, height, out) {
  const variation = fbmNoise(seed + 31, x * 0.01, z * 0.01) * 0.5 + 0.5;
  if (height < WATER_LEVEL + 0.4) {
    out.setRGB(0.13, 0.32, 0.52);                       // lake water
  } else if (height < 4) {
    out.setRGB(0.76, 0.68, 0.45);                       // sandy shore
  } else if (height < 26) {
    // Patchwork fields: alternate crop greens by a coarse grid.
    const cell = Math.abs(Math.floor(x / 130) * 7 + Math.floor(z / 130) * 13) % 3;
    if (cell === 0) out.setRGB(0.32 + variation * 0.1, 0.58, 0.24);
    else if (cell === 1) out.setRGB(0.55, 0.62, 0.22);
    else out.setRGB(0.24, 0.48, 0.22);
  } else if (height < 55) {
    out.setRGB(0.16 + variation * 0.05, 0.36, 0.18);    // forest
  } else if (height < 95) {
    out.setRGB(0.42, 0.38, 0.34);                       // rock
  } else {
    out.setRGB(0.92, 0.94, 0.97);                       // snow caps
  }
  return out;
}

// Build the terrain mesh: a subdivided plane displaced by terrainHeight,
// coloured per-vertex.
function buildTerrain(seed) {
  const segments = 150;
  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  geometry.rotateX(-Math.PI / 2);
  const positions = geometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i);
    const z = positions.getZ(i);
    const height = terrainHeight(seed, x, z);
    positions.setY(i, height);
    groundColor(seed, x, z, height, color);
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const material = new THREE.MeshLambertMaterial({ vertexColors: true });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = 'terrain';
  return mesh;
}

// A translucent water sheet so lake basins read as water, not blue dirt.
function buildWater() {
  const geometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE);
  geometry.rotateX(-Math.PI / 2);
  const material = new THREE.MeshLambertMaterial({
    color: 0x1d5f8a, transparent: true, opacity: 0.82,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.y = WATER_LEVEL;
  mesh.name = 'water';
  return mesh;
}

// The runway: dark asphalt strip, white threshold and centreline markings,
// a big "09" style number built from white boxes, plus edge lights.
function buildRunway() {
  const group = new THREE.Group();
  group.position.y = 3;   // the airfield's base elevation (see terrainHeight)
  const asphalt = new THREE.Mesh(
    new THREE.BoxGeometry(RUNWAY_WIDTH, 0.3, RUNWAY_LENGTH),
    new THREE.MeshLambertMaterial({ color: 0x2e3136 })
  );
  asphalt.position.set(0, 0.16, 180);
  group.add(asphalt);

  const white = new THREE.MeshLambertMaterial({ color: 0xf4f6f2 });
  // Centreline dashes.
  for (let z = -160; z <= 520; z += 44) {
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.34, 22), white);
    dash.position.set(0, 0.18, z);
    group.add(dash);
  }
  // Threshold bars at the south end.
  for (let i = -3; i <= 3; i++) {
    if (i === 0) continue;
    const bar = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.34, 16), white);
    bar.position.set(i * 3.6, 0.18, -176);
    group.add(bar);
  }
  // Runway number "27" painted with white boxes near the threshold.
  const digitSegments = [
    // a simple block "2" and "7" laid flat, each 10 x 18 metres
    { x: -8, z: -128, w: 9, d: 2.4 }, { x: -8, z: -137, w: 9, d: 2.4 }, { x: -8, z: -146, w: 9, d: 2.4 },
    { x: -11.5, z: -132.5, w: 2.4, d: 7 }, { x: -4.5, z: -141.5, w: 2.4, d: 7 },
    { x: 6, z: -128, w: 11, d: 2.4 }, { x: 10.5, z: -137, w: 2.4, d: 16 },
  ];
  for (const seg of digitSegments) {
    const piece = new THREE.Mesh(new THREE.BoxGeometry(seg.w, 0.34, seg.d), white);
    piece.position.set(seg.x, 0.18, seg.z);
    group.add(piece);
  }
  // Edge lights: small emissive amber boxes down both sides.
  const lightMaterial = new THREE.MeshBasicMaterial({ color: 0xffc46b });
  const lightGeometry = new THREE.BoxGeometry(0.9, 0.9, 0.9);
  for (let z = -190; z <= 550; z += 38) {
    for (const side of [-1, 1]) {
      const lamp = new THREE.Mesh(lightGeometry, lightMaterial);
      lamp.position.set(side * (RUNWAY_WIDTH / 2 + 2.5), 0.6, z);
      group.add(lamp);
    }
  }
  group.name = 'runway';
  return group;
}

// Scattered low-poly pine trees on the lower slopes for scale.
function buildTrees(seed, count) {
  const rng = makeRng(seed + 777);
  const group = new THREE.Group();
  const trunkMaterial = new THREE.MeshLambertMaterial({ color: 0x5a4230 });
  const leafMaterial = new THREE.MeshLambertMaterial({ color: 0x1e5631 });
  const trunkGeometry = new THREE.CylinderGeometry(0.5, 0.7, 3.4, 6);
  const leafGeometry = new THREE.ConeGeometry(3.4, 9, 7);
  for (let i = 0; i < count; i++) {
    const x = (rng() - 0.5) * 2400;
    const z = (rng() - 0.5) * 2400 + 100;
    const height = terrainHeight(seed, x, z);
    if (height < 5 || height > 52) continue;
    if (Math.abs(x) < 60 && z > -280 && z < 680) continue;   // keep the field clear
    const tree = new THREE.Group();
    const trunk = new THREE.Mesh(trunkGeometry, trunkMaterial);
    trunk.position.y = 1.7;
    const leaves = new THREE.Mesh(leafGeometry, leafMaterial);
    leaves.position.y = 7.6;
    tree.add(trunk, leaves);
    const scale = 0.8 + rng() * 0.9;
    tree.scale.setScalar(scale);
    tree.position.set(x, height - 0.2, z);
    group.add(tree);
  }
  group.name = 'trees';
  return group;
}

// The ring course: a dozen glowing torus rings arcing north from the runway,
// weaving left and right and climbing, generated from the seed.
function buildRingCourse(seed) {
  const rng = makeRng(seed + 4242);
  const rings = [];
  const group = new THREE.Group();
  let x = 0;
  let y = 34;
  let z = -60;
  for (let i = 0; i < 12; i++) {
    z -= 210 + rng() * 90;
    x += (rng() - 0.5) * 260;
    x = Math.max(-420, Math.min(420, x));
    y += (rng() - 0.5) * 26;
    y = Math.max(26, Math.min(85, y));
    const ringMaterial = new THREE.MeshBasicMaterial({ color: 0xffa726 });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(10, 1.1, 10, 28), ringMaterial);
    ring.position.set(x, y, z);
    ring.userData = { passed: false, index: i };
    group.add(ring);
    rings.push(ring);
  }
  group.name = 'rings';
  return { group, rings };
}

// The aeroplane: a low-poly prop plane assembled from boxes, cylinders and
// cones — bright red fuselage, cream wings, a spinning two-blade propeller.
function buildAeroplane() {
  const plane = new THREE.Group();
  const red = new THREE.MeshLambertMaterial({ color: 0xd63a2f });
  const cream = new THREE.MeshLambertMaterial({ color: 0xf3e5c8 });
  const dark = new THREE.MeshLambertMaterial({ color: 0x22282e });
  const glass = new THREE.MeshLambertMaterial({ color: 0x9fd4e8, emissive: 0x1c3d4d });

  const fuselage = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.05, 7.6, 10), red);
  fuselage.rotation.x = Math.PI / 2;
  plane.add(fuselage);

  const nose = new THREE.Mesh(new THREE.CylinderGeometry(1.05, 1.05, 0.7, 10), dark);
  nose.rotation.x = Math.PI / 2;
  nose.position.z = -3.9;
  plane.add(nose);

  const canopy = new THREE.Mesh(new THREE.SphereGeometry(0.92, 10, 8), glass);
  canopy.scale.set(0.85, 0.62, 1.5);
  canopy.position.set(0, 0.72, -0.4);
  plane.add(canopy);

  const wing = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.22, 2.1), cream);
  wing.position.set(0, -0.15, -0.9);
  plane.add(wing);

  const tailWing = new THREE.Mesh(new THREE.BoxGeometry(4.4, 0.18, 1.3), cream);
  tailWing.position.set(0, 0.25, 3.6);
  plane.add(tailWing);

  const fin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 1.9, 1.4), red);
  fin.position.set(0, 1.05, 3.6);
  plane.add(fin);

  const gearMaterial = dark;
  for (const side of [-1, 1]) {
    const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 6), gearMaterial);
    strut.position.set(side * 1.15, -1.0, -1.1);
    plane.add(strut);
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.52, 0.3, 10), gearMaterial);
    wheel.rotation.z = Math.PI / 2;
    wheel.position.set(side * 1.15, -1.55, -1.1);
    plane.add(wheel);
  }

  // Propeller: two blades on a hub, spun by the game loop.
  const prop = new THREE.Group();
  const bladeMaterial = new THREE.MeshLambertMaterial({ color: 0x333a40 });
  const bladeA = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.6, 0.12), bladeMaterial);
  const bladeB = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.42, 0.12), bladeMaterial);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(0.34, 8, 8),
    new THREE.MeshLambertMaterial({ color: 0xffc46b }));
  prop.add(bladeA, bladeB, hub);
  prop.position.z = -4.35;
  plane.add(prop);

  plane.userData.prop = prop;
  plane.name = 'aeroplane';
  return plane;
}

// Sky dome (big sphere, vertex-coloured gradient), sun and clouds.
function buildSky(scene) {
  const skyGeometry = new THREE.SphereGeometry(3600, 18, 12);
  const positions = skyGeometry.attributes.position;
  const colors = new Float32Array(positions.count * 3);
  const horizon = new THREE.Color(0xcfe8f5);
  const zenith = new THREE.Color(0x3d7ac2);
  const color = new THREE.Color();
  for (let i = 0; i < positions.count; i++) {
    const t = Math.max(0, positions.getY(i) / 3600);
    color.copy(horizon).lerp(zenith, Math.pow(t, 0.6));
    colors[i * 3] = color.r;
    colors[i * 3 + 1] = color.g;
    colors[i * 3 + 2] = color.b;
  }
  skyGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const sky = new THREE.Mesh(skyGeometry, new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false,
  }));
  sky.name = 'sky';
  scene.add(sky);

  const sun = new THREE.Mesh(
    new THREE.SphereGeometry(90, 12, 12),
    new THREE.MeshBasicMaterial({ color: 0xfff2b0, fog: false })
  );
  sun.position.set(-1400, 1500, -2400);
  scene.add(sun);
}

function buildClouds(seed, count) {
  const rng = makeRng(seed + 99);
  const group = new THREE.Group();
  const material = new THREE.MeshBasicMaterial({
    color: 0xffffff, transparent: true, opacity: 0.92,
  });
  for (let i = 0; i < count; i++) {
    const cloud = new THREE.Group();
    const puffs = 3 + Math.floor(rng() * 3);
    for (let p = 0; p < puffs; p++) {
      const puff = new THREE.Mesh(new THREE.SphereGeometry(14 + rng() * 16, 8, 6), material);
      puff.position.set((rng() - 0.5) * 46, (rng() - 0.5) * 8, (rng() - 0.5) * 22);
      puff.scale.y = 0.45;
      cloud.add(puff);
    }
    cloud.position.set((rng() - 0.5) * 3000, 170 + rng() * 160, (rng() - 0.5) * 3000);
    group.add(cloud);
  }
  group.name = 'clouds';
  return group;
}

// Assemble the whole world for a seed. Returns the pieces the game loop
// needs to animate and score against.
function buildWorld(seed) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ec, 500, 3400);

  const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x4a6b3a, 0.95);
  scene.add(hemi);
  const sunLight = new THREE.DirectionalLight(0xfff1cf, 1.6);
  sunLight.position.set(-600, 900, -800);
  scene.add(sunLight);

  buildSky(scene);
  scene.add(buildTerrain(seed));
  scene.add(buildWater());
  scene.add(buildRunway());
  scene.add(buildTrees(seed, 260));
  scene.add(buildClouds(seed, 26));

  const course = buildRingCourse(seed);
  scene.add(course.group);

  const plane = buildAeroplane();
  scene.add(plane);

  return { scene, plane, rings: course.rings };
}
