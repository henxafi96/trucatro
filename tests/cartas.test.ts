import { describe, expect, it } from 'vitest';
import { carta, compararCartas, criarBaralho, ehManilha, forca, lastro, nomeCarta } from '../src/regras';

describe('baralho', () => {
  it('tem 40 cartas, sem 8 e 9', () => {
    const b = criarBaralho();
    expect(b).toHaveLength(40);
    expect(b.some((c) => (c.numero as number) === 8 || (c.numero as number) === 9)).toBe(false);
  });
});

describe('hierarquia do truco', () => {
  const ordem = [
    carta(1, 'espadas'),
    carta(1, 'paus'),
    carta(7, 'espadas'),
    carta(7, 'ouros'),
    carta(3, 'copas'),
    carta(2, 'ouros'),
    carta(1, 'copas'),
    carta(12, 'paus'),
    carta(11, 'paus'),
    carta(10, 'paus'),
    carta(7, 'copas'),
    carta(6, 'espadas'),
    carta(5, 'espadas'),
    carta(4, 'espadas'),
  ];
  it('segue a ordem do regulamento', () => {
    for (let i = 0; i < ordem.length - 1; i++) {
      expect(compararCartas(ordem[i]!, ordem[i + 1]!), `${nomeCarta(ordem[i]!)} > ${nomeCarta(ordem[i + 1]!)}`).toBeGreaterThan(0);
    }
  });
  it('cartas equivalentes empatam (parda)', () => {
    expect(compararCartas(carta(3, 'espadas'), carta(3, 'ouros'))).toBe(0);
    expect(compararCartas(carta(1, 'copas'), carta(1, 'ouros'))).toBe(0);
    expect(compararCartas(carta(7, 'copas'), carta(7, 'paus'))).toBe(0);
  });
  it('o lastro acompanha a força', () => {
    const b = criarBaralho().sort((a, c) => forca(a) - forca(c));
    for (let i = 0; i < b.length - 1; i++) expect(lastro(b[i]!)).toBeLessThanOrEqual(lastro(b[i + 1]!));
    expect(lastro(carta(1, 'espadas'))).toBe(21);
    expect(lastro(carta(3, 'paus'))).toBe(13);
  });
  it('chama o ás de paus de pauzão', () => {
    expect(nomeCarta(carta(1, 'paus'))).toContain('Pauzão');
  });
});

describe('manilhas', () => {
  it('são as 4 cartas mais fortes', () => {
    const manilhas = criarBaralho().filter(ehManilha);
    expect(manilhas.map(nomeCarta).sort()).toEqual(
      ['7 de espadas', '7 de ouros', 'Espadão (ás de espadas)', 'Pauzão (ás de paus)'].sort(),
    );
  });
});
