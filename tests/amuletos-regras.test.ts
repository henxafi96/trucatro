import { describe, expect, it } from 'vitest';
import { AMULETOS, Corrida, type IdAmuleto, type Mesa, aleatorioComSemente, carta, mesmaCarta } from '../src/regras';

/** Corrida com o amuleto, na mesa do Patrão do pago 1 com o chefe dado. */
function na(amuleto: IdAmuleto, chefe: 'castelhano' | 'agiota' | 'lobisomem' = 'castelhano', semente = 1) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.amuletos.push({ id: amuleto });
  c.chefes[0] = chefe;
  c.mesaIndice = 2;
  return c;
}

const irAoBaralho = (mesa: Mesa, maos?: Parameters<Mesa['novaMao']>[0]) => {
  const m = mesa.novaMao(maos);
  while (!m.terminada) m.aplicar(m.quemDecide === 0 ? { tipo: 'ir_ao_baralho' } : m.acoesValidas().find((a) => a.tipo === 'jogar')!);
  return mesa.encerrarMao();
};

describe('amuletos de regras, adversário e assombrações', () => {
  it('Sinuelo: o adversário abre com a mais fraca, também na lua cheia', () => {
    const mesa = na('sinuelo', 'lobisomem').iniciarMesa();
    const maos: [ReturnType<typeof carta>[], ReturnType<typeof carta>[]] = [
      [carta(4, 'paus'), carta(5, 'paus'), carta(6, 'paus')],
      [carta(1, 'espadas'), carta(12, 'copas'), carta(4, 'copas')],
    ];
    // Primeira mão: o jogador é mão. Segunda: o adversário abre.
    irAoBaralho(mesa, maos);
    const sai = mesa.novaMao(maos).acoesValidas().flatMap((a) => (a.tipo === 'jogar' ? [a.carta.numero] : []));
    expect(sai).toEqual([4]);
  });

  it('Bocal: o adversário não canta o primeiro truco', () => {
    const mesa = na('bocal').iniciarMesa();
    irAoBaralho(mesa);
    const m = mesa.novaMao();
    expect(m.quemDecide).toBe(1);
    expect(m.acoesValidas().some((a) => a.tipo === 'cantar' && a.canto === 'truco')).toBe(false);
  });

  it('Fio do Bigode: depois do "quero", você mesmo sobe para retruco', () => {
    const m = na('fio_do_bigode').iniciarMesa().novaMao();
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'quero' });
    expect(m.acoesValidas().some((a) => a.tipo === 'cantar' && a.canto === 'retruco')).toBe(true);
  });

  it('Carta na Manga: a mais forte que sobrou volta na mão seguinte', () => {
    for (let s = 1; s <= 50; s++) {
      const mesa = na('carta_na_manga', 'castelhano', s).iniciarMesa();
      const m = mesa.novaMao();
      m.aplicar({ tipo: 'ir_ao_baralho' });
      const sobrou = [...m.cartasNaMao(0)].sort((a, b) => m.comparar(b, a))[0]!;
      mesa.encerrarMao();
      expect(mesa.novaMao().cartasNaMao(0)).toContain(sobrou);
    }
  });

  it('Brasa e Convite nunca deixam a mesma carta nas duas mãos', () => {
    for (const id of ['brasa_do_boitata', 'convite_do_baile'] as const) {
      for (let s = 1; s <= 200; s++) {
        const mesa = na(id, 'castelhano', s).iniciarMesa();
        const m = mesa.novaMao();
        expect(mesa.avisoDaMao).toBeTruthy();
        for (const x of m.cartasNaMao(1)) expect(m.cartasNaMao(0).some((y) => mesmaCarta(x, y))).toBe(false);
      }
    }
  });

  it('Véu da Noiva: a mais forte do adversário fica presa', () => {
    const mesa = na('veu_da_noiva').iniciarMesa();
    const m = mesa.novaMao([
      [carta(4, 'paus'), carta(5, 'paus'), carta(6, 'paus')],
      [carta(4, 'copas'), carta(1, 'espadas'), carta(5, 'copas')],
    ]);
    expect(m.presaDe(1)).toEqual(carta(1, 'espadas'));
  });

  it('Breve de São Bento só salva quem já fez 3/4 da Glória', () => {
    for (const [fez, salva] of [[0.5, false], [0.8, true]] as const) {
      const c = na('breve_de_sao_bento');
      const mesa = c.iniciarMesa();
      mesa.gloria = Math.ceil(mesa.metaGloria * fez);
      mesa.tentosAdversario = mesa.alvoAdversario - 1;
      const resumo = irAoBaralho(mesa);
      expect(mesa.tentosAdversario).toBe(salva ? 6 : mesa.alvoAdversario);
      expect(c.amuletos.length).toBe(salva ? 0 : 1);
      expect(!!resumo.efeitos?.some((e) => e.amuleto === 'Breve de São Bento')).toBe(salva);
    }
  });

  it('Cruz Missioneira também tira a meta maior do Agiota', () => {
    expect(na('cruz_missioneira', 'agiota').meta).toBeLessThan(na('sinuelo', 'agiota').meta);
  });

  it('em dupla, o Bolicho não oferece os que só funcionam sozinho', () => {
    const c = new Corrida(aleatorioComSemente(3));
    Object.assign(c, { pessoas: 2 });
    const sorteia = (c as unknown as { sortearAmuleto(x: Set<IdAmuleto>): IdAmuleto | null }).sortearAmuleto.bind(c);
    for (let i = 0; i < 3000; i++) expect(['bocal', 'sinuelo', 'veu_da_noiva']).not.toContain(sorteia(new Set()));
  });

  it('Cruz: perdida no meio da mesa, a regra continua anulada até o fim dela', () => {
    const c = na('cruz_missioneira');
    c.iniciarMesa();
    c.amuletos.length = 0;
    expect(c.chefeDaRegra).toBeNull();
  });

  it('Saideira: com duas vazas seguidas, a carta que sobrou dá Lastro', () => {
    const mesa = na('saideira').iniciarMesa();
    const m = mesa.novaMao([
      [carta(1, 'espadas'), carta(1, 'paus'), carta(3, 'copas')],
      [carta(4, 'paus'), carta(4, 'copas'), carta(4, 'ouros')],
    ]);
    while (!m.terminada) m.aplicar(m.acoesValidas().find((a) => a.tipo === 'jogar')!);
    expect(mesa.encerrarMao().efeitos?.map((e) => e.amuleto)).toContain('Saideira');
  });

  it('Caixa de Marimbondo: +1 Gana por nível de raiva', () => {
    const base = { lastro: 10, gana: 1, tentos: 1, efeitos: [], passos: [] };
    expect(AMULETOS.caixa_de_marimbondo.pontuar!(base as never, { raiva: 2 } as never, { id: 'caixa_de_marimbondo' })).toBe('+2 Gana');
    expect(base.gana).toBe(3);
  });

  it('Leitão de Barro: a cada 2 vazas vencidas o adversário perde 1 tento; só sozinho', () => {
    const vaza = { vencedor: 0, cartas: [carta(1, 'espadas'), carta(4, 'paus')] };
    const mao = (n: number) => ({ vazas: Array.from({ length: n }, () => vaza) }) as never;
    expect(AMULETOS.leitao_de_barro.tentosAdversario!(mao(1), 0, [])).toBe(0);
    expect(AMULETOS.leitao_de_barro.tentosAdversario!(mao(1), 0, [mao(1)])).toBe(-1);
    expect(AMULETOS.leitao_de_barro.soSozinho).toBe(true);
  });

  it('Fieira de Dentes: +1 por Patrão, +2 por Assombração', () => {
    const eu: { id: 'fieira_de_dentes'; estado?: number } = { id: 'fieira_de_dentes' };
    for (const chefe of ['patrao', 'assombracao', null] as const) AMULETOS.fieira_de_dentes.aoVencerMesa!(eu, { chefe } as never);
    expect(eu.estado).toBe(3);
  });
});

