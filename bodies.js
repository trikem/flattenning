import * as THREE from "three";
import { shader } from "./stars.js";

const sphere = new THREE.SphereGeometry(1, 128, 96);
const plane = new THREE.PlaneGeometry(1, 1);

const plasma = `
  uniform float height;
  void main(){
    float distanceToSheet = point.z+height;
    if(distanceToSheet<0.) discard;
    vec3 v=normalize(point);
    float mu=max(dot(normalize(viewNormal),normalize(eye)),0.);
    vec2 p=6.*v.xy/sqrt(max(.01,1.+v.z));
    p+=time*.016;
    float a=turbulence(p*2.);
    float b=turbulence(p*3.+5.*a+time*.035);
    vec2 q=p*6.+vec2(a*4.,b*2.);
    float arches=turbulence(q*1.5+time*.07);
    float grain=turbulence(q*7.+arches*2.);
    float dark=smoothstep(.66,.84,b);
    float l=.18+.41*a+.64*b+1.05*(arches-.5)+.79*(grain-.5)-.88*dark;
    l*=.68+.32*mu;
    vec3 c=mix(vec3(.39,.039,.007),vec3(1.,.26,.015),smoothstep(-.1,.42,l));
    c+=vec3(.18,.6,.22)*smoothstep(.31,.97,l);
    c+=vec3(.04,.17,.61)*smoothstep(.8,1.28,l);
    c+=vec3(.7,.41,.055)*pow(1.-mu,6.)+vec3(1.,.85,.53)*exp(-distanceToSheet*28.);
    gl_FragColor=vec4(c,1.);
  }`;

const bands = `
  uniform float height;
  void main(){
    if(point.z+height<0.) discard;
    vec3 p=normalize(point);
    float mu=max(dot(normalize(viewNormal),normalize(eye)),0.);
    vec2 q=vec2(atan(p.x,p.z),asin(p.y)*4.);
    float g=turbulence(q*vec2(6.,11.)+.035*time);
    q.y+=.18*g;
    float storm=length((q-vec2(.41,-.92))*vec2(1.7,1.));
    float w=turbulence(q*vec2(4.,18.)+g);
    float belt=sin(q.y*4.+.25*sin(q.y*14.)+w);
    vec3 c=mix(vec3(.54,.26,.16),vec3(.97,.79,.58),.5+.5*belt);
    c=mix(c,vec3(.85,.32,.13),1.-smoothstep(.1,.3,storm+.07*g));
    c*=.56+w*.85+g*.14;
    float sun=dot(normalize(viewNormal),normalize(vec3(-1.,.6,.05)));
    c*=.08+.92*pow(max(0.,sun),.61);
    c+=vec3(.3,.54,.73)*pow(1.-mu,4.)*(.33+.6*max(sun,0.));
    c+=vec3(.95,.67,.36)*exp(-25.*(point.z+height));
    gl_FragColor=vec4(c,1.);
  }`;

const corona = `
  uniform float strength;
  void main(){
    vec2 p=point.xy*5.5;
    float d=length(p)-1.;
    float angle=atan(p.y,p.x);
    vec2 u=vec2(angle*13.,d*4.-time*.21);
    float rays=turbulence(u);
    float fire=turbulence(vec2(angle*22.,d*16.-time*.46)+3.*rays);
    float h=max(d,0.);
    float intensity=exp(-h*3.3)*(.5+rays*.75)+.47*exp(-h*1.22);
    vec3 c=vec3(.61,.161,.028)*intensity;
    c+=vec3(1.,.57,.09)*exp(-h*13.)*(.16+1.4*rays*fire);
    c+=vec3(1.,.52,.12)*exp(-h*29.)*smoothstep(.32,.64,fire);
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
    float a=atan(p.y,p.x);
    float grain=turbulence(vec2(a*9.-time*.2,r*44.));
    float w=r+.021*(grain-.5);
    float filaments=turbulence(vec2(a*14.+2.*grain, w*135.));
    float ring=.5+.5*sin(320.*w+filaments*4.);
    vec3 c=vec3(1.,.92,.63);
    c=mix(c,vec3(1.,.46,.04), smoothstep(.18,.195,w));
    c=mix(c,vec3(.81,.105,.02),smoothstep(.52,.535,w));
    c=mix(c,vec3(1.,.68,.15),smoothstep(.79,.815,w));
    c=mix(c,vec3(.76,.18,.024),smoothstep(.87,.91,w));
    if(!solar){
      c=mix(vec3(.91,.39,.12),vec3(.91,.82,.56),smoothstep(.16,.19,w));
      c=mix(c,vec3(.18,.5,.75),smoothstep(.42,.44,w));
      c=mix(c,vec3(.92,.54,.29),smoothstep(.81,.83,w));
    }
    c*=.28+.78*filaments+.16*ring;
    c+=vec3(1.,.81,.46)*(.77*exp(-abs(w-.53)*150.)+exp(-abs(w-.8)*160.)+
      exp(-abs(w-.19)*126.)+.96*exp(-abs(r-1.)*87.));
    gl_FragColor=vec4(c*(1.35-.35*progress),1.);
  }`;

// Local z = 0 is the common boundary. The sphere crosses it while each
// successive cross section contributes to a widening disk of emitted light.
export function body(solar) {
  const group = new THREE.Group();
  const height = { value: 1.05 },
    progress = { value: 0 };
  const globe = new THREE.Mesh(
    sphere,
    shader(solar ? plasma : bands, { height }),
  );
  const sheet = new THREE.Mesh(
    plane,
    shader(
      layers,
      { progress, solar: { value: solar } },
      { side: THREE.DoubleSide },
    ),
  );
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
    height.value = 1.05 - 2.1 * f;
    globe.position.z = height.value;
    globe.visible = f < 0.98;
    globe.rotation.z = t * 0.011;
    sheet.visible = f > 0.022;
    sheet.scale.setScalar(6 * Math.sqrt(f));
    for (const mesh of [globe, sheet, glow])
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
  return { group, update };
}
