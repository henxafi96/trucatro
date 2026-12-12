import { describe, expect, it } from 'vitest';
import { carta, pontosEnvido, pontosFlor, temFlor } from '../src/regras';

describe('envido', () => {
  it('7 e 6 do mesmo naipe é 33, o máximo', () => {
    expect(pontosEnvido([carta(7, 'copas'), carta(6, 'copas'), carta(1, 'espadas')])).toBe(33);
  });
  it('negras valem zero: rei e 7 do mesmo naipe é 27', () => {
    expect(pontosEnvido([carta(12, 'ouros'), carta(7, 'ouros'), carta(5, 'paus')])).toBe(27);
  });
  it('duas negras do mesmo naipe é 20', () => {
    expect(pontosEnvido([carta(12, 'ouros'), carta(10, 'ouros'), carta(5, 'paus')])).toBe(20);
  });
  it('sem par de naipe vale a maior branca', () => {
    expect(pontosEnvido([carta(4, 'ouros'), carta(6, 'copas'), carta(11, 'paus')])).toBe(6);
  });
  it('três negras de naipes diferentes é zero', () => {
    expect(pontosEnvido([carta(12, 'ouros'), carta(11, 'copas'), carta(10, 'paus')])).toBe(0);
  });
  it('com três do mesmo naipe usa as duas maiores', () => {
    expect(pontosEnvido([carta(5, 'paus'), carta(4, 'paus'), carta(7, 'paus')])).toBe(32);
  });
});

describe('flor', () => {
  it('três do mesmo naipe é flor: 20 + soma das brancas', () => {
    const m = [carta(5, 'paus'), carta(4, 'paus'), carta(12, 'paus')];
    expect(temFlor(m)).toBe(true);
    expect(pontosFlor(m)).toBe(29);
  });
  it('três cartas iguais de naipes diferentes não é flor', () => {
    expect(temFlor([carta(5, 'paus'), carta(5, 'copas'), carta(5, 'ouros')])).toBe(false);
  });
});
