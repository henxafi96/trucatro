import { describe, expect, it } from 'vitest';
import {
  type AmuletoNaCorrida,
  AMULETOS,
  BENFEITORIAS,
  IDS_AMULETOS,
  Corrida,
  IDS_BENFEITORIAS,
  Mao,
  PRECO_BENFEITORIA,
  aleatorioComSemente,
  aplicarAmuletos,
  benfeitoriasDisponiveis,
  calcularGloria,
  carta,
} from '../src/regras';

function noBolicho(semente = 2, pila = 50) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.fase = 'recompensa';
  c.irAoBolicho();
  c.malaAberta = null;
  c.pila = pila;
  return c;
}

describe('Benfeitorias', () => {
  it('cada visita ao Bolicho oferece uma, e a versão melhorada só depois da primeira', () => {
    const c = noBolicho();
    expect(c.benfeitoriaAVenda).not.toBeNull();
    expect(BENFEITORIAS[c.benfeitoriaAVenda!.id].requer).toBeUndefined();
    expect(benfeitoriasDisponiveis([])).toHaveLength(8);
    expect(benfeitoriasDisponiveis(['capela'])).toContain('igreja_matriz');
    expect(benfeitoriasDisponiveis(IDS_BENFEITORIAS)).toEqual([]);
  });

  it('comprar custa 10 pila, fica salvo e a troca de mercadoria não muda a oferta', () => {
    const c = noBolicho();
    const id = c.benfeitoriaAVenda!.id;
    c.trocarMercadoria();
    expect(c.benfeitoriaAVenda!.id).toBe(id);
    const pila = c.pila;
    c.comprarBenfeitoria();
    expect(c.pila).toBe(pila - PRECO_BENFEITORIA);
    expect(c.podeComprarBenfeitoria()).toBe(false);
    const d = Corrida.deDados(c.paraDados());
    expect(d.benfeitorias).toEqual([id]);
    expect(d.benfeitoriaAVenda?.vendida).toBe(true);
    expect(noBolicho(2, 9).podeComprarBenfeitoria()).toBe(false);
  });

  it('cada benfeitoria muda a regra prometida', () => {
    const c = noBolicho();
    const base = { mates: c.matesPorMesa, teto: c.tetoJuros, troca: c.custoTroca, benz: c.precoBenzedura, ferraria: c.precoFerraria, max: c.maxAmuletos, oferta: c.amuletosNoBolicho };
    c.benfeitorias = ['poco_dagua', 'livro_caixa', 'mascate_amigo', 'capela', 'forja_propria', 'mangueira', 'prateleira_nova'];
    expect(c.matesPorMesa).toBe(base.mates + 1);
    expect(c.tetoJuros).toBe(7);
    expect(c.custoTroca).toBe(base.troca - 2);
    expect(c.precoBenzedura).toBe(base.benz - 1);
    expect(c.precoFerraria).toBe(4);
    expect(c.maxAmuletos).toBe(base.max + 1);
    expect(c.amuletosNoBolicho).toBe(base.oferta + 1);
    c.benfeitorias.push('acude', 'cofre_de_ferro', 'compadre_mascate', 'igreja_matriz', 'ferreiro_da_casa', 'mangueira_de_pedra', 'prateleira_cheia');
    expect(c.matesPorMesa).toBe(base.mates + 2);
    expect(c.tetoJuros).toBe(10);
    expect(c.custoTroca).toBe(0);
    expect(c.maxAmuletos).toBe(base.max + 2);
    expect(c.amuletosNoBolicho).toBe(base.oferta + 2);
    c.trocarMercadoria();
    expect(c.oferta.filter((i) => i.tipo === 'amuleto')).toHaveLength(base.oferta + 2);
    expect(c.custoTroca).toBeGreaterThan(0);
    const preco = c.precoTirarCarta;
    c.tirarCarta(0);
    expect(c.precoTirarCarta).toBe(preco);
    const i = c.oferta.findIndex((it) => it.tipo === 'benzedura');
    const alvo = (c.oferta[i] as { alvo: 'truco' }).alvo;
    const antes = c.niveis[alvo] ?? 1;
    c.comprar(i);
    expect(c.niveis[alvo]).toBe(antes + 2);
  });

  it('Sesmaria deixa raros mais comuns no Bolicho', () => {
    const raros = (benf: boolean) => {
      let n = 0;
      for (let s = 0; s < 300; s++) {
        const c = new Corrida(aleatorioComSemente(s));
        if (benf) c.benfeitorias = ['sesmaria'];
        c.fase = 'recompensa';
        c.irAoBolicho();
        n += c.oferta.filter((i) => i.tipo === 'amuleto' && AMULETOS[i.id].raridade === 'raro').length;
      }
      return n;
    };
    expect(raros(true)).toBeGreaterThan(raros(false) * 1.5);
  }, 30000);
});

