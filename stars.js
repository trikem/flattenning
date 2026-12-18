import * as THREE from "three";

// A shared, tileable noise table keeps the plasma and cloud shaders inexpensive.
export function randomStream(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

const random = randomStream(8901);
const pixels = Uint8Array.from({ length: 256 * 256 * 4 }, () => random() * 256);
const noise = new THREE.DataTexture(pixels, 256, 256);
noise.wrapS = noise.wrapT = THREE.RepeatWrapping;
noise.minFilter = noise.magFilter = THREE.LinearFilter;
noise.needsUpdate = true;

export const field = `
  uniform sampler2D table;
  uniform float time;
  float n(vec2 p) {
    vec2 f = fract(p);
    return texture2D(table, (floor(p) + f*f*(3.-2.*f) + .5)/256.).r;
  }
  float turbulence(vec2 p) {
    mat2 m=mat2(1.72,1.17,-1.17,1.72);
    float a=.5*n(p);
    p=m*p; a+=.25*n(p);
    p=m*p; a+=.14*n(p);
    p=m*p; a+=.075*n(p);
    return a+.035*n(m*p);
  }
`;

export function shader(fragmentShader, uniforms = {}, options = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { table: { value: noise }, time: { value: 0 }, ...uniforms },
    vertexShader: `
      varying vec3 point;
      varying vec2 coords;
      varying vec3 viewNormal;
      varying vec3 eye;
      void main(){
        point=position;
        coords=uv;
        viewNormal=normalMatrix*normal;
        vec4 v=modelViewMatrix*vec4(position,1.);
        eye=-v.xyz;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:
      field +
      `
      varying vec3 point;
      varying vec2 coords;
      varying vec3 viewNormal;
      varying vec3 eye;
    ` +
      fragmentShader,
    ...options,
  });
}

export function starfield() {
  const sky = new THREE.Group();
  const stars = new THREE.BufferGeometry();
  const positions = [],
    colors = [],
    sizes = [];
  for (let i = 0; i < 38000; i++) {
    const a = random() * 2 * Math.PI;
    const h =
      i < 22000
        ? random() * 2 - 1
        : (random() + random() + random() - 1.5) * 0.18;
    const r = Math.sqrt(1 - h * h);
    positions.push(r * Math.cos(a), h, r * Math.sin(a));
    const b = 0.18 + Math.pow(random(), 4) * 0.82;
    const warm = random();
    colors.push(
      b * (0.63 + 0.48 * warm),
      b * (0.8 + 0.18 * warm),
      b * (1.1 - 0.35 * warm),
    );
    sizes.push(0.9 + random() * 1.3 + Math.pow(random(), 38) * 6);
  }
  stars.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3),
  );
  stars.setAttribute("tint", new THREE.Float32BufferAttribute(colors, 3));
  stars.setAttribute("size", new THREE.Float32BufferAttribute(sizes, 1));
  sky.add(
    new THREE.Points(
      stars,
      new THREE.ShaderMaterial({
        vertexShader: `
      attribute float size;
      attribute vec3 tint;
      varying vec3 color;
      void main(){
        color=tint;
        gl_PointSize=size;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }
    `,
        fragmentShader: `
      varying vec3 color;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(color, 1.12*exp(-28.*r*r)+.21*exp(-9.*r*r));
      }
    `,
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    ),
  );
  const dust = new THREE.Mesh(
    new THREE.SphereGeometry(1.1, 64, 32),
    shader(
      `
    void main(){
      vec2 p=coords*vec2(36.,18.);
      float gas=turbulence(p*1.9);
      float d=abs(point.y+.09*(gas-.5));
      float w=exp(-d*6.)*(.08+.92*gas);
      float cloud=pow(turbulence(p*5.+gas*2.),2.)*w;
      vec3 c=vec3(.009,.015,.032)+vec3(.07,.13,.24)*w+vec3(.24,.30,.38)*cloud;
      c*=.98-.62*exp(-d*31.)*smoothstep(.24,.65,gas);
      gl_FragColor=vec4(c,1.);
    }
  `,
      {},
      { side: THREE.BackSide, depthWrite: false },
    ),
  );
  dust.renderOrder = -10;
  sky.add(dust);
  sky.scale.setScalar(350);
  sky.rotation.z = 0.38;
  return sky;
}
