import { describe, expect, it } from 'vitest';
import { Corrida, PRECO_TRANCA, TOTAL_PAGOS, aleatorioComSemente } from '../src/regras';

/** Corrida parada no Bolicho depois do Peão. */
function noBolicho(semente = 7): Corrida {
  const c = new Corrida(aleatorioComSemente(semente));
  c.fase = 'recompensa';
  c.pila = 40;
  c.irAoBolicho();
  return c;
}

/** Ganha a mesa em que está sentado, sem jogar as mãos. */
function vencer(c: Corrida) {
  const mesa = c.iniciarMesa();
  Object.defineProperty(mesa, 'resultado', { get: () => 'vitoria' });
  c.concluirMesa();
}

describe('tranca do Bolicho', () => {
  it('guarda a mercadoria e cobra no acerto da mesa', () => {
    const c = noBolicho();
    c.comprar(c.oferta.findIndex((i) => i.tipo === 'causo'));
    const oferta = structuredClone(c.oferta);
    const benfeitoria = structuredClone(c.benfeitoriaAVenda);
    const pila = c.pila;
    c.alternarTranca();
    expect(c.pila).toBe(pila);
    c.seguir();
    vencer(c);
    expect(c.ultimaRecompensa!.tranca).toBe(-PRECO_TRANCA);
    expect(c.pila).toBe(pila + c.ultimaRecompensa!.total);
    c.irAoBolicho();
    expect(c.oferta).toEqual(oferta);
    expect(c.benfeitoriaAVenda).toEqual(benfeitoria);
    expect(c.trancado).toBe(false);
    // Sem trancar de novo, a visita seguinte é nova e nada mais é cobrado.
    c.seguir();
    vencer(c);
    expect(c.ultimaRecompensa!.tranca).toEqual(-0);
    c.irAoBolicho();
    expect(c.oferta).not.toEqual(oferta);
  });

  it('dá para destrancar de graça até sentar, e trocar a mercadoria desfaz', () => {
    const c = noBolicho();
    c.alternarTranca();
    c.seguir();
    c.voltarAoBolicho();
    expect(c.trancado).toBe(true);
    c.alternarTranca();
    expect(c.trancado).toBe(false);
    c.alternarTranca();
    c.trocarMercadoria();
    expect(c.trancado).toBe(false);
    c.seguir();
    vencer(c);
    expect(c.ultimaRecompensa!.tranca).toEqual(-0);
    expect(c.guardada).toBeNull();
  });

  it('sobrevive a pular a mesa e ao save', () => {
    let c = noBolicho();
    const oferta = structuredClone(c.oferta);
    c.alternarTranca();
    c = Corrida.deDados(c.paraDados(), aleatorioComSemente(1));
    expect(c.trancado).toBe(true);
    c.seguir();
    c.pularMesa();
    expect(c.podeVoltarAoBolicho).toBe(false);
    c.escolherPrenda(2);
    expect(c.podeVoltarAoBolicho).toBe(false);
    c = Corrida.deDados(c.paraDados(), aleatorioComSemente(2));
    vencer(c);
    expect(c.ultimaRecompensa!.tranca).toBe(-PRECO_TRANCA);
    c.irAoBolicho();
    expect(c.oferta).toEqual(oferta);
  });

  it('amuleto que veio por outro caminho volta como vendido', () => {
    const c = noBolicho();
    const item = c.oferta.find((i) => i.tipo === 'amuleto')!;
    c.alternarTranca();
    c.seguir();
    if (item.tipo === 'amuleto') c.amuletos.push({ id: item.id });
    vencer(c);
    c.irAoBolicho();
    expect(c.oferta.find((i) => i.tipo === 'amuleto')!.vendido).toBe(true);
  });

  it('antes do último Patrão não há o que trancar', () => {
    const c = noBolicho();
    c.pago = TOTAL_PAGOS;
    c.mesaIndice = 1;
    expect(c.podeTrancar).toBe(false);
    expect(() => c.alternarTranca()).toThrow();
  });
});
