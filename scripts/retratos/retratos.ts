/**
 * Retratos dos adversários: o Peão, o Capataz, os 10 Patrões e as 4 Assombrações.
 * Gente sai em fundo claro com raios de tinta; assombração, em fundo de noite.
 */
import { B, C, G, K, L, P, R, T, V, folha, goiva, raios, vezes } from '../gravura/base';
import { type Pessoa, comadre, pessoa } from './pessoas';

/** `fundo` é a tinta atrás da pessoa; a roupa usa a outra. */
const GENTE: Record<string, { fundo: string; p: Pessoa | null }> = {
  peao: { fundo: V, p: { chapeu: 'aba', rosto: 'liso', roupa: 'poncho', cor: K, lenco: K } },
  capataz: {
    fundo: V,
    p: {
      chapeu: 'aba', rosto: 'bigode_grande', roupa: 'poncho', cor: K, lenco: K, bravo: true,
      // Relho no ombro.
      extra: L('M170,206 L184,120', T, 11) + L('M170,206 L184,120', B, 3) + L('M184,120 C200,96 172,84 168,104 C166,120 186,124 194,108', T, 5),
    },
  },
  delegado: { fundo: K, p: { chapeu: 'quepe', rosto: 'bigode', roupa: 'farda', cor: V, bravo: true } },
  bolicheiro: { fundo: K, p: { chapeu: 'careca', rosto: 'bigode', roupa: 'avental', cor: V, sorriso: true } },
  tropeiro: { fundo: K, p: { chapeu: 'aba_larga', rosto: 'barba', roupa: 'poncho', cor: K, lenco: K } },
  comadre: { fundo: V, p: null },
  juiz_de_paz: { fundo: V, p: { chapeu: 'grisalho', rosto: 'bigode_branco', roupa: 'terno', cor: K, oculos: true } },
  castelhano: { fundo: V, p: { chapeu: 'boina', rosto: 'bigode_fino', roupa: 'poncho', cor: K, lenco: K } },
  charlatao: { fundo: K, p: { chapeu: 'coco', rosto: 'bigode_enrolado', roupa: 'terno', cor: V, sorriso: true } },
  agiota: { fundo: K, p: { chapeu: 'cartola', rosto: 'bigode_fino', roupa: 'terno', cor: V, monoculo: true } },
  domador: {
    fundo: K,
    p: {
      chapeu: 'aba', rosto: 'bigode', roupa: 'poncho', cor: V, lenco: V, bravo: true,
      // Laço enrolado.
      extra: [22, 14].map((r) => `<ellipse cx="162" cy="172" rx="${r + 6}" ry="${r}" fill="none" stroke="${T}" stroke-width="9"/><ellipse cx="162" cy="172" rx="${r + 6}" ry="${r}" fill="none" stroke="${B}" stroke-width="4" stroke-dasharray="7 3"/>`).join(''),
    },
  },
  posteiro: { fundo: V, p: { chapeu: 'palha', rosto: 'por_fazer', roupa: 'camisa', cor: K } },
};

const chama = (x: number, y: number, s: number, fora: string, dentro: string) =>
  G(`translate(${x} ${y}) scale(${s})`, P('M0,0 C-14,-8 -10,-24 0,-40 C2,-28 14,-20 0,0Z', fora) + P('M0,-2 C-6,-8 -4,-16 1,-24 C3,-14 7,-10 0,-2Z', dentro));

const CORPO_COBRA = 'M-10,176 C30,210 70,196 74,164 C78,132 110,128 130,146 C156,170 190,150 180,116 C172,90 140,96 118,88';

