/**
 * Retratos dos adversários: o Peão, o Capataz, os 10 Patrões e as 4 Assombrações.
 * Cada retrato é um medalhão 200 × 200, no estilo sóbrio das figuras das cartas.
 */

const T = '#3b2616';
const C = `stroke="${T}" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"`;

function escurecer(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.round(v * (1 - k)));
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}
function clarear(hex: string, k: number): string {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.round(v + (255 - v) * k);
  return `#${[(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => f(v).toString(16).padStart(2, '0')).join('')}`;
}

type Chapeu = 'aba' | 'aba_larga' | 'quepe' | 'boina' | 'cartola' | 'coco' | 'palha' | 'lenco' | 'nenhum';
type Bigode = 'nenhum' | 'escuro' | 'branco' | 'fino' | 'enrolado' | 'grande';
type Roupa = 'poncho' | 'terno' | 'farda' | 'avental' | 'xale' | 'camisa';

interface Pessoa {
  pele: string;
  cabelo: string;
  chapeu: Chapeu;
  corChapeu: string;
  faixa?: string;
  bigode: Bigode;
  barba?: 'cheia' | 'curta' | 'por_fazer';
  roupa: Roupa;
  corRoupa: string;
  lenco?: string;
  oculos?: boolean;
  monoculo?: boolean;
  mulher?: boolean;
  careca?: boolean;
  sorriso?: boolean;
  bravo?: boolean;
  extra?: string;
}

/** Corpo e roupa (ombros na parte de baixo do medalhão). */
function corpo(p: Pessoa): string {
  const r = p.corRoupa;
  const base = 'M28,200 C30,160 58,142 100,140 C142,142 170,160 172,200 Z';
  let s = `<rect x="88" y="118" width="24" height="28" fill="${escurecer(p.pele, 0.15)}"/>`;
  s += `<path d="${base}" fill="${r}" stroke="${escurecer(r, 0.5)}" stroke-width="2"/>`;
  if (p.roupa === 'poncho') {
    s += `<path d="M36,178 C60,160 140,160 164,178" fill="none" stroke="${clarear(r, 0.2)}" stroke-width="5"/>`;
    s += `<path d="M32,190 C60,172 140,172 168,190" fill="none" stroke="${escurecer(r, 0.3)}" stroke-width="3"/>`;
  } else if (p.roupa === 'terno' || p.roupa === 'farda') {
    s += `<path d="M84,142 L100,186 L116,142 Z" fill="#f2ede0" stroke="${T}" stroke-width="1.5"/>`;
    s += `<path d="M70,146 L100,200 M130,146 L100,200" stroke="${escurecer(r, 0.5)}" stroke-width="2"/>`;
    if (p.roupa === 'terno') s += `<path d="M96,148 L100,176 L104,148 Z" fill="#5a1f1f"/>`;
    else s += `<path d="M100,152 L100,200" stroke="#c9a227" stroke-width="2" stroke-dasharray="2 8"/><path d="M56,150 L76,146 M144,150 L124,146" stroke="#c9a227" stroke-width="4" stroke-linecap="round"/>`;
  } else if (p.roupa === 'avental') {
    s += `<path d="M66,152 L134,152 L140,200 L60,200 Z" fill="#e8e0cc" stroke="${T}" stroke-width="1.6"/>`;
    s += `<path d="M66,152 L80,142 M134,152 L120,142" stroke="#e8e0cc" stroke-width="4"/>`;
  } else if (p.roupa === 'xale') {
    s += `<path d="M40,170 C70,150 130,150 160,170 L100,200 Z" fill="${clarear(r, 0.15)}" stroke="${escurecer(r, 0.5)}" stroke-width="1.6"/>`;
    s += `<path d="M60,178 L66,190 M80,186 L84,198 M120,186 L116,198 M140,178 L134,190" stroke="${escurecer(r, 0.4)}" stroke-width="2"/>`;
  } else {
    s += `<path d="M86,142 L100,158 L114,142" fill="none" stroke="${escurecer(r, 0.5)}" stroke-width="2"/>`;
  }
  if (p.lenco) {
    s += `<path d="M82,138 L118,138 L100,160 Z" fill="${p.lenco}" stroke="${escurecer(p.lenco, 0.4)}" stroke-width="1.4"/>`;
    s += `<circle cx="100" cy="142" r="4.5" fill="${p.lenco}" stroke="${escurecer(p.lenco, 0.4)}" stroke-width="1.2"/>`;
  }
  return s;
}

