/**
 * Monta a frente de cada carta (200 × 290) e o verso. Os números dos cantos, a força e o selo
 * da marca são desenhados pelo jogo por cima: por isso os cantos ficam limpos.
 */
import { B, C, G, K, L, R, T, V, folha, goiva, vezes } from '../gravura/base';
import { figura } from './figuras';
import { manilha } from './manilhas';
import { type Naipe, naipe } from './naipes';

export const LARG = 200;
export const ALT = 290;

/** Onde vão os naipes contados: [escala, [x, y] a partir do meio da carta]. */
const POSICOES: Record<number, [number, [number, number][]]> = {
  2: [0.88, [[0, -64], [0, 64]]],
  3: [0.62, [[0, -82], [0, 0], [0, 82]]],
  4: [0.62, [[-38, -56], [38, -56], [-38, 56], [38, 56]]],
  5: [0.56, [[-40, -64], [40, -64], [0, 0], [-40, 64], [40, 64]]],
  6: [0.5, [[-36, -66], [36, -66], [-36, 0], [36, 0], [-36, 66], [36, 66]]],
  7: [0.45, [[-38, -66], [38, -66], [0, -33], [-38, 0], [38, 0], [-38, 66], [38, 66]]],
};

/** As "pintas" do baralho espanhol: em quantos lugares a moldura abre em cada naipe. */
const PINTAS: Record<Naipe, number> = { ouros: 0, copas: 1, espadas: 2, paus: 3 };

function moldura(s: Naipe): string {
  let d = 'M12,12 V278 M188,12 V278 ';
  for (const y of [12, 278]) {
    let x = 12;
    for (let i = 0; i < PINTAS[s]; i++) {
      const vao = 100 + (i - (PINTAS[s] - 1) / 2) * 26;
      d += `M${x},${y} H${vao - 6} `;
      x = vao + 6;
    }
    d += `M${x},${y} H188 `;
  }
  return L(d, T, 3);
}

function miolo(n: number, s: Naipe): string {
  if (n >= 10) {
    const quadro = `<clipPath id="painel"><rect x="28" y="44" width="144" height="202"/></clipPath><g clip-path="url(#painel)">${G('translate(-28 46) scale(1.01)', figura(n, s === 'copas' || s === 'ouros'))}</g>`;
    return quadro + L('M28,44 h144 v202 h-144Z', T, 5) + C(136, 196, 41, T) + C(136, 196, 36, B) + naipe(s, 136, 196, s === 'ouros' ? 0.56 : 0.5);
  }
  const cena = manilha(n, s);
  if (cena) return cena;
  if (n <= 1) {
    // Ás (e o 0, a carta escondida): o naipe grande, com o vento passando atrás.
    const cortes = vezes(9, (i) => {
      const a = 30 + ((i * 7) % 4) * 8;
      const b = 30 + ((i * 5) % 4) * 8;
      const alto = 62 + i * 5.5;
      const baixo = 184 + i * 5.5;
      return [alto, baixo].map((y) => goiva(20, y, a, 0, 2, T) + goiva(180, y, -b, 0, 2, T)).join('');
    });
    return cortes + naipe(s, 100, 145, s === 'ouros' ? 1.3 : s === 'espadas' ? 1.75 : 1.5);
  }
  const [escala, lugares] = POSICOES[n]!;
  return lugares.map(([x, y]) => naipe(s, 100 + x, 145 + y, escala)).join('');
}

/** Papel limpo embaixo dos números, na largura que cada um precisa. */
function cantos(n: number): string {
  const w = n >= 10 ? 52 : 38;
  return R(6, 6, w, 46, B) + R(LARG - 6 - w, ALT - 52, w, 46, B);
}

/** Números desenhados à mão, só para as cartas da capa (no jogo quem escreve é a tela). */
const NUMERO: Record<number, string> = {
  1: 'M14,20 L26,12 V42 M15,42 H36',
  7: 'M13,14 H34 L22,42',
};

/** A frente da carta sem o acabamento da impressão, para a capa. */
export function svgMiolo(n: number, s: Naipe, comNumero = false): string {
  const numero = comNumero && NUMERO[n] ? L(NUMERO[n], s === 'copas' || s === 'ouros' ? K : T, 7) : '';
  return R(0, 0, LARG, ALT, T) + R(5, 5, 190, 280, B) + moldura(s) + miolo(n, s) + cantos(n) + (numero && numero + G('translate(200 290) rotate(180)', numero));
}

const TINTA_EMBAIXO = R(4, 4, LARG - 8, ALT - 8, V);

/** SVG completo da frente da carta. O número 0 é o naipe sozinho, para a carta que esconde o número. */
export const svgCarta = (n: number, s: Naipe): string => folha(`0 0 ${LARG} ${ALT}`, svgMiolo(n, s), { falhas: true, fundo: TINTA_EMBAIXO });

/** Verso: as listras do pala e a marca de fogo da estância. */
export function svgVerso(): string {
  const listras = [24, 250].map((y) => R(14, y, 172, 5, B) + R(14, y + 10, 172, 4, T) + R(14, y + 16, 172, 3, B)).join('');
  const riscos = vezes(26, (i) => goiva(18 + ((i * 37) % 140), 60 + i * 6.8, 34, 0, 1.8, T));
  const marca = C(100, 145, 46, T) + C(100, 145, 40, B) + L('M80,172 V130 A20,20 0 0 1 120,130 V172 M100,110 V96 M86,150 H114', T, 9);
  return folha(`0 0 ${LARG} ${ALT}`, R(0, 0, 200, 290, T) + R(6, 6, 188, 278, B) + R(14, 14, 172, 262, K) + listras + riscos + marca, { falhas: true, fundo: TINTA_EMBAIXO });
}