const ASSOMBRACOES: Record<string, () => string> = {
  boitata: () =>
    ([[44, 96, 1.5], [26, 140, 1], [160, 60, 1.2], [176, 196, 1.1], [112, 200, 1]] as const).map(([x, y, s]) => chama(x, y, s, K, B)).join('') +
    L(CORPO_COBRA, T, 40, 'stroke-linecap="round"') + L(CORPO_COBRA, B, 30, 'stroke-linecap="round"') + L(CORPO_COBRA, K, 14, 'stroke-dasharray="8 12"') +
    P('M132,60 C120,30 70,24 50,48 L22,70 C18,80 26,90 40,90 L56,92 C76,116 126,116 134,88Z', B, `stroke="${T}" stroke-width="5"`) +
    P('M22,76 C40,84 60,84 76,78 L70,90 L40,90 C28,90 20,84 22,76Z', K) + P('M34,80 L38,90 L42,81Z M50,82 L55,91 L59,81Z', B) +
    L('M22,78 L4,76 L-6,68 M4,76 L-6,84', K, 4) + C(86, 58, 19, T) + C(84, 58, 12, V) + C(81, 58, 5.5, T) +
    P('M100,34 C96,14 112,10 110,-6 C124,8 122,18 118,24 C128,18 130,10 130,4 C142,24 138,46 130,54Z', K),
  // Lagartixa encantada, com o carbúnculo aceso na testa.
  teiniagua: () =>
    P('M52,206 C52,170 70,152 100,150 C130,152 148,170 148,206Z', V) + vezes(5, (i) => goiva(72 + i * 14, 204, 34, -90, 3, T)) +
    L('M58,190 C30,186 26,168 34,152 M142,190 C170,186 174,168 166,152', V, 11) + L('M34,154 L20,146 M34,154 L30,138 M34,154 L44,140 M166,154 L180,146 M166,154 L170,138 M166,154 L156,140', V, 6) +
    P('M100,48 C136,48 160,82 156,112 C152,146 126,166 100,166 C74,166 48,146 44,112 C40,82 64,48 100,48Z', V, `stroke="${T}" stroke-width="5"`) +
    [-1, 1].map((l) => C(100 + l * 38, 98, 23, T) + C(100 + l * 38, 98, 18, B) + `<ellipse cx="${100 + l * 38}" cy="98" rx="4.5" ry="15" fill="${T}"/>`).join('') +
    L('M66,136 Q100,158 134,136', T, 5) + goiva(92, 122, 6, 100, 2.4, T) + goiva(108, 122, 6, 80, 2.4, T) +
    [[78, 124], [122, 124], [86, 150], [114, 150], [66, 72], [134, 72]].map(([x, y]) => C(x!, y!, 4, T)).join('') +
    raios(100, 46, 30, 56, 14, B, 4, 3) + P('M100,18 L122,46 L100,76 L78,46Z', K, `stroke="${T}" stroke-width="5"`) + P('M100,26 L108,46 L100,66 L92,46Z', B),
  // Focinho comprido contra a lua cheia.
  lobisomem: () =>
    C(138, 62, 52, B) + vezes(7, (i) => goiva(150 + i * 5, 34 + i * 8, 16, 120 + i * 6, 2, T)) +
    P('M20,206 C24,170 48,152 100,150 C152,152 176,170 180,206Z', T) + vezes(16, (i) => goiva(26 + i * 10, 202 - Math.sin((i / 15) * Math.PI) * 24, 18, 78 + i * 1.6, 2.2, B)) +
    P('M50,26 L58,84 L82,60Z M150,26 L142,84 L118,60Z', T, `stroke="${B}" stroke-width="3"`) + P('M57,44 L62,72 L72,62Z M143,44 L138,72 L128,62Z', K) +
    P('M100,52 C128,50 148,70 148,96 L160,112 L146,114 L152,130 L136,130 L122,160 C114,176 86,176 78,160 L64,130 L48,130 L54,114 L40,112 L52,96 C52,70 72,50 100,52Z', T, `stroke="${B}" stroke-width="3"`) +
    vezes(9, (i) => goiva(76 + i * 6, 66 - Math.sin((i / 8) * Math.PI) * 6, 20, 90 + (i - 4) * -5, 1.9, B)) +
    P('M64,92 L92,100 L88,110 L70,106Z M136,92 L108,100 L112,110 L130,106Z', V) + C(82, 103, 3, T) + C(118, 103, 3, T) +
    P('M88,124 C92,116 108,116 112,124 L104,134 L96,134Z', B) + P('M76,142 Q100,150 124,142 L118,160 Q100,170 82,160Z', K) +
    P('M80,144 L85,158 L90,146Z M120,144 L115,158 L110,146Z M94,148 L98,156 L102,148Z', B) +
    vezes(4, (i) => goiva(58 + i * 4, 116 + i * 5, 14, 20, 1.8, B) + goiva(142 - i * 4, 116 + i * 5, 14, 160, 1.8, B)),
  // Pescoço de mula com fogo no lugar da cabeça.
  mula_sem_cabeca: () =>
    P('M96,120 C60,104 70,72 58,50 C76,58 78,44 74,26 C94,36 96,20 92,-4 C116,12 116,30 112,44 C124,38 126,26 124,16 C148,40 140,58 136,70 C146,66 148,58 148,50 C162,80 146,110 124,122Z', K) +
    P('M100,120 C80,104 88,84 82,70 C94,74 96,60 96,46 C112,58 108,72 108,80 C116,76 118,70 118,62 C130,84 126,106 116,120Z', B) +
    P('M104,120 C96,108 100,98 102,86 C112,96 114,108 112,120Z', V) +
    P('M18,206 C22,176 48,170 66,150 C78,136 82,124 84,112 C96,120 118,120 134,110 C138,136 150,160 178,176 C188,184 192,196 194,206Z', T, `stroke="${B}" stroke-width="3"`) +
    P('M134,110 C138,136 150,160 178,176 L184,166 C166,152 156,132 150,104Z', K, `stroke="${T}" stroke-width="3"`) +
    vezes(8, (i) => goiva(142 + i * 5, 116 + i * 7, 16, 20 - i * 2, 2, T)) +
    vezes(12, (i) => goiva(88 + i * 3.6, 130 + i * 5.4, 26, 116 - i * 3, 2, B)) +
    L('M82,126 C100,136 122,134 138,124 M80,140 C102,152 126,150 146,138', V, 5) + C(110, 146, 7, V, `stroke="${T}" stroke-width="3"`),
};

export const IDS_RETRATO = [...Object.keys(GENTE), ...Object.keys(ASSOMBRACOES)];

export function svgRetrato(id: string): string {
  const visagem = ASSOMBRACOES[id];
  let arte: string;
  if (visagem) arte = R(0, 0, 200, 200, T) + raios(100, 100, 60, 150, 40, V, 8, 2.4) + visagem();
  else {
    const { fundo, p } = GENTE[id]!;
    arte = R(0, 0, 200, 200, fundo) + raios(100, 96, 40, 150, 44, T, 6, 3.4) + (p ? pessoa(p) : comadre(K));
  }
  const quadro = `<clipPath id="quadro"><rect x="4" y="4" width="192" height="192"/></clipPath><g clip-path="url(#quadro)">${arte}</g>` + L('M5,5 h190 v190 h-190Z', visagem ? B : T, 7);
  return folha('0 0 200 200', quadro, { falhas: true, fundo: R(4, 4, 192, 192, V) });
}
