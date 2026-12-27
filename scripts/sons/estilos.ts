/** Três estilos: cada momento do jogo tocado de três jeitos. A `MISTURA` diz qual vai para o jogo. */
import { type NomeSom, VOLTA_FUNDO } from '../../src/jogo/som';
import { ambiente, aoContrario, apertar, corda, corpo, emVolta, filtrar, gaita, juntar, moldar, nota, queda, rasgueado, ruido, sorteio, type Som, tambor, TAXA, uivo, vazio, vento } from './sintese';

export type Momento = Exclude<NomeSom, 'fundo'>;
/** Um momento pode ter variações, para não repetir sempre o mesmo som (na conta, elas descem em roda). */
export type Estilo = Record<Momento, () => Som[]> & { fundo: () => Som };
const VOLTA = VOLTA_FUNDO;

// ---------- Contagem da Glória (escolha do dono, dez/2026: sino e violão) ----------

/**
 * Tom de Shepard: a mesma nota em todas as oitavas, com um volume em sino sobre a altura.
 * A oitava de cima some enquanto uma nova nasce embaixo, e a escala desce sem chegar ao fundo.
 */
function shepard(grau: number, seg: number, meia: number, centro: number): Som {
  const r = vazio(seg);
  const morre = queda(meia, 0.004);
  for (let oitava = 0; oitava < 9; oitava++) {
    const f = nota(24 + oitava * 12 + grau);
    if (f > 9000) break;
    const a = Math.exp(-0.5 * (Math.log2(f / centro) / 1.15) ** 2);
    if (a < 0.01) continue;
    // As oitavas morrem juntas: se as agudas morressem antes, a ilusão se desfaz.
    for (let i = 0; i < r.length; i++) r[i]! += a * Math.sin((2 * Math.PI * f * i) / TAXA) * morre(i / TAXA);
  }
  return r.map((x, i) => x * Math.min(1, (r.length - i) / (TAXA * 0.03)));
}
/** Um degrau por efeito que acende: lá menor descendo (graus a partir de dó). O jogo os toca em roda. */
const escadaDeSino = (): Som[] => [9, 7, 5, 4, 2, 0, -1].map((g) => ambiente(juntar([[shepard(g, 0.75, 0.17, 880), 0, 1], [shepard(g + 7, 0.5, 0.08, 1400), 0, 0.18]]), 0.5, 0.12, 3600));
/** O tique dos números subindo. */
const dedilhos = (): Som[] => [69, 72, 76, 81].map((n, i) => corda(nota(n), 0.22, 840 + i, { abafada: true, forca: 0.7, brilho: 0.8 }));
/** O acorde quando o total para. */
const acordeDoTotal = (): Som[] => [ambiente(juntar([57, 64, 69, 72].map((n, i): [Som, number, number] => [corda(nota(n), 1, 850 + i), i * 0.012, i < 2 ? 0.8 : 0.9])), 0.3, 0.14, 3200)];

// ---------- Galpão: madeira, papel, moeda e fogo ----------

const madeira = (tom: number, forca: number, s: number): Som =>
  juntar([
    [corpo([[96 * tom, 0.7 * forca, 0.035], [187 * tom, 0.8, 0.03], [322 * tom, 0.8, 0.026], [518 * tom, 0.7, 0.02], [905 * tom, 0.45, 0.013], [1380 * tom, 0.2, 0.008]], 0.4), 0],
    [moldar(filtrar(ruido(0.05, s), 'faixa', 1500, 0.7), queda(0.005)), 0, 0.7],
  ]);
const papel = (s: number, seg = 0.09, de = 2200, ate = 5200): Som =>
  moldar(filtrar(ruido(seg, s), 'faixa', (t) => de + (ate - de) * (t / seg), 0.9), (t) => Math.sin(Math.PI * Math.min(1, t / seg)) ** 1.5);
const estaloPapel = (s: number): Som => moldar(filtrar(ruido(0.05, s), 'agudo', 1800), queda(0.0045));
const moeda = (tom: number): Som =>
  corpo([[2637 * tom, 0.5, 0.05], [4186 * tom, 0.4, 0.06], [5920 * tom, 0.25, 0.04], [7350 * tom, 0.15, 0.025]], 0.5);
