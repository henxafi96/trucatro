import { afterEach, describe, expect, it } from 'vitest';
import { PACOTES, aplicarPacote } from '../scripts/balanco/ajustes';
import { jogarCorrida } from '../scripts/balanco/jogador';
import { AMULETOS } from '../src/regras';

describe('simulador de corridas', () => {
  afterEach(() => aplicarPacote());

  it('joga a corrida até o fim e a mesma semente dá o mesmo resultado', () => {
    const a = jogarCorrida({ semente: 7 });
    expect(a.venceu || a.mesas.at(-1)!.venceu === false).toBe(true);
    expect(jogarCorrida({ semente: 7 })).toEqual(a);
  }, 30000);

  it('o pacote em teste não fica no jogo depois de tirado', () => {
    const antes = AMULETOS.faca_de_ponta.pontuar;
    aplicarPacote('todos');
    expect(AMULETOS.faca_de_ponta.pontuar).toBe(PACOTES.todos.faca_de_ponta!.pontuar);
    aplicarPacote();
    expect(AMULETOS.faca_de_ponta.pontuar).toBe(antes);
  });
});
