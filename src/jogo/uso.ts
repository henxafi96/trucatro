/**
 * Contagens de uso (`src/rankeado/uso.ts` diz o quê): o aparelho lembra o que já contou e manda só
 * o "mais um", sem nada que diga quem é. Só no jogo publicado e fora do modo de teste.
 */
import { CONTAGENS_POR_PEDIDO, type Contagem, type Modo, contagemValida } from '../rankeado/uso';
import { config } from './configuracoes';
import { pedir } from './servidor';

export const CHAVE_DO_USO = 'trucatro.uso.v1';
const FILA_MAXIMA = 100;
/** Tempo para juntar as contagens num pedido só. */
const ESPERA = 3000;

export type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'length' | 'key'>;
export type Aparelho = 'iphone' | 'android' | 'computador';

export interface MeioDoUso {
  armazem: Armazem;
  agora: () => Date;
  enviar: (contagens: Contagem[]) => Promise<unknown>;
  esperar: (f: () => void, ms: number) => void;
}

interface Guardado {
  primeiroDia: string;
  /** `antigo`: já jogava antes de existir a contagem. */
  era: 'novo' | 'antigo';
  dia: string;
  /** Feito hoje e feito uma vez na vida. */
  hoje: string[];
  vida: string[];
  fila: Contagem[];
}

/** O dia no relógio do aparelho, 'AAAA-MM-DD'. */
export const diaLocal = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function criarContador({ armazem, agora, enviar, esperar }: MeioDoUso) {
  const gravar = (g: Guardado) => armazem.setItem(CHAVE_DO_USO, JSON.stringify(g));

  /** O que está guardado, já no dia de hoje. Na primeira vez, decide se a pessoa é nova. */
  function ler(): Guardado {
    const hoje = diaLocal(agora());
    let g: Guardado | null = null;
    try {
      g = JSON.parse(armazem.getItem(CHAVE_DO_USO) ?? 'null') as Guardado | null;
    } catch {
      // estragado: começa de novo (o armazenamento que não abre falha logo abaixo)
    }
    if (!g || !Array.isArray(g.fila) || !Array.isArray(g.hoje) || !Array.isArray(g.vida)) {
      const jaJogava = Array.from({ length: armazem.length }, (_, i) => armazem.key(i)).some((k) => k !== CHAVE_DO_USO && k?.startsWith('trucatro.'));
      g = { primeiroDia: hoje, era: jaJogava ? 'antigo' : 'novo', dia: hoje, hoje: [], vida: [], fila: [] };
      gravar(g);
    }
    if (g.dia !== hoje) Object.assign(g, { dia: hoje, hoje: [] });
    return g;
  }

  /** Muda o guardado; sem armazenamento, não conta nada. */
  function anotar(f: (g: Guardado) => void): void {
    try {
      const g = ler();
      f(g);
      g.fila = g.fila.slice(-FILA_MAXIMA);
      gravar(g);
      if (g.fila.length) agendar();
    } catch {
      // sem armazenamento
    }
  }

  const umaVez = (lista: string[], marca: string) => !lista.includes(marca) && !!lista.push(marca);

  let marcado = false;
  let enviando = false;
  function agendar(): void {
    if (marcado) return;
    marcado = true;
    esperar(() => {
      marcado = false;
      void despachar();
    }, ESPERA);
  }

  /** Manda o que está na fila, um pedido de cada vez. Falhou, fica para a próxima ocasião. */
  async function despachar(): Promise<void> {
    if (enviando) return;
    enviando = true;
    try {
      for (;;) {
        const fila = ler().fila;
        const lote = fila.filter(contagemValida).slice(0, CONTAGENS_POR_PEDIDO);
        if (!lote.length) break;
        try {
          await enviar(lote);
        } catch (e) {
          // Recusado pelo servidor: mandar de novo não adianta.
          if ((e as { codigo?: string }).codigo !== 'pedido') break;
        }
        // Lê de novo: durante o envio podem ter entrado outras.
        const g = ler();
        for (const c of lote) {
          const i = g.fila.findIndex((x) => x[0] === c[0] && x[1] === c[1]);
          if (i >= 0) g.fila.splice(i, 1);
        }
        gravar(g);
      }
    } catch {
      // sem armazenamento
    } finally {
      enviando = false;
    }
  }

  return {
    despachar,
    /** Só decide, na primeira vez, se a pessoa é nova. */
    preparar: () => anotar(() => {}),
    abertura(aparelho: Aparelho, instalado: boolean): void {
      anotar((g) => {
        if (umaVez(g.hoje, 'abriu')) {
          g.fila.push(['abriu', g.era === 'novo' && g.dia === g.primeiroDia ? 'novo' : 'antigo'], ['aparelho', aparelho], ['aberto', instalado ? 'instalado' : 'navegador']);
        }
        const dias = Math.round((Date.parse(g.dia) - Date.parse(g.primeiroDia)) / 86_400_000);
        if (g.era === 'novo' && dias >= 1 && umaVez(g.vida, 'voltou')) g.fila.push(['voltou', dias === 1 ? 'dia-seguinte' : dias <= 7 ? 'na-semana' : 'depois']);
      });
    },
    modo(modo: Modo): void {
      anotar((g) => {
        if (umaVez(g.hoje, `modo:${modo}`)) g.fila.push(['jogou', modo]);
      });
    },
    primeira(passo: 'sentou' | 'terminou'): void {
      anotar((g) => {
        if (g.era !== 'novo' || (passo === 'terminou' && !g.vida.includes('sentou'))) return;
        if (umaVez(g.vida, passo)) g.fila.push(['primeira', passo]);
      });
    },
    corrida(venceu: boolean, pago: number): void {
      const onde = `pago-${Math.min(8, Math.max(1, Math.round(pago)))}` as 'pago-1';
      anotar((g) => void g.fila.push(['corrida', venceu ? 'venceu' : onde]));
    },
  };
}

