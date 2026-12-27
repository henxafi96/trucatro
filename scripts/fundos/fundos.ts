/**
 * Os fundos das telas, em pé (720 × 1280) e deitados (2448 × 720, com o desenho de 1280 no meio:
 * as bordas só aparecem em telas mais largas que 16:9). Os textos e botões ficam por conta do jogo.
 */
import { B, C, G, K, L, P, R, T, T2, V, V2, goiva, sorteio, vezes } from '../gravura/base';
import { lagarta, lingua, loboSilhueta, noiva, porca, porco, tropeiro } from '../gravura/assombracoes';
import { cuia, gaucho } from '../gravura/gaucho';
import { LETRAS, UNIDADE } from '../gravura/letras';
import { type Curva, cerca, coxilha, figueira, pasto, tabuas, vento } from '../gravura/paisagem';
import { svgMiolo } from '../cartas/carta';

export const PE = { x0: 0, x1: 720, alt: 1280 };
/** Deitado: 1280 no meio e 584 de cada lado. */
export const DEITADO = { x0: -584, x1: 1864, alt: 720 };
type Tela = typeof PE;

const larg = (t: Tela) => t.x1 - t.x0;
/** Densidade dos cortes: os números dos desenhos valem para 720 de largura. */
const na = (t: Tela, n: number) => Math.round((n * larg(t)) / 720);

/** Uma palavra do logo, com a madeira gasta riscada por cima. `y` é o pé das letras. */
function palavra(s: string, x: number, y: number, corpo: number): string {
  const total = [...s].reduce((t, c) => t + LETRAS[c]!.largura, 0);
  const k = corpo / UNIDADE;
  let cx = x - (total * k) / 2;
  const letras = [...s]
    .map((c) => {
      const d = `<path transform="translate(${cx.toFixed(1)} ${y}) scale(${k} ${-k})" d="${LETRAS[c]!.d}"/>`;
      cx += LETRAS[c]!.largura * k;
      return d;
    })
    .join('');
  const r = sorteio(Math.round(corpo));
  const riscos = vezes(34, () =>
    goiva(x - 360 + r() * 720, y - corpo * 0.05 - r() * corpo * 0.62, corpo * (0.2 + r() * 0.5), (r() - 0.5) * 5, corpo * 0.011, T),
  );
  const id = `letras-${s}`;
  return `<g fill="${B}">${letras}</g><clipPath id="${id}">${letras}</clipPath><g clip-path="url(#${id})">${riscos}</g>`;
}
export const logo = () => palavra('PAGO', 360, 186, 208) + palavra('ASSOMBRADO', 360, 284, 95);

const lua = (x: number, y: number, r: number) =>
  C(x, y, r, B) +
  vezes(9, (i) => goiva(x - r + 8 + ((i * 53) % 50), y - r * 0.73 + i * r * 0.18, (70 + ((i * 31) % 60)) * (r / 150), 0, 3.4, T) + goiva(x + r - 2 - ((i * 37) % 40), y - r * 0.64 + i * r * 0.173, (-60 - ((i * 29) % 60)) * (r / 150), 0, 3.4, T));

/** O morro da lua, com o capim em cima. */
const morro: Curva = (x) => 620 + Math.pow((x - 592) / 13, 2) * 0.42;

/** A capa: o gaúcho com as cartas e o mate, e as assombrações em volta. Desenhada em 720 × 845. */
function cena(x0: number, x1: number): string {
  const l = x1 - x0;
  const q = (n: number) => Math.round((n * l) / 720);
  const a = coxilha(x0 - 10, x1 + 10, 690, 20, 150, 90, 1290, V, T, 5, q(50));
  return (
    vento(x0, 320, l, 330, q(60), V, 14, 190, 2.8) +
    G('translate(122 428) scale(.8)', tropeiro(V, T)) +
    figueira(66, a.f(66) + 4, 1.02, V, T) +
    lua(588, 470, 150) +
    P('M400,720 C470,650 530,622 592,620 C660,620 700,646 760,690 L760,760 L400,760Z', V) +
    vezes(12, (i) => goiva(470 + ((i * 71) % 230), 640 + i * 5, 60 + ((i * 17) % 40), (((i * 71) % 230) - 120) * 0.09, 2.2, T)) +
    pasto(morro, 470, 730, 15, V, 6, 60) +
    G('translate(588 630) scale(.5)', loboSilhueta()) +
    P('M500,628 L650,628 L650,640 L500,638Z', V) +
    pasto(628, 506, 640, 15, V, 3, 34) +
    cerca(a.f, x0 - 6, x1 + 10, 64, 48, V) +
    a.s +
    pasto(a.f, x0 - 10, x1 + 10, 26, V, 7, q(130)) +
    G('translate(214 712) scale(.98)', noiva(B, T)) +
    G('translate(672 768) scale(.6)', porca(T, V)) +
    vezes(7, (i) => G(`translate(${622 + i * 15} ${783 + (i % 2) * 9}) scale(.23)`, porco(T))) +
    G('translate(37 748) scale(.58)', lagarta(T)) +
    G('translate(118 346) scale(1.36)', gaucho({ olho: B })) +
    G('translate(528 742) scale(-.98 .98)', cuia(false)) +
    // A mão na cuia.
    P('M640,850 C632,812 610,800 590,786 L560,838 L590,880Z', T, `stroke="${B}" stroke-width="4"`) +
    vezes(4, (i) => `<rect x="${500 + i * 3}" y="${738 + i * 19}" width="86" height="20" rx="10" fill="${B}" stroke="${T}" stroke-width="4"/>`) +
    (
      [
        [7, 'ouros', -15, 92, 700],
        [1, 'espadas', -3, 164, 674],
        [1, 'paus', 9, 246, 676],
      ] as const
    )
      .map(([n, s, giro, x, y]) => G(`translate(${x} ${y}) rotate(${giro} 74 110) scale(.74)`, svgMiolo(n, s, true)))
      .join('') +
    R(x0 - 10, 838, l + 20, 500, T) +
    pasto(846, x0 - 10, x1 + 10, 46, T, 4, q(120))
  );
}

