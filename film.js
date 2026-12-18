import * as THREE from "three";
import { starfield, shader } from "./stars.js";
import { body } from "./bodies.js";
import { evacuation } from "./evacuation.js";
import { afterglow } from "./afterglow.js";

const smooth = THREE.MathUtils.smoothstep;
export function film(canvas) {
  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: "high-performance",
  });
  const world = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(44, 1, 0.025, 600);
  const sky = starfield(),
    sun = body(true),
    giant = body(false);
  const moon = new THREE.Mesh(
    new THREE.SphereGeometry(1, 96, 64),
    shader(`
    void main(){
      vec3 v=normalize(viewNormal);
      float limb=1.-max(dot(v,normalize(eye)),0.);
      float c=max(dot(v,normalize(vec3(.89,.43,-1.82))),0.);
      float dust=turbulence(point.xy*19.);
      gl_FragColor=vec4(vec3(.009,.011,.017)+vec3(1.,.48,.16)*(c*(1.+dust)+pow(limb,5.)*.34),1.);
    }
  `),
  );
  world.add(sky, sun.group, giant.group, moon);
  const convoy = evacuation(world, giant);
  const ending = afterglow(world, convoy.prototype);
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, 1.6, 1920 / Math.max(w, h)),
    );
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  function draw(t) {
    const aspect = canvas.clientWidth / canvas.clientHeight;
    const portrait = aspect < 1;
    sun.group.visible = t < 35;
    moon.visible = t < 17;
    camera.clearViewOffset();
    if (t < 35) {
      const open = 1 - smooth(t, 0, 11);
      const fall = smooth(t, 9, 31);
      const tilt = 1.36 * smooth(t, 4, 22) - 1.0 * smooth(t, 23, 35);
      camera.position.set(
        0,
        0,
        4.36 + 0.52 * smooth(t, 0, 13) + 4.3 * smooth(t, 12, 34),
      );
      if (portrait)
        camera.position.z *= Math.max(1, (0.81 + 0.14 * fall) / aspect);
      camera.lookAt(0, 0, 0);
      camera.setViewOffset(
        aspect * 1000,
        1000,
        -(portrait ? 0.09 : 0.223) * open * aspect * 1000,
        (portrait ? 0.25 : 0.022) * 1000 * open,
        aspect * 1000,
        1000,
      );
      sun.group.rotation.set(-tilt, 0, -0.1, "ZXY");
      sun.update(t, fall, camera);
      moon.scale.setScalar(0.105);
      moon.position.set(-0.89 + 0.31 * t, -0.35 + 0.04 * t, 1.84);
    }
    convoy.draw(t, camera, aspect);
    ending(t, camera, aspect);
    sky.position.copy(camera.position);
    sky.rotation.y = t * 0.002;
    renderer.render(world, camera);
  }
  return { resize, draw };
}
