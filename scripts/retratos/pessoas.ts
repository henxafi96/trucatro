/**
 * Gente em gravura, numa caixa de 200 × 200: serve aos retratos e às figuras das cartas.
 * O rosto é papel, a sombra é tinta e os detalhes são cortes de goiva.
 */
import { B, C, K, L, P, R, T, V, goiva, vezes } from '../gravura/base';

export type Chapeu = 'aba' | 'aba_larga' | 'palha' | 'coco' | 'cartola' | 'quepe' | 'boina' | 'coroa' | 'lenco' | 'careca' | 'grisalho';
export type Rosto = 'liso' | 'barba' | 'barba_branca' | 'bigode' | 'bigode_grande' | 'bigode_fino' | 'bigode_enrolado' | 'bigode_branco' | 'por_fazer';
export type Roupa = 'poncho' | 'terno' | 'farda' | 'avental' | 'camisa' | 'xale';

export interface Pessoa {
  chapeu: Chapeu;
  rosto: Rosto;
  roupa: Roupa;
  /** Tinta dos detalhes da roupa e do chapéu. */
  cor: string;
  lenco?: string;
  oculos?: boolean;
  monoculo?: boolean;
  bravo?: boolean;
  sorriso?: boolean;
  extra?: string;
}

/** Chapéus que fazem sombra nos olhos: o olhar vira um risco claro no escuro. */
const FAZ_SOMBRA: Chapeu[] = ['aba', 'aba_larga', 'palha', 'coroa', 'quepe', 'coco', 'cartola'];

const OMBROS = 'M-20,204 C0,160 46,146 100,146 C154,146 200,160 220,204Z';

function corpo(p: Pessoa): string {
  const pescoco = P('M84,140 L116,140 L122,170 L78,170Z', T);
  switch (p.roupa) {
    case 'poncho':
      return (
        P(OMBROS, T) +
        P('M-2,186 C30,162 60,156 100,156 C140,156 170,162 202,186 L206,196 C170,174 140,168 100,168 C60,168 30,174 -6,196Z', p.cor) +
        vezes(26, (i) => goiva(-6 + i * 8.4, 199 - 26 * Math.sin((i / 25) * Math.PI), 12, 96 + (i - 12) * 1.2, 1.7, B))
      );
    case 'terno':
      return (
        P(OMBROS, T) + pescoco +
        P('M76,152 L124,152 L104,204 L96,204Z', B) +
        P('M94,158 L106,158 L103,168 L109,196 L100,204 L91,196 L97,168Z', p.cor, `stroke="${T}" stroke-width="2.5"`) +
        L('M74,150 L62,172 L78,174 L92,204 M126,150 L138,172 L122,174 L108,204', B, 2.6) +
        vezes(7, (i) => goiva(8 + i * 8, 198 - i * 4, 22, -58 + i * 3, 1.5, B) + goiva(192 - i * 8, 198 - i * 4, 22, 238 - i * 3, 1.5, B))
      );
    case 'farda':
      return (
        P(OMBROS, T) + pescoco +
        P('M74,150 L100,164 L126,150 L130,162 L100,178 L70,162Z', p.cor) +
        P('M14,176 C28,160 44,154 60,152 L62,164 C46,166 32,172 20,186Z M186,176 C172,160 156,154 140,152 L138,164 C154,166 168,172 180,186Z', B) +
        vezes(4, (i) => goiva(24 + i * 9, 176 - i * 4, 9, 70, 1.6, T) + goiva(176 - i * 9, 176 - i * 4, 9, 110, 1.6, T)) +
        [186, 200].map((y) => C(100, y, 4.5, B)).join('') +
        vezes(6, (i) => goiva(46 + i * 7, 200, 24, -80 - i * 2, 1.4, B) + goiva(154 - i * 7, 200, 24, -100 + i * 2, 1.4, B))
      );
    case 'avental':
      return (
        P(OMBROS, p.cor, `stroke="${T}" stroke-width="4"`) + pescoco +
        vezes(8, (i) => goiva(4 + i * 7, 200 - i * 5, 24, -60 + i * 3, 2, T) + goiva(196 - i * 7, 200 - i * 5, 24, 240 - i * 3, 2, T)) +
        P('M58,206 L62,172 L138,172 L142,206Z', B, `stroke="${T}" stroke-width="4"`) +
        L('M64,174 L76,150 M136,174 L124,150', B, 9) + L('M58,172 L70,149 M70,176 L82,151 M142,172 L130,149 M130,176 L118,151', T, 3) +
        L('M80,190 h40', T, 3)
      );
    case 'camisa':
      return (
        P(OMBROS, T) + pescoco +
        P('M78,150 L100,176 L72,180 L62,158Z M122,150 L100,176 L128,180 L138,158Z', p.cor, `stroke="${B}" stroke-width="2.5"`) +
        vezes(9, (i) => L(`M${10 + i * 6},${204 - i * 4} L${24 + i * 6},${178 - i * 2.4}`, B, 2) + L(`M${190 - i * 6},${204 - i * 4} L${176 - i * 6},${178 - i * 2.4}`, B, 2)) +
        L('M100,178 V204', B, 2.4)
      );
    case 'xale':
      return (
        P('M-10,204 C10,164 50,152 100,150 C150,152 190,164 210,204Z', T) +
        P('M10,204 C30,176 60,166 100,190 C140,166 170,176 190,204Z', p.cor, `stroke="${T}" stroke-width="4"`) +
        vezes(18, (i) => goiva(6 + i * 11, 192 - Math.sin((i / 17) * 3.14) * 14, 16, 70 + i * 2, 1.8, B)) +
        P('M86,130 L114,130 L118,160 Q100,172 82,160Z', B)
      );
  }
}

