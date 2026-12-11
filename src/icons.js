// Line icons drawn on a 24 × 24 grid. Used by the tabs, the content cards and the cube faces.
const paths = {
  team: 'M15 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM6 20v-2a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4v2M5 5.5a3 3 0 0 0 0 6m14-6a3 3 0 0 1 0 6M2 19v-1.5a4 4 0 0 1 3-3.8m17 5.3v-1.5a4 4 0 0 0-3-3.8',
  platform: 'm9 10 5-6 3 2-5 6zM15 3l1-1 2 2M13 12a5 5 0 0 1 2 4c0 2-1 3-3 4M3 20h18M6 16h4m-3 4v-3',
  layers: 'm12 3 10 5-10 5L2 8zm-9 10 9 5 9-5m-18 5 9 5 9-5',
  chip: 'M8 5h8a3 3 0 0 1 3 3v8a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V8a3 3 0 0 1 3-3Zm1 4h6v6H9zM8 2v3m4-3v3m4-3v3M8 19v3m4-3v3m4-3v3M2 8h3m-3 4h3m-3 4h3m14-8h3m-3 4h3m-3 4h3',
  certificate: 'M5 21V3a1 1 0 0 1 1-1h8l5 5v6m-5-11v6h5M8 7h3m-3 4h7m-7 4h3m-6 6h8M20.5 16.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM16 19v3l1.5-1 1.5 1v-3',
  cultivate: 'M12 21v-8m0 2c-4.6 0-8-2.6-8-7 4.5 0 8 2.7 8 7Zm0-3c0-4.5 3.6-7.5 8-7.5 0 4.5-3.6 7.5-8 7.5ZM6 21h12',
  network: 'M14.5 12a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM6 5a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm16 0a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM14 20a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM6 7l4 3m4 0 4-3m-6 7.5V18',
  book: 'M12 6c-2-2-5-3-9-3v15c4 0 7 1 9 3 2-2 5-3 9-3V3c-4 0-7 1-9 3v15M6 8l3 1m-3 3 3 1m6-4 3-1m-3 5 3-1',
  medal: 'm9 8-3-6h4l2 5 2-5h4l-3 6M18.5 14.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 0 1 13 0Zm-6.5-3 1 1.8 2 .3-1.5 1.4.4 2-1.9-1-1.9 1 .4-2L9 13.6l2-.3z',
  pin: 'M19 9c0 5-7 12-7 12S5 14 5 9a7 7 0 1 1 14 0Zm-4.5 0a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0Z',
  tower: 'M3 21h18m-16 0V13h4v8m2 0V8h4v13m2 0V3h3v18M4 7l4-3 3 1',
  building: 'M3 21h18M5 21V8l7-5v18m0-13 7 3v10m-11-9v1m0 3v1m8-4v1m0 3v1',
  origin: 'M12 2v4m0 12v4M2 12h4m12 0h4m-3-7-3 3m-8 8-3 3M5 5l3 3m8 8 3 3M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z',
  incentive: 'm13 2-8 12h6l-1 8 9-12h-6l1-8z',
  crystal: 'm12 2 8 5v10l-8 5-8-5V7l8-5zm-8 5 8 5 8-5m-8 5v10m0-20v6',
  drop: 'M12 2C9 7 5 11 5 15a7 7 0 0 0 14 0c0-4-4-8-7-13Zm-3 13c0 2 1.5 3.5 3.5 3.5',
  application: 'M4 12h5m5 0h6m-8-3V4m0 16v-5M6 4h-2v2m14-2h2v2M4 18v2h2m14-2v2h-2M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
  apps: 'M5 4h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm0 10h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Zm10 0h4a1 1 0 0 1 1 1v4a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z',
  board: 'M3 4h18M4 4v11h16V4M12 15v3m-4 3 4-3 4 3M10.5 9.5a2 2 0 1 1-4 0 2 2 0 0 1 4 0ZM13 8h4m-4 3h4',
  gear: 'M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z',
  globe: 'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0ZM3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3Z',
  docgear: 'M12 21H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8l4 4v4M14 3v4h4M8 8h3m-3 4h4m-4 4h2m9.5 1a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0ZM18 12.5v2m0 5v2M13.5 17h2m5 0h2',
  scope: 'M6 21h12M9 18h6m-3 0a5 5 0 0 0 4-8M10 4l4 2-3 6-4-2zM8.5 11 7 14',
  monitor: 'M4 4h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1Zm4 16h8m-4-4v4M6 10h2l1.5-3 2 6 2-5 1.5 2H18',
  leafdoc: 'M13 21H6a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h8l4 4v5M14 3v4h4M8 9h5m-5 4h3m4 8c0-3.5 2.2-6 6-6 0 3.8-2.4 6-6 6Zm0 0 3-3',
};
// Filled accents drawn on top of the outline.
const fills = {
  apps: 'M20 7a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z',
};

export const ICON_NAMES = Object.keys(paths);

export function iconPath(name) {
  return paths[name] ?? paths.layers;
}

export function iconFill(name) {
  return fills[name] ?? '';
}

export function iconHTML(name) {
  const fill = iconFill(name);
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${iconPath(name)}"/>${fill ? `<path d="${fill}" fill="currentColor" stroke="none"/>` : ''}</svg>`;
}
