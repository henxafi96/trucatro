/**
 * Desenhos dos naipes espanhóis em SVG. Cada naipe ocupa uma caixa de ~100 de altura,
 * centrada em (0, 0). Use `naipe(n, x, y, escala)` para posicionar.
 */

export type Naipe = 'espadas' | 'paus' | 'copas' | 'ouros';

/** Degradês usados pelos naipes (vão uma vez no <defs> de cada carta). */
export const DEFS_NAIPES = `
<radialGradient id="gOuro" cx="0.38" cy="0.35" r="0.75">
  <stop offset="0" stop-color="#fff3b8"/><stop offset="0.45" stop-color="#eec23a"/><stop offset="1" stop-color="#a8740c"/>
</radialGradient>
<linearGradient id="gOuroLiso" x1="0" y1="0" x2="1" y2="1">
  <stop offset="0" stop-color="#ffe58a"/><stop offset="0.5" stop-color="#e2ad22"/><stop offset="1" stop-color="#9c6a0a"/>
</linearGradient>
<linearGradient id="gCopa" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#6e1515"/><stop offset="0.35" stop-color="#d0473f"/><stop offset="0.6" stop-color="#b3302c"/><stop offset="1" stop-color="#5e1010"/>
</linearGradient>
<linearGradient id="gAco" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#6f86a6"/><stop offset="0.45" stop-color="#eef4fb"/><stop offset="0.55" stop-color="#c9d6e6"/><stop offset="1" stop-color="#4d6688"/>
</linearGradient>
<linearGradient id="gBasto" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#2d4f1f"/><stop offset="0.4" stop-color="#6c9a43"/><stop offset="0.65" stop-color="#4f7a2f"/><stop offset="1" stop-color="#223d17"/>
</linearGradient>
<linearGradient id="gCabo" x1="0" y1="0" x2="1" y2="0">
  <stop offset="0" stop-color="#4a2a14"/><stop offset="0.5" stop-color="#8a5a2e"/><stop offset="1" stop-color="#3b2010"/>
</linearGradient>
`;

const OURO_ESCURO = '#8a5a08';

function ouro(): string {
  let raios = '';
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    const b = a + Math.PI / 16;
    const c = a - Math.PI / 16;
    const p = (r: number, ang: number) => `${(Math.cos(ang) * r).toFixed(2)},${(Math.sin(ang) * r).toFixed(2)}`;
    raios += `<polygon points="${p(31, a)} ${p(15, b)} ${p(15, c)}" fill="${i % 2 ? '#c48a12' : OURO_ESCURO}"/>`;
  }
  let pontos = '';
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2;
    pontos += `<circle cx="${(Math.cos(a) * 39.5).toFixed(2)}" cy="${(Math.sin(a) * 39.5).toFixed(2)}" r="1.7" fill="${OURO_ESCURO}"/>`;
  }
  return `
  <circle r="47" fill="#000" opacity="0.18" cy="3"/>
  <circle r="46" fill="${OURO_ESCURO}"/>
  <circle r="43.5" fill="url(#gOuro)"/>
  ${pontos}
  <circle r="34.5" fill="none" stroke="${OURO_ESCURO}" stroke-width="2.6"/>
  ${raios}
  <circle r="14" fill="url(#gOuro)" stroke="${OURO_ESCURO}" stroke-width="2.6"/>
  <circle r="7" fill="none" stroke="${OURO_ESCURO}" stroke-width="1.6"/>
  <circle r="2.6" fill="${OURO_ESCURO}"/>
  <ellipse cx="-16" cy="-20" rx="15" ry="6" fill="#fff" opacity="0.35" transform="rotate(-35 -16 -20)"/>`;
}

function copa(): string {
  return `
  <ellipse cx="0" cy="49" rx="27" ry="5" fill="#000" opacity="0.18"/>
  <path d="M-27,46 C-22,34 -9,31 -4,26 L4,26 C9,31 22,34 27,46 Z" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <ellipse cx="0" cy="46" rx="27" ry="4.5" fill="#c48a12" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <rect x="-4.5" y="4" width="9" height="24" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="1.8"/>
  <ellipse cx="0" cy="15" rx="10" ry="5" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="1.8"/>
  <path d="M-37,-42 C-37,-12 -22,6 0,7 C22,6 37,-12 37,-42 Z" fill="url(#gCopa)" stroke="#4a0c0c" stroke-width="2.2"/>
  <path d="M-34,-24 C-20,-16 20,-16 34,-24" fill="none" stroke="#e8b923" stroke-width="4"/>
  <path d="M-34,-24 C-20,-16 20,-16 34,-24" fill="none" stroke="${OURO_ESCURO}" stroke-width="1" stroke-dasharray="2 3"/>
  <circle cx="0" cy="-18.5" r="4.2" fill="#2c6fb0" stroke="#e8b923" stroke-width="1.6"/>
  <circle cx="-18" cy="-20.5" r="3" fill="#3f8a3a" stroke="#e8b923" stroke-width="1.3"/>
  <circle cx="18" cy="-20.5" r="3" fill="#3f8a3a" stroke="#e8b923" stroke-width="1.3"/>
  <path d="M-22,-8 C-16,0 -8,3 0,4" fill="none" stroke="#fff" stroke-width="3" opacity="0.25" stroke-linecap="round"/>
  <ellipse cx="0" cy="-42" rx="39" ry="7.5" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <ellipse cx="0" cy="-42" rx="32" ry="4.5" fill="#4a0c0c"/>
  <ellipse cx="-8" cy="-43" rx="12" ry="1.6" fill="#a8302c" opacity="0.8"/>`;
}