/** Lenço de pescoço, o do gaúcho. */
const lenco = (cor: string) =>
  P('M58,164 L82,152 L100,172 L118,152 L142,164 L112,196 L100,180 L88,196Z', cor, `stroke="${T}" stroke-width="2.5"`) + goiva(74, 162, 18, 40, 1.8, B) + goiva(126, 162, 18, 140, 1.8, B);

const PONTAS_BIGODE = 'M72,132 C80,116 94,116 100,121 C106,116 120,116 128,132 C114,128 108,129 100,130 C92,129 86,128 72,132Z';
const BARBA = 'M64,108 L71,112 C78,122 88,120 100,124 C112,120 122,122 129,112 L136,108 C140,144 122,172 100,176 C78,172 60,144 64,108Z';
const fios = (cor: string, larg: number) =>
  vezes(15, (i) => goiva(71 + i * 4.1, 136 + 7 * Math.sin((i / 14) * Math.PI), 23 - Math.abs(i - 7) * 1.4, 90 + (i - 7) * 3.2, larg, cor));
const fiosBigode = goiva(96, 123, -20, -14, 1.4, B) + goiva(104, 123, 20, 14, 1.4, B);

function rosto(p: Pessoa): string {
  const sombra = FAZ_SOMBRA.includes(p.chapeu);
  let s = P('M62,98 C54,96 54,118 65,120Z M138,98 C146,96 146,118 135,120Z', B, `stroke="${T}" stroke-width="3"`);
  s += P('M66,70 L134,70 L134,118 C134,142 118,158 100,158 C82,158 66,142 66,118Z', B, `stroke="${T}" stroke-width="3"`);
  // Sombra de um lado, em cortes.
  s += vezes(6, (i) => goiva(132, 100 + i * 5, -20 + i * 1.5, 6, 1.5, T)) + vezes(4, (i) => goiva(68, 102 + i * 5, 8, -6, 1.2, T));
  if (sombra) {
    s += P('M66,78 L134,78 L134,94 Q100,102 66,94Z', T);
    s += p.bravo ? P('M74,94 L95,101 L93,106 L79,103Z M126,94 L105,101 L107,106 L121,103Z', B) : P('M77,97 L93,99 L92,104 L79,103Z M123,97 L107,99 L108,104 L121,103Z', T) + P('M80,90 L92,92 L91,95.5 L81,94Z M120,90 L108,92 L109,95.5 L119,94Z', B);
  } else {
    s += P('M74,90 Q84,82 95,89 L95,93 Q84,88 75,95Z M126,90 Q116,82 105,89 L105,93 Q116,88 125,95Z', T);
    s += P('M75,100 Q84,93 94,100 Q84,106 75,100Z M106,100 Q116,93 125,100 Q116,106 106,100Z', B, `stroke="${T}" stroke-width="2.2"`) + C(85, 100, 3.4, T) + C(115, 100, 3.4, T);
  }
  s += P('M99,98 L90,121 L104,121Z', T);
  const boca = p.sorriso ? P('M82,132 Q100,140 118,132 Q112,149 100,149 Q88,149 82,132Z', T) + P('M86,134 Q100,140 114,134 L111,139 Q100,143 89,139Z', B) : P('M89,137 Q100,141 111,137 L109,141 Q100,145 91,141Z', T);
  switch (p.rosto) {
    case 'barba':
      s += P(BARBA, T) + P(PONTAS_BIGODE, T) + P('M91,133 Q100,139 109,133 L107,137 Q100,141 93,137Z', K) + fios(B, 1.5) + fiosBigode;
      break;
    case 'barba_branca':
      s += P(BARBA, B, `stroke="${T}" stroke-width="3"`) + fios(T, 1.7) + P(PONTAS_BIGODE, T) + P('M91,133 Q100,139 109,133 L107,137 Q100,141 93,137Z', K) + fiosBigode;
      break;
    case 'bigode':
      s += boca + P('M78,130 C84,117 95,117 100,121 C105,117 116,117 122,130 C112,126 106,128 100,128 C94,128 88,126 78,130Z', T);
      break;
    case 'bigode_grande':
      s += boca + P('M64,140 C70,116 92,115 100,121 C108,115 130,116 136,140 C128,130 112,130 100,131 C88,130 72,130 64,140Z', T) + fiosBigode + goiva(84, 125, -16, -30, 1.4, B) + goiva(116, 125, 16, 30, 1.4, B);
      break;
    case 'bigode_fino':
      s += boca + P('M78,129 Q90,121 99,125 L99,128 Q90,126 78,129Z M122,129 Q110,121 101,125 L101,128 Q110,126 122,129Z', T) + P('M96,150 L104,150 L100,164Z', T);
      break;
    case 'bigode_enrolado':
      s += boca + P('M100,123 C92,118 82,122 78,130 C90,130 96,130 100,128 C104,130 110,130 122,130 C118,122 108,118 100,123Z', T) + L('M80,128 C68,132 62,120 70,116 C76,114 77,122 72,122 M120,128 C132,132 138,120 130,116 C124,114 123,122 128,122', T, 4);
      break;
    case 'bigode_branco':
      s += boca + P(PONTAS_BIGODE, B, `stroke="${T}" stroke-width="2.6"`) + vezes(4, (i) => goiva(96 - i * 5, 122 + i, 7, 110 + i * 8, 1.2, T) + goiva(104 + i * 5, 122 + i, 7, 70 - i * 8, 1.2, T));
      break;
    case 'por_fazer':
      s += boca + vezes(24, (i) => goiva(70 + (i % 12) * 5.2, 128 + Math.sin(((i % 12) / 11) * Math.PI) * 16 + (i > 11 ? 8 : 0), 5, 90, 1.3, T));
      break;
    default:
      s += boca;
  }
  if (p.oculos) s += C(85, 100, 14, 'none', `stroke="${T}" stroke-width="4"`) + C(115, 100, 14, 'none', `stroke="${T}" stroke-width="4"`) + L('M99,99 h2 M71,98 L62,95 M129,98 L138,95', T, 4);
  if (p.monoculo) s += C(115, 100, 14, B, `stroke="${T}" stroke-width="7"`) + C(115, 100, 14, 'none', `stroke="${V}" stroke-width="3"`) + C(115, 100, 4, T) + L('M127,108 C140,128 134,150 126,168', V, 3);
  return s;
}

