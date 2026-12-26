import { describe, expect, it } from 'vitest';
import { Corrida, PRECO_FERRARIA, aleatorioComSemente, carta, criarBaralho, estatisticasBaralho } from '../src/regras';

function noBolicho(pila = 30) {
  const c = new Corrida(aleatorioComSemente(2));
  c.fase = 'bolicho';
  c.pila = pila;
  return c;
}

describe('Serviços do Bolicho', () => {
  it('tirar carta custa 3 pila e fica 2 mais caro a cada uso', () => {
    const c = noBolicho();
    expect(c.precoTirarCarta).toBe(3);
    c.tirarCarta(0);
    expect(c.baralho).toHaveLength(39);
    expect(c.pila).toBe(27);
    expect(c.precoTirarCarta).toBe(5);
    c.tirarCarta(0);
    expect(c.pila).toBe(22);
  });

  it('não tira carta sem pila nem abaixo de 20 cartas, e o preço fica salvo', () => {
    const pobre = noBolicho(2);
    expect(pobre.podeTirarCarta(0)).toBe(false);
    const c = noBolicho(100);
    c.baralho = c.baralho.slice(0, 20);
    expect(c.podeTirarCarta(0)).toBe(false);
    const d = noBolicho();
    d.tirarCarta(0);
    expect(Corrida.deDados(d.paraDados()).precoTirarCarta).toBe(5);
  });

  it('o preço de tirar carta recomeça ao vencer o Patrão, e só ele', () => {
    const c = noBolicho(100);
    for (const [mesaIndice, preco] of [[0, 7], [1, 7], [2, 3]] as const) {
      c.malaAberta = null;
      c.carneacoes = 2;
      c.mesaIndice = mesaIndice;
      c.fase = 'recompensa';
      c.irAoBolicho();
      expect(c.precoTirarCarta).toBe(preco);
    }
  });

  it('a Ferraria grava a marca escolhida', () => {
    const c = noBolicho();
    c.gravarMarca(5, 'vidro');
    expect(c.baralho[5]!.marca).toBe('vidro');
    expect(c.pila).toBe(30 - PRECO_FERRARIA);
    expect(c.podeGravarMarca(5, 'vidro')).toBe(false);
    expect(noBolicho(5).podeGravarMarca(0, 'ouro')).toBe(false);
  });
});

describe('Prêmio do Patrão', () => {
  it('todas as cartas vêm com marca, e trocar custa 0, 1, 2... zerando no próximo prêmio', () => {
    const c = new Corrida(aleatorioComSemente(4));
    c.mesaIndice = 2;
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    c.irAoBolicho();
    c.pila = 3;
    const cartas = () => c.malaAberta!.opcoes.map((o) => (o.tipo === 'carta' ? o.carta : null));
    expect(cartas().every((x) => x?.marca)).toBe(true);
    expect(c.precoTrocaPremio).toBe(0);
    c.trocarPremio();
    expect(c.pila).toBe(3);
    expect(c.precoTrocaPremio).toBe(1);
    c.trocarPremio();
    c.trocarPremio();
    expect(c.pila).toBe(0);
    expect(c.precoTrocaPremio).toBe(3);
    expect(c.podeTrocarPremio()).toBe(false);
    expect(cartas().every((x) => x?.marca)).toBe(true);
    c.escolherDaMala(0);
    expect(c.precoTrocaPremio).toBeNull();
  });

  it('ao vencer o Patrão, o Bolicho abre com 3 cartas para escolher', () => {
    const c = new Corrida(aleatorioComSemente(4));
    c.mesaIndice = 2;
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    c.irAoBolicho();
    expect(c.malaAberta?.titulo).toBe('Prêmio do Patrão');
    expect(c.malaAberta?.opcoes).toHaveLength(3);
    c.escolherDaMala(0);
    expect(c.baralho).toHaveLength(41);
  });

  it('vencer o Peão não dá prêmio', () => {
    const c = new Corrida(aleatorioComSemente(4));
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    c.irAoBolicho();
    expect(c.malaAberta).toBeNull();
  });
});

describe('Estatísticas do baralho', () => {
  it('baralho padrão: 4 manilhas e flor em ~4% das mãos', () => {
    const e = estatisticasBaralho(criarBaralho());
    expect(e.manilhas).toBe(4);
    // 4 naipes × C(10,3) / C(40,3) = 480 / 9880
    expect(e.chanceFlor).toBeCloseTo(480 / 9880);
    expect(e.chanceManilha).toBeCloseTo(1 - (36 * 35 * 34) / (40 * 39 * 38));
  });

  it('baralho de um naipe só sempre tem flor', () => {
    const copas = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12].map((n) => carta(n as 1, 'copas'));
    expect(estatisticasBaralho(copas).chanceFlor).toBe(1);
  });
});
