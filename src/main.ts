// Wiring only.
import cameraFile from "../content/camera.json";
import vehicleFile from "../content/vehicles/hatchback.json";
import { createEngineSound } from "./audio/engineSynth";
import { createMemeLibrary } from "./audio/memeLibrary";
import { createMemePanel } from "./ui/memePanel";
import { ChaseCamera } from "./camera/chase";
import { EventQueue } from "./core/events";
import { FixedStepper, TICK } from "./core/loop";
import { createBench } from "./debug/bench";
import { createPanel } from "./debug/panel";
import { createPerfOverlay, savedQuality } from "./debug/perfOverlay";
import { createTelemetry } from "./debug/telemetry";
import { createInput } from "./input/input";
import { initPhysics, Physics } from "./physics/world";
import { loadCarModel } from "./render/assets";
import { buildStreet } from "./render/street";
import { buildCar } from "./render/carModel";
import { Governor, pickTier } from "./render/quality";
import { capture, createSnapshot, GameScene } from "./render/scene";
import { textureMegabytes } from "./render/stats";
import { createHud } from "./ui/hud";
import { createTouch } from "./ui/touch/touch";
import { checkVehicleConfig } from "./vehicle/config";
import { simulateTick } from "./vehicle/simulation";
import { emptyInput, type VehicleEvents } from "./vehicle/types";
import { Vehicle } from "./vehicle/vehicle";
import { streetTrack, STREET_ROADS, STREET_SPAWN } from "./world/street";
import { addTrack, SPAWN, TEST_ROADS, testTrack } from "./world/testTrack";
import { createRng } from "./core/rng";
import { createSubtitles, isResult, TRIGGERS } from "./memes/reactions";
import mission from "../content/missions/local-sutli.json";
import { TimeTrial } from "./missions/timeTrial";
import { createGates } from "./render/gate";
import { createMissionUi } from "./ui/mission";
import { buildAlive } from "./render/alive";
import { TrafficBodies } from "./traffic/bodies";
import { Pedestrian } from "./traffic/pedestrian";
import { Traffic, type Player } from "./traffic/traffic";
import { ALIVE, ALIVE_ROADS, aliveTrack, ALIVE_SPAWN } from "./world/alive";
import "./game.css";

