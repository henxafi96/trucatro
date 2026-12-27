import { describe, expect, it } from 'vitest';
import { AULAS, AulaEmAndamento, acaoDaAula, cartaDaAula, chaveAcao } from '../src/regras';

/** Joga a aula inteira como o roteiro manda e devolve como ela terminou. */
function jogar(id: string) {
  const a = new AulaEmAndamento(AULAS.find((x) => x.id === id)!);
  const passos: string[] = [];
  while (a.passo) {
    const p = a.passo;
    passos.push(p.tipo);
    switch (p.tipo) {
      case 'cartas': {
        const todas = [...p.minhas, ...p.dele];
        expect(new Set(todas).size, `carta repetida em ${todas}`).toBe(6);
        a.darCartas();
        break;
      }
      case 'vez':
      case 'dele': {
        const acao = acaoDaAula(p.lance);
        expect(a.mao!.acoesValidas().map(chaveAcao), `${id}, passo ${a.indice}`).toContain(chaveAcao(acao));
        expect(a.ehOLance(acao)).toBe(true);
        a.fazerLance();
        break;
      }
      case 'mate':
        expect(a.mesa.podeTrocar()).toBe(true);
        expect(a.ehATroca([cartaDaAula(p.sai[0]!)])).toBe(false);
        expect(a.ehATroca([...p.sai].reverse().map(cartaDaAula))).toBe(true);
        a.trocar();
        for (const s of p.entra) expect(a.mao!.cartasNaMao(0)).toContainEqual(cartaDaAula(s));
        break;
      case 'conta':
        expect(a.mao!.terminada).toBe(true);
        expect(a.contar().gloria, `${id}: Glória da mão`).toBe(p.gloria);
        break;
      case 'pergunta':
        expect(p.opcoes[p.certa]).toBeTruthy();
        a.avancar();
        break;
      case 'comprar':
        expect(a.corrida.podeComprar(p.item)).toBe(true);
        a.corrida.comprar(p.item);
        a.avancar();
        break;
      case 'seguir_viagem':
        a.corrida.seguir();
        a.avancar();
        break;
      default:
        a.avancar();
    }
  }
  return a;
}

describe('aulas', () => {
  it.each(AULAS.map((a) => a.id))('%s vai até o fim pelas regras do jogo', (id) => {
    expect(jogar(id).terminou).toBe(true);
  });

  it('os tentos são os que o mestre diz', () => {
    expect(jogar('vazas').tentos).toBe(2);
    // 2 do truco, 3 do retruco e 1 do blefe.
    expect(jogar('truco').tentos).toBe(6);
    // Envido 2 e a mão 1; real envido 3 e o truco 2.
    expect(jogar('envido').tentos).toBe(8);
    expect(jogar('flor').tentos).toBe(12);
  });

  it('a meta é batida nas aulas em que o mestre diz que foi', () => {
    for (const id of ['gloria', 'mate']) expect(jogar(id).mesa.resultado, id).toBe('vitoria');
  });

  it('os números das falas batem com as cartas', () => {
    const envido = jogar('envido').mesa.historico;
    expect([envido[0]!.mao.pontosEnvidoDe(0), envido[0]!.mao.pontosEnvidoDe(1)]).toEqual([32, 30]);
    expect(envido[1]!.mao.pontosEnvidoDe(0)).toBe(4);
    expect(envido[2]?.mao.pontosEnvidoDe(0) ?? 33).toBe(33);
    const gloria = jogar('gloria').mesa.historico.map((h) => [h.gloria.lastro, h.gloria.tentos, h.gloria.gana]);
    expect(gloria).toEqual([[23, 1, 2], [36, 2, 4.5]]);
    const bolicho = jogar('bolicho').mesa.historico[0]!.gloria;
    expect([(bolicho.lastro + 20 * bolicho.tentos) * (bolicho.gana - 1), bolicho.gloria]).toEqual([98, 147]);
  });

  it('a lista de cartas é apresentada logo depois da força das cartas, antes do primeiro lance', () => {
    const passos = AULAS[0]!.passos;
    const lista = passos.findIndex((p) => p.tipo === 'ver_lista');
    expect(passos[lista - 1]).toMatchObject({ tipo: 'fala', texto: expect.stringContaining('A ordem é própria do truco') });
    expect(lista).toBeLessThan(passos.findIndex((p) => p.tipo === 'vez'));
  });

  it('só aceita o lance que a aula pede', () => {
    const a = new AulaEmAndamento(AULAS[0]!);
    a.darCartas();
    while (a.passo!.tipo !== 'vez') a.avancar();
    expect(a.ehOLance({ tipo: 'cantar', canto: 'truco' })).toBe(false);
    expect(a.ehOLance({ tipo: 'jogar', carta: cartaDaAula('5p') })).toBe(false);
    expect(a.ehOLance({ tipo: 'jogar', carta: cartaDaAula('3c') })).toBe(true);
  });
});
