/**
 * Monta o SVG da frente de cada carta (200 × 290). Os números dos cantos, a força,
 * o selo da marca e o nome da figura continuam sendo desenhados pelo jogo por cima.
 */
import { COR_NAIPE, DEFS_NAIPES, type Naipe, naipe } from './naipes';
import { figura } from './figuras';

export const LARG = 200;
export const ALT = 290;
const CX = 100;
const CY = 145;

/** As 4 cartas mais fortes. */
export function ehManilha(n: number, s: Naipe): boolean {
  return (n === 1 && (s === 'espadas' || s === 'paus')) || (n === 7 && (s === 'espadas' || s === 'ouros'));
}

const POSICOES: Record<number, [number, number][]> = {
  2: [[0, -1], [0, 1]],
  3: [[0, -1], [0, 0], [0, 1]],
  4: [[-1, -1], [1, -1], [-1, 1], [1, 1]],
  5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]],
  6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]],
  7: [[-1, -1], [1, -1], [0, -0.5], [-1, 0], [1, 0], [-1, 1], [1, 1]],
};

/** Galho de louro ao longo de um arco (graus, 0 = direita, sentido horário). */
function louro(raio: number, de: number, ate: number, cor: string, folhas = 9, cy = CY): string {
  let s = `<path d="${arco(raio, de, ate, cy)}" fill="none" stroke="${cor}" stroke-width="1.6"/>`;
  for (let i = 0; i < folhas; i++) {
    const t = (i + 0.5) / folhas;
    const ang = ((de + (ate - de) * t) * Math.PI) / 180;
    const x = CX + Math.cos(ang) * raio;
    const y = cy + Math.sin(ang) * raio;
    const giro = (ang * 180) / Math.PI + (ate > de ? 90 : -90);
    for (const lado of [-1, 1]) {
      s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="7" ry="2.8" fill="${cor}" transform="rotate(${(giro + lado * 35).toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)}) translate(${lado * 5} 0)"/>`;
    }
  }
  return s;
}

function arco(r: number, de: number, ate: number, cy = CY): string {
  const p = (a: number) => `${(CX + Math.cos((a * Math.PI) / 180) * r).toFixed(1)},${(cy + Math.sin((a * Math.PI) / 180) * r).toFixed(1)}`;
  const grande = Math.abs(ate - de) > 180 ? 1 : 0;
  return `M${p(de)} A${r},${r} 0 ${grande} ${ate > de ? 1 : 0} ${p(ate)}`;
}

/** Raios de sol atrás do desenho principal (manilhas). */
function solDeFundo(cor: string, cy = CY): string {
  let s = '';
  const n = 28;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    const b = a + Math.PI / n;
    const r = 190;
    s += `<polygon points="${CX},${cy} ${(CX + Math.cos(a) * r).toFixed(1)},${(cy + Math.sin(a) * r).toFixed(1)} ${(CX + Math.cos(b) * r).toFixed(1)},${(cy + Math.sin(b) * r).toFixed(1)}" fill="${i % 2 ? '#e8b923' : cor}" opacity="${i % 2 ? 0.16 : 0.1}"/>`;
  }
  return `<g clip-path="url(#dentro)">${s}</g>`;
}

/** Arabesco dourado de canto. `sx`, `sy` = ±1 dizem para que lado ele abre. */
function arabesco(x: number, y: number, sx: number, sy: number): string {
  return `<g transform="translate(${x} ${y}) scale(${sx} ${sy})" fill="none" stroke="#c9a227" stroke-width="2.2" stroke-linecap="round">
    <path d="M0,26 C0,10 10,0 26,0"/>
    <path d="M6,26 C8,16 16,8 26,6" stroke-width="1.2"/>
    <circle cx="5" cy="5" r="3" fill="#c9a227" stroke="none"/>
    <path d="M26,0 C32,0 34,6 30,8 C27,9 25,6 27,4"/>
    <path d="M0,26 C0,32 6,34 8,30 C9,27 6,25 4,27"/>
  </g>`;
}

/** Fita vermelha enrolada (espadão e pauzão). */
function fita(y: number, larg: number): string {
  return `
  <path d="M${CX - larg / 2 - 16},${y + 4} L${CX - larg / 2 + 2},${y - 2} L${CX - larg / 2 + 2},${y + 16} L${CX - larg / 2 - 16},${y + 22} L${CX - larg / 2 - 9},${y + 13} Z" fill="#6b1a1a"/>
  <path d="M${CX + larg / 2 + 16},${y + 4} L${CX + larg / 2 - 2},${y - 2} L${CX + larg / 2 - 2},${y + 16} L${CX + larg / 2 + 16},${y + 22} L${CX + larg / 2 + 9},${y + 13} Z" fill="#6b1a1a"/>
  <path d="M${CX - larg / 2},${y - 4} Q${CX},${y + 6} ${CX + larg / 2},${y - 4} L${CX + larg / 2},${y + 14} Q${CX},${y + 24} ${CX - larg / 2},${y + 14} Z" fill="#9b2a2a" stroke="#5e1010" stroke-width="1.5"/>
  <path d="M${CX - larg / 2 + 4},${y} Q${CX},${y + 10} ${CX + larg / 2 - 4},${y}" fill="none" stroke="#e8b923" stroke-width="1.2" stroke-dasharray="3 3"/>
  <path d="M${CX - larg / 2 + 4},${y + 10} Q${CX},${y + 20} ${CX + larg / 2 - 4},${y + 10}" fill="none" stroke="#e8b923" stroke-width="1.2" stroke-dasharray="3 3"/>`;
}

function miolo(n: number, s: Naipe): string {
  const cor = COR_NAIPE[s];
  const manilha = ehManilha(n, s);
  let arte = '';
  if (n >= 10) return figura(s, n);
  if (n === 1) {
    if (s === 'espadas') {
      arte += solDeFundo(cor);
      arte += louro(72, 120, 245, '#3f6b3a', 8) + louro(72, 60, -65, '#3f6b3a', 8);
      arte += naipe('espadas', CX, CY + 2, 2.05);
      arte += fita(CY + 6, 96);
    } else if (s === 'paus') {
      arte += solDeFundo(cor);
      arte += louro(72, 120, 245, '#8a6408', 8) + louro(72, 60, -65, '#8a6408', 8);
      arte += naipe('paus', CX, CY + 8, 1.82);
      arte += fita(CY + 16, 80);
    } else {
      // Ás comum: o naipe grande dentro de uma coroa de louro.
      arte += `<circle cx="${CX}" cy="${CY}" r="64" fill="${cor}" opacity="0.07"/>`;
      arte += louro(66, 105, 250, cor, 8) + louro(66, 75, -70, cor, 8);
      arte += naipe(s, CX, CY, 1.12);
    }
  } else {
    if (manilha) arte += solDeFundo(cor);
    const escala = n <= 3 ? 0.56 : 0.44;
    for (const [px, py] of POSICOES[n]!) arte += naipe(s, CX + px * 35, CY + py * 76, escala);
  }
  return arte;
}

/** SVG completo da frente da carta. */
export function svgCarta(n: number, s: Naipe, largura = LARG * 2): string {
  const cor = COR_NAIPE[s];
  const manilha = ehManilha(n, s);
  const molduras = manilha
    ? `<rect x="2.5" y="2.5" width="195" height="285" rx="15" fill="none" stroke="${cor}" stroke-width="5"/>
       <rect x="10" y="10" width="180" height="270" rx="10" fill="none" stroke="#c9a227" stroke-width="2.4"/>
       <rect x="14" y="14" width="172" height="262" rx="8" fill="none" stroke="${cor}" stroke-width="1" opacity="0.6"/>
       ${arabesco(16, 266, 1, -1)}${arabesco(184, 24, -1, 1)}`
    : `<rect x="1" y="1" width="198" height="288" rx="16" fill="none" stroke="#cdb98a" stroke-width="2"/>
       <rect x="10" y="10" width="180" height="270" rx="10" fill="none" stroke="${cor}" stroke-width="1.6" opacity="0.55"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${LARG} ${ALT}" width="${largura}" height="${Math.round((largura * ALT) / LARG)}">
<defs>
${DEFS_NAIPES}
<radialGradient id="gPapel" cx="0.5" cy="0.45" r="0.75">
  <stop offset="0" stop-color="#fcf6e6"/><stop offset="0.7" stop-color="#f3e7c9"/><stop offset="1" stop-color="#e4d2a6"/>
</radialGradient>
<clipPath id="dentro"><rect x="10" y="10" width="180" height="270" rx="10"/></clipPath>
</defs>
<rect x="0" y="0" width="${LARG}" height="${ALT}" rx="16" fill="url(#gPapel)"/>
${miolo(n, s)}
${molduras}
</svg>`;
}
