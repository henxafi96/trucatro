import { describe, expect, it } from 'vitest';
import { AMULETOS, IDS_AMULETOS } from '../src/regras/amuletos';
import { EFEITOS_CURTOS, efeitoNaFicha } from '../src/jogo/efeitos-curtos';

// Largura de cada letra na Bitter 600 de 22 px (medida no navegador). O que não está aqui conta como a mais larga.
const LARGURAS: [number, string][] = [
  [4, ' '], [5, ',.:;'], [5.5, "'"], [6, 'j'], [6.5, 'l'], [7, '!()ií'], [7.5, '/J'], [8, 'IfÍ'], [8.5, 't'], [9, '"'],
  [9.5, '1?ª'], [10, '-r'], [10.5, 'sº'], [11, 'z×'], [11.5, '7cç'], [12, '+5Laevyéê÷'], [12.5, '23Fgoxàáâãóôõ'],
  [13, '4689Sbdkq'], [13.5, 'EPTZpÉÊ'], [14, '0BCYhnuÇú'], [14.5, 'R'], [15.5, 'ADKVXÀÁÂÃ'], [16, 'GOÓÔÕ'], [16.5, 'QUÚ'],
  [17, 'N'], [17.5, 'H'], [18, 'w'], [19, '%'], [19.5, 'M'], [21, 'm'], [22.5, 'W'],
];
/** A coluna do efeito na ficha em pé. */
const COLUNA = 220;

const largura = (s: string) => [...s].reduce((soma, l) => soma + (LARGURAS.find(([, letras]) => letras.includes(l))?.[0] ?? 23), 0);

/** Quantas linhas o texto ocupa, quebrando nos espaços como o jogo quebra. */
function linhas(texto: string): number {
  let n = 1;
  let linha = '';
  for (const palavra of texto.split(' ')) {
    const junto = linha ? `${linha} ${palavra}` : palavra;
    if (linha && largura(junto) > COLUNA) {
      n++;
      linha = palavra;
    } else linha = junto;
  }
  return n;
}

const numeros = (s: string) => s.match(/\d+(,\d+)?/g) ?? [];

describe('efeito à vista na ficha do amuleto', () => {
  it('todo amuleto do catálogo tem texto que cabe em 3 linhas', () => {
    expect(IDS_AMULETOS.filter((id) => linhas(efeitoNaFicha(id)) > 3)).toEqual([]);
  });

  it('a versão curta não cita número que a descrição completa não tem', () => {
    for (const id of IDS_AMULETOS) {
      const todos = numeros(AMULETOS[id].descricao);
      for (const n of numeros(EFEITOS_CURTOS[id] ?? '')) expect(todos, `${id}: ${n}`).toContain(n);
    }
  });
});
