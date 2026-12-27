import { describe, expect, it } from 'vitest';
import { carta } from '../src/regras/cartas';
import { pontosEnvido, pontosFlor, temFlor } from '../src/regras/envido';

describe('ganchos de amuletos em estudo (desligados no jogo)', () => {
  const mao = [carta(12, 'espadas'), carta(7, 'copas'), carta(4, 'paus')];
  it('figuras e 7 coringa mudam só o envido', () => {
    expect(pontosEnvido(mao)).toBe(7);
    expect(pontosEnvido(mao, { figurasValem: 5 })).toBe(7);
    expect(pontosEnvido(mao, { seteCoringa: true })).toBe(31);
    expect(pontosEnvido([carta(12, 'copas'), carta(11, 'copas'), carta(4, 'paus')], { figurasValem: 5 })).toBe(30);
  });
  it('cores valem só para a flor', () => {
    const escuras = [carta(12, 'espadas'), carta(5, 'paus'), carta(4, 'paus')];
    expect(temFlor(escuras)).toBe(false);
    expect(pontosFlor(escuras, { coresNaFlor: true })).toBe(29);
    expect(pontosEnvido(escuras, { coresNaFlor: true })).toBe(29);
  });
});
