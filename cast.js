import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import { DRACOLoader } from "three/addons/loaders/DRACOLoader.js";
import dracoJs from "three/addons/libs/draco/gltf/draco_wasm_wrapper.js?url";
import dracoWasm from "three/addons/libs/draco/gltf/draco_decoder.wasm?url";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import basis from "three/addons/libs/basis/basis_transcoder.js?url";
import wasm from "three/addons/libs/basis/basis_transcoder.wasm?url";
import man from "./assets/man-in-t-shirt.glb?url";
import sweater from "./assets/woman-in-sweater.glb?url";
import elder from "./assets/dog-walker.glb?url";
import astronaut from "./assets/astronaut-in-spacesuit.glb?url";
import skeleton from "./assets/skeleton.glb?url";

export async function cast(renderer) {
  const manager = new THREE.LoadingManager();
  manager.setURLModifier((url) => {
    if (url === "basis_transcoder.js") return basis;
    if (url === "basis_transcoder.wasm") return wasm;
    if (url === "draco_decoder.wasm") return dracoWasm;
    if (url === "draco_wasm_wrapper.js") return dracoJs;
    return url;
  });
  const textures = new KTX2Loader(manager).detectSupport(renderer);
  const draco = new DRACOLoader(manager);
  const loader = new GLTFLoader()
    .setKTX2Loader(textures)
    .setMeshoptDecoder(MeshoptDecoder)
    .setDRACOLoader(draco);
  try {
    const [young, woman, older, suit, bones] = await Promise.all(
      [man, sweater, elder, astronaut, skeleton].map((url) =>
        loader.loadAsync(url),
      ),
    );
    return { observers: [older, woman, young], suit, bones };
  } finally {
    textures.dispose();
    draco.dispose();
  }
}