const moedas = (n: number, s: number, dura: number): Som => {
  const r = sorteio(s);
  return juntar(Array.from({ length: n }, (_, i) => [moeda(0.86 + r() * 0.34), (i / n) * dura + r() * 0.03, 0.35 + r() * 0.5]));
};
const sala = (s: Som, v = 0.3): Som => ambiente(s, 0.35, v, 2600);
/** Copo de canha e cuia que tremem com o murro. */
const louca = (s: number, v: number): Som => {
  const r = sorteio(s);
  return juntar(Array.from({ length: 7 }, (_, i) => [corpo([[2100 + r() * 1500, 0.3, 0.03], [3900 + r() * 900, 0.15, 0.02]], 0.2), i * 0.034 + r() * 0.012, v * (1 - i / 8)]));
};
const murro = (tom: number, s: number, tremor: number): Som =>
  apertar(juntar([[tambor(62 * tom, 0.6, s, 0.1), 0, 1], [madeira(0.72 * tom, 1.6, s + 1), 0, 1.1], [madeira(0.72 * tom, 1.4, s + 2), 0.013, 0.5], [louca(s + 3, tremor), 0.03]]), 1.5);

/** O Boitatá queimando a carta: o fogo pega de um sopro e a carta estala até virar cinza. */
const cartaQueimando = (): Som => {
  const r = sorteio(181);
  const sopro = moldar(filtrar(ruido(1.3, 182), 'faixa', (t) => 380 + 900 * Math.exp(-t * 3), 0.8), (t) => Math.min(1, t / 0.07) * Math.exp(-t * 2.3) * (0.8 + 0.2 * Math.sin(t * 71)));
  const estalos: [Som, number, number][] = Array.from({ length: 34 }, (_, i) => [moldar(filtrar(ruido(0.03, 190 + i), 'faixa', 1300 + r() * 3600, 1.4), queda(0.002 + 0.003 * r())), 0.06 + r() * 1.1, 0.5 + r() ** 3 * 1.8]);
  return sala(juntar([[sopro, 0, 1.6], ...estalos]), 0.25);
};

