import { describe, expect, it } from 'vitest';
import { type Acao, Mao, MaoDupla, VistaDaDupla, blefesDe, calcularGloria, carta } from '../src/regras';

const FRACAS = [carta(4, 'copas'), carta(6, 'ouros'), carta(12, 'paus')];
const BOAS = [carta(3, 'copas'), carta(2, 'espadas'), carta(5, 'paus')];
const cantar = (canto: 'envido' | 'truco' | 'retruco'): Acao => ({ tipo: 'cantar', canto });
const jogar = (m: Mao, ...lances: Acao[]) => lances.forEach((l) => m.aplicar(l));
const NAO: Acao = { tipo: 'nao_quero' };

describe('Blefe', () => {
  it('correr do truco com jogo para ganhar dá +1 Gana a quem blefou', () => {
    const m = new Mao({ cartas: [FRACAS, BOAS], mao: 0 });
    jogar(m, cantar('truco'), NAO);
    expect(blefesDe(m, 0)).toEqual(['truco']);
    expect(blefesDe(m, 1)).toEqual([]);
    const g = calcularGloria(m, 0);
    // Lastro 4 + 6 + 10; Gana 1 + 1 (mão) + 1 (truco) + 1 (blefe)
    expect(g.gana).toBe(4);
    expect(g.gloria).toBe((20 + 20) * 4);
    expect(g.passos).toContainEqual(expect.objectContaining({ canto: 'blefe', texto: '+1 Gana' }));
  });

  it('com a mão melhor não é blefe', () => {
    const m = new Mao({ cartas: [BOAS, FRACAS], mao: 0 });
    jogar(m, cantar('truco'), NAO);
    expect(blefesDe(m, 0)).toEqual([]);
    expect(calcularGloria(m, 0).gana).toBe(3);
  });

  it('conta o que já aconteceu na mesa: quem venceu a primeira e ainda ganha não blefou', () => {
    const minhas = [carta(1, 'espadas'), carta(3, 'ouros'), carta(4, 'copas')];
    const dele = [carta(4, 'ouros'), carta(2, 'copas'), carta(2, 'paus')];
    const m = new Mao({ cartas: [minhas, dele], mao: 0 });
    jogar(m, { tipo: 'jogar', carta: minhas[0]! }, { tipo: 'jogar', carta: dele[0]! }, cantar('truco'), NAO);
    expect(blefesDe(m, 0)).toEqual([]);
  });

  it('truco querido e perdido não é blefe que deu certo', () => {
    const m = new Mao({ cartas: [FRACAS, BOAS], mao: 0 });
    jogar(m, cantar('truco'), { tipo: 'quero' });
    while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0]! });
    expect(blefesDe(m, 0)).toEqual([]);
  });

  it('no envido vale quem tinha mais pontos, e só aparece com a mão terminada', () => {
    const dele = [carta(7, 'copas'), carta(6, 'copas'), carta(4, 'paus')];
    const m = new Mao({ cartas: [FRACAS, dele], mao: 0 });
    jogar(m, cantar('envido'), NAO);
    expect(blefesDe(m, 0)).toEqual([]);
    expect(calcularGloria(m, 0).conquistas).not.toContain('blefe');
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(blefesDe(m, 0)).toEqual(['envido']);
  });

  it('empate no envido é blefe só para quem não é mão', () => {
    const a = [carta(7, 'copas'), carta(6, 'copas'), carta(4, 'paus')];
    const b = [carta(7, 'paus'), carta(6, 'paus'), carta(4, 'ouros')];
    for (const mao of [0, 1] as const) {
      const m = new Mao({ cartas: [a, b], mao });
      if (mao === 1) m.aplicar({ tipo: 'jogar', carta: b[2]! });
      jogar(m, cantar('envido'), NAO, { tipo: 'ir_ao_baralho' });
      expect(blefesDe(m, 0)).toEqual(mao === 0 ? [] : ['envido']);
    }
  });

  it('envido e truco na mesma mão contam duas vezes, e a benzedura vale para cada um', () => {
    const dele = [carta(3, 'copas'), carta(7, 'copas'), carta(2, 'espadas')];
    const m = new Mao({ cartas: [FRACAS, dele], mao: 0 });
    jogar(m, cantar('envido'), NAO, cantar('truco'), NAO);
    expect(blefesDe(m, 0)).toEqual(['envido', 'truco']);
    const sem = calcularGloria(m, 0);
    const com = calcularGloria(m, 0, { blefe: 2 });
    expect(com.gana - sem.gana).toBe(8);
    expect(com.lastro - sem.lastro).toBe(120);
  });

  it('em dupla compara as cartas das duas equipes e vale para os dois parceiros', () => {
    const fracas = [[carta(4, 'copas'), carta(6, 'ouros'), carta(12, 'paus')], [carta(4, 'paus'), carta(5, 'ouros'), carta(10, 'copas')]];
    const boas = [[carta(3, 'copas'), carta(2, 'espadas'), carta(5, 'paus')], [carta(1, 'espadas'), carta(3, 'paus'), carta(6, 'copas')]];
    const nova = (minhas: typeof fracas, deles: typeof fracas) => {
      const m = new MaoDupla({ cartas: [minhas[0]!, deles[0]!, minhas[1]!, deles[1]!], mao: 0 });
      m.aplicar(0, cantar('truco'));
      m.aplicar(m.decidem[0]!, NAO);
      return m;
    };
    const blefou = nova(fracas, boas);
    for (const a of [0, 2] as const) expect(calcularGloria(new VistaDaDupla(blefou, a), 0).conquistas).toContain('blefe');
    expect(blefesDe(new VistaDaDupla(nova(boas, fracas), 0), 0)).toEqual([]);
  });
});
