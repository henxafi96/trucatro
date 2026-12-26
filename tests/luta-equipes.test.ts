import { describe, expect, it } from 'vitest';
import { ALVO_DAS_EQUIPES, type Acao, LutaEquipes, MaoDupla, type Roda, Testa, aleatorioComSemente, assentosDe, chaveAcao, equipeDe } from '../src/regras';

/** Joga a luta inteira escolhendo ao acaso quem age e o que faz. `aoLance` vê cada passo. */
function jogarTudo(semente: number, n: Roda, aoLance: (l: LutaEquipes) => void = () => {}): LutaEquipes {
  const l = new LutaEquipes(semente, n);
  const sorte = aleatorioComSemente(semente + 99);
  const um = <T>(xs: readonly T[]) => xs[Math.floor(sorte() * xs.length)]!;
  for (let k = 0; l.vencedor === null; k++) {
    if (k > 5000) throw new Error('A luta não acaba.');
    if (l.mao.terminada) l.proximaMao();
    const a = um(l.decidem);
    // Ir ao baralho e cantar ao acaso o tempo todo deixaria toda mão curta.
    const todas = l.acoesValidas(a);
    const jogar = todas.filter((x) => x.tipo === 'jogar');
    l.aplicar(a, um(jogar.length && sorte() < 0.7 ? jogar : todas));
    aoLance(l);
  }
  return l;
}

describe('luta entre equipes', () => {
  for (const n of [4, 6] as const) {
    it(`${n} lugares: ninguém recebe carta repetida e a luta acaba nos ${ALVO_DAS_EQUIPES[n]}`, () => {
      const alvo = n === 4 ? 24 : 36;
      for (let s = 1; s <= 60; s++) {
        const l = jogarTudo(s, n);
        expect(Math.max(...l.placar)).toBeGreaterThanOrEqual(alvo);
        expect(l.vencedor).toBe(l.placar[0] >= alvo ? 0 : 1);
        expect(Math.min(...l.placar)).toBeLessThan(alvo);
        for (const m of l.historico) {
          const cartas = m instanceof Testa ? m.duelos.flatMap((d) => d.cartasIniciais.flat()) : m.cartasIniciais.flat();
          expect(cartas).toHaveLength(n * 3);
          expect(new Set(cartas.map((carta) => chaveAcao({ tipo: 'jogar', carta }))).size).toBe(n * 3);
        }
      }
    });

    it(`${n} lugares: refaz a mesma luta pela semente e pelos lances`, () => {
      const l = jogarTudo(5, n);
      const outra = LutaEquipes.deDados(JSON.parse(JSON.stringify(l.paraDados())));
      expect(outra.placar).toEqual(l.placar);
      expect(outra.historico.map((m) => m.eventos)).toEqual(l.historico.map((m) => m.eventos));
    });
  }

  it('em dupla não há testa', () => {
    expect(jogarTudo(3, 4).historico.every((m) => m instanceof MaoDupla)).toBe(true);
  });

  it('em trio abre com a testa e alterna até alguém chegar a 18', () => {
    let testas = 0;
    for (let s = 1; s <= 40; s++) {
      const l = jogarTudo(s, 6);
      const placar = [0, 0];
      let anterior: unknown = null;
      for (const m of l.historico) {
        const devia = !(anterior instanceof Testa) && Math.max(...placar) < 18;
        expect(m instanceof Testa).toBe(devia);
        if (devia) testas++;
        placar[0]! += m.pontos[0];
        placar[1]! += m.pontos[1];
        anterior = m;
      }
    }
    expect(testas).toBeGreaterThan(40);
  });

  it('a falta envido vai até os 18 enquanto há testa, e depois até o fim da luta', () => {
    const vistas = new Set<string>();
    for (const n of [4, 6] as const) {
      for (let s = 1; s <= 150; s++) {
        const l = new LutaEquipes(s, n);
        const sorte = aleatorioComSemente(s);
        while (l.vencedor === null) {
          if (l.mao.terminada) l.proximaMao();
          const frente = Math.max(...l.placar);
          const m = l.mao;
          const vez = l.decidem[0]!;
          const falta = l.acoesValidas(vez).find((x) => x.tipo === 'cantar' && x.canto === 'falta_envido');
          if (m instanceof MaoDupla && falta && sorte() < 0.3) {
            const antes = l.placarAoVivo;
            l.aplicar(vez, falta);
            // Alguém pode ter flor, que mata o envido: só vale conferir quando a falta foi querida.
            const quem = l.decidem.find((x) => l.acoesValidas(x).some((y) => y.tipo === 'quero'));
            if (quem === undefined) continue;
            l.aplicar(quem, { tipo: 'quero' });
            const depois = l.placarAoVivo;
            const ate = n === 6 && frente < 18 ? 18 : n === 6 ? 36 : 24;
            expect(depois[0] + depois[1] - antes[0] - antes[1]).toBe(ate - frente);
            vistas.add(`${n}-${ate}`);
            continue;
          }
          const a = l.decidem[Math.floor(sorte() * l.decidem.length)]!;
          const todas = l.acoesValidas(a);
          const cartas = todas.filter((x) => x.tipo === 'jogar');
          const opcoes = cartas.length ? cartas : todas;
          l.aplicar(a, opcoes[Math.floor(sorte() * opcoes.length)]!);
        }
      }
    }
    expect([...vistas].sort()).toEqual(['4-24', '6-18', '6-36']);
  });

  it('o mão passa para o próximo da roda, e o primeiro sai da semente', () => {
    const l = jogarTudo(6, 4);
    expect((l.historico[0] as MaoDupla).mao).toBe(6 % 4);
    l.historico.forEach((m, i) => expect((m as MaoDupla).mao).toBe((6 + i) % 4));
  });

  it('na testa, o lance de um duelo não muda o momento dos outros', () => {
    const l = new LutaEquipes(12, 6);
    const [a] = l.decidem;
    const antes = assentosDe(6).map((x) => l.momentoDe(x));
    l.aplicar(a!, l.acoesValidas(a!).find((x: Acao) => x.tipo === 'jogar')!);
    const mudou = assentosDe(6).filter((x) => l.momentoDe(x) !== antes[x]);
    expect(mudou).toHaveLength(2);
    expect(mudou).toContain(a);
    expect(equipeDe(mudou[0]!)).not.toBe(equipeDe(mudou[1]!));
  });

  it('o momento entre as mãos é o mesmo com as cartas já dadas ou não', () => {
    let vistos = 0;
    jogarTudo(8, 4, (l) => {
      if (!l.mao.terminada || l.vencedor !== null) return;
      const antes = l.momentoDe(1);
      l.proximaMao();
      expect(l.momentoDe(1)).toBe(antes);
      vistos++;
    });
    expect(vistos).toBeGreaterThan(0);
  });

  it('recusa lance de quem não está na vez e carta que não é dele', () => {
    const l = new LutaEquipes(1, 4);
    const vez = l.decidem[0]!;
    const outro = ((vez + 1) % 4) as 0 | 1 | 2 | 3;
    const m = l.mao as MaoDupla;
    expect(l.ehValida(outro, { tipo: 'jogar', carta: m.cartasNaMao(outro)[0]! })).toBe(false);
    expect(l.ehValida(vez, { tipo: 'jogar', carta: m.cartasNaMao(outro)[0]! })).toBe(false);
    expect(l.ehValida(vez, { tipo: 'jogar', carta: m.cartasNaMao(vez)[0]! })).toBe(true);
  });
});
