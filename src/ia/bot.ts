import { type Aleatorio, forca } from '../regras/cartas';
import { pontosEnvido } from '../regras/envido';
import { type Acao, type Jogador, type Mao, chaveAcao, outro } from '../regras/mao';

/** Bot que escolhe qualquer ação válida ao acaso. Útil para testes. */
export function botAleatorio(mao: Mao, aleatorio: Aleatorio = Math.random): Acao {
  const acoes = mao.acoesValidas();
  return acoes[Math.floor(aleatorio() * acoes.length)]!;
}

/** Personalidade de um bot: limites para cantar, aceitar e blefar. */
export interface PerfilBot {
  /** Chance de cantar truco sem jogo (blefe). */
  blefe: number;
  /** Força mínima (0 a 1) para cantar truco, retruco e vale quatro. */
  truco: number;
  retruco: number;
  valeQuatro: number;
  /** Força mínima para aceitar um truco. */
  aceitaTruco: number;
  /** Pontos de envido para cantar, aceitar e subir. */
  cantaEnvido: number;
  aceitaEnvido: number;
  sobeEnvido: number;
}

export const PERFIS = {
  /** Honesto: canta só com jogo bom e quase não blefa. */
  peao: { blefe: 0.05, truco: 0.7, retruco: 0.85, valeQuatro: 0.92, aceitaTruco: 0.5, cantaEnvido: 28, aceitaEnvido: 27, sobeEnvido: 31 },
  /** Blefador: truca muito e sobe com facilidade. */
  capataz: { blefe: 0.25, truco: 0.6, retruco: 0.72, valeQuatro: 0.85, aceitaTruco: 0.45, cantaEnvido: 27, aceitaEnvido: 26, sobeEnvido: 30 },
  /** Equilibrado: blefa às vezes e aceita com critério. */
  patrao: { blefe: 0.15, truco: 0.62, retruco: 0.78, valeQuatro: 0.88, aceitaTruco: 0.48, cantaEnvido: 27, aceitaEnvido: 27, sobeEnvido: 30 },
} satisfies Record<string, PerfilBot>;

/** Cria um bot com a personalidade dada. Ele só olha as próprias cartas e o que já está na mesa. */
export function criarBot(perfil: PerfilBot) {
  return (mao: Mao, aleatorio: Aleatorio = Math.random): Acao => {
    const eu = mao.quemDecide;
    const acoes = mao.acoesValidas();
    const tem = (a: Acao) => acoes.some((x) => chaveAcao(x) === chaveAcao(a));
    const cantar = (canto: Extract<Acao, { tipo: 'cantar' }>['canto']): Acao => ({ tipo: 'cantar', canto });
    const envido = pontosEnvido(mao.cartasIniciais[eu]);
    const forcaMao = avaliarTruco(mao, eu);
    const p = mao.pendente;

    if (tem(cantar('flor'))) return cantar('flor');

    if (p?.tipo === 'flor') return { tipo: 'quero' };
    if (p?.tipo === 'envido') {
      if (envido >= perfil.sobeEnvido && tem(cantar('real_envido'))) return cantar('real_envido');
      return envido >= perfil.aceitaEnvido ? { tipo: 'quero' } : { tipo: 'nao_quero' };
    }
    if (p?.tipo === 'truco') {
      if (envido >= perfil.cantaEnvido + 1 && tem(cantar('envido'))) return cantar('envido');
      const proximo = p.nivel === 2 ? 'retruco' : 'vale_quatro';
      const limite = p.nivel === 2 ? perfil.retruco : perfil.valeQuatro;
      if (forcaMao >= limite && tem(cantar(proximo))) return cantar(proximo);
      return forcaMao >= perfil.aceitaTruco ? { tipo: 'quero' } : { tipo: 'nao_quero' };
    }

    // Vez de jogar.
    if (envido >= perfil.cantaEnvido && tem(cantar('envido'))) return cantar('envido');
    const blefe = aleatorio() < perfil.blefe;
    if ((forcaMao >= perfil.truco || blefe) && tem(cantar('truco'))) return cantar('truco');
    if (forcaMao >= perfil.retruco && tem(cantar('retruco'))) return cantar('retruco');
    if (forcaMao >= perfil.valeQuatro && tem(cantar('vale_quatro'))) return cantar('vale_quatro');

    return escolherCarta(mao, eu);
  };
}

/** Bot simples e honesto, no estilo do Peão. */
export const botPeao = criarBot(PERFIS.peao);
export const botCapataz = criarBot(PERFIS.capataz);
export const botPatrao = criarBot(PERFIS.patrao);

/** Estimativa de 0 a 1 de quão boa está a mão para o truco. */
function avaliarTruco(mao: Mao, eu: Jogador): number {
  const cartas = mao.cartasNaMao(eu);
  if (cartas.length === 0) return 0;
  const vitorias = mao.vazas.filter((v) => v.vencedor === eu).length;
  const derrotas = mao.vazas.filter((v) => v.vencedor === outro(eu)).length;
  const media = cartas.reduce((s, c) => s + forca(c), 0) / cartas.length / 14;
  const melhor = Math.max(...cartas.map(forca)) / 14;
  return Math.min(1, Math.max(0, 0.5 * media + 0.5 * melhor + 0.25 * (vitorias - derrotas)));
}

function escolherCarta(mao: Mao, eu: Jogador): Acao {
  const cartas = [...mao.cartasNaMao(eu)].sort(mao.comparar);
  const naMesa = mao.vazaAtual.cartas[outro(eu)];
  if (naMesa) {
    // Responde com a menor carta que vence; se nenhuma vence, joga a menor.
    const vence = cartas.find((c) => mao.comparar(c, naMesa) > 0);
    return { tipo: 'jogar', carta: vence ?? cartas[0]! };
  }
  // Abrindo a vaza: na primeira, a do meio; depois, a maior.
  const carta = mao.vazas.length === 1 && cartas.length === 3 ? cartas[1]! : cartas[cartas.length - 1]!;
  return { tipo: 'jogar', carta };
}
