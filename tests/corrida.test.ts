import { describe, expect, it } from 'vitest';
import { Corrida, METAS, aleatorioComSemente } from '../src/regras';
import { botCapataz, botPatrao, botPeao } from '../src/ia/bot';

const BOTS = { peao: botPeao, capataz: botCapataz, patrao: botPatrao };

/** Joga a mesa atual com o bot Peão no lugar do jogador. */
function jogarMesa(c: Corrida, rnd: () => number) {
  const mesa = c.iniciarMesa();
  const adversario = BOTS[c.tipoMesa];
  while (!mesa.resultado) {
    const m = mesa.novaMao();
    while (!m.terminada) m.aplicar(m.quemDecide === 0 ? botPeao(m, rnd) : adversario(m, rnd));
    mesa.encerrarMao();
  }
  c.concluirMesa();
}

describe('Corrida', () => {
  it('começa no pago 1, mesa do Peão, com 4 pila', () => {
    const c = new Corrida();
    expect(c.pago).toBe(1);
    expect(c.nomeAdversario).toBe('Peão');
    expect(c.meta).toBe(231);
    expect(c.pila).toBe(4);
  });

  it('vencer a mesa paga recompensa e abre o Bolicho', () => {
    const c = new Corrida(aleatorioComSemente(1));
    const mesa = c.iniciarMesa();
    mesa.gloria = 250;
    mesa.mates = 2;
    mesa.tentosAdversario = 3;
    c.concluirMesa();
    expect(c.fase).toBe('recompensa');
    // 3 (Peão) + 2 mates + 3 de folga ((12-3)/3) + 0 de juros (4 pila)
    expect(c.ultimaRecompensa?.total).toBe(8);
    expect(c.pila).toBe(12);
    c.irAoBolicho();
    expect(c.oferta).toHaveLength(11);
  });

  it('comprar, vender, trocar mercadoria e seguir', () => {
    const c = new Corrida(aleatorioComSemente(3));
    c.fase = 'recompensa';
    c.pila = 30;
    c.irAoBolicho();
    const i = c.oferta.findIndex((o) => o.tipo === 'amuleto');
    const preco = c.oferta[i]!.preco;
    c.comprar(i);
    expect(c.amuletos).toHaveLength(1);
    expect(c.pila).toBe(30 - preco);
    expect(c.podeComprar(i)).toBe(false);
    const b = c.oferta.findIndex((o) => o.tipo === 'benzedura');
    c.comprar(b);
    const alvo = c.oferta[b]!.tipo === 'benzedura' ? (c.oferta[b] as { alvo: string }).alvo : '';
    expect(c.niveis[alvo as 'envido']).toBe(2);
    const pilaAntes = c.pila;
    c.vender(0);
    expect(c.pila).toBe(pilaAntes + Math.floor(preco / 2));
    c.trocarMercadoria();
    expect(c.custoTroca).toBe(6);
    c.seguir();
    expect(c.nomeAdversario).toBe('Capataz');
    expect(c.meta).toBe(Math.round(METAS[0]![1] * 1.1));
  });

  it('volta ao Bolicho depois de seguir, com a mesma mercadoria, até sentar à mesa', () => {
    const c = new Corrida(aleatorioComSemente(5));
    expect(c.podeVoltarAoBolicho).toBe(false); // começo da corrida: não há Bolicho
    c.fase = 'recompensa';
    c.pila = 30;
    c.irAoBolicho();
    c.trocarMercadoria();
    const oferta = structuredClone(c.oferta);
    const custo = c.custoTroca;
    c.seguir();
    expect(c.nomeAdversario).toBe('Capataz');
    expect(c.podeVoltarAoBolicho).toBe(true);
    c.voltarAoBolicho();
    expect(c.fase).toBe('bolicho');
    expect(c.nomeAdversario).toBe('Peão');
    expect(c.oferta).toEqual(oferta);
    expect(c.custoTroca).toBe(custo);
    c.seguir();
    c.iniciarMesa();
    expect(c.podeVoltarAoBolicho).toBe(false);
    expect(() => c.voltarAoBolicho()).toThrow();
  });

  it('volta ao Bolicho do pago anterior depois do Patrão', () => {
    const c = new Corrida(aleatorioComSemente(6));
    c.mesaIndice = 2;
    c.fase = 'recompensa';
    c.irAoBolicho();
    c.malaAberta = null; // deixa o prêmio do Patrão de lado
    c.seguir();
    expect(c.pago).toBe(2);
    c.voltarAoBolicho();
    expect(c.pago).toBe(1);
    expect(c.mesaIndice).toBe(2);
    c.seguir();
    expect(c.pago).toBe(2);
    expect(c.mesaIndice).toBe(0);
  });

  it('pular a mesa fecha o caminho de volta ao Bolicho', () => {
    const c = new Corrida(aleatorioComSemente(7));
    c.fase = 'recompensa';
    c.irAoBolicho();
    c.seguir();
    c.pularMesa();
    expect(c.podeVoltarAoBolicho).toBe(false);
  });

  it('não compra amuleto com as 5 vagas cheias', () => {
    const c = new Corrida(aleatorioComSemente(4));
    c.fase = 'recompensa';
    c.pila = 100;
    c.irAoBolicho();
    c.amuletos = [{ id: 'tropilha' }, { id: 'garrucha' }, { id: 'erva_nova' }, { id: 'poncho_velho' }, { id: 'galo_de_briga' }];
    const i = c.oferta.findIndex((o) => o.tipo === 'amuleto');
    expect(c.podeComprar(i)).toBe(false);
  });

  it('Chaleira Chiando dá um mate a mais', () => {
    const c = new Corrida();
    c.amuletos = [{ id: 'chaleira_chiando' }];
    expect(c.iniciarMesa().mates).toBe(4);
  });

  it('salva e carrega sem perder nada', () => {
    const c = new Corrida(aleatorioComSemente(9));
    c.amuletos = [{ id: 'galo_de_briga', estado: 2 }];
    c.niveis = { truco: 3 };
    c.pila = 17;
    c.fase = 'recompensa';
    c.irAoBolicho();
    const json = JSON.stringify(c.paraDados());
    const d = Corrida.deDados(JSON.parse(json));
    expect(d.paraDados()).toEqual(c.paraDados());
  });

  it('corridas inteiras com bots sempre terminam (e mostram até onde um bot sem estratégia chega)', () => {
    const rnd = aleatorioComSemente(2026);
    const alcance: number[] = [];
    for (let n = 0; n < 40; n++) {
      const c = new Corrida(rnd);
      while (c.fase !== 'derrota' && c.fase !== 'vitoria') {
        jogarMesa(c, rnd);
        if (c.fase === 'recompensa') {
          c.irAoBolicho();
          // Compra o que der, da esquerda para a direita.
          c.oferta.forEach((_, i) => c.podeComprar(i) && c.comprar(i));
          c.seguir();
        }
      }
      alcance.push(c.pago);
    }
    const media = alcance.reduce((a, b) => a + b, 0) / alcance.length;
    console.log(`Bot Peão numa corrida: chega em média ao pago ${media.toFixed(1)} (máx. ${Math.max(...alcance)})`);
    expect(media).toBeGreaterThanOrEqual(1);
  }, 30000);
});

