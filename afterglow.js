import * as THREE from "three";
import { randomStream, shader } from "./stars.js";
import { body } from "./bodies.js";

const random = randomStream(831);
const smooth = THREE.MathUtils.smoothstep;
const sunDirection = new THREE.Vector3(0.93, 0.34, -0.52);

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
  const ground = new THREE.PlaneGeometry(42, 24, 560, 240).rotateX(
    -Math.PI / 2,
  );
  const points = ground.attributes.position;
  const table = Float32Array.from({ length: 65536 }, random);
  function noise(x, z) {
    const i = Math.floor(x),
      j = Math.floor(z);
    const u = smooth(x - i, 0, 1),
      v = smooth(z - j, 0, 1);
    const value = (x, z) => table[(x & 255) + ((z & 255) << 8)];
    return (
      (1 - v) * ((1 - u) * value(i, j) + u * value(i + 1, j)) +
      v * ((1 - u) * value(i, j + 1) + u * value(i + 1, j + 1))
    );
  }
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i),
      z = points.getZ(i);
    let u = x * 0.31,
      v = z * 0.36,
      ridge = 0;
    for (let octave = 0; octave < 6; octave++) {
      const r = 1 - Math.abs(2 * noise(u, v) - 1);
      ridge += r * r * 0.52 ** octave;
      [u, v] = [1.72 * u + 1.1 * v, 1.72 * v - 1.1 * u];
    }
    const range = Math.exp(-((z + 6) ** 2) * 0.153);
    points.setY(
      i,
      -3.25 +
        (0.052 +
          range * (0.58 + 1.22 * noise(x * 0.24, z * 0.2)) +
          0.24 * smooth(Math.abs(x), 3, 8)) *
          ridge,
    );
  }
  ground.computeVertexNormals();
  const engine = { value: new THREE.Vector3() };
  const ice = shader(
    `
    #include <common>
    #include <shadowmap_pars_fragment>
    uniform bool receiveShadow;
    #include <shadowmask_pars_fragment>
    uniform vec3 engine;
    uniform vec3 sunDirection;
    void main(){
      vec2 q=point.xz+point.y*vec2(.13,.62);
      float a=turbulence(q*4.);
      float grain=turbulence(q*66.+a);
      vec3 normal=normalize(viewNormal);
      vec3 key=normalize(mat3(viewMatrix)*sunDirection);
      float slope=dot(normal,mat3(viewMatrix)*vec3(0.,1.,0.));
      float frost=smoothstep(.46,1.1,slope+.26*(a+grain-1.));
      float lit=max(0.,dot(normal,key)+.44*(grain-.5)+.49*(a-.5));
      vec3 c=mix(vec3(.075,.074,.094),vec3(.37,.45,.62),frost);
      c*=.37+.72*grain+.52*(a-.5);
      c*=vec3(.27,.40,.60)+lit*getShadowMask()*vec3(1.82,1.38,.91);
      c+=vec3(.26,.58,.95)*exp(-length(point-engine)*1.43)*smoothstep(95.,96.5,time);
      c=mix(c,vec3(.24,.32,.45),.39*smoothstep(8.,22.,length(eye)));
      gl_FragColor=vec4(c,1.);
    }`,
    {
      engine,
      sunDirection: { value: sunDirection },
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.lights),
    },
    {
      lights: true,
      shadowSide: THREE.DoubleSide,
      vertexShader: `
        #include <common>
        #include <shadowmap_pars_vertex>
        varying vec3 point,viewNormal,eye;
        void main(){
          point=position;
          vec4 worldPosition=modelMatrix*vec4(position,1.);
          vec3 transformedNormal=normalMatrix*normal;
          viewNormal=transformedNormal;
          vec4 viewPosition=viewMatrix*worldPosition;
          eye=-viewPosition.xyz;
          gl_Position=projectionMatrix*viewPosition;
          #include <shadowmap_vertex>
        }`,
    },
  );
  const terrain = new THREE.Mesh(ground, ice);
  terrain.castShadow = terrain.receiveShadow = true;
  land.add(terrain);
  const dust = [];
  for (let i = 0; i < 3800; i++)
    dust.push(random() * 32 - 16, random() * 19 - 8, random() * 14 - 7);
  const flakes = new THREE.BufferGeometry();
  flakes.setAttribute("position", new THREE.Float32BufferAttribute(dust, 3));
  const frost = new THREE.Points(
    flakes,
    new THREE.PointsMaterial({
      size: 0.032,
      color: 0xe0efff,
      transparent: true,
      opacity: 0.48,
    }),
  );
  land.add(frost);
  return { land, frost, ice };
}

export function afterglow(world, ship, light) {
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
        float k=turbulence(p*7.+r*32.);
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
  const { land, frost, ice } = mountains();
  const craft = ship.clone();
  // The drive ring is added after the convoy hulls are built. Exclude exhaust.
  for (const part of craft.children) {
    if (part.isMesh) part.castShadow = part.receiveShadow = true;
  }
  world.add(picture, land, craft);
  function draw(t, camera, aspect) {
    picture.visible = t >= 87;
    land.visible = t >= 87 && t < 108;
    craft.visible = t >= 87 && t < 119;
    if (t < 87) return;
    const lift = smooth(t, 96, 108);
    const turn = smooth(t, 112.5, 134);
    const retreat = smooth(t, 129, 150);
    const wide = Math.max(1, 1.51 / aspect);
    const ground = t < 108;
    picture.position.set(0, ground ? 2 : 0, ground ? -11 : 0);
    picture.rotation.set(
      ground ? -0.71 - 0.55 * lift : -1.552 + 1.41 * turn,
      0.16 * (1 - turn),
      0.1 - 0.19 * turn,
      "ZXY",
    );
    if (ground) {
      // Same low, raking light for the terrain and the ship at launch.
      light.target.position.set(0, -1, -2);
      light.position.copy(light.target.position).addScaledVector(sunDirection, 30);
      camera.position.set(
        -2 + 0.13 * (t - 87),
        -1.65 + lift * 8,
        8.4 + 0.023 * (t - 87) + Math.max(0, 1 - aspect) * 9,
      );
      camera.lookAt(0, 0.04 + lift * 3, -7);
      frost.position.set(0.025 * (t - 87), -(t - 87) * 0.15, 0);
      craft.position.set(
        Math.min(2.25, 2.4 * aspect),
        -2.66 + lift * 10,
        1.65 - lift * 4,
      );
      ice.uniforms.time.value = t;
      ice.uniforms.engine.value.copy(craft.position);
      craft.rotation.set(-Math.PI / 2 + 0.17 * lift, 0.25 * lift, 0.24);
      craft.scale.setScalar(0.57);
    } else {
      camera.position.set(0, 0, (15.7 + turn * 4 + retreat * 12) * wide);
      camera.lookAt(0, 0, 0);
      const run = (t - 108) / 11;
      craft.position.set(
        2 - 5.32 * run,
        -1.1 + run * 2.2,
        (5.3 + run * run * 15.3) * wide,
      );
      craft.rotation.set(-0.18, -0.43, 0.19 + run);
      craft.scale.setScalar(0.87);
      light.target.position.copy(craft.position);
      light.position.set(-24, 18, 6).add(craft.position);
    }
    craft.getObjectByName("exhaust").scale.z = Math.max(
      0.001,
      smooth(t, 95.3, 98.4),
    );
    paint.material.uniforms.time.value = t;
    const beta = 0.58 * retreat;
    paint.material.uniforms.redshift.value = Math.sqrt((1 - beta) / (1 + beta));
    disks.forEach((disk) => disk.update(t, 1, camera));
  }
  return draw;
}
