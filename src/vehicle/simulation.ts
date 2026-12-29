import { TICK } from "../core/loop";
import type { EventQueue } from "../core/events";
import type { Physics } from "../physics/world";
import type { DriveInput, VehicleEvents } from "./types";
import type { Vehicle } from "./vehicle";

/** One tick, in the order the architecture requires. Used by the game and the tests. */
export function simulateTick(
  physics: Physics, vehicle: Vehicle, input: DriveInput, events: EventQueue<VehicleEvents>,
): void {
  vehicle.tick(input, TICK);
  physics.step();
  vehicle.postStep(input, TICK);
  events.flush();
}
