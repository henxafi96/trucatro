/** Preferências do jogador, salvas no aparelho (fora da corrida). */
export interface Configuracoes {
  /** Tempo de pensar do adversário. */
  velocidade: 'lenta' | 'normal' | 'rapida';
  /** Aumenta os textos pequenos. */
  textoMaior: boolean;
  /** Mostra a força no truco (1 a 14) em cada carta. */
  mostrarForca: boolean;
  /** Pede confirmação antes de ir ao baralho. */
  confirmarBaralho: boolean;
  /** Sons do jogo; desligado, cala tudo. */
  sons: boolean;
  /** Fogo de chão e grilos enquanto se joga. */
  somDeFundo: boolean;
  /** Gritos gravados nos cantos. */
  vozes: boolean;
  /** Com que voz o jogador canta. */
  minhaVoz: 'masculina' | 'feminina';
  /** Vibração (no iPhone, só um toque curto onde o dedo encosta). */
  vibrar: boolean;
  /**
   * Ferramentas de teste no menu, só para o dono (ver `mostrarConfiguracoes`). O nome antigo, `modoTeste`,
   * era uma opção aberta a todos: não volte a usar, porque há aparelhos com ele ligado.
   */
  ferramentasDeTeste: boolean;
  /** Teste: as próximas corridas sozinho usam a conta nova da Glória. Só vale com o modo de teste ligado. */
  contaNova: boolean;
  /**
   * Teste: as próximas corridas sozinho usam a conta Dois montes da Glória. Só vale com o modo de teste ligado,
   * e nunca junto com a conta nova (o menu troca entre as três contas).
   */
  doisMontes: boolean;
}

const CHAVE = 'trucatro.config.v1';

const PADRAO: Configuracoes = {
  velocidade: 'normal',
  textoMaior: false,
  mostrarForca: true,
  confirmarBaralho: true,
  sons: true,
  somDeFundo: true,
  vozes: true,
  minhaVoz: 'feminina',
  vibrar: true,
  ferramentasDeTeste: false,
  contaNova: false,
  doisMontes: false,
};

function carregar(): Configuracoes {
  try {
    const bruto = localStorage.getItem(CHAVE);
    return { ...PADRAO, ...(bruto ? (JSON.parse(bruto) as Partial<Configuracoes>) : {}) };
  } catch {
    return { ...PADRAO };
  }
}

export const config: Configuracoes = carregar();

export function salvarConfig(): void {
  try {
    localStorage.setItem(CHAVE, JSON.stringify(config));
  } catch {
    // sem armazenamento: vale só nesta sessão
  }
}

/** Espera do adversário em milissegundos. */
export function esperaBot(): number {
  return { lenta: 1500, normal: 900, rapida: 350 }[config.velocidade];
}

/** Multiplicador das esperas de animação e resumo. */
export function fatorEspera(): number {
  return { lenta: 1.4, normal: 1, rapida: 0.5 }[config.velocidade];
}
