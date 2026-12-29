// Wiring only.
import cameraFile from "../content/camera.json";
import vehicleFile from "../content/vehicles/hatchback.json";
import { createEngineSound } from "./audio/engineSynth";
import { ChaseCamera } from "./camera/chase";
import { EventQueue } from "./core/events";
import { FixedStepper, TICK } from "./core/loop";
import { createPanel } from "./debug/panel";
import { createTelemetry } from "./debug/telemetry";
import { createInput } from "./input/input";
import { initPhysics, Physics } from "./physics/world";
import { Governor, pickTier } from "./render/quality";
import { capture, createSnapshot, GameScene } from "./render/scene";
import { createHud } from "./ui/hud";
import { createTouch } from "./ui/touch/touch";
import { checkVehicleConfig } from "./vehicle/config";
import { simulateTick } from "./vehicle/simulation";
import { emptyInput, type VehicleEvents } from "./vehicle/types";
import { Vehicle } from "./vehicle/vehicle";
import { addTrack, SPAWN, testTrack } from "./world/testTrack";
import "./game.css";

async function start(root: HTMLElement): Promise<void> {
  await initPhysics();
  const config = checkVehicleConfig(structuredClone(vehicleFile));
  const query = new URLSearchParams(location.search);
  const coarse = matchMedia("(pointer: coarse)").matches;
  const touchMode = coarse || query.has("touch");
  const stress = query.has("stress");
  const { tier, locked } = pickTier(query.get("tier") ?? (stress ? "mobile" : null), coarse);
  const governor = new Governor(tier.fps);
  // Just under the target, so a matching screen never skips and a faster one is held back.
  const minFrame = 1000 / tier.fps - 2;
  const cameraSettings = structuredClone(cameraFile);
  const track = testTrack();
  const physics = new Physics();
  addTrack(physics, track);
  physics.step(); // rays see the track only after a step

  const events = new EventQueue<VehicleEvents>();
  const vehicle = new Vehicle(physics, config, SPAWN, events);
  root.replaceChildren();
  const scene = new GameScene(root, track, config, tier, stress);
  const chase = new ChaseCamera(cameraSettings, physics, vehicle.body);
  const hud = createHud(root, touchMode);
  const panel = createPanel(root, { vehicle: config, camera: cameraSettings }, () => vehicle.applyConfig());
  const sound = createEngineSound(config.drive.idleRpm);
  let paused = false;
  const actions = {
    camera: () => chase.toggle(), panel: () => panel.toggle(),
    repair: () => vehicle.repair(), mute: () => sound.toggleMute(),
    pause: (value: boolean) => {
      paused = value;
      stepper.reset();
      sound.setPaused(value);
    },
  };
  const input = createInput(actions, touchMode ? createTouch(root, actions) : null);
  events.on("vehicle.impact", (e) => {
    chase.shake(e.severity);
    sound.crash(e.severity);
  });
  const overlay = stress ? root.appendChild(Object.assign(document.createElement("pre"), { className: "stress" })) : null;
  let seconds = 0, frames = 0, slowest = Infinity;

  const resize = () => {
    const width = Math.max(1, root.clientWidth), height = Math.max(1, root.clientHeight);
    scene.resize(width, height, governor.scale);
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
  let drive = emptyInput();

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (now - last < minFrame) return;
    const dt = Math.min((now - last) / 1000, 0.25);
    last = now;

    for (let steps = paused ? 0 : stepper.advance(dt); steps > 0; steps--) {
      const begin = performance.now();
      drive = input.read(TICK, vehicle.state.speed, vehicle.state.gear);
      simulateTick(physics, vehicle, drive, events);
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
    const state = vehicle.state;
    scene.react(state, drive.handbrake, paused ? 0 : dt);
    chase.update(scene.position, scene.rotation, state.velocity, state.boosting, dt);
    hud.update(state);
    let slide = 0;
    for (let i = 0; i < 4; i++) if (state.wheels[i]!.contact) slide = Math.max(slide, Math.abs(state.wheels[i]!.slipAngle) - 0.14);
    sound.update(state.rpm, drive.throttle, Math.abs(state.speed) > 3 ? slide : 0, state.boosting);
    scene.render(chase.camera);
    seconds += dt;
    frames++;
    if (telemetry.frame(dt)) {
      const r = telemetry.report, info = scene.renderer.info.render;
      const summary = `fps ${r.fps.toFixed(0)}  worst ${r.worstMs.toFixed(1)} ms  tick ${r.tickMs.toFixed(2)} ms\n` +
        `draw calls ${info.calls}  triangles ${info.triangles}`;
      root.dataset["perf"] = summary;
      if (!locked && governor.update(r.fps, 0.5)) {
        scene.setShadows(governor.shadows);
        resize();
      }
      if (overlay && seconds > 5) {
        slowest = Math.min(slowest, r.fps);
        overlay.textContent = `${summary}\n${(seconds / 60).toFixed(1)} min  average ${(frames / seconds).toFixed(1)} fps  lowest ${slowest.toFixed(0)}`;
      }
      if (panel.open) panel.show(summary, vehicle.state);
    }
  };
  requestAnimationFrame(frame);

  // A hidden tab must not come back with a pile of missed time.
  document.addEventListener("visibilitychange", () => {
    stepper.reset();
    last = performance.now();
    sound.setPaused(document.hidden || paused);
  });

  import.meta.hot?.dispose(() => {
    input.dispose();
    sound.dispose();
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
