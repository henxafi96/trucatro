import { expect, it } from 'vitest';
import { AnimacaoDaMesa } from '../src/jogo/animacao-mesa';

/** Uma cena de mentira, que só anota as animações pedidas e em que ponto elas começam. */
function preparar() {
  const pontos: number[] = [];
  const cena = {
    time: { now: 1000 },
    tweens: {
      add: () => {
        const n = pontos.push(0) - 1;
        return { seek: (ms: number) => (pontos[n] = ms) };
      },
    },
  };
  const carta = { setPosition: () => carta, setScale: () => carta, setAngle: () => carta };
  return { pontos, cena, carta: carta as never, animacao: new AnimacaoDaMesa(cena as never) };
}
const DE = { x: 0, y: 930, escala: 1, dele: false };
const ATE = { x: 0, y: 642 };

it('a mesma jogada redesenhada segue de onde estava e não recomeça depois de chegar', () => {
  const { pontos, cena, carta, animacao } = preparar();
  const jogada = {};
  animacao.voar(jogada, carta, DE, ATE);
  cena.time.now += 120;
  animacao.voar(jogada, carta, DE, ATE);
  expect(pontos).toEqual([0, 120]);
  cena.time.now += 1000;
  animacao.voar(jogada, carta, DE, ATE);
  expect(pontos).toHaveLength(2);
  animacao.voar({}, carta, DE, ATE);
  expect(pontos).toEqual([0, 120, 0]);
});

it('a vaza vencida é destacada uma vez, mesmo com a mesa redesenhada no meio', () => {
  const { cena, animacao } = preparar();
  const vaza = {};
  expect(animacao.destacando(vaza, false)).toBe(false);
  expect(animacao.destacando(vaza, true)).toBe(true);
  cena.time.now += 200;
  expect(animacao.destacando(vaza, false)).toBe(true);
  cena.time.now += 1000;
  expect(animacao.destacando(vaza, false)).toBe(false);
});