// ---------- No jogo ----------

/** Desenvolvimento e testes não entram na conta, a não ser apontando para um servidor próprio. */
export const noJogoPublicado = () =>
  typeof location !== 'undefined' && (!!import.meta.env.VITE_SERVIDOR_JOGO || (import.meta.env.PROD && !['localhost', '127.0.0.1'].includes(location.hostname)));

let contador: ReturnType<typeof criarContador> | null = null;
/** O modo de teste do dono não conta. */
const contando = () => (config.ferramentasDeTeste ? null : contador);

function aparelhoDaqui(): Aparelho {
  const ua = navigator.userAgent;
  // O iPadOS se diz Macintosh, mas tem toque.
  if (/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'iphone';
  return /Android/.test(ua) ? 'android' : 'computador';
}

function contarAbertura(): void {
  const instalado = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  contando()?.abertura(aparelhoDaqui(), instalado);
  void contador?.despachar();
}

/** Chame antes de qualquer coisa gravar no aparelho: é quando se sabe quem é novo. */
export function iniciarUso(): void {
  if (!noJogoPublicado()) return;
  try {
    contador = criarContador({
      armazem: localStorage,
      agora: () => new Date(),
      enviar: (contagens) => pedir('uso', { contagens }),
      esperar: (f, ms) => void setTimeout(f, ms),
    });
    contador.preparar();
    contarAbertura();
    // O app instalado fica aberto em segundo plano: voltar a ele também é abrir.
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && contarAbertura());
    window.addEventListener('online', () => void contador?.despachar());
  } catch {
    contador = null;
  }
}

export const contarModo = (modo: Modo) => contando()?.modo(modo);
export const contarPrimeira = (passo: 'sentou' | 'terminou') => contando()?.primeira(passo);
/** Fim de uma corrida sozinho. */
export const contarCorrida = (venceu: boolean, pago: number) => contando()?.corrida(venceu, pago);
