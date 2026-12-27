/** Na primeira vez que alguém abre o jogo, uma pergunta só, com o caminho para as aulas. */
import Phaser from 'phaser';
import { CORES, LARGURA, abrirPainel, criarBotao, texto } from './desenho';
import { PALETA } from './paleta';
import { CHAVE_DO_USO } from './uso';

const CHAVE = 'trucatro.boasvindas.v1';

/** Nunca jogou neste aparelho e ainda não respondeu. Chame antes de a tela inicial salvar algo. */
export function primeiraVisita(): boolean {
  try {
    let estado = localStorage.getItem(CHAVE);
    if (!estado) {
      estado = Object.keys(localStorage).some((k) => k.startsWith('trucatro.') && k !== CHAVE_DO_USO) ? 'vista' : 'pendente';
      localStorage.setItem(CHAVE, estado);
    }
    return estado === 'pendente';
  } catch {
    // Sem armazenamento a pergunta voltaria toda vez: melhor não fazer.
    return false;
  }
}

export function marcarBoasVindasVista(): void {
  try {
    localStorage.setItem(CHAVE, 'vista');
  } catch {
    // segue sem guardar
  }
}

/** Quem escolhe uma aula só conta como respondido quando ela abre: quem chama `aprender` marca. */
export function mostrarBoasVindas(cena: Phaser.Scene, aprender: (curso: 'truco' | 'corrida') => void): void {
  const { cont, topo } = abrirPainel(cena, 520);
  const meio = LARGURA / 2;
  cont.add([
    texto(cena, meio, topo + 70, 'Chega mais!', 48, PALETA.tinta, { fontStyle: 'bold' }),
    texto(cena, meio, topo + 140, 'Você já sabe jogar truco gaudério?', 30, PALETA.cinza),
  ]);
  const botao = (i: number, rotulo: string, cor: number, acao: () => void) =>
    cont.add(
      criarBotao(cena, meio, topo + 232 + i * 100, 540, 80, rotulo, cor, () => {
        cont.destroy();
        acao();
      }),
    );
  botao(0, 'Ainda não: me ensina', CORES.principal, () => aprender('truco'));
  botao(1, 'Sei truco: e a corrida?', CORES.apoio, () => aprender('corrida'));
  botao(2, 'Já sei, quero jogar', CORES.neutro, marcarBoasVindasVista);
}
