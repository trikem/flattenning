import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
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
const glass = new THREE.MeshStandardMaterial({
  color: 0x12304a,
  metalness: 0.4,
  roughness: 0.16,
  emissive: 0x081b2b,
});
const box = new THREE.BoxGeometry();
function part(parent, geometry, material, x, y, z, w = 1, h = 1, d = 1) {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

// Build one rigid hull per material, then share the geometry across the convoy.
function vessel(plumeTime, boundary) {
  const hull = new THREE.Group();
  function tube(r1, r2, l, z, material, x = 0, y = 0) {
    const shape = new THREE.CylinderGeometry(r1, r2, l, 20).rotateX(
      Math.PI / 2,
    );
    part(hull, shape, material, x, y, z);
  }
  tube(0.041, 0.112, 0.12, 0.847, shell);
  tube(0.112, 0.155, 0.135, 0.7195, glass);
  tube(0.155, 0.209, 0.224, 0.54, shell);
  tube(0.209, 0.206, 0.042, 0.407, steel);
  tube(0.206, 0.206, 0.763, 0.0045, black);
  for (let i = 0; i < 4; i++) {
    tube(0.214, 0.214, 0.145, 0.205 - i * 0.16, shell);
    tube(0.216, 0.216, 0.009, 0.165 - i * 0.16, steel);
  }
  tube(0.214, 0.214, 0.021, 0.355, amber);
  tube(0.18, 0.18, 0.56, -0.642, steel);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6,
      x = Math.cos(a),
      y = Math.sin(a);
    part(
      hull,
      box,
      steel,
      0.212 * x,
      0.212 * y,
      -0.014,
      0.018,
      0.016,
      0.735,
    ).rotation.z = a;
    part(
      hull,
      box,
      white,
      0.207 * x,
      0.207 * y,
      0.315,
      0.009,
      0.044,
      0.015,
    ).rotation.z = a;
    part(
      hull,
      box,
      steel,
      0.134 * x,
      0.134 * y,
      0.724,
      0.012,
      0.009,
      0.158,
    ).rotation.set(0, -0.31, a, "ZYX");
  }
  for (let i = 0; i < 8; i++) tube(0.21, 0.21, 0.024, -0.41 - i * 0.056, black);
  for (const x of [-0.37, 0.37]) {
    for (const z of [-0.68, -0.55, -0.25, -0.12]) {
      part(hull, box, steel, x * 0.63, 0, z, 0.27, 0.047, 0.078).rotation.y =
        -Math.sign(x) * 0.32;
    }
    part(hull, box, black, x * 0.66, 0, -0.4, 0.25, 0.014, 0.48);
    tube(0.076, 0.125, 0.14, -0.028, shell, x);
    tube(0.061, 0.076, 0.017, 0.05, steel, x);
    tube(0.045, 0.061, 0.018, 0.067, glass, x);
    tube(0.123, 0.123, 0.655, -0.422, black, x);
    tube(0.13, 0.13, 0.248, -0.241, shell, x);
    tube(0.132, 0.132, 0.02, -0.285, amber, x);
    for (let j = 0; j < 6; j++)
      tube(0.131, 0.131, 0.024, -0.401 - 0.051 * j, steel, x);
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
  for (const material of [shell, black, steel, amber, white, glass]) {
    const pieces = hull.children
      .filter((m) => m.material === material)
      .map((m) => {
        m.updateMatrix();
        return m.geometry.clone().applyMatrix4(m.matrix);
      });
    const finish = material.clone();
    finish.clippingPlanes = [boundary];
    finish.clipShadows = true;
    const hullPart = new THREE.Mesh(mergeGeometries(pieces), finish);
    hullPart.castShadow = true;
    hullPart.receiveShadow = true;
    ship.add(hullPart);
  }
  const plume = shader(
    `
    uniform vec4 clip;
    void main(){
      if(dot(clip,vec4(-eye,1.))<0.) discard;
      float axial=coords.y;
      float soft=abs(dot(normalize(viewNormal),normalize(eye)));
      float brightness=pow(axial,2.5)*(.74+.26*n(vec2(point.x,point.z+time*4.)*11.));
      vec3 c=mix(vec3(.08,.43,1.),vec3(.9,.98,1.),pow(axial,6.));
      gl_FragColor=vec4(c,brightness*soft);
    }
  `,
    { time: plumeTime, clip: { value: new THREE.Vector4(0, 0, 0, 1) } },
    {
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      forceSinglePass: true,
    },
  );
  const exhaust = new THREE.Group();
  exhaust.name = "exhaust";
  exhaust.position.z = -0.95;
  const nozzles = [];
  for (const x of [-0.37, 0, 0.37]) {
    nozzles.push(
      new THREE.CylinderGeometry(0.12, 0.012, 2.6, 16)
        .rotateX(Math.PI / 2)
        .translate(x, 0, -1.3),
    );
    nozzles.push(
      new THREE.CylinderGeometry(0.08, 0.036, 1.7, 16)
        .rotateX(Math.PI / 2)
        .translate(x, 0, -0.85),
    );
  }
  exhaust.add(new THREE.Mesh(mergeGeometries(nozzles), plume));
  ship.add(exhaust);
  return { ship, plume };
}

function deck(cast) {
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
  cast.then(({ observers }) => {
    for (const [model, x, z, height, yaw] of [
      [0, -1.77, -3.6, 1.04, -0.4],
      [2, -0.86, -2.95, 1.04, -0.31],
      [1, 0.87, -3.4, 1.04, 0.19],
    ]) {
      const actor = observers[model];
      const person = clone(actor.scene);
      const i = viewers.length;
      person.scale.setScalar(height);
      person.position.set(x, -1.8, z);
      person.traverse((o) => {
        if (!o.isMesh) return;
        o.material = o.material.clone();
        o.material.color.setHex([0x607290, 0xc5dafa, 0xd6bdac][i]);
      });
      const head = person.getObjectByName(model ? "Head" : "head");
      const neck = person.getObjectByName("neck");
      const mixer = new THREE.AnimationMixer(person);
      if (model === 0)
        mixer
          .clipAction(actor.animations.find((a) => a.name === "idle"))
          .play();
      else {
        for (const side of ["Left", "Right"]) {
          const arm = person.getObjectByName(side + "Arm");
          const forearm = person.getObjectByName(side + "ForeArm");
          const hand = person.getObjectByName(side + "Hand");
          // Pose both arms in the model's frame before turning it to the window.
          for (const [from, to, z] of [
            [arm, forearm, 0.01],
            [forearm, hand, 0.43],
          ]) {
            const target = new THREE.Vector3(
              side === "Left" ? 0.14 : -0.14,
              -1,
              z,
            ).normalize();
            target.applyQuaternion(
              from.parent.getWorldQuaternion(new THREE.Quaternion()).invert(),
            );
            const axis = to.position
              .clone()
              .normalize()
              .applyQuaternion(from.quaternion);
            from.quaternion.premultiply(
              new THREE.Quaternion().setFromUnitVectors(axis, target),
            );
          }
        }
      }
      person.rotation.y = Math.PI + yaw;
      viewers.push({
        person,
        x,
        mixer,
        head,
        neck,
        rest: head.quaternion.clone(),
        base: neck.quaternion.clone(),
      });
      room.add(person);
    }
  });
  return { room, viewers };
}

export function evacuation(world, giant, cast) {
  const { room, viewers } = deck(cast);
  const ships = new THREE.Group();
  const traces = new THREE.Group();
  const plumeTime = { value: 0 };
  const boundary = new THREE.Plane(new THREE.Vector3(0, 0, 1), 1000);
  const viewPlane = boundary.clone();
  const { ship: prototype, plume } = vessel(plumeTime, boundary);
  const stamp = new THREE.PlaneGeometry(1, 1);
  for (let i = 0; i < 24; i++) {
    const ship = prototype.clone();
    ship.userData = {
      x: random() * 10 - 5,
      y: random() * 4 - 2,
      z: random() * 3,
      delay: random(),
    };
    ships.add(ship);
    const trace = new THREE.Mesh(
      stamp,
      shader(
        `
      uniform float life;
      void main(){
        vec2 p=point.xy*2.;
        float r=length(p);
        float w=turbulence(18.*p+time*.15);
        float front=abs(r+.06*w-life*.74);
        float trail=exp(-28.*abs(p.y+.04*(w-.5)))*exp(-abs(p.x)*3.);
        vec3 c=vec3(.32,.68,1.)*exp(-front*32.)+vec3(1.,.68,.27)*exp(-r*4.)*w*4.;
        gl_FragColor=vec4(c+vec3(1.,.97,.8)*trail*2.,(1.-life)*smoothstep(0.,.16,life));
      }
    `,
        { life: { value: 0 }, time: plumeTime },
        {
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        },
      ),
    );
    traces.add(trace);
  }
  for (const [z, r, material] of [
    [-0.585, 0.036, steel],
    [-0.55, 0.019, white],
    [-0.515, 0.036, steel],
  ]) {
    part(
      prototype,
      new THREE.TorusGeometry(0.603, r, 12, 96),
      material,
      0,
      0,
      z,
    );
  }
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12;
    const x = Math.cos(a),
      y = Math.sin(a);
    part(
      prototype,
      box,
      i % 3 ? black : shell,
      0.604 * x,
      0.604 * y,
      -0.55,
      0.083,
      0.056,
      0.13,
    ).rotation.z = a;
    if (i % 6 === 0)
      part(
        prototype,
        box,
        steel,
        0.38 * x,
        0.38 * y,
        -0.55,
        0.43,
        0.039,
        0.075,
      ).rotation.z = a;
  }
  const light = new THREE.DirectionalLight(0xffe1bf, 3.4);
  const shadow = light.shadow;
  shadow.mapSize.set(2048, 2048);
  shadow.bias = -0.00008;
  shadow.normalBias = 0.003;
  shadow.radius = 1.4;
  shadow.camera.far = 65;
  const backLight = new THREE.DirectionalLight(0x9ecaff, 2.3);
  backLight.position.set(3, 1, -3);
  world.add(
    ships,
    traces,
    backLight,
    room,
    light,
    light.target,
    new THREE.HemisphereLight(0xadceff, 0x494e64, 0.66),
  );
  function draw(t, camera, aspect) {
    const active = t >= 35 && t < 75;
    const inside = t < 57;
    const pluto = t >= 87 && t < 108;
    light.castShadow = active || (t >= 87 && t < 119);
    backLight.intensity = light.castShadow ? 0.85 : 2.3;
    // Bound the sun's shadow map to the fleet, the launch site or one hull.
    const extent = active ? (inside ? 9 : 6) : pluto ? 13 : 1.3;
    const bounds = shadow.camera;
    if (bounds.right !== extent) {
      bounds.left = bounds.bottom = -extent;
      bounds.right = bounds.top = extent;
      bounds.updateProjectionMatrix();
    }
    light.target.position.set(0, 0, active ? (inside ? -7 : -2) : 0);
    light.position.set(-24, 18, 6).add(light.target.position);
    // Cut from the watching family to their view of the departing ships.
    room.visible = active && t < 45;
    ships.visible = giant.group.visible = active;
    traces.visible = active && !inside;
    plumeTime.value = t;
    boundary.constant = 1000;
    plume.uniforms.clip.value.set(0, 0, 0, 1);
    if (!active) return;
    const u = (t - 35) / 22;
    const v = (t - 57) / 18;
    const flight = inside ? t : 57 + 30 * v;
    const f = THREE.MathUtils.smoothstep(flight, 47, 79);
    giant.group.rotation.set(-0.5, 0.14, -0.19, "ZXY");
    if (inside) {
      ships.position.set(0, 0, 0);
      ships.rotation.set(0, 0, 0);
      camera.position.set(
        -0.47 + 0.96 * u,
        0.065 * Math.sin(u * 4),
        0.22 - u * 0.93 + Math.max(0, 1 - aspect) * 3.3,
      );
      camera.lookAt(0.6 - 0.48 * u, 0.12, -9);
      giant.group.position.set(3.7 - u * 2.1, -0.32, -17);
      giant.group.scale.setScalar(4.08);
      viewers.forEach(({ person, x, mixer, head, neck, rest, base }, i) => {
        person.position.x =
          aspect < 0.8 && i ? x * 0.6 + 0.12 + 0.54 * (u - 0.5) : x;
        person.position.y = -1.8 + 0.008 * Math.sin(1.9 * t + i * 2);
        head.quaternion.copy(rest);
        neck.quaternion.copy(base);
        mixer.setTime(0.67 * t + 1.73 * i);
        head.rotateY(
          0.15 * Math.sin(t * 0.55 + i) -
            0.19 * THREE.MathUtils.smoothstep(t, 48 + i, 53 + i),
        );
        neck.rotateX(-0.17 - 0.092 * Math.cos(t * 0.48 + i));
      });
    } else {
      giant.group.position.set(1.6, 0, -2.2);
      giant.group.scale.setScalar(1.95);
      camera.position.set(
        -5.5 * Math.sin(v * 3.15) + 1.3,
        1.23 + 2.6 * v,
        7.1 + 4.4 * v,
      );
      camera.position.multiplyScalar(Math.max(1, 0.82 / aspect));
      camera.lookAt(-0.7 + 2.3 * v, 0.65 * (1 - v), 0.7 - 2.9 * v);
      // The fleet and its luminous wakes share Jupiter's plane. Clip the
      // actual hulls at that boundary and transform it to view space for gas.
      for (const frame of [ships, traces]) {
        frame.position.copy(giant.group.position);
        frame.rotation.copy(giant.group.rotation);
      }
      boundary.normal.set(0, 0, 1).applyQuaternion(ships.quaternion);
      boundary.constant = -boundary.normal.dot(ships.position);
      camera.updateMatrixWorld();
      viewPlane.copy(boundary).applyMatrix4(camera.matrixWorldInverse);
      plume.uniforms.clip.value.set(...viewPlane.normal, viewPlane.constant);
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
        const arrival = i ? 65 + 17 * delay : 78.7;
        const size = i ? 0.135 + 0.024 * z : 0.59;
        const angle = i ? i * 2.4 : Math.PI + 0.55;
        const radius = i ? 2.32 + 0.47 * z : 3.05;
        const approach = Math.min(1, (flight - 57) / (arrival - 57));
        const distance =
          (i ? 2.35 + z * 0.44 : 5.1) * (1 - approach * approach);
        const d = distance - Math.max(0, flight - arrival) * 0.53;
        ship.visible = d > -size;
        ship.position.set(
          radius * Math.cos(angle) - 1.18 * approach,
          radius * Math.sin(angle) + 0.59 * approach,
          d,
        );
        ship.rotation.set(-0.22, -0.86 + x * 0.066, 0.21 + v * 0.52, "YXZ");
        ship.scale.setScalar(size);
        const trace = traces.children[i];
        const life = THREE.MathUtils.clamp(
          (flight - arrival + size * 1.65) / (1.7 + size * 3.6),
          0,
          1,
        );
        trace.visible = life > 0 && life < 1;
        trace.position.set(ship.position.x, ship.position.y, 0.004);
        trace.material.uniforms.life.value = life;
        trace.scale.setScalar(size * (4 + life * 2));
      }
    });
  }
  return { draw, fastShip: prototype, light };
}