export const galpao: Estilo = {
  ponto: dedilhos,
  fecho: acordeDoTotal,
  fogo: () => [cartaQueimando()],
  toque: () => [madeira(2.1, 0.3, 11)],
  dar: () => [21, 22, 23].map((s) => juntar([[papel(s, 0.085), 0, 1], [estaloPapel(s + 40), 0.07, 0.35]])),
  carta: () => [31, 32, 33].map((s, i) => sala(juntar([[papel(s, 0.05), 0, 0.35], [estaloPapel(s + 9), 0.045, 1], [madeira(0.96 + i * 0.05, 1, s), 0.046, 0.9]]))),
  manilha: () => [sala(apertar(juntar([[papel(41, 0.07), 0, 0.5], [estaloPapel(42), 0.062, 1.4], [madeira(0.74, 1.7, 43), 0.063, 1.4], [tambor(70, 0.4, 44, 0.1), 0.063, 0.8], [louca(45, 0.25), 0.09]]), 1.4), 0.4)],
  envido: () => [sala(juntar([[madeira(1.25, 1, 51), 0], [madeira(1.42, 1, 52), 0.13, 0.9], [madeira(1.25, 1.2, 53), 0.26, 1.1]]))],
  truco: () => [sala(murro(1, 61, 0.7), 0.5)],
  vale4: () => [sala(juntar([[murro(1.08, 71, 0.5), 0, 0.75], [murro(1.02, 73, 0.6), 0.2, 0.85], [murro(0.9, 75, 1), 0.42, 1.15]]), 0.55)],
  quero: () => [sala(juntar([[madeira(1, 1.2, 81), 0], [madeira(1.06, 1.3, 82), 0.12, 1.1]]))],
  naoquero: () => [sala(juntar([[papel(91, 0.24, 3800, 1200), 0, 0.8], [papel(92, 0.2, 3000, 1100), 0.09, 0.6], [madeira(0.8, 0.5, 93), 0.27, 0.35]]))],
  vaza: () => [sala(juntar([[papel(101, 0.16, 1500, 4200), 0, 0.7], [papel(102, 0.14, 1800, 4600), 0.07, 0.6], [estaloPapel(103), 0.19, 0.8], [madeira(1.3, 0.6, 104), 0.19, 0.6]]))],
  conta: () => [0, 2, 4, 5, 7, 9, 11, 12].map((n, i) => juntar([[moeda(0.72 * 2 ** (n / 12)), 0, 0.9], [madeira(1.7, 0.2, 110 + i), 0, 0.35]])),
  meta: () => [sala(juntar([[murro(1, 121, 0.8), 0, 0.8], [moedas(26, 122, 1.1), 0.16, 0.55], [madeira(1.1, 1, 123), 1.28, 0.6], [madeira(1.1, 1, 124), 1.42, 0.6], [murro(0.95, 125, 0.7), 1.6, 0.8]]), 0.4)],
  derrota: () => [
    sala(juntar([
      [papel(131, 0.3, 3200, 900), 0, 0.7], [papel(132, 0.3, 2600, 800), 0.16, 0.6],
      [moldar(filtrar(ruido(0.55, 133), 'faixa', (t) => 260 - 120 * t, 7), (t) => Math.sin((Math.PI * t) / 0.55) * (0.6 + 0.4 * Math.sin(t * 190))), 0.5, 3],
      [madeira(0.6, 1.4, 134), 1.12, 0.9],
      [moldar(filtrar(ruido(1.1, 135), 'agudo', 2600), (t) => 0.5 * Math.min(1, t / 0.03) * Math.exp(-t * 3.4)), 1.3, 0.5],
    ]), 0.45),
  ],
  compra: () => [sala(juntar([[moedas(5, 141, 0.26), 0, 0.8], [madeira(1.3, 0.8, 142), 0.34, 0.7]]), 0.2)],
  chefe: () => {
    // Porta que range devagar e o vento que entra no galpão.
    const r = sorteio(151);
    const rangido = vazio(1.15);
    let t = 0;
    while (t < 1.1) {
      const f = 380 + 260 * Math.sin(t * 2.4) + r() * 40;
      const p = corpo([[f, 0.6, 0.006], [f * 2.1, 0.4, 0.005], [f * 3.4, 0.25, 0.004]], 0.03);
      const i0 = Math.floor(t * TAXA);
      p.forEach((x, i) => { if (i0 + i < rangido.length) rangido[i0 + i]! += x * Math.sin((Math.PI * t) / 1.15); });
      t += 0.011 + 0.012 * Math.abs(Math.sin(t * 3.1)) + r() * 0.002;
    }
    const v = moldar(vento(2.6, 152, (x) => 420 + 260 * Math.sin(x * 1.9), 4), (x) => Math.sin((Math.PI * x) / 2.6));
    return [sala(juntar([[rangido, 0, 0.8], [v, 0.3, 3], [murro(0.7, 153, 0.4), 1.35, 1]]), 0.7)];
  },
  fundo: () => {
    // Fogo de chão: chiado baixo, estalos e grilo longe.
    const r = sorteio(161);
    const chia = moldar(filtrar(filtrar(ruido(VOLTA + 1, 162), 'grave', 700), 'agudo', 90), (t) => 0.55 + 0.2 * Math.sin((t * Math.PI * 2 * 5) / VOLTA));
    const n = Math.round(VOLTA * TAXA);
    const emenda = moldar(chia, (t) => (t < 1 ? t : t > VOLTA ? VOLTA + 1 - t : 1));
    const base = emVolta(emenda, VOLTA);
    const estalos: [Som, number, number][] = Array.from({ length: 95 }, (_, i) => {
      const forte = r() ** 5;
      return [moldar(filtrar(ruido(0.03, 170 + i), 'faixa', 1200 + r() * 3800, 1.4), queda(0.002 + 0.003 * r())), r() * VOLTA, 0.25 + forte * 2.6];
    });
    const grilo = juntar([0, 0.045, 0.09].map((d) => [moldar(corpo([[4350, 0.5, 9]], 0.03), (t) => Math.sin((Math.PI * t) / 0.03)), d]));
    const grilos: [Som, number, number][] = Array.from({ length: 20 }, (_, i) => [grilo, i * 0.8 + (i % 3) * 0.05, 0.045]);
    return emVolta(juntar([[base, 0, 0.75], ...estalos, ...grilos], n / TAXA + 0.2), VOLTA);
  },
};

