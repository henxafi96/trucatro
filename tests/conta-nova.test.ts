import { describe, expect, it } from 'vitest';
import { botDaMesa, botPeao } from '../src/ia/bot';
import {
  type AmuletoNaCorrida,
  type Carta,
  Corrida,
  type DadosCorrida,
  FATOR_META_CONTA_NOVA,
  Mao,
  MesaSolo,
  aleatorioComSemente,
  aplicarAmuletos,
  calcularGloria,
  carta,
  conferirTrilha,
  progressoNovo,
} from '../src/regras';

const CARTAS: [Carta[], Carta[]] = [
  [carta(1, 'espadas'), carta(3, 'copas'), carta(7, 'copas')],
  [carta(4, 'ouros'), carta(5, 'paus'), carta(6, 'espadas')],
];
const nova = () => new Mao({ cartas: [[...CARTAS[0]], [...CARTAS[1]]], mao: 0 });
const jogarAteOFim = (m: Mao) => {
  for (const c of [carta(1, 'espadas'), carta(4, 'ouros'), carta(3, 'copas'), carta(5, 'paus')]) {
    if (!m.terminada) m.aplicar({ tipo: 'jogar', carta: c });
  }
  return m;
};
/** Canta truco (e o que vier depois) com o outro aceitando o último, e vence a mão. */
function maoTrucada(nivel: 'truco' | 'retruco' | 'vale_quatro', resposta: 'quero' | 'nao_quero' = 'quero'): Mao {
  const m = nova();
  const cadeia = ['truco', 'retruco', 'vale_quatro'] as const;
  for (const canto of cadeia.slice(0, cadeia.indexOf(nivel) + 1)) m.aplicar({ tipo: 'cantar', canto });
  m.aplicar({ tipo: resposta });
  return jogarAteOFim(m);
}
const pontuar = (m: Mao, amuletos: AmuletoNaCorrida[], contaNova: boolean) =>
  aplicarAmuletos(calcularGloria(m, 0), { mao: m, amuletos, indiceMao: 0, matesRestantes: 3, matesPorMesa: 3, contaNova });
const xDoTruco = (m: Mao) => pontuar(m, [], true).gana / calcularGloria(m, 0).gana;

// Dois × que valem sempre na primeira mão com mates sobrando: ×1,5 e ×1,5.
const DOIS_X: AmuletoNaCorrida[] = [{ id: 'faca_de_ponta' }, { id: 'erva_nova' }];

