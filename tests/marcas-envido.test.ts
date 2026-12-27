import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type Canto,
  type Carta,
  Corrida,
  Mao,
  calcularGloria,
  carta,
  cartasDoEnvido,
  criarBaralho,
  mesmaCarta,
} from '../src/regras';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const cantar = (canto: Canto): Acao => ({ tipo: 'cantar', canto });
const QUERO: Acao = { tipo: 'quero' };
const NAO_QUERO: Acao = { tipo: 'nao_quero' };

// Adversário: espadão e 3 de paus vencem as vazas; envido dele é 3.
const ADV = [carta(1, 'espadas'), carta(3, 'paus'), carta(12, 'ouros')];

/** Jogador 0 canta envido (o outro responde) e depois perde as duas vazas. */
function envidoEPerde(minhas: Carta[], resposta: Acao = QUERO, adv: Carta[] = ADV): Mao {
  const m = new Mao({ cartas: [minhas, adv], mao: 0 });
  m.aplicar(cantar('envido'));
  m.aplicar(resposta);
  m.aplicar(jogar(minhas[0]!));
  m.aplicar(jogar(adv[0]!));
  m.aplicar(jogar(adv[1]!));
  m.aplicar(jogar(minhas[1]!));
  return m;
}

describe('Cartas que fazem o envido', () => {
  it('as duas maiores do melhor naipe', () => {
    const c = cartasDoEnvido([carta(5, 'copas'), carta(7, 'copas'), carta(6, 'copas')]);
    expect(c).toEqual([carta(7, 'copas'), carta(6, 'copas')]);
  });
  it('sem par de naipe, só a maior branca', () => {
    const c = cartasDoEnvido([carta(4, 'ouros'), carta(6, 'copas'), carta(11, 'paus')]);
    expect(c).toEqual([carta(6, 'copas')]);
  });
  it('no empate de pontos, prefere a carta marcada', () => {
    const marcada = carta(7, 'ouros', 'ferro');
    expect(cartasDoEnvido([carta(7, 'copas'), marcada, carta(4, 'paus')])).toEqual([marcada]);
  });
});

describe('Marcas disparam no envido vencido', () => {
  it('Ferro e Benta das cartas do envido disparam mesmo perdendo as vazas', () => {
    const m = envidoEPerde([carta(7, 'copas', 'ferro'), carta(6, 'copas', 'benta'), carta(4, 'ouros')]);
    expect(m.vazas.every((v) => v.vencedor !== 0)).toBe(true);
    const g = calcularGloria(m, 0);
    // Envido de 33: +33 Lastro; Ferro +20; envido +1 Gana; Benta +2 Gana; envido aceito ×1,5.
    expect(g.lastro).toBe(33 + 20);
    expect(g.gana).toBe((1 + 1 + 2) * 1.5);
    expect(g.passos!.filter((p) => p.origem === 'marca').map((p) => p.nome)).toEqual([
      'Marca de Ferro no envido',
      'Marca Benta no envido',
    ]);
  });

  it('carta marcada que não faz parte do envido não dispara', () => {
    const m = envidoEPerde([carta(7, 'copas'), carta(6, 'copas'), carta(4, 'ouros', 'ferro')]);
    const g = calcularGloria(m, 0);
    expect(g.passos!.some((p) => p.origem === 'marca')).toBe(false);
  });

  it('Vidro dobra a Gana no fim', () => {
    const m = envidoEPerde([carta(7, 'copas', 'vidro'), carta(6, 'copas'), carta(4, 'ouros')]);
    const g = calcularGloria(m, 0);
    expect(g.gana).toBe((1 + 1) * 2 * 1.5);
    expect(g.passos!.at(-2)).toMatchObject({ origem: 'marca', nome: 'Marca de Vidro no envido', texto: '×2 Gana' });
  });

  it('envido não querido ou perdido não dispara', () => {
    const naoQuerido = envidoEPerde([carta(7, 'copas', 'ferro'), carta(6, 'copas'), carta(4, 'ouros')], NAO_QUERO);
    expect(calcularGloria(naoQuerido, 0).passos!.some((p) => p.origem === 'marca')).toBe(false);

    // Adversário com 33 vence o envido de 31 do jogador 0.
    const adv = [carta(1, 'espadas'), carta(7, 'ouros'), carta(6, 'ouros')];
    const m = new Mao({ cartas: [[carta(5, 'copas', 'ferro'), carta(6, 'copas', 'benta'), carta(4, 'paus')], adv], mao: 0 });
    m.aplicar(cantar('envido'));
    m.aplicar(QUERO);
    expect(m.pontos[1]).toBeGreaterThan(0);
    expect(calcularGloria(m, 0).passos!.some((p) => p.origem === 'marca')).toBe(false);
  });

  it('na flor vencida, disparam as três cartas', () => {
    const flor = [carta(7, 'paus', 'ferro'), carta(6, 'paus', 'ferro'), carta(12, 'paus', 'benta')];
    const m = new Mao({ cartas: [flor, [carta(3, 'ouros'), carta(2, 'copas'), carta(6, 'espadas')]], mao: 0 });
    m.aplicar(cantar('flor'));
    const g = calcularGloria(m, 0);
    expect(g.passos!.filter((p) => p.origem === 'marca').map((p) => p.nome)).toEqual([
      'Marca de Ferro na flor',
      'Marca de Ferro na flor',
      'Marca Benta na flor',
    ]);
  });
});

describe('Marcas da corrida no envido', () => {
  it('Ouro dá pila e Vidro pode quebrar pelo envido vencido', () => {
    const c = new Corrida(() => 0); // sorte zero: o vidro sempre quebra
    const ouro = carta(7, 'copas', 'ouro');
    const vidro = carta(6, 'copas', 'vidro');
    c.baralho = [...criarBaralho().filter((x) => !mesmaCarta(x, ouro) && !mesmaCarta(x, vidro)), ouro, vidro];
    const mesa = c.iniciarMesa();
    const minhas = [ouro, vidro, carta(4, 'ouros')];
    const m = mesa.novaMao([minhas, ADV]);
    if (m.quemDecide === 1) m.aplicar(jogar(ADV[2]!));
    m.aplicar(cantar('envido'));
    m.aplicar(QUERO);
    // Depois do envido, o jogador 0 vai ao baralho: perde a mão, mas venceu o envido.
    m.aplicar({ tipo: 'ir_ao_baralho' });
    const r = mesa.encerrarMao();
    expect(r.efeitos?.map((e) => e.amuleto)).toEqual(expect.arrayContaining(['Marca de Ouro', 'Marca de Vidro no envido']));
    expect(c.baralho).not.toContain(vidro);
    expect(r.passos!.filter((p) => p.quebrou)).toMatchObject([{ quebrou: vidro, nome: 'Marca de Vidro no envido' }]);
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.ultimaRecompensa?.marcas).toBe(3);
  });
});