// ---------- Gaita e violão: cada momento é uma frase de milonga (lá menor) ----------

const v = (n: number, seg: number, s: number, o = {}): Som => corda(nota(n), seg, s, o);
const palco = (s: Som, x = 0.28): Som => ambiente(s, 0.9, x, 3200);
const AM = [45, 52, 57, 60, 64];
const E7 = [40, 47, 52, 56, 62, 64];
const DM = [50, 57, 62, 65];
const LA = [45, 52, 57, 61, 64];
const bombo = (s: number, tom = 1): Som => juntar([[tambor(74 * tom, 0.7, s, 0.2), 0], [corpo([[410, 0.2, 0.012]], 0.1), 0]]);

export const cordas: Estilo = {
  ponto: dedilhos,
  fecho: acordeDoTotal,
  fogo: galpao.fogo,
  toque: () => [v(69, 0.18, 201, { abafada: true, forca: 0.8 })],
  dar: () => [64, 67, 69].map((n, i) => juntar([[papel(210 + i, 0.08), 0, 0.5], [v(n, 0.2, 215 + i, { abafada: true, forca: 0.6 }), 0.05, 0.8]])),
  carta: () => [45, 48, 52].map((n, i) => palco(juntar([[estaloPapel(220 + i), 0, 0.5], [madeira(1.2, 0.7, 225 + i), 0, 0.45], [v(n, 0.8, 230 + i), 0.004, 0.8]]), 0.15)),
  manilha: () => [palco(apertar(juntar([[estaloPapel(241), 0, 0.7], [bombo(242), 0, 0.9], [rasgueado([45, 52, 57, 64, 69], 1.3, 243), 0.004, 1]]), 1.1))],
  envido: () => [palco(juntar([[gaita([69, 72], 0.17, { ataque: 0.02, solta: 0.05 }), 0, 0.8], [gaita([71, 74], 0.17, { ataque: 0.02, solta: 0.05 }), 0.18, 0.8], [gaita([64, 72, 76], 0.55, { ataque: 0.03 }), 0.36, 1]]))],
  truco: () => [palco(apertar(juntar([[bombo(251), 0, 1.1], [rasgueado(E7, 0.3, 252, { passo: 0.007 }), 0, 0.9], [bombo(253, 1.15), 0.21, 0.8], [rasgueado(E7, 1.5, 254, { passo: 0.013 }), 0.21, 1.2]]), 1.2))],
  vale4: () => [
    palco(apertar(juntar([
      [bombo(261), 0, 1], [rasgueado(DM, 0.24, 262, { passo: 0.007 }), 0, 0.9], [bombo(263), 0.18, 0.8], [rasgueado(DM, 0.24, 264, { passo: 0.007 }), 0.18, 0.9],
      [bombo(265, 1.1), 0.36, 1], [rasgueado(E7, 1.9, 266, { passo: 0.014 }), 0.36, 1.2], [gaita([52, 56, 62, 68], 1.35, { ataque: 0.09, solta: 0.3 }), 0.38, 0.7],
    ]), 1.2)),
  ],
  quero: () => [palco(juntar([[v(64, 0.3, 271), 0, 0.8], [v(69, 0.9, 272), 0.12, 1], [v(57, 0.9, 273), 0.12, 0.7]]))],
  naoquero: () => [palco(juntar([[v(65, 0.3, 281), 0, 0.7], [v(64, 0.3, 282), 0.14, 0.7], [v(60, 0.9, 283), 0.28, 0.7], [v(45, 0.9, 284), 0.28, 0.6]]))],
  vaza: () => [palco(juntar([57, 60, 64, 69].map((n, i) => [v(n, 0.7, 291 + i), i * 0.055, 0.6])))],
  conta: () => [57, 59, 60, 62, 64, 65, 68, 69].map((n, i) => palco(juntar([[v(n + 12, 0.55, 300 + i, { brilho: 0.9 }), 0, 0.8], [v(n, 0.4, 310 + i), 0, 0.5]]), 0.12)),
  meta: () => [
    // Fecho de milonga: a gaita sobe, o violão responde e a frase termina em lá maior.
    palco(juntar([
      [bombo(321), 0, 0.8], [rasgueado(DM, 0.42, 322), 0, 0.8], [gaita([74, 77], 0.2, { ataque: 0.02, solta: 0.05 }), 0, 0.7], [gaita([72, 76], 0.2, { ataque: 0.02, solta: 0.05 }), 0.21, 0.7],
      [bombo(323), 0.42, 0.8], [rasgueado(E7, 0.42, 324), 0.42, 0.9], [gaita([71, 74], 0.2, { ataque: 0.02, solta: 0.05 }), 0.42, 0.7], [gaita([68, 76], 0.2, { ataque: 0.02, solta: 0.05 }), 0.63, 0.7],
      [bombo(325), 0.84, 1.1], [rasgueado(LA, 2, 326), 0.84, 1.1], [gaita([69, 73, 76, 81], 1.35, { ataque: 0.04, solta: 0.45 }), 0.84, 0.9], [bombo(327), 1.26, 0.5], [bombo(328), 1.47, 0.6],
    ])),
  ],
  derrota: () => [
    palco(juntar([
      [v(64, 0.6, 331), 0, 0.8], [v(62, 0.6, 332), 0.32, 0.8], [v(60, 0.6, 333), 0.64, 0.8], [v(59, 0.8, 334), 1, 0.8],
      [rasgueado(AM, 2, 335, { passo: 0.05, forca: 0.8, brilho: 0.3 }), 1.55, 0.9], [gaita([57, 60], 1.7, { ataque: 0.35, solta: 0.9 }), 1.5, 0.45], [bombo(336, 0.85), 1.55, 0.6],
    ]), 0.4),
  ],
  compra: () => [palco(juntar([[moedas(3, 341, 0.12), 0, 0.35], [v(73, 0.5, 342), 0.04, 0.7], [v(76, 0.5, 343), 0.12, 0.7], [v(81, 0.8, 344), 0.2, 0.8]]))],
  chefe: () => [
    palco(juntar([
      [bombo(351, 0.8), 0, 1], [gaita([45, 51], 1.1, { ataque: 0.25, solta: 0.3, desafino: 0.009 }), 0, 0.9], [bombo(352, 0.8), 0.55, 0.7],
      [bombo(353, 0.75), 1.1, 1.1], [gaita([44, 50, 56], 1.7, { ataque: 0.15, solta: 0.8, desafino: 0.011 }), 1.1, 1], [rasgueado([40, 46, 52, 58], 2, 354, { passo: 0.04 }), 1.1, 0.9],
    ]), 0.5),
  ],
  fundo: () => {
    // Milonga pampeana: bordão em 3+3+2 e um fio de melodia, bem baixinho.
    const col = VOLTA / 64;
    const bordoes = [[45, 52, 57], [45, 52, 57], [50, 57, 62], [50, 57, 62], [40, 47, 56], [40, 47, 56], [45, 52, 57], [45, 52, 57]];
    const mel: [number, number][] = [[3, 64], [6, 69], [8, 72], [14, 71], [16, 69], [22, 65], [24, 62], [30, 65], [32, 64], [35, 68], [38, 71], [40, 74], [46, 71], [48, 72], [51, 71], [54, 69]];
    const partes: [Som, number, number][] = [];
    bordoes.forEach((b, c) => {
      const o = c * 8;
      [[0, 0], [3, 1], [4, 2], [6, 1], [7, 2]].forEach(([k, j], i) => partes.push([v(b[j!]!, 1.4, 400 + o + i, { brilho: 0.3 }), (o + k!) * col, j === 0 ? 0.75 : 0.4]));
    });
    mel.forEach(([k, n], i) => partes.push([v(n, 1.6, 500 + i, { brilho: 0.55 }), k * col, 0.55]));
    return emVolta(palco(juntar(partes), 0.35), VOLTA);
  },
};

