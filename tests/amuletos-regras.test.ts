import { describe, expect, it } from 'vitest';
import { Corrida, type IdAmuleto, type Mesa, aleatorioComSemente, carta, mesmaCarta } from '../src/regras';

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
});
