import * as THREE from "three";
import { randomStream, shader } from "./stars.js";
import { body } from "./bodies.js";

const random = randomStream(831);
const smooth = THREE.MathUtils.smoothstep;
const TAU = 2 * Math.PI;

// Bend short ribbons of light around eddies. All vertices share a plane,
// so even a dense patch disappears edge-on.
function brushwork() {
  const positions = [],
    colors = [],
    indices = [];
  const palette = [
    [0.026, 0.053, 0.19],
    [0.04, 0.13, 0.41],
    [0.055, 0.27, 0.64],
    [0.17, 0.48, 0.81],
    [0.4, 0.72, 0.9],
    [0.79, 0.91, 0.87],
    [1, 0.78, 0.27],
    [1, 0.94, 0.61],
  ];
  function curl(x, y, cx, cy, r, power) {
    x -= cx;
    y -= cy;
    const a = power * Math.exp(-(x * x + y * y) / (r * r));
    return [
      cx + x * Math.cos(a) - y * Math.sin(a),
      cy + x * Math.sin(a) + y * Math.cos(a),
    ];
  }
  function warp(x, y) {
    y += 0.58 * Math.sin(x * 0.75) + 0.34 * Math.sin(x * 0.43 + y * 1.2);
    [x, y] = curl(x, y, -2.43, 0.64, 2.48, 5.9);
    [x, y] = curl(x, y, 1, -0.7, 1.72, -4.27);
    [x, y] = curl(x, y, 5, 1.24, 3.19, 3.9);
    [x, y] = curl(x, y, -6.82, -1.6, 1.87, -3.97);
    return [x, y];
  }
  const count = 42000;
  const phase = [];
  for (let i = 0; i < count; i++) {
    const x = random() * 26 - 13,
      y = random() * 14 - 7;
    const falloff = 1 - smooth(Math.hypot(x / 13, y / 7), 0.61, 1.04);
    if (falloff <= 0) continue;
    const band =
      0.43 +
      0.19 * Math.sin(y * 3 + x * 0.42) +
      0.12 * Math.sin(y * 11 + x * 0.6) +
      0.08 * Math.cos(y * 28) +
      0.29 * Math.exp(-y * y * 0.96);
    const pick = Math.floor(
      THREE.MathUtils.clamp(band * 5 + 0.95 * random() - 0.45, 0, 5.9),
    );
    const color =
      palette[
        Math.abs(y - 0.32) < 0.092 || (random() < 0.015 && Math.abs(y) < 4)
          ? 6 + Math.floor(random() * 2)
          : pick
      ];
    const lum = (0.36 + 0.65 * random()) * falloff;
    const length = 0.052 + 0.185 * random(),
      width = 0.008 + 0.038 * random();
    const first = positions.length / 3;
    for (let j = 0; j <= 4; j++) {
      const l = (j - 2) * 0.5;
      const u = x + l * length;
      const v = y + 0.008 * Math.sin(x * 8 + l);
      const [px, py] = warp(u, v);
      const [nx, ny] = warp(u + 0.01, v);
      const w =
        (width * (1 - 0.85 * l * l)) /
        Math.max(0.00001, Math.hypot(nx - px, ny - py));
      for (const sign of [-1, 1]) {
        positions.push(px + sign * (ny - py) * w, py - sign * (nx - px) * w, 0);
        for (const c of color)
          colors.push(c * lum * (sign === 1 ? 0.78 : 1.14));
        phase.push(l, x * 4 + y * 17);
      }
      const k = first + j * 2;
      if (j) indices.push(k - 2, k - 1, k, k - 1, k + 1, k);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  geometry.setAttribute("pigment", new THREE.Float32BufferAttribute(colors, 3));
  geometry.setAttribute("phase", new THREE.Float32BufferAttribute(phase, 2));
  geometry.setIndex(indices);
  return new THREE.Mesh(
    geometry,
    new THREE.ShaderMaterial({
      uniforms: { time: { value: 0 }, redshift: { value: 1 } },
      vertexShader: `
      attribute vec3 pigment;
      attribute vec2 phase;
      uniform float time;
      uniform float redshift;
      varying vec3 color;
      void main(){
        float wave=sin(phase.y+phase.x*1.7-time*1.8);
        color=pigment*(.51+.115*wave)*vec3(1.,redshift,redshift*redshift);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec3 color;
      void main(){gl_FragColor=vec4(color,1.);}`,
      side: THREE.DoubleSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      forceSinglePass: true,
    }),
  );
}

function mountains() {
  const land = new THREE.Group();
  const ground = new THREE.PlaneGeometry(68, 21, 320, 112).rotateX(
    -Math.PI / 2,
  );
  const points = ground.attributes.position;
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    const ridge =
      Math.sin(0.73 * x + z * 0.44) +
      0.48 * Math.cos(2.37 * x + z * 1.38) +
      0.3 * Math.sin(z * 3.88 + x * 4.12);
    const range = Math.exp(-Math.pow((z + 6) * 0.38, 2));
    points.setY(
      i,
      -3.72 + (0.32 + range * 1.2) * (0.27 * random() + 0.51 * ridge + 1.1),
    );
  }
  ground.computeVertexNormals();
  const ice = new THREE.MeshStandardMaterial({
    color: 0x7890ad,
    flatShading: true,
    roughness: 0.84,
  });
  land.add(new THREE.Mesh(ground, ice));
  const dust = [];
  for (let i = 0; i < 1800; i++)
    dust.push(random() * 32 - 16, random() * 19 - 8, random() * 14 - 7);
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute("position", new THREE.Float32BufferAttribute(dust, 3));
  const frost = new THREE.Points(
    flakes,
    new THREE.PointsMaterial({
      size: 0.019,
      color: 0xe0efff,
      transparent: true,
      opacity: 0.68,
    }),
  );
  land.add(frost);
  return { land, frost };
}

export function afterglow(world, ship) {
  const picture = new THREE.Group();
  const paint = brushwork();
  picture.add(paint);
  const disks = [];
  for (const [x, y, r, gold] of [
    [5, 1.24, 2.32, true],
    [-6.2, 2, 1.15, false],
    [-3.8, -2.42, 0.86, false],
    [-8.14, -0.72, 0.45, true],
    [0.25, 2.75, 0.51, true],
    [2.16, -2.68, 0.43, false],
    [-2, 3.94, 0.33, true],
    [7.38, -2.15, 0.38, false],
    [-0.71, -3.94, 0.24, true],
  ]) {
    const disk = body(gold);
    disk.group.position.set(x, y, 0.014);
    disk.group.scale.setScalar(r / 3);
    picture.add(disk.group);
    disks.push(disk);
    const aura = new THREE.Mesh(
      new THREE.PlaneGeometry(r * 4, r * 4),
      shader(
        `
      void main(){
        vec2 p=coords*4.-2.;
        float r=length(p);
        float a=atan(p.y,p.x);
        float k=turbulence(vec2(a*7.,r*35.));
        float ring=exp(-abs(r-1.)*4.)*(.48+k+.23*sin(r*83.+k*4.));
        gl_FragColor=vec4(1.,.74,.31,ring*.86);
      }
    `,
        {},
        {
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          side: THREE.DoubleSide,
        },
      ),
    );
    aura.position.set(x, y, 0.03);
    picture.add(aura);
    if (!gold) {
      const orbit = new THREE.Mesh(
        new THREE.RingGeometry(r * 1.28, r * 1.36, 120),
        new THREE.MeshBasicMaterial({
          color: 0xe6c989,
          side: THREE.DoubleSide,
        }),
      );
      orbit.position.set(x, y, 0.018);
      orbit.scale.y = 0.86;
      picture.add(orbit);
    }
  }
  const { land, frost } = mountains();
  const craft = ship.clone();
  world.add(picture, land, craft);
  function draw(t, camera, aspect) {
    picture.visible = t >= 87;
    land.visible = t >= 87 && t < 108;
    craft.visible = t >= 87 && t < 119;
    if (t < 87) return;
    const lift = smooth(t, 96, 108);
    const turn = smooth(t, 108, 136);
    const retreat = smooth(t, 129, 150);
    const wide = Math.max(1, 1.51 / aspect);
    const ground = t < 108;
    picture.position.set(0, ground ? 2 : 0, ground ? -11 : 0);
    picture.rotation.set(
      ground ? -0.71 - 0.55 * lift : -1.48 + 1.34 * turn,
      0.16 * (1 - turn),
      0.1 - 0.19 * turn,
      "ZXY",
    );
    if (ground) {
      camera.position.set(
        -2 + 0.13 * (t - 87),
        -1.65 + lift * 8,
        8.4 + 0.023 * (t - 87) + Math.max(0, 1 - aspect) * 9,
      );
      camera.lookAt(0, 0.04 + lift * 3, -7);
      frost.position.y = -(t - 87) * 0.19;
      craft.position.set(Math.min(2.25, 2.4 * aspect), -3.65 + lift * 11, 1.9 - lift * 4);
      craft.rotation.set(-1.42, 0.25, 0.24);
      craft.scale.setScalar(0.57);
    } else {
      camera.position.set(0, 0, (15.7 + turn * 4 + retreat * 12) * wide);
      camera.lookAt(0, 0, 0);
      const run = (t - 108) / 11;
      craft.position.set(
        1.8 - 3.74 * run,
        -0.62 + run * 1.19,
        6 + run * run * 13,
      );
      craft.rotation.set(-0.18, -0.43, 0.19 + run);
      craft.scale.setScalar(0.87);
    }
    paint.material.uniforms.time.value = t;
    const beta = 0.58 * retreat;
    paint.material.uniforms.redshift.value = Math.sqrt((1 - beta) / (1 + beta));
    disks.forEach((disk) => disk.update(t, 1, camera));
  }
  return draw;
}
