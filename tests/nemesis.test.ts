import { describe, expect, it } from 'vitest';
import {
  CHEFES,
  type Carta,
  Corrida,
  type IdNemesis,
  NEMESES,
  PAGO_DA_VOLTA,
  PAGO_DO_NEMESIS,
  TENTOS_DO_NEMESIS,
  aleatorioComSemente,
  carta,
  escolherNemesis,
  miuda,
} from '../src/regras';
import { botDaMesa } from '../src/ia/bot';

const cartas = (...cs: [number, Carta['naipe']][]) => cs.map(([n, naipe]) => carta(n as Carta['numero'], naipe));
const FRACAS = () => cartas([4, 'paus'], [5, 'ouros'], [6, 'copas']);
const FORTES = () => cartas([1, 'espadas'], [7, 'espadas'], [3, 'ouros']);

/** Corrida no fim do pago anterior ao do nêmesis, para sair do Bolicho e chegar nele. */
function antesDoNemesis(mexer: (c: Corrida) => void = () => {}): Corrida {
  const c = new Corrida(aleatorioComSemente(4));
  c.pago = PAGO_DO_NEMESIS - 1;
  c.mesaIndice = 2;
  c.fase = 'bolicho';
  mexer(c);
  return c;
}
/** Corrida na mesa do nêmesis pedido. */
function naMesaDele(id: IdNemesis): Corrida {
  const c = antesDoNemesis();
  c.seguir();
  c.nemesis = { id, pago: PAGO_DO_NEMESIS };
  c.mesaIndice = 1;
  return c;
}

describe('Escolha do nêmesis', () => {
  const de = (mexer: (c: Corrida) => void) => {
    const c = antesDoNemesis(mexer);
    c.seguir();
    return c.nemesis?.id;
  };

  it('combate o lado mais forte da build', () => {
    expect(de((c) => (c.amuletos = [{ id: 'cuia_do_vo' }, { id: 'relogio_de_bolso' }, { id: 'rebenque' }]))).toBe('escrivao');
    expect(de((c) => (c.amuletos = [{ id: 'laco_trancado' }, { id: 'lenco_colorado' }]))).toBe('capinador');
    expect(de((c) => (c.amuletos = [{ id: 'chapeu_tapeado' }, { id: 'rebenque' }]))).toBe('sao_tome');
    expect(de((c) => (c.amuletos = [{ id: 'cusco_fiel' }, { id: 'taba' }]))).toBe('estancieiro');
    expect(de((c) => c.baralho.push(...Array.from({ length: 11 }, () => carta(1, 'espadas'))))).toBe('adagueiro');
  });

  it('sem build de amuletos, olha com que canto o jogador mais vence', () => {
    expect(de((c) => (c.vitoriasPorCanto = { envido: 12, truco: 15 }))).toBe('escrivao');
    expect(de((c) => (c.vitoriasPorCanto = { envido: 3, truco: 25 }))).toBe('sao_tome');
  });

  it('sempre escolhe alguém, sem sorteio', () => {
    const c = new Corrida(aleatorioComSemente(1));
    expect(NEMESES).toContain(escolherNemesis(c));
    expect(escolherNemesis(c)).toBe(escolherNemesis(c));
  });

  it('chega uma vez só, e não aparece em dupla nem em trio', () => {
    const c = antesDoNemesis();
    c.seguir();
    const { nemesis } = c;
    expect(nemesis?.pago).toBe(PAGO_DO_NEMESIS);
    expect(c.infoMesa(1).chefe).toBe(nemesis!.id);
    expect(c.infoMesa(0).chefe).toBeNull();
    const dupla = antesDoNemesis((x) => (x.pessoas = 2));
    dupla.seguir();
    expect(dupla.nemesis).toBeNull();
  });

  it('vai no save; save antigo segue sem ele', () => {
    const c = naMesaDele('sao_tome');
    const d = c.paraDados();
    expect(Corrida.deDados(d).chefeAtual).toBe('sao_tome');
    delete d.nemesis;
    expect(Corrida.deDados(d).chefeAtual).toBeNull();
  });
});