const noChao = (t: Tela, y: number) => vento(t.x0, y, larg(t), t.alt - y, na(t, 40), T2, 33, 180, 3);

function capa(t: Tela): string {
  // Em pé: o nome menor no alto e a cena mais acima, porque as folhas dos dois jogos cobrem o pé.
  if (t === PE) return R(0, 0, 720, 1280, T) + G('translate(0 -124)', cena(0, 720)) + noChao(t, 756) + G('translate(137 4) scale(.62)', logo());
  // Deitada: a mesma cena, menor, à esquerda; o campo segue até as bordas e os botões ficam à direita.
  const k = 0.85;
  const dx = 10;
  return R(t.x0, 0, larg(t), 720, T) + G(`translate(${dx} 0) scale(${k})`, cena((t.x0 - dx) / k, (t.x1 - dx) / k) + logo());
}

/** Horizonte com figueira e cerca, para as telas de jogo. `y` é a altura do campo. */
function campoAoFundo(t: Tela, y: number, xFigueira: number, escala: number): string {
  const a = coxilha(t.x0 - 10, t.x1 + 10, y, 16, 120, 40, t.alt + 10, V, V2, 5, na(t, 40));
  return figueira(xFigueira, a.f(xFigueira) + 4, escala, V, T) + cerca(a.f, t.x0 - 6, t.x1 + 60, 58, 46, V) + a.s + pasto(a.f, t.x0 - 10, t.x1 + 10, 26, V, 7, na(t, 130));
}

function mesa(t: Tela): string {
  const ceu = R(t.x0, 0, larg(t), t.alt, T) + vento(t.x0, 205, larg(t), t.alt - 340, na(t, 46), T2, 12, 220, 3);
  if (t === PE) return ceu + vento(0, 170, 720, 10, 26, V, 4, 150, 3) + campoAoFundo(t, 1040, 600, 0.82) + pasto(1290, -10, 730, 44, T, 9, 110);
  return ceu + campoAoFundo(t, 640, 1120, 0.7) + pasto(730, t.x0 - 10, t.x1 + 10, 40, T, 9, na(t, 110));
}

/** O campo à noite, atrás do caminho e das salas. O cabeçalho é desenhado pelo jogo. */
function campo(t: Tela): string {
  const y = t === PE ? 1010 : 600;
  return R(t.x0, 0, larg(t), t.alt, T) + vento(t.x0, 90, larg(t), y - 160, na(t, 60), T2, 21, 240, 3) + lua(t === PE ? 590 : 1130, 210, 96) + campoAoFundo(t, y, t === PE ? 110 : 90, 0.95) + pasto(t.alt + 10, t.x0 - 10, t.x1 + 10, 40, T, 9, na(t, 110));
}

/** A parede e o balcão de tábuas do Bolicho, com a noite no cabeçalho. */
function bolicho(t: Tela): string {
  const h = t === PE ? 140 : 96;
  return (
    R(t.x0, 0, larg(t), t.alt, V) +
    tabuas(t.x0, t.x1, h + 56, t.alt + 10, 104, V2, V2, 5) +
    R(t.x0, 0, larg(t), h, T) +
    vento(t.x0, h - 6, larg(t), 14, na(t, 30), T, 8, 120, 5) +
    vento(t.x0, h - 12, larg(t), 8, na(t, 16), V, 3, 120, 2.4)
  );
}

/** Onde fica o fogo de chão da festa (as chamas são animadas pelo jogo). */
const FOGO = { x: 200, y: 584 };

