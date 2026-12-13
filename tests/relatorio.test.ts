import { describe, expect, it } from 'vitest';
import { Corrida, aleatorioComSemente, carta, siglaCarta } from '../src/regras';
import { botDaMesa } from '../src/ia/bot';

describe('Diário para o relatório completo', () => {
  it('sigla curta das cartas', () => {
    expect(siglaCarta(carta(1, 'espadas'))).toBe('1e');
    expect(siglaCarta(carta(7, 'ouros', 'ferro'))).toBe('7o+ferro');
  });

  it('guarda cada mão com cartas, jogadas e passos, e cada visita ao Bolicho', () => {
    const c = new Corrida(aleatorioComSemente(5));
    const mesa = c.iniciarMesa();
    const bot = botDaMesa('peao', null);
    const rnd = aleatorioComSemente(11); // o bot com sorte fixa: o teste não varia
    let guarda = 0;
    while (!mesa.resultado && guarda++ < 40) {
      const m = mesa.novaMao();
      while (!m.terminada) {
        const acao = m.quemDecide === 0 ? m.acoesValidas().find((a) => a.tipo === 'jogar') ?? m.acoesValidas()[0]! : bot(m, rnd);
        m.aplicar(acao);
      }
      mesa.encerrarMao();
    }
    const maos = c.diario.maos!;
    expect(maos.length).toBe(mesa.historico.length);
    const h = maos[0]!;
    expect(h).toMatchObject({ pago: 1, tipo: 'peao', n: 1 });
    expect(h.minhas).toHaveLength(3);
    expect(h.jogadas.some((j) => j.startsWith('você '))).toBe(true);
    // Mão perdida não tem passos de Glória; alguma mão da mesa tem.
    expect(maos.some((x) => x.passos.length > 0)).toBe(true);
    expect(h.gloria).toBe(mesa.historico[0]!.gloria.gloria);
    if (mesa.resultado === 'vitoria') {
      c.concluirMesa();
      c.irAoBolicho();
      const b = c.diario.bolichos!.at(-1)!;
      expect(b.troca).toBe(false);
      expect(b.oferta.length).toBe(c.oferta.length);
      expect(b.estatisticas).toContain('cartas');
      expect(b.baralho.split(' ')).toHaveLength(c.baralho.length);
      c.pila = 50;
      c.malaAberta = null;
      c.trocarMercadoria();
      expect(c.diario.bolichos!.at(-1)!.troca).toBe(true);
    }
    expect(Corrida.deDados(c.paraDados()).diario.maos).toHaveLength(maos.length);
  });
});
