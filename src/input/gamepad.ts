import { emptyInput, type DriveInput } from "../vehicle/types";

const DEAD_ZONE = 0.12;

export function createGamepad(actions: { camera(): void }) {
  const state = emptyInput();
  let cameraWasDown = false;
  return {
    /** Null when no pad is connected. */
    read(): DriveInput | null {
      const pad = navigator.getGamepads?.().find((p) => p?.connected && p.mapping === "standard");
      if (!pad) return null;
      const axis = pad.axes[0] ?? 0;
      state.steer = Math.abs(axis) < DEAD_ZONE ? 0 : (Math.sign(axis) * (Math.abs(axis) - DEAD_ZONE)) / (1 - DEAD_ZONE);
      state.throttle = pad.buttons[7]?.value ?? 0;
      state.brake = pad.buttons[6]?.value ?? 0;
      state.handbrake = pad.buttons[0]?.pressed ?? false;
      state.nitro = pad.buttons[2]?.pressed ?? false;
      state.recover = pad.buttons[3]?.pressed ?? false;
      const camera = pad.buttons[11]?.pressed ?? false;
      if (camera && !cameraWasDown) actions.camera();
      cameraWasDown = camera;
      return state;
    },
  };
}
