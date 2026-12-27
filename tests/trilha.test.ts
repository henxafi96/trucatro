import { describe, expect, it } from 'vitest';
import {
  AMULETOS, Corrida, CorridaDupla, IDS_AMULETOS, IDS_BARALHOS, MAIOR_GEADA, METAS, MesaSolo, type Progresso, TRILHA, aleatorioComSemente,
  amuletosTrancados, baralhosAbertos, conferirTrilha, geadaAberta, lerProgresso, progressoDoHistorico, progressoNovo, textosDaGeada,
} from '../src/regras';
import { botPeao } from '../src/ia/bot';

/** Uma corrida que acabou de vencer o chefe do pago `pago`. */
function venceuChefe(pago: number, geada = 0): Corrida {
  const c = new Corrida(aleatorioComSemente(1), 'normal', { geada });
  c.pago = pago;
  c.mesaIndice = 2;
  // Um chefe sem regra que mexa na mesa, para o teste não depender do sorteio.
  c.chefes[pago - 1] = 'castelhano';
  const mesa = c.iniciarMesa();
  mesa.gloria = mesa.metaGloria;
  c.concluirMesa();
  return c;
}
const comPassos = (...passos: string[]): Progresso => ({ ...progressoNovo(), passos });
const TODOS = TRILHA.map((t) => t.id);

describe('Geadas', () => {
  const na = (geada: number) => new Corrida(aleatorioComSemente(5), 'normal', { geada });

  it('sem Geada nada muda', () => {
    const c = na(0);
    expect([c.meta, c.matesPorMesa, c.custoTroca, c.tetoJuros, c.infoMesa(0).premio]).toEqual([METAS[0]![0], 3, 5, 5, 3]);
    c.mesaIndice = 1;
    expect(c.podePular).toBe(true);
    expect(c.iniciarMesa().alvoAdversario).toBe(12);
  });

  it('cada Geada soma a sua regra às anteriores', () => {
    const c1 = na(1);
    expect(c1.podePular).toBe(true); // o Peão ainda pode
    c1.mesaIndice = 1;
    expect(c1.podePular).toBe(false);
    expect(() => c1.pularMesa()).toThrow();
    expect(na(1).meta).toBe(210);
    expect(na(2).meta).toBe(231);
    expect(na(5).meta).toBe(231);
    expect(na(6).meta).toBe(252);
    expect([na(2).tetoJuros, na(3).tetoJuros]).toEqual([5, 3]);
    expect([na(3).infoMesa(0).premio, na(4).infoMesa(0).premio, na(4).infoMesa(1).premio]).toEqual([3, 2, 4]);
    expect([na(4).custoTroca, na(5).custoTroca]).toEqual([5, 6]);
    expect([na(6).iniciarMesa().alvoAdversario, na(7).iniciarMesa().alvoAdversario]).toEqual([12, 11]);
    expect([na(7).matesPorMesa, na(8).matesPorMesa]).toEqual([3, 2]);
    expect(na(8).podePular).toBe(true);
  });

  it('o Peão paga de verdade 1 pila a menos na Geada 4', () => {
    const c = na(4);
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    c.concluirMesa();
    expect(c.ultimaRecompensa?.mesa).toBe(2);
  });

  it('soma com o amuleto que dá mais tentos ao adversário', () => {
    const c = na(7);
    c.amuletos.push({ id: 'porteira_aberta' });
    expect(c.iniciarMesa().alvoAdversario).toBe(14);
  });

  it('fica guardada no save, e save antigo não tem Geada', () => {
    const c = na(6);
    c.vazasMiudas = 2;
    const volta = Corrida.deDados(c.paraDados());
    expect([volta.geada, volta.meta, volta.vazasMiudas]).toEqual([6, 252, 2]);
    const { geada: _g, trancados: _t, estreias: _e, estreados: _d, ...antigo } = na(0).paraDados();
    const velha = Corrida.deDados(antigo);
    expect([velha.geada, velha.trancados.length]).toEqual([0, 0]);
  });

  it('a mesa salva no meio volta na mesma Geada, com os mesmos amuletos trancados e as estreias', () => {
    const c = new Corrida(aleatorioComSemente(5), 'normal', { geada: 8, trancados: ['garrucha'], estreias: ['corte_real'] });
    const m = new MesaSolo(c, 77);
    const mao = m.darCartas();
    while (!mao.terminada) m.aplicar(botPeao(mao, m.sorteioDoBot()));
    m.encerrarMao();
    m.darCartas();
    const volta = MesaSolo.deDados(JSON.parse(JSON.stringify(m.paraDados())))!;
    expect([volta.corrida.geada, volta.corrida.trancados, volta.corrida.estreias]).toEqual([8, ['garrucha'], ['corte_real']]);
    expect([volta.mesa.metaGloria, volta.mesa.alvoAdversario, volta.mesa.mates]).toEqual([252, 11, 2]);
    expect(volta.corrida.vazasMiudas).toBe(c.vazasMiudas);
    expect(volta.mesa.gloria).toBe(m.mesa.gloria);
  });

  it('a lista de regras troca a meta de 10% pela de 20%', () => {
    expect(textosDaGeada(5)).toHaveLength(5);
    expect(textosDaGeada(6).filter((t) => t.includes('metas'))).toHaveLength(1);
  });
});