async function start(root: HTMLElement): Promise<void> {
  await initPhysics();
  const config = checkVehicleConfig(structuredClone(vehicleFile));
  const query = new URLSearchParams(location.search);
  const coarse = matchMedia("(pointer: coarse)").matches;
  const touchMode = coarse || query.has("touch");
  const stress = query.has("stress");
  const { tier, locked } = pickTier(query.get("tier") ?? (stress ? "mobile" : null) ?? savedQuality(), coarse);
  const governor = new Governor(tier.fps);
  // Just under the target, so a matching screen never skips and a faster one is held back.
  const minFrame = 1000 / tier.fps - 2;
  const cameraSettings = structuredClone(cameraFile);
  const onStreet = query.has("street");
  const alive = query.has("alive");
  const track = alive ? aliveTrack() : onStreet ? streetTrack() : testTrack();
  const spawn = { ...(alive ? ALIVE_SPAWN : onStreet ? STREET_SPAWN : SPAWN) };
  // `?pose=z` starts the car at that point of the street, for repeatable screenshots.
  if ((onStreet || alive) && query.has("pose")) {
    const [z, yaw, x] = query.get("pose")!.split(",").map(Number);
    spawn.z = z!;
    if (yaw !== undefined) spawn.yaw = yaw;
    if (x !== undefined) spawn.x = x;
  }
  const physics = new Physics();
  addTrack(physics, track);
  physics.step(); // rays see the track only after a step

  const events = new EventQueue<VehicleEvents>();
  const vehicle = new Vehicle(physics, config, spawn, events, alive ? ALIVE_ROADS : onStreet ? STREET_ROADS : TEST_ROADS);
  // The built model, or the code-drawn placeholder if the file can't be loaded.
  const model = await loadCarModel("veh-hatchback", "VEH_Hatchback", tier.lightCar).catch((error: unknown) => {
    console.warn("Using the placeholder car.", error);
    return buildCar(config);
  });
  // Traffic and the person are simulation; the living street's view reads them.
  const traffic = alive ? new Traffic(ALIVE.traffic.routes, ALIVE.traffic.vehicles[tier.name], ALIVE.traffic.cruise, ALIVE.seed, spawn) : null;
  const bodies = traffic ? new TrafficBodies(physics, traffic) : null;
  const people = alive
    ? ALIVE.pedestrians.walkers.slice(0, ALIVE.pedestrians.count[tier.name]).map((w) => new Pedestrian(w.points, w.speed))
    : [];
  // Dogs wait on the footpath until there is a gap in the traffic.
  const dogs = alive
    ? ALIVE.dogs.crossings.slice(0, ALIVE.dogs.count[tier.name]).map((points) => new Pedestrian(points, ALIVE.dogs.speed, Infinity))
    : [];
  const onRoad: Pedestrian[] = [];
  const view = traffic ? await buildAlive(tier.lodScale, traffic, people, dogs) : null;
  // The time trial lives on the junction street; the benchmark runs without it.
  const trial = traffic && !query.has("bench") ? new TimeTrial(mission) : null;
  const gates = trial ? createGates(trial) : null;
  if (gates) view!.group.add(gates.group);
  const street = view ?? (onStreet ? await buildStreet(tier.lodScale) : null);
  root.replaceChildren();
  const scene = new GameScene(root, track, config, tier, stress, model, street);
  const chase = new ChaseCamera(cameraSettings, physics, vehicle.body);
  const hud = createHud(root, touchMode);
  const panel = createPanel(root, { vehicle: config, camera: cameraSettings }, () => vehicle.applyConfig());
  const sound = createEngineSound(config.drive.idleRpm);
  const memes = createMemeLibrary(sound, Math.random);
  let muted = false;
  const perf = createPerfOverlay(root, query.has("perf"));
  const perfKey = (e: KeyboardEvent) => {
    if (e.code === "F2") perf.toggle();
  };
  addEventListener("keydown", perfKey);
  let paused = false;
  const actions = {
    camera: () => chase.toggle(), panel: () => panel.toggle(),
    repair: () => vehicle.repair(), mute: () => {
      muted = sound.toggleMute();
      if (muted) memes.stop();
      return muted;
    }, perf: () => perf.toggle(),
    pause: (value: boolean) => {
      paused = value;
      stepper.reset();
      sound.setPaused(value);
      if (value) {
        memes.stop();
        subtitles?.clear();
      }
    },
  };
  const input = createInput(actions, touchMode ? createTouch(root, actions) : null);
  const rng = createRng(Date.now());
  // Recorded meme dialogue has its own switch, on top of the sound setting.
  const MEMES_KEY = "roadlafda.memeSounds";
  let memeSounds = true;
  try {
    memeSounds = localStorage.getItem(MEMES_KEY) !== "0";
  } catch {
    // Private browsing: on for this visit.
  }
  const toggleMemes = () => {
    memeSounds = !memeSounds;
    try {
      localStorage.setItem(MEMES_KEY, memeSounds ? "1" : "0");
    } catch {
      // The choice lasts for this visit only.
    }
    if (!memeSounds) memes.stop();
    return memeSounds;
  };
  const audible = () => memeSounds && !muted;
  const subtitles = alive ? createSubtitles(root, rng,
    (trigger, line) => (audible() ? memes.react(trigger, line.id, isResult(trigger)) : 0),
    (trigger, lineId) => audible() && memes.has(trigger, lineId, isResult(trigger))) : null;
  if (alive) void memes.preload();
  const memePanel = subtitles && query.has("dev") ? createMemePanel(root, memes, TRIGGERS, (t) => subtitles.say(t)) : null;
  events.on("vehicle.drift", (e) => {
    if (e.phase !== "end") return;
    trial?.drift(e.duration);
    if (e.duration >= mission.bonus.driftSeconds) subtitles?.say("perfectDrift");
  });
  events.on("vehicle.impact", (e) => {
    chase.shake(e.severity);
    sound.crash(e.severity);
    if (e.speedChange > 3) subtitles?.say("crash");
  });
  const player: Player = { x: 0, z: 0, vx: 0, vz: 0, dx: 0, dz: -1, halfWidth: config.body.width / 2, halfLength: config.body.length / 2 };
  const readPlayer = () => {
    const { position: p, velocity: v, rotation: q } = vehicle.state;
    player.x = p.x;
    player.z = p.z;
    player.vx = v.x;
    player.vz = v.z;
    // The nose is -Z: its direction in the ground plane.
    const dx = -2 * (q.x * q.z + q.w * q.y), dz = -(1 - 2 * (q.x * q.x + q.y * q.y));
    const length = Math.hypot(dx, dz) || 1;
    player.dx = dx / length;
    player.dz = dz / length;
  };
  let hornHeld = false, hornWait = 0, engines = 0, dogWait = 8;
  /** One dog sets off across the road, well ahead of the car and only when no vehicle is near. */
  const sendDog = () => {
    for (const dog of dogs) {
      const ahead = (dog.z - player.z) * player.dz;
      if (!dog.resting || Math.abs(player.x) > 6 || ahead < 30 || ahead > 65 || !traffic!.quiet(dog.z, 22)) continue;
      dog.go();
      return true;
    }
    return false;
  };
  /** Everything on the street that isn't the player's car, one tick before the car moves. */
  const liveTick = (horn: boolean) => {
    if (!traffic || !bodies) return;
    readPlayer();
    onRoad.length = 0;
    for (let i = 0; i < dogs.length; i++) if (Math.abs(dogs[i]!.x) < 5.4) onRoad.push(dogs[i]!);
    traffic.tick(TICK, player, onRoad);
    for (let i = 0; i < people.length; i++) people[i]!.tick(TICK, player);
    for (let i = 0; i < dogs.length; i++) dogs[i]!.tick(TICK, player);
    if ((dogWait -= TICK) <= 0) dogWait = sendDog() ? 14 : 1;
    hornWait = Math.max(0, hornWait - TICK);
    if (horn && !hornHeld && hornWait === 0) {
      hornWait = 1.2;
      traffic.horn(player);
    }
    for (const event of traffic.events) {
      const a = traffic.agents[event.agent]!;
      if (event.kind === "giveWay" || event.kind === "honkBack") sound.beep(1 - Math.hypot(a.x - player.x, a.z - player.z) / 40);
      subtitles?.say(event.kind);
      if (event.kind === "nearMiss") trial?.nearMiss();
    }
    for (let i = 0; i < people.length; i++) if (people[i]!.dodged) subtitles?.say("dodged");
    bodies.tick(player);
  };
  /** Start or restart: the same street, a mended car on the start line. */
  const startTrial = () => {
    if (!trial || !traffic) return;
    memes.stop();
    subtitles?.clear();
    traffic.restart(mission.start);
    for (const person of people) person.reset();
    for (const dog of dogs) dog.reset();
    dogWait = 8;
    vehicle.repair();
    vehicle.reset({ ...mission.start, y: spawn.y });
    paused = false;
    stepper.reset();
    trial.start();
  };
  const missionUi = trial ? createMissionUi(root, trial, {
    start: startTrial, quit: () => trial.quit(), memes: toggleMemes,
  }, memeSounds) : null;
  const missionKey = (e: KeyboardEvent) => {
    if (!trial || e.repeat) return;
    if (e.code === "Enter") startTrial();
    if (e.code === "Escape") trial.quit();
    if (e.code === "KeyJ") missionUi?.setMemes(toggleMemes());
  };
  addEventListener("keydown", missionKey);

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
  const measure = () => +textureMegabytes(scene.scene, tier.shadowSize).toFixed(0);
  const along = (count: number, from: number, x: number) => [0, Math.PI].flatMap((yaw) =>
    Array.from({ length: count }, (_, i) => ({ x: yaw ? x : -x, y: 0.05, z: from - i * 10, yaw })));
  const poses = alive
    ? [...along(19, 90, 2.5), ...[1, -1].map((s) => ({ x: s * 30, y: 0.05, z: s * -1.75, yaw: s * Math.PI / 2 }))]
    : onStreet ? along(15, 70, 2) : [spawn];
  const bench = query.has("bench")
    ? createBench(root, poses, Number(query.get("bench")) || 60, (pose) => vehicle.reset(pose), () => ({
      tier: tier.name, scale: governor.scale, textureMB: measure(),
      viewport: `${root.clientWidth}x${root.clientHeight}`, pixelRatio: devicePixelRatio, userAgent: navigator.userAgent,
    }))
    : null;
  let textureMB = 0;
  let last = performance.now();
  const work = { simMs: 0, renderMs: 0, ticks: 0, shaders: 0, geometries: 0, textures: 0 }; // read by `?bench`
  let drive = emptyInput();

  const frame = (now: number) => {
    requestAnimationFrame(frame);
    if (now - last < minFrame) return;
    const ms = now - last;
    const dt = Math.min(ms / 1000, 0.25);
    last = now;
    const began = performance.now();
    work.ticks = 0;

    for (let steps = paused ? 0 : stepper.advance(dt); steps > 0; steps--) {
      const begin = performance.now();
      work.ticks++;
      drive = input.read(TICK, vehicle.state.speed, vehicle.state.gear);
      if (trial?.holding) {
        // Held on the start line. The handbrake, not the brake, which would select reverse.
        drive.throttle = drive.brake = drive.steer = 0;
        drive.nitro = drive.recover = false;
        drive.handbrake = true;
      }
      if (drive.horn && !hornHeld) sound.horn();
      liveTick(drive.horn);
      hornHeld = drive.horn;
      simulateTick(physics, vehicle, drive, events);
      if (trial) {
        const d = vehicle.state.damage;
        trial.tick(TICK, vehicle.state.position.x, vehicle.state.position.z, d.front + d.rear + d.left + d.right);
      }
      bodies?.postStep(TICK);
      view?.record();
      if (vehicle.state.position.y < -10) vehicle.reset(spawn);
      telemetry.tick(performance.now() - begin);
      [previous, current] = [current, previous];
      capture(current, vehicle.state);
      if (vehicle.teleports !== teleports) {
        teleports = vehicle.teleports;
        capture(previous, vehicle.state);
        chase.snap();
        traffic?.clear(vehicle.state.position.x, vehicle.state.position.z);
      }
    }

    const simulated = performance.now();
    scene.update(previous, current, stepper.alpha);
    view?.update(scene.position.x, scene.position.z, stepper.alpha);
    subtitles?.tick(paused ? 0 : dt);
    if (trial) {
      for (const cue of trial.cues) {
        sound.cue(cue);
        if (cue === "success" || cue === "failed") subtitles?.say(cue);
      }
      trial.cues.length = 0;
      gates!.update();
      readPlayer();
      missionUi!.update(paused ? 0 : dt, player.x, player.z, player.dx, player.dz);
    }
    if (traffic) {
      engines = 0;
      for (const a of traffic.agents) if (a.active) engines += Math.max(0, 1 - Math.hypot(a.x - player.x, a.z - player.z) / 30) * (0.3 + a.speed / 10);
      sound.ambience(dt, engines, rng);
    }
    const state = vehicle.state;
    scene.react(state, drive.handbrake, paused ? 0 : dt);
    chase.update(scene.position, scene.rotation, state.velocity, state.boosting, dt);
    hud.update(state);
    let slide = 0;
    for (let i = 0; i < 4; i++) if (state.wheels[i]!.contact) slide = Math.max(slide, Math.abs(state.wheels[i]!.slipAngle) - 0.14);
    sound.update(state.rpm, drive.throttle, Math.abs(state.speed) > 3 ? slide : 0, state.boosting);
    scene.render(chase.camera);
    if (bench) {
      const info = scene.renderer.info;
      work.simMs = simulated - began;
      work.renderMs = performance.now() - simulated;
      work.shaders = info.programs?.length ?? 0;
      work.geometries = info.memory.geometries;
      work.textures = info.memory.textures;
      bench.frame(dt, ms, info.render.calls, info.render.triangles, work);
    }
    seconds += dt;
    frames++;
    if (telemetry.frame(dt)) {
      const r = telemetry.report, info = scene.renderer.info.render;
      const summary = `fps ${r.fps.toFixed(0)}  worst ${r.worstMs.toFixed(1)} ms  tick ${r.tickMs.toFixed(2)} ms\n` +
        `draw calls ${info.calls}  triangles ${info.triangles}`;
      root.dataset["perf"] = summary;
      if (perf.visible) {
        textureMB ||= measure();
        perf.show({
          fps: r.fps, frameMs: 1000 / Math.max(1, r.fps), worstMs: r.worstMs, calls: info.calls,
          triangles: info.triangles, textureMB, tier: tier.name, scale: governor.scale,
        });
      }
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
    if (document.hidden) {
      memes.stop();
      subtitles?.clear();
    }
  });

  import.meta.hot?.dispose(() => {
    input.dispose();
    sound.dispose();
    memes.stop();
    memePanel?.dispose();
    scene.dispose();
    physics.dispose();
    removeEventListener("resize", resize);
    removeEventListener("keydown", perfKey);
    removeEventListener("keydown", missionKey);
    missionUi?.dispose();
    gates?.dispose();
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
