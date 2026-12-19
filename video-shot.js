import * as THREE from "three";

export const frameAspect = 16 / 9;
export function videoShot(parent, url, start, end, onVideoFrame) {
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
  video.src = url;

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
            gl_FragColor=vec4(0.,0.,0.,1.-smoothstep(-.05,.65,time));
            return;
          }
          // Spread the handoff from the slanted seam as the glove lights up.
          float d=abs(p.x-front-.1*(p.y-.5));
          float start=-.23+.14*smoothstep(0.,.72,d);
          float alpha=1.-smoothstep(start,start+.09,time);
          gl_FragColor=vec4(texture2D(shot,p).rgb,alpha);
        }`,
    }),
  );
  screen.frustumCulled = false;
  screen.renderOrder = 100;
  parent.add(screen);

  let failed = false;
  return (t, aspect, playing, front) => {
    const active = t >= start && t < end;
    if ((!active || !playing) && !video.paused) video.pause();
    screen.visible = false;
    const tail = front === undefined ? 0 : 0.65;
    if (failed || video.error || t < start || t >= end + tail) return 0;
    if (active && video.readyState >= video.HAVE_METADATA) {
      // Follow the film clock. Seek to the middle of a frame when scrubbing.
      const offset = t - start;
      const target = playing
        ? offset
        : (Math.floor(offset * 24 + 1e-6) + 0.5) / 24;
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
    uniforms.time.value = front === undefined ? -1 : t - end;
    uniforms.fit.value.set(
      Math.max(1, aspect / frameAspect),
      Math.max(1, frameAspect / aspect),
    );
    if (front === undefined) return 1;
    uniforms.front.value = 0.19 + (front + 1.38) / 6.6;
    return 1 - THREE.MathUtils.smoothstep(t, end, end + 0.65);
  };
}