const COPA = 'M60,78 C58,44 72,26 88,30 Q100,38 112,30 C128,26 142,44 140,78Z';
const riscosCopa = vezes(9, (i) => goiva(68 + i * 8, 55, -18 + Math.abs(i - 4) * 2, 90, 1.6, B));

/** Aba curva, com a luz riscada em cima. `l` é a meia largura. */
const aba = (l: number, cor: string = T) =>
  P(`M${100 - l},86 C${100 - l * 0.73},60 60,68 100,68 C140,68 ${100 + l * 0.73},60 ${100 + l},86 C${100 + l * 0.6},98 ${100 - l * 0.6},98 ${100 - l},86Z`, cor, cor === T ? '' : `stroke="${T}" stroke-width="4"`) +
  (cor === T ? goiva(100 - l + 14, 83, l * 0.6, -6, 2, B) + goiva(100 + l - 14, 83, l * 0.6, 186, 2, B) + goiva(60, 78, 80, 0, 1.6, B) + goiva(100 - l * 0.6, 91, l * 1.2, 0, 1.4, B) : '');

function chapeu(p: Pessoa): string {
  switch (p.chapeu) {
    case 'aba':
      return P(COPA, T) + P('M59.5,60 L140.5,60 L141,74 L59,74Z', p.cor) + riscosCopa + aba(74);
    case 'aba_larga':
      return P(COPA, T) + P('M59.5,60 L140.5,60 L141,76 L59,76Z', B) + riscosCopa + aba(96);
    case 'palha':
      return (
        P(COPA, B, `stroke="${T}" stroke-width="4"`) + vezes(8, (i) => L(`M${66 + i * 9},58 L${70 + i * 8},36 M${70 + i * 9},58 L${64 + i * 9},40`, T, 1.8)) +
        P('M60,60 L140,60 L141,72 L59,72Z', p.cor, `stroke="${T}" stroke-width="3"`) + aba(84, B) + vezes(15, (i) => L(`M${28 + i * 10},${90 - Math.abs(i - 7) * 0.4} L${33 + i * 10},${76 + Math.abs(i - 7) * 0.6}`, T, 1.8))
      );
    case 'coco':
      return P('M62,76 C58,24 142,24 138,76Z', T) + P('M61,60 L139,60 L139,73 L61,73Z', p.cor) + vezes(6, (i) => goiva(74 + i * 10, 52, -16, 90, 1.6, B)) + P('M44,78 C56,66 144,66 156,78 C164,72 160,88 150,90 C120,96 80,96 50,90 C40,88 36,72 44,78Z', T) + goiva(56, 82, 88, 0, 1.8, B);
    case 'cartola':
      return P('M62,76 L56,8 Q100,-2 144,8 L138,76Z', T) + P('M60.5,54 L139.5,54 L138.5,72 L61.5,72Z', p.cor) + vezes(5, (i) => goiva(70 + i * 7, 48, -32, 88, 1.8, B)) + P('M42,80 C60,68 140,68 158,80 C140,94 60,94 42,80Z', T) + goiva(54, 82, 92, 0, 1.8, B);
    case 'quepe':
      return (
        P('M50,50 C50,18 150,18 150,50 L140,70 L60,70Z', T) + P('M60,62 L140,62 L139,78 L61,78Z', p.cor, `stroke="${T}" stroke-width="3"`) +
        vezes(6, (i) => goiva(62 + i * 4, 50, -16, 80, 1.5, B) + goiva(138 - i * 4, 50, -16, 100, 1.5, B)) +
        P('M100,24 L105,38 L120,38 L108,47 L112,61 L100,52 L88,61 L92,47 L80,38 L95,38Z', B) + P('M58,78 C80,72 120,72 142,78 C138,94 118,98 100,98 C82,98 62,94 58,78Z', T) + goiva(70, 86, 60, 0, 1.8, B)
      );
    case 'boina':
      return P('M60,82 C34,72 38,34 92,30 C150,28 166,58 142,82 C120,72 82,72 60,82Z', T) + L('M96,32 L100,20', T, 7) + vezes(7, (i) => goiva(62 + i * 9, 62 - i * 1.5, 18, -120 + i * 12, 1.7, B)) + L('M62,80 C84,70 118,70 140,80', p.cor, 5) + P('M64,84 L64,108 L70,108 L72,86Z M136,84 L136,108 L130,108 L128,86Z', T);
    case 'coroa':
      return (
        P('M58,66 L58,30 L74,46 L86,22 L100,44 L114,22 L126,46 L142,30 L142,66Z', p.cor, `stroke="${T}" stroke-width="4"`) +
        C(100, 56, 4, B) + C(76, 57, 3.5, B) + C(124, 57, 3.5, B) + aba(96)
      );
    case 'lenco':
      return '';
    case 'careca':
      return P('M66,72 C66,34 134,34 134,72 L134,80 L66,80Z', B, `stroke="${T}" stroke-width="3"`) + R(68, 68, 64, 14, B) + P('M60,72 C58,84 60,98 66,104 L70,84 L66,66Z M140,72 C142,84 140,98 134,104 L130,84 L134,66Z', T) + vezes(3, (i) => goiva(84 + i * 3, 62 + i * 6, 30 - i * 6, 0, 1.4, T)) + goiva(82, 48, 16, -24, 1.6, T);
    case 'grisalho':
      return (
        P('M62,100 C46,60 66,30 100,30 C134,30 154,60 138,100 L132,78 C126,64 110,60 92,64 C78,66 70,74 68,82Z', B, `stroke="${T}" stroke-width="3.5"`) +
        vezes(11, (i) => goiva(64 + i * 7.2, 66 - Math.sin((i / 10) * Math.PI) * 12, 22, -112 + i * 5, 1.7, T))
      );
  }
}

