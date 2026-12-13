/**
 * Figuras gaúchas: sota = peão, cavalo = gaúcho montado, rei = estancieiro.
 * Cada uma segura o objeto do seu naipe. Desenho num painel em arco no meio da carta.
 */
import { COR_NAIPE, type Naipe, naipe } from './naipes';

const PELE = '#dcab80';
const PELE_SOMBRA = '#b9855c';
const CONTORNO = '#4a2a14';

function escurecer(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v * (1 - k))));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}
function clarear(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

interface Estilo {
  chapeu: string;
  faixa: string;
  poncho: string;
  lenco: string;
  bigode: 'nenhum' | 'escuro' | 'branco';
  barba: boolean;
  barbicacho: boolean;
  ouro: boolean;
}

/** Painel em arco com o céu do pampa ao fundo. */
const PAINEL = 'M30,232 L30,112 C30,78 62,58 100,58 C138,58 170,78 170,112 L170,232 Z';

function fundo(cor: string): string {
  return `
  <defs>
    <clipPath id="painel"><path d="${PAINEL}"/></clipPath>
    <linearGradient id="gCeu" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fbeec8"/><stop offset="0.6" stop-color="#f6cf8e"/><stop offset="1" stop-color="#eea866"/>
    </linearGradient>
  </defs>
  <path d="${PAINEL}" fill="url(#gCeu)"/>
  <g clip-path="url(#painel)">
    <circle cx="138" cy="176" r="22" fill="#fff4cf" opacity="0.8"/>
    <path d="M30,186 C60,174 90,182 120,176 C140,172 158,178 170,174 L170,232 L30,232 Z" fill="${clarear(cor, 0.55)}" opacity="0.6"/>
    <path d="M30,200 C70,190 110,198 170,188 L170,232 L30,232 Z" fill="${clarear(cor, 0.35)}" opacity="0.55"/>`;
}

function fecharFundo(cor: string): string {
  return `</g>
  <path d="${PAINEL}" fill="none" stroke="${cor}" stroke-width="2.4"/>
  <path d="M34,232 L34,113 C34,82 64,62 100,62 C136,62 166,82 166,113 L166,232" fill="none" stroke="#c9a227" stroke-width="1"/>`;
}

/** Cavalo crioulo de perfil, à esquerda do cavaleiro. */
function cavalo(): string {
  const pelo = '#8a5530';
  const escuro = '#2b1608';
  return `
  <path d="M86,232 C88,200 90,170 86,146 C84,130 80,118 74,110 L76,96 L69,105 L63,94 L60,108 C52,118 44,132 38,146 C34,154 34,162 40,166 C46,170 54,168 60,164 C64,176 64,206 60,232 Z" fill="${pelo}" stroke="${CONTORNO}" stroke-width="1.8"/>
  <path d="M74,110 C84,118 92,136 94,160 C96,190 94,214 96,232 L86,232 C88,200 90,170 86,146 C84,130 80,118 74,110 Z" fill="${escuro}"/>
  <path d="M63,96 C70,100 74,106 74,110" fill="none" stroke="${escuro}" stroke-width="5" stroke-linecap="round"/>
  <path d="M48,150 C52,156 58,160 62,162" fill="none" stroke="#6b3a1e" stroke-width="1.5"/>
  <circle cx="58" cy="124" r="3.2" fill="${escuro}"/><circle cx="57" cy="123" r="1" fill="#fff"/>
  <ellipse cx="41" cy="157" rx="2.6" ry="1.8" fill="${escuro}"/>
  <path d="M40,150 L58,144 L72,118 M58,144 L62,164" fill="none" stroke="#3b2010" stroke-width="2.4"/>
  <path d="M58,144 L60,150" stroke="#9b2a2a" stroke-width="4" stroke-linecap="round"/>
  <path d="M62,110 C60,116 56,118 52,120" fill="none" stroke="#3b2010" stroke-width="2"/>`;
}

function pessoa(e: Estilo, s: Naipe, dx: number): string {
  const cor = COR_NAIPE[s];
  const x = (v: number) => (v + dx).toFixed(1);
  const pescoco = `<rect x="${x(92)}" y="168" width="16" height="22" fill="${PELE_SOMBRA}"/>`;
  const ponchoBase = `M${x(36)},232 C${x(38)},204 ${x(58)},190 ${x(100)},187 C${x(142)},190 ${x(162)},204 ${x(164)},232 Z`;
  const poncho = `
  <path d="${ponchoBase}" fill="${e.poncho}" stroke="${escurecer(e.poncho, 0.45)}" stroke-width="1.8"/>
  <path d="M${x(44)},218 C${x(60)},204 ${x(140)},204 ${x(156)},218" fill="none" stroke="${clarear(e.poncho, 0.35)}" stroke-width="5"/>
  <path d="M${x(40)},228 C${x(60)},214 ${x(140)},214 ${x(160)},228" fill="none" stroke="${escurecer(e.poncho, 0.3)}" stroke-width="3"/>
  <path d="M${x(70)},196 C${x(76)},210 ${x(78)},222 ${x(78)},232 M${x(130)},196 C${x(124)},210 ${x(122)},222 ${x(122)},232" fill="none" stroke="${escurecer(e.poncho, 0.35)}" stroke-width="1.4" opacity="0.7"/>
  ${e.ouro ? `<path d="${ponchoBase}" fill="none" stroke="#e8b923" stroke-width="2.5"/><path d="M${x(44)},218 C${x(60)},204 ${x(140)},204 ${x(156)},218" fill="none" stroke="#e8b923" stroke-width="1.5"/>` : ''}`;
  const lenco = `
  <path d="M${x(82)},185 L${x(118)},185 L${x(100)},207 Z" fill="${e.lenco}" stroke="${escurecer(e.lenco, 0.4)}" stroke-width="1.4"/>
  <path d="M${x(96)},190 L${x(90)},204 L${x(97)},201 Z M${x(104)},190 L${x(110)},204 L${x(103)},201 Z" fill="${e.lenco}" stroke="${escurecer(e.lenco, 0.4)}" stroke-width="1"/>
  <circle cx="${x(100)}" cy="189" r="4.2" fill="${e.lenco}" stroke="${escurecer(e.lenco, 0.4)}" stroke-width="1.2"/>`;
  const orelhas = `
  <ellipse cx="${x(81.5)}" cy="154" rx="4" ry="6.5" fill="${PELE}" stroke="${CONTORNO}" stroke-width="1.2"/>
  <ellipse cx="${x(118.5)}" cy="154" rx="4" ry="6.5" fill="${PELE}" stroke="${CONTORNO}" stroke-width="1.2"/>`;
  const cabelo = e.bigode === 'branco' ? '#d8d2c4' : '#2b1a10';
  const rosto = `
  <ellipse cx="${x(100)}" cy="152" rx="18.5" ry="21.5" fill="${PELE}" stroke="${CONTORNO}" stroke-width="1.4"/>
  <path d="M${x(82)},140 L${x(82)},158 L${x(86)},158 L${x(86)},140 Z M${x(114)},140 L${x(114)},158 L${x(118)},158 L${x(118)},140 Z" fill="${cabelo}"/>
  <ellipse cx="${x(91)}" cy="160" rx="4" ry="2.4" fill="#d9776a" opacity="0.35"/>
  <ellipse cx="${x(109)}" cy="160" rx="4" ry="2.4" fill="#d9776a" opacity="0.35"/>
  <ellipse cx="${x(93)}" cy="150" rx="2.3" ry="2.7" fill="#2b1d12"/>
  <ellipse cx="${x(107)}" cy="150" rx="2.3" ry="2.7" fill="#2b1d12"/>
  <circle cx="${x(93.7)}" cy="149" r="0.8" fill="#fff"/><circle cx="${x(107.7)}" cy="149" r="0.8" fill="#fff"/>
  <path d="M${x(87.5)},144.5 Q${x(93)},141 ${x(97.5)},144" fill="none" stroke="${cabelo === '#d8d2c4' ? '#8a8070' : '#2b1a10'}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M${x(102.5)},144 Q${x(107)},141 ${x(112.5)},144.5" fill="none" stroke="${cabelo === '#d8d2c4' ? '#8a8070' : '#2b1a10'}" stroke-width="2.2" stroke-linecap="round"/>
  <path d="M${x(100)},150 Q${x(104)},158 ${x(99)},160" fill="none" stroke="#8a5a3a" stroke-width="1.6" stroke-linecap="round"/>
  <path d="M${x(94.5)},167 Q${x(100)},170 ${x(105.5)},167" fill="none" stroke="#7a3328" stroke-width="1.6" stroke-linecap="round"/>`;
  const barba = e.barba
    ? `<path d="M${x(82.5)},156 C${x(83)},176 ${x(92)},186 ${x(100)},186 C${x(108)},186 ${x(117)},176 ${x(117.5)},156 C${x(114)},168 ${x(108)},172 ${x(100)},172 C${x(92)},172 ${x(86)},168 ${x(82.5)},156 Z" fill="#e6e0d2" stroke="#9a9080" stroke-width="1.2"/>`
    : '';
  const bigode =
    e.bigode === 'nenhum'
      ? ''
      : `<path d="M${x(86)},166 C${x(90)},159 ${x(97)},160 ${x(100)},162.5 C${x(103)},160 ${x(110)},159 ${x(114)},166 C${x(109)},167.5 ${x(104)},166 ${x(100)},165 C${x(96)},166 ${x(91)},167.5 ${x(86)},166 Z" fill="${e.bigode === 'branco' ? '#ece6da' : '#2b1a10'}" stroke="${e.bigode === 'branco' ? '#9a9080' : '#1a0f08'}" stroke-width="1"/>`;
  const escuroChapeu = escurecer(e.chapeu, 0.45);
  const chapeu = `
  <path d="M${x(79)},135 C${x(78)},116 ${x(86)},106 ${x(100)},106 C${x(114)},106 ${x(122)},116 ${x(121)},135 Z" fill="${e.chapeu}" stroke="${escuroChapeu}" stroke-width="1.6"/>
  <path d="M${x(90)},109 Q${x(100)},116 ${x(110)},109" fill="none" stroke="${escuroChapeu}" stroke-width="1.6"/>
  <path d="M${x(79.6)},126 L${x(120.4)},126 L${x(121)},134 L${x(79)},134 Z" fill="${e.faixa}"/>
  ${e.ouro ? `<circle cx="${x(112)}" cy="130" r="3" fill="#ffe58a" stroke="#8a5a08" stroke-width="1"/>` : ''}
  <ellipse cx="${x(100)}" cy="135" rx="42" ry="8.5" fill="${e.chapeu}" stroke="${escuroChapeu}" stroke-width="1.6"/>
  <path d="M${x(64)},133 Q${x(100)},128 ${x(136)},133" fill="none" stroke="${clarear(e.chapeu, 0.25)}" stroke-width="1.4" opacity="0.8"/>`;
  const barbicacho = e.barbicacho ? `<path d="M${x(83)},140 C${x(82)},164 ${x(90)},180 ${x(100)},181 C${x(110)},180 ${x(118)},164 ${x(117)},140" fill="none" stroke="#3b2010" stroke-width="1.3"/>` : '';
  const medalha = e.ouro
    ? `<path d="M${x(88)},196 Q${x(100)},214 ${x(112)},196" fill="none" stroke="#e8b923" stroke-width="1.6" stroke-dasharray="2 1.5"/><circle cx="${x(100)}" cy="212" r="6" fill="#ffe58a" stroke="#8a5a08" stroke-width="1.5"/><circle cx="${x(100)}" cy="212" r="2.4" fill="${cor}"/>`
    : '';
  // Mão e objeto do naipe, no ombro direito.
  const objetos: Record<Naipe, string> = {
    espadas: naipe('espadas', 140 + dx, 166, 0.6, 8),
    paus: naipe('paus', 141 + dx, 168, 0.6, 10),
    copas: naipe('copas', 141 + dx, 183, 0.4),
    ouros: naipe('ouros', 142 + dx, 186, 0.38),
  };
  const maoY = s === 'espadas' || s === 'paus' ? 196 : 204;
  const mao = `<ellipse cx="${(140 + dx).toFixed(1)}" cy="${maoY}" rx="7.5" ry="6" fill="${PELE}" stroke="${CONTORNO}" stroke-width="1.3"/>
    <path d="M${(134 + dx).toFixed(1)},${maoY - 2} L${(146 + dx).toFixed(1)},${maoY - 2}" stroke="${CONTORNO}" stroke-width="0.9" opacity="0.6"/>`;
  const manga = `<path d="M${(128 + dx).toFixed(1)},232 C${(128 + dx).toFixed(1)},218 ${(132 + dx).toFixed(1)},${maoY + 8} ${(140 + dx).toFixed(1)},${maoY + 4} C${(150 + dx).toFixed(1)},${maoY + 8} ${(154 + dx).toFixed(1)},220 ${(156 + dx).toFixed(1)},232 Z" fill="${escurecer(e.poncho, 0.12)}" stroke="${escurecer(e.poncho, 0.45)}" stroke-width="1.4"/>`;
  const naFrente = s === 'copas' || s === 'ouros';
  return `${pescoco}${poncho}${lenco}${medalha}${orelhas}${rosto}${barba}${bigode}${barbicacho}${chapeu}${naFrente ? '' : objetos[s]}${manga}${mao}${naFrente ? objetos[s] : ''}`;
}

/** Figura completa (painel, personagem e fita do nome). */
export function figura(s: Naipe, numero: number): string {
  const cor = COR_NAIPE[s];
  const lenco = s === 'copas' ? '#f2eee4' : '#b02a2a';
  const estilos: Record<number, Estilo> = {
    10: { chapeu: '#8a5a32', faixa: cor, poncho: cor, lenco, bigode: 'nenhum', barba: false, barbicacho: true, ouro: false },
    11: { chapeu: '#3b2616', faixa: '#9b2a2a', poncho: cor, lenco, bigode: 'escuro', barba: false, barbicacho: true, ouro: false },
    12: { chapeu: '#1e1410', faixa: '#c9a227', poncho: cor, lenco, bigode: 'branco', barba: true, barbicacho: false, ouro: true },
  };
  const e = estilos[numero]!;
  const corpo = numero === 11 ? cavalo() + pessoa(e, s, 10) : pessoa(e, s, 0);
  const fitaNome = `
  <path d="M58,241 L66,238 L66,262 L58,259 L62,250 Z" fill="${escurecer(cor, 0.2)}"/>
  <path d="M142,241 L134,238 L134,262 L142,259 L138,250 Z" fill="${escurecer(cor, 0.2)}"/>
  <rect x="64" y="238" width="72" height="24" rx="3" fill="#f7efd9" stroke="${cor}" stroke-width="1.6"/>`;
  return `${fundo(cor)}${corpo}${fecharFundo(cor)}${fitaNome}`;
}
