import { describe, expect, it } from 'vitest';
import { criarAvisador, lerFalha, resumoDoAparelho } from '../src/jogo/erros';
import { ErroDoServidor } from '../src/jogo/servidor';
import { type Armazem, CHAVE_DO_USO, criarContador, diaLocal } from '../src/jogo/uso';
import { CONTAGENS_POR_PEDIDO, type Contagem, type ErroDoJogo } from '../src/rankeado/uso';

function armazemFalso(inicio: Record<string, string> = {}): Armazem {
  const m = new Map(Object.entries(inicio));
  return {
    getItem: (k) => m.get(k) ?? null,
    setItem: (k, v) => void m.set(k, v),
    get length() {
      return m.size;
    },
    key: (i) => [...m.keys()][i] ?? null,
  };
}

function cenario(inicio: Record<string, string> = {}) {
  const armazem = armazemFalso(inicio);
  const c = {
    dia: new Date(2026, 11, 27, 23, 30),
    falha: null as string | null,
    enviados: [] as Contagem[][],
    armazem,
    fila: () => (JSON.parse(armazem.getItem(CHAVE_DO_USO)!) as { fila: Contagem[] }).fila,
    contador: () =>
      criarContador({
        armazem,
        agora: () => c.dia,
        enviar: async (lote) => {
          if (c.falha) throw new ErroDoServidor(c.falha, 'não foi');
          c.enviados.push(lote);
        },
        esperar: () => {},
      }),
    passar: (dias: number) => (c.dia = new Date(c.dia.getFullYear(), c.dia.getMonth(), c.dia.getDate() + dias, 8)),
  };
  return c;
}

describe('contagens de uso', () => {
  it('quem não tinha nada é novo; quem já jogava é antigo', () => {
    const novo = cenario();
    novo.contador().abertura('iphone', true);
    expect(novo.fila()).toEqual([['abriu', 'novo'], ['aparelho', 'iphone'], ['aberto', 'instalado']]);
    const antigo = cenario({ 'trucatro.config.v1': '{}' });
    antigo.contador().abertura('android', false);
    antigo.contador().primeira('sentou');
    expect(antigo.fila()).toEqual([['abriu', 'antigo'], ['aparelho', 'android'], ['aberto', 'navegador']]);
  });

  it('conta abertura e modo uma vez por dia, no dia do aparelho', () => {
    const c = cenario();
    const u = c.contador();
    u.abertura('computador', false);
    u.abertura('computador', false);
    u.modo('torre');
    u.modo('torre');
    u.modo('dupla');
    expect(c.fila()).toHaveLength(5);
    c.passar(1);
    u.modo('torre');
    expect(c.fila()).toHaveLength(6);
    expect(diaLocal(new Date(2027, 0, 2, 23, 59))).toBe('2027-01-02');
  });

  it.each([
    [1, 'dia-seguinte'],
    [2, 'na-semana'],
    [7, 'na-semana'],
    [8, 'depois'],
  ])('voltou depois de %i dias: %s, uma vez na vida', (dias, qual) => {
    const c = cenario();
    c.contador().abertura('iphone', false);
    c.passar(dias);
    c.contador().abertura('iphone', false);
    c.passar(1);
    c.contador().abertura('iphone', false);
    expect(c.fila().filter((x) => x[0] === 'voltou')).toEqual([['voltou', qual]]);
    expect(c.fila().filter((x) => x[0] === 'abriu').map((x) => x[1])).toEqual(['novo', 'antigo', 'antigo']);
  });

  it('primeira mesa: uma vez na vida, e terminar só depois de sentar', () => {
    const c = cenario();
    const u = c.contador();
    u.primeira('terminou');
    u.primeira('sentou');
    u.primeira('sentou');
    u.primeira('terminou');
    u.primeira('terminou');
    u.corrida(false, 11);
    u.corrida(true, 8);
    expect(c.fila()).toEqual([['primeira', 'sentou'], ['primeira', 'terminou'], ['corrida', 'pago-8'], ['corrida', 'venceu']]);
  });

  it('a fila fica quando falha a rede e sai quando vai', async () => {
    const c = cenario();
    c.contador().modo('corrida');
    for (const codigo of ['rede', 'limite', 'servidor']) {
      c.falha = codigo;
      await c.contador().despachar();
      expect(c.fila()).toHaveLength(1);
    }
    c.falha = null;
    await c.contador().despachar();
    expect(c.enviados).toEqual([[['jogou', 'corrida']]]);
    expect(c.fila()).toEqual([]);
  });

  it('o que o servidor recusa é descartado', async () => {
    const c = cenario();
    c.contador().modo('corrida');
    c.falha = 'pedido';
    await c.contador().despachar();
    expect(c.fila()).toEqual([]);
  });

  it('a fila tem limite e vai em lotes', async () => {
    const c = cenario();
    const u = c.contador();
    for (let i = 0; i < 130; i++) u.corrida(false, 1);
    expect(c.fila()).toHaveLength(100);
    await u.despachar();
    expect(c.enviados.map((l) => l.length)).toEqual([CONTAGENS_POR_PEDIDO, CONTAGENS_POR_PEDIDO, 20]);
  });

  it('sem armazenamento não conta nem quebra', async () => {
    const nada = () => {
      throw new Error('fechado');
    };
    const u = criarContador({ armazem: { getItem: nada, setItem: nada, key: nada, length: 0 }, agora: () => new Date(), enviar: nada, esperar: nada });
    u.abertura('iphone', false);
    u.corrida(true, 8);
    await u.despachar();
  });
});

