import { describe, expect, it } from 'vitest';
import { botDaMesa, botPeao } from '../src/ia/bot';
import {
  type Carta,
  Corrida,
  type DadosCorrida,
  FATOR_META_DOIS_MONTES,
  type Mao,
  MesaSolo,
  aleatorioComSemente,
  carta,
  conferirTrilha,
  ganaDaParada,
  gloriaDosMontes,
  progressoNovo,
} from '../src/regras';

const FORTES = () => [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')];
const FRACAS = () => [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')];
const nova = () => new Corrida(aleatorioComSemente(1), 'normal', { doisMontes: true });

/** Joga uma mão combinada: quem tem as fortes vence nas cartas. `cantos` sobe o truco até ali, e o último é querido. */
function jogar(c: Corrida, euForte: boolean, cantos = 0) {
  const mesa = c.mesa!;
  const m: Mao = mesa.novaMao(euForte ? [FORTES(), FRACAS()] : [FRACAS(), FORTES()]);
  for (const canto of (['truco', 'retruco', 'vale_quatro'] as const).slice(0, cantos)) m.aplicar({ tipo: 'cantar', canto });
  if (cantos) m.aplicar({ tipo: 'quero' });
  while (!m.terminada) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(m.quemDecide)[0] as Carta });
  return mesa.encerrarMao();
}

describe('conta Dois montes', () => {
  it('Lastro e Gana se juntam na mesa toda, e a Glória é um monte vezes o outro', () => {
    const c = nova();
    c.iniciarMesa();
    // O Lastro da mão, 20 do tento e +1 de Gana pela vitória.
    const a = jogar(c, true);
    expect(a.montes!.antes).toEqual({ lastro: 0, gana: 1 });
    expect(a.montes!.depois).toEqual({ lastro: a.lastro + 20, gana: 2 });
    expect(c.mesa!.gloria).toBe((a.lastro + 20) * 2);
    const b = jogar(c, true, 1);
    expect(b.gana).toBe(3);
    expect(c.mesa!.montes).toEqual({ lastro: a.lastro + 20 + b.lastro + 40, gana: 4 });
    expect(c.mesa!.gloria).toBe((a.lastro + 20 + b.lastro + 40) * 4);
    expect(b.gloria).toBe(c.mesa!.gloria - a.gloria);
  });

  it('o primeiro +1 de Gana da mesa já dobra a Glória', () => {
    const c = nova();
    const mesa = c.iniciarMesa();
    const r = jogar(c, true);
    expect(r.gana).toBe(2);
    expect(mesa.gloria).toBe(2 * mesa.montes.lastro);
  });

  it('perder com o monte em 1 não tira nada, e a parada nunca o deixa abaixo de 1', () => {
    const c = nova();
    const mesa = c.iniciarMesa();
    const r = jogar(c, false, 3);
    expect(r.montes!.perdida).toBe(0);
    expect(mesa.montes.gana).toBe(1);
    expect(ganaDaParada(1, 4)).toBe(0);
    expect(ganaDaParada(1.5, 4)).toBe(0.5);
    expect(ganaDaParada(10, 2)).toBe(2);
    expect(ganaDaParada(10, 1)).toBe(0);
  });

  it.each([[1, 0.2], [2, 0.4], [3, 0.6]])('perder com %i canto(s) de truco querido(s) leva %f da Gana, e a Glória cai', (cantos, parte) => {
    const c = nova();
    const mesa = c.iniciarMesa();
    (mesa as { metaGloria: number }).metaGloria = 1e9;
    jogar(c, true, 1);
    jogar(c, true, 1);
    const antes = { ...mesa.montes, gloria: mesa.gloria };
    const r = jogar(c, false, cantos);
    expect(r.montes!.perdida).toBeCloseTo(antes.gana * parte);
    expect(mesa.montes.gana).toBeCloseTo(antes.gana * (1 - parte));
    expect(mesa.montes.lastro).toBe(antes.lastro);
    expect(r.gloria).toBeLessThan(0);
    expect(mesa.gloria).toBe(gloriaDosMontes(mesa.montes));
    expect(mesa.gloria).toBe(antes.gloria + r.gloria);
  });

  it('perder sem truco, ou correr do primeiro truco, não mexe nos montes', () => {
    const c = nova();
    const mesa = c.iniciarMesa();
    (mesa as { metaGloria: number }).metaGloria = 1e9;
    jogar(c, true, 1);
    const antes = { ...mesa.montes };
    expect(jogar(c, false).gloria).toBe(0);
    const m = mesa.novaMao([FRACAS(), FORTES()]);
    if (m.quemDecide === 0) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(0)[0]! });
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'nao_quero' });
    expect(mesa.encerrarMao().montes!.perdida).toBe(0);
    expect(mesa.montes).toEqual(antes);
  });

  it('correr depois de querer o truco paga a parada', () => {
    const c = nova();
    const mesa = c.iniciarMesa();
    (mesa as { metaGloria: number }).metaGloria = 1e9;
    jogar(c, true, 1);
    const { gana } = mesa.montes;
    const m = mesa.novaMao([FRACAS(), FORTES()]);
    m.aplicar({ tipo: 'cantar', canto: 'truco' });
    m.aplicar({ tipo: 'quero' });
    while (m.quemDecide !== 0) m.aplicar({ tipo: 'jogar', carta: m.cartasNaMao(1)[0]! });
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(mesa.encerrarMao().montes!.perdida).toBeCloseTo(gana * 0.2);
  });

  it('a corrida de sempre não muda; a de teste tem metas próprias, vai no save e não conta para a trilha', () => {
    const deSempre = new Corrida(aleatorioComSemente(1));
    expect(deSempre.contaEmTeste).toBe(false);
    expect('doisMontes' in deSempre.paraDados()).toBe(false);
    const mesa = deSempre.iniciarMesa();
    const r = jogar(deSempre, true, 1);
    expect(r.montes).toBeUndefined();
    expect(mesa.gloria).toBe(r.gloria);

    const c = nova();
    expect(c.meta).toBe(Math.round(210 * FATOR_META_DOIS_MONTES[0]!));
    const dados = JSON.parse(JSON.stringify(c.paraDados())) as DadosCorrida;
    expect(Corrida.deDados(dados).doisMontes).toBe(true);
    c.pago = 8;
    expect(conferirTrilha(progressoNovo(), c).novos).toEqual([]);
    c.pessoas = 2;
    expect(c.doisMontes).toBe(false);
    expect(new Corrida(aleatorioComSemente(1), 'normal', { doisMontes: true, contaNova: true }).contaNova).toBe(false);
  });

  it('a mesa salva no meio volta com os mesmos montes', () => {
    for (let semente = 1; semente <= 12; semente++) {
      const m = new MesaSolo(nova(), semente);
      const ele = botDaMesa('peao', null);
      for (let k = 0; k < 2 && !m.mesa.resultado; k++) {
        m.darCartas();
        while (!m.mao.terminada) m.aplicar((m.mao.quemDecide === 0 ? botPeao : ele)(m.mao, m.sorteioDoBot()));
        m.encerrarMao();
      }
      const outra = MesaSolo.deDados(JSON.parse(JSON.stringify(m.paraDados())));
      expect(outra!.mesa.montes).toEqual(m.mesa.montes);
      expect(outra!.mesa.gloria).toBe(m.mesa.gloria);
    }
  });
});