// ---------- Assombração: osso, sino, vento e uivo ----------

const campo = (s: Som, x = 0.55, cauda = 2.2): Som => ambiente(s, cauda, x, 1900);
const osso = (n: number): Som => corpo([[nota(n), 0.8, 0.045], [nota(n) * 2.76, 0.35, 0.02], [nota(n) * 5.4, 0.15, 0.01]], 0.4);
const sino = (n: number, seg: number, vol = 1): Som => {
  const f = nota(n);
  return corpo([[f * 0.5, 0.35 * vol, seg * 0.3], [f, 0.6 * vol, seg * 0.22], [f * 1.19, 0.4 * vol, seg * 0.17], [f * 1.5, 0.22 * vol, seg * 0.12], [f * 2.02, 0.3 * vol, seg * 0.1], [f * 2.74, 0.14 * vol, seg * 0.05]], seg, 0.002);
};
const surdo = (s: number, tom = 1): Som => tambor(52 * tom, 1.1, s, 0.08);
const puxada = (seg: number, s: number): Som => moldar(vento(seg, s, (t) => 300 + 900 * (t / seg) ** 2, 2.5), (t) => (t / seg) ** 2.2 * Math.min(1, (seg - t) / 0.02));

export const assombracao: Estilo = {
  ponto: dedilhos,
  fecho: acordeDoTotal,
  fogo: galpao.fogo,
  toque: () => [osso(76)],
  dar: () => [601, 602, 603].map((s) => campo(papel(s, 0.12, 1200, 3000), 0.35, 0.9)),
  carta: () => [57, 55, 60].map((n, i) => campo(juntar([[estaloPapel(611 + i), 0, 0.6], [osso(n), 0, 0.7], [madeira(0.7, 1, 614 + i), 0, 0.7]]), 0.4, 1.1)),
  manilha: () => [campo(juntar([[estaloPapel(621), 0, 0.8], [surdo(622), 0, 1.1], [osso(50), 0, 0.8], [sino(57, 2), 0.01, 0.35]]))],
  envido: () => [campo(juntar([[osso(69), 0, 0.8], [osso(68), 0.12, 0.8], [osso(72), 0.24, 0.9], [sino(69, 1.6), 0.24, 0.3]]))],
  truco: () => [campo(apertar(juntar([[puxada(0.32, 631), 0, 3.2], [surdo(632, 1.2), 0.32, 1.3], [madeira(0.5, 1.8, 633), 0.32, 1], [sino(45, 2.2), 0.32, 0.5], [sino(51, 2), 0.32, 0.25]]), 1.3))],
  vale4: () => [
    campo(apertar(juntar([[puxada(0.5, 641), 0, 3.2], [surdo(642), 0.5, 1.2], [surdo(643), 0.74, 1], [surdo(644, 0.9), 0.98, 1.5], [sino(44, 2.6), 0.98, 0.6], [sino(50, 2.4), 0.98, 0.35], [uivo(1.7, 520, 645), 0.98, 0.22]]), 1.3), 0.65),
  ],
  quero: () => [campo(juntar([[surdo(651, 1.3), 0, 0.8], [sino(64, 1.4), 0.02, 0.5], [osso(64), 0, 0.5]]))],
  naoquero: () => [campo(juntar([[moldar(vento(0.8, 661, (t) => 950 - 750 * t, 4), (t) => Math.sin((Math.PI * t) / 0.8)), 0, 3], [osso(52), 0.45, 0.5]]))],
  vaza: () => [campo(juntar([[osso(64), 0, 0.6], [osso(69), 0.07, 0.7], [osso(76), 0.14, 0.7]]), 0.5, 1.4)],
  conta: escadaDeSino,
  meta: () => [campo(juntar([[surdo(671), 0, 1], [sino(57, 3), 0, 0.5], [sino(64, 3), 0.28, 0.45], [sino(69, 3), 0.56, 0.45], [sino(73, 3), 0.84, 0.5], [surdo(672), 0.84, 1], [sino(81, 2.4), 1.05, 0.25]]), 0.6)],
  derrota: () => [campo(juntar([[sino(45, 3), 0, 0.6], [surdo(681, 0.85), 0, 0.9], [uivo(2.4, 390, 682), 0.45, 0.35], [moldar(vento(3, 683, (t) => 500 - 90 * t, 5), (t) => Math.sin((Math.PI * t) / 3)), 0.2, 2.2], [sino(44, 2.6), 1.5, 0.5]]), 0.7)],
  compra: () => [campo(juntar([[moedas(3, 691, 0.12), 0, 0.3], [sino(76, 1.2), 0.08, 0.5], [osso(81), 0.08, 0.4]]), 0.35, 1.2)],
  chefe: () => [campo(juntar([[moldar(vento(3.2, 701, (t) => 380 + 300 * Math.sin(t * 1.4), 5), (t) => Math.sin((Math.PI * t) / 3.2)), 0, 2.6], [uivo(2.2, 560, 702), 0.35, 0.42], [surdo(703, 0.85), 1.9, 1.4], [sino(39, 2.8), 1.9, 0.5]]), 0.75)],
  fundo: () => {
    const r = sorteio(711);
    const vez = (2 * Math.PI) / VOLTA;
    const sopra = moldar(juntar([[vento(VOLTA + 1, 712, (t) => 420 + 210 * Math.sin(t * vez * 2) + 90 * Math.sin(t * vez * 5), 5), 0, 3], [vento(VOLTA + 1, 713, (t) => 210 + 60 * Math.sin(t * vez * 3), 3), 0, 2.4]]), (t) => (t < 1 ? t : t > VOLTA ? VOLTA + 1 - t : 1) * (0.7 + 0.3 * Math.sin(t * vez * 3)));
    const pontos: [Som, number, number][] = [[1.5, 57], [5.2, 64], [9.1, 60], [12.6, 56]].map(([t, n]) => [sino(n!, 2.6), t! + r() * 0.2, 0.1]);
    // Coruja longe, no meio do campo.
    const pio = (seg: number) => moldar(corpo([[392, 0.8, 9], [784, 0.1, 9]], seg), (t) => Math.sin((Math.PI * t) / seg) ** 0.8);
    const coruja = juntar([[pio(0.16), 0], [pio(0.14), 0.3], [pio(0.42), 0.52]]);
    return emVolta(juntar([[sopra, 0], [campo(juntar([...pontos, [coruja, 7, 0.16]]), 0.9, 2.6), 0]]), VOLTA);
  },
};