function maoExemplo(): Mao {
  const m = new Mao({
    cartas: [
      [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')],
      [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
    ],
    mao: 0,
  });
  for (const a of [
    { tipo: 'jogar', carta: carta(1, 'espadas') },
    { tipo: 'jogar', carta: carta(4, 'ouros') },
    { tipo: 'jogar', carta: carta(3, 'copas') },
    { tipo: 'jogar', carta: carta(5, 'paus') },
  ] as const)
    m.aplicar(a);
  return m;
}

function pontuar(amuletos: AmuletoNaCorrida[]) {
  const m = maoExemplo();
  return aplicarAmuletos(calcularGloria(m, 0), { mao: m, amuletos, indiceMao: 0, matesRestantes: 0, matesPorMesa: 3 });
}

describe('Acabamentos de amuleto', () => {
  it('Prateado dá +30 de Lastro, Dourado +2 de Gana e Encantado Gana ×1,5', () => {
    const sem = pontuar([{ id: 'cuia_do_vo' }]);
    expect(pontuar([{ id: 'cuia_do_vo', acabamento: 'prateado' }]).lastro).toBe(sem.lastro + 30);
    expect(pontuar([{ id: 'cuia_do_vo', acabamento: 'dourado' }]).gana).toBe(sem.gana + 2);
    expect(pontuar([{ id: 'cuia_do_vo', acabamento: 'encantado' }]).gana).toBeCloseTo(sem.gana * 1.5, 2);
    expect(pontuar([{ id: 'cuia_do_vo', acabamento: 'assombrado' }]).gloria).toBe(sem.gloria);
  });

  it('Assombrado não ocupa vaga e o acabamento encarece compra e venda', () => {
    const c = noBolicho(2, 100);
    const simples = IDS_AMULETOS.filter((id) => !AMULETOS[id].vagasAmuletos && !AMULETOS[id].vagasCausos);
    c.amuletos = simples.slice(0, c.maxAmuletos).map((id) => ({ id }));
    const [x, y] = simples.slice(10);
    c.oferta = [{ tipo: 'amuleto', id: x!, preco: 10, acabamento: 'assombrado' }, { tipo: 'amuleto', id: y!, preco: 5 }];
    expect(c.podeComprar(1)).toBe(false);
    expect(c.podeComprar(0)).toBe(true);
    c.comprar(0);
    expect(c.amuletos).toHaveLength(c.maxAmuletos + 1);
    expect(c.vagasUsadas).toBe(c.maxAmuletos);
    expect(c.precoVenda(c.amuletos.length - 1)).toBe(Math.floor((AMULETOS[x!].preco + 5) / 2));
  });

  it('cerca de 15% dos amuletos do Bolicho vêm com acabamento', () => {
    let com = 0;
    let total = 0;
    for (let s = 0; s < 400; s++) {
      const c = new Corrida(aleatorioComSemente(s));
      c.fase = 'recompensa';
      c.irAoBolicho();
      for (const i of c.oferta) {
        if (i.tipo !== 'amuleto') continue;
        total++;
        if (i.acabamento) com++;
      }
    }
    expect(com / total).toBeGreaterThan(0.1);
    expect(com / total).toBeLessThan(0.21);
  }, 30000);
});