describe('Trilha', () => {
  it('abre todos os épicos e lendários, cada um uma vez só', () => {
    const abre = TRILHA.flatMap((t) => t.amuletos);
    const fortes = IDS_AMULETOS.filter((id) => !AMULETOS[id].emTeste && ['epico', 'lendario'].includes(AMULETOS[id].raridade));
    expect([...abre].sort()).toEqual([...fortes].sort());
  });

  it('quem começa tem só o baralho normal e nenhuma Geada', () => {
    const p = progressoNovo();
    expect(baralhosAbertos(p)).toEqual(['normal']);
    expect(geadaAberta(p)).toBe(0);
    expect(amuletosTrancados(p)).toHaveLength(24);
  });

  it('tudo aberto não apaga a trilha', () => {
    const p = { ...comPassos('pago3'), tudoAberto: true };
    expect([baralhosAbertos(p), amuletosTrancados(p), geadaAberta(p)]).toEqual([IDS_BARALHOS, [], MAIOR_GEADA]);
    expect(amuletosTrancados({ ...p, tudoAberto: false })).toHaveLength(21);
  });

  it('baralhos abrem por façanhas', () => {
    const c = new Corrida(aleatorioComSemente(1));
    c.vitoriasPorCanto = { flor: 2 };
    c.vazasMiudas = 2;
    expect(conferirTrilha(progressoNovo(), c).novos).toEqual([]);
    c.vitoriasPorCanto.contraflor = 1;
    c.vazasMiudas = 3;
    expect(conferirTrilha(progressoNovo(), c).novos.map((t) => t.id)).toEqual(['florido', 'miudo']);
  });

  it('épicos abrem ao vencer os chefes, mesmo que a corrida se perca depois', () => {
    const ids = (pago: number) => conferirTrilha(progressoNovo(), venceuChefe(pago)).novos.map((t) => t.id);
    expect(ids(1)).toEqual([]);
    expect(ids(2)).toEqual(['pago3']);
    expect(ids(4)).toEqual(['pago3', 'pago5']);
    expect(ids(5)).toEqual(['pago3', 'pago5', 'pago6']);
  });

  it('a primeira vitória abre a Geada 1, e cada vitória sobe só um degrau', () => {
    let p = comPassos('florido', 'miudo', 'pago3', 'pago5', 'pago6');
    let r = conferirTrilha(p, venceuChefe(8, 5));
    expect(r.novos.map((t) => t.id)).toEqual(['vitoria']);
    p = r.progresso;
    expect([geadaAberta(p), p.vencidas]).toEqual([1, { normal: 5 }]);
    expect(conferirTrilha(p, venceuChefe(8, 0)).novos).toEqual([]);
    r = conferirTrilha(p, venceuChefe(8, 5));
    expect(r.novos.map((t) => t.id)).toEqual(['geada1']);
    expect(geadaAberta(r.progresso)).toBe(2);
    expect(geadaAberta(comPassos(...TODOS))).toBe(MAIOR_GEADA);
    expect(conferirTrilha(comPassos(...TODOS), venceuChefe(8, 8)).novos).toEqual([]);
  });

  it('dupla e trio ainda não contam', () => {
    const c = venceuChefe(8);
    c.pessoas = 2;
    expect(conferirTrilha(progressoNovo(), c).novos).toEqual([]);
    expect(new CorridaDupla(1).corridas[0].trancados).toEqual([]);
  });

  it('o histórico dá crédito a quem já jogava, sem estreias', () => {
    expect(progressoDoHistorico([])).toEqual(progressoNovo());
    expect(progressoDoHistorico([{ venceu: false, pago: 5 }]).passos).toEqual(['florido', 'miudo', 'pago3', 'pago5']);
    const p = progressoDoHistorico([{ venceu: false, pago: 2 }, { venceu: true, pago: 8, baralho: 'miudo' }]);
    expect([geadaAberta(p), amuletosTrancados(p).length, p.estreias.length, p.vencidas]).toEqual([1, 10, 0, { miudo: 0 }]);
  });

  it('ler descarta o que não existe', () => {
    const p = lerProgresso({ passos: ['pago3', 'xyz'], estreias: ['garrucha', 'nada' as never], vencidas: { normal: 2, outro: 3 } as never });
    expect(p).toMatchObject({ passos: ['pago3'], estreias: ['garrucha'], vencidas: { normal: 2 } });
  });
});

