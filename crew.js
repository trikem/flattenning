import * as THREE from "three";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { randomStream, shader } from "./stars.js";
import crewUrl from "./assets/crew.mp4";

const smooth = THREE.MathUtils.smoothstep;
const V = (x, y, z = 0) => new THREE.Vector3(x, y, z);

// Apply the same deformation after skinning for both glTF rigs and the
// fine vessels. The plane is in world space, independent of pose or scale.
function crossing(material, front, layer) {
  material.customProgramCacheKey = () => layer;
  material.onBeforeCompile = (program) => {
    program.uniforms.front = front;
    program.vertexShader =
      "uniform float front; varying float distanceToPlane;\n" +
      program.vertexShader.replace(
        "#include <project_vertex>",
        `
      vec3 world=(modelMatrix*vec4(transformed,1.)).xyz;
      distanceToPlane=front-world.x+.18*world.y;
      float progress=smoothstep(-.26,.26,distanceToPlane);
      // Pull crossed vertices away from the moving edge. The first fingers
      // travel farthest, and depth separates into bands across the sheet.
      vec3 planar=world;
      planar.x-=.96*max(0.,distanceToPlane)+.42*world.z;
      planar.y=1.18*world.y+.10*world.z;
      planar.z*=.009;
      vec4 mvPosition=viewMatrix*vec4(mix(world,planar,progress),1.);
      gl_Position=projectionMatrix*mvPosition;
    `,
      );
    const edge =
      layer === "suit"
        ? `
      float rim=1.-abs(dot(normalize(vViewPosition),normal));
      if(distanceToPlane>0.){
        if(rim<.91)discard;
        outgoingLight=vec3(.035,.091,.15)*smoothstep(.91,1.,rim);
      }else{
        outgoingLight+=vec3(.085,.18,.29)*pow(rim,3.);
        outgoingLight+=vec3(.9,.32,.08)*exp(distanceToPlane*7.);
      }
    `
        : `
      if(distanceToPlane<0.)discard;
    `;
    program.fragmentShader =
      "varying float distanceToPlane;\n" +
      program.fragmentShader.replace(
        "#include <opaque_fragment>",
        edge +
          `
        outgoingLight+=vec3(2.,1.4,.62)*exp(-abs(distanceToPlane)*43.);
        // Keep the sheet luminous as its projected area shrinks to a line.
        outgoingLight+=vec3(.84,.39,.12)*(1.-smoothstep(.0,.23,abs(viewMatrix[2].z)));
        #include <opaque_fragment>
      `,
      );
  };
  return material;
}

// Retarget the pressure suit and the skeleton to the same cabin-space points.
function pose(rig, far) {
  const names = {
    head: "Head",
    upperarm: "Arm",
    forearm: "ForeArm",
    hand: "Hand",
    thigh: "UpLeg",
    calf: "Leg",
    foot: "Foot",
  };
  const suit = rig.getObjectByName("Armature");
  function joint(name) {
    const [joint, side] = name.split("_");
    const prefix = side === "L" ? "Left" : side === "R" ? "Right" : "";
    return rig.getObjectByName(suit ? prefix + names[joint] : name);
  }
  function aim(start, end, target) {
    const from = joint(start),
      to = joint(end);
    const direction = to.position
      .clone()
      .normalize()
      .applyQuaternion(from.quaternion);
    const local = from.parent
      .worldToLocal(target)
      .sub(from.position)
      .normalize();
    from.quaternion.premultiply(
      new THREE.Quaternion().setFromUnitVectors(direction, local),
    );
  }
  if (!far) {
    aim("upperarm_R", "forearm_R", V(-0.5, 1.36, 0.07));
    aim("forearm_R", "hand_R", V(-0.69, 1.57, 0.17));
    aim("upperarm_L", "forearm_L", V(0.51, 1.28, 0.03));
    aim("forearm_L", "hand_L", V(0.74, 1.17, 0.24));
    aim("thigh_L", "calf_L", V(0.2, 0.56, 0.2));
    aim("calf_L", "foot_L", V(0.25, 0.03, -0.12));
  } else {
    aim("upperarm_R", "forearm_R", V(-0.5, 1.34, 0.09));
    aim("forearm_R", "hand_R", V(-0.69, 1.25, 0.2));
    aim("upperarm_L", "forearm_L", V(0.38, 1.18, 0.18));
    aim("forearm_L", "hand_L", V(0.52, 1.02, 0.48));
    aim("thigh_R", "calf_R", V(-0.19, 0.58, 0.38));
    aim("calf_R", "foot_R", V(-0.24, 0.12, -0.13));
  }
  joint("head").rotateY(far ? -0.35 : 0.26);
  rig.updateMatrixWorld(true);
}

