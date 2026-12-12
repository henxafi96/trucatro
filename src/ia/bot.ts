import { type Aleatorio, compararCartas, forca } from '../regras/cartas';
import { pontosEnvido } from '../regras/envido';
import { type Acao, type Jogador, type Mao, chaveAcao, outro } from '../regras/mao';

/** Bot que escolhe qualquer ação válida ao acaso. Útil para testes. */
export function botAleatorio(mao: Mao, aleatorio: Aleatorio = Math.random): Acao {
  const acoes = mao.acoesValidas();
  return acoes[Math.floor(aleatorio() * acoes.length)]!;
}

/**
 * Bot simples e honesto, no estilo do Peão: canta só com jogo bom e quase não blefa.
 * Ele só olha as próprias cartas e o que já está na mesa.
 */
export function botPeao(mao: Mao, aleatorio: Aleatorio = Math.random): Acao {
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
    if (envido >= 31 && tem(cantar('real_envido'))) return cantar('real_envido');
    return envido >= 27 ? { tipo: 'quero' } : { tipo: 'nao_quero' };
  }
  if (p?.tipo === 'truco') {
    if (envido >= 29 && tem(cantar('envido'))) return cantar('envido');
    const proximo = p.nivel === 2 ? 'retruco' : 'vale_quatro';
    if (forcaMao >= 0.85 && tem(cantar(proximo))) return cantar(proximo);
    return forcaMao >= 0.5 ? { tipo: 'quero' } : { tipo: 'nao_quero' };
  }

  // Minha vez de jogar.
  if (envido >= 28 && tem(cantar('envido'))) return cantar('envido');
  const blefe = aleatorio() < 0.05;
  if ((forcaMao >= 0.7 || blefe) && tem(cantar('truco'))) return cantar('truco');
  if (forcaMao >= 0.85 && tem(cantar('retruco'))) return cantar('retruco');
  if (forcaMao >= 0.92 && tem(cantar('vale_quatro'))) return cantar('vale_quatro');

  return escolherCarta(mao, eu);
}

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
  const cartas = [...mao.cartasNaMao(eu)].sort(compararCartas);
  const naMesa = mao.vazaAtual.cartas[outro(eu)];
  if (naMesa) {
    // Responde com a menor carta que vence; se nenhuma vence, joga a menor.
    const vence = cartas.find((c) => compararCartas(c, naMesa) > 0);
    return { tipo: 'jogar', carta: vence ?? cartas[0]! };
  }
  // Abrindo a vaza: na primeira, a do meio; depois, a maior.
  const carta = mao.vazas.length === 1 && cartas.length === 3 ? cartas[1]! : cartas[cartas.length - 1]!;
  return { tipo: 'jogar', carta };
}
