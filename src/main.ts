// Wiring only.
import cameraFile from "../content/camera.json";
import vehicleFile from "../content/vehicles/hatchback.json";
import { ChaseCamera } from "./camera/chase";
import { EventQueue } from "./core/events";
import { FixedStepper } from "./core/loop";
import { createPanel } from "./debug/panel";
import { createTelemetry } from "./debug/telemetry";
import { createInput } from "./input/input";
import { initPhysics, Physics } from "./physics/world";
import { capture, createSnapshot, GameScene } from "./render/scene";
import { createHud } from "./ui/hud";
import { simulateTick } from "./vehicle/simulation";
import type { VehicleEvents } from "./vehicle/types";
import { Vehicle } from "./vehicle/vehicle";
import { addTrack, SPAWN, testTrack } from "./world/testTrack";
import "./game.css";

/** Just under 60 Hz, so a 60 Hz screen never skips and a 120 Hz one renders every other frame. */
const MIN_FRAME = 1000 / 60 - 2;

async function start(root: HTMLElement): Promise<void> {
  await initPhysics();
  const config = structuredClone(vehicleFile);
  const cameraSettings = structuredClone(cameraFile);
  const track = testTrack();
  const physics = new Physics();
  addTrack(physics, track);
  physics.step(); // rays see the track only after a step

  const events = new EventQueue<VehicleEvents>();
  const vehicle = new Vehicle(physics, config, SPAWN, events);
  root.replaceChildren();
  const scene = new GameScene(root, track, config);
  const chase = new ChaseCamera(cameraSettings, physics, vehicle.body);
  const hud = createHud(root);
  const panel = createPanel(root, { vehicle: config, camera: cameraSettings }, () => vehicle.applyConfig());
  const input = createInput({ camera: () => chase.toggle(), panel: () => panel.toggle() });
  events.on("vehicle.impact", (e) => chase.shake(e.severity));

  const resize = () => {
    const width = Math.max(1, root.clientWidth), height = Math.max(1, root.clientHeight);
    scene.resize(width, height);
    chase.camera.aspect = width / height;
    chase.camera.updateProjectionMatrix();
  };
  resize();
  addEventListener("resize", resize);

  const stepper = new FixedStepper();
  const telemetry = createTelemetry();
  let previous = createSnapshot(), current = createSnapshot();
  capture(previous, vehicle.state);
  capture(current, vehicle.state);
  let teleports = vehicle.teleports;
  let last = performance.now();

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (now - last < MIN_FRAME) return;
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;

    for (let steps = stepper.advance(dt); steps > 0; steps--) {
      const begin = performance.now();
      simulateTick(physics, vehicle, input.read(), events);
      if (vehicle.state.position.y < -10) vehicle.reset(SPAWN);
      telemetry.tick(performance.now() - begin);
      [previous, current] = [current, previous];
      capture(current, vehicle.state);
      if (vehicle.teleports !== teleports) {
        teleports = vehicle.teleports;
        capture(previous, vehicle.state);
        chase.snap();
      }
    }

    scene.update(previous, current, stepper.alpha);
    chase.update(scene.position, scene.rotation, vehicle.state.velocity, dt);
    hud.update(vehicle.state.speed * 3.6, vehicle.state.gear);
    scene.render(chase.camera);
    if (telemetry.frame(dt)) {
      const r = telemetry.report, info = scene.renderer.info.render;
      const summary = `fps ${r.fps.toFixed(0)}  worst ${r.worstMs.toFixed(1)} ms  tick ${r.tickMs.toFixed(2)} ms\n` +
        `draw calls ${info.calls}  triangles ${info.triangles}`;
      root.dataset["perf"] = summary;
      if (panel.open) panel.show(summary, vehicle.state);
    }
  };
  requestAnimationFrame(frame);

  // A hidden tab must not come back with a pile of missed time.
  document.addEventListener("visibilitychange", () => {
    stepper.reset();
    last = performance.now();
  });

  import.meta.hot?.dispose(() => {
    input.dispose();
    scene.dispose();
    physics.dispose();
    removeEventListener("resize", resize);
  });
}

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Missing #app element");
start(root).catch((error: unknown) => {
  console.error(error);
  const message = document.createElement("p");
  message.className = "error";
  message.textContent = `The game could not start. ${error instanceof Error ? error.message : String(error)}`;
  root.replaceChildren(message);
});