// Bundle fine red vessels and copper fibres beside the bones. Endpoints are
// sampled from the posed rig so the branches follow the bent arms and legs.
function tissue(rig, front) {
  const random = randomStream(391);
  const point = (name) => rig.getObjectByName(name).getWorldPosition(V(0, 0));
  const tubes = [];
  function arc(r, color, ...points) {
    const g = new THREE.TubeGeometry(
      new THREE.CatmullRomCurve3(points),
      18,
      r,
      5,
    );
    const rgb = new THREE.Color(color);
    const data = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < data.length; i += 3) rgb.toArray(data, i);
    g.setAttribute("color", new THREE.BufferAttribute(data, 3));
    tubes.push(g);
  }
  for (const side of ["L", "R"]) {
    const s = side === "L" ? 1 : -1;
    const artery = side === "L" ? 0xff633b : 0xdb3722;
    arc(
      0.004,
      artery,
      V(s * 0.049, 1.65, 0.037),
      V(s * 0.037, 1.52, 0.077),
      V(s * 0.09, 1.43, 0.126),
      V(s * 0.046, 1.28, 0.123),
      V(s * 0.031, 1.14, 0.109),
      V(s * 0.068, 0.99, 0.114),
      point("thigh_" + side),
    );
    arc(
      0.004,
      artery,
      V(s * 0.048, 1.47, 0.132),
      V(s * 0.142, 1.478, 0.091),
      point("upperarm_" + side),
    );
    for (let i = 0; i < 19; i++) {
      const y = 1.43 - i * 0.02;
      const w = 0.135 + random() * 0.035;
      arc(
        0.0017,
        artery,
        V(0.045 * s, y, 0.118),
        V(0.084 * s, y - 0.013, 0.135),
        V(w * s, y - 0.063, 0.09),
      );
      arc(
        0.0011,
        0xff9154,
        V(0.074 * s, y - 0.011, 0.129),
        V(0.103 * s, y - 0.055, 0.134),
        V(w * s, y - 0.097, 0.07),
      );
      arc(
        0.0016,
        0xc7633a,
        V(0.142 * s, 1.364 - i * 0.009, 0.02),
        V((0.183 - i * 0.002) * s, 1.21 - i * 0.008, 0.054),
        V(0.104 * s, 1.01, 0.05),
      );
    }
    for (const [a, b, width] of [
      ["upperarm", "forearm", 0.068],
      ["forearm", "hand", 0.054],
      ["thigh", "calf", 0.087],
      ["calf", "foot", 0.069],
    ]) {
      const p = point(a + "_" + side),
        q = point(b + "_" + side);
      const cross = V(q.y - p.y, p.x - q.x)
        .normalize()
        .multiplyScalar(width);
      const along = (u, x, z) =>
        p
          .clone()
          .lerp(q, u)
          .addScaledVector(cross, x)
          .add(V(0, 0, z));
      for (const edge of [-1, 1]) {
        for (let j = 0; j < 13; j++) {
          const w = edge * (0.49 + j * 0.053);
          arc(
            0.00145,
            j % 4 ? 0xcb5530 : 0xeb9253,
            along(0.04, 0.28 * edge, 0.006),
            along(0.47, w, 0.013),
            along(0.7, w * 0.81, 0.011),
            along(0.973, 0.24 * edge, 0.01),
          );
        }
        arc(
          0.0037,
          artery,
          along(0, 0.21 * edge, 0.04),
          along(0.47, 0.5 * edge, 0.031),
          along(1, 0.3 * edge, 0.04),
        );
        for (let j = 0; j < 11; j++) {
          const u = 0.075 * j;
          arc(
            0.0011,
            0xf95836,
            along(u, 0.42 * edge, 0.033),
            along(u + 0.045, 0.66 * edge, 0.037),
            along(u + 0.16, (0.75 + random() * 0.29) * edge, 0.01),
          );
        }
      }
    }
  }
  return new THREE.Mesh(
    mergeGeometries(tubes),
    crossing(
      new THREE.MeshBasicMaterial({ vertexColors: true }),
      front,
      "fibres",
    ),
  );
}

