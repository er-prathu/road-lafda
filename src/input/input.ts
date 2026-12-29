import { emptyInput, type DriveInput } from "../vehicle/types";
import { createGamepad } from "./gamepad";
import { createKeyboard } from "./keyboard";

/** Merges every device into one DriveInput. A pressed key wins over a resting stick. */
export function createInput(actions: { camera(): void; panel(): void }) {
  const keyboard = createKeyboard(actions);
  const gamepad = createGamepad(actions);
  const out = emptyInput();
  return {
    read(): DriveInput {
      const k = keyboard.read();
      const p = gamepad.read();
      out.steer = k.steer || (p?.steer ?? 0);
      out.throttle = Math.max(k.throttle, p?.throttle ?? 0);
      out.brake = Math.max(k.brake, p?.brake ?? 0);
      out.handbrake = k.handbrake || (p?.handbrake ?? false);
      out.nitro = k.nitro || (p?.nitro ?? false);
      out.horn = k.horn;
      out.recover = k.recover || (p?.recover ?? false);
      return out;
    },
    dispose: () => keyboard.dispose(),
  };
}
