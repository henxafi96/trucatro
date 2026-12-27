/**
 * Números de uso e avisos de erro: o que o celular pode mandar e o que o servidor aceita.
 * Regra (decisão do dono, dez/2026): nada diz quem é a pessoa. Vão só contagens já somadas ("mais
 * um abriu hoje"), sem número de aparelho nem de conta; quem lembra o que já contou é o aparelho.
 */

export const MODOS = ['corrida', 'dupla', 'trio', 'torre', 'amigos', 'equipes', 'rapida', 'aulas'] as const;
export type Modo = (typeof MODOS)[number];

/** Tudo o que se conta. O que não está aqui o servidor joga fora. */
export const CONTAGENS = {
  /** Uma vez por dia em cada aparelho. */
  abriu: ['novo', 'antigo'],
  aparelho: ['iphone', 'android', 'computador'],
  /** Aberto pelo ícone da tela de início ou pelo navegador. */
  aberto: ['instalado', 'navegador'],
  /** Uma vez por dia em cada aparelho e modo. */
  jogou: MODOS,
  /** Uma vez na vida, só de quem é novo: sentou na primeira mesa e foi até o fim dela. */
  primeira: ['sentou', 'terminou'],
  /** Uma vez na vida, só de quem era novo: a primeira volta em outro dia. */
  voltou: ['dia-seguinte', 'na-semana', 'depois'],
  /** Fim de cada corrida sozinho: venceu, ou o pago em que perdeu. */
  corrida: ['venceu', 'pago-1', 'pago-2', 'pago-3', 'pago-4', 'pago-5', 'pago-6', 'pago-7', 'pago-8'],
} as const satisfies Record<string, readonly string[]>;

export type OQue = keyof typeof CONTAGENS;
export type Contagem<K extends OQue = OQue> = { [Q in K]: [Q, (typeof CONTAGENS)[Q][number]] }[K];

/** Quantas contagens cabem num pedido. */
export const CONTAGENS_POR_PEDIDO = 40;

export const contagemValida = (c: unknown): c is Contagem =>
  Array.isArray(c) && c.length === 2 && typeof c[0] === 'string' && Object.hasOwn(CONTAGENS, c[0]) && (CONTAGENS[c[0] as OQue] as readonly unknown[]).includes(c[1]);

export interface ErroDoJogo {
  versao: string;
  mensagem: string;
  /** Por onde o código passava. */
  pilha: string;
  /** Tela em que aconteceu. */
  cena: string;
  /** Só sistema e navegador, como "iPhone 18.2, Safari". */
  aparelho: string;
}

export const LIMITES_DO_ERRO = { versao: 30, mensagem: 300, pilha: 2000, cena: 40, aparelho: 60 } as const;

/** Tira o que pode dizer de quem é ou onde estava: endereços ficam só com o nome do arquivo. */
export const semEnderecos = (t: string) =>
  t
    .replace(/(?:https?|blob|file|capacitor):[^\s)'"]+/g, (u) => {
      const lugar = /(?::\d{1,9}){1,2}$/.exec(u)?.[0] ?? '';
      return u.slice(0, u.length - lugar.length).split(/[?#]/)[0]!.split('/').pop() + lugar;
    })
    .replace(/[^\s@]{1,64}@[^\s@:/]{1,64}\.[a-z]{2,10}(?![\w:])/gi, '(e-mail)');

/** Erros iguais com números diferentes contam como o mesmo. */
export const assinaturaDoErro = (e: Pick<ErroDoJogo, 'mensagem' | 'pilha'>) => {
  const linhas = e.pilha.split('\n').map((l) => l.trim()).filter((l) => l && !e.mensagem.includes(l) && /:\d+/.test(l));
  return `${e.mensagem.replace(/\d+/g, '#')}|${linhas[0] ?? ''}`;
};
