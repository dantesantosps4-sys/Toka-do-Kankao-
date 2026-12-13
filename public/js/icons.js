// Ícones SVG inline (estilo traço). Seguros: conteúdo estático, sem entrada do usuário.
const P = {
  grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>', rows: '<rect x="4" y="5" width="16" height="6" rx="1.5"/><rect x="4" y="13" width="16" height="6" rx="1.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  cart: '<path d="M3 4h2.2l2.1 10.2a1.5 1.5 0 0 0 1.5 1.2h8.4a1.5 1.5 0 0 0 1.5-1.1L20.5 8H6"/><circle cx="9.5" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', close: '<path d="M6 6l12 12M18 6 6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>', minus: '<path d="M5 12h14"/>', trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a1.5 1.5 0 0 0 1.5 1.4h7a1.5 1.5 0 0 0 1.5-1.4L18 7M9 7V4.5h6V7"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>', chev: '<path d="m9 6 6 6-6 6"/>', chevd: '<path d="m6 9 6 6 6-6"/>', back: '<path d="M15 5l-7 7 7 7"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>', share: '<circle cx="6" cy="12" r="2.2"/><circle cx="17.5" cy="6" r="2.2"/><circle cx="17.5" cy="18" r="2.2"/><path d="m8 11 7.5-4M8 13l7.5 4"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16v4zM13.5 6.5l4 4"/>', pin: '<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>', insta: '<rect x="4" y="4" width="16" height="16" rx="4.5"/><circle cx="12" cy="12" r="3.6"/><circle cx="16.8" cy="7.3" r=".6" fill="currentColor"/>',
  whats: '<path d="M4 20l1.3-4.2A8 8 0 1 1 8.3 18.8L4 20z"/><path d="M9.2 8.8c.3 2.6 2.5 4.8 5.2 5.3l1.2-1.2-1.9-1-.9.7c-1-.4-1.8-1.2-2.2-2.2l.7-.9-1-1.9-1.1 1.2z" fill="currentColor" stroke="none"/>',
  box: '<path d="M4 8l8-4 8 4v8l-8 4-8-4V8zM4 8l8 4 8-4M12 12v8"/>', info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5M12 8v.1"/>',
  copy: '<rect x="8" y="8" width="11" height="11" rx="2"/><path d="M5 15V6a1.5 1.5 0 0 1 1.5-1.5H15"/>', link: '<path d="M10 14a4 4 0 0 0 5.6 0l3-3a4 4 0 0 0-5.6-5.6l-1 1M14 10a4 4 0 0 0-5.6 0l-3 3a4 4 0 0 0 5.6 5.6l1-1"/>',
  user: '<circle cx="12" cy="8.5" r="3.5"/><path d="M5 20a7 7 0 0 1 14 0"/>', up: '<path d="M12 19V5M6 11l6-6 6 6"/>', image: '<rect x="4" y="5" width="16" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4.5 17 4.5-4.5 3.5 3.5 2.5-2.5 4.5 4.5"/>',
  // categorias
  paint: '<rect x="4" y="4" width="13" height="5.5" rx="1.5"/><path d="M17 6.8h2.5V12H11v3.2M11 15.2h-.5v5h2.5v-5H11"/>',
  tile: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
  bolt: '<path d="M13 3 5 13.5h6L10 21l8-10.8h-6L13 3z"/>', bulb: '<path d="M9 17.5h6M10 20.5h4M12 3.5a5.5 5.5 0 0 0-3.2 10c.8.6 1.2 1.3 1.2 2.2v.3h4v-.3c0-.9.4-1.6 1.2-2.2A5.5 5.5 0 0 0 12 3.5z"/>',
  pipe: '<path d="M3 9h5v-3h4v3h3a3 3 0 0 1 3 3v3h3M3 15h5M12 9v3"/>', bath: '<path d="M4 12h16v2.5A4.5 4.5 0 0 1 15.500 19h-7A4.500 4.500 0 0 1 4 14.500V12zM6 12V6.500A2.500 2.500 0 0 1 8.500 4 2.500 2.500 0 0 1 11 6M7 19.500 6 21M17 19.500l1 1.500"/>',
  sink: '<path d="M4 10h16v3a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5v-3zM12 10V5.500a2 2 0 0 1 4 0M9 5h6"/>',
  tool: '<path d="m14.500 6.500 3-3 3 3-3 3M14.500 6.500 5 16l-1 4 4-1 9.500-9.500M14.500 6.500l3 3"/>', 'bolt-nut': '<path d="M8 3.500h8l4 8.500-4 8.500H8L4 12l4-8.500z"/><circle cx="12" cy="12" r="3"/>',
  door: '<path d="M6 21V4.500A1.500 1.500 0 0 1 7.500 3h9A1.500 1.500 0 0 1 18 4.500V21M4 21h16"/><circle cx="14.500" cy="12.500" r=".9" fill="currentColor"/>',
  brick: '<path d="M3 6h18v12H3zM3 10h18M3 14h18M9 6v4M15 10v4M9 14v4"/>', wood: '<path d="M4 8h16v8H4zM4 12h16M8 8v8"/>',
  helmet: '<path d="M4 16a8 8 0 0 1 16 0v1.500H4V16zM12 8V5M8 17v-3M16 17v-3M2.500 17.500h19"/>', leaf: '<path d="M5 19c0-8 5-13 14-14 0 9-5 14-13 14M5 19l6-6"/>',
  home: '<path d="M4 11 12 4l8 7v8.500H15V14H9v5.500H4V11z"/>', gear: '<circle cx="12" cy="12" r="3"/><path d="M12 3v2.500M12 18.500V21M3 12h2.500M18.500 12H21M5.600 5.600l1.800 1.800M16.600 16.600l1.800 1.800M5.600 18.400l1.800-1.800M16.600 7.400l1.800-1.800"/>',
};
export function icon(name, size = 22, cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', size); s.setAttribute('height', size);
  s.setAttribute('fill', 'none'); s.setAttribute('stroke', 'currentColor'); s.setAttribute('stroke-width', '1.8');
  s.setAttribute('stroke-linecap', 'round'); s.setAttribute('stroke-linejoin', 'round'); s.setAttribute('aria-hidden', 'true');
  if (cls) s.setAttribute('class', cls);
  s.innerHTML = P[name] || P.box;
  return s;
}