describe('aviso de erro', () => {
  const erro = (name: string, message: string, stack = '') => ({ erro: { name, message, stack } });

  it('limpa endereços e corta', () => {
    const lido = lerFalha(erro('TypeError', 'x'.repeat(500), 'at f (https://exemplo.com/jogo/assets/index.js?sala=ABC:1:200)'))!;
    expect(lido.mensagem).toHaveLength(300);
    expect(lido.pilha).toBe('at f (index.js:1:200)');
  });

  it('ignora o que não é defeito do jogo', () => {
    expect(lerFalha({ erro: null, mensagem: 'Script error.' })).toBeNull();
    expect(lerFalha({ erro: null, mensagem: 'ResizeObserver loop limit exceeded' })).toBeNull();
    expect(lerFalha(erro('AbortError', 'parou'))).toBeNull();
    expect(lerFalha(erro('NotAllowedError', 'sem toque'))).toBeNull();
    expect(lerFalha(erro('TypeError', 'Failed to fetch'))).toBeNull();
    expect(lerFalha({ erro: new ErroDoServidor('rede', 'sem internet') })).toBeNull();
    expect(lerFalha(erro('Error', 'x', 'Error: x\n    at a (chrome-extension://abc/c.js:1:1)'))).toBeNull();
    expect(lerFalha(erro('Error', 'x', 'at a (chrome-extension://abc/c.js:1:1)\nat b (https://exemplo.com/index.js:2:2)'))).not.toBeNull();
    expect(lerFalha({ erro: 'deu ruim' })).toEqual({ mensagem: 'deu ruim', pilha: '' });
  });

  it('erro igual só uma vez, e no máximo cinco por sessão', () => {
    const enviados: ErroDoJogo[] = [];
    const avisar = criarAvisador(
      async (e) => {
        enviados.push(e);
        throw new Error('falhou');
      },
      () => ({ versao: 'v', cena: 'mesa', aparelho: 'Windows, Firefox 140' }),
    );
    avisar(erro('Error', 'carta 1', 'at a (index.js:1:1)'));
    avisar(erro('Error', 'carta 2', 'at a (index.js:1:1)'));
    expect(enviados).toHaveLength(1);
    for (const letra of 'abcdefgh') avisar(erro('Error', letra));
    expect(enviados).toHaveLength(5);
  });

  it.each([
    ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.2 Mobile/15E148 Safari/604.1', 0, 'iPhone 18.2, Safari'],
    ['Mozilla/5.0 (Linux; Android 15; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', 5, 'Android 15, Chrome 140'],
    ['Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0', 0, 'Windows, Firefox 140'],
    ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15', 5, 'iPad, Safari'],
  ])('resume o aparelho', (ua, toques, resumo) => {
    expect(resumoDoAparelho(ua, toques)).toBe(resumo);
  });
});

it('o erro não leva pedaço do que estava guardado', () => {
  let erro: unknown;
  try {
    JSON.parse('{nome: "Fulano"}');
  } catch (e) {
    erro = e;
  }
  expect(lerFalha({ erro })?.mensagem).not.toContain('Fulano');
});
