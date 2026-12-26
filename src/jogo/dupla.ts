import type Phaser from 'phaser';
import type { EstadoSala, MotivoFechada } from '../rede/sala';
import { Sala } from '../rede/sala';
import { type AparelhosDoTrio, SalaTrio } from '../rede/sala-trio';
import { type AvisoDupla, type MsgDupla, SessaoDupla } from '../rede/sessao-dupla';
import type { AssentoJogador, DadosDupla } from '../regras';
import { CORES, LARGURA, abrirPainel, cabecalho, criarBotao, texto } from './desenho';
import type { ItemMenu } from './menu';
import { aoSalvarEmDupla, salvarDupla } from './salvar';
import { PALETA } from './paleta';

/** O que as telas usam da sala, de dois ou de três. */
export type SalaDaDupla = Pick<Sala<MsgDupla>, 'codigo' | 'estado' | 'anfitriao' | 'fechar'> & {
  /** Só no trio: quem já entrou. */
  presentes?: readonly AssentoJogador[];
  /** Só no anfitrião do trio: de que aparelho é cada lugar. */
  aparelhos?: AparelhosDoTrio;
};

/** A dupla (ou o trio) deste aparelho: a sala (ligação) e a sessão (corrida). Uma por vez. */
export interface DuplaAberta {
  sessao: SessaoDupla;
  sala: SalaDaDupla;
  /** Por que a sala fechou de vez, se fechou. */
  motivo: MotivoFechada | null;
}

let aberta: DuplaAberta | null = null;
export const duplaAberta = (): DuplaAberta | null => aberta;

export function abrirDupla(o: { pessoas: 2 | 3; anfitriao: boolean; lugar?: AssentoJogador; codigo?: string; aparelhos?: AparelhosDoTrio; dados?: DadosDupla }): DuplaAberta {
  fecharDupla();
  const guardar = (dados: DadosDupla | null) =>
    salvarDupla(o.pessoas, dados && { codigo: sala.codigo, anfitriao: o.anfitriao, lugar: sessao.lugar, aparelhos: o.anfitriao && sala instanceof SalaTrio ? sala.aparelhos : undefined, dados });
  const sessao = new SessaoDupla(o.anfitriao ? 0 : (o.lugar ?? 2), guardar, undefined, o.pessoas);
  if (o.dados) sessao.retomar(o.dados);
  const daSala = {
    codigo: o.codigo,
    voltando: !!o.dados,
    aoReceber: (m: MsgDupla, de?: AssentoJogador) => sessao.receber(m, de),
    aoMudar: (_estado: EstadoSala, motivo?: MotivoFechada) => {
      nova.motivo = motivo ?? null;
      sessao.ligacaoMudou();
    },
  };
  const sala: Sala<MsgDupla> | SalaTrio<MsgDupla> =
    o.pessoas === 2
      ? new Sala<MsgDupla>({ ...daSala, aoReceber: (m) => sessao.receber(m), modo: 'dupla', anfitriao: o.anfitriao })
      : new SalaTrio<MsgDupla>({
          ...daSala,
          lugar: o.anfitriao ? 0 : (o.lugar ?? null),
          aparelhos: o.aparelhos,
          abrir: (x) => new Sala(x),
          aoSentar: (lugar) => {
            if (!sessao.dupla) sessao.sentarEm(lugar);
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
  cena.scene.start(telaDaDupla(sessao), sessao.dupla ? { corrida: sessao.corrida } : { pessoas: sessao.pessoas });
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
      return mostrarSaida(cena, 'Versões diferentes', 'Os aparelhos estão com versões diferentes do jogo. Fechem o jogo, abram de novo e continuem a corrida.');
    }
    if (sala.estado === 'fechada' && sessao.dupla && !sessao.dupla.fim) {
      saiu = true;
      const trio = sessao.pessoas === 3;
      const oQueHouve = minha.motivo !== 'saiu' ? 'A ligação com a sala se perdeu.' : trio ? 'Um dos parceiros saiu da sala.' : 'Seu parceiro saiu da sala.';
      const texto = `${oQueHouve} A corrida ficou salva: para seguir, ${trio ? 'os três tocam em "Em trio"' : 'os dois tocam em "Em dupla"'} e depois em "Continuar".`;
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

/** Como as telas chamam um parceiro. No trio o número é o mesmo nos três aparelhos. */
export function nomeDoParceiro(s: SessaoDupla, lugar: AssentoJogador): string {
  return s.pessoas === 2 ? 'Parceiro' : `Jogador ${lugar / 2 + 1}`;
}

/** No trio: quem perdeu a conexão, pelo nome quando dá para saber. */
export function quemCaiu(s: SessaoDupla): string {
  const nomes = s.semConexao.map((l) => nomeDoParceiro(s, l));
  return nomes.length ? `${nomes.join(' e ')} sem conexão` : 'Sem conexão com a sala';
}

/** O que os parceiros estão fazendo agora, em poucas palavras. No trio, uma linha para cada um. */
export function situacaoDoParceiro(s: SessaoDupla): string {
  if (!s.ligada) return s.pessoas === 2 ? 'Parceiro sem conexão, esperando ele voltar…' : `${quemCaiu(s)}. Esperando voltar…`;
  return s.lugaresDosParceiros
    .map((l) => {
      const { fase } = s.dupla!.corridaDe(l);
      const quer = s.querDe(l);
      const oQue =
        fase === 'bolicho' || fase === 'recompensa'
          ? 'está no Bolicho'
          : fase === 'prenda'
            ? 'está escolhendo a prenda'
            : quer === 'sentar'
              ? 'quer sentar à mesa'
              : quer === 'pular'
                ? 'quer pular a mesa'
                : 'está no caminho';
      return `${s.pessoas === 2 ? 'Seu parceiro' : nomeDoParceiro(s, l)} ${oQue}`;
    })
    .join('\n');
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
