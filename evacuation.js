import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { shader, randomStream } from "./stars.js";

const random = randomStream(209);
const steel = new THREE.MeshStandardMaterial({
  color: 0x677889,
  metalness: 0.47,
  roughness: 0.46,
});
const shell = new THREE.MeshStandardMaterial({
  color: 0xd2d9dd,
  metalness: 0.3,
  roughness: 0.6,
});
const black = new THREE.MeshStandardMaterial({ color: 0x141d27 });
const amber = new THREE.MeshBasicMaterial({ color: 0xffaf48 });
const white = new THREE.MeshBasicMaterial({ color: 0xe6fdff });
const box = new THREE.BoxGeometry();
const ball = new THREE.SphereGeometry(1, 32, 24);
function part(parent, geometry, material, x, y, z, w = 1, h = 1, d = 1) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Build one rigid hull per material, then share the geometry across the convoy.
function vessel(plumeTime) {
  const hull = new THREE.Group();
  function tube(r1, r2, l, z, material, x = 0, y = 0) {
    const shape = new THREE.CylinderGeometry(r1, r2, l, 20).rotateX(
      Math.PI / 2,
    );
    part(hull, shape, material, x, y, z);
  }
  tube(0.065, 0.21, 0.51, 0.64, shell);
  tube(0.21, 0.21, 0.78, 0, shell);
  tube(0.214, 0.214, 0.16, 0.28, black);
  tube(0.217, 0.217, 0.035, 0.15, amber);
  tube(0.18, 0.18, 0.64, -0.61, steel);
  for (let i = 0; i < 8; i++) tube(0.21, 0.21, 0.024, -0.41 - i * 0.056, black);
  for (const x of [-0.31, 0.31]) {
    part(hull, box, steel, x * 0.6, 0, -0.26, 0.36, 0.08, 0.95);
    tube(0.025, 0.124, 0.48, 0.03, shell, x);
    tube(0.124, 0.124, 0.54, -0.48, steel, x);
    tube(0.078, 0.14, 0.18, -0.84, black, x);
    tube(0.119, 0.119, 0.023, -0.94, white, x);
    for (let i = 0; i < 6; i++)
      part(
        hull,
        box,
        white,
        x * 0.65,
        0.078,
        0.095 - i * 0.069,
        0.018,
        0.023,
        0.035,
      );
  }
  tube(0.158, 0.158, 0.03, -0.94, white);
  const ship = new THREE.Group();
  for (const material of [shell, black, steel, amber, white]) {
    const pieces = hull.children
      .filter((m) => m.material === material)
      .map((m) => {
        m.updateMatrix();
        return m.geometry.clone().applyMatrix4(m.matrix);
      });
    ship.add(new THREE.Mesh(mergeGeometries(pieces), material));
  }
  const plume = shader(
    `
    void main(){
      float brightness=pow(coords.y,2.)*(.83+.17*n(coords*18.+time*9.));
      gl_FragColor=vec4(mix(vec3(.09,.45,1.),vec3(.85,1.,1.),brightness),brightness);
    }
  `,
    { time: plumeTime },
    {
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
  );
  for (const x of [-0.31, 0, 0.31]) {
    part(
      ship,
      new THREE.CylinderGeometry(0.13, 0.006, 3.6, 10).rotateX(Math.PI / 2),
      plume,
      x,
      0,
      -2.75,
    );
  }
  return ship;
}

function passenger(index) {
  const person = new THREE.Group();
  const suit = shader(`
    void main(){
      vec3 v=normalize(viewNormal);
      float rim=pow(1.-max(0.,dot(v,normalize(eye))),4.);
      vec3 c=vec3(.013,.022,.034)+vec3(.05,.09,.15)*max(v.y,0.);
      c+=rim*mix(vec3(.18,.37,.53),vec3(1.,.55,.27),v.x*.5+.5);
      gl_FragColor=vec4(c,1.);
    }
  `);
  const torso = new THREE.LatheGeometry(
    [
      [0.18, -1.06],
      [0.19, -0.87],
      [0.159, -0.67],
      [0.185, -0.49],
      [0.206, -0.35],
      [0.206, -0.297],
      [0.191, -0.263],
      [0.156, -0.245],
      [0.103, -0.224],
      [0.078, -0.19],
      [0.073, -0.11],
    ].map(([r, y]) => new THREE.Vector2(r, y)),
    40,
  );
  part(person, torso, suit, 0, 0, 0, 1, 1, 0.64);
  part(person, ball, suit, 0, -0.134, 0, 0.069, 0.132, 0.077);
  part(person, ball, suit, 0, 0.009, 0, 0.099, 0.139, 0.127);
  part(person, ball, suit, 0, -0.056, -0.036, 0.086, 0.102, 0.105);
  part(person, ball, black, 0, -0.204, 0, 0.114, 0.038, 0.103);
  part(person, box, steel, 0, -0.325, 0.128, 0.087, 0.009, 0.005);
  if (index % 3 !== 0) {
    part(person, ball, suit, 0, 0.042, 0.009, 0.105, 0.122, 0.129);
    part(
      person,
      ball,
      suit,
      0,
      index % 3 === 1 ? 0.012 : -0.082,
      0.115,
      0.072,
      0.068,
      0.076,
    );
  }
  for (const side of [-1, 1]) {
    part(person, ball, suit, 0.094 * side, -0.012, 0, 0.017, 0.037, 0.021);
    part(
      person,
      ball,
      suit,
      0.19 * side,
      -0.447,
      0,
      0.066,
      0.18,
      0.081,
    ).rotation.z = 0.125 * side;
    part(
      person,
      ball,
      suit,
      0.21 * side,
      -0.68,
      -0.054,
      0.057,
      0.176,
      0.058,
    ).rotation.x = 0.49;
    part(person, ball, suit, 0.21 * side, -0.851, -0.143, 0.046, 0.094, 0.034);
    part(person, ball, suit, 0.094 * side, -1.228, 0, 0.095, 0.45, 0.104);
  }
  return person;
}

function deck() {
  const room = new THREE.Group();
  for (const sign of [-1, 1]) {
    for (const x of [1.88, 3.42]) {
      part(room, box, black, x * sign, 0, -4.8, 0.18, 6, 0.32).rotation.z =
        sign * 0.21;
      part(
        room,
        box,
        steel,
        (x - 0.09) * sign,
        0,
        -4.72,
        0.034,
        6,
        0.2,
      ).rotation.z = sign * 0.21;
    }
    part(room, box, black, 0, sign * 2.41, -4.5, 12, 1.51, 0.76);
    part(room, box, steel, 0, sign * 1.67, -4.09, 12, 0.07, 0.02);
    for (let i = -8; i <= 8; i++) {
      part(
        room,
        box,
        i % 3 ? amber : white,
        i * 0.55,
        sign * 1.73,
        -4.1,
        0.34,
        0.014,
        0.02,
      );
    }
  }
  part(room, box, steel, 0, -0.79, -3.97, 12, 0.058, 0.068);
  part(room, box, black, 0, -0.86, -3.97, 12, 0.1, 0.08);
  for (let i = -6; i <= 6; i++)
    part(room, box, black, i * 0.88, -1.5, -3.97, 0.052, 1.36, 0.06);
  const viewers = [];
  for (const [x, y, z] of [
    [-1.85, -0.06, -3.4],
    [-1.27, -0.28, -3.38],
    [-0.74, -0.085, -2.73],
    [0.91, -0.23, -3.49],
    [1.37, -0.09, -3.12],
    [1.98, 0.01, -3.76],
  ]) {
    const figure = passenger(viewers.length);
    figure.position.set(x, y, z);
    room.add(figure);
    viewers.push(figure);
  }
  return { room, viewers };
}

export function evacuation(world, giant) {
  const { room, viewers } = deck();
  const ships = new THREE.Group();
  const plumeTime = { value: 0 };
  const prototype = vessel(plumeTime);
  for (let i = 0; i < 24; i++) {
    const ship = prototype.clone();
    ship.userData = {
      x: random() * 10 - 5,
      y: random() * 4 - 2,
      z: random() * 3,
      delay: random(),
    };
    ships.add(ship);
  }
  const drive = new THREE.Mesh(
    new THREE.TorusGeometry(0.57, 0.039, 8, 64),
    white,
  );
  drive.position.z = -0.55;
  prototype.add(drive);
  part(prototype, box, steel, 0, 0, -0.55, 1.12, 0.064, 0.093);
  part(prototype, box, steel, 0, 0, -0.55, 0.063, 1.12, 0.093);
  const light = new THREE.DirectionalLight(0xffd7b2, 3.7);
  light.position.set(-4, 6, 2);
  world.add(
    ships,
    room,
    light,
    new THREE.HemisphereLight(0xadceff, 0x534c63, 1.12),
  );
  function draw(t, camera, aspect) {
    const active = t >= 35 && t < 87;
    const inside = t < 57;
    room.visible = inside && active;
    ships.visible = giant.group.visible = active;
    plumeTime.value = t;
    if (!active) return;
    const u = (t - 35) / 22;
    const v = (t - 57) / 30;
    const f = THREE.MathUtils.smoothstep(t, 47, 79);
    giant.group.rotation.set(-0.5, 0.14, -0.19, "ZXY");
    if (inside) {
      camera.position.set(
        -0.47 + 0.96 * u,
        0.065 * Math.sin(u * 4),
        0.22 - u * 0.93 + Math.max(0, 1 - aspect) * 3.3,
      );
      camera.lookAt(0.6 - 0.48 * u, 0.12, -9);
      giant.group.position.set(3.7 - u * 2.1, -0.32, -17);
      giant.group.scale.setScalar(4.08);
      viewers.forEach((person, i) => {
        person.rotation.y = 0.24 * Math.sin(t * 0.61 + i * 5);
        person.rotation.z = 0.047 * Math.sin(t * 0.47 + i);
      });
    } else {
      giant.group.position.set(1.6, 0, -2.2);
      giant.group.scale.setScalar(1.95);
      camera.position.set(
        -6.9 * Math.sin(v * 2.9) + 0.3,
        1.03 + 2.5 * v,
        6.5 + 2.6 * v,
      );
      camera.position.multiplyScalar(Math.max(1, 0.82 / aspect));
      camera.lookAt(-0.5 + 1.8 * v, 0.36, 2 - 4.3 * v);
    }
    giant.update(t, f, camera);
    ships.children.forEach((ship, i) => {
      const { x, y, z, delay } = ship.userData;
      if (inside) {
        const a = (u - 0.84 * delay) * 1.9;
        ship.position.set(
          x * 0.56 - 5.2 * a,
          y * 0.47 - 2.46 + 6 * a,
          -5 - z - 4 * a,
        );
        ship.rotation.set(-0.74, -2.23, -0.32, "YXZ");
        ship.scale.setScalar(0.085 + 0.047 * z);
        ship.visible = a > -0.4;
      } else {
        const k = THREE.MathUtils.smoothstep(
          v,
          0.28 + delay * 0.37,
          0.49 + delay * 0.38,
        );
        ship.visible = k < 1;
        ship.position.set(
          (i ? x : -0.34) - 2.8 * v,
          (i ? y : 0.21) + v,
          (i ? z * 0.65 : 3.7) + v * 3.2,
        );
        ship.position.z = THREE.MathUtils.lerp(ship.position.z, -2.1, k);
        ship.rotation.set(-0.28, -0.88, 0.25 + v, "YXZ");
        ship.scale.setScalar((i ? 0.16 : 0.59) * (1 - k * 0.96));
        ship.scale.x *= 1 + k * 11;
      }
    });
  }
  return { draw, prototype };
}
