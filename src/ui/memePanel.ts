/** Developer mode (`?dev`): import clips from this device, preview them, remove them. */
import type { MemeLibrary } from "../audio/memeLibrary";
import "./memePanel.css";

export function createMemePanel<E extends string>(
  container: HTMLElement, library: MemeLibrary, events: readonly E[], fire: (event: E) => void,
) {
  const root = document.createElement("details");
  root.className = "meme-panel";
  const add = <K extends keyof HTMLElementTagNameMap>(tag: K, parent: HTMLElement, text = "") => {
    const out = document.createElement(tag);
    out.textContent = text;
    parent.append(out);
    return out;
  };
  const summary = add("summary", root, "Meme audio");
  // Or the keys after opening the panel would stay in it instead of driving.
  summary.addEventListener("click", () => summary.blur());
  const picker = add("label", root, "Event ");
  const select = add("select", picker);
  for (const event of events) add("option", select, event);
  const trigger = add("button", root, "Trigger as in game");
  trigger.type = "button";
  trigger.addEventListener("click", () => {
    trigger.blur();
    fire(select.value as E);
  });
  const chooser = add("label", root, "Import MP3 or WAV ");
  const input = add("input", chooser);
  input.type = "file";
  input.multiple = true;
  input.accept = ".mp3,.wav,audio/mpeg,audio/wav";
  const note = add("p", root, "Imported clips stay in this browser.");
  note.setAttribute("role", "status");
  const list = add("ul", root);

  const button = (parent: HTMLElement, text: string, run: () => void) => {
    const out = add("button", parent, text);
    out.type = "button";
    out.addEventListener("click", () => {
      out.blur();
      run();
    });
  };
  const show = () => {
    const clips = library.list().filter((c) => c.event === select.value);
    list.replaceChildren();
    if (!clips.length) add("li", list, "No clips: subtitles only.");
    for (const clip of clips) {
      const row = add("li", list);
      add("span", row, clip.name);
      button(row, "▶", () => {
        void library.play(clip).then((ok) => {
          if (!ok) note.textContent = `Could not play ${clip.name}.`;
        });
      });
      if (clip.id !== undefined) button(row, "Remove", () => void library.remove(clip.id!).then(show));
    }
  };
  select.addEventListener("change", show);
  root.addEventListener("toggle", show);
  input.addEventListener("change", () => {
    const files = [...(input.files ?? [])];
    input.value = "";
    void library.add(select.value, files).then((refused) => {
      note.textContent = refused.length ? `Not added: ${refused.join(", ")}` : `Added ${files.length}.`;
      show();
    });
  });
  // Typing or choosing in the panel must not drive the car.
  root.addEventListener("keydown", (e) => e.stopPropagation());
  container.append(root);
  return { dispose: () => root.remove() };
}
