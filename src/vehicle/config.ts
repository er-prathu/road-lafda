import type { VehicleConfig } from "./types";

/** Throws with every problem found, so a bad content file fails loudly at start. */
export function checkVehicleConfig(config: VehicleConfig): VehicleConfig {
  const problems: string[] = [];
  const walk = (value: unknown, path: string) => {
    if (typeof value === "number") {
      if (!Number.isFinite(value) || value < 0) problems.push(`${path} must be a number of 0 or more`);
    } else if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) walk(child, path ? `${path}.${key}` : key);
    } else problems.push(`${path} is not a number`);
  };
  walk(config, "");
  const positive: [string, number][] = [
    ["body.mass", config.body.mass], ["wheels.radius", config.wheels.radius],
    ["suspension.spring", config.suspension.spring], ["nitro.seconds", config.nitro.seconds],
  ];
  for (const [path, value] of positive) if (!(value > 0)) problems.push(`${path} must be above 0`);
  if (config.drive.gearRatios.length === 0) problems.push("drive.gearRatios is empty");
  if (config.damage.maxPowerLoss >= 1) problems.push("damage.maxPowerLoss must be below 1");
  if (config.drift.holdMaxDeg <= config.drift.holdFadeDeg) problems.push("drift.holdMaxDeg must exceed holdFadeDeg");
  if (problems.length) throw new Error(`Vehicle config: ${problems.join("; ")}`);
  return config;
}
