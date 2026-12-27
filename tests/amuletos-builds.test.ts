import { describe, expect, it } from 'vitest';
import {
  type Acao,
  type Carta,
  type IdAmuleto,
  AMULETOS,
  Corrida,
  CorridaDupla,
  Mao,
  MesaDupla,
  MesaSolo,
  TRILHA,
  aleatorioComSemente,
  aplicarAmuletos,
  calcularGloria,
  carta,
  textoDoEstado,
} from '../src/regras';

const jogar = (c: Carta): Acao => ({ tipo: 'jogar', carta: c });
const C7 = carta(7, 'copas');
const C6 = carta(6, 'copas');
const C12 = carta(12, 'copas');
const C11 = carta(11, 'copas');
const P4 = carta(4, 'paus');
const P5 = carta(5, 'paus');
const O4 = carta(4, 'ouros');
const O10 = carta(10, 'ouros');
const ESPADAO = carta(1, 'espadas');
const PAUZAO = carta(1, 'paus');
const O5 = carta(5, 'ouros');
const FORTES = [ESPADAO, PAUZAO, carta(7, 'espadas')];

const nova = (minhas: Carta[], dele: Carta[] = FORTES, extra: Partial<ConstructorParameters<typeof Mao>[0]> = {}) =>
  new Mao({ cartas: [minhas, dele], mao: 0, ...extra });

function acabar(m: Mao) {
  while (!m.terminada) {
    const a = m.acoesValidas();
    m.aplicar(a.find((x) => x.tipo === 'quero') ?? a.find((x) => x.tipo === 'jogar')!);
  }
}
/** Envido em que o adversário não quer e depois as vazas. */
function envidoCorrido(minhas: Carta[]): Mao {
  const m = nova(minhas);
  m.aplicar({ tipo: 'cantar', canto: 'envido' });
  m.aplicar({ tipo: 'nao_quero' });
  acabar(m);
  return m;
}
/** Truco que o adversário não quer antes de qualquer carta. */
function trucoCorrido(minhas: Carta[]): Mao {
  const m = nova(minhas);
  m.aplicar({ tipo: 'cantar', canto: 'truco' });
  m.aplicar({ tipo: 'nao_quero' });
  return m;
}
function florGanha(minhas: Carta[]): Mao {
  const m = nova(minhas);
  m.aplicar({ tipo: 'cantar', canto: 'flor' });
  acabar(m);
  return m;
}

/** O que o amuleto soma à mão, e o estado em que fica. */
function efeito(id: IdAmuleto, m: Mao, estado?: number, mates = 3) {
  const a = { id, ...(estado === undefined ? {} : { estado }) };
  const base = calcularGloria(m, 0);
  const r = aplicarAmuletos(base, { mao: m, amuletos: [a], indiceMao: 0, matesRestantes: mates, matesPorMesa: 3 });
  const arred = (x: number) => Math.round(x * 100) / 100;
  return { lastro: r.lastro - base.lastro, gana: arred(r.gana - base.gana), vezes: arred(r.gana / base.gana), estado: a.estado, texto: r.efeitos.find((e) => e.amuleto === AMULETOS[id].nome)?.texto };
}

