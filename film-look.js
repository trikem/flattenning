import * as THREE from "three";

// Work in display space so the custom sky shaders and lit models share a grade.
export function filmLook(renderer) {
  const uniforms = {
    image: { value: null },
    frame: { value: 0 },
    amount: { value: 1 },
  };
  const pass = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      uniforms,
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 coords;
        void main(){
          coords=uv;
          gl_Position=vec4(position.xy,0.,1.);
        }`,
      fragmentShader: `
        uniform sampler2D image;
        uniform float frame,amount;
        varying vec2 coords;
        void main(){
          vec3 source=texture2D(image,coords).rgb;
          vec2 stepUV=1./vec2(textureSize(image,0));
          // Subtle lens diffusion around the brightest edges.
          vec3 halo=vec3(0.);
          for(int i=0;i<8;i++){
            float a=float(i)*2.39996;
            vec2 offset=vec2(cos(a),sin(a))*(1.+float(i)*.92);
            vec3 tap=texture2D(image,coords+stepUV*offset).rgb;
            halo+=max(tap-.56,0.);
          }
          vec3 c=source+halo*.046;
          float luma=dot(c,vec3(.2126,.7152,.0722));
          c=mix(vec3(luma),c,.93);
          c+=vec3(.003,.012,.015)*(1.-smoothstep(.05,.47,luma));
          c*=vec3(1.035,1.,.95);
          c-=.22*max(c-.72,0.);
          vec2 p=coords-.5;
          c*=1.-.24*dot(p,p);
          // Lock grain to the film frame so pauses and repeat seeks agree.
          vec2 pixel=gl_FragCoord.xy+frame*vec2(3.17,7.13);
          float grain=fract(52.982*fract(dot(pixel,vec2(.06711,.00584))))-.5;
          c+=grain*(.013+.018*smoothstep(.04,.48,luma));
          gl_FragColor=vec4(mix(source,c,amount),1.);
        }`,
    }),
  );
  pass.frustumCulled = false;
  return (t, camera) => {
    const { width, height } = renderer.domElement;
    let image = uniforms.image.value;
    if (image?.image.width !== width || image.image.height !== height) {
      image?.dispose();
      image = new THREE.FramebufferTexture(width, height);
      image.minFilter = image.magFilter = THREE.LinearFilter;
      uniforms.image.value = image;
    }
    uniforms.frame.value = Math.floor(t * 24);
    uniforms.amount.value = t < 75 ? 1 : THREE.MathUtils.smoothstep(t, 77.75, 78);
    renderer.copyFramebufferToTexture(image);
    renderer.render(pass, camera);
  };
}
