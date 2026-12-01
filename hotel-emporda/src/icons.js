// Line icons for the room amenities (24×24, stroke = currentColor).
// Drawn for this viewer, in the spirit of the list on the hotel's room pages.
const svg = (body) => `<svg viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;

export const AMENITY_ICONS = {
  tv: svg('<rect x="2.5" y="4" width="19" height="12.5" rx="1.5"/><path d="M8 20.5h8M12 16.5v4"/><path d="M10 8.5l3.5 3.5M12.8 8.2a3 3 0 0 1 3 3"/>'),
  ac: svg('<path d="M12 2.5v19M3.8 7.25l16.4 9.5M3.8 16.75l16.4-9.5"/><path d="M9.5 3.8L12 6l2.5-2.2M9.5 20.2L12 18l2.5 2.2M4.4 10.5l3.1-.9-.7-3.2M19.6 13.5l-3.1.9.7 3.2M4.4 13.5l3.1.9-.7 3.2M19.6 10.5l-3.1-.9.7-3.2"/>'),
  toiletries: svg('<rect x="4" y="8" width="6" height="13" rx="1.5"/><path d="M5.5 8V5h3v3"/><rect x="13" y="10.5" width="7" height="10.5" rx="2"/><path d="M15 10.5V7.5h3v3M16.5 7.5V5.5h2.5"/>'),
  dryer: svg('<path d="M13 5.5a4.5 4.5 0 1 1 0 9h-2l-1.6 6.5H6.6L8 13.2A4.5 4.5 0 0 1 13 5.5z"/><circle cx="13" cy="10" r="1.6"/><path d="M2.5 7h4M2.5 10h3.5M2.5 13h2.5"/>'),
  safe: svg('<rect x="3" y="4" width="18" height="15" rx="1.5"/><path d="M5 19v2M19 19v2"/><circle cx="12" cy="11.5" r="3.2"/><path d="M12 8.3v1.2M12 13.5v1.2M8.8 11.5H10M14 11.5h1.2M18 9.5v4"/>'),
  minibar: svg('<rect x="4" y="2.5" width="14" height="19" rx="1.2"/><path d="M18 8h1.8v4H18"/><path d="M8 20v-6.5c0-1 .9-1.5.9-2.8V8.5h1.2v2.2c0 1.3.9 1.8.9 2.8V20zM13 20v-5.5c0-.8.6-1.2.6-2v-1.8h1v1.8c0 .8.6 1.2.6 2V20z"/>'),
  wifi: svg('<path d="M2.5 9a14 14 0 0 1 19 0M5.5 12.3a9.5 9.5 0 0 1 13 0M8.6 15.5a5 5 0 0 1 6.8 0"/><circle cx="12" cy="19" r="1.2"/>'),
  wakeup: svg('<path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.8 2.2H4.2z"/><path d="M10 21h4M12 3v2"/>'),
  bathtub: svg('<path d="M2.5 11.5h19v2.5a5 5 0 0 1-5 5h-9a5 5 0 0 1-5-5z"/><path d="M6.5 18.5L5.5 21M17.5 18.5l1 2.5M5 11.5V5.5A2.5 2.5 0 0 1 9.6 4.2"/><circle cx="12" cy="8" r="1"/><circle cx="15.5" cy="6.5" r="1"/><circle cx="18" cy="9" r=".9"/>'),
  radio: svg('<rect x="2.5" y="8" width="19" height="12.5" rx="1.8"/><path d="M6 8l11-5"/><circle cx="8.5" cy="14.3" r="3"/><path d="M14.5 12h4M14.5 14.5h4M14.5 17h4"/>'),
};

// Order and ids of the hotel's standard room amenities (labels live in i18n.js).
export const AMENITY_IDS = ['tv', 'ac', 'toiletries', 'dryer', 'safe', 'minibar', 'wifi', 'wakeup', 'bathtub', 'radio'];

// Which hotspot each amenity opens, when the room has it (rooms can override with `amenityLinks`).
export const AMENITY_LINKS = { tv: 'tv', ac: 'ac', toiletries: 'toiletries', dryer: 'dryer', safe: 'safe', minibar: 'minibar', wifi: 'desk', wakeup: 'wakeup', bathtub: 'bath', radio: 'radio' };