/** A Comadre tem o próprio desenho: lenço de bolinhas, brincos e tranças. */
export function comadre(cor: string): string {
  return (
    corpo({ chapeu: 'lenco', rosto: 'liso', roupa: 'xale', cor }) +
    P('M56,84 C50,130 52,150 62,166 L80,160 L74,100Z M144,84 C150,130 148,150 138,166 L120,160 L126,100Z', T) +
    goiva(60, 100, 54, 88, 1.8, B) + goiva(140, 100, 54, 92, 1.8, B) + goiva(68, 112, 40, 86, 1.6, B) + goiva(132, 112, 40, 94, 1.6, B) +
    P('M66,84 C66,60 134,60 134,84 L134,112 C132,136 116,150 100,152 C84,150 68,136 66,112Z', B) +
    P('M76,94 Q84,86 93,94 L93,97 Q84,92 76,97Z M107,94 Q116,86 124,94 L124,97 Q116,92 107,97Z', T) +
    C(85, 102, 4, T) + C(115, 102, 4, T) + P('M99,100 L93,118 L104,118Z', T) +
    P('M82,126 Q100,132 118,126 Q112,144 100,144 Q88,144 82,126Z', T) + P('M86,128 Q100,133 114,128 L112,132 Q100,136 88,132Z', B) +
    P('M52,96 C40,40 74,20 100,20 C126,20 160,40 148,96 C136,68 64,68 52,96Z', cor, `stroke="${T}" stroke-width="4"`) +
    P('M146,84 L172,110 L156,112 L160,130 L140,100Z', cor, `stroke="${T}" stroke-width="3"`) +
    [[74, 48], [100, 36], [126, 48], [88, 62], [112, 62]].map(([x, y]) => C(x!, y!, 5.5, B)).join('') +
    C(62, 126, 7, V, `stroke="${T}" stroke-width="2.5"`) + C(138, 126, 7, V, `stroke="${T}" stroke-width="2.5"`) +
    vezes(5, (i) => goiva(132, 108 + i * 5, -15 + i * 2, 4, 1.4, T))
  );
}

export function pessoa(p: Pessoa): string {
  return corpo(p) + rosto(p) + (p.lenco ? lenco(p.lenco) : '') + chapeu(p) + (p.extra ?? '');
}