function pilot(suit, bones, front, far) {
  const group = new THREE.Group();
  for (const [source, layer] of [
    [suit, "suit"],
    [bones, "bones"],
  ]) {
    const rig = clone(source.scene);
    if (layer === "bones") rig.scale.setScalar(1.028);
    pose(rig, far);
    rig.traverse((o) => {
      if (!o.isMesh) return;
      const m = o.material.clone();
      if (layer === "bones") {
        m.color.setHex(0xffd894);
        m.emissive.setHex(0x632907);
        m.side = THREE.FrontSide;
      }
      o.material = crossing(m, front, layer);
      o.frustumCulled = false;
    });
    if (layer === "bones") group.add(tissue(rig, front));
    else {
      const head = rig.getObjectByName("Head");
      const arm = rig.getObjectByName("RightForeArm");
      const restHead = head.quaternion.clone(),
        restArm = arm.quaternion.clone();
      // Finish the reach in the exact pose shared with the anatomy beneath.
      group.userData.reach = (t) => {
        const remaining = 1 - smooth(t, far ? 76 : 75, far ? 80 : 77.7);
        head.quaternion.copy(restHead);
        head.rotateY((far ? 0.37 : -0.44) * remaining);
        arm.quaternion.copy(restArm);
        arm.rotateZ((far ? 0.42 : -0.36) * remaining);
      };
    }
    group.add(rig);
  }
  return group;
}

// The last frame of the silent shot matches the 16:9 camera at 77 + 23/24 s.
const frameAspect = 16 / 9;
function crewShot(cabin, onVideoFrame) {
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const texture = new THREE.VideoTexture(video);
  video.onloadeddata = video.onseeked = () => {
    texture.needsUpdate = true;
    onVideoFrame();
  };
  video.onerror = onVideoFrame;
  video.src = crewUrl;

  const uniforms = {
    shot: { value: texture },
    fit: { value: new THREE.Vector2() },
    time: { value: 0 },
    front: { value: 0 },
  };
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 coords;
        void main(){
          coords=uv;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader: `
        uniform sampler2D shot;
        uniform vec2 fit;
        uniform float time,front;
        varying vec2 coords;
        void main(){
          vec2 p=(coords-.5)*fit+.5;
          if(any(greaterThan(abs(p-.5),vec2(.5)))){
            gl_FragColor=vec4(0.,0.,0.,1.-smoothstep(77.95,78.65,time));
            return;
          }
          // Spread the handoff from the slanted seam as the glove lights up.
          float d=abs(p.x-front-.1*(p.y-.5));
          float start=77.77+.14*smoothstep(0.,.72,d);
          float alpha=1.-smoothstep(start,start+.09,time);
          gl_FragColor=vec4(texture2D(shot,p).rgb,alpha);
        }`,
    }),
  );
  screen.frustumCulled = false;
  screen.renderOrder = 100;
  cabin.add(screen);

  let failed = false;
  return (t, aspect, playing, front) => {
    const active = t >= 75 && t < 78;
    if ((!active || !playing) && !video.paused) video.pause();
    screen.visible = false;
    if (failed || video.error || t < 75 || t >= 78.65) return 0;
    if (active && video.readyState >= video.HAVE_METADATA) {
      // Follow the film clock. Seek to the middle of a frame when scrubbing.
      const offset = t - 75;
      const target = playing ? offset : (Math.floor(offset * 24) + 0.5) / 24;
      if (Math.abs(video.currentTime - target) > (playing ? 0.075 : 0.001))
        video.currentTime = target;
      if (playing && video.paused && !video.ended)
        video.play().catch((error) => {
          if (error.name !== "AbortError") failed = true;
        });
    }
    // Keep the previous frame on screen until a paused seek finishes.
    if (active && !playing && video.seeking) return null;
    if (video.readyState < video.HAVE_CURRENT_DATA || video.seeking) return 0;
    screen.visible = true;
    uniforms.time.value = t;
    uniforms.fit.value.set(
      Math.max(1, aspect / frameAspect),
      Math.max(1, frameAspect / aspect),
    );
    uniforms.front.value = 0.19 + (front + 1.38) / 6.6;
    return 1 - smooth(t, 78, 78.65);
  };
}

