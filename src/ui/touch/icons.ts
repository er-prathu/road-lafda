/** Original line icons, 24 x 24, drawn with the current text colour. */
const svg = (body: string) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

export const ICONS = {
  left: svg('<path d="M15 5l-7 7 7 7"/>'),
  right: svg('<path d="M9 5l7 7-7 7"/>'),
  slider: svg('<path d="M7 7l-5 5 5 5M17 7l5 5-5 5M9 12h6"/>'),
  gas: svg('<rect x="7" y="2.5" width="10" height="19" rx="3"/><path d="M10 8h4M10 12h4M10 16h4"/>'),
  brake: svg('<rect x="3" y="7" width="18" height="11" rx="3"/><path d="M8 10v5M12 10v5M16 10v5"/>'),
  reverse: svg('<path d="M12 4v15M6 13l6 6 6-6"/>'),
  nitro: svg('<path d="M13 2L5 14h6l-1 8 9-13h-6z"/>'),
  drift: svg('<path d="M7 21c-4-5 5-8 1-13M15 21c-4-5 5-8 1-13"/><path d="M6 5l3-2 2 3"/>'),
  horn: svg('<path d="M9 10l11-5v14L9 14z"/><path d="M9 10H6a2 2 0 000 4h3M7 14l1 5h3l-1-5"/>'),
  pause: svg('<path d="M9 5v14M15 5v14"/>'),
  camera: svg('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.2"/>'),
  recover: svg('<path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 3v5h5"/>'),
};
