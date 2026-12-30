import { emptyInput, type DriveInput } from "../vehicle/types";
import { createGamepad } from "./gamepad";
import { createKeyboard } from "./keyboard";

/** Merges every device into one DriveInput. A pressed key wins over a resting stick. */
export function createInput(
  actions: { camera(): void; panel(): void; repair(): void; mute(): void },
  touch: { read(dt: number, speed: number, gear: number): DriveInput; dispose(): void } | null,
) {
  const keyboard = createKeyboard(actions);
  const gamepad = createGamepad(actions);
  const out = emptyInput();
  return {
    /** Call once per tick. `speed` and `gear` shape the touch controls only. */
    read(dt: number, speed: number, gear: number): DriveInput {
      const k = keyboard.read();
      const p = gamepad.read();
      const t = touch?.read(dt, speed, gear);
      out.steer = k.steer || t?.steer || (p?.steer ?? 0);
      out.throttle = Math.max(k.throttle, t?.throttle ?? 0, p?.throttle ?? 0);
      out.brake = Math.max(k.brake, t?.brake ?? 0, p?.brake ?? 0);
      out.handbrake = k.handbrake || (t?.handbrake ?? false) || (p?.handbrake ?? false);
      out.nitro = k.nitro || (t?.nitro ?? false) || (p?.nitro ?? false);
      out.horn = k.horn || (t?.horn ?? false);
      out.recover = k.recover || (t?.recover ?? false) || (p?.recover ?? false);
      return out;
    },
    dispose: () => {
      keyboard.dispose();
      touch?.dispose();
    },
  };
}
