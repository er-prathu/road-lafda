import type { VehicleState } from "../vehicle/types";

const make = <K extends keyof HTMLElementTagNameMap>(tag: K, props: Partial<HTMLElementTagNameMap[K]> = {}) =>
  Object.assign(document.createElement(tag), props);

export function createHud(container: HTMLElement, touch: boolean) {
  const speed = make("b", { id: "speed", textContent: "0" });
  const gear = make("span", { id: "gear", textContent: "1" });
  const nitro = make("meter", { id: "nitro", max: 1, value: 1, title: "Nitro" });
  const health = make("meter", { id: "health", max: 1, value: 1, title: "Vehicle health" });
  const status = make("div", { id: "status" });
  const dial = make("div", { className: touch ? "dial mobile" : "dial" });
  const notice = make("div", { className: "notice", hidden: true });

  if (touch) {
    const readout = make("div", { className: "readout" });
    const gearBox = make("div", { className: "gearbox" });
    gearBox.append(gear);
    const units = make("small", { textContent: "km/h" });
    readout.append(speed, units, gearBox);
    dial.append(readout, health, nitro, status);
  } else {
    dial.append(speed, " km/h · gear ", gear, nitro, status);
    const help = make("div", { className: "help" });
    help.append(
      "WASD / arrows drive · Space handbrake · Shift nitro · S or ↓ at a stop reverses · hold R reset to road · H horn · Enter race · Esc quit race · J meme sounds · B repair · C camera · M sound · F1 tuning · F2 performance · ",
      make("a", { href: "./map.html", textContent: "Panvel map" }),
    );
    container.append(help);
  }
  container.append(dial, notice);

  const text = (node: HTMLElement, value: string) => {
    if (node.textContent !== value) node.textContent = value;
  };
  const level = (meter: HTMLMeterElement, value: number) => {
    const rounded = Math.round(value * 100) / 100;
    if (meter.value !== rounded) meter.value = rounded;
  };

  return {
    update(s: VehicleState) {
      text(speed, String(Math.round(Math.abs(s.speed) * 3.6)));
      text(gear, s.gear < 0 ? "R" : String(s.gear));
      level(nitro, s.nitro);
      const d = s.damage;
      const hits = d.front + d.rear + d.left + d.right;
      level(health, 1 - hits / 8);
      text(status, s.drifting ? "DRIFT" : hits && !touch ? `Damage ${Math.round((hits / 8) * 100)}%` : "");
      notice.hidden = !s.stuck;
      if (s.stuck) text(notice, touch ? "Stuck? Hold the reset button." : "Stuck? Hold R.");
    },
  };
}