describe('Amuletos de envido', () => {
  it('Trova de Desafio: ×3 com 27 ou mais, nada abaixo', () => {
    expect(efeito('trova_de_desafio', envidoCorrido([C7, C6, P4])).vezes).toBe(3);
    expect(efeito('trova_de_desafio', envidoCorrido([C6, carta(1, 'copas'), P4])).vezes).toBe(3); // 27
    expect(efeito('trova_de_desafio', envidoCorrido([C6, carta(5, 'copas'), P4])).vezes).toBe(3); // 31
    expect(efeito('trova_de_desafio', envidoCorrido([carta(3, 'copas'), carta(2, 'copas'), P4])).vezes).toBe(1); // 25
  });
  it('Caderneta e Laço crescem a cada envido vencido, contando a mão atual, e até com envido de 0', () => {
    const zero = envidoCorrido([C12, carta(11, 'paus'), O10]);
    expect(efeito('caderneta_de_versos', zero)).toMatchObject({ gana: 0.8, estado: 1 });
    expect(efeito('caderneta_de_versos', zero, 2)).toMatchObject({ gana: 2.4, estado: 3 });
    expect(efeito('laco_de_tentos', zero, 1)).toMatchObject({ lastro: 12, estado: 2 });
    const semEnvido = trucoCorrido([C7, C6, P4]);
    expect(efeito('caderneta_de_versos', semEnvido, 2)).toMatchObject({ gana: 1.6, estado: 2 });
    expect(textoDoEstado({ id: 'caderneta_de_versos', estado: 3 })).toBe('+2,4');
  });
  it('Cuia Cheia avisa só quando há mate a devolver', () => {
    const m = envidoCorrido([C7, C6, P4]);
    expect(efeito('cuia_cheia', m, undefined, 2).texto).toBe('+1 mate');
    expect(efeito('cuia_cheia', m, undefined, 3).texto).toBeUndefined();
  });
  it('Sanfona Encantada: ×4 no envido depois da primeira vaza, querido ou não; antes, nada', () => {
    expect(efeito('sanfona_encantada', envidoCorrido([C7, C6, P4])).vezes).toBe(1);
    for (const resposta of ['quero', 'nao_quero'] as const) {
      const m = nova([C7, C6, P4], [carta(3, 'paus'), O5, O10], { envidoQualquerVaza: 0 });
      m.aplicar(jogar(C7));
      m.aplicar(jogar(O5));
      m.aplicar({ tipo: 'cantar', canto: 'envido' });
      m.aplicar({ tipo: resposta });
      acabar(m);
      expect(efeito('sanfona_encantada', m).vezes).toBe(4);
    }
  });
});

describe('Amuletos de flor', () => {
  const figuras = () => florGanha([C12, C11, C7]);
  it('Canteiro e Prensada crescem a cada flor vencida', () => {
    expect(efeito('canteiro_da_vo', figuras(), 1)).toMatchObject({ gana: 0.6, estado: 2 });
    expect(efeito('flor_prensada', figuras())).toMatchObject({ lastro: 10, estado: 1 });
    expect(efeito('canteiro_da_vo', trucoCorrido([C12, C11, P4])).gana).toBe(0);
  });
  it('Ramo de Arruda: +2 por sota, cavalo ou rei; Flor Graúda: +8 com 30 ou mais', () => {
    expect(efeito('ramo_de_arruda', figuras()).gana).toBe(4);
    expect(efeito('flor_grauda', figuras()).gana).toBe(0); // 27
    expect(efeito('flor_grauda', florGanha([C7, C6, C12])).gana).toBe(8); // 33
  });
});

describe('Amuletos de blefe e de cartas guardadas', () => {
  it('Truco no Escuro: só antes da sua primeira carta e vencendo a mão', () => {
    expect(efeito('truco_no_escuro', trucoCorrido([C7, C6, P4])).vezes).toBe(2);
    const tarde = nova([C7, C6, P4], [O5, O4, O10]);
    tarde.aplicar(jogar(C7));
    tarde.aplicar(jogar(O4));
    tarde.aplicar({ tipo: 'cantar', canto: 'truco' });
    tarde.aplicar({ tipo: 'nao_quero' });
    expect(efeito('truco_no_escuro', tarde).vezes).toBe(1);
  });
  it('Conversa Mole cresce quando ele não quer o truco, e não quando vai ao baralho', () => {
    expect(efeito('conversa_mole', trucoCorrido([C7, C6, P4]), 1)).toMatchObject({ gana: 1.6, estado: 2 });
    const baralho = nova([C7, C6, P4]);
    baralho.aplicar(jogar(C7));
    baralho.aplicar({ tipo: 'ir_ao_baralho' });
    expect(efeito('conversa_mole', baralho)).toMatchObject({ gana: 0, estado: undefined });
  });
  it('Máscara de Couro: ×3 só sem manilha nem 3', () => {
    expect(efeito('mascara_de_couro', trucoCorrido([C7, C6, P4])).vezes).toBe(3);
    expect(efeito('mascara_de_couro', trucoCorrido([carta(3, 'copas'), C6, P4])).vezes).toBe(1);
    expect(efeito('mascara_de_couro', trucoCorrido([carta(7, 'ouros'), C6, P4])).vezes).toBe(1);
  });
  it('Guampa e Surrão somam as cartas guardadas para sempre', () => {
    const m = trucoCorrido([C7, C6, P4]);
    expect(efeito('guampa_lavrada', m, 47)).toMatchObject({ vezes: 2, estado: 50 });
    expect(efeito('surrao_de_couro', m, 3)).toMatchObject({ lastro: 18, estado: 6 });
    expect(textoDoEstado({ id: 'guampa_lavrada', estado: 50 })).toBe('×2');
  });
});