function rosto(p: Pessoa): string {
  const pele = p.pele;
  let s = '';
  if (p.mulher) {
    // Cabelo comprido atrás do rosto.
    s += `<path d="M76,96 C68,124 70,146 80,152 L88,146 C82,130 82,112 84,100 Z" fill="${p.cabelo}" ${C}/>`;
    s += `<path d="M124,96 C132,124 130,146 120,152 L112,146 C118,130 118,112 116,100 Z" fill="${p.cabelo}" ${C}/>`;
  }
  s += `<ellipse cx="78" cy="104" rx="5" ry="8" fill="${pele}" ${C}/><ellipse cx="122" cy="104" rx="5" ry="8" fill="${pele}" ${C}/>`;
  s += `<ellipse cx="100" cy="102" rx="23" ry="27" fill="${pele}" ${C}/>`;
  if (p.barba === 'por_fazer') {
    for (let i = 0; i < 26; i++) {
      const a = Math.PI * (0.1 + (0.8 * i) / 25);
      s += `<circle cx="${(100 + Math.cos(a) * 19).toFixed(1)}" cy="${(106 + Math.sin(a) * 18).toFixed(1)}" r="0.9" fill="${T}" opacity="0.55"/>`;
    }
  }
  if (!p.careca && !p.mulher && p.chapeu !== 'lenco') {
    s += `<path d="M77,96 L77,110 L81,110 L81,94 Z M123,96 L123,110 L119,110 L119,94 Z" fill="${p.cabelo}"/>`;
  }
  if (p.mulher) {
    s += `<path d="M77,96 C78,76 122,76 123,96 C114,86 86,86 77,96 Z" fill="${p.cabelo}" ${C}/>`;
    s += `<circle cx="76" cy="114" r="2.6" fill="#c9a227"/><circle cx="124" cy="114" r="2.6" fill="#c9a227"/>`;
  }
  const sob = p.bravo ? ['M86,91 L97,95', 'M103,95 L114,91'] : ['M86,93 Q91,89 97,92', 'M103,92 Q109,89 114,93'];
  const corSob = p.cabelo === '#dcd6c8' ? '#8a8070' : escurecer(p.cabelo, 0.1);
  s += sob.map((d) => `<path d="${d}" fill="none" stroke="${corSob}" stroke-width="2.4" stroke-linecap="round"/>`).join('');
  s += `<ellipse cx="91" cy="99" rx="2.2" ry="2.5" fill="${T}"/><ellipse cx="109" cy="99" rx="2.2" ry="2.5" fill="${T}"/>`;
  s += `<path d="M100,100 Q104,110 98,112" fill="none" stroke="${escurecer(pele, 0.35)}" stroke-width="1.8" stroke-linecap="round"/>`;
  s += p.sorriso
    ? `<path d="M90,118 Q100,126 110,118" fill="#6b2f22" stroke="${T}" stroke-width="1.5"/>`
    : `<path d="M93,120 Q100,122 107,120" fill="none" stroke="#6b3a2a" stroke-width="1.8" stroke-linecap="round"/>`;
  if (p.barba === 'cheia') {
    s += `<path d="M78,104 C78,130 90,142 100,142 C110,142 122,130 122,104 C118,120 110,124 100,124 C90,124 82,120 78,104 Z" fill="${p.cabelo}" ${C}/>`;
  } else if (p.barba === 'curta') {
    s += `<path d="M92,124 C94,132 106,132 108,124 C104,128 96,128 92,124 Z" fill="${p.cabelo}" ${C}/>`;
  }
  const corBigode = p.bigode === 'branco' ? '#e6e0d2' : p.cabelo;
  if (p.bigode === 'escuro' || p.bigode === 'branco') {
    s += `<path d="M85,118 C90,111 97,112 100,114 C103,112 110,111 115,118 C109,117 104,116 100,116 C96,116 91,117 85,118 Z" fill="${corBigode}" ${C}/>`;
  } else if (p.bigode === 'grande') {
    s += `<path d="M80,122 C86,110 96,111 100,114 C104,111 114,110 120,122 C112,118 106,118 100,117 C94,118 88,118 80,122 Z" fill="${corBigode}" ${C}/>`;
  } else if (p.bigode === 'fino') {
    s += `<path d="M88,116 Q94,113 100,115 Q106,113 112,116" fill="none" stroke="${corBigode}" stroke-width="2.4" stroke-linecap="round"/>`;
  } else if (p.bigode === 'enrolado') {
    s += `<path d="M100,115 C94,112 86,112 82,116 C80,112 84,108 86,111 M100,115 C106,112 114,112 118,116 C120,112 116,108 114,111" fill="none" stroke="${corBigode}" stroke-width="3" stroke-linecap="round"/>`;
  }
  if (p.oculos) {
    s += `<circle cx="91" cy="99" r="7" fill="#dfe8ee" fill-opacity="0.35" stroke="${T}" stroke-width="1.8"/><circle cx="109" cy="99" r="7" fill="#dfe8ee" fill-opacity="0.35" stroke="${T}" stroke-width="1.8"/><path d="M98,99 L102,99" stroke="${T}" stroke-width="1.8"/>`;
  }
  if (p.monoculo) {
    s += `<circle cx="109" cy="99" r="7.5" fill="#dfe8ee" fill-opacity="0.35" stroke="#c9a227" stroke-width="2"/><path d="M116,102 C122,120 120,140 116,150" fill="none" stroke="#c9a227" stroke-width="1.2"/>`;
  }
  return s;
}

