import * as THREE from "three";
import { shader } from "./stars.js";
import jupiterUrl from "./assets/jupiter.jpg";

const sphere = new THREE.SphereGeometry(1, 192, 128);
const plane = new THREE.PlaneGeometry(1, 1);
const jupiter = new THREE.TextureLoader().load(jupiterUrl);
jupiter.wrapS = THREE.RepeatWrapping;
jupiter.anisotropy = 4;

const plasma = `
  uniform float height;
  void main(){
    float distanceToSheet = point.z+height;
    if(distanceToSheet<0.) discard;
    vec3 v=normalize(point);
    float mu=max(dot(normalize(viewNormal),normalize(eye)),0.);
    vec2 p=8.*v.xy/sqrt(max(.01,1.+v.z));
    float a=turbulence(p+.012*time);
    float b=turbulence(p*2.6+vec2(4.*a,.014*time));
    vec2 q=p*6.+vec2(a*5.,b*2.);
    float arches=turbulence(q+time*.045);
    float grain=turbulence(q*5.+arches*1.6);
    float dark=smoothstep(.71,.84,b+.14*(grain-.5));
    float l=.29+.38*a+.39*b+.99*(arches-.5)+.66*(grain-.5)-.58*dark;
    l*=.64+.36*mu;
    vec3 c=mix(vec3(.12,.022,.014),vec3(1.,.29,.035),smoothstep(.015,.47,l));
    c+=vec3(.18,.56,.21)*smoothstep(.34,.91,l);
    c+=vec3(.04,.17,.61)*smoothstep(.78,1.23,l);
    c+=vec3(.7,.41,.055)*pow(1.-mu,6.)+vec3(1.,.94,.66)*exp(-distanceToSheet*18.);
    gl_FragColor=vec4(c,1.);
  }`;

const bands = `
  uniform float height;
  uniform sampler2D clouds;
  void main(){
    if(point.z+height<0.) discard;
    float mu=max(dot(normalize(viewNormal),normalize(eye)),0.);
    vec2 uv=coords+vec2(.155-.0016*(time-35.),0.);
    vec3 cloud=texture2D(clouds,uv).rgb;
    vec3 c=pow(cloud,vec3(1.36,1.55,1.64))*vec3(1.24,1.1,1.);
    vec3 normal=normalize(viewNormal);
    float key=dot(normal,normalize(mat3(viewMatrix)*vec3(-1.,.45,.36)));
    float lit=smoothstep(-.15,.4,key);
    c*=.055+.96*sqrt(max(0.,key+.09));
    c+=vec3(.35,.57,.9)*pow(1.-mu,4.)*(.06+.77*lit);
    c+=vec3(.83,.48,.21)*exp(-9.*(point.z+height));
    c+=vec3(1.,.91,.64)*exp(-70.*(point.z+height));
    gl_FragColor=vec4(c,1.);
  }`;

const corona = `
  uniform float strength;
  void main(){
    vec2 p=point.xy*5.5;
    float d=length(p)-1.;
    if(d<-.04 || d>1.75) discard;
    vec2 dir=normalize(p);
    float rays=turbulence(dir*(13.+d*3.)-time*.06);
    float fire=turbulence(dir*(34.+d*14.)+4.*rays-time*.14);
    float h=max(d,0.);
    float intensity=exp(-h*3.3)*(.5+rays*.75)+.47*exp(-h*1.22);
    vec3 c=vec3(.61,.161,.028)*intensity;
    c+=vec3(1.,.57,.09)*exp(-h*13.)*(.16+1.4*rays*fire);
    c+=vec3(1.,.52,.12)*exp(-h*22.)*smoothstep(.32,.64,fire);
    // Loops rise from active regions on the limb. Sampling Cartesian
    // coordinates keeps the halo continuous at the longitude wrap.
    vec2 loop=p-vec2(-.78,.625);
    float arc=abs(length(loop)+.019*(fire-.5)-.12-.02*sin(time*.46));
    vec2 loop2=p-vec2(.967,-.25);
    arc=min(arc,abs(length(loop2)+.01*(fire-.5)-.075-.016*sin(time*.62)));
    c+=vec3(1.,.3,.035)*(.36*exp(-arc*61.)+exp(-arc*294.))*fire;
    c+=vec3(1.,.63,.25)*exp(-abs(d)*105.);
    gl_FragColor=vec4(c, strength*smoothstep(-.05,.004,d)*(1.-smoothstep(1.25,1.75,d)));
  }`;