describe('Amuletos de miudeza', () => {
  it('Funda conta as miúdas que vieram na mão; Piquete pede duas', () => {
    const m = trucoCorrido([P4, P5, C12]);
    expect(efeito('funda_de_couro', m).vezes).toBe(2.25);
    expect(efeito('piquete', m).gana).toBe(5);
    expect(efeito('piquete', trucoCorrido([P4, C11, C12])).gana).toBe(0);
  });
  it('Formigueiro conta só as jogadas; Cria Guaxa, só as guardadas', () => {
    const m = nova([P4, P5, C12]);
    m.aplicar(jogar(P4));
    m.aplicar({ tipo: 'ir_ao_baralho' });
    expect(efeito('formigueiro', m, 2)).toMatchObject({ gana: 1.5, estado: 3 });
    expect(efeito('cria_guaxa', trucoCorrido([P4, P5, C12]))).toMatchObject({ lastro: 40, gana: 4 });
  });
});

/** Uma corrida com Cuia Cheia, já na mesa solo, com a mão dada. */
function comCuia(semente: number): MesaSolo {
  const c = new Corrida(aleatorioComSemente(1));
  c.amuletos = [{ id: 'cuia_cheia' }];
  return new MesaSolo(c, semente);
}

describe('Cuia Cheia na mesa', () => {
  /** Toma um mate, canta envido e o outro não quer: o mate volta. */
  function jogarMao(m: MesaSolo) {
    m.darCartas();
    if (m.mao.quemDecide === 1) m.aplicar(m.mao.acoesValidas().find((a) => a.tipo === 'jogar')!);
    if (!m.mao.acoesValidas().some((a) => a.tipo === 'cantar' && a.canto === 'envido')) return false;
    m.trocarCartas([m.mao.cartasNaMao(0)[0]!]);
    if (!m.mao.acoesValidas().some((a) => a.tipo === 'cantar' && a.canto === 'envido')) return false;
    m.aplicar({ tipo: 'cantar', canto: 'envido' });
    m.aplicar({ tipo: 'nao_quero' });
    m.aplicar({ tipo: 'ir_ao_baralho' });
    return true;
  }

  it('devolve o mate ao fim da mão, sem passar do total, e refaz igual ao abrir', () => {
    let testadas = 0;
    for (let s = 1; s < 40 && testadas < 3; s++) {
      const m = comCuia(s);
      if (!jogarMao(m)) continue;
      testadas++;
      const total = m.mesa.matesPorMesa;
      expect(m.mesa.mates).toBe(total - 1);
      m.encerrarMao();
      expect(m.mesa.mates).toBe(total);
      const volta = MesaSolo.deDados(structuredClone(m.paraDados()))!;
      expect(volta.mesa.mates).toBe(total);
    }
    expect(testadas).toBe(3);
  });

  it('em dupla, o mate volta só para quem tem a Cuia', () => {
    const c = new CorridaDupla(7);
    c.corridaDe(0).amuletos = [{ id: 'cuia_cheia' }];
    c.lance({ tipo: 'sentar' });
    const mesa = c.mesa as MesaDupla;
    mesa.lugares[0].mates = 1;
    mesa.lugares[1].mates = 1;
    const maos = [
      [C7, C6, P4],
      [ESPADAO, carta(10, 'paus'), O5],
      [P5, O4, O10],
      [carta(12, 'ouros'), carta(11, 'paus'), carta(10, 'espadas')],
    ];
    const mao = mesa.novaMao(maos);
    while (!mao.terminada) {
      const a = mao.decidem[0]!;
      const acoes = mao.acoesValidas(a);
      const envido = a % 2 === 0 && acoes.find((x) => x.tipo === 'cantar' && x.canto === 'envido');
      mesa.aplicar(a, envido || acoes.find((x) => x.tipo === 'nao_quero') || acoes.find((x) => x.tipo === 'jogar')!);
    }
    mesa.encerrarMao();
    expect([mesa.lugares[0].mates, mesa.lugares[1].mates]).toEqual([2, 1]);
  });
});

describe('Trilha', () => {
  it('os épicos novos abrem em algum passo', () => {
    const abre = TRILHA.flatMap((t) => t.amuletos);
    for (const id of ['trova_de_desafio', 'truco_no_escuro', 'guampa_lavrada', 'funda_de_couro'] as const) expect(abre).toContain(id);
  });
});
