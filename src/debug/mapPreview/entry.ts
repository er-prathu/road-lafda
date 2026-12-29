import { startMapPreview } from "./preview";

const root = document.querySelector<HTMLElement>("#app");
if (!root) throw new Error("Missing #app element");

startMapPreview(root).catch((error: unknown) => {
  console.error(error);
  const message = document.createElement("p");
  message.className = "error";
  message.textContent = `The map could not be loaded. ${error instanceof Error ? error.message : String(error)}`;
  root.replaceChildren(message);
});