describe('amuletos de uso geral', () => {
  const def = (id: IdAmuleto) => AMULETOS[id];
  const info = { tentosAdversario: 0, matesSobrando: 2, matesPorMesa: 3, chefe: null };

  it('pila por mesa: Frete, Erveira, Tesouro e Gado de Cria', () => {
    const eu: { id: IdAmuleto; estado?: number } = { id: 'gado_de_cria' };
    expect(def('frete_do_tropeiro').pilaPorMesa!(info, eu)).toBe(1);
    expect(def('erveira').pilaPorMesa!(info, eu)).toBe(2);
    expect(def('tesouro_enterrado').pilaPorMesa!(info, eu)).toBe(0);
    expect(def('tesouro_enterrado').pilaPorMesa!({ ...info, chefe: 'patrao' }, eu)).toBe(4);
    expect(def('gado_de_cria').pilaPorMesa!(info, eu)).toBe(0);
    def('gado_de_cria').aoVencerMesa!(eu, { ...info, chefe: 'patrao' });
    expect(def('gado_de_cria').pilaPorMesa!(info, eu)).toBe(1);
  });

  it('Moeda de Prata: só o truco vencido paga', () => {
    const mao = (motivo: string) => ({ eventos: [{ tipo: 'pontos', jogador: 0, motivo }] }) as never;
    expect(def('moeda_de_prata').pilaPorMao!(mao('truco'))).toBe(1);
    expect(def('moeda_de_prata').pilaPorMao!(mao('truco_nao_querido'))).toBe(0);
  });

  it('Cofre de Barro e Chaleira de Ferro mudam juros e mates', () => {
    expect(na('cofre_de_barro').jurosACada).toBe(3);
    const c = na('chaleira_de_ferro');
    const sem = na('frete_do_tropeiro');
    expect(c.matesPorMesa - sem.matesPorMesa).toBe(2);
  });

  it('Causo de Galpão e Benzedeira Andarilha dão o prêmio ao vencer o Patrão', () => {
    const c = na('causo_de_galpao');
    c.amuletos.push({ id: 'benzedeira_andarilha' });
    const mesa = c.iniciarMesa();
    mesa.gloria = mesa.metaGloria;
    Object.defineProperty(mesa, 'resultado', { get: () => 'vitoria' });
    c.concluirMesa();
    expect(c.causos).toHaveLength(1);
    expect(Object.values(c.niveis)).toEqual([2]);
    expect(c.ultimaRecompensa!.ganhos).toHaveLength(2);
  });

  it('Vitrine de Feira: mais um causo e uma benzedura no Bolicho', () => {
    const contar = (id: IdAmuleto) => {
      const c = na(id);
      const mesa = c.iniciarMesa();
      Object.defineProperty(mesa, 'resultado', { get: () => 'vitoria' });
      c.concluirMesa();
      c.irAoBolicho();
      return c.oferta.filter((i) => i.tipo === 'causo' || i.tipo === 'benzedura').length;
    };
    expect(contar('vitrine_de_feira') - contar('frete_do_tropeiro')).toBe(2);
  });
});
