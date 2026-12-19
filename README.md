# The Flattening

[Watch the 2½-minute film](https://trikem.github.io/flattenning/)

An unofficial Three.js interpretation of the dimensional collapse in Liu Cixin’s *Death’s End*. The browser renders the film in WebGL 2. The original narration, captions and score load alongside the models and textures. The crew sequence includes a stylized anatomical view.

## Watch locally

Use Node.js 22.12 or newer and a browser with WebGL 2 enabled.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints. Start with **Play film** or pick a scene from **Chapters**. Use Space to pause or resume, the arrow keys to move five seconds, N for narration, M for all sound, C for captions, and F for full screen. Playback pauses when the tab is hidden.

To preview the production version, run `npm run build` followed by `npm run preview`. The static site is in `dist/` and uses relative asset URLs.

## Scenes

| Time | View |
| --- | --- |
| 00:00 | The Sun sinks through a plane, exposing successive layers of its interior. |
| 00:35 | From an observation deck near Jupiter, people watch transports depart. |
| 00:57 | The camera follows the convoy as the boundary overtakes it. |
| 01:15 | Two crew members unfold into a single sheet. The camera turns to see them edge-on. |
| 01:27 | A ship with a curvature drive lifts off from Pluto. |
| 01:48 | Looking back from the escaping ship, a thin line opens into a field of light. |

## Physics and interpretation

The Sun’s textured surface and interior bands draw on [NASA’s description of the solar layers](https://science.nasa.gov/blogs/the-sun-spot/2023/09/26/layers-of-the-sun/). The warm false color separates the plasma from the surrounding stars. The planet and moon sizes, orbital distances, and time intervals are compressed for visibility.

The dimensional collapse, its light-speed escape condition, and the curvature drive belong to the novel. The animation clips a sphere against a plane and expands a disk as the sphere passes through. Disk area grows with transition progress. This is an artistic rule for revealing hidden layers. It predicts neither mass density nor released energy.

The final picture represents transient emission during the collapse. The camera changes its angle to a sheet of curved ribbons. The blue currents and yellow halos borrow the visual vocabulary of Van Gogh’s [*The Starry Night*](https://www.moma.org/collection/works/79802). The retreat uses the [longitudinal Doppler frequency ratio](https://stuff.mit.edu/afs/athena/course/8/8.20/www/sols/sol3.pdf), `sqrt((1 - β) / (1 + β))`, to attenuate blue and green in the ribbons. This is a color cue using an illustrative speed parameter. The camera does not trace relativistic light paths or simulate a massive observer at light speed.

Two silent shots generated with Google Gemini show the families on the observation deck (00:35–00:45) and the astronauts (01:15–01:18). The crew excerpt plays in reverse so the amber boundary advances and the final pose matches the animated astronauts. A shader reveals the Three.js scene along the boundary. If either video cannot play, the original animation takes its place.

The WebGL scenes use soft highlight diffusion, warm highlights, cool shadows, a subtle vignette and film grain. The grain follows the film clock so it stays still on pause.

Part V describes bones, muscle fibres and fine vessels becoming visible together. The moving boundary stretches each suit, skeleton and network of fibres across the sheet as its depth falls to less than one percent. The parts that cross first travel farthest. This is a visual interpretation of the novel, with simplified anatomy.

The transport hulls cast shadows on their own structures and one another. On Pluto, the same low sun casts shadows from the ship and ice ridges while the engines light the snow beneath the ship.

## Sound and credits

The original score combines a four-note piano motif, strings and a low synthesizer. The music falls away as the crew loses its depth. The score and synthetic English narration share a playback clock. Captions follow the recorded lines.

- The narrator uses the `am_michael` voice from [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M). The script was written for this film.
- Piano and string samples come from the CC0 [Versilian Studios Chamber Orchestra Community Edition](https://github.com/sgossner/VSCO-2-CE).
- Jupiter uses [Cassini’s cylindrical map](https://science.nasa.gov/photojournal/cassinis-best-maps-of-jupiter-cylindrical-map/), credited to NASA, JPL and the Space Science Institute.
- The rigged CC0 models include [Astronaut in Spacesuit](https://grab3d.com/models/characters/astronaut-in-spacesuit/), [Man in T-Shirt](https://grab3d.com/models/characters/man-in-t-shirt/) and [Woman in Sweater](https://grab3d.com/models/characters/woman-in-sweater/) from Grab3D, and [Dog Walker](https://tevy.dev/models/dog-walker) and [Skeleton](https://tevy.dev/models/skeleton) from tevy.
- [Software notices](public/third-party-notices.txt) cover Three.js and the model decoders.