export function crew(world, cast, onVideoFrame) {
  const cabin = new THREE.Group();
  world.add(cabin);
  const front = { value: -2 };
  const shot = crewShot(cabin, onVideoFrame);
  const pilots = [];
  cast.then(({ suit, bones }) => {
    pilots.push(
      pilot(suit, bones, front, false),
      pilot(suit, bones, front, true),
    );
    cabin.add(...pilots);
  });
  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(44, 32),
    shader(
      `
    uniform float front;
    uniform float dissolve;
    void main(){
      vec2 p=point.xy;
      float d=front-p.x+.18*p.y+dissolve*12.;
      float grain=turbulence(p*4.);
      vec3 c=vec3(.009,.018,.032)+.075*grain*vec3(.22,.52,.93);
      vec2 q=p+.2;
      float r=length(q);
      float angle=atan(q.y,q.x);
      float joint=abs(sin(8.*angle));
      float panel=abs(fract(r*1.87)-.5);
      float shade=smoothstep(.02,.11,joint)*smoothstep(.018,.044,panel);
      c+=vec3(.09,.18,.29)*shade*(.35+.33*grain)*smoothstep(1.26,1.29,r);
      c+=vec3(.19,.35,.49)*exp(-abs(panel-.048)*94.)*shade;
      c+=vec3(.17,.43,.61)*exp(-abs(r-1.3)*15.);
      c+=vec3(.49,.77,1.)*exp(-abs(r-1.3)*68.)*smoothstep(.32,.4,joint);
      c+=vec3(1.,.61,.23)*exp(-abs(r-1.91)*91.)*smoothstep(.92,.94,joint);
      c+=vec3(.15,.27,.43)*exp(-abs(r-2.36)*41.)*step(.34,sin(64.*angle));
      float haze=turbulence(vec2(3.*p.x,p.y*17.)+grain*2.);
      vec3 planar=vec3(.008,.015,.036)+vec3(.15,.35,.62)*pow(haze,3.);
      planar+=vec3(.035,.079,.13)*pow(.5+.5*sin(p.y*165.+p.x*4.+grain*57.),6.);
      c=mix(c,planar,smoothstep(-.36,.12,d));
      c+=vec3(1.,.52,.14)*exp(-abs(d)*8.)*(grain+.16);
      gl_FragColor=vec4(c,1.-dissolve);
    }
  `,
      { front, dissolve: { value: 0 } },
      { transparent: true, depthWrite: false },
    ),
  );
  wall.position.z = -1.65;
  cabin.add(wall);
  return (t, camera, aspect, playing) => {
    cabin.visible = t >= 75 && t < 87;
    front.value = -1.72 + 4.25 * smooth(t, 76.4, 85.4);
    const match = shot(t, aspect, playing, front.value);
    if (match === null) return false;
    if (!cabin.visible) return;
    const turn = smooth(t, 75, 82.5),
      close = smooth(t, 82.8, 86.6);
    wall.material.uniforms.dissolve.value = smooth(t, 83.2, 85.1);
    if (pilots.length) {
      const [near, far] = pilots;
      near.userData.reach(t);
      far.userData.reach(t);
      const drift = smooth(t, 75, 79);
      near.rotation.set(
        -0.05 * (1 - drift),
        0.28 - 0.15 * drift,
        0.075 - 0.13 * drift,
      );
      near.position.set(-0.52, -1.21 + 0.04 * drift, 0);
      far.rotation.set(0.07, -0.2, 0.17 + 0.13 * turn);
      far.position.set(1.41 - 0.08 * turn, -1.42 + 0.07 * turn, -0.76);
    }
    // Once both rigs lie in the sheet, orbit until it is nearly edge-on.
    const angle = 1.565 * smooth(t, 83.8, 86.65);
    // Keep both helmets registered with the fitted shot on narrow screens.
    if (match && aspect < frameAspect) {
      camera.zoom = THREE.MathUtils.lerp(1, aspect / frameAspect, match);
      camera.updateProjectionMatrix();
    }
    // Track the midpoint of the widening sheet without moving the video match.
    const spread = 0.96 * Math.max(0, front.value + 1.36);
    const distance =
      (2.85 - 0.25 * turn + 0.60 * spread + 1.15 * Math.sin(angle)) *
      THREE.MathUtils.lerp(
        Math.max(1, (1.93 - 0.7 * close) / aspect),
        1.93 / frameAspect,
        match,
      );
    const x = 0.32 * (1 - close) - 0.5 * close - 0.50 * spread;
    const y = 0.04 - 0.29 * smooth(t, 78, 80.5);
    camera.position.set(
      x - 0.85 * (1 - turn) - Math.sin(angle) * distance,
      y,
      Math.cos(angle) * distance,
    );
    camera.lookAt(x, y, 0);
  };
}