function espada(): string {
  return `
  <path d="M0,-58 L8,-46 L8,21 L-8,21 L-8,-46 Z" fill="url(#gAco)" stroke="#1f3d5e" stroke-width="2"/>
  <path d="M0,-50 L0,18" stroke="#4d6688" stroke-width="2.2"/>
  <path d="M-3.5,-42 L-3.5,16" stroke="#fff" stroke-width="1.4" opacity="0.6"/>
  <path d="M-27,26 C-33,30 -35,38 -29,42" fill="none" stroke="${OURO_ESCURO}" stroke-width="6" stroke-linecap="round"/>
  <path d="M27,26 C33,30 35,38 29,42" fill="none" stroke="${OURO_ESCURO}" stroke-width="6" stroke-linecap="round"/>
  <path d="M-27,26 C-33,30 -35,38 -29,42" fill="none" stroke="#e8b923" stroke-width="3.4" stroke-linecap="round"/>
  <path d="M27,26 C33,30 35,38 29,42" fill="none" stroke="#e8b923" stroke-width="3.4" stroke-linecap="round"/>
  <rect x="-29" y="20" width="58" height="9" rx="4.5" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <circle cx="-30" cy="24.5" r="5.5" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <circle cx="30" cy="24.5" r="5.5" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <circle cx="0" cy="24.5" r="4.5" fill="#2c5478" stroke="#e8b923" stroke-width="1.6"/>
  <rect x="-5.5" y="29" width="11" height="19" rx="2" fill="url(#gCabo)" stroke="#2b1608" stroke-width="1.6"/>
  <path d="M-5.5,33 L5.5,30 M-5.5,38 L5.5,35 M-5.5,43 L5.5,40 M-5.5,48 L5.5,45" stroke="#2b1608" stroke-width="1.2"/>
  <circle cx="0" cy="53" r="7" fill="url(#gOuroLiso)" stroke="${OURO_ESCURO}" stroke-width="2"/>
  <circle cx="-2" cy="51" r="2" fill="#fff" opacity="0.6"/>`;
}

function basto(): string {
  return `
  <path d="M-7,54 C-9,24 -13,-16 -16,-42 C-17,-56 17,-56 16,-42 C13,-16 9,24 7,54 Z" fill="url(#gBasto)" stroke="#1b2f12" stroke-width="2.2"/>
  <path d="M-4,46 C-6,20 -9,-12 -10,-40" fill="none" stroke="#a6cf7a" stroke-width="2" opacity="0.55"/>
  <path d="M5,40 C6,10 9,-16 10,-34" fill="none" stroke="#1b2f12" stroke-width="1.4" opacity="0.6"/>
  <path d="M-12,-6 L-21,-14 L-17,-19 L-9,-12 Z" fill="url(#gBasto)" stroke="#1b2f12" stroke-width="1.8"/>
  <ellipse cx="-19.5" cy="-16.5" rx="3.4" ry="2.4" fill="#d9c08a" stroke="#1b2f12" stroke-width="1.2" transform="rotate(-50 -19.5 -16.5)"/>
  <path d="M10,12 L19,6 L22,11 L12,18 Z" fill="url(#gBasto)" stroke="#1b2f12" stroke-width="1.8"/>
  <ellipse cx="20.5" cy="8.5" rx="3.2" ry="2.3" fill="#d9c08a" stroke="#1b2f12" stroke-width="1.2" transform="rotate(-35 20.5 8.5)"/>
  <ellipse cx="-8.5" cy="30" rx="3.5" ry="2.2" fill="#1b2f12" opacity="0.7"/>
  <ellipse cx="6" cy="-24" rx="3" ry="2" fill="#1b2f12" opacity="0.7"/>
  <ellipse cx="0" cy="-47" rx="15.5" ry="5" fill="#d9c08a" stroke="#1b2f12" stroke-width="1.8"/>
  <ellipse cx="0" cy="-47" rx="8" ry="2.2" fill="none" stroke="#a88a52" stroke-width="1.2"/>
  <path d="M-14,-44 C-26,-56 -34,-52 -36,-44 C-28,-42 -20,-42 -14,-44 Z" fill="#5e9a3a" stroke="#1b2f12" stroke-width="1.4"/>
  <path d="M14,-42 C24,-56 34,-56 37,-50 C30,-44 22,-42 14,-42 Z" fill="#5e9a3a" stroke="#1b2f12" stroke-width="1.4"/>
  <ellipse cx="0" cy="54" rx="7" ry="2.4" fill="#d9c08a" stroke="#1b2f12" stroke-width="1.4"/>`;
}

const DESENHO: Record<Naipe, () => string> = { ouros: ouro, copas: copa, espadas: espada, paus: basto };

/** Um naipe posicionado. `angulo` em graus. */
export function naipe(n: Naipe, x: number, y: number, escala: number, angulo = 0): string {
  return `<g transform="translate(${x.toFixed(2)} ${y.toFixed(2)}) rotate(${angulo}) scale(${escala.toFixed(3)})">${DESENHO[n]()}</g>`;
}

export const COR_NAIPE: Record<Naipe, string> = { espadas: '#2c5478', paus: '#3f6b3a', copas: '#9b2a2a', ouros: '#b8860b' };