const layers = `
  uniform float progress;
  uniform bool solar;
  void main(){
    vec2 p=point.xy*2.;
    float r=length(p);
    if(r>1.) discard;
    vec2 dir=p/max(.095,r);
    float grain=turbulence(dir*7.+r*19.+time*.055);
    float w=r+.042*(grain-.5);
    float filaments=turbulence(dir*13.+vec2(94.,57.)*w+time*.19);
    float ring=.5+.5*sin(290.*w+filaments*5.);
    vec3 c=mix(vec3(1.3,1.1,.74),vec3(1.,.57,.09),smoothstep(.14,.33,w));
    c=mix(c,vec3(.81,.14,.019),smoothstep(.29,.58,w));
    c=mix(c,vec3(1.,.56,.075),smoothstep(.63,.83,w));
    c=mix(c,vec3(.61,.086,.012),smoothstep(.83,.98,w));
    if(!solar){
      c=mix(vec3(1.,.51,.19),vec3(.93,.85,.64),smoothstep(.1,.31,w));
      c=mix(c,vec3(.115,.36,.62),smoothstep(.31,.53,w));
      c=mix(c,vec3(.91,.56,.34),smoothstep(.76,.9,w));
    }
    c*=.1+1.09*filaments+.13*ring+.35*grain;
    float contact=abs(3.*sqrt(progress)*r-2.*sqrt(progress*(1.-progress)));
    c+=vec3(1.,.68,.3)*(.37*exp(-abs(w-.5)*78.)+.5*exp(-abs(w-.8)*120.)+
      .48*exp(-abs(w-.19)*94.)+.9*exp(-abs(r-1.)*96.));
    c+=vec3(1.,.88,.61)*exp(-contact*12.)*(1.-smoothstep(.91,1.,progress));
    gl_FragColor=vec4(c*(1.2-.2*progress),1.);
  }`;

const edgeLight = `
  uniform bool solar;
  void main(){
    vec2 p=point.xy*3.2;
    float r=length(p);
    if(r<1. || r>1.6)discard;
    float noise=turbulence(p*29.+time*.14);
    float d=max(0.,r-1.);
    float a=(.56*exp(-d*9.)+.83*exp(-d*68.))*(.38+noise);
    gl_FragColor=vec4(solar?vec3(1.,.37,.04):vec3(1.,.61,.27),a);
  }`;

// Local z = 0 is the common boundary. The sphere crosses it while each
// successive cross section contributes to a widening disk of emitted light.
export function body(solar) {
  const group = new THREE.Group();
  const height = { value: 1 },
    progress = { value: 0 };
  const globe = new THREE.Mesh(
    sphere,
    shader(solar ? plasma : bands, { height, clouds: { value: jupiter } }),
  );
  const sheet = new THREE.Mesh(
    plane,
    shader(
      layers,
      { progress, solar: { value: solar } },
      { side: THREE.DoubleSide },
    ),
  );
  const rim = new THREE.Mesh(
    plane,
    shader(
      edgeLight,
      { solar: { value: solar } },
      {
        transparent: true,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        forceSinglePass: true,
        depthWrite: false,
      },
    ),
  );
  rim.scale.setScalar(1.6);
  sheet.add(rim);
  group.add(globe, sheet);
  const strength = { value: 1 };
  const glow = new THREE.Mesh(
    plane,
    shader(
      corona,
      { strength },
      {
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      },
    ),
  );
  if (solar) group.add(glow);
  const center = new THREE.Vector3();
  function update(t, f, camera) {
    progress.value = f;
    height.value = 1 - 2 * f;
    globe.position.z = height.value;
    globe.visible = f < 1;
    globe.rotation.z = solar ? t * 0.008 : 0.32;
    if (!solar) globe.scale.y = 0.935;
    sheet.visible = f > 0;
    sheet.scale.setScalar(6 * Math.sqrt(f));
    for (const mesh of [globe, sheet, glow, rim])
      mesh.material.uniforms.time.value = t;
    if (!solar) return;
    glow.visible = f < 0.6;
    glow.position.copy(globe.position);
    globe.getWorldPosition(center);
    const d = center.distanceTo(camera.position) / group.scale.x;
    glow.scale.setScalar((5.5 * d) / Math.sqrt(Math.max(0.1, d * d - 1)));
    glow.lookAt(camera.position);
    strength.value = 1 - THREE.MathUtils.smoothstep(f, 0.04, 0.6);
  }
  return { group, globe, update };
}
