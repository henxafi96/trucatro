import { describe, expect, it } from 'vitest';
import { botDaMesa, botPeao } from '../src/ia/bot';
import {
  CHEFES,
  Corrida,
  type DadosCorrida,
  type IdAmuleto,
  type IdCauso,
  type IdChefe,
  IDS_AMULETOS,
  IDS_CAUSOS,
  IDS_VISAGENS,
  MARCAS,
  MesaSolo,
  aleatorioComSemente,
  carta,
} from '../src/regras';

/** O que o aparelho guarda: passa por JSON, como no localStorage. */
const guardar = (m: MesaSolo) => JSON.parse(JSON.stringify(m.paraDados())) as DadosCorrida;
const reabrir = (m: MesaSolo) => {
  const nova = MesaSolo.deDados(guardar(m));
  if (!nova) throw new Error('A mesa salva não voltou.');
  return nova;
};

/** Tudo o que a tela e as regras leem da mesa. */
function retrato(m: MesaSolo) {
  const { mesa, corrida } = m;
  const mao = mesa.maoAtual ?? mesa.historico.at(-1)?.mao;
  return JSON.parse(
    JSON.stringify({
      corrida: corrida.paraDados(),
      placar: [mesa.gloria, mesa.tentosAdversario, mesa.tentosAdversarioAoVivo, mesa.mates, mesa.trocasGratis, mesa.raiva, mesa.fama, mesa.avisoDaMao, mesa.resultado],
      maos: mesa.historico.map((h) => h.gloria),
      mao: mao && {
        cartas: [mao.cartasNaMao(0), mao.cartasNaMao(1), mao.cartasIniciais],
        eventos: mao.eventos,
        pendente: mao.pendente,
        vez: mao.quemDecide,
        acoes: mao.acoesValidas(),
        presa: mao.cartaPresa,
        espiada: corrida.cartaEspiada(mao),
      },
    }),
  );
}

/** Um passo qualquer que o jogador ou o adversário poderia dar. */
function passo(m: MesaSolo, rnd: () => number) {
  const { mesa, corrida } = m;
  const mao = mesa.maoAtual;
  if (!mao) return void m.darCartas();
  if (mao.terminada) return void m.encerrarMao();
  if (mao.quemDecide === 1) return m.aplicar(botDaMesa(corrida.tipoMesa, corrida.chefeAtual, corrida.adversarioMedroso)(m.mao, m.sorteioDoBot(), { raiva: mesa.raiva, fama: mesa.fama, correu: mesa.correuDoUltimoTruco }));
  for (let i = 0; i < corrida.causos.length; i++) {
    for (const ks of [[], [0], [1, 0], [2, 0, 1]]) {
      if (rnd() < 0.4 && corrida.podeUsarCauso(i, ks)) return void m.usarCauso(i, ks);
    }
  }
  if (corrida.podeDescartarCauso(0) && rnd() < 0.05) return void m.descartarCauso(0);
  if (mesa.podeTrocar() && rnd() < 0.4) return m.trocarCartas(mao.cartasNaMao(0).slice(0, Math.min(mesa.limiteTroca, rnd() < 0.5 ? 1 : 2)));
  m.aplicar(botPeao(m.mao, rnd));
}

/** Corrida com amuletos, causos, chefe e baralho ao acaso, com cartas repetidas de marcas diferentes. */
function corridaMaluca(semente: number, chefe?: IdChefe): Corrida {
  const rnd = aleatorioComSemente(semente);
  const um = <T>(l: readonly T[]) => l[Math.floor(rnd() * l.length)]!;
  const c = new Corrida(rnd);
  c.pago = 4;
  c.mesaIndice = chefe ? 2 : Math.floor(rnd() * 2);
  if (chefe) c.chefes[3] = chefe;
  c.amuletos = [...new Set(Array.from({ length: 5 }, () => um(IDS_AMULETOS)))].map((id: IdAmuleto) => ({ id }));
  c.causos = Array.from({ length: 6 }, () => um<IdCauso>(rnd() < 0.3 ? IDS_VISAGENS : IDS_CAUSOS));
  c.pila = 17;
  c.ultimasConquistas = ['envido'];
  for (const marca of [undefined, ...MARCAS]) for (let k = 0; k < 3; k++) c.baralho.push(carta(1, 'espadas', marca), carta(4, 'copas', marca));
  return c;
}