export const ESTILOS = { galpao, cordas, assombracao };
/** Escolha do dono (dez/2026): madeira e papel no que toca toda hora, música nos momentos especiais. */
export const MISTURA: Record<NomeSom, keyof typeof ESTILOS> = {
  toque: 'galpao', dar: 'galpao', carta: 'galpao', manilha: 'galpao', truco: 'galpao', vale4: 'galpao', quero: 'galpao', naoquero: 'galpao', vaza: 'galpao', compra: 'galpao', fogo: 'galpao', fundo: 'galpao',
  envido: 'cordas', ponto: 'cordas', fecho: 'cordas', meta: 'cordas', derrota: 'cordas',
  chefe: 'assombracao', conta: 'assombracao',
};
/** Momentos com batida grave, que precisam de reforço no alto-falante do celular. */
export const COM_GRAVE: readonly Momento[] = ['carta', 'manilha', 'envido', 'truco', 'vale4', 'quero', 'meta', 'derrota', 'chefe'];
/** Volume de cada momento: o truco manda, o toque de botão quase some. */
export const VOLUME: Record<Momento, number> = { toque: 0.3, dar: 0.35, carta: 0.62, manilha: 0.85, envido: 0.68, truco: 0.95, vale4: 0.98, quero: 0.7, naoquero: 0.6, vaza: 0.5, conta: 0.55, ponto: 0.3, fecho: 0.7, meta: 0.85, derrota: 0.75, compra: 0.55, chefe: 0.85, fogo: 0.6 };