describe('Mesa do nêmesis', () => {
  it('meta maior, prêmio em dobro e os tentos de cada um', () => {
    const comum = naMesaDele('escrivao');
    comum.nemesis = null;
    for (const id of NEMESES) {
      const c = naMesaDele(id);
      expect(c.infoMesa(1).premio).toBe(2 * comum.infoMesa(1).premio);
      expect(c.meta).toBe(Math.round(comum.meta * 1.25));
      expect(c.iniciarMesa(1).tentosAdversario).toBe(TENTOS_DO_NEMESIS[id]);
      const tentos = TENTOS_DO_NEMESIS[id];
      expect(/Começa com (\d) tentos/.exec(CHEFES[id].regra)?.[1] ?? '0').toBe(String(tentos));
    }
  });

  it('dá para fugir uma vez: ele volta no pago seguinte e aí não dá mais', () => {
    const c = naMesaDele('capinador');
    expect(c.podePular).toBe(true);
    c.pularMesa();
    expect(c.nemesis).toEqual({ id: 'capinador', pago: PAGO_DA_VOLTA, fugiu: true });
    c.escolherPrenda(2);
    expect(c.chefeAtual).toBe(c.chefes[PAGO_DO_NEMESIS - 1]);
    c.pago = PAGO_DA_VOLTA;
    c.mesaIndice = 0;
    expect(c.podePular).toBe(true);
    c.mesaIndice = 1;
    expect(c.chefeAtual).toBe('capinador');
    expect(c.podePular).toBe(false);
  });

  it('Capinador ganha 1 tento por flor sua; a Glória da flor não muda', () => {
    const c = naMesaDele('capinador');
    const mesa = c.iniciarMesa(1);
    const m = mesa.novaMao([cartas([4, 'copas'], [5, 'copas'], [6, 'copas']), cartas([4, 'paus'], [5, 'ouros'], [12, 'espadas'])]);
    m.aplicar({ tipo: 'cantar', canto: 'flor' });
    if (!m.terminada) m.aplicar({ tipo: 'ir_ao_baralho' });
    const antes = mesa.tentosAdversario;
    const r = mesa.encerrarMao();
    expect(mesa.tentosAdversario - antes).toBe(m.pontos[1] + 1);
    expect(r.conquistas).toContain('flor');
  });

  it('Adagueiro ganha 1 tento, e só 1, na mão em que você leva vaza com manilha', () => {
    const mesa = naMesaDele('adagueiro').iniciarMesa(1);
    const m = mesa.novaMao([FORTES(), FRACAS()]);
    while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0]! });
    mesa.encerrarMao();
    expect(mesa.tentosAdversario).toBe(TENTOS_DO_NEMESIS.adagueiro + 1);
  });

  it('Estancieiro nunca recebe 4, 5 nem 6', () => {
    const mesa = naMesaDele('estancieiro').iniciarMesa(1);
    for (let i = 0; i < 40 && !mesa.resultado; i++) {
      const m = mesa.novaMao();
      expect(m.cartasIniciais[1].some(miuda)).toBe(false);
      m.aplicar(m.quemDecide === 0 ? { tipo: 'ir_ao_baralho' } : { tipo: 'jogar', carta: m.cartasNaMao(1)[0]! });
      if (!m.terminada) m.aplicar({ tipo: 'ir_ao_baralho' });
      mesa.encerrarMao();
    }
  });

  it('Escrivão sobe todo envido para real, mesmo com pontos fracos, e nunca corre', () => {
    const mesa = naMesaDele('escrivao').iniciarMesa(1);
    const m = mesa.novaMao([cartas([7, 'espadas'], [6, 'espadas'], [1, 'copas']), cartas([12, 'paus'], [11, 'ouros'], [10, 'copas'])]);
    if (m.quemDecide === 1) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(1)[0]! });
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    const bot = botDaMesa('capataz', 'escrivao');
    expect(bot(m, aleatorioComSemente(1))).toEqual({ tipo: 'cantar', canto: 'real_envido' });
  });

  it('São Tomé corre do primeiro truco com jogo fraco, mas paga o seguinte', () => {
    const mesa = naMesaDele('sao_tome').iniciarMesa(1);
    const bot = botDaMesa('capataz', 'sao_tome');
    const respostas = [0, 1, 2].map((i) => {
      const m = mesa.novaMao([FORTES(), cartas([4, 'paus'], [4, 'ouros'], [5, 'copas'])]);
      if (m.quemDecide === 1) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(1)[0]! });
      m.aplicar({ tipo: 'cantar', canto: 'truco' });
      // Sem o contra-ataque, a leitura dele diria para correr nas três.
      const acao = bot(m, aleatorioComSemente(i), { correu: mesa.correuDoUltimoTruco });
      m.aplicar(acao.tipo === 'cantar' ? { tipo: 'nao_quero' } : acao);
      if (!m.terminada) m.aplicar({ tipo: 'ir_ao_baralho' });
      while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0]! });
      mesa.encerrarMao();
      return acao.tipo;
    });
    expect(respostas).toEqual(['nao_quero', 'quero', 'nao_quero']);
  });
});
