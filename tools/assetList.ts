/** What each GLB must satisfy. */
import hatchback from "../content/vehicles/hatchback.json" with { type: "json" };
import type { Rules } from "./assetRules.ts";

const { wheels } = hatchback;
const x = wheels.track / 2, z = wheels.wheelbase / 2, y = wheels.radius;

export const ASSETS: Record<string, Rules> = {
  "veh-hatchback": {
    base: "VEH_Hatchback", budget: [35_000, 12_000, 3_000], materials: 8, collision: true,
    wheels: { WheelFL: [-x, y, -z], WheelFR: [x, y, -z], WheelRL: [-x, y, z], WheelRR: [x, y, z] },
  },
  "veh-rickshaw": {
    base: "VEH_Rickshaw", budget: [10_000, 3_500, 700], materials: 9, collision: true,
    wheels: { WheelF: [0, 0.2, -1], WheelRL: [-0.575, 0.2, 0.95], WheelRR: [0.575, 0.2, 0.95] },
  },
  "veh-tempo": {
    base: "VEH_Tempo", budget: [8_000, 3_000, 700], materials: 9, collision: true,
    wheels: {
      WheelFL: [-0.66, 0.26, -1.15], WheelFR: [0.66, 0.26, -1.15], WheelRL: [-0.66, 0.26, 0.95], WheelRR: [0.66, 0.26, 0.95],
    },
  },
  "env-vadapav": { base: "ENV_VadaPavStall_A", budget: [12_000, 1_500, 300], materials: 8, collision: true },
  "env-props": { base: "", budget: [2_500, 900, 300], materials: 5 },
  "env-person": { base: "", budget: [1_500, 700, 350], materials: 1 },
  "veh-traffic": { base: "", budget: [3_500, 1_800, 700], materials: 8 },
  "bld-kit": { base: "", budget: [2_500, 1_200, 500], materials: 10 },
};
