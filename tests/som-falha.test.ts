import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Evento } from '../src/regras';
import { carta } from '../src/regras';
import { podeVibrar, somDoEvento } from '../src/jogo/som';

const aparelho = (userAgent: string) => {
  const vibrate = vi.fn(() => {
    throw new TypeError('não vibra');
  });
  vi.stubGlobal('navigator', { userAgent, maxTouchPoints: 5, vibrate });
  return vibrate;
};
const joguei: Evento = { tipo: 'jogou', jogador: 0, carta: carta(4, 'copas') };

describe('um erro na vibração não para a mesa', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('o lance segue mesmo se o aparelho der erro ao vibrar', () => {
    const vibrate = aparelho('Android');
    expect(() => somDoEvento(joguei, true)).not.toThrow();
    expect(() => somDoEvento({ tipo: 'cantou', jogador: 1, canto: 'truco' }, false)).not.toThrow();
    expect(vibrate).toHaveBeenCalledTimes(2);
  });

  it('no iPhone nem tenta: o toque vem do interruptor', () => {
    const vibrate = aparelho('Mozilla/5.0 (iPhone; CPU iPhone OS 26_5 like Mac OS X)');
    expect(podeVibrar()).toBe(false);
    somDoEvento(joguei, true);
    expect(vibrate).not.toHaveBeenCalled();
  });
});
