/** Turntable viewer for the built models: levels of detail, damage stages and wheel motion. */
import {
  Box3, Color, DirectionalLight, GridHelper, HemisphereLight, Mesh, PerspectiveCamera, Scene, Vector3, WebGLRenderer,
  type Object3D,
} from "three";
import { loadGlb } from "../render/assets";
import { environment } from "../render/look";

const NAMES = ["veh-hatchback", "veh-rickshaw", "veh-tempo", "env-vadapav", "bld-kit"];

const root = document.querySelector<HTMLElement>("#app")!;
const renderer = new WebGLRenderer({ antialias: true });
const scene = new Scene();
scene.background = new Color(0x9fc4e8);
const sun = new DirectionalLight(0xfff0d8, 2.4);
sun.position.set(4, 8, -6);
scene.add(new HemisphereLight(0xcfe4ff, 0x55504a, 1.6), sun, new GridHelper(20, 20));
scene.environment = environment(renderer).texture;
scene.environmentIntensity = 0.5;
const camera = new PerspectiveCamera(40, 1, 0.1, 200);

const bar = document.createElement("div");
bar.className = "panel";
bar.style.cssText = "bottom:auto;width:auto;display:flex;gap:10px;align-items:center;flex-wrap:wrap";
const select = (label: string, options: string[]) => {
  const out = document.createElement("select");
  out.ariaLabel = label;
  out.append(...options.map((o) => new Option(o, o)));
  bar.append(out);
  return out;
};
const toggle = (label: string, checked: boolean) => {
  const input = document.createElement("input");
  input.type = "checkbox";
  input.checked = checked;
  const wrap = document.createElement("label");
  wrap.style.display = "inline";
  wrap.append(input, ` ${label}`);
  bar.append(wrap);
  return input;
};
const asset = select("Asset", NAMES);
const lod = select("Level of detail", ["LOD0", "LOD1", "LOD2"]);
const damage = select("Damage", ["D0", "D1", "D2"]);
const turn = toggle("turn", true);
const spin = toggle("wheels", false);
const info = document.createElement("output");
bar.append(info);
root.replaceChildren(renderer.domElement, bar);

// ?asset=name&angle=radians&still&zoom=n gives a repeatable view for comparison renders.
const query = new URLSearchParams(location.search);
asset.value = query.get("asset") ?? asset.value;
turn.checked = !query.has("still");
const zoom = Number(query.get("zoom") ?? 1);
if (query.has("still")) bar.hidden = true;

let loaded: Awaited<ReturnType<typeof loadGlb>> | null = null;
let angle = Number(query.get("angle") ?? 0.7), distance = 6, height = 1;

function show(): void {
  if (!loaded) return;
  let triangles = 0;
  for (const node of loaded.root.children) {
    const level = /_LOD(\d)$/.exec(node.name)?.[1];
    const stage = /_D(\d)$/.exec(node.name)?.[1];
    node.visible = !node.name.startsWith("COL_")
      && (level === undefined || `LOD${level}` === lod.value)
      && (stage === undefined || (lod.value === "LOD0" && `D${stage}` === damage.value));
    if (!node.visible) continue;
    node.traverse((child: Object3D) => {
      if (child instanceof Mesh) triangles += (child.geometry.index?.count ?? 0) / 3;
    });
  }
  info.textContent = `${asset.value}: ${triangles} triangles shown`;
}

let wanted = "";
async function load(): Promise<void> {
  const name = (wanted = asset.value);
  info.textContent = "Loading…";
  try {
    const next = await loadGlb(name);
    if (name !== wanted) return next.dispose();
    if (loaded) {
      scene.remove(loaded.root);
      loaded.dispose();
    }
    loaded = next;
    scene.add(next.root);
    const box = new Box3().setFromObject(next.root);
    const size = box.getSize(new Vector3());
    distance = (Math.max(size.x, size.y, size.z) * 1.7) / zoom;
    height = size.y / 2;
    show();
  } catch (error) {
    info.textContent = `Could not load ${name}: ${error instanceof Error ? error.message : String(error)}`;
  }
}
asset.addEventListener("change", () => void load());
lod.addEventListener("change", show);
damage.addEventListener("change", show);

const resize = () => {
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.setSize(root.clientWidth, root.clientHeight);
  camera.aspect = root.clientWidth / root.clientHeight;
  camera.updateProjectionMatrix();
};
resize();
addEventListener("resize", resize);

let time = 0;
renderer.setAnimationLoop(() => {
  if (turn.checked) angle += 0.006;
  time += 1 / 60;
  for (const node of loaded?.root.children ?? []) {
    const wheel = /_Wheel(F|R)?/.exec(node.name);
    if (!wheel) continue;
    node.rotation.order = "YXZ";
    node.rotation.x = spin.checked ? -time * 6 : 0;
    node.rotation.y = spin.checked && wheel[1] === "F" ? Math.sin(time) * 0.5 : 0;
  }
  camera.position.set(Math.sin(angle) * distance, height + distance * 0.35, -Math.cos(angle) * distance);
  camera.lookAt(0, height, 0);
  renderer.render(scene, camera);
});
void load();
