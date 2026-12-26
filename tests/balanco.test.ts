import { describe, expect, it } from 'vitest';
import { jogarCorrida } from '../scripts/balanco/jogador';

describe('simulador de corridas', () => {
  it('joga a corrida até o fim e a mesma semente dá o mesmo resultado', () => {
    const a = jogarCorrida({ semente: 7 });
    expect(a.venceu || a.mesas.at(-1)!.venceu === false).toBe(true);
    expect(jogarCorrida({ semente: 7 })).toEqual(a);
  }, 30000);
});