describe('MesaSolo: continuar a mesa de onde parou', () => {
  it('fechar e abrir em qualquer momento dá sempre na mesma mesa, com todos os chefes, amuletos e causos', () => {
    const chefes = [undefined, undefined, undefined, ...(Object.keys(CHEFES) as IdChefe[])];
    const usados = new Set<string>();
    let passos = 0;
    chefes.forEach((chefe, n) => {
      for (let s = 0; s < 4; s++) {
        const rnd = aleatorioComSemente(n * 100 + s);
        const direto = new MesaSolo(corridaMaluca(n * 100 + s, chefe), 7000 + n * 100 + s);
        // A mesma mesa, fechada e aberta a cada passo.
        let picado = reabrir(direto);
        expect(retrato(picado)).toEqual(retrato(direto));
        const outroRnd = aleatorioComSemente(n * 100 + s);
        for (let i = 0; i < 400 && !direto.mesa.resultado; i++) {
          passo(direto, rnd);
          passo(picado, outroRnd);
          picado = reabrir(picado);
          expect(retrato(picado)).toEqual(retrato(direto));
          passos++;
        }
        for (const l of direto.paraDados().mesa!.lances) usados.add(l.tipo);
        expect(direto.mesa.resultado).not.toBeNull();
        direto.corrida.concluirMesa();
        picado.corrida.concluirMesa();
        expect(JSON.stringify(picado.corrida.paraDados())).toBe(JSON.stringify(direto.corrida.paraDados()));
      }
    });
    expect(passos).toBeGreaterThan(1000);
    expect([...usados].sort()).toEqual(['causo', 'dar', 'descartar', 'encerrar', 'falar', 'jogar', 'trocar']);
  }, 120_000);

  it('fechar o jogo não foge da derrota: a última mão já contada volta contada', () => {
    const m = new MesaSolo(new Corrida(aleatorioComSemente(1)), 5);
    while (!m.mesa.resultado) {
      if (!m.mesa.maoAtual) m.darCartas();
      else if (m.mao.terminada) m.encerrarMao();
      else m.aplicar(m.mao.quemDecide === 0 ? (m.mao.pendente ? { tipo: 'nao_quero' } : { tipo: 'ir_ao_baralho' }) : botPeao(m.mao, m.sorteioDoBot()));
    }
    const volta = reabrir(m);
    expect(volta.mesa.resultado).toBe('derrota');
    volta.corrida.concluirMesa();
    expect(volta.corrida.fase).toBe('derrota');
  });

  it('o adversário não muda de ideia quando o jogo é reaberto', () => {
    const m = new MesaSolo(new Corrida(aleatorioComSemente(2)), 9);
    m.darCartas();
    const sorteio = m.sorteioDoBot();
    const depois = reabrir(m).sorteioDoBot();
    expect([sorteio(), sorteio(), sorteio()]).toEqual([depois(), depois(), depois()]);
  });

  it('se as regras mudaram e os lances não dão mais no mesmo lugar, a mesa recomeça e a corrida continua', () => {
    const m = new MesaSolo(corridaMaluca(3), 11);
    const antes = m.paraDados();
    m.darCartas();
    const d = guardar(m);
    d.mesa!.conferencia += '!';
    expect(MesaSolo.deDados(d)).toBeNull();
    const impossivel = guardar(m);
    impossivel.mesa!.lances.push({ tipo: 'encerrar' });
    expect(MesaSolo.deDados(impossivel)).toBeNull();
    const c = Corrida.deDados(d);
    expect(c.fase).toBe('mesa');
    expect(c.pila).toBe(antes.pila);
    expect(c.causos).toEqual(antes.causos);
  });

  it('save antigo, sem mesa, segue abrindo', () => {
    const c = new Corrida(aleatorioComSemente(4));
    expect(MesaSolo.deDados(c.paraDados())).toBeNull();
  });

  it('acabada a mesa, os sorteios voltam a ser os da corrida', () => {
    const oferta = (sementeDaMesa: number) => {
      const c = new Corrida(aleatorioComSemente(6));
      const m = new MesaSolo(c, sementeDaMesa);
      m.mesa.gloria = m.mesa.metaGloria;
      c.concluirMesa();
      c.irAoBolicho();
      return c.oferta;
    };
    expect(oferta(1)).toEqual(oferta(2));
  });
});
