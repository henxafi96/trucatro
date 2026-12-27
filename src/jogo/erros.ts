/** Aviso automático de erro: o que quebrou, em que tela e em que tipo de aparelho. Nada de quem é. */
import { type ErroDoJogo, LIMITES_DO_ERRO, assinaturaDoErro, semEnderecos } from '../rankeado/uso';
import { ErroDoServidor, pedir } from './servidor';
import { noJogoPublicado } from './uso';

const MAXIMO_POR_SESSAO = 5;

/** O que o navegador entrega: o erro (ou o que foi rejeitado) e, no evento de erro, onde foi. */
export interface Falha {
  erro: unknown;
  mensagem?: string;
  onde?: string;
}

/** Mensagem e pilha limpas, ou `null` quando não é defeito do jogo. */
export function lerFalha({ erro, mensagem, onde }: Falha): Pick<ErroDoJogo, 'mensagem' | 'pilha'> | null {
  if (erro instanceof ErroDoServidor && erro.codigo === 'rede') return null;
  const e = (typeof erro === 'object' && erro ? erro : {}) as { name?: unknown; message?: unknown; stack?: unknown };
  const nome = typeof e.name === 'string' ? e.name : '';
  const fala = typeof e.message === 'string' ? e.message : typeof erro === 'string' ? erro : (mensagem ?? 'rejeitado sem motivo');
  const toda = nome ? `${nome}: ${fala}` : fala;
  const pilha = typeof e.stack === 'string' && e.stack ? e.stack : (onde ?? '');
  if (nome === 'AbortError' || nome === 'NotAllowedError') return null;
  if (/ResizeObserver loop|Failed to fetch|Load failed|NetworkError/.test(toda) || (toda.includes('Script error') && !pilha)) return null;
  const arquivos = pilha.split('\n').filter((l) => l.includes('://'));
  if (arquivos.length && arquivos.every((l) => /(chrome|moz|safari-web)-extension:\/\//.test(l))) return null;
  return {
    // O navegador repete um pedaço do que não conseguiu ler, e ali pode haver o nome da pessoa.
    mensagem: semEnderecos(toda.replace(/"[\s\S]*" is not valid JSON/, 'is not valid JSON')).slice(0, LIMITES_DO_ERRO.mensagem),
    pilha: semEnderecos(pilha).slice(0, LIMITES_DO_ERRO.pilha),
  };
}

/** Só sistema e navegador, como "Android 15, Chrome 140": nunca o user agent inteiro. */
export function resumoDoAparelho(ua: string, toques = 0): string {
  const v = (r: RegExp) => r.exec(ua)?.[1];
  const com = (nome: string, versao: string | undefined) => (versao ? `${nome} ${versao.replace('_', '.')}` : nome);
  const ipad = /iPad/.test(ua) || (/Macintosh/.test(ua) && toques > 1);
  const ios = ipad || /iPhone|iPod/.test(ua);
  const sistema = ios
    ? com(ipad ? 'iPad' : 'iPhone', v(/ OS (\d+_\d+)/))
    : /Android/.test(ua)
      ? com('Android', v(/Android (\d+)/))
      : /Windows/.test(ua)
        ? 'Windows'
        : /CrOS/.test(ua)
          ? 'ChromeOS'
          : /Macintosh/.test(ua)
            ? 'Mac'
            : /Linux/.test(ua)
              ? 'Linux'
              : 'outro';
  const navegadores: [string, RegExp][] = [
    ['app do Instagram ou Facebook', /(?:Instagram|FBAN|FBAV)/],
    ['Edge', /Edg(?:e|A|iOS)?\/(\d+)/],
    ['Opera', /OPR\/(\d+)/],
    ['Samsung Internet', /SamsungBrowser\/(\d+)/],
    ['Firefox', /(?:Firefox|FxiOS)\/(\d+)/],
    ['Chrome', /(?:Chrome|CriOS)\/(\d+)/],
    ['Safari', /Version\/(\d+).*Safari/],
  ];
  const achado = navegadores.find(([, r]) => r.test(ua));
  // No iPhone, a versão do Safari é a do sistema; o ícone da tela de início nem diz que é Safari.
  const navegador = achado ? (ios && achado[0] === 'Safari' ? 'Safari' : com(achado[0], v(achado[1]))) : 'app';
  return `${sistema}, ${navegador}`.slice(0, LIMITES_DO_ERRO.aparelho);
}

/** Cada erro igual vai uma vez por sessão, e poucos no total. Falha no envio se engole. */
export function criarAvisador(enviar: (e: ErroDoJogo) => Promise<unknown>, contexto: () => Omit<ErroDoJogo, 'mensagem' | 'pilha'>) {
  const vistos = new Set<string>();
  return (falha: Falha): void => {
    try {
      if (vistos.size >= MAXIMO_POR_SESSAO) return;
      const lido = lerFalha(falha);
      if (!lido) return;
      const assinatura = assinaturaDoErro(lido);
      if (vistos.has(assinatura)) return;
      vistos.add(assinatura);
      enviar({ ...contexto(), ...lido }).catch(() => {});
    } catch {
      // o aviso nunca pode virar outro erro
    }
  };
}

export function vigiarErros(cenaAtual: () => string): void {
  if (!noJogoPublicado()) return;
  const avisar = criarAvisador(
    (e) => pedir('erro', { ...e }),
    () => ({
      versao: __VERSAO__.slice(0, LIMITES_DO_ERRO.versao),
      cena: cenaAtual().slice(0, LIMITES_DO_ERRO.cena),
      aparelho: resumoDoAparelho(navigator.userAgent, navigator.maxTouchPoints),
    }),
  );
  window.addEventListener('error', (e) => avisar({ erro: e.error, mensagem: e.message, onde: e.filename ? `${e.filename}:${e.lineno}:${e.colno}` : '' }));
  window.addEventListener('unhandledrejection', (e) => avisar({ erro: e.reason }));
}
