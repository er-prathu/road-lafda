import { emptyInput, type DriveInput } from "../vehicle/types";

const BLOCKED = new Set(["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "F1"]);

export function createKeyboard(actions: { camera(): void; panel(): void; repair(): void; mute(): void }) {
  const down = new Set<string>();
  const state = emptyInput();
  const typing = (target: EventTarget | null) => target instanceof HTMLInputElement && target.type === "text";

  const keydown = (e: KeyboardEvent) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
    if (BLOCKED.has(e.code)) e.preventDefault();
    if (!e.repeat && e.code === "KeyC") actions.camera();
    if (!e.repeat && e.code === "F1") actions.panel();
    if (!e.repeat && e.code === "KeyB") actions.repair();
    if (!e.repeat && e.code === "KeyM") actions.mute();
    down.add(e.code);
  };
  const keyup = (e: KeyboardEvent) => void down.delete(e.code);
  const blur = () => down.clear();
  addEventListener("keydown", keydown);
  addEventListener("keyup", keyup);
  addEventListener("blur", blur);

  const held = (...codes: string[]) => codes.some((c) => down.has(c));

  return {
    read(): DriveInput {
      state.steer = (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0);
      state.throttle = held("KeyW", "ArrowUp") ? 1 : 0;
      state.brake = held("KeyS", "ArrowDown") ? 1 : 0;
      state.handbrake = held("Space");
      state.nitro = held("ShiftLeft", "ShiftRight");
      state.horn = held("KeyH");
      state.recover = held("KeyR");
      return state;
    },
    dispose() {
      removeEventListener("keydown", keydown);
      removeEventListener("keyup", keyup);
      removeEventListener("blur", blur);
    },
  };
}
