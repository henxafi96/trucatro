import { describe, expect, it } from 'vitest';
import { BARALHOS, Corrida, type IdAmuleto, type Mesa, aleatorioComSemente, carta, mesmaCarta } from '../src/regras';

/** Corrida com o amuleto, na mesa do Patrão do pago 1 com o chefe dado. */
function na(amuleto: IdAmuleto, chefe: 'castelhano' | 'agiota' | 'lobisomem' = 'castelhano', semente = 1) {
  const c = new Corrida(aleatorioComSemente(semente));
  c.amuletos.push({ id: amuleto });
  c.chefes[0] = chefe;
  c.mesaIndice = 2;
  return c;
}

/** O jogador corre de um truco, ou o adversário marca o que puder: dá a mão e vai ao baralho. */
function perderMao(mesa: Mesa) {
  const m = mesa.novaMao();
  while (!m.terminada) m.aplicar(m.quemDecide === 0 ? { tipo: 'ir_ao_baralho' } : m.acoesValidas().find((a) => a.tipo === 'jogar')!);
  mesa.encerrarMao();
}

describe('amuletos em teste', () => {
  it('as cartas repetidas dos baralhos de saída são peças diferentes', () => {
    for (const b of Object.values(BARALHOS)) {
      const cartas = b.cartas();
      expect(new Set(cartas).size).toBe(cartas.length);
    }
  });

  it('Sinuelo: o adversário abre com a mais fraca, também na lua cheia', () => {
    const c = na('sinuelo', 'lobisomem');
    const mesa = c.iniciarMesa();
    const maos: [ReturnType<typeof carta>[], ReturnType<typeof carta>[]] = [
      [carta(4, 'paus'), carta(5, 'paus'), carta(6, 'paus')],
      [carta(1, 'espadas'), carta(12, 'copas'), carta(4, 'copas')],
    ];
    const sai = (m: ReturnType<Mesa['novaMao']>) => m.acoesValidas().flatMap((a) => (a.tipo === 'jogar' ? [a.carta.numero] : []));
    // Primeira mão: o jogador é mão. Segunda: o adversário abre.
    const primeira = mesa.novaMao(maos);
    primeira.aplicar({ tipo: 'ir_ao_baralho' });
    mesa.encerrarMao();
    expect(sai(mesa.novaMao(maos))).toEqual([4]);
  });

  it('Banco de Cepo: você é mão e o adversário abre', () => {
    const mesa = na('banco_de_cepo').iniciarMesa();
    for (let i = 0; i < 2; i++) {
      const m = mesa.novaMao();
      expect(m.mao).toBe(0);
      expect(m.quemDecide).toBe(1);
      m.aplicar({ tipo: 'ir_ao_baralho' });
      mesa.encerrarMao();
    }
  });

  it('Brasa do Boitatá nunca dá ao adversário uma carta que está com o jogador', () => {
    for (let s = 1; s <= 200; s++) {
      const m = na('brasa_do_boitata', 'castelhano', s).iniciarMesa().novaMao();
      for (const x of m.cartasNaMao(1)) expect(m.cartasNaMao(0).some((y) => mesmaCarta(x, y))).toBe(false);
    }
  });

  it('Breve de São Bento só salva quem já fez 3/4 da Glória', () => {
    for (const [fez, salva] of [[0.5, false], [0.8, true]] as const) {
      const c = na('breve_de_sao_bento');
      const mesa = c.iniciarMesa();
      mesa.gloria = Math.ceil(mesa.metaGloria * fez);
      mesa.tentosAdversario = mesa.alvoAdversario - 1;
      perderMao(mesa);
      expect(mesa.tentosAdversario).toBe(salva ? 6 : mesa.alvoAdversario);
      expect(c.amuletos.length).toBe(salva ? 0 : 1);
    }
  });

  it('Cruz Missioneira também tira a meta maior do Agiota', () => {
    expect(na('cruz_missioneira', 'agiota').meta).toBeLessThan(na('sinuelo', 'agiota').meta);
  });
});