/** O rancho de santa-fé com as janelas acesas e o fogo de chão na frente. */
function festa(t: Tela): string {
  const a = coxilha(t.x0 - 10, t.x1 + 10, 520, 14, 130, 60, t.alt + 10, V, V2, 5, na(t, 60));
  const x = 470;
  const y = a.f(x) + 20;
  const rancho =
    P(`M${x - 120},${y} V${y - 96} H${x + 120} V${y}Z`, T, `stroke="${B}" stroke-width="3"`) +
    vezes(13, (i) => L(`M${x - 108 + i * 18},${y - 90} V${y - 4}`, T2, 3)) +
    P(`M${x - 156},${y - 82} C${x - 90},${y - 130} ${x - 60},${y - 170} ${x - 40},${y - 184} L${x + 40},${y - 184} C${x + 60},${y - 170} ${x + 90},${y - 130} ${x + 156},${y - 82}Z`, B, `stroke="${T}" stroke-width="4"`) +
    vezes(24, (i) => goiva(x - 38 + i * 3.2, y - 180, 100, 142 - i * 4.4, 2.4, T)) +
    P(`M${x - 20},${y} V${y - 66} H${x + 20} V${y}Z`, B, `stroke="${T}" stroke-width="4"`) +
    [-74, 74].map((d) => P(`M${x + d - 17},${y - 40} v-30 h34 v30Z`, B, `stroke="${T}" stroke-width="4"`) + L(`M${x + d},${y - 70} v30 M${x + d - 17},${y - 55} h34`, T, 3)).join('');
  const { x: fx, y: fy } = FOGO;
  const lenha = P(`M${fx - 52},${fy + 8} L${fx + 40},${fy - 10} L${fx + 46},${fy + 2} L${fx - 46},${fy + 20}Z M${fx + 52},${fy + 8} L${fx - 40},${fy - 10} L${fx - 46},${fy + 2} L${fx + 46},${fy + 20}Z`, T, `stroke="${V}" stroke-width="3"`);
  const chaleira = G(`translate(${fx + 96} ${fy + 4})`, P('M-20,12 C-26,-14 -14,-22 0,-22 C14,-22 26,-14 20,12Z M18,-8 L34,-20 L38,-14 L20,4Z', T) + L('M-14,-20 C-14,-42 14,-42 14,-20', T, 4) + goiva(-10, -14, 20, 80, 2.4, B));
  return (
    R(t.x0, 0, larg(t), t.alt, T) +
    vento(t.x0, 40, larg(t), 420, na(t, 60), V, 14, 190, 2.8) +
    figueira(650, a.f(650) + 4, 0.95, V, T) +
    cerca(a.f, t.x0 - 6, t.x1 + 60, 62, 46, V) +
    a.s +
    pasto(a.f, t.x0 - 10, t.x1 + 10, 24, V, 7, na(t, 130)) +
    rancho +
    lenha +
    chaleira +
    pasto(t.alt + 10, t.x0 - 10, t.x1 + 10, 50, T, 9, na(t, 110))
  );
}

/** A noite das assombrações: fim de corrida. */
function noite(t: Tela): string {
  const a = coxilha(t.x0 - 10, t.x1 + 10, 560, 18, 150, 90, t.alt + 10, V, V2, 5, na(t, 60));
  const xl = 604;
  return (
    R(t.x0, 0, larg(t), t.alt, T) +
    vento(t.x0, 40, larg(t), 480, na(t, 60), V, 14, 190, 2.8) +
    lua(xl, 420, 118) +
    figueira(70, a.f(70) + 4, 1.1, V, T) +
    cerca(a.f, t.x0 - 6, t.x1 + 60, 64, 46, V) +
    a.s +
    G(`translate(${xl} ${a.f(xl) + 8}) scale(.52)`, loboSilhueta()) +
    pasto(a.f, t.x0 - 10, t.x1 + 10, 24, V, 7, na(t, 150)) +
    G(`translate(196 ${a.f(196) + 22}) scale(.8)`, noiva(B, T)) +
    pasto(t.alt + 10, t.x0 - 10, t.x1 + 10, 50, T, 9, na(t, 110))
  );
}

export const FUNDOS: Record<string, (t: Tela) => string> = { capa, mesa, campo, bolicho, festa, noite };

/** Ícone do app: a cuia que olha para você. */
export const icone = () => R(-20, -20, 400, 400, V) + vento(0, 20, 360, 200, 18, V2, 5, 120, 4) + P('M-10,270 C80,240 260,250 370,262 L370,380 L-10,380Z', T) + G('translate(170 236) scale(1.42)', cuia(true));

/** Língua de fogo sozinha, para o jogo animar a fogueira. */
export const fogo = () => G('translate(50 128) scale(1.9)', lingua(0, 0, 1));
