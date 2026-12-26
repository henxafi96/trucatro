import type Phaser from 'phaser';
import type { MotivoFechada } from '../rede/sala';
import { Sala } from '../rede/sala';
import { type AvisoDupla, type MsgDupla, SessaoDupla } from '../rede/sessao-dupla';
import type { DadosDupla } from '../regras';
import { CORES, LARGURA, abrirPainel, cabecalho, criarBotao, texto } from './desenho';
import type { ItemMenu } from './menu';
import { aoSalvarEmDupla, salvarDupla } from './salvar';
import { PALETA } from './paleta';

/** A dupla deste aparelho: a sala (ligação) e a sessão (corrida). Uma por vez. */
export interface DuplaAberta {
  sessao: SessaoDupla;
  sala: Sala<MsgDupla>;
  /** Por que a sala fechou de vez, se fechou. */
  motivo: MotivoFechada | null;
}

let aberta: DuplaAberta | null = null;
export const duplaAberta = (): DuplaAberta | null => aberta;

export function abrirDupla(o: { anfitriao: boolean; codigo?: string; dados?: DadosDupla }): DuplaAberta {
  fecharDupla();
  const guardar = (dados: DadosDupla | null) => salvarDupla(dados && { codigo: sala.codigo, anfitriao: o.anfitriao, dados });
  const sessao = new SessaoDupla(o.anfitriao ? 0 : 2, guardar);
  if (o.dados) sessao.retomar(o.dados);
  const sala: Sala<MsgDupla> = new Sala<MsgDupla>({
    modo: 'dupla',
    anfitriao: o.anfitriao,
    codigo: o.codigo,
    voltando: !!o.dados,
    aoReceber: (m) => sessao.receber(m),
    aoMudar: (_estado, motivo) => {
      nova.motivo = motivo ?? null;
      sessao.ligacaoMudou();
    },
  });
  sessao.canal = sala;
  const nova: DuplaAberta = { sessao, sala, motivo: null };
  aberta = nova;
  aoSalvarEmDupla(() => sessao.mudeiMinhaCorrida());
  return nova;
}

/** Sai da sala. A corrida continua salva para os dois voltarem depois. */
export function fecharDupla(): void {
  if (!aberta) return;
  aberta.sessao.aoAvisar = () => {};
  aberta.sala.fechar();
  aberta = null;
}

/** Tela em que a dupla está agora. */
function telaDaDupla(s: SessaoDupla): string {
  if (!s.dupla) return 'sala-dupla';
  if (s.dupla.mesa) return 'mesa-dupla';
  const { fase } = s.corrida;
  return fase === 'bolicho' || fase === 'recompensa' ? 'bolicho' : 'caminho';
}

export function irParaATelaDaDupla(cena: Phaser.Scene): void {
  if (!aberta) {
    cena.scene.start('inicio');
    return;
  }
  const { sessao } = aberta;
  if (sessao.dupla && !sessao.dupla.mesa && sessao.corrida.fase === 'recompensa') {
    sessao.corrida.irAoBolicho();
    sessao.mudeiMinhaCorrida();
  }
  cena.scene.start(telaDaDupla(sessao), sessao.dupla ? { corrida: sessao.corrida } : {});
}

/**
 * Liga uma tela à dupla: cuida do que é igual em todas (trocar de tela quando a corrida muda,
 * parceiro que saiu) e repassa o resto a `aoAvisar`.
 */
export function acompanharDupla(cena: Phaser.Scene, aoAvisar: (a: AvisoDupla) => void): SessaoDupla | null {
  const minha = aberta;
  if (!minha) return null;
  const { sessao, sala } = minha;
  let saiu = false;
  const avisar = (a: AvisoDupla) => {
    if (saiu) return;
    if (a.t === 'refazer') return irParaATelaDaDupla(cena);
    if (a.t === 'versao') {
      saiu = true;
      return mostrarSaida(cena, 'Versões diferentes', 'Os dois aparelhos estão com versões diferentes do jogo. Fechem o jogo, abram de novo e continuem a corrida.');
    }
    if (sala.estado === 'fechada' && sessao.dupla && !sessao.dupla.fim) {
      saiu = true;
      const texto =
        minha.motivo === 'saiu'
          ? 'Seu parceiro saiu da sala. A corrida ficou salva: para seguir, os dois tocam em "Em dupla" e depois em "Continuar".'
          : 'A ligação com a sala se perdeu. A corrida ficou salva: para seguir, os dois tocam em "Em dupla" e depois em "Continuar".';
      return mostrarSaida(cena, 'Sala fechada', texto);
    }
    aoAvisar(a);
  };
  sessao.aoAvisar = avisar;
  cena.events.once('shutdown', () => {
    if (sessao.aoAvisar === avisar) sessao.aoAvisar = () => {};
  });
  return sessao;
}

function mostrarSaida(cena: Phaser.Scene, titulo: string, msg: string) {
  const { cont, topo } = abrirPainel(cena, 460);
  cont.setDepth(300);
  cont.add(cabecalho(cena, LARGURA / 2, topo + 76, titulo, 42, PALETA.tinta));
  cont.add(texto(cena, LARGURA / 2, topo + 210, msg, 25, PALETA.tinta, { align: 'center', wordWrap: { width: 540 } }));
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + 370, 300, 84, 'Voltar ao início', CORES.neutro, () => {
      fecharDupla();
      cena.scene.start('inicio');
    }),
  );
}

/** O que o parceiro está fazendo agora, em poucas palavras. */
export function situacaoDoParceiro(s: SessaoDupla): string {
  if (!s.ligada) return 'Parceiro sem conexão, esperando ele voltar…';
  const c = s.corridaDoParceiro;
  if (c.fase === 'bolicho' || c.fase === 'recompensa') return 'Seu parceiro está no Bolicho';
  if (c.fase === 'prenda') return 'Seu parceiro está escolhendo a prenda';
  if (s.querDoParceiro === 'sentar') return 'Seu parceiro quer sentar à mesa';
  if (s.querDoParceiro === 'pular') return 'Seu parceiro quer pular a mesa';
  return 'Seu parceiro está no caminho';
}

/** Item de menu que, em dupla, entra no lugar de "Abandonar corrida". */
export function itemSairDaDupla(cena: Phaser.Scene): ItemMenu {
  return {
    rotulo: 'Sair da sala (a corrida fica salva)',
    discreto: true,
    acao: () => {
      fecharDupla();
      cena.scene.start('inicio');
    },
  };
}
