// Ikone kao SVG stringovi (stroke = currentColor, stil u .icon)

const s = (paths, extra = "") => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" ${extra}>${paths}</svg>`;

export const icon = {
  search: s('<circle cx="11" cy="11" r="6.5"/><path d="m20 20-4.2-4.2"/>'),
  user: s('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c1.2-3.6 4-5.5 7.5-5.5s6.3 1.9 7.5 5.5"/>'),
  bag: s('<path d="M5.5 8.5h13l-1.1 11.5H6.6z"/><path d="M9 8.5V7a3 3 0 0 1 6 0v1.5"/>'),
  menu: s('<path d="M4 9h16M4 15h16"/>'),
  close: s('<path d="M6 6l12 12M18 6 6 18"/>'),
  plus: s('<path d="M12 5v14M5 12h14"/>'),
  minus: s('<path d="M5 12h14"/>'),
  arrow: s('<path d="M5 12h14M13 6l6 6-6 6"/>'),
  chevron: s('<path d="m6 9 6 6 6-6"/>'),
  star: '<svg class="icon icon--fill" viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.8l-5.2 2.8 1-5.8-4.3-4.1 5.9-.8z"/></svg>',
  wave: s('<path d="M3 13c2.2 0 2.2-2 4.5-2s2.3 2 4.5 2 2.2-2 4.5-2 2.3 2 4.5 2"/>'),
  instagram: s('<rect x="4" y="4" width="16" height="16" rx="5"/><circle cx="12" cy="12" r="3.6"/><circle cx="17" cy="7" r=".6" fill="currentColor"/>'),
  facebook: s('<path d="M14 8.5h2.5V5H14c-2.2 0-3.5 1.4-3.5 3.6V11H8v3.4h2.5V20H14v-5.6h2.4l.6-3.4h-3V9.3c0-.5.3-.8 1-.8z"/>'),
  tiktok: s('<path d="M14 4v10.5a3.5 3.5 0 1 1-3-3.46"/><path d="M14 4c.4 2.4 2 4 4.5 4.2"/>'),
};
