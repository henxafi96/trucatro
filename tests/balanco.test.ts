import { afterEach, describe, expect, it } from 'vitest';
import { aplicarIdeias } from '../scripts/balanco/ajustes';
import { jogarCorrida } from '../scripts/balanco/jogador';
import { AMULETOS, IDS_AMULETOS } from '../src/regras';

describe('simulador de corridas', () => {
  afterEach(() => aplicarIdeias());

  it('joga a corrida até o fim e a mesma semente dá o mesmo resultado', () => {
    const a = jogarCorrida({ semente: 7 });
    expect(a.venceu || a.mesas.at(-1)!.venceu === false).toBe(true);
    expect(jogarCorrida({ semente: 7 })).toEqual(a);
  }, 30000);

  it('as ideias em teste não ficam no jogo depois de tiradas', () => {
    const antes = [...IDS_AMULETOS];
    aplicarIdeias(['peonada', 'formigueiro']);
    expect(IDS_AMULETOS).toHaveLength(antes.length + 2);
    aplicarIdeias();
    expect(IDS_AMULETOS).toEqual(antes);
    expect('peonada' in AMULETOS).toBe(false);
  });
});