describe('Diário da corrida', () => {
  it('guarda cada mesa e cada compra, e volta igual do save', () => {
    const rnd = aleatorioComSemente(21);
    const c = new Corrida(rnd);
    jogarMesa(c, rnd);
    expect(c.diario.mesas).toHaveLength(1);
    const m = c.diario.mesas[0]!;
    expect(m.pago).toBe(1);
    expect(m.tipo).toBe('peao');
    expect(m.maos).toBeGreaterThan(0);
    expect(['vitoria', 'derrota']).toContain(m.resultado);
    if (c.fase === 'recompensa') {
      c.pila = 50;
      c.irAoBolicho();
      const i = c.oferta.findIndex((_, k) => c.podeComprar(k) && c.oferta[k]!.tipo !== 'mala');
      c.comprar(i);
      expect(c.diario.acoes.at(-1)).toMatch(/^P1 Peão: comprou /);
    }
    expect(Corrida.deDados(c.paraDados()).diario).toEqual(c.diario);
  });

  it('pular o Capataz fica anotado como mesa pulada', () => {
    const c = new Corrida(aleatorioComSemente(2));
    c.mesaIndice = 1;
    c.pularCapataz();
    c.escolherPrenda(2);
    expect(c.diario.mesas.at(-1)?.resultado).toBe('pulada');
    expect(c.diario.acoes.at(-1)).toContain('prenda: 10 pila');
  });
});

describe('preço da benzedura', () => {
  it('sobe 2 pila por nível que ela já tem, sem encarecer as outras', () => {
    const c = new Corrida(aleatorioComSemente(1));
    expect(c.precoDaBenzedura('truco')).toBe(3);
    c.niveis.truco = 3;
    expect(c.precoDaBenzedura('truco')).toBe(7);
    expect(c.precoDaBenzedura('flor')).toBe(3);
  });
});
