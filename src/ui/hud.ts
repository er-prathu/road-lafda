export function createHud(container: HTMLElement) {
  const speed = Object.assign(document.createElement("b"), { id: "speed", textContent: "0" });
  const gear = Object.assign(document.createElement("span"), { id: "gear", textContent: "1" });
  const dial = document.createElement("div");
  dial.className = "dial";
  dial.append(speed, " km/h · gear ", gear);

  const help = document.createElement("div");
  help.className = "help";
  help.append("WASD / arrows drive · Space handbrake · hold R recover · C camera · F1 tuning · ");
  help.append(Object.assign(document.createElement("a"), { href: "./map.html", textContent: "Panvel map" }));
  container.append(dial, help);

  return {
    update(kmh: number, currentGear: number) {
      const s = String(Math.round(Math.abs(kmh)));
      const g = currentGear < 0 ? "R" : String(currentGear);
      if (speed.textContent !== s) speed.textContent = s;
      if (gear.textContent !== g) gear.textContent = g;
    },
  };
}