describe('Amuletos trancados e estreias', () => {
  const noBolicho = (c: Corrida, pago = 1) => {
    c.pago = pago;
    c.fase = 'recompensa';
    c.irAoBolicho();
    return c.oferta.flatMap((o) => (o.tipo === 'amuleto' ? [o.id] : []));
  };

  it('trancado nunca aparece, nem no Bolicho nem na mala', () => {
    const trancados = amuletosTrancados(progressoNovo());
    const c = new Corrida(aleatorioComSemente(7), 'normal', { trancados });
    const vistos = new Set<string>();
    for (let i = 0; i < 300; i++) {
      noBolicho(c, 5).forEach((id) => vistos.add(id));
      c.malaAberta = null;
      c.pila = 100;
      c.oferta = [{ tipo: 'mala', mala: 'amuletos', preco: 8 }];
      c.comprar(0);
      c.malaAberta!.opcoes.forEach((o) => o.tipo === 'amuleto' && vistos.add(o.id));
      c.malaAberta = null;
    }
    expect(trancados.filter((id) => vistos.has(id))).toEqual([]);
    expect(vistos.size).toBeGreaterThan(75);
  });

  it('épico recém-aberto aparece na primeira visita, um por visita, e só uma vez', () => {
    const c = new Corrida(aleatorioComSemente(7), 'normal', { estreias: ['garrucha', 'tento_de_ouro', 'corte_real'] });
    expect(noBolicho(c)[0]).toBe('garrucha');
    const volta = Corrida.deDados(c.paraDados(), aleatorioComSemente(8));
    expect(noBolicho(volta)[0]).toBe('corte_real');
    expect(volta.estreias).toEqual(['tento_de_ouro']);
    const p = { ...progressoNovo(), estreias: ['garrucha', 'tento_de_ouro', 'corte_real'] as Progresso['estreias'] };
    expect(conferirTrilha(p, volta).progresso.estreias).toEqual(['tento_de_ouro']);
  });

  it('lendário estreia na Mala de Amuletos do pago 4 em diante', () => {
    const c = new Corrida(aleatorioComSemente(7), 'normal', { estreias: ['tento_de_ouro'] });
    const abrir = (pago: number) => {
      c.pago = pago;
      c.fase = 'bolicho';
      c.malaAberta = null;
      c.pila = 50;
      c.oferta = [{ tipo: 'mala', mala: 'amuletos', preco: 8 }];
      c.comprar(0);
      const o = c.malaAberta!.opcoes[0]!;
      return o.tipo === 'amuleto' ? o.id : null;
    };
    expect(abrir(3)).not.toBe('tento_de_ouro');
    expect(abrir(4)).toBe('tento_de_ouro');
  });
});
