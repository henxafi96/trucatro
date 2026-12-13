/**
 * Ícones dos amuletos, causos e benzeduras. Cada desenho cabe num círculo de raio ~40
 * centrado em (0, 0); o jogo põe o ícone sobre um disco de papel com a cor da raridade em volta.
 */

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
      ${[[-27, 14], [-29, -6], [-18, -24], [18, -24], [29, -6], [27, 14]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.2" fill="${T}"/>`).join('')}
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
  chiripa: `
    <path d="M-34,-24 L34,-24 L30,30 C14,22 -14,22 -30,30 Z" fill="${AZUL}" ${C}/>
    ${[-14, -2, 10, 22].map((y) => `<path d="M-32,${y} C-12,${y + 4} 12,${y + 4} 32,${y}" fill="none" stroke="#e9c46a" stroke-width="2.4"/>`).join('')}
    <rect x="-36" y="-30" width="72" height="9" rx="2" fill="${VERMELHO}" ${C}/>
    <path d="M-24,30 L-24,38 M-12,27 L-12,36 M0,26 L0,35 M12,27 L12,36 M24,30 L24,38" stroke="${T}" stroke-width="2"/>`,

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
    ${[[-14, -12, 7], [4, -16, 9], [18, -10, 6], [-2, -26, 5]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#e6f0f6" stroke="#7a9ab0" stroke-width="1.6"/>`).join('')}`,
  causo_gaiteiro: `
    <rect x="-36" y="-20" width="16" height="40" rx="3" fill="${VERMELHO}" ${C}/>
    <rect x="20" y="-20" width="16" height="40" rx="3" fill="${VERMELHO}" ${C}/>
    <path d="M-20,-18 L-14,18 L-8,-18 L-2,18 L4,-18 L10,18 L16,-18 L20,18" fill="none" stroke="${T}" stroke-width="2.4"/>
    <path d="M-20,-18 L20,-18 M-20,18 L20,18" stroke="${T}" stroke-width="2.4"/>
    ${[-12, -4, 4, 12].map((y) => `<circle cx="-28" cy="${y}" r="2.4" fill="${PAPEL}"/><circle cx="28" cy="${y}" r="2.4" fill="${PAPEL}"/>`).join('')}`,
  causo_carneador: `
    <path d="M-30,24 C-34,4 -20,-18 4,-22 C24,-24 34,-8 30,10 C26,26 -6,34 -30,24 Z" fill="#c4574a" ${C}/>
    <path d="M-18,14 C-10,2 6,-4 20,-2" fill="none" stroke="${PAPEL}" stroke-width="4"/>
    <circle cx="16" cy="10" r="5" fill="${PAPEL}" ${C}/>
    <g transform="rotate(35 -6 -24)"><path d="M-14,-40 L10,-40 L10,-20 L-14,-24 Z" fill="${PRATA}" ${C}/><rect x="10" y="-34" width="18" height="7" rx="3" fill="${COURO}" ${C}/></g>`,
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
  causo_peregrino: `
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

  // ---------- Benzedura ----------
  benzedura: `
    <path d="M-12,34 L12,34 L10,-4 L-10,-4 Z" fill="${PAPEL}" ${C}/>
    <path d="M-10,6 L10,6" stroke="#d9c9a3" stroke-width="3"/>
    <path d="M0,-4 L0,-10" stroke="${T}" stroke-width="2"/>
    <path d="M0,-12 C-8,-22 -4,-32 0,-40 C4,-32 8,-22 0,-12 Z" fill="#f0a030" ${C}/>
    <path d="M0,-16 C-3,-22 -2,-27 0,-31 C2,-27 3,-22 0,-16 Z" fill="#ffe58a"/>
    <path d="M-26,-6 L-18,-6 M18,-6 L26,-6 M-22,-24 L-16,-18 M22,-24 L16,-18" stroke="${OURO}" stroke-width="2.5" stroke-linecap="round"/>`,
};

export function svgIcone(id: string, tamanho = 160): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-46 -46 92 92" width="${tamanho}" height="${tamanho}">${ICONES[id]}</svg>`;
}
