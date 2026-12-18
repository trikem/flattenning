# The Flattening

[Watch the 2½-minute film](https://trikem.github.io/flattenning/)

An unofficial Three.js interpretation of the dimensional collapse in Liu Cixin’s *Death’s End*. The observers, captions, models, shaders, and sound are original. The browser renders each frame in WebGL 2. No video, external textures, or streaming audio are needed.

## Watch locally

Use Node.js 22.12 or newer and a browser with WebGL 2 enabled.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Start with **Play film** or pick a scene from **Chapters**. Use Space to pause or resume, the arrow keys to move five seconds, M for sound, C for captions, and F for full screen. Playback pauses when the tab is hidden.

To preview the production version, run `npm run build` followed by `npm run preview`. The static site is in `dist/` and uses relative asset URLs.

## Scenes

| Time | View |
| --- | --- |
| 00:00 | The Sun sinks through a plane, exposing successive layers of its interior. |
| 00:35 | From an observation deck near Jupiter, people watch transports depart. |
| 00:57 | The camera follows the convoy as the boundary overtakes it. |
| 01:27 | A ship with a curvature drive lifts off from Pluto. |
| 01:48 | Looking back from the escaping ship, a thin line opens into a field of light. |

## Physics and interpretation

The Sun’s textured surface and interior bands draw on [NASA’s description of the solar layers](https://science.nasa.gov/blogs/the-sun-spot/2023/09/26/layers-of-the-sun/). The warm false color separates the plasma from the surrounding stars. The planet and moon sizes, orbital distances, and time intervals are compressed for visibility.

The dimensional collapse, its light-speed escape condition, and the curvature drive belong to the novel. The animation clips a sphere against a plane and expands a disk as the sphere passes through. Disk area grows with transition progress. This is an artistic rule for revealing hidden layers. It predicts neither mass density nor released energy.

The final picture represents transient emission during the collapse. The camera changes its angle to a sheet of curved ribbons. The blue currents and yellow halos borrow the visual vocabulary of Van Gogh’s [*The Starry Night*](https://www.moma.org/collection/works/79802). The retreat uses the [longitudinal Doppler frequency ratio](https://stuff.mit.edu/afs/athena/course/8/8.20/www/sols/sol3.pdf), `sqrt((1 - β) / (1 + β))`, to attenuate blue and green in the ribbons. This is a color cue using an illustrative speed parameter. The camera does not trace relativistic light paths or simulate a massive observer at light speed.

The ambient tones form a musical score. Sound does not propagate between the ships in vacuum.
