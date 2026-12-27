/**
 * Ícones dos amuletos, causos e benzeduras. Cada desenho cabe num círculo de raio ~40
 * centrado em (0, 0); o jogo põe o ícone sobre um disco de papel com a cor da raridade em volta.
 */

import { PALETA } from '../../src/jogo/paleta';
import { folha } from '../gravura/base';

const T = '#3b2616'; // contorno
const C = `stroke="${T}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"`;
const COURO = '#8a5a32';
const COURO_CLARO = '#b07a46';
const PRATA = '#c9d0d6';
const PRATA_ESCURA = '#7d8790';
const OURO = '#d9a62a';
const VERDE = '#5e8a3a';
const VERMELHO = '#9b2a2a';
const AZUL = '#2c5478';
const PAPEL = '#f4ead2';

export const ICONES: Record<string, string> = {
  // ---------- Amuletos ----------
  cuia_do_vo: `
    <path d="M14,-34 L4,2" stroke="${PRATA_ESCURA}" stroke-width="6" stroke-linecap="round"/>
    <path d="M14,-34 L4,2" stroke="${PRATA}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-24,-6 C-30,10 -24,32 0,34 C24,32 30,10 24,-6 Z" fill="${COURO}" ${C}/>
    <ellipse cx="0" cy="-6" rx="24" ry="7" fill="#4f7a2f" ${C}/>
    <path d="M-22,8 C-12,14 12,14 22,8" fill="none" stroke="${OURO}" stroke-width="3"/>
    <path d="M-14,20 C-10,26 -4,28 2,28" fill="none" stroke="#fff" stroke-width="2.5" opacity="0.35"/>
    <ellipse cx="15" cy="-35" rx="5" ry="3" fill="${PRATA}" ${C}/>`,
  bomba_de_prata: `
    <path d="M-26,28 L20,-26" stroke="${PRATA_ESCURA}" stroke-width="9" stroke-linecap="round"/>
    <path d="M-26,28 L20,-26" stroke="${PRATA}" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="-24" cy="24" rx="12" ry="8" transform="rotate(-50 -24 24)" fill="${PRATA}" ${C}/>
    <circle cx="4" cy="-7" r="4.5" fill="${OURO}" ${C}/>
    <circle cx="22" cy="-28" r="5" fill="${OURO}" ${C}/>`,
  espora_gasta: `
    <path d="M-30,-14 C-30,16 -10,26 4,26 L14,26" fill="none" stroke="${T}" stroke-width="10" stroke-linecap="round"/>
    <path d="M-30,-14 C-30,16 -10,26 4,26 L14,26" fill="none" stroke="${PRATA}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-30,-14 L-36,-20 M-30,-14 L-24,-22" stroke="${T}" stroke-width="3"/>
    <g transform="translate(24 24)">
      ${Array.from({ length: 10 }, (_, i) => `<path d="M0,0 L0,-15" transform="rotate(${i * 36})" stroke="${PRATA_ESCURA}" stroke-width="3.2" stroke-linecap="round"/>`).join('')}
      <circle r="6" fill="${PRATA}" ${C}/>
    </g>`,
  cusco_fiel: `
    <path d="M-20,-18 L-28,-34 L-10,-26 Z" fill="${COURO}" ${C}/>
    <path d="M12,-26 L26,-36 L22,-16 Z" fill="${COURO}" ${C}/>
    <path d="M-24,-10 C-26,-30 22,-32 22,-10 C24,6 18,14 10,18 C6,26 -6,26 -10,18 C-18,14 -24,6 -24,-10 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-8,8 C-8,22 8,22 8,8 Z" fill="${PAPEL}" ${C}/>
    <ellipse cx="0" cy="8" rx="6" ry="4" fill="${T}"/>
    <circle cx="-10" cy="-8" r="3" fill="${T}"/><circle cx="8" cy="-8" r="3" fill="${T}"/>
    <path d="M-16,26 L16,26" stroke="${VERMELHO}" stroke-width="5" stroke-linecap="round"/>`,
  pala_de_la: `
    <path d="M-32,-22 L32,-22 L28,22 L-28,22 Z" fill="${VERMELHO}" ${C}/>
    <path d="M-31,-12 L31,-12 M-30,-2 L30,-2 M-29,8 L29,8" stroke="${PAPEL}" stroke-width="3"/>
    <path d="M-30,-7 L30,-7 M-29,13 L29,13" stroke="${T}" stroke-width="2"/>
    ${Array.from({ length: 12 }, (_, i) => `<path d="M${-26 + i * 4.8},22 L${-27 + i * 4.8},32" stroke="${VERMELHO}" stroke-width="2.2" stroke-linecap="round"/>`).join('')}`,
  chaleira_chiando: `
    <path d="M-6,-34 C-14,-40 -2,-46 -8,-52 M4,-32 C-4,-38 8,-44 2,-50" fill="none" stroke="#9aa5ad" stroke-width="3" stroke-linecap="round"/>
    <path d="M22,-4 L38,-20 L40,-16 L28,2" fill="${PRATA}" ${C}/>
    <path d="M-28,24 C-32,0 -22,-16 0,-16 C22,-16 32,0 28,24 Z" fill="${PRATA}" ${C}/>
    <ellipse cx="0" cy="24" rx="29" ry="5" fill="${PRATA_ESCURA}" ${C}/>
    <path d="M-16,-14 C-16,-32 16,-32 16,-14" fill="none" stroke="${T}" stroke-width="4"/>
    <ellipse cx="0" cy="-17" rx="9" ry="3.5" fill="${PRATA_ESCURA}" ${C}/>
    <path d="M-18,4 C-14,-6 -6,-10 2,-10" fill="none" stroke="#fff" stroke-width="3" opacity="0.6"/>`,
  fumo_de_corda: `
    <circle r="30" fill="#6b3f1e" ${C}/>
    <path d="M0,0 m-4,0 a4,4 0 1,1 8,0 a9,9 0 1,1 -18,0 a14,14 0 1,1 28,0 a19,19 0 1,1 -38,0 a24,24 0 1,1 48,0" fill="none" stroke="#3b200c" stroke-width="2.6"/>
    <path d="M-14,-22 C-6,-26 6,-26 14,-22" fill="none" stroke="#b07a46" stroke-width="2.5" opacity="0.7"/>`,
  saldo_de_fronteira: `
    <path d="M-10,-24 C-14,-32 14,-32 10,-24 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-10,-22 C-34,-12 -34,30 0,30 C34,30 34,-12 10,-22 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-12,-22 L12,-22" stroke="${VERMELHO}" stroke-width="4"/>
    <circle cx="0" cy="6" r="11" fill="${OURO}" ${C}/>
    <path d="M0,0 L0,12 M-4,3 L4,3" stroke="${T}" stroke-width="2"/>
    <circle cx="22" cy="24" r="8" fill="${OURO}" ${C}/>`,
  ferradura_torta: `
    <g transform="rotate(-18)">
      <path d="M-22,30 C-36,4 -30,-30 0,-30 C30,-30 36,4 22,30" fill="none" stroke="${T}" stroke-width="16" stroke-linecap="round"/>
      <path d="M-22,30 C-36,4 -30,-30 0,-30 C30,-30 36,4 22,30" fill="none" stroke="${PRATA_ESCURA}" stroke-width="11" stroke-linecap="round"/>
      ${([[-27, 14], [-29, -6], [-18, -24], [18, -24], [29, -6], [27, 14]] as const).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${T}"/>`).join('')}
    </g>`,
  radio_de_pilha: `
    <path d="M14,-22 L30,-40" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="30" cy="-40" r="3" fill="${T}"/>
    <rect x="-32" y="-22" width="64" height="44" rx="8" fill="#8a3a2a" ${C}/>
    <circle cx="-12" cy="0" r="14" fill="${PAPEL}" ${C}/>
    ${[-18, -12, -6].map((x) => `<path d="M${x},-10 L${x},10" stroke="${T}" stroke-width="1.6" opacity="0.6"/>`).join('')}
    <rect x="8" y="-12" width="18" height="10" rx="2" fill="${OURO}" ${C}/>
    <circle cx="17" cy="10" r="5" fill="${PAPEL}" ${C}/>`,
  tropilha: `
    ${[[-16, 4, '#5a3a22'], [16, 4, '#8a5a32'], [0, -2, '#b07a46']]
      .map(
        ([x, y, cor]) => `<g transform="translate(${x} ${y})">
        <path d="M-6,30 C-6,14 -10,4 -18,-2 C-22,-6 -20,-12 -14,-12 L-8,-14 L-6,-24 L-2,-16 C8,-14 14,-6 14,6 L14,30 Z" fill="${cor}" ${C}/>
        <circle cx="-8" cy="-6" r="1.6" fill="${T}"/></g>`,
      )
      .join('')}`,
  faca_de_ponta: `
    <g transform="rotate(-40)">
      <path d="M-4,-40 C6,-30 6,-10 6,6 L-6,6 L-6,-30 Z" fill="${PRATA}" ${C}/>
      <path d="M-2,-30 L-2,2" stroke="#fff" stroke-width="2" opacity="0.7"/>
      <rect x="-12" y="6" width="24" height="5" rx="2" fill="${OURO}" ${C}/>
      <rect x="-6" y="11" width="12" height="26" rx="4" fill="${COURO}" ${C}/>
      <path d="M-6,17 L6,17 M-6,23 L6,23 M-6,29 L6,29" stroke="${OURO}" stroke-width="2"/>
    </g>`,
  galo_de_briga: `
    <path d="M-10,-26 C-14,-38 -4,-40 -2,-32 C0,-42 10,-42 8,-30 C14,-38 22,-32 14,-22 Z" fill="#c43b2f" ${C}/>
    <path d="M-16,30 C-26,10 -22,-22 2,-24 C20,-24 24,-6 18,6 C26,14 20,30 6,30 Z" fill="#8a5a32" ${C}/>
    <path d="M18,-12 L34,-6 L18,0 Z" fill="${OURO}" ${C}/>
    <path d="M14,0 C18,10 14,16 8,14 C6,8 8,2 14,0 Z" fill="#c43b2f" ${C}/>
    <circle cx="8" cy="-12" r="3" fill="${OURO}" stroke="${T}" stroke-width="1.5"/>
    <path d="M-16,12 C-8,8 0,12 4,22 M-18,2 C-10,-2 -2,2 2,12" fill="none" stroke="#5a3a1a" stroke-width="2"/>`,
  chapeu_de_aba_larga: `
    <ellipse cx="0" cy="10" rx="40" ry="12" fill="#3b2616" ${C}/>
    <path d="M-20,10 C-22,-14 -12,-24 0,-24 C12,-24 22,-14 20,10 Z" fill="#3b2616" ${C}/>
    <path d="M-21,0 L21,0 L20,8 L-20,8 Z" fill="${VERMELHO}"/>
    <path d="M-8,-22 Q0,-14 8,-22" fill="none" stroke="#6b4a32" stroke-width="2"/>
    <path d="M-30,12 Q0,4 30,12" fill="none" stroke="#6b4a32" stroke-width="2"/>`,
  poncho_velho: `
    <path d="M0,-30 L36,6 L0,34 L-36,6 Z" fill="${AZUL}" ${C}/>
    <path d="M-24,-4 L0,-22 L24,-4 M-24,16 L0,30 L24,16" fill="none" stroke="${PAPEL}" stroke-width="2.5" opacity="0.7"/>
    <ellipse cx="0" cy="-6" rx="9" ry="5" fill="#1e2f44" ${C}/>
    <rect x="10" y="4" width="12" height="10" fill="#8a5a32" ${C} transform="rotate(20 16 9)"/>
    <path d="M12,6 L20,13 M18,5 L13,13" stroke="${PAPEL}" stroke-width="1.2" transform="rotate(20 16 9)"/>`,
  erva_nova: `
    <path d="M-2,34 C0,10 4,-10 10,-30" fill="none" stroke="#3b5a22" stroke-width="3.5" stroke-linecap="round"/>
    ${[
      [-14, 20, -40],
      [14, 8, 40],
      [-12, -4, -45],
      [16, -16, 35],
      [-4, -26, -20],
    ]
      .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="14" ry="7" transform="rotate(${r} ${x} ${y})" fill="${VERDE}" ${C}/><path d="M${x! - 10},${y} L${x! + 10},${y}" transform="rotate(${r} ${x} ${y})" stroke="#3b5a22" stroke-width="1.4"/>`)
      .join('')}`,
  garrucha: `
    <path d="M-36,-14 L18,-14 L20,-4 L-36,-4 Z" fill="${PRATA_ESCURA}" ${C}/>
    <path d="M-36,-9 L18,-9" stroke="${T}" stroke-width="1.5"/>
    <path d="M10,-4 L22,-4 C30,10 30,24 22,32 L10,32 C16,22 14,10 6,2 Z" fill="${COURO}" ${C}/>
    <path d="M2,-4 C2,8 -6,8 -6,2" fill="none" stroke="${T}" stroke-width="2.5"/>
    <path d="M16,-14 L22,-22 L26,-20 L22,-12" fill="${PRATA}" ${C}/>
    <circle cx="20" cy="14" r="2.5" fill="${OURO}"/>`,
  boleadeira: `
    <path d="M0,0 L-22,-20 M0,0 L24,-16 M0,0 L2,26" stroke="${COURO_CLARO}" stroke-width="3"/>
    <circle cx="0" cy="0" r="3" fill="${T}"/>
    <circle cx="-22" cy="-20" r="11" fill="#9a8f80" ${C}/>
    <circle cx="24" cy="-16" r="11" fill="#9a8f80" ${C}/>
    <circle cx="2" cy="28" r="9" fill="#9a8f80" ${C}/>
    <path d="M-28,-24 L-16,-16 M18,-20 L30,-12 M-3,24 L7,32" stroke="${COURO}" stroke-width="2.5"/>`,
  sete_leguas: `
    <path d="M-16,-32 L10,-32 L10,8 C22,10 32,16 32,28 L-18,28 C-18,10 -16,-10 -16,-32 Z" fill="${COURO}" ${C}/>
    <path d="M-18,28 L32,28 L32,35 L-18,35 Z" fill="${T}"/>
    <path d="M-16,-22 L10,-22" stroke="${OURO}" stroke-width="3"/>
    <path d="M-36,-4 L-24,-4 M-38,8 L-24,8 M-36,20 L-24,20" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <text x="-3" y="8" font-family="Bitter" font-weight="900" font-size="26" text-anchor="middle" fill="${PAPEL}">7</text>`,
  bombacha_de_gala: `
    <path d="M-20,-30 L20,-30 C32,-10 34,14 20,24 L14,34 L4,34 L0,-2 L-4,34 L-14,34 L-20,24 C-34,14 -32,-10 -20,-30 Z" fill="${AZUL}" ${C}/>
    <rect x="-22" y="-36" width="44" height="9" rx="2" fill="${VERMELHO}" ${C}/>
    <circle cx="0" cy="-31.5" r="4" fill="${OURO}" ${C}/>
    ${[-14, 14].map((x) => `<path d="M${x},-20 L${x},18" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="2 5" stroke-linecap="round"/>`).join('')}`,
  poncho_de_duas_caras: `
    <path d="M0,-32 L0,34 L-36,6 Z" fill="${T}" ${C}/>
    <path d="M0,-32 L36,6 L0,34 Z" fill="${VERMELHO}" ${C}/>
    <path d="M-24,-2 L0,-20 M-24,14 L0,30" stroke="${PAPEL}" stroke-width="2.5"/>
    <path d="M0,-20 L24,-2 M0,30 L24,14" stroke="${OURO}" stroke-width="2.5"/>
    <ellipse cx="0" cy="-6" rx="9" ry="5" fill="${PAPEL}" ${C}/>`,
  cola_de_sapateiro: `
    <path d="M-22,-6 L22,-6 L18,32 L-18,32 Z" fill="${PRATA}" ${C}/>
    <ellipse cx="0" cy="-6" rx="22" ry="7" fill="${OURO}" ${C}/>
    <path d="M6,-7 L20,-36" stroke="${COURO}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-20,-4 C-22,6 -14,6 -13,16 C-12,22 -6,20 -7,12 C-7,4 0,8 2,0 Z" fill="${OURO}" ${C}/>`,
  sete_irmaos: `
    ${([[-24, -18], [0, -22], [24, -18], [-12, 2], [12, 2], [-24, 22], [24, 22]] as const).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="11" fill="${VERMELHO}" ${C}/><text x="${x}" y="${y + 6}" font-family="Bitter" font-weight="900" font-size="17" text-anchor="middle" fill="${PAPEL}">7</text>`).join('')}`,
  relogio_de_bolso: `
    <path d="M0,-30 C10,-44 30,-40 34,-26" fill="none" stroke="${OURO}" stroke-width="3" stroke-dasharray="4 2"/>
    <rect x="-5" y="-34" width="10" height="7" rx="2" fill="${OURO}" ${C}/>
    <circle cx="0" cy="2" r="28" fill="${OURO}" ${C}/>
    <circle cx="0" cy="2" r="22" fill="${PAPEL}" ${C}/>
    ${Array.from({ length: 12 }, (_, i) => `<path d="M0,-17 L0,-14" transform="translate(0 2) rotate(${i * 30})" stroke="${T}" stroke-width="2"/>`).join('')}
    <path d="M0,2 L0,-12 M0,2 L10,8" stroke="${T}" stroke-width="2.6" stroke-linecap="round"/>`,
  laco_trancado: `
    <ellipse cx="0" cy="4" rx="32" ry="24" fill="none" stroke="${T}" stroke-width="8"/>
    <ellipse cx="0" cy="4" rx="32" ry="24" fill="none" stroke="${COURO_CLARO}" stroke-width="5" stroke-dasharray="5 3"/>
    <ellipse cx="-4" cy="2" rx="20" ry="15" fill="none" stroke="${T}" stroke-width="8"/>
    <ellipse cx="-4" cy="2" rx="20" ry="15" fill="none" stroke="${COURO_CLARO}" stroke-width="5" stroke-dasharray="5 3"/>
    <path d="M24,18 C30,28 32,34 26,40" fill="none" stroke="${COURO}" stroke-width="5" stroke-linecap="round"/>`,

  // ---------- Amuletos dos estilos (envido, flor, truco, miudeza) ----------
  gaita_ponteada: `
    <g transform="rotate(-12)">
      <rect x="-34" y="-18" width="14" height="36" rx="3" fill="${VERDE}" ${C}/>
      <rect x="20" y="-18" width="14" height="36" rx="3" fill="${VERDE}" ${C}/>
      <path d="M-20,-16 L-14,16 L-8,-16 L-2,16 L4,-16 L10,16 L16,-16 L20,16" fill="none" stroke="${T}" stroke-width="2.2"/>
      <path d="M-20,-16 L20,-16 M-20,16 L20,16" stroke="${T}" stroke-width="2.2"/>
      ${[-10, -2, 6].map((y) => `<circle cx="-27" cy="${y}" r="2.2" fill="${PAPEL}"/>`).join('')}
    </g>
    <path d="M18,-36 L18,-22 M18,-36 L28,-38 L28,-26" fill="none" stroke="${T}" stroke-width="2.4"/>
    <ellipse cx="15" cy="-22" rx="4" ry="3" fill="${T}"/><ellipse cx="25" cy="-26" rx="4" ry="3" fill="${T}"/>`,
  gaita_de_oito_baixos: `
    <rect x="-38" y="-24" width="18" height="48" rx="4" fill="${VERMELHO}" ${C}/>
    <rect x="20" y="-24" width="18" height="48" rx="4" fill="${VERMELHO}" ${C}/>
    <path d="M-20,-22 L-14,22 L-8,-22 L-2,22 L4,-22 L10,22 L16,-22 L20,22" fill="${PAPEL}" stroke="${T}" stroke-width="2.2"/>
    <path d="M-20,-22 L20,-22 M-20,22 L20,22" stroke="${T}" stroke-width="2.4"/>
    ${[-15, -5, 5, 15].map((y) => `<circle cx="-33" cy="${y}" r="2.6" fill="${OURO}"/><circle cx="-25" cy="${y}" r="2.6" fill="${OURO}"/>`).join('')}
    ${[-14, -4, 6, 16].map((y) => `<circle cx="29" cy="${y}" r="2.6" fill="${PAPEL}"/>`).join('')}`,
  pelego: `
    <path d="M-30,-18 C-36,-26 -26,-34 -18,-28 C-14,-36 -2,-36 2,-28 C8,-36 20,-34 22,-26 C32,-30 38,-18 32,-12 C40,-4 38,10 30,12 C36,22 26,32 18,26 C14,34 0,36 -4,28 C-10,36 -24,32 -24,24 C-34,26 -40,14 -32,8 C-40,0 -38,-12 -30,-18 Z" fill="#efe4c8" ${C}/>
    <path d="M-16,-12 c4,-4 8,0 4,4 M4,-14 c4,-4 8,0 4,4 M-20,6 c4,-4 8,0 4,4 M0,4 c4,-4 8,0 4,4 M16,-2 c4,-4 8,0 4,4 M-6,18 c4,-4 8,0 4,4" fill="none" stroke="#b9a983" stroke-width="2"/>`,
  lenco_colorado: `
    <path d="M-36,-20 L36,-20 L0,30 Z" fill="${VERMELHO}" ${C}/>
    <path d="M-28,-14 L28,-14 L0,22 Z" fill="none" stroke="#e9c46a" stroke-width="1.8" stroke-dasharray="3 3"/>
    <circle cx="0" cy="-20" r="8" fill="#b83a30" ${C}/>
    <path d="M-6,-14 C-14,-4 -18,6 -14,14 M6,-14 C14,-4 18,6 14,14" fill="none" stroke="${VERMELHO}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-6,-14 C-14,-4 -18,6 -14,14 M6,-14 C14,-4 18,6 14,14" fill="none" stroke="${T}" stroke-width="1.2"/>`,
  rosario_de_copas: `
    ${Array.from({ length: 14 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 14 - Math.PI / 2;
      return `<circle cx="${(Math.cos(a) * 26).toFixed(1)}" cy="${(Math.sin(a) * 22 - 8).toFixed(1)}" r="3.6" fill="${VERMELHO}" stroke="${T}" stroke-width="1.4"/>`;
    }).join('')}
    <path d="M0,14 L0,22" stroke="${T}" stroke-width="2"/>
    <path d="M-12,22 L12,22 C12,34 6,38 0,38 C-6,38 -12,34 -12,22 Z" fill="${OURO}" ${C}/>
    <path d="M-4,38 L4,38 L6,42 L-6,42 Z" fill="${OURO}" ${C}/>`,
  guaiaca: `
    <rect x="-42" y="-10" width="84" height="16" rx="3" fill="${COURO}" ${C}/>
    <path d="M-42,-2 L42,-2" stroke="${COURO_CLARO}" stroke-width="1.6" stroke-dasharray="4 3"/>
    <rect x="-16" y="-16" width="32" height="34" rx="5" fill="${COURO_CLARO}" ${C}/>
    <path d="M-16,-4 C-8,4 8,4 16,-4" fill="none" stroke="${T}" stroke-width="2.2"/>
    ${[-26, 26, 36].map((x) => `<circle cx="${x}" cy="${x > 30 ? 22 : 20}" r="7" fill="${OURO}" ${C}/>`).join('')}
    <circle cx="0" cy="8" r="3" fill="${PRATA}" stroke="${T}" stroke-width="1.4"/>`,
  cara_de_pau: `
    <path d="M-26,-30 C-10,-38 10,-38 26,-30 C32,-6 28,22 0,36 C-28,22 -32,-6 -26,-30 Z" fill="#a8743f" ${C}/>
    <path d="M-20,-22 C-12,-24 -4,-22 0,-18 M-18,-10 C-6,-14 -4,0 -16,0" fill="none" stroke="#7a5228" stroke-width="1.8"/>
    <path d="M-16,-8 L-6,-8 M6,-10 C10,-14 16,-14 20,-10" stroke="${T}" stroke-width="3" stroke-linecap="round" fill="none"/>
    <path d="M0,-6 L-3,8 L2,8" fill="none" stroke="${T}" stroke-width="2"/>
    <path d="M-10,18 C-2,22 8,20 14,12" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`,
  rebenque: `
    <g transform="rotate(-35)">
      <rect x="-6" y="6" width="12" height="34" rx="4" fill="${COURO}" ${C}/>
      ${[12, 20, 28].map((y) => `<path d="M-6,${y} L6,${y + 4}" stroke="${OURO}" stroke-width="2"/>`).join('')}
      <rect x="-8" y="0" width="16" height="8" rx="2" fill="${PRATA}" ${C}/>
      <path d="M-4,0 C-6,-14 6,-22 2,-40 M4,0 C4,-14 12,-22 8,-38" fill="none" stroke="${T}" stroke-width="6" stroke-linecap="round"/>
      <path d="M-4,0 C-6,-14 6,-22 2,-40 M4,0 C4,-14 12,-22 8,-38" fill="none" stroke="${COURO_CLARO}" stroke-width="3" stroke-linecap="round"/>
    </g>`,
  taba: `
    <g transform="rotate(-15)">
      <path d="M-30,-14 C-38,-22 -26,-34 -18,-24 C-8,-30 8,-30 18,-24 C26,-34 38,-22 30,-14 C36,-4 36,8 30,16 C38,24 26,36 18,26 C8,32 -8,32 -18,26 C-26,36 -38,24 -30,16 C-36,8 -36,-4 -30,-14 Z" fill="#efe4c8" ${C}/>
      <path d="M-14,-8 C-4,0 4,0 14,-8 M-14,10 C-4,4 4,4 14,10" fill="none" stroke="#b9a983" stroke-width="2.4"/>
      <circle cx="0" cy="1" r="3" fill="#b9a983"/>
    </g>`,
  // Uma muda brotando num punhado de terra, com a flor já aberta.
  muda_de_flor: `
    <path d="M-30,24 C-26,10 26,10 30,24 C28,36 -28,36 -30,24 Z" fill="${COURO}" ${C}/>
    <path d="M0,18 C-2,6 2,0 0,-10" fill="none" stroke="${T}" stroke-width="7" stroke-linecap="round"/>
    <path d="M0,18 C-2,6 2,0 0,-10" fill="none" stroke="${VERDE}" stroke-width="4" stroke-linecap="round"/>
    <path d="M0,8 C-8,-6 -22,-6 -28,0 C-22,10 -8,12 0,8 Z" fill="${VERDE}" ${C}/>
    <path d="M0,4 C8,-8 22,-8 28,-2 C22,8 8,10 0,4 Z" fill="${VERDE}" ${C}/>
    ${Array.from({ length: 5 }, (_, i) => `<ellipse cx="0" cy="-31" rx="6" ry="8" transform="rotate(${i * 72} 0 -22)" fill="${VERMELHO}" ${C}/>`).join('')}
    <circle cx="0" cy="-22" r="5" fill="${OURO}" ${C}/>`,
  // Três peões de chapéu, juntos.
  peonada: `
    ${[[-19, 2, AZUL], [19, 2, VERDE], [0, 10, VERMELHO]]
      .map(
        ([x, y, cor]) => `<g transform="translate(${x} ${y})">
      <path d="M-15,26 C-15,8 15,8 15,26 Z" fill="${cor}" ${C}/>
      <circle cx="0" cy="0" r="9" fill="#e0b080" ${C}/>
      <path d="M-8,-7 C-8,-20 8,-20 8,-7 Z" fill="${COURO}" ${C}/>
      <path d="M-16,-6 C-8,-10 8,-10 16,-6 C8,-3 -8,-3 -16,-6 Z" fill="${COURO_CLARO}" ${C}/>
    </g>`,
      )
      .join('')}`,
  chiripa: `
    <path d="M-34,-24 L34,-24 L30,30 C14,22 -14,22 -30,30 Z" fill="${AZUL}" ${C}/>
    ${[-14, -2, 10, 22].map((y) => `<path d="M-32,${y} C-12,${y + 4} 12,${y + 4} 32,${y}" fill="none" stroke="#e9c46a" stroke-width="2.4"/>`).join('')}
    <rect x="-36" y="-30" width="72" height="9" rx="2" fill="${VERMELHO}" ${C}/>
    <path d="M-24,30 L-24,38 M-12,27 L-12,36 M0,26 L0,35 M12,27 L12,36 M24,30 L24,38" stroke="${T}" stroke-width="2"/>`,

  // ---------- Catálogo grande: comuns ----------
  brinco_de_prenda: `
    <path d="M0,-34 C6,-34 6,-24 0,-22" fill="none" stroke="${OURO}" stroke-width="3"/>
    <circle cx="0" cy="-18" r="5" fill="${OURO}" ${C}/>
    <path d="M0,-13 L-14,10 L0,32 L14,10 Z" fill="${VERMELHO}" ${C}/>
    <path d="M0,-13 L0,32 M-14,10 L14,10" stroke="${OURO}" stroke-width="1.6"/>`,
  bombacha_remendada: `
    <path d="M-26,-30 L26,-30 L30,10 C30,26 22,30 14,30 L10,34 L2,34 L0,0 L-2,34 L-10,34 L-14,30 C-22,30 -30,26 -30,10 Z" fill="#5a6a7a" ${C}/>
    <rect x="-26" y="-34" width="52" height="8" rx="2" fill="${COURO}" ${C}/>
    <rect x="8" y="2" width="14" height="12" fill="${COURO_CLARO}" stroke="${T}" stroke-width="1.6" stroke-dasharray="3 2"/>`,
  tirador: `
    <path d="M-30,-30 L30,-30 L26,30 C10,36 -10,36 -26,30 Z" fill="${COURO}" ${C}/>
    <path d="M-30,-22 L30,-22" stroke="${OURO}" stroke-width="3"/>
    ${[-16, 0, 16].map((x) => `<circle cx="${x}" cy="-12" r="4" fill="${PRATA}" stroke="${T}" stroke-width="1.4"/>`).join('')}
    <path d="M-22,18 C-8,22 8,22 22,18" fill="none" stroke="${COURO_CLARO}" stroke-width="2" stroke-dasharray="4 3"/>`,
  lampiao: `
    <path d="M-8,-36 L8,-36 L10,-28 L-10,-28 Z" fill="${PRATA_ESCURA}" ${C}/>
    <path d="M-18,-28 L18,-28 L14,16 L-14,16 Z" fill="#f6e3a0" ${C}/>
    <path d="M0,10 C-8,0 -4,-10 0,-18 C4,-10 8,0 0,10 Z" fill="#f0a030"/>
    <rect x="-20" y="16" width="40" height="16" rx="4" fill="${VERMELHO}" ${C}/>`,
  ultimo_trago: `
    <path d="M-16,-30 L16,-30 L12,30 L-12,30 Z" fill="#e6f0f6" ${C}/>
    <path d="M-14,14 L14,14 L12,30 L-12,30 Z" fill="${OURO}" opacity="0.85"/>
    <path d="M-16,-30 L16,-30" stroke="${T}" stroke-width="2.4"/>`,
  cevadeira: `
    <rect x="-20" y="-30" width="40" height="60" rx="10" fill="${VERDE}" ${C}/>
    <rect x="-10" y="-38" width="20" height="10" rx="3" fill="${COURO}" ${C}/>
    <path d="M-12,-6 C-4,-14 4,2 12,-6 M-12,8 C-4,0 4,16 12,8" fill="none" stroke="#c5e09a" stroke-width="2.4"/>`,
  erva_de_barbaqua: `
    <path d="M0,34 L0,-10" stroke="${COURO}" stroke-width="4"/>
    ${([[-1, -26], [1, -14], [-1, -2], [1, 10]] as const).map(([s, y]) => `<path d="M0,${y} C${s * 30},${y - 14} ${s * 30},${y + 8} 0,${y + 6}" fill="${VERDE}" ${C}/>`).join('')}`,
  porongo: `
    <circle cx="0" cy="12" r="22" fill="${OURO}" ${C}/>
    <circle cx="0" cy="-16" r="12" fill="${OURO}" ${C}/>
    <path d="M0,-28 C4,-36 10,-36 14,-32" fill="none" stroke="${VERDE}" stroke-width="3"/>
    <path d="M-10,8 C-6,2 6,2 10,8" fill="none" stroke="#a8781a" stroke-width="2"/>`,
  bota_de_garrao: `
    <path d="M-10,-34 L12,-34 L12,14 L32,22 L32,32 L-14,32 L-14,0 Z" fill="#efe4c8" ${C}/>
    <path d="M-10,-34 L12,-34 L12,-20 L-10,-20 Z" fill="${COURO}" ${C}/>
    <path d="M-14,26 L-30,26 M-26,22 L-34,30" stroke="${PRATA_ESCURA}" stroke-width="3" stroke-linecap="round"/>`,
  pingo_manso: `
    <path d="M-20,34 L-14,0 C-24,-6 -26,-24 -14,-30 L-6,-38 L-2,-28 C14,-28 26,-14 22,0 L14,4 L18,34 Z" fill="#c9a86a" ${C}/>
    <circle cx="-8" cy="-18" r="2.6" fill="${T}"/>
    <path d="M-6,-30 C4,-24 10,-12 12,0" fill="none" stroke="#5a3a1a" stroke-width="5" stroke-linecap="round"/>`,
  arreio_de_prata: `
    <path d="M-34,0 C-34,-24 34,-24 34,0 L28,10 C10,4 -10,4 -28,10 Z" fill="${COURO}" ${C}/>
    <path d="M-20,-10 C-6,-16 6,-16 20,-10" fill="none" stroke="${PRATA}" stroke-width="4"/>
    <circle cx="0" cy="18" r="10" fill="none" stroke="${PRATA}" stroke-width="5"/>
    <circle cx="0" cy="18" r="10" fill="none" stroke="${T}" stroke-width="1.2"/>`,
  medalhinha: `
    <path d="M-14,-36 L0,-14 L14,-36" fill="none" stroke="${AZUL}" stroke-width="5"/>
    <circle cx="0" cy="8" r="22" fill="${OURO}" ${C}/>
    <circle cx="0" cy="8" r="14" fill="none" stroke="#a8781a" stroke-width="2"/>
    <circle cx="0" cy="8" r="5" fill="#a8781a"/>`,
  copo_de_canha: `
    <path d="M-18,-26 L18,-26 L14,30 L-14,30 Z" fill="#e6f0f6" ${C}/>
    <path d="M-16,-4 L16,-4 L14,30 L-14,30 Z" fill="#f4e6b0" opacity="0.9"/>
    <path d="M0,-34 C-6,-40 -14,-34 -8,-28 L0,-20 L8,-28 C14,-34 6,-40 0,-34 Z" fill="${VERMELHO}" ${C}/>`,
  rapadura: `
    <path d="M-30,-10 L10,-26 L34,-12 L-6,4 Z" fill="#d9a050" ${C}/>
    <path d="M-30,-10 L-30,14 L-6,30 L-6,4 Z" fill="#b07a36" ${C}/>
    <path d="M-6,4 L34,-12 L34,12 L-6,30 Z" fill="#c48a40" ${C}/>`,
  facao_de_lida: `
    <g transform="rotate(-40)">
      <path d="M-4,-40 C10,-30 10,10 4,14 L-6,14 Z" fill="${PRATA}" ${C}/>
      <rect x="-8" y="14" width="14" height="6" fill="${OURO}" ${C}/>
      <rect x="-6" y="20" width="10" height="22" rx="3" fill="${COURO}" ${C}/>
    </g>`,
  lenco_branco: `
    <path d="M-30,-24 L30,-24 L0,28 Z" fill="${PAPEL}" ${C}/>
    <circle cx="0" cy="-24" r="7" fill="#fff" ${C}/>
    <path d="M-20,-16 L20,-16" stroke="#d9c9a3" stroke-width="2" stroke-dasharray="3 3"/>`,
  carretilha: `
    <circle r="26" fill="${COURO_CLARO}" ${C}/>
    ${Array.from({ length: 8 }, (_, i) => `<path d="M0,0 L0,-24" transform="rotate(${i * 45})" stroke="${T}" stroke-width="2.4"/>`).join('')}
    <circle r="6" fill="${OURO}" ${C}/>`,
  bolsa_de_couro: `
    <path d="M-26,-6 C-30,30 30,30 26,-6 Z" fill="${COURO}" ${C}/>
    <path d="M-26,-6 C-14,-14 14,-14 26,-6" fill="${COURO_CLARO}" ${C}/>
    <path d="M-8,-14 C-14,-30 14,-30 8,-14" fill="none" stroke="${T}" stroke-width="3"/>
    <circle cx="0" cy="10" r="7" fill="${OURO}" ${C}/>`,
  prego_torto: `
    <path d="M-20,-30 L20,-30" stroke="${PRATA_ESCURA}" stroke-width="8" stroke-linecap="round"/>
    <path d="M0,-26 L0,4 C0,16 14,18 18,30" fill="none" stroke="${PRATA_ESCURA}" stroke-width="7" stroke-linecap="round"/>
    <path d="M0,-26 L0,4 C0,16 14,18 18,30" fill="none" stroke="${PRATA}" stroke-width="3" stroke-linecap="round"/>`,

  // ---------- Catálogo grande: incomuns ----------
  viola_de_dez_cordas: `
    <g transform="rotate(30)">
      <rect x="-4" y="-46" width="8" height="38" rx="2" fill="#5a3a1a" ${C}/>
      <path d="M0,-8 C-18,-10 -22,6 -14,12 C-24,20 -18,40 0,40 C18,40 24,20 14,12 C22,6 18,-10 0,-8 Z" fill="${VERMELHO}" ${C}/>
      <circle cx="0" cy="14" r="6" fill="${T}"/>
      ${[-3, -1, 1, 3].map((x) => `<path d="M${x},-44 L${x},32" stroke="${PAPEL}" stroke-width="0.7"/>`).join('')}
    </g>`,
  candeeiro: `
    <path d="M-30,14 C-30,26 20,26 26,14 L34,6 L20,10 C10,2 -22,2 -30,14 Z" fill="${OURO}" ${C}/>
    <path d="M28,6 C22,-8 28,-22 32,-30 C38,-20 40,-6 28,6 Z" fill="#f0a030" ${C}/>
    <path d="M-30,18 C-40,10 -38,0 -30,0" fill="none" stroke="${OURO}" stroke-width="4"/>`,
  coxonilho: `
    <rect x="-34" y="-22" width="68" height="44" rx="10" fill="#3b2616" ${C}/>
    ${Array.from({ length: 9 }, (_, i) => `<path d="M${-28 + i * 7},-18 C${-30 + i * 7},-4 ${-26 + i * 7},6 ${-28 + i * 7},18" fill="none" stroke="#6a4a2a" stroke-width="3"/>`).join('')}`,
  arapuca: `
    ${[0, 1, 2, 3].map((i) => `<path d="M${-28 + i * 4},${24 - i * 12} L${28 - i * 4},${24 - i * 12}" stroke="${COURO}" stroke-width="6" stroke-linecap="round"/>`).join('')}
    <path d="M-28,24 L-16,-12 M28,24 L16,-12" stroke="${COURO_CLARO}" stroke-width="5" stroke-linecap="round"/>
    <path d="M0,-12 L0,-34" stroke="${T}" stroke-width="2"/>`,
  trovao_de_agosto: `
    <path d="M-30,-6 C-34,-24 -14,-30 -6,-22 C0,-36 26,-34 26,-16 C38,-14 36,4 24,4 L-24,4 C-32,4 -36,-2 -30,-6 Z" fill="#7d8790" ${C}/>
    <path d="M4,4 L-8,22 L2,22 L-6,40 L14,14 L4,14 L12,4 Z" fill="${OURO}" ${C}/>`,
  cabresto: `
    <path d="M-20,-30 C-34,-10 -30,20 -10,30 L10,30 C30,20 34,-10 20,-30 Z" fill="none" stroke="${COURO}" stroke-width="7"/>
    <path d="M-28,0 L28,0" stroke="${COURO}" stroke-width="7"/>
    <circle cx="-26" cy="0" r="5" fill="${PRATA}" ${C}/><circle cx="26" cy="0" r="5" fill="${PRATA}" ${C}/>
    <path d="M0,30 L0,42" stroke="${COURO}" stroke-width="5"/>`,
  polaina: `
    <path d="M-16,-34 L16,-34 L20,28 L-20,28 Z" fill="${COURO}" ${C}/>
    ${[-20, -6, 8].map((y) => `<path d="M-17,${y} L17,${y}" stroke="${T}" stroke-width="2"/><circle cx="12" cy="${y}" r="2.6" fill="${PRATA}"/>`).join('')}
    <path d="M-20,28 L26,28 L26,36 L-20,36 Z" fill="#3b2616" ${C}/>`,
  bandeira_do_divino: `
    <path d="M-20,-36 L-20,38" stroke="${COURO}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-18,-32 L30,-28 L24,-10 L32,6 L-18,4 Z" fill="${VERMELHO}" ${C}/>
    <path d="M4,-22 L8,-12 L18,-12 L10,-6 L13,4 L4,-2 L-5,4 L-2,-6 L-10,-12 L0,-12 Z" fill="#fff" stroke="${T}" stroke-width="1.2"/>`,
  pente_de_chifre: `
    <path d="M-32,-10 C-32,-26 32,-26 32,-10 L32,-2 L-32,-2 Z" fill="#c9a86a" ${C}/>
    ${Array.from({ length: 11 }, (_, i) => `<rect x="${-30 + i * 5.6}" y="-2" width="3.4" height="30" rx="1.4" fill="#c9a86a" stroke="${T}" stroke-width="1.2"/>`).join('')}`,
  corte_pequena: `
    <path d="M-30,20 L-26,-14 L-12,4 L0,-22 L12,4 L26,-14 L30,20 Z" fill="${OURO}" ${C}/>
    <rect x="-30" y="20" width="60" height="10" rx="2" fill="${OURO}" ${C}/>
    ${[-18, 0, 18].map((x) => `<circle cx="${x}" cy="25" r="3" fill="${VERMELHO}"/>`).join('')}`,
  sino_de_capela: `
    <path d="M0,-36 L0,-28" stroke="${T}" stroke-width="3"/>
    <path d="M-24,22 C-24,-4 -18,-28 0,-28 C18,-28 24,-4 24,22 Z" fill="${OURO}" ${C}/>
    <rect x="-30" y="20" width="60" height="8" rx="3" fill="${OURO}" ${C}/>
    <circle cx="0" cy="34" r="6" fill="#a8781a" ${C}/>`,
  carreta_de_boi: `
    <rect x="-32" y="-20" width="58" height="26" rx="3" fill="${COURO_CLARO}" ${C}/>
    <path d="M-32,-20 C-20,-34 14,-34 26,-20" fill="#efe4c8" ${C}/>
    <path d="M26,-2 L42,-2" stroke="${COURO}" stroke-width="4"/>
    <circle cx="-6" cy="16" r="14" fill="none" stroke="${T}" stroke-width="5"/>
    <path d="M-20,16 L8,16 M-6,2 L-6,30" stroke="${T}" stroke-width="3"/>`,
  mala_de_garupa: `
    <rect x="-34" y="-14" width="68" height="36" rx="8" fill="${COURO}" ${C}/>
    <path d="M-34,0 L34,0" stroke="${T}" stroke-width="2"/>
    <rect x="-20" y="-6" width="10" height="14" rx="2" fill="${OURO}" ${C}/><rect x="10" y="-6" width="10" height="14" rx="2" fill="${OURO}" ${C}/>
    <path d="M-10,-14 C-10,-26 10,-26 10,-14" fill="none" stroke="${T}" stroke-width="4"/>`,
  gaveta_do_bolicheiro: `
    <rect x="-34" y="-24" width="68" height="48" rx="4" fill="${COURO}" ${C}/>
    <rect x="-28" y="-6" width="56" height="26" rx="2" fill="${COURO_CLARO}" ${C}/>
    <rect x="-8" y="2" width="16" height="6" rx="3" fill="${OURO}" ${C}/>
    ${[-18, -4, 10].map((x) => `<circle cx="${x}" cy="-14" r="5" fill="${OURO}" stroke="${T}" stroke-width="1.4"/>`).join('')}`,
  terco_da_vo: `
    ${Array.from({ length: 12 }, (_, i) => {
      const a = (Math.PI * 2 * i) / 12;
      return `<circle cx="${(Math.cos(a) * 20).toFixed(1)}" cy="${(Math.sin(a) * 20 - 10).toFixed(1)}" r="3.4" fill="#8a6a4a" stroke="${T}" stroke-width="1.2"/>`;
    }).join('')}
    <path d="M0,10 L0,40 M-10,22 L10,22" stroke="${OURO}" stroke-width="5" stroke-linecap="round"/>`,
  bruaca: `
    <path d="M-30,-20 L30,-20 L34,28 L-34,28 Z" fill="#a8743f" ${C}/>
    <path d="M-30,-20 L-24,-34 L24,-34 L30,-20" fill="#c9a86a" ${C}/>
    <path d="M-34,4 L34,4" stroke="${T}" stroke-width="2"/>
    <circle cx="0" cy="14" r="6" fill="${OURO}" ${C}/>`,
  rede_de_pesca: `
    <path d="M-34,-24 C-10,-34 10,-34 34,-24 L24,30 L-24,30 Z" fill="#e6dcc0" ${C}/>
    ${[-20, -6, 8, 22].map((x) => `<path d="M${x},-30 L${x * 0.7},30" stroke="#8a7a5a" stroke-width="1.6"/>`).join('')}
    ${[-14, 0, 14].map((y) => `<path d="M-30,${y} L30,${y}" stroke="#8a7a5a" stroke-width="1.6"/>`).join('')}
    <circle cx="-34" cy="-24" r="4" fill="${OURO}"/><circle cx="34" cy="-24" r="4" fill="${OURO}"/>`,
  ferradura_nova: `
    <path d="M-20,30 C-34,6 -30,-26 0,-26 C30,-26 34,6 20,30" fill="none" stroke="${T}" stroke-width="13" stroke-linecap="round"/>
    <path d="M-20,30 C-34,6 -30,-26 0,-26 C30,-26 34,6 20,30" fill="none" stroke="${PRATA}" stroke-width="8" stroke-linecap="round"/>
    ${([[-24, 8], [-20, -12], [20, -12], [24, 8]] as const).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2" fill="${T}"/>`).join('')}`,

  // ---------- Catálogo grande: raros ----------
  chimarrao_de_roda: `
    <circle cx="0" cy="6" r="22" fill="#6b3f1e" ${C}/>
    <ellipse cx="0" cy="-12" rx="18" ry="6" fill="${VERDE}" ${C}/>
    <path d="M6,-12 L18,-40" stroke="${PRATA}" stroke-width="4"/>
    ${[0, 1, 2, 3, 4, 5].map((i) => `<circle cx="${(Math.cos(i) * 34).toFixed(1)}" cy="${(Math.sin(i) * 34 + 6).toFixed(1)}" r="3" fill="${OURO}"/>`).join('')}`,
  ultimo_folego: `
    <path d="M-30,10 L-14,10 L-8,-14 L0,24 L8,-28 L14,10 L30,10" fill="none" stroke="${VERMELHO}" stroke-width="4" stroke-linejoin="round"/>
    <path d="M0,34 C-30,14 -34,-14 -18,-22 C-8,-28 0,-18 0,-14 C0,-18 8,-28 18,-22 C34,-14 30,14 0,34 Z" fill="none" stroke="${T}" stroke-width="2.4"/>`,
  faixa_de_campeao: `
    <path d="M-30,-30 L30,30" stroke="${VERMELHO}" stroke-width="16"/>
    <path d="M-30,-30 L30,30" stroke="${OURO}" stroke-width="4"/>
    <circle cx="0" cy="0" r="12" fill="${OURO}" ${C}/>
    <path d="M0,-6 L2,-1 L7,-1 L3,2 L5,7 L0,4 L-5,7 L-3,2 L-7,-1 L-2,-1 Z" fill="#fff"/>`,
  cavalo_crioulo: `
    <path d="M-24,34 L-20,6 C-30,-2 -30,-20 -18,-28 L-12,-38 L-6,-30 C10,-34 26,-20 22,-4 L12,0 L16,34 Z" fill="#6b3f1e" ${C}/>
    <path d="M-12,-34 C0,-28 8,-18 12,0" fill="none" stroke="#2b1a0c" stroke-width="6" stroke-linecap="round"/>
    <circle cx="-14" cy="-16" r="2.6" fill="#fff"/>`,
  galpao_cheio: `
    <path d="M-36,-2 L0,-30 L36,-2 Z" fill="${VERMELHO}" ${C}/>
    <rect x="-30" y="-2" width="60" height="34" fill="${COURO_CLARO}" ${C}/>
    <rect x="-10" y="8" width="20" height="24" fill="${COURO}" ${C}/>
    ${[-22, 22].map((x) => `<circle cx="${x}" cy="10" r="4" fill="${OURO}"/>`).join('')}`,
  brasao_da_estancia: `
    <path d="M-26,-30 L26,-30 L26,0 C26,20 12,30 0,36 C-12,30 -26,20 -26,0 Z" fill="${AZUL}" ${C}/>
    <path d="M-26,-6 L26,-6" stroke="${OURO}" stroke-width="4"/>
    <path d="M-10,8 L0,-2 L10,8 L0,22 Z" fill="${OURO}" ${C}/>`,
  cordeona_velha: `
    <rect x="-36" y="-22" width="16" height="44" rx="3" fill="#5a3a1a" ${C}/>
    <rect x="20" y="-22" width="16" height="44" rx="3" fill="#5a3a1a" ${C}/>
    <path d="M-20,-20 L-14,20 L-8,-20 L-2,20 L4,-20 L10,20 L16,-20 L20,20" fill="#d9c9a3" stroke="${T}" stroke-width="2"/>
    <path d="M-20,-20 L20,-20 M-20,20 L20,20" stroke="${T}" stroke-width="2.4"/>
    <path d="M-6,0 L4,-6 M-4,8 L6,4" stroke="${T}" stroke-width="1.6"/>`,
  estrela_dalva: `
    <path d="M0,-36 L8,-10 L36,-10 L14,6 L22,32 L0,16 L-22,32 L-14,6 L-36,-10 L-8,-10 Z" fill="#f6e3a0" ${C}/>
    <circle r="7" fill="#fff"/>`,
  mandinga: `
    <circle cx="0" cy="0" r="30" fill="#3b2616" ${C}/>
    <path d="M-16,-8 C-8,-18 8,-18 16,-8 C8,2 -8,2 -16,-8 Z" fill="#c43b2f"/>
    <circle cx="0" cy="-8" r="4" fill="#000"/>
    <path d="M-20,14 L-12,8 L-4,16 L4,8 L12,16 L20,8" fill="none" stroke="${OURO}" stroke-width="2.4"/>`,
  facao_de_prata: `
    <g transform="rotate(35)">
      <path d="M-5,-42 C14,-30 12,12 5,16 L-6,16 Z" fill="${PRATA}" ${C}/>
      <path d="M-2,-34 C6,-24 6,6 2,10" fill="none" stroke="#fff" stroke-width="1.6"/>
      <rect x="-10" y="16" width="18" height="6" fill="${PRATA_ESCURA}" ${C}/>
      <rect x="-6" y="22" width="10" height="20" rx="3" fill="${PRATA}" ${C}/>
    </g>`,
  pedra_de_amolar: `
    <rect x="-34" y="0" width="68" height="20" rx="4" fill="#8a8a8a" ${C}/>
    <path d="M-30,10 L30,10" stroke="#6a6a6a" stroke-width="2" stroke-dasharray="6 4"/>
    <g transform="rotate(-20)"><path d="M-30,-8 L26,-8 L32,-2 L-30,-2 Z" fill="${PRATA}" ${C}/></g>
    <path d="M18,-24 L22,-30 M24,-20 L30,-24" stroke="${OURO}" stroke-width="2.4" stroke-linecap="round"/>`,
  santo_antonio: `
    <circle cx="0" cy="-22" r="10" fill="#e9c9a0" ${C}/>
    <circle cx="0" cy="-22" r="15" fill="none" stroke="${OURO}" stroke-width="3"/>
    <path d="M-18,34 L-14,-8 C-8,-12 8,-12 14,-8 L18,34 Z" fill="#7a5228" ${C}/>
    <path d="M-6,6 L6,6 M0,0 L0,14" stroke="${OURO}" stroke-width="2.4"/>`,
  bau_da_estancia: `
    <rect x="-34" y="-6" width="68" height="34" rx="3" fill="${COURO}" ${C}/>
    <path d="M-34,-6 C-34,-30 34,-30 34,-6 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-20,-24 L-20,28 M20,-24 L20,28" stroke="${OURO}" stroke-width="4"/>
    <rect x="-6" y="-8" width="12" height="14" rx="2" fill="${OURO}" ${C}/>`,
  prata_da_casa: `
    <path d="M-24,-10 L24,-10 L20,24 L-20,24 Z" fill="${PRATA}" ${C}/>
    <path d="M-30,-10 L30,-10" stroke="${T}" stroke-width="3"/>
    <path d="M-24,-2 C-36,-2 -36,16 -22,16 M24,-2 C36,-2 36,16 22,16" fill="none" stroke="${PRATA_ESCURA}" stroke-width="4"/>
    <path d="M-12,0 L-8,18 M0,0 L0,18 M12,0 L8,18" stroke="#fff" stroke-width="1.6"/>`,
  tropa_grande: `
    ${([[-18, -6], [6, -12], [-4, 10], [20, 6]] as const).map(([x, y]) => `<g transform="translate(${x} ${y}) scale(0.55)"><path d="M-24,34 L-20,6 C-30,-2 -30,-20 -18,-28 L-12,-38 L-6,-30 C10,-34 26,-20 22,-4 L12,0 L16,34 Z" fill="#8a5a32" ${C}/></g>`).join('')}`,

  // ---------- Catálogo grande: épicos ----------
  payada_de_contraponto: `
    <g transform="rotate(-25 -14 0)"><rect x="-17" y="-40" width="6" height="30" fill="#5a3a1a" ${C}/>
      <path d="M-14,-10 C-28,-12 -32,0 -26,6 C-34,12 -30,30 -14,30 C2,30 6,12 -2,6 C4,0 0,-12 -14,-10 Z" fill="${COURO_CLARO}" ${C}/></g>
    <g transform="rotate(25 14 0)"><rect x="11" y="-40" width="6" height="30" fill="#5a3a1a" ${C}/>
      <path d="M14,-10 C0,-12 -4,0 2,6 C-6,12 -2,30 14,30 C30,30 34,12 26,6 C32,0 28,-12 14,-10 Z" fill="${VERMELHO}" ${C}/></g>`,
  sanfona_encantada: `
    <rect x="-36" y="-20" width="16" height="40" rx="3" fill="#5a2a7a" ${C}/>
    <rect x="20" y="-20" width="16" height="40" rx="3" fill="#5a2a7a" ${C}/>
    <path d="M-20,-18 L-14,18 L-8,-18 L-2,18 L4,-18 L10,18 L16,-18 L20,18" fill="none" stroke="${T}" stroke-width="2.2"/>
    ${([[-30, -32], [0, -36], [30, -32], [-10, 32], [14, 34]] as const).map(([x, y]) => `<path d="M${x},${y - 5} L${x + 2},${y} L${x},${y + 5} L${x - 2},${y} Z" fill="${OURO}"/>`).join('')}`,
  flor_do_pampa: `
    ${Array.from({ length: 8 }, (_, i) => `<ellipse cx="0" cy="-20" rx="9" ry="16" transform="rotate(${i * 45})" fill="#d94a6a" ${C}/>`).join('')}
    <circle r="10" fill="${OURO}" ${C}/>`,
  bandeira_farroupilha: `
    <path d="M-32,-24 L32,-24 L32,24 L-32,24 Z" fill="#2e7d32" ${C}/>
    <path d="M-32,24 L32,-24" stroke="#e53935" stroke-width="10"/>
    <path d="M-32,24 L32,-24" stroke="#fdd835" stroke-width="16" stroke-dasharray="0" opacity="0"/>
    <path d="M-32,-24 L32,24 L32,-24 Z" fill="none"/>
    <path d="M-32,30 L32,-18" stroke="#fdd835" stroke-width="5" opacity="0.9"/>
    <path d="M-32,18 L32,-30" stroke="#fdd835" stroke-width="5" opacity="0.9"/>
    <circle r="9" fill="#fff" ${C}/>`,
  lanca_de_lanceiro: `
    <path d="M-30,38 L22,-26" stroke="${COURO}" stroke-width="5" stroke-linecap="round"/>
    <path d="M20,-24 L36,-40 L28,-18 Z" fill="${PRATA}" ${C}/>
    <path d="M14,-18 L24,-12 L4,-4 Z" fill="${VERMELHO}" ${C}/>`,
  chapeu_tapeado: `
    <ellipse cx="0" cy="12" rx="40" ry="12" fill="#2b1a0c" ${C}/>
    <path d="M-22,12 C-22,-24 22,-24 22,12 Z" fill="#3b2616" ${C}/>
    <path d="M-22,2 L22,2" stroke="${VERMELHO}" stroke-width="4"/>
    <path d="M-12,20 C-4,26 8,26 14,20" fill="none" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`,
  lobisomem_manso: `
    <path d="M-26,-34 L-16,-10 L16,-10 L26,-34 L30,4 C30,24 14,36 0,36 C-14,36 -30,24 -30,4 Z" fill="#6a5a4a" ${C}/>
    <circle cx="-10" cy="2" r="4" fill="${OURO}"/><circle cx="10" cy="2" r="4" fill="${OURO}"/>
    <path d="M-8,20 L0,26 L8,20" fill="none" stroke="${T}" stroke-width="2.4"/>
    <circle cx="26" cy="-30" r="8" fill="#f6e3a0" stroke="${T}" stroke-width="1.4"/>`,
  corte_real: `
    <path d="M-32,14 L-28,-22 L-14,-2 L0,-30 L14,-2 L28,-22 L32,14 Z" fill="${OURO}" ${C}/>
    <rect x="-32" y="14" width="64" height="14" rx="3" fill="${OURO}" ${C}/>
    ${[-20, 0, 20].map((x, i) => `<circle cx="${x}" cy="21" r="4" fill="${['#2c5478', '#9b2a2a', '#5e8a3a'][i]}"/>`).join('')}
    <circle cx="0" cy="-30" r="4" fill="${VERMELHO}" ${C}/>`,
  espelho_da_teiniagua: `
    <ellipse cx="0" cy="-6" rx="24" ry="30" fill="${OURO}" ${C}/>
    <ellipse cx="0" cy="-6" rx="18" ry="24" fill="#bfeee5" ${C}/>
    <path d="M-8,-20 C-2,-26 6,-24 8,-16" fill="none" stroke="#fff" stroke-width="3"/>
    <path d="M0,24 L0,40" stroke="${OURO}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-10,0 C-4,6 4,-6 10,0" fill="none" stroke="${VERDE}" stroke-width="3"/>`,
  ferraria_completa: `
    <path d="M-30,10 L22,10 C22,18 12,20 8,20 L8,28 L16,34 L-16,34 L-8,28 L-8,20 L-22,20 C-28,18 -32,14 -30,10 Z" fill="#4a4a4a" ${C}/>
    <path d="M-12,4 C-24,-10 -10,-30 0,-36 C4,-24 18,-20 12,4 Z" fill="#f0a030" ${C}/>
    <path d="M-4,2 C-8,-8 0,-18 2,-22 C6,-14 10,-8 6,2 Z" fill="#ffe58a"/>`,
  pago_prometido: `
    <path d="M0,-36 L0,30" stroke="${COURO}" stroke-width="6"/>
    <path d="M-20,-20 L20,-20" stroke="${COURO}" stroke-width="6"/>
    <path d="M-30,30 L30,30" stroke="#7a6a4a" stroke-width="4"/>
    ${[-20, 20].map((x) => `<path d="M${x},-20 L${x},-8" stroke="${T}" stroke-width="1.6"/><circle cx="${x}" cy="-4" r="4" fill="${OURO}"/>`).join('')}`,
  rancho_de_barro: `
    <path d="M-34,-2 L0,-30 L34,-2 Z" fill="#c9a86a" ${C}/>
    ${[-26, -18, -10, -2, 6, 14, 22].map((x) => `<path d="M${x},-4 L${x + 6},-24" stroke="#a8874a" stroke-width="1.6"/>`).join('')}
    <rect x="-28" y="-2" width="56" height="32" fill="#a8743f" ${C}/>
    <rect x="-8" y="10" width="16" height="20" fill="#3b2616"/>`,
  carreta_fantasma: `
    <rect x="-32" y="-20" width="58" height="26" rx="3" fill="#c9d0d6" opacity="0.8" ${C}/>
    <path d="M-32,-20 C-20,-34 14,-34 26,-20" fill="#e6f0f6" opacity="0.8" ${C}/>
    <circle cx="-6" cy="16" r="14" fill="none" stroke="#7d8790" stroke-width="5"/>
    <path d="M-38,30 C-30,24 -22,36 -14,30 C-6,24 2,36 10,30 C18,24 26,36 34,30" fill="none" stroke="#9fb4c8" stroke-width="2.4"/>`,

  // ---------- Catálogo grande: lendários ----------
  pito_do_saci: `
    <path d="M-30,20 L10,20 L14,12 L-30,12 Z" fill="${COURO}" ${C}/>
    <path d="M10,22 L22,22 L24,2 L10,2 Z" fill="#6b3f1e" ${C}/>
    ${([[18, -10, 6], [12, -24, 8], [20, -36, 5]] as const).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d9d9d9" opacity="0.8"/>`).join('')}
    <path d="M-30,-6 L-12,-34 L-2,-6 Z" fill="${VERMELHO}" ${C}/>`,
  vela_do_negrinho: `
    <rect x="-8" y="-6" width="16" height="40" rx="2" fill="${PAPEL}" ${C}/>
    <path d="M0,-6 L0,-12" stroke="${T}" stroke-width="2"/>
    <path d="M0,-14 C-10,-24 -4,-36 0,-42 C4,-36 10,-24 0,-14 Z" fill="#f0a030" ${C}/>
    <circle cx="0" cy="-22" r="20" fill="#ffe58a" opacity="0.25"/>
    <path d="M-30,34 L30,34" stroke="${T}" stroke-width="3"/>`,
  salamanca_do_jarau: `
    <path d="M-40,30 C-30,-20 30,-20 40,30 Z" fill="#4a3a2a" ${C}/>
    <path d="M-24,30 C-18,-2 18,-2 24,30 Z" fill="#1a1208"/>
    <path d="M-14,22 C-20,10 -6,4 0,12 C6,4 20,10 14,22 C10,30 -10,30 -14,22 Z" fill="#c43b2f" ${C}/>
    <circle cx="-6" cy="14" r="2" fill="${OURO}"/><circle cx="6" cy="14" r="2" fill="${OURO}"/>`,
  mae_do_ouro: `
    <circle cx="0" cy="0" r="30" fill="#f6e3a0" opacity="0.5"/>
    <path d="M0,-30 C-8,-16 -24,-10 -10,6 L-18,30 L0,18 L18,30 L10,6 C24,-10 8,-16 0,-30 Z" fill="${OURO}" ${C}/>
    <circle r="6" fill="#fff"/>`,
  troca_de_baralhos: `
    <g transform="rotate(-15 -10 0)"><rect x="-30" y="-26" width="30" height="44" rx="4" fill="${AZUL}" ${C}/></g>
    <g transform="rotate(15 10 0)"><rect x="2" y="-22" width="30" height="44" rx="4" fill="${VERMELHO}" ${C}/></g>
    <path d="M-20,30 C-8,40 8,40 20,30 M14,26 L20,30 L14,36" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`,
  pala_invisivel: `
    <path d="M-36,-20 L36,-20 L28,34 L-28,34 Z" fill="#d9e4ea" opacity="0.6" ${C}/>
    <path d="M-8,-20 L8,-20 L4,-10 L-4,-10 Z" fill="#fff" ${C}/>
    <path d="M-20,0 L-16,28 M0,0 L0,30 M20,0 L16,28" stroke="#9fb4c8" stroke-width="2" stroke-dasharray="4 4"/>`,
  tento_de_ouro: `
    <path d="M-34,10 L34,10" stroke="${COURO}" stroke-width="5"/>
    ${[-24, -8, 8, 24].map((x) => `<circle cx="${x}" cy="0" r="7" fill="${OURO}" ${C}/>`).join('')}
    <path d="M-30,20 C-10,30 10,30 30,20" fill="none" stroke="${OURO}" stroke-width="2.4"/>`,
  benzedeira_de_mao_cheia: `
    <path d="M-20,34 L-20,-2 C-20,-10 -12,-10 -12,-2 L-12,-22 C-12,-30 -4,-30 -4,-22 L-4,-26 C-4,-34 4,-34 4,-26 L4,-20 C4,-28 12,-28 12,-20 L12,0 L20,-8 C26,-12 30,-6 26,0 L12,22 L12,34 Z" fill="#e9c9a0" ${C}/>
    ${([[-28, -30], [28, -30], [0, -42]] as const).map(([x, y]) => `<path d="M${x},${y - 5} L${x + 2},${y} L${x},${y + 5} L${x - 2},${y} Z" fill="${OURO}"/>`).join('')}`,
  porteira_aberta: `
    <rect x="-36" y="-30" width="8" height="62" fill="${COURO}" ${C}/>
    <g transform="rotate(-35 -28 -20)">
      <rect x="-28" y="-24" width="54" height="8" fill="${COURO_CLARO}" ${C}/>
      <rect x="-28" y="-4" width="54" height="8" fill="${COURO_CLARO}" ${C}/>
      <rect x="-28" y="16" width="54" height="8" fill="${COURO_CLARO}" ${C}/>
      <path d="M-26,-20 L24,20" stroke="${COURO}" stroke-width="5"/>
    </g>`,
  arca_do_tropeiro: `
    <rect x="-36" y="-10" width="72" height="40" rx="4" fill="#6b3f1e" ${C}/>
    <path d="M-36,-10 C-36,-36 36,-36 36,-10 Z" fill="#8a5a32" ${C}/>
    ${[-24, -8, 8, 24].map((x) => `<path d="M${x},-26 L${x},30" stroke="${OURO}" stroke-width="3"/>`).join('')}
    <rect x="-7" y="-14" width="14" height="16" rx="2" fill="${OURO}" ${C}/>
    <circle cx="0" cy="-8" r="2.4" fill="${T}"/>`,

  // ---------- Builds: envido ----------
  trova_de_desafio: `
    <g transform="rotate(-18)">
      <rect x="-5" y="-42" width="10" height="36" fill="#5a3a1a" ${C}/>
      <path d="M-9,-42 L9,-42 L7,-33 L-7,-33 Z" fill="${COURO}" ${C}/>
      <path d="M0,-12 C-16,-14 -22,2 -14,8 C-28,16 -22,38 0,38 C22,38 28,16 14,8 C22,2 16,-14 0,-12 Z" fill="${COURO_CLARO}" ${C}/>
      <circle cy="14" r="7" fill="${T}"/>
      <path d="M-2,-40 L-2,28 M3,-40 L3,28" stroke="${PAPEL}" stroke-width="1.2"/>
      <rect x="-10" y="26" width="20" height="4" fill="${T}"/>
    </g>
    <path d="M22,-34 L36,-40 M26,-22 L40,-22 M-24,-30 L-36,-36" stroke="${VERMELHO}" stroke-width="4" stroke-linecap="round"/>`,
  caderneta_de_versos: `
    <path d="M-28,-32 L24,-32 L24,32 L-28,32 Z" fill="${VERMELHO}" ${C}/>
    <path d="M-20,-32 L28,-28 L28,36 L-20,32 Z" fill="${PAPEL}" ${C}/>
    <path d="M-12,-18 L20,-16 M-12,-8 L14,-6 M-12,2 L20,4 M-12,12 L10,14 M-12,22 L18,24" stroke="${T}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M36,-40 C18,-30 14,-10 16,4 C28,-2 38,-22 36,-40 Z" fill="${AZUL}" ${C}/>
    <path d="M16,4 L12,16" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`,
  cuia_cheia: `
    <path d="M-30,-10 C-36,14 -26,36 0,36 C26,36 36,14 30,-10 Z" fill="${COURO}" ${C}/>
    <ellipse cx="0" cy="-10" rx="30" ry="9" fill="${PRATA}" ${C}/>
    <path d="M-24,-11 C-20,-30 -8,-24 0,-28 C10,-32 22,-26 24,-11 C10,-5 -10,-5 -24,-11 Z" fill="${VERDE}" ${C}/>
    <path d="M12,-18 L28,-42" stroke="${T}" stroke-width="7" stroke-linecap="round"/>
    <path d="M12,-18 L28,-42" stroke="${PRATA}" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M-28,8 C-14,15 14,15 28,8" fill="none" stroke="${OURO}" stroke-width="4"/>`,
  laco_de_tentos: `
    <ellipse cx="-4" cy="-8" rx="30" ry="24" fill="none" stroke="${T}" stroke-width="10"/>
    <ellipse cx="-4" cy="-8" rx="30" ry="24" fill="none" stroke="${COURO_CLARO}" stroke-width="6"/>
    <ellipse cx="-4" cy="-6" rx="20" ry="15" fill="none" stroke="${T}" stroke-width="8"/>
    <ellipse cx="-4" cy="-6" rx="20" ry="15" fill="none" stroke="${COURO}" stroke-width="4"/>
    <path d="M14,12 C22,22 24,30 34,38" fill="none" stroke="${T}" stroke-width="9" stroke-linecap="round"/>
    <path d="M14,12 C22,22 24,30 34,38" fill="none" stroke="${COURO_CLARO}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="-20" cy="28" r="7" fill="${PAPEL}" ${C}/><circle cx="-4" cy="33" r="7" fill="${PAPEL}" ${C}/>`,

  // ---------- Builds: flor ----------
  canteiro_da_vo: `
    ${([[-20, -14, VERMELHO], [2, -24, OURO], [22, -12, AZUL]] as const).map(([x, y, cor]) => `<path d="M${x},${y} L${x},16" stroke="${VERDE}" stroke-width="4"/><g transform="translate(${x} ${y})">${Array.from({ length: 5 }, (_, i) => `<ellipse cy="-8" rx="6" ry="8" transform="rotate(${i * 72})" fill="${cor}" ${C}/>`).join('')}<circle r="4" fill="${PAPEL}" ${C}/></g>`).join('')}
    <path d="M-36,12 L36,12 L30,34 L-30,34 Z" fill="${COURO}" ${C}/>
    <path d="M-34,21 L34,21" stroke="${T}" stroke-width="2"/>`,
  flor_prensada: `
    <path d="M-30,-36 L30,-36 L30,36 L-30,36 Z" fill="${PAPEL}" ${C}/>
    <path d="M0,28 C2,12 -2,4 0,-6" fill="none" stroke="${VERDE}" stroke-width="4" stroke-linecap="round"/>
    <path d="M0,18 C-12,16 -18,8 -18,2 C-8,2 -2,8 0,18 Z M0,14 C10,12 16,4 18,-2 C8,-2 2,6 0,14 Z" fill="${VERDE}" ${C}/>
    <g transform="translate(0 -12)">${Array.from({ length: 6 }, (_, i) => `<ellipse cy="-11" rx="7" ry="11" transform="rotate(${i * 60})" fill="${AZUL}" ${C}/>`).join('')}<circle r="6" fill="${OURO}" ${C}/></g>
    <path d="M-30,-24 L-18,-36 M30,24 L18,36" stroke="${COURO}" stroke-width="7"/>`,
  ramo_de_arruda: `
    <path d="M-18,36 C-6,16 2,-8 18,-34" fill="none" stroke="${T}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-18,36 C-6,16 2,-8 18,-34" fill="none" stroke="${COURO_CLARO}" stroke-width="3" stroke-linecap="round"/>
    ${([[-20, 14, -50], [2, 20, 70], [-14, -6, -40], [12, 0, 60], [-4, -26, -35], [24, -18, 55], [22, -36, 20]] as const).map(([x, y, a]) => `<ellipse cx="${x}" cy="${y}" rx="7" ry="12" transform="rotate(${a} ${x} ${y})" fill="${VERDE}" ${C}/>`).join('')}
    <path d="M-20,24 L-4,32" stroke="${VERMELHO}" stroke-width="6" stroke-linecap="round"/>`,
  flor_grauda: `
    ${Array.from({ length: 6 }, (_, i) => `<path d="M0,0 C-18,-10 -20,-36 0,-38 C20,-36 18,-10 0,0 Z" transform="rotate(${i * 60})" fill="${VERMELHO}" ${C}/>`).join('')}
    ${Array.from({ length: 6 }, (_, i) => `<ellipse cy="-13" rx="6" ry="10" transform="rotate(${30 + i * 60})" fill="${OURO}" ${C}/>`).join('')}
    <circle r="9" fill="${COURO}" ${C}/>`,

  // ---------- Builds: blefe ----------
  truco_no_escuro: `
    <circle r="36" fill="${AZUL}" ${C}/>
    <path d="M10,-28 C-2,-24 -4,-8 8,0 C16,4 26,0 28,-4 C28,10 14,18 2,14 C-16,8 -18,-22 10,-28 Z" fill="${PAPEL}" ${C}/>
    <g transform="rotate(-10 -8 14)"><rect x="-24" y="-2" width="22" height="32" rx="2" fill="${VERMELHO}" ${C}/><path d="M-13,6 L-6,14 L-13,22 L-20,14 Z" fill="${PAPEL}"/></g>
    <path d="M14,18 L18,26 M24,14 L30,18" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`,
  conversa_mole: `
    <path d="M-36,-30 L20,-30 L20,6 L-10,6 L-26,22 L-22,6 L-36,6 Z" fill="${PAPEL}" ${C}/>
    <path d="M-28,-18 C-22,-24 -16,-12 -10,-18 C-4,-24 2,-12 12,-18 M-28,-6 C-22,-12 -16,0 -10,-6 C-4,-12 2,0 12,-6" fill="none" stroke="${T}" stroke-width="2.6" stroke-linecap="round"/>
    <path d="M-2,12 L36,12 L36,32 L28,32 L30,40 L18,32 L-2,32 Z" fill="${OURO}" ${C}/>
    <circle cx="8" cy="22" r="2.8" fill="${T}"/><circle cx="17" cy="22" r="2.8" fill="${T}"/><circle cx="26" cy="22" r="2.8" fill="${T}"/>`,
  mascara_de_couro: `
    <path d="M-34,-18 L-44,-26 M34,-18 L44,-26" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-34,-24 C-16,-34 16,-34 34,-24 C36,4 22,34 0,36 C-22,34 -36,4 -34,-24 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-24,-10 C-18,-18 -8,-16 -6,-6 C-12,0 -22,-2 -24,-10 Z M24,-10 C18,-18 8,-16 6,-6 C12,0 22,-2 24,-10 Z" fill="${T}"/>
    <path d="M-12,18 C-4,24 8,22 14,14" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-28,-21 C-12,-28 12,-28 28,-21" fill="none" stroke="${PAPEL}" stroke-width="2" stroke-dasharray="4 4"/>`,

  // ---------- Builds: cartas guardadas ----------
  guampa_lavrada: `
    <path d="M-36,-22 C-30,20 6,40 36,24 C16,20 -8,2 -14,-30 Z" fill="${PAPEL}" ${C}/>
    <ellipse cx="-25" cy="-27" rx="13" ry="7" transform="rotate(-20 -25 -27)" fill="${PRATA}" ${C}/>
    <path d="M-30,-4 C-20,-2 -14,-6 -10,-12 M-20,12 C-10,14 -2,10 2,4" fill="none" stroke="${PRATA_ESCURA}" stroke-width="6"/>
    <path d="M10,28 C16,26 20,22 20,18" fill="none" stroke="${OURO}" stroke-width="5"/>
    <path d="M-26,-30 C-10,-46 24,-30 30,22" fill="none" stroke="${COURO}" stroke-width="4" stroke-linecap="round"/>`,
  surrao_de_couro: `
    <path d="M-16,-22 C-20,-42 20,-42 16,-22" fill="none" stroke="${T}" stroke-width="7"/>
    <path d="M-16,-22 C-20,-42 20,-42 16,-22" fill="none" stroke="${COURO}" stroke-width="3.5"/>
    <path d="M-28,-22 C-40,6 -36,34 -20,36 L20,36 C36,34 40,6 28,-22 Z" fill="${COURO}" ${C}/>
    <path d="M-30,-22 L30,-22 L26,0 C10,10 -10,10 -26,0 Z" fill="${COURO_CLARO}" ${C}/>
    <circle cy="4" r="6" fill="${OURO}" ${C}/>
    <path d="M-20,28 L20,28" stroke="${PAPEL}" stroke-width="2" stroke-dasharray="4 4"/>`,

  // ---------- Builds: miudeza ----------
  funda_de_couro: `
    <path d="M-34,-36 C-30,-6 -20,8 -10,12 M34,-36 C30,-6 20,8 10,12" fill="none" stroke="${T}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-34,-36 C-30,-6 -20,8 -10,12 M34,-36 C30,-6 20,8 10,12" fill="none" stroke="${COURO_CLARO}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-18,8 C-10,34 10,34 18,8 C8,16 -8,16 -18,8 Z" fill="${COURO}" ${C}/>
    <path d="M-13,9 C-13,-10 11,-12 13,7 C8,15 -8,17 -13,9 Z" fill="${PAPEL}" ${C}/>
    <circle cx="-34" cy="-36" r="4" fill="${COURO}" ${C}/>`,
  formigueiro: `
    <path d="M-38,26 C-24,22 -18,-14 0,-14 C18,-14 24,22 38,26 Z" fill="${COURO_CLARO}" ${C}/>
    <ellipse cy="-9" rx="8" ry="4" fill="${T}"/>
    ${([[-14, 8, 30], [12, 16, -25], [20, -26, 40]] as const).map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M-10,-6 L8,6 M0,-7 L0,7 M10,-6 L-8,6" stroke="${T}" stroke-width="1.8"/><ellipse cx="-7" rx="5" ry="4" fill="${VERMELHO}" ${C}/><circle r="3" fill="${VERMELHO}" ${C}/><circle cx="7" r="4" fill="${VERMELHO}" ${C}/></g>`).join('')}`,
  piquete: `
    <path d="M-40,26 L40,26" stroke="${VERDE}" stroke-width="7" stroke-linecap="round"/>
    ${[-28, 0, 28].map((x) => `<path d="M${x - 6},28 L${x - 6},-26 L${x},-34 L${x + 6},-26 L${x + 6},28 Z" fill="${COURO}" ${C}/>`).join('')}
    <path d="M-40,-14 L40,-14 M-40,2 L40,2 M-40,16 L40,16" stroke="${T}" stroke-width="3"/>`,
  cria_guaxa: `
    <path d="M-36,4 C-36,-12 -18,-16 -2,-12 L2,-26 C10,-32 22,-26 24,-14 L20,-4 L10,-4 L8,12 C4,18 -30,20 -36,4 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-30,12 L-32,36 M-18,16 L-16,36 M-4,16 L-6,36 M5,12 L10,36" stroke="${T}" stroke-width="5" stroke-linecap="round"/>
    <path d="M2,-25 L-7,-32 L6,-30 Z M19,-27 L26,-37 L24,-23 Z" fill="${COURO}" ${C}/>
    <circle cx="12" cy="-18" r="2.8" fill="${T}"/>
    <g transform="translate(30 0) rotate(38)"><path d="M-4,-12 L4,-12 L3,-5 L-3,-5 Z" fill="${VERMELHO}" ${C}/><rect x="-8" y="-5" width="16" height="30" rx="4" fill="${PAPEL}" ${C}/><path d="M-8,8 L8,8 M-8,16 L8,16" stroke="${T}" stroke-width="2.2"/></g>
    <path d="M-36,2 L-42,18" stroke="${T}" stroke-width="3" stroke-linecap="round"/>`,

  // ---------- Regras, adversário e assombrações ----------
  saideira: `
    <path d="M-18,-18 L18,-18 L13,30 L-13,30 Z" fill="${PAPEL}" ${C}/>
    <path d="M-15,2 L15,2 L12,27 L-12,27 Z" fill="${OURO}"/>
    <path d="M-20,-18 L20,-18" stroke="${T}" stroke-width="4" stroke-linecap="round"/>
    <path d="M20,-6 C34,-6 34,16 15,16" fill="none" stroke="${T}" stroke-width="5"/>
    <path d="M-6,-24 C-10,-32 0,-32 -4,-40 M8,-24 C4,-32 14,-32 10,-40" fill="none" stroke="#9aa5ad" stroke-width="3" stroke-linecap="round"/>`,
  caixa_de_marimbondo: `
    <path d="M0,-38 L0,-26" stroke="${T}" stroke-width="4"/>
    <path d="M-24,-10 C-24,-30 24,-30 24,-10 C28,14 14,30 0,34 C-14,30 -28,14 -24,-10 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-23,-12 C-8,-6 8,-6 23,-12 M-25,2 C-8,9 8,9 25,2 M-19,17 C-6,23 6,23 19,17" fill="none" stroke="${T}" stroke-width="2.4"/>
    <ellipse cy="24" rx="7" ry="5" fill="${T}"/>
    ${([[30, -26, 20], [-34, 18, -30]] as const).map(([x, y, a]) => `<g transform="translate(${x} ${y}) rotate(${a})"><ellipse rx="8" ry="5" fill="${OURO}" ${C}/><path d="M-1,-5 L-1,5 M3,-4 L3,4" stroke="${T}" stroke-width="2"/><ellipse cx="-2" cy="-8" rx="4" ry="5" fill="${PAPEL}" ${C}/></g>`).join('')}`,
  sinuelo: `
    <path d="M-14,-12 C-32,-14 -40,-30 -34,-36 C-32,-26 -20,-22 -10,-22 M14,-12 C32,-14 40,-30 34,-36 C32,-26 20,-22 10,-22" fill="${PAPEL}" ${C}/>
    <path d="M-18,-22 C-6,-28 6,-28 18,-22 L12,14 C8,30 -8,30 -12,14 Z" fill="${COURO}" ${C}/>
    <ellipse cy="14" rx="12" ry="11" fill="${COURO_CLARO}" ${C}/>
    <circle cx="-8" cy="-8" r="2.8" fill="${T}"/><circle cx="8" cy="-8" r="2.8" fill="${T}"/>
    <circle cx="-4" cy="13" r="2" fill="${T}"/><circle cx="4" cy="13" r="2" fill="${T}"/>
    <path d="M-8,30 L8,30 L11,40 L-11,40 Z" fill="${OURO}" ${C}/>`,
  bocal: `
    <path d="M-28,-22 C-10,-34 26,-30 28,-6 C30,20 4,34 -14,26 C-30,18 -26,0 -10,-2 C4,-4 10,10 0,14" fill="none" stroke="${T}" stroke-width="10" stroke-linecap="round"/>
    <path d="M-28,-22 C-10,-34 26,-30 28,-6 C30,20 4,34 -14,26 C-30,18 -26,0 -10,-2 C4,-4 10,10 0,14" fill="none" stroke="${COURO_CLARO}" stroke-width="5" stroke-linecap="round"/>
    <circle cx="-28" cy="-22" r="7" fill="${PRATA}" ${C}/>`,
  fio_do_bigode: `
    <path d="M0,-6 C10,-20 26,-10 30,2 C34,12 42,8 40,-2 C44,22 22,24 10,14 C4,10 2,8 0,8 C-2,8 -4,10 -10,14 C-22,24 -44,22 -40,-2 C-42,8 -34,12 -30,2 C-26,-10 -10,-20 0,-6 Z" fill="${T}" ${C}/>
    <path d="M-30,30 L30,30" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`,
  carta_na_manga: `
    <g transform="rotate(-18 10 -14)"><rect x="-4" y="-38" width="28" height="42" rx="3" fill="${PAPEL}" ${C}/><path d="M10,-30 C18,-20 18,-16 10,-16 C2,-16 2,-20 10,-30 Z M10,-17 L10,-11" fill="${T}" stroke="${T}" stroke-width="2"/></g>
    <path d="M-40,2 L14,-6 L20,28 L-36,36 Z" fill="${AZUL}" ${C}/>
    <path d="M14,-6 L26,-8 L32,26 L20,28 Z" fill="${PAPEL}" ${C}/>
    <circle cx="23" cy="10" r="3" fill="${OURO}" ${C}/>`,
  leitao_de_barro: `
    <ellipse cx="0" cy="6" rx="30" ry="22" fill="#b4643a" ${C}/>
    <path d="M-22,-10 L-26,-30 L-8,-16 Z M22,-10 L26,-30 L8,-16 Z" fill="#b4643a" ${C}/>
    <ellipse cy="10" rx="13" ry="10" fill="#d08a5c" ${C}/>
    <circle cx="-4" cy="10" r="2.6" fill="${T}"/><circle cx="5" cy="10" r="2.6" fill="${T}"/>
    <circle cx="-13" cy="-4" r="3" fill="${T}"/><circle cx="13" cy="-4" r="3" fill="${T}"/>
    <path d="M-20,24 L-20,34 M20,24 L20,34" stroke="${T}" stroke-width="7" stroke-linecap="round"/>`,
  breve_de_sao_bento: `
    <path d="M-20,-18 C-24,-40 24,-40 20,-18" fill="none" stroke="${T}" stroke-width="3"/>
    <path d="M-24,-18 L24,-18 L24,22 L0,36 L-24,22 Z" fill="${VERMELHO}" ${C}/>
    <path d="M0,-10 L0,24 M-13,2 L13,2" stroke="${PAPEL}" stroke-width="6"/>
    <path d="M-19,-13 L19,-13" stroke="${OURO}" stroke-width="2.4" stroke-dasharray="4 4"/>`,
  fieira_de_dentes: `
    <path d="M-38,-24 C-22,6 22,6 38,-24" fill="none" stroke="${COURO}" stroke-width="4"/>
    ${([[-24, -8, 24], [-10, 0, 10], [4, 2, -4], [18, -3, -16], [30, -14, -30]] as const).map(([x, y, a]) => `<path transform="translate(${x} ${y}) rotate(${a})" d="M-6,0 L6,0 C6,12 2,22 0,30 C-2,22 -6,12 -6,0 Z" fill="${PAPEL}" ${C}/>`).join('')}`,
  cruz_missioneira: `
    <path d="M-6,-40 L6,-40 L6,-24 L22,-24 L22,-13 L6,-13 L6,-4 L30,-4 L30,8 L6,8 L6,38 L-6,38 L-6,8 L-30,8 L-30,-4 L-6,-4 L-6,-13 L-22,-13 L-22,-24 L-6,-24 Z" fill="${PRATA}" ${C}/>
    <circle cy="2" r="5" fill="${VERMELHO}" ${C}/>`,
  brasa_do_boitata: `
    <path d="M0,-40 C6,-22 26,-18 26,6 C26,26 14,36 0,36 C-14,36 -28,26 -26,4 C-24,-8 -16,-10 -14,-20 C-8,-12 -8,-6 -4,-4 C-10,-18 -4,-30 0,-40 Z" fill="${VERMELHO}" ${C}/>
    <path d="M0,-6 C12,4 16,14 12,24 C8,34 -10,34 -13,22 C-15,12 -6,8 0,-6 Z" fill="${OURO}"/>
    <circle cx="-5" cy="20" r="3" fill="${T}"/><circle cx="6" cy="20" r="3" fill="${T}"/>`,
  veu_da_noiva: `
    <path d="M0,-32 C26,-30 30,4 38,32 C24,26 16,34 0,28 C-16,34 -24,26 -38,32 C-30,4 -26,-30 0,-32 Z" fill="${PAPEL}" ${C}/>
    <path d="M-12,-14 C-16,4 -18,18 -22,26 M12,-14 C16,4 18,18 22,26" fill="none" stroke="#9aa5ad" stroke-width="2.4"/>
    ${[-16, -8, 0, 8, 16].map((x, i) => `<circle cx="${x}" cy="${-26 - (i === 2 ? 4 : i % 2 ? 2 : 0)}" r="5" fill="${i % 2 ? OURO : PAPEL}" ${C}/>`).join('')}`,
  convite_do_baile: `
    <rect x="-34" y="-22" width="68" height="46" rx="3" fill="${PAPEL}" ${C}/>
    <path d="M-34,-22 L0,6 L34,-22" fill="none" ${C}/>
    <circle cy="6" r="9" fill="${VERMELHO}" ${C}/>
    <path d="M-24,-32 L-24,-42 C-18,-44 -14,-40 -14,-40 M22,-30 L22,-40" fill="none" stroke="${T}" stroke-width="3"/>
    <ellipse cx="-28" cy="-31" rx="5" ry="3.5" fill="${T}"/><ellipse cx="18" cy="-29" rx="5" ry="3.5" fill="${T}"/>`,

  // ---------- Uso geral ----------
  frete_do_tropeiro: `
    <path d="M-26,-6 C-30,14 -26,34 0,34 C26,34 30,14 26,-6 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-12,-4 C-12,-14 -6,-18 0,-18 C6,-18 12,-14 12,-4 Z" fill="${COURO}" ${C}/>
    <path d="M-26,-6 C-14,-2 14,-2 26,-6" fill="none" stroke="${T}" stroke-width="2.4"/>
    <path d="M-20,16 C-8,22 8,22 20,16" fill="none" stroke="${T}" stroke-width="2"/>
    <circle cx="0" cy="-26" r="10" fill="${OURO}" ${C}/>
    <path d="M0,-31 L0,-21" stroke="${T}" stroke-width="2"/>`,
  gado_de_cria: `
    <path d="M-26,-4 C-34,-6 -34,6 -30,12" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="-2" cy="2" rx="24" ry="14" fill="${COURO_CLARO}" ${C}/>
    <rect x="-18" y="10" width="7" height="22" rx="2" fill="${COURO_CLARO}" ${C}/>
    <rect x="8" y="10" width="7" height="22" rx="2" fill="${COURO_CLARO}" ${C}/>
    <path d="M20,-14 L10,-20 L18,-6 Z" fill="${COURO}" ${C}/>
    <path d="M22,-15 L23,-21 M30,-15 L31,-21" stroke="${PAPEL}" stroke-width="3" stroke-linecap="round"/>
    <ellipse cx="26" cy="-8" rx="10" ry="9" fill="${COURO_CLARO}" ${C}/>
    <circle cx="28" cy="-10" r="2" fill="${T}"/>
    <ellipse cx="33" cy="-2" rx="3.5" ry="2.6" fill="${PAPEL}" ${C}/>`,
  tesouro_enterrado: `
    <ellipse cx="0" cy="26" rx="26" ry="8" fill="${COURO}" ${C}/>
    <circle cx="-12" cy="-12" r="7" fill="${OURO}" ${C}/>
    <circle cx="8" cy="-14" r="7" fill="${OURO}" ${C}/>
    <circle cx="-2" cy="-22" r="7" fill="${OURO}" ${C}/>
    <path d="M-24,-4 L24,-4 C26,12 18,22 0,22 C-18,22 -26,12 -24,-4 Z" fill="#4a4a4a" ${C}/>
    <rect x="-28" y="-8" width="56" height="8" rx="3" fill="#5a5a5a" ${C}/>
    <path d="M-16,2 C-16,10 -12,14 -8,16" fill="none" stroke="${PRATA}" stroke-width="2.4" stroke-linecap="round"/>`,
  moeda_de_prata: `
    <circle r="30" fill="${PRATA}" ${C}/>
    <circle r="23" fill="none" stroke="${PRATA_ESCURA}" stroke-width="3"/>
    <path d="M0,-13 L3.8,-4 L13,-4 L5.6,2 L8.2,11 L0,5.6 L-8.2,11 L-5.6,2 L-13,-4 L-3.8,-4 Z" fill="${PRATA_ESCURA}" ${C}/>
    <path d="M-18,-16 C-14,-22 -8,-24 -2,-25" fill="none" stroke="${PRATA_ESCURA}" stroke-width="3" stroke-linecap="round"/>`,
  erveira: `
    <path d="M-16,34 C-6,12 4,-6 18,-34" fill="none" stroke="${T}" stroke-width="6" stroke-linecap="round"/>
    <path d="M-16,34 C-6,12 4,-6 18,-34" fill="none" stroke="${COURO}" stroke-width="2.6" stroke-linecap="round"/>
    <ellipse cx="-12" cy="14" rx="12" ry="6" transform="rotate(-35 -12 14)" fill="${VERDE}" ${C}/>
    <path d="M-20,14 L-4,14" transform="rotate(-35 -12 14)" stroke="${T}" stroke-width="1.4"/>
    <ellipse cx="10" cy="2" rx="12" ry="6" transform="rotate(35 10 2)" fill="${VERDE}" ${C}/>
    <path d="M2,2 L18,2" transform="rotate(35 10 2)" stroke="${T}" stroke-width="1.4"/>
    <ellipse cx="-6" cy="-10" rx="12" ry="6" transform="rotate(-35 -6 -10)" fill="${VERDE}" ${C}/>
    <path d="M-14,-10 L2,-10" transform="rotate(-35 -6 -10)" stroke="${T}" stroke-width="1.4"/>
    <ellipse cx="12" cy="-20" rx="12" ry="6" transform="rotate(35 12 -20)" fill="${VERDE}" ${C}/>
    <path d="M4,-20 L20,-20" transform="rotate(35 12 -20)" stroke="${T}" stroke-width="1.4"/>
    <ellipse cx="0" cy="-28" rx="12" ry="6" transform="rotate(-30 0 -28)" fill="${VERDE}" ${C}/>
    <path d="M-8,-28 L8,-28" transform="rotate(-30 0 -28)" stroke="${T}" stroke-width="1.4"/>
    <rect x="-20" y="22" width="12" height="7" rx="2" fill="${VERMELHO}" ${C}/>`,
  cofre_de_barro: `
    <path d="M-24,-10 C-36,2 -30,30 0,32 C30,30 36,2 24,-10 Z" fill="#b4643a" ${C}/>
    <circle cx="4" cy="-24" r="7" fill="${OURO}" ${C}/>
    <rect x="-20" y="-18" width="40" height="10" rx="3" fill="#b4643a" ${C}/>
    <path d="M-10,-13 L10,-13" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M-22,8 C-12,14 12,14 22,8" fill="none" stroke="#8a3a2a" stroke-width="2.4"/>
    <circle cx="-14" cy="20" r="2.4" fill="${PAPEL}"/><circle cx="0" cy="24" r="2.4" fill="${PAPEL}"/><circle cx="14" cy="20" r="2.4" fill="${PAPEL}"/>`,
  chaleira_de_ferro: `
    <path d="M-20,-8 C-30,-36 30,-36 20,-8" fill="none" stroke="${T}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-24,4 L-36,-8 L-32,-14 L-18,0 Z" fill="#2e2e2e" ${C}/>
    <path d="M-22,-4 C-28,22 -14,30 0,30 C14,30 28,22 22,-4 Z" fill="#2e2e2e" ${C}/>
    <ellipse cx="0" cy="-6" rx="20" ry="4" fill="#2e2e2e" ${C}/>
    <circle cx="0" cy="-12" r="4" fill="#2e2e2e" ${C}/>
    <path d="M-14,2 C-14,14 -8,20 -4,22" fill="none" stroke="#e8e8e8" stroke-width="3" stroke-linecap="round"/>`,
  causo_de_galpao: `
    <rect x="-24" y="-30" width="48" height="28" rx="6" fill="${PAPEL}" ${C}/>
    <path d="M-12,-2 L-16,8 L-2,-2 Z" fill="${PAPEL}" ${C}/>
    <path d="M-14,-20 L14,-20 M-14,-12 L8,-12" stroke="${T}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-16,30 L16,22 M16,30 L-16,22" stroke="${COURO}" stroke-width="6" stroke-linecap="round"/>
    <path d="M0,26 C-10,16 -6,8 0,2 C6,8 10,16 0,26 Z" fill="${VERMELHO}" ${C}/>
    <path d="M0,24 C-4,18 -2,13 0,10 C2,13 4,18 0,24 Z" fill="${OURO}"/>`,
  benzedeira_andarilha: `
    <path d="M-12,34 L8,-20 C12,-30 0,-38 -8,-30" fill="none" stroke="${T}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-12,34 L8,-20 C12,-30 0,-38 -8,-30" fill="none" stroke="${COURO_CLARO}" stroke-width="3" stroke-linecap="round"/>
    <rect x="-3" y="-6" width="9" height="6" rx="2" fill="${VERMELHO}" ${C}/>
    <path d="M4,-12 L-14,-12" stroke="${T}" stroke-width="2.4" stroke-linecap="round"/>
    <ellipse cx="-12" cy="-16" rx="6" ry="10" transform="rotate(-60 -12 -16)" fill="${VERDE}" ${C}/>
    <ellipse cx="-22" cy="-6" rx="6" ry="10" transform="rotate(-80 -22 -6)" fill="${VERDE}" ${C}/>
    <ellipse cx="-18" cy="-26" rx="5" ry="9" transform="rotate(-30 -18 -26)" fill="${VERDE}" ${C}/>
    <circle cx="-22" cy="-20" r="2.6" fill="${OURO}"/>`,
  vitrine_de_feira: `
    <rect x="-26" y="-26" width="13" height="14" fill="${VERMELHO}"/>
    <rect x="-13" y="-26" width="13" height="14" fill="${PAPEL}"/>
    <rect x="0" y="-26" width="13" height="14" fill="${VERMELHO}"/>
    <rect x="13" y="-26" width="13" height="14" fill="${PAPEL}"/>
    <path d="M-26,-26 L26,-26 L26,-12 Q19.5,-4 13,-12 Q6.5,-4 0,-12 Q-6.5,-4 -13,-12 Q-19.5,-4 -26,-12 Z" fill="none" stroke="${T}" stroke-width="2.4" stroke-linejoin="round"/>
    <rect x="-24" y="2" width="48" height="26" rx="2" fill="${COURO_CLARO}" ${C}/>
    <path d="M-24,9 L24,9" stroke="${T}" stroke-width="2"/>
    <circle cx="-12" cy="-1" r="5" fill="${OURO}" ${C}/>
    <circle cx="0" cy="-2" r="5" fill="${VERDE}" ${C}/>
    <circle cx="12" cy="-1" r="5" fill="${VERMELHO}" ${C}/>
    <path d="M-22,-12 L-22,28 M22,-12 L22,28" stroke="${COURO}" stroke-width="4" stroke-linecap="round"/>`,

  // ---------- Causos ----------
  causo_ferreiro: `
    <path d="M-30,6 L26,6 C26,14 14,16 10,16 L10,26 L20,34 L-20,34 L-10,26 L-10,16 L-24,16 C-30,14 -34,10 -30,6 Z" fill="#4a4a4a" ${C}/>
    <path d="M-36,6 C-30,-2 -24,-2 -20,6" fill="#4a4a4a" ${C}/>
    <g transform="rotate(-30 6 -14)"><rect x="-2" y="-30" width="8" height="40" rx="3" fill="${COURO}" ${C}/><rect x="-14" y="-36" width="30" height="12" rx="3" fill="${PRATA_ESCURA}" ${C}/></g>
    <path d="M-20,-8 L-26,-14 M-14,-12 L-16,-20 M-26,0 L-34,-2" stroke="${OURO}" stroke-width="2.5" stroke-linecap="round"/>`,
  causo_lavadeira: `
    <path d="M-32,-2 L32,-2 L26,30 L-26,30 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-30,8 L30,8 M-28,20 L28,20" stroke="${T}" stroke-width="2"/>
    <ellipse cx="0" cy="-2" rx="32" ry="6" fill="#8fb4d0" ${C}/>
    ${([[-14, -12, 7], [4, -16, 9], [18, -10, 6], [-2, -26, 5]] as const).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e6f0f6" stroke="#7a9ab0" stroke-width="1.6"/>`).join('')}`,
  causo_gaiteiro: `
    <rect x="-36" y="-20" width="16" height="40" rx="3" fill="${VERMELHO}" ${C}/>
    <rect x="20" y="-20" width="16" height="40" rx="3" fill="${VERMELHO}" ${C}/>
    <path d="M-20,-18 L-14,18 L-8,-18 L-2,18 L4,-18 L10,18 L16,-18 L20,18" fill="none" stroke="${T}" stroke-width="2.4"/>
    <path d="M-20,-18 L20,-18 M-20,18 L20,18" stroke="${T}" stroke-width="2.4"/>
    ${[-12, -4, 4, 12].map((y) => `<circle cx="-28" cy="${y}" r="2.4" fill="${PAPEL}"/><circle cx="28" cy="${y}" r="2.4" fill="${PAPEL}"/>`).join('')}`,
  causo_benzedeira: `
    <path d="M0,34 L0,-10" stroke="#3b5a22" stroke-width="3"/>
    ${[[-10, 20, -50], [10, 12, 50], [-10, 2, -50], [10, -6, 50], [-6, -16, -30], [6, -22, 30]]
      .map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="10" ry="5" transform="rotate(${r} ${x} ${y})" fill="#6f9a4a" ${C}/>`)
      .join('')}
    <path d="M0,-40 L0,-26 M-7,-34 L7,-34" stroke="${OURO}" stroke-width="3.5" stroke-linecap="round"/>`,
  causo_contrabandista: `
    <path d="M-30,-10 L30,-10 L26,30 L-26,30 Z" fill="#7a6a4a" ${C}/>
    <path d="M-30,-10 C-20,-26 20,-26 30,-10" fill="#8a7a5a" ${C}/>
    <path d="M-22,4 L22,4" stroke="${T}" stroke-width="2"/>
    <rect x="-8" y="-2" width="16" height="12" rx="2" fill="${OURO}" ${C}/>
    <path d="M-36,-26 C-26,-34 -10,-36 4,-30" fill="none" stroke="${T}" stroke-width="2.5" stroke-dasharray="4 3"/>
    <circle cx="30" cy="-28" r="6" fill="#f6e3a0" stroke="${T}" stroke-width="1.6"/>`,
  causo_andarilho: `
    <path d="M-10,36 L10,-34" stroke="${COURO}" stroke-width="7" stroke-linecap="round"/>
    <path d="M-10,36 L10,-34" stroke="${T}" stroke-width="1.5" stroke-dasharray="2 6"/>
    <path d="M6,-26 C20,-30 26,-20 20,-10 C16,-4 8,-6 8,-14" fill="none" stroke="${COURO}" stroke-width="5" stroke-linecap="round"/>
    <path d="M-20,-4 C-30,-4 -30,12 -20,12 C-12,12 -12,-4 -20,-4 Z" fill="#c9a86a" ${C}/>
    <path d="M-20,-4 L-20,-10" stroke="${T}" stroke-width="2"/>
    <path d="M-30,30 L30,30" stroke="#7a6a4a" stroke-width="3" stroke-dasharray="6 4"/>`,
  causo_ferrador: `
    <g transform="rotate(15)">
      <path d="M-18,28 C-30,6 -26,-22 0,-22 C26,-22 30,6 18,28" fill="none" stroke="${T}" stroke-width="13" stroke-linecap="round"/>
      <path d="M-18,28 C-30,6 -26,-22 0,-22 C26,-22 30,6 18,28" fill="none" stroke="${PRATA_ESCURA}" stroke-width="8" stroke-linecap="round"/>
    </g>
    <g transform="rotate(-35 -4 -4)"><rect x="-6" y="-8" width="8" height="40" rx="3" fill="${COURO}" ${C}/><rect x="-16" y="-16" width="28" height="11" rx="3" fill="#4a4a4a" ${C}/></g>`,

  causo_payador: `
    <g transform="rotate(-30)">
      <rect x="-4" y="-44" width="8" height="40" rx="2" fill="#5a3a1a" ${C}/>
      <rect x="-6" y="-48" width="12" height="8" rx="2" fill="#3b2616" ${C}/>
      <path d="M0,-6 C-16,-8 -22,6 -14,14 C-24,22 -18,40 0,40 C18,40 24,22 14,14 C22,6 16,-8 0,-6 Z" fill="${COURO_CLARO}" ${C}/>
      <circle cx="0" cy="14" r="6" fill="${T}"/>
      <path d="M-1.5,-40 L-1.5,32 M1.5,-40 L1.5,32" stroke="${PAPEL}" stroke-width="0.9"/>
      <rect x="-8" y="28" width="16" height="4" fill="${T}"/>
    </g>`,

  causo_garimpeiro: `
    <path d="M-34,20 C-30,6 30,6 34,20 C30,32 -30,32 -34,20 Z" fill="#7a6a4a" ${C}/>
    <ellipse cx="0" cy="18" rx="26" ry="7" fill="#5a8ab0" stroke="${T}" stroke-width="1.6"/>
    ${([[-10, 16], [4, 20], [12, 15]] as const).map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="${OURO}" stroke="${T}" stroke-width="1.2"/>`).join('')}
    <g transform="rotate(-25 0 -12)"><rect x="-3" y="-38" width="6" height="34" rx="2" fill="${COURO}" ${C}/><path d="M-16,-38 C-8,-46 8,-46 16,-38 L12,-34 C6,-38 -6,-38 -12,-34 Z" fill="${PRATA_ESCURA}" ${C}/></g>`,
  causo_padre: `
    <path d="M-24,36 L-18,-4 C-14,-14 14,-14 18,-4 L24,36 Z" fill="#2b2b2b" ${C}/>
    <circle cx="0" cy="-20" r="11" fill="#e8c39a" ${C}/>
    <rect x="-6" y="-8" width="12" height="5" fill="${PAPEL}" stroke="${T}" stroke-width="1.4"/>
    <path d="M0,4 L0,26 M-8,12 L8,12" stroke="${OURO}" stroke-width="4" stroke-linecap="round"/>`,
  causo_pedreiro: `
    ${([[-30, 14], [-6, 14], [18, 14], [-18, -2], [6, -2]] as const).map(([x, y]) => `<rect x="${x}" y="${y}" width="22" height="14" rx="2" fill="#9a9a90" ${C}/>`).join('')}
    <g transform="rotate(30 20 -20)"><path d="M10,-34 L30,-34 L20,-20 Z" fill="${PRATA}" ${C}/><rect x="17" y="-20" width="6" height="18" rx="2" fill="${COURO}" ${C}/></g>`,
  causo_vidraceiro: `
    <path d="M-26,-30 L26,-30 L26,30 L-26,30 Z" fill="#cfe6f2" ${C}/>
    <path d="M-26,-30 L26,30 M26,-30 L-26,30" stroke="${COURO}" stroke-width="3"/>
    <path d="M-16,-20 L-6,-26 M10,14 L18,8" stroke="#ffffff" stroke-width="3" stroke-linecap="round"/>
    <path d="M-2,-6 L6,-2 L0,6 L-8,2 Z" fill="#9ccbe4" stroke="${T}" stroke-width="1.4"/>`,
  causo_mascarado: `
    <path d="M-36,-8 C-26,-20 -8,-18 0,-10 C8,-18 26,-20 36,-8 C34,12 18,18 0,8 C-18,18 -34,12 -36,-8 Z" fill="#3b2a5a" ${C}/>
    <ellipse cx="-16" cy="-4" rx="8" ry="5" fill="${PAPEL}" stroke="${T}" stroke-width="1.6"/>
    <ellipse cx="16" cy="-4" rx="8" ry="5" fill="${PAPEL}" stroke="${T}" stroke-width="1.6"/>
    <path d="M-30,16 C-24,28 -12,34 -4,30 M30,16 C24,28 12,34 4,30" fill="none" stroke="${VERMELHO}" stroke-width="3"/>
    <path d="M0,-30 L4,-20 L14,-20 L6,-14 L9,-4 L0,-10 L-9,-4 L-6,-14 L-14,-20 L-4,-20 Z" fill="${OURO}" stroke="${T}" stroke-width="1.4" transform="translate(0,-8) scale(0.6)"/>`,
  causo_tropeiro: `
    <path d="M-34,10 C-34,-6 -20,-14 -6,-12 L20,-14 C32,-14 36,-4 34,8 L30,12 L-30,14 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M24,-14 C26,-24 34,-28 38,-22 L36,-10" fill="${COURO_CLARO}" ${C}/>
    ${[-24, -8, 12, 26].map((x) => `<path d="M${x},12 L${x},34" stroke="${T}" stroke-width="5" stroke-linecap="round"/>`).join('')}
    <rect x="-20" y="-26" width="18" height="14" rx="2" fill="#7a6a4a" ${C}/>
    <rect x="0" y="-26" width="18" height="14" rx="2" fill="#7a6a4a" ${C}/>
    <circle cx="9" cy="-19" r="3" fill="${OURO}" stroke="${T}" stroke-width="1.2"/>`,
  causo_contador: `
    <path d="M-34,-24 C-18,-30 -6,-26 0,-20 C6,-26 18,-30 34,-24 L34,24 C18,18 6,22 0,28 C-6,22 -18,18 -34,24 Z" fill="${PAPEL}" ${C}/>
    <path d="M0,-20 L0,28" stroke="${T}" stroke-width="2"/>
    ${[-12, -4, 4, 12].map((y) => `<path d="M-28,${y} L-6,${y + 2} M6,${y + 2} L28,${y}" stroke="#b09a7a" stroke-width="2"/>`).join('')}
    <path d="M22,-40 C30,-40 32,-30 26,-26 L20,-22 L22,-28 C16,-30 16,-40 22,-40 Z" fill="${PAPEL}" stroke="${T}" stroke-width="1.6"/>`,
  causo_compadre: `
    <path d="M-36,-6 L-14,-6 L-4,4 L-14,16 L-36,14 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M36,-6 L14,-6 L0,6 L14,16 L36,14 Z" fill="#8a5a32" ${C}/>
    <path d="M-12,2 L2,-8 L14,4 L2,14 Z" fill="#e8c39a" ${C}/>
    <path d="M-6,8 L2,14 M0,3 L8,9" stroke="${T}" stroke-width="2" stroke-linecap="round"/>
    <path d="M0,-34 L0,-22 M-14,-28 L-8,-20 M14,-28 L8,-20" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`,
  causo_casamenteira: `
    <circle cx="-11" cy="6" r="19" fill="none" stroke="${T}" stroke-width="10"/>
    <circle cx="-11" cy="6" r="19" fill="none" stroke="${OURO}" stroke-width="5"/>
    <circle cx="13" cy="6" r="19" fill="none" stroke="${T}" stroke-width="10"/>
    <circle cx="13" cy="6" r="19" fill="none" stroke="${OURO}" stroke-width="5"/>
    <path d="M1,-18 C-14,-28 -10,-40 1,-32 C12,-40 16,-28 1,-18 Z" fill="${VERMELHO}" ${C}/>`,
  causo_aparte: `
    ${[-30, 30].map((x) => `<rect x="${x - 4}" y="-20" width="8" height="52" fill="${COURO}" ${C}/>`).join('')}
    <path d="M-30,-8 L-6,-16 M-30,14 L-6,6" stroke="${T}" stroke-width="8" stroke-linecap="round"/>
    <path d="M-30,-8 L-6,-16 M-30,14 L-6,6" stroke="${COURO_CLARO}" stroke-width="4" stroke-linecap="round"/>
    <path d="M-12,-32 L14,-32 M8,-40 L18,-32 L8,-24" fill="none" stroke="${VERMELHO}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`,
  causo_boiada: `
    ${([[-18, -14, 0.8], [18, -14, 0.8], [0, 12, 1.15]] as const)
      .map(
        ([x, y, e]) => `<g transform="translate(${x} ${y}) scale(${e})">
      <path d="M-10,-8 C-20,-10 -22,-18 -18,-22 M10,-8 C20,-10 22,-18 18,-22" fill="none" stroke="${T}" stroke-width="4" stroke-linecap="round"/>
      <path d="M-11,-10 L11,-10 L8,14 C4,20 -4,20 -8,14 Z" fill="${COURO_CLARO}" ${C}/>
      <ellipse cx="0" cy="13" rx="8" ry="6" fill="${PAPEL}" stroke="${T}" stroke-width="1.6"/>
      <circle cx="-4" cy="-1" r="2" fill="${T}"/><circle cx="4" cy="-1" r="2" fill="${T}"/></g>`,
      )
      .join('')}`,
  causo_guasqueiro: `
    <path d="M-30,24 C-40,-6 -6,-12 0,6 C6,24 -30,30 -22,4 C-16,-20 16,-34 30,-22" fill="none" stroke="${T}" stroke-width="10" stroke-linecap="round"/>
    <path d="M-30,24 C-40,-6 -6,-12 0,6 C6,24 -30,30 -22,4 C-16,-20 16,-34 30,-22" fill="none" stroke="${COURO_CLARO}" stroke-width="5" stroke-linecap="round" stroke-dasharray="7 3"/>
    <path d="M12,34 L34,6" stroke="${PRATA_ESCURA}" stroke-width="7" stroke-linecap="round"/>
    <path d="M10,37 L18,27" stroke="${COURO}" stroke-width="10" stroke-linecap="round"/>`,
  causo_bombeiro: `
    <path d="M-36,0 C-26,-18 26,-18 36,0 C26,18 -26,18 -36,0 Z" fill="${PAPEL}" ${C}/>
    <circle cx="0" cy="0" r="12" fill="${AZUL}" ${C}/>
    <circle cx="0" cy="0" r="5" fill="${T}"/>
    <circle cx="4" cy="-4" r="2.4" fill="#ffffff"/>
    <path d="M-30,-20 L-22,-14 M30,-20 L22,-14 M0,-26 L0,-18" stroke="${T}" stroke-width="2.4" stroke-linecap="round"/>`,
  causo_carreira: `
    <path d="M-36,6 C-30,-8 -14,-12 0,-10 L18,-14 C26,-22 34,-20 36,-12 L30,-6 C30,6 20,10 10,8 L-10,10 C-20,14 -30,14 -36,6 Z" fill="#7a4a2a" ${C}/>
    <path d="M-30,10 L-40,24 M-18,12 L-14,30 M14,8 L24,26 M22,6 L36,18" stroke="${T}" stroke-width="4.5" stroke-linecap="round"/>
    <path d="M18,-14 C14,-22 18,-30 24,-28" fill="none" stroke="${T}" stroke-width="3"/>
    <path d="M-40,-24 L-22,-24 M-44,-16 L-30,-16" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`,
  causo_romaria: `
    <path d="M-6,36 L-6,-14 L6,-14 L6,36 Z" fill="${COURO}" ${C}/>
    <path d="M-24,-20 L24,-20 L24,-8 L-24,-8 Z" fill="${COURO}" ${C}/>
    <path d="M0,-40 L0,-26 M-7,-34 L7,-34" stroke="${OURO}" stroke-width="3.5" stroke-linecap="round"/>
    ${[-30, 30].map((x) => `<path d="M${x},36 L${x},16" stroke="${T}" stroke-width="2"/><path d="M${x},14 C${x - 4},8 ${x - 2},2 ${x},-2 C${x + 2},2 ${x + 4},8 ${x},14 Z" fill="#f0a030" stroke="${T}" stroke-width="1.4"/>`).join('')}`,

  // ---------- Visagens ----------
  causo_corpo_seco: `
    <path d="M-10,36 L-6,0 L-20,-10 M-6,0 L6,0 L20,-12 M6,0 L10,36" fill="none" stroke="#8a7a5a" stroke-width="5" stroke-linecap="round"/>
    <path d="M-6,0 L-4,-20 L4,-20 L6,0" fill="#8a7a5a" ${C}/>
    <circle cx="0" cy="-28" r="10" fill="#d8cfb8" ${C}/>
    <circle cx="-4" cy="-29" r="2.6" fill="${T}"/><circle cx="4" cy="-29" r="2.6" fill="${T}"/>
    <path d="M24,-36 L24,-14 M18,-20 L30,-20" stroke="${PRATA}" stroke-width="4" stroke-linecap="round"/>`,
  causo_boiuna: `
    <path d="M-34,28 C-40,8 -18,6 -14,20 C-10,32 10,30 8,14 C6,-2 -16,-6 -12,-22 C-8,-36 18,-38 24,-24" fill="none" stroke="#2f4a3a" stroke-width="13" stroke-linecap="round"/>
    <path d="M-34,28 C-40,8 -18,6 -14,20 C-10,32 10,30 8,14 C6,-2 -16,-6 -12,-22 C-8,-36 18,-38 24,-24" fill="none" stroke="#5e8a6a" stroke-width="8" stroke-linecap="round"/>
    <circle cx="22" cy="-28" r="2.4" fill="#ffd76a"/>
    <path d="M28,-22 L36,-20 M36,-20 L40,-24 M36,-20 L40,-16" stroke="${VERMELHO}" stroke-width="2" stroke-linecap="round"/>`,
  causo_caipora: `
    <path d="M-20,36 L-14,0 C-14,-12 14,-12 14,0 L20,36 Z" fill="#6b4423" ${C}/>
    <circle cx="0" cy="-18" r="12" fill="#a0602a" ${C}/>
    <path d="M-12,-26 C-16,-40 -4,-40 -6,-30 M12,-26 C16,-40 4,-40 6,-30 M0,-30 C0,-44 10,-42 4,-32" fill="none" stroke="#d65a2a" stroke-width="4" stroke-linecap="round"/>
    <circle cx="-4" cy="-18" r="2" fill="${T}"/><circle cx="4" cy="-18" r="2" fill="${T}"/>
    <path d="M-30,10 L-22,16 M30,10 L22,16 M-34,-2 L-24,2 M34,-2 L24,2" stroke="${OURO}" stroke-width="2.5" stroke-linecap="round"/>`,
  causo_curupira: `
    <path d="M-14,30 L-10,-2 C-10,-12 10,-12 10,-2 L14,30" fill="#5e8a3a" ${C}/>
    <circle cx="0" cy="-18" r="11" fill="#c47a4a" ${C}/>
    <path d="M-12,-24 C-20,-36 -4,-34 -8,-28 C-4,-40 8,-38 6,-28 C10,-36 22,-34 12,-24" fill="#d65a2a" ${C}/>
    <path d="M-14,30 L-24,34 L-14,38 M14,30 L24,34 L14,38" fill="#c47a4a" ${C}/>
    <path d="M-30,38 L-22,38 M22,38 L30,38" stroke="${T}" stroke-width="2"/>`,
  causo_pisadeira: `
    <path d="M-30,36 C-36,10 -30,-24 0,-30 C30,-24 36,10 30,36 Z" fill="#4a4060" ${C}/>
    <circle cx="0" cy="-12" r="12" fill="#cfc6d8" ${C}/>
    <path d="M-8,-14 L-2,-12 M8,-14 L2,-12" stroke="${T}" stroke-width="2.4" stroke-linecap="round"/>
    <path d="M-5,-4 C-2,-2 2,-2 5,-4" fill="none" stroke="${T}" stroke-width="2"/>
    <path d="M-12,-24 C-24,-34 -10,-44 0,-34 C10,-44 24,-34 12,-24" fill="#2a2438" ${C}/>
    <path d="M-20,14 L-30,26 M20,14 L30,26" stroke="#cfc6d8" stroke-width="4" stroke-linecap="round"/>`,
  causo_anhanga: `
    <path d="M-20,30 C-30,10 -24,-10 -10,-16 L10,-16 C24,-10 30,10 20,30 Z" fill="#f4f0e6" ${C}/>
    <circle cx="0" cy="-22" r="10" fill="#f4f0e6" ${C}/>
    <path d="M-8,-28 C-20,-36 -24,-44 -16,-44 C-10,-44 -10,-36 -6,-32 M8,-28 C20,-36 24,-44 16,-44 C10,-44 10,-36 6,-32" fill="none" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <circle cx="-4" cy="-22" r="2.2" fill="${VERMELHO}"/><circle cx="4" cy="-22" r="2.2" fill="${VERMELHO}"/>
    ${[-34, 34].map((x) => `<path d="M${x},-6 L${x},6 M${x - 6},0 L${x + 6},0" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`).join('')}`,

  causo_caa_yari: `
    <path d="M0,36 L0,-6" stroke="#3b5a22" stroke-width="4"/>
    ${[[-16, 26, -40], [16, 18, 40], [-18, 8, -30], [18, -2, 30]].map(([x, y, r]) => `<ellipse cx="${x}" cy="${y}" rx="14" ry="6" transform="rotate(${r} ${x} ${y})" fill="#6f9a4a" ${C}/>`).join('')}
    <path d="M-14,-12 C-18,-42 18,-42 14,-12 L20,4 L8,-6 L-8,-6 L-20,4 Z" fill="#3b2616" ${C}/>
    <circle cx="0" cy="-20" r="10" fill="#e8c39a" ${C}/>
    <circle cx="-3.5" cy="-21" r="1.8" fill="${T}"/><circle cx="3.5" cy="-21" r="1.8" fill="${T}"/>
    <circle cx="10" cy="-30" r="5" fill="${PAPEL}" stroke="${T}" stroke-width="1.4"/>`,
  causo_angoera: `
    <path d="M-22,34 C-28,4 -22,-32 0,-36 C22,-32 28,4 22,34 L12,26 L4,36 L-4,26 L-12,36 Z" fill="#f4f0e6" ${C}/>
    <circle cx="-8" cy="-18" r="3.4" fill="${T}"/><circle cx="8" cy="-18" r="3.4" fill="${T}"/>
    <ellipse cx="0" cy="-6" rx="5" ry="6" fill="${T}"/>
    <path d="M-30,6 C-30,-2 -18,-2 -18,6 C-24,8 -24,14 -18,16 C-18,24 -30,24 -30,16 C-26,14 -26,8 -30,6 Z" fill="${COURO_CLARO}" ${C}/>
    <path d="M-24,4 L-24,-16" stroke="${T}" stroke-width="3" stroke-linecap="round"/>
    <path d="M28,-34 L28,-18 C28,-12 18,-12 20,-18 C22,-22 28,-20 28,-18 M28,-34 L36,-28" fill="none" stroke="${OURO}" stroke-width="3" stroke-linecap="round"/>`,
  causo_ao_ao: `
    ${([[-22, 4, 14], [0, -10, 18], [22, 4, 14], [-10, 14, 16], [12, 14, 16]] as const).map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#d8cfb8" ${C}/>`).join('')}
    <path d="M-18,-18 C-32,-24 -34,-36 -26,-40 M18,-18 C32,-24 34,-36 26,-40" fill="none" stroke="${T}" stroke-width="5" stroke-linecap="round"/>
    <ellipse cx="0" cy="2" rx="17" ry="21" fill="#4a4a4a" ${C}/>
    <circle cx="-7" cy="-5" r="3.6" fill="${VERMELHO}"/><circle cx="7" cy="-5" r="3.6" fill="${VERMELHO}"/>
    <path d="M-10,10 L-6,17 L-2,10 L2,17 L6,10 L10,17" fill="none" stroke="${PAPEL}" stroke-width="2.6" stroke-linejoin="round"/>
    ${[-20, -6, 8, 22].map((x) => `<path d="M${x},28 L${x},38" stroke="${T}" stroke-width="5" stroke-linecap="round"/>`).join('')}`,

  // ---------- Benzedura ----------
  benzedura: `
    <path d="M-12,34 L12,34 L10,-4 L-10,-4 Z" fill="${PAPEL}" ${C}/>
    <path d="M-10,6 L10,6" stroke="#d9c9a3" stroke-width="3"/>
    <path d="M0,-4 L0,-10" stroke="${T}" stroke-width="2"/>
    <path d="M0,-12 C-8,-22 -4,-32 0,-40 C4,-32 8,-22 0,-12 Z" fill="#f0a030" ${C}/>
    <path d="M0,-16 C-3,-22 -2,-27 0,-31 C2,-27 3,-22 0,-16 Z" fill="#ffe58a"/>
    <path d="M-26,-6 L-18,-6 M18,-6 L26,-6 M-22,-24 L-16,-18 M22,-24 L16,-18" stroke="${OURO}" stroke-width="2.5" stroke-linecap="round"/>`,
};

/** Matiz (0–360), saturação e claridade percebida de uma cor. */
function medir(hex: string): { h: number; s: number; y: number } {
  const cheio = hex.length === 4 ? hex.slice(1).replace(/./g, '$&$&') : hex.slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(cheio.slice(i, i + 2), 16) / 255) as [number, number, number];
  const M = Math.max(r, g, b);
  const m = Math.min(r, g, b);
  const d = M - m;
  const l = (M + m) / 2;
  let h = 0;
  if (d) h = (M === r ? ((g - b) / d) % 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60;
  return { h: h < 0 ? h + 360 : h, s: d ? d / (1 - Math.abs(2 * l - 1)) : 0, y: 0.3 * r + 0.59 * g + 0.11 * b };
}

/** Passa cada cor do desenho para uma das quatro tintas da gravura. */
function entintar(cor: string): string {
  const { h, s, y } = medir(cor);
  if (s > 0.35 && (h < 16 || h > 345) && y < 0.55) return PALETA.colorado;
  if (s > 0.25 && h > 70 && h < 160) return y < 0.36 ? PALETA.tinta : PALETA.campo;
  if (s < 0.2 && y < 0.7) return PALETA.tinta;
  return y > 0.5 ? PALETA.papel : PALETA.tinta;
}

/** Os desenhos acima têm cor solta; aqui viram gravura, com o traço mais grosso e sem transparência. */
export function svgIcone(id: string): string {
  const desenho = ICONES[id]!
    .replace(/#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b/g, entintar)
    .replace(/opacity="[^"]*"/g, '')
    .replace(/stroke-width="(1(\.\d+)?|2(\.\d+)?)"/g, 'stroke-width="3.6"');
  return folha('-48 -48 96 96', desenho);
}