describe('conta nova da Glória', () => {
  it('os × dos amuletos se somam: 1 + soma dos (x − 1), e o que soma depois também é multiplicado', () => {
    const m = jogarAteOFim(nova());
    const base = calcularGloria(m, 0).gana;
    const amuletos: AmuletoNaCorrida[] = [...DOIS_X, { id: 'faca_de_ponta', acabamento: 'dourado' }];
    const antiga = pontuar(m, amuletos, false);
    const r = pontuar(m, amuletos, true);
    // Três ×1,5 viram ×2,5; o +2 do Dourado entra antes da multiplicação.
    expect(r.gana).toBe((base + 2) * 2.5);
    expect(antiga.gana).toBe(base * 1.5 ** 3 + 2);
    expect(r.gloria).toBe(Math.floor((r.lastro + 20 * r.tentos) * r.gana));
    const soma = r.passos.filter((p) => p.origem === 'conta');
    expect(soma.map((p) => [p.nome, p.texto])).toEqual([['Soma dos ×', '×2,5 Gana']]);
    expect(r.passos.at(-1)!.gana).toBe(r.gana);
    expect(r.passos.filter((p) => p.origem === 'amuleto' && p.texto.includes('×'))).toHaveLength(3);
  });

  it('o acabamento Encantado entra na soma', () => {
    const m = jogarAteOFim(nova());
    const r = pontuar(m, [{ id: 'faca_de_ponta', acabamento: 'encantado' }], true);
    expect(r.gana).toBe(calcularGloria(m, 0).gana * 2);
  });

  it('truco aceito e vencido multiplica a Gana, por cima da soma dos ×', () => {
    expect(xDoTruco(maoTrucada('truco'))).toBe(1.5);
    expect(xDoTruco(maoTrucada('retruco'))).toBe(2);
    expect(xDoTruco(maoTrucada('vale_quatro'))).toBe(3);
    const m = maoTrucada('retruco');
    const r = pontuar(m, DOIS_X, true);
    expect(r.gana).toBe(calcularGloria(m, 0).gana * 2 * 2);
    expect(r.passos.filter((p) => p.origem === 'conta').map((p) => p.nome)).toEqual(['Soma dos ×', 'Retruco aceito']);
  });

  it('canto corrido e mão perdida não multiplicam', () => {
    expect(xDoTruco(maoTrucada('truco', 'nao_quero'))).toBe(1);
    const perdida = new Mao({ cartas: [[...CARTAS[1]], [...CARTAS[0]]], mao: 0 });
    perdida.aplicar({ tipo: 'cantar', canto: 'truco' });
    perdida.aplicar({ tipo: 'quero' });
    for (const c of [carta(4, 'ouros'), carta(1, 'espadas'), carta(3, 'copas'), carta(5, 'paus')]) {
      if (!perdida.terminada) perdida.aplicar({ tipo: 'jogar', carta: c });
    }
    expect(perdida.vencedor).toBe(1);
    expect(pontuar(perdida, [], true).gana).toBe(calcularGloria(perdida, 0).gana);
  });

  it('sem a chave nada muda', () => {
    const m = maoTrucada('retruco');
    const r = pontuar(m, DOIS_X, false);
    expect(r.gana).toBe(calcularGloria(m, 0).gana * 1.5 * 1.5);
    expect(r.passos.some((p) => p.origem === 'conta')).toBe(false);
    const c = new Corrida(aleatorioComSemente(1));
    expect(c.contaNova).toBe(false);
    expect('contaNova' in c.paraDados()).toBe(false);
    expect(c.meta).toBe(210);
  });

  it('a escolha vai no save, com as metas dela, e save antigo usa a conta de sempre', () => {
    const c = new Corrida(aleatorioComSemente(1), 'normal', { contaNova: true });
    expect(c.meta).toBe(Math.round(210 * FATOR_META_CONTA_NOVA[0]!));
    const dados = JSON.parse(JSON.stringify(c.paraDados())) as DadosCorrida;
    expect(Corrida.deDados(dados).contaNova).toBe(true);
    delete dados.contaNova;
    const antiga = Corrida.deDados(dados);
    expect(antiga.contaNova).toBe(false);
    expect(antiga.meta).toBe(210);
  });

  it('não vale para a corrida com parceiros', () => {
    const c = new Corrida(aleatorioComSemente(1), 'normal', { contaNova: true });
    c.pessoas = 2;
    expect(c.contaNova).toBe(false);
    expect(c.meta).toBe(420);
  });

  it('a mesa salva com a conta nova volta igual', () => {
    for (let semente = 1; semente <= 20; semente++) {
      const m = new MesaSolo(new Corrida(aleatorioComSemente(semente), 'normal', { contaNova: true }), semente);
      const rnd = aleatorioComSemente(semente + 100);
      for (let i = 0; i < 400 && !m.mesa.resultado; i++) {
        const mao = m.mesa.maoAtual;
        if (!mao) m.darCartas();
        else if (mao.terminada) m.encerrarMao();
        else if (mao.quemDecide === 1) m.aplicar(botDaMesa('peao', null, false)(m.mao, m.sorteioDoBot(), {}));
        else m.aplicar(botPeao(m.mao, rnd, { tentosFaltando: 0, progressoDoJogador: 0 }));
      }
      const outra = MesaSolo.deDados(JSON.parse(JSON.stringify(m.paraDados())) as DadosCorrida);
      expect(outra).not.toBeNull();
      expect(outra!.corrida.contaNova).toBe(true);
      expect(outra!.mesa.gloria).toBe(m.mesa.gloria);
    }
  });

  it('não conta para a trilha nem abre Geadas', () => {
    const c = new Corrida(aleatorioComSemente(1), 'normal', { contaNova: true });
    c.fase = 'vitoria';
    c.pago = 8;
    const p = progressoNovo();
    expect(conferirTrilha(p, c)).toEqual({ progresso: p, novos: [] });
  });
});