function chapeu(p: Pessoa): string {
  const c = p.corChapeu;
  const e = escurecer(c, 0.45);
  const faixa = p.faixa ?? escurecer(c, 0.3);
  switch (p.chapeu) {
    case 'aba':
      return `<path d="M76,82 C75,62 84,52 100,52 C116,52 125,62 124,82 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        <path d="M76.5,74 L123.5,74 L124,82 L76,82 Z" fill="${faixa}"/>
        <ellipse cx="100" cy="82" rx="46" ry="9" fill="${c}" stroke="${e}" stroke-width="2"/>
        <path d="M88,55 Q100,62 112,55" fill="none" stroke="${e}" stroke-width="1.6"/>`;
    case 'aba_larga':
      return `<path d="M74,82 C73,60 84,50 100,50 C116,50 127,60 126,82 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        <path d="M74.5,73 L125.5,73 L126,82 L74,82 Z" fill="${faixa}"/>
        <ellipse cx="100" cy="83" rx="62" ry="11" fill="${c}" stroke="${e}" stroke-width="2"/>`;
    case 'palha':
      return `<path d="M76,82 C76,64 86,56 100,56 C114,56 124,64 124,82 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        <ellipse cx="100" cy="82" rx="52" ry="9" fill="${c}" stroke="${e}" stroke-width="2"/>
        ${Array.from({ length: 9 }, (_, i) => `<path d="M${54 + i * 11.5},84 L${58 + i * 11.5},79" stroke="${e}" stroke-width="1.2"/>`).join('')}
        <path d="M76.5,76 L123.5,76" stroke="${faixa}" stroke-width="4"/>`;
    case 'quepe':
      return `<path d="M74,80 C72,62 84,54 100,54 C118,54 130,62 126,80 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        <path d="M74,80 L126,80 L124,86 L76,86 Z" fill="${faixa}" stroke="${e}" stroke-width="1.5"/>
        <path d="M78,86 C88,96 112,96 122,86 Z" fill="#1a1a1a"/>
        <path d="M100,62 L103,69 L110,69 L104.5,73 L106.5,80 L100,76 L93.5,80 L95.5,73 L90,69 L97,69 Z" fill="#e8b923" stroke="#8a5a08" stroke-width="1"/>`;
    case 'boina':
      return `<path d="M72,84 C66,66 84,56 104,58 C126,60 134,72 128,84 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        <path d="M76,84 L124,84" stroke="${e}" stroke-width="3"/><path d="M102,58 L104,52" stroke="${e}" stroke-width="3" stroke-linecap="round"/>`;
    case 'cartola':
      return `<rect x="78" y="30" width="44" height="50" rx="3" fill="${c}" stroke="${e}" stroke-width="2"/>
        <rect x="78" y="68" width="44" height="8" fill="${faixa}"/>
        <ellipse cx="100" cy="81" rx="36" ry="7" fill="${c}" stroke="${e}" stroke-width="2"/>`;
    case 'coco':
      return `<path d="M76,82 C74,56 126,56 124,82 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        <path d="M76.5,76 L123.5,76" stroke="${faixa}" stroke-width="5"/>
        <path d="M66,84 C80,76 120,76 134,84 C120,88 80,88 66,84 Z" fill="${c}" stroke="${e}" stroke-width="2"/>`;
    case 'lenco':
      return `<path d="M74,104 C70,70 86,62 100,62 C114,62 130,70 126,104 C120,84 80,84 74,104 Z" fill="${c}" stroke="${e}" stroke-width="2"/>
        ${[[84, 74], [100, 68], [116, 74], [92, 84], [110, 84]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="2.6" fill="${faixa}"/>`).join('')}
        <path d="M122,96 L132,112 L124,110 Z" fill="${c}" stroke="${e}" stroke-width="1.6"/>`;
    default:
      return p.careca
        ? `<path d="M78,92 C78,74 122,74 122,92" fill="none" stroke="${escurecer(p.pele, 0.15)}" stroke-width="1.5"/><path d="M77,96 C77,88 80,86 82,90 M123,96 C123,88 120,86 118,90" stroke="${p.cabelo}" stroke-width="4" fill="none"/>`
        : `<path d="M77,98 C74,72 126,72 123,98 C116,84 84,84 77,98 Z" fill="${p.cabelo}" ${C}/>`;
  }
}

function pessoa(p: Pessoa): string {
  return `${corpo(p)}${rosto(p)}${chapeu(p)}${p.extra ?? ''}`;
}

/** Fundo do medalhão: papel para os Patrões, noite para as Assombrações. */
function fundo(noite: boolean, cor: string): string {
  return noite
    ? `<defs><radialGradient id="gF" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="#3d3355"/><stop offset="1" stop-color="#15101f"/></radialGradient></defs>
       <circle cx="100" cy="100" r="98" fill="url(#gF)"/>
       ${[[40, 50], [150, 40], [60, 30], [168, 80], [30, 90], [130, 24]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.4" fill="#fff4d6" opacity="0.7"/>`).join('')}
       <path d="M2,160 C50,148 90,156 130,150 C160,146 180,152 198,150 L198,200 L2,200 Z" fill="#0c0a12"/>`
    : `<defs><radialGradient id="gF" cx="0.5" cy="0.35" r="0.75"><stop offset="0" stop-color="#f6eed8"/><stop offset="1" stop-color="${cor}"/></radialGradient></defs>
       <circle cx="100" cy="100" r="98" fill="url(#gF)"/>
       <path d="M2,150 C50,140 90,148 130,142 C160,138 180,144 198,142 L198,200 L2,200 Z" fill="#b9a67e" opacity="0.35"/>`;
}

const PELE = '#cfa683';
const PELE_MORENA = '#a87a56';
const PELE_CLARA = '#e0bd9a';

const PATROES: Record<string, Pessoa> = {
  peao: { pele: PELE, cabelo: '#2b1a10', chapeu: 'aba', corChapeu: '#6e5238', bigode: 'nenhum', roupa: 'poncho', corRoupa: '#5d6b45', lenco: '#8c3a30' },
  capataz: {
    pele: PELE_MORENA, cabelo: '#2b1a10', chapeu: 'aba', corChapeu: '#2a1e16', faixa: '#5a3a2a', bigode: 'grande', roupa: 'poncho', corRoupa: '#6b4a32', lenco: '#8c3a30', bravo: true,
    extra: `<path d="M150,200 L160,120" stroke="#3b2616" stroke-width="5" stroke-linecap="round"/><path d="M160,120 C172,110 176,130 166,140 C158,150 170,160 180,154" fill="none" stroke="#5a3a22" stroke-width="2.5"/>`,
  },
  delegado: { pele: PELE_CLARA, cabelo: '#3b2a1e', chapeu: 'quepe', corChapeu: '#2c3e58', faixa: '#1e2a3e', bigode: 'escuro', roupa: 'farda', corRoupa: '#34496a', bravo: true },
  bolicheiro: {
    pele: PELE_CLARA, cabelo: '#6b5a48', chapeu: 'nenhum', corChapeu: '#000', careca: true, bigode: 'escuro', roupa: 'avental', corRoupa: '#5a6b7a', sorriso: true,
    extra: `<path d="M124,94 L140,82" stroke="#c9a227" stroke-width="3.5" stroke-linecap="round"/><path d="M140,82 L143,80" stroke="#3b2616" stroke-width="3.5" stroke-linecap="round"/>`,
  },
  tropeiro: { pele: PELE_MORENA, cabelo: '#4a3020', chapeu: 'aba_larga', corChapeu: '#7a5a3a', bigode: 'escuro', barba: 'cheia', roupa: 'poncho', corRoupa: '#7a5a3a', lenco: '#e6ddc8' },
  comadre: { pele: PELE_CLARA, cabelo: '#3b2a1e', chapeu: 'lenco', corChapeu: '#7a4a5a', faixa: '#e6ddc8', bigode: 'nenhum', roupa: 'xale', corRoupa: '#6a5a7a', mulher: true, sorriso: true },
  juiz_de_paz: { pele: PELE_CLARA, cabelo: '#dcd6c8', chapeu: 'nenhum', corChapeu: '#000', bigode: 'branco', roupa: 'terno', corRoupa: '#2a2a2e', oculos: true },
  castelhano: { pele: PELE, cabelo: '#2b1a10', chapeu: 'boina', corChapeu: '#2a2a3a', bigode: 'fino', roupa: 'poncho', corRoupa: '#5a7a9a', lenco: '#e6ddc8' },
  charlatao: {
    pele: PELE, cabelo: '#4a2a14', chapeu: 'coco', corChapeu: '#4a3a2a', faixa: '#8c3a30', bigode: 'enrolado', roupa: 'terno', corRoupa: '#7a5a2a', sorriso: true,
    extra: `<path d="M40,190 L44,172 L60,166 M160,190 L156,172 L140,166" stroke="#c9a227" stroke-width="2" fill="none" stroke-dasharray="3 3"/>`,
  },
  agiota: { pele: PELE_CLARA, cabelo: '#5a4a3a', chapeu: 'cartola', corChapeu: '#1e1a1a', faixa: '#5a1f1f', bigode: 'fino', roupa: 'terno', corRoupa: '#2e2a30', monoculo: true },
  domador: {
    pele: PELE_MORENA, cabelo: '#2b1a10', chapeu: 'aba', corChapeu: '#3b2a1e', faixa: '#8c3a30', bigode: 'escuro', roupa: 'poncho', corRoupa: '#7a3a30', lenco: '#e6ddc8', bravo: true,
    extra: `<ellipse cx="160" cy="168" rx="18" ry="12" fill="none" stroke="#b07a46" stroke-width="4"/><ellipse cx="160" cy="168" rx="11" ry="7" fill="none" stroke="#b07a46" stroke-width="4"/>`,
  },
  posteiro: { pele: PELE_MORENA, cabelo: '#2b1a10', chapeu: 'palha', corChapeu: '#d9c08a', faixa: '#6b4a32', bigode: 'nenhum', barba: 'por_fazer', roupa: 'camisa', corRoupa: '#8a8a6a' },
};

const ASSOMBRACOES: Record<string, string> = {
  boitata: `
    <path d="M30,190 C20,150 60,140 90,150 C130,164 170,150 160,120 C152,96 120,100 110,82" fill="none" stroke="#ff8a2a" stroke-width="26" stroke-linecap="round" opacity="0.35"/>
    <path d="M30,190 C20,150 60,140 90,150 C130,164 170,150 160,120 C152,96 120,100 110,82" fill="none" stroke="#e8582a" stroke-width="16" stroke-linecap="round"/>
    <path d="M30,190 C20,150 60,140 90,150 C130,164 170,150 160,120 C152,96 120,100 110,82" fill="none" stroke="#ffd76a" stroke-width="5" stroke-linecap="round" stroke-dasharray="6 10"/>
    <path d="M88,80 C88,58 132,56 134,78 C136,96 120,104 104,100 C94,98 88,92 88,80 Z" fill="#e8582a" stroke="#7a2010" stroke-width="2"/>
    <circle cx="104" cy="76" r="9" fill="#fff4b0"/><circle cx="104" cy="76" r="4" fill="#ff8a2a"/>
    <circle cx="124" cy="78" r="7" fill="#fff4b0"/><circle cx="124" cy="78" r="3" fill="#ff8a2a"/>
    <path d="M88,90 L74,96 M74,96 L68,92 M74,96 L68,100" stroke="#ff8a2a" stroke-width="2.5" stroke-linecap="round"/>
    ${([[60, 60], [150, 54], [44, 120], [170, 170]] as [number, number][]).map(([x, y]) => `<path d="M${x},${y} C${x - 6},${y - 10} ${x},${y - 18} ${x + 2},${y - 24} C${x + 8},${y - 14} ${x + 6},${y - 6} ${x},${y} Z" fill="#ff8a2a" opacity="0.6"/>`).join('')}`,
  teiniagua: `
    <path d="M60,200 C66,170 80,150 100,140 C120,150 134,170 140,200 Z" fill="#3f7a4a" stroke="#1b3a20" stroke-width="2"/>
    <path d="M100,140 C70,140 64,110 70,90 C76,66 124,66 130,90 C136,110 130,140 100,140 Z" fill="#5e9a5a" stroke="#1b3a20" stroke-width="2.2"/>
    ${[[82, 112], [118, 112], [90, 128], [110, 128], [100, 100]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="#3f7a4a"/>`).join('')}
    <ellipse cx="84" cy="94" rx="8" ry="6" fill="#ffe58a" stroke="#1b3a20" stroke-width="1.6"/><ellipse cx="84" cy="94" rx="2" ry="5" fill="#1b1b1b"/>
    <ellipse cx="116" cy="94" rx="8" ry="6" fill="#ffe58a" stroke="#1b3a20" stroke-width="1.6"/><ellipse cx="116" cy="94" rx="2" ry="5" fill="#1b1b1b"/>
    <path d="M90,120 Q100,126 110,120" fill="none" stroke="#1b3a20" stroke-width="2"/>
    <circle cx="100" cy="70" r="13" fill="#ff4a4a" opacity="0.35"/>
    <path d="M100,58 L110,70 L100,82 L90,70 Z" fill="#d42a2a" stroke="#6b0a0a" stroke-width="1.8"/>
    <path d="M100,62 L104,70 L100,74 Z" fill="#ff9a9a"/>`,
  lobisomem: `
    <circle cx="146" cy="52" r="26" fill="#f4ead2"/><circle cx="138" cy="46" r="5" fill="#d9c9a3"/><circle cx="152" cy="60" r="4" fill="#d9c9a3"/>
    <path d="M44,200 C48,160 70,140 100,138 C130,140 152,160 156,200 Z" fill="#4a4048" stroke="#1a1418" stroke-width="2"/>
    <path d="M66,60 L76,96 L60,86 Z M134,60 L124,96 L140,86 Z" fill="#5a5058" stroke="#1a1418" stroke-width="2"/>
    <path d="M70,96 C66,70 134,70 130,96 C138,110 132,124 122,130 L112,150 C106,156 94,156 88,150 L78,130 C68,124 62,110 70,96 Z" fill="#6a6068" stroke="#1a1418" stroke-width="2.2"/>
    <path d="M84,132 C88,150 112,150 116,132 C110,138 90,138 84,132 Z" fill="#8a8088"/>
    <ellipse cx="100" cy="128" rx="8" ry="5" fill="#1a1418"/>
    <path d="M80,100 L94,104 L80,108 Z M120,100 L106,104 L120,108 Z" fill="#ffd23a" stroke="#1a1418" stroke-width="1.2"/>
    <path d="M90,146 L93,154 L96,146 M104,146 L107,154 L110,146" fill="#f4ead2" stroke="#1a1418" stroke-width="1"/>
    <path d="M70,96 C60,100 56,92 58,84 M130,96 C140,100 144,92 142,84" fill="none" stroke="#4a4048" stroke-width="3"/>`,
  mula_sem_cabeca: `
    <path d="M40,200 C44,168 58,150 76,140 L92,118 C98,110 110,110 114,118 L126,140 C146,150 158,170 160,200 Z" fill="#4a3428" stroke="#1a100a" stroke-width="2.2"/>
    <path d="M92,118 C94,140 100,160 104,200 M114,118 C112,130 116,150 124,170" fill="none" stroke="#2a1a12" stroke-width="2"/>
    <path d="M96,128 L84,150 M118,126 L130,150" stroke="#8a6a3a" stroke-width="3"/>
    <path d="M90,120 C80,90 96,70 92,46 C104,60 108,40 104,24 C120,44 126,62 118,80 C126,74 128,64 126,56 C140,80 128,108 116,120 Z" fill="#e8582a" opacity="0.9"/>
    <path d="M96,118 C90,96 102,82 100,64 C110,76 112,66 110,56 C120,72 120,92 112,118 Z" fill="#ffd76a"/>
    <path d="M100,118 C98,106 104,96 104,88 C110,98 110,108 108,118 Z" fill="#fff4cf"/>`,
};

export const IDS_RETRATO = [...Object.keys(PATROES), ...Object.keys(ASSOMBRACOES)];

export function svgRetrato(id: string, tamanho = 240): string {
  const noite = id in ASSOMBRACOES;
  const corpo = noite ? ASSOMBRACOES[id]! : pessoa(PATROES[id]!);
  const borda = noite ? '#6a4a8c' : '#8a6408';
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="${tamanho}" height="${tamanho}">
<clipPath id="medalhao"><circle cx="100" cy="100" r="97"/></clipPath>
<g clip-path="url(#medalhao)">${fundo(noite, '#dcca9e')}${corpo}</g>
<circle cx="100" cy="100" r="97" fill="none" stroke="${borda}" stroke-width="5"/>
<circle cx="100" cy="100" r="91" fill="none" stroke="#c9a227" stroke-width="1.5"/>
</svg>`;
}
