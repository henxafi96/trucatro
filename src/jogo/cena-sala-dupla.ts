import Phaser from 'phaser';
import type { MotivoFechada } from '../rede/sala';
import { DIGITOS_DO_CODIGO } from '../rede/sala';
import { BARALHOS } from '../regras';
import { fundoFixo } from './cenario';
import { CORES, LARG_FUNDO, LETRA_MIN, PAISAGEM, TELA_A, TELA_L, aoGirar, cabecalho, carregarArteDasCartas, carregarIconesDosItens, carregarRetratos, criarBotao, desenharQuadro, desenharFolha, texto } from './desenho';
import { abrirDupla, acompanharDupla, duplaAberta, fecharDupla, irParaATelaDaDupla, nomeDoParceiro, quemCaiu } from './dupla';
import { avisar, mostrarEscolhaDoBaralho } from './paineis';
import { type DuplaSalva, carregarDupla, lugarNaDupla } from './salvar';
import { PALETA } from './paleta';

const MOTIVO: Record<MotivoFechada, string> = {
  nao_existe: 'Não achei essa sala. Confira o código com quem criou.',
  cheia: 'Essa sala já está completa.',
  sem_servidor: 'Não consegui falar com o servidor das salas. Confira a internet e tente de novo.',
  saiu: 'Um parceiro saiu da sala.',
};

/** Convite no endereço do jogo: `?dupla=1234` ou `?trio=1234` já entra na sala. Vale uma vez só. */
const CONVITE = { 2: 'dupla', 3: 'trio' } as const;
function convite(): { pessoas: 2 | 3; codigo: string } | null {
  const url = new URL(location.href);
  for (const pessoas of [2, 3] as const) {
    const codigo = url.searchParams.get(CONVITE[pessoas]);
    if (codigo === null) continue;
    url.searchParams.delete(CONVITE[pessoas]);
    history.replaceState(null, '', url);
    return /^\d+$/.test(codigo) && codigo.length === DIGITOS_DO_CODIGO ? { pessoas, codigo } : null;
  }
  return null;
}
export const temConvite = () => {
  const busca = new URLSearchParams(location.search);
  return Object.values(CONVITE).some((c) => busca.has(c));
};

/** Montar a dupla ou o trio: criar a sala, entrar com o código e escolher cada um o seu baralho. */
export class CenaSalaDupla extends Phaser.Scene {
  private pessoas: 2 | 3 = 2;
  private digitando: string | null = null;
  private camada!: Phaser.GameObjects.Container;
  /** O painel dos baralhos está aberto por cima. */
  private escolhendo = false;

  constructor() {
    super('sala-dupla');
  }

  init(dados: { pessoas?: 2 | 3 }) {
    this.pessoas = duplaAberta()?.sessao.pessoas ?? dados?.pessoas ?? this.pessoas;
    this.digitando = null;
    this.escolhendo = false;
  }

  preload() {
    // Quem chega pelo convite não passa pela tela inicial.
    if (!this.textures.exists('carta-ouros-1-g')) carregarArteDasCartas(this);
    if (!this.textures.exists('item-benzedura')) carregarIconesDosItens(this);
    if (!this.textures.exists('retrato-peao')) carregarRetratos(this);
  }

  create() {
    aoGirar(this, () => {
      // O painel dos baralhos é montado para uma posição da tela: a cena recomeça.
      if (this.escolhendo) this.scene.restart();
      else {
        this.fundo();
        this.desenhar();
      }
    });
    this.fundo();
    this.camada = this.add.container(0, 0);
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => this.tecla(e.key));
    const c = convite();
    if (c) {
      this.pessoas = c.pessoas;
      abrirDupla({ pessoas: c.pessoas, anfitriao: false, codigo: c.codigo });
    }
    this.ligar();
    this.desenhar();
  }

  private fundo() {
    fundoFixo(this, 'campo').setDepth(-10);
  }

  private ligar() {
    acompanharDupla(this, () => this.desenhar());
  }

  private abrir(o: Omit<Parameters<typeof abrirDupla>[0], 'pessoas'>) {
    this.digitando = null;
    abrirDupla({ ...o, pessoas: this.pessoas });
    this.ligar();
    this.desenhar();
  }

  private voltar() {
    if (this.digitando !== null) {
      this.digitando = null;
      return this.desenhar();
    }
    if (duplaAberta()) {
      fecharDupla();
      return this.desenhar();
    }
    this.scene.start('inicio');
  }

  // ---------- Desenho ----------

  /** Folha no meio da tela, com título. Devolve o centro e o topo. */
  private quadro(alt: number, titulo: string) {
    this.camada.removeAll(true);
    const cx = TELA_L / 2;
    const topo = (TELA_A - alt) / 2;
    const g = this.add.graphics();
    desenharFolha(g, cx - 320, topo, 640, alt);
    this.camada.add([g, cabecalho(this, cx, topo + 66, titulo, 44, PALETA.tinta)]);
    return { cx, topo };
  }
  private linha(x: number, y: number, msg: string, tamanho = 24, cor: string = PALETA.cinza) {
    const t = texto(this, x, y, msg, tamanho, cor, { align: 'center', wordWrap: { width: 540 } });
    this.camada.add(t);
    return t;
  }
  private botao(x: number, y: number, larg: number, rotulo: string, cor: number, acao: () => void, alt = 80) {
    this.camada.add(criarBotao(this, x, y, larg, alt, rotulo, cor, acao));
  }

  private desenhar() {
    const d = duplaAberta();
    if (this.escolhendo) {
      if (d?.sala.estado !== 'fechada') return;
      return void this.scene.restart();
    }
    if (this.digitando !== null) return this.telaDoCodigo(this.digitando);
    if (!d) return this.telaInicial();
    const { sala, sessao } = d;
    // Todos voltaram: a corrida segue de onde parou.
    if (sala.estado === 'ligada' && sessao.dupla && !sessao.dupla.fim) return irParaATelaDaDupla(this);
    if (sala.estado === 'fechada') {
      const motivo = d.motivo ?? 'saiu';
      fecharDupla();
      this.telaInicial(MOTIVO[motivo]);
    } else if (sala.estado === 'ligada' || sessao.meuBaralho || (sala.estado === 'caiu' && !sessao.dupla)) this.telaDosBaralhos();
    else if (sala.estado === 'esperando' && !sala.anfitriao) this.telaDeEsperaDoConvidado(sala.codigo);
    else if (sala.estado === 'esperando') this.telaDeEspera(sala.codigo, sala.presentes?.length ?? 1);
    else if (sessao.dupla) this.telaDeVolta(sala.codigo);
    else this.telaAbrindo(sala.anfitriao);
  }

  private get trio(): boolean {
    return this.pessoas === 3;
  }

  private telaInicial(erro = '') {
    const salva = carregarDupla(this.pessoas);
    const { cx, topo } = this.quadro(salva ? 690 : 600, this.trio ? 'Jogar em trio' : 'Jogar em dupla');
    let y = topo + 150;
    this.linha(
      cx,
      y,
      this.trio
        ? 'Você e dois amigos, cada um no seu celular, contra três da casa. Na testa, cada um enfrenta quem está na sua frente.'
        : 'Você e um amigo, cada um no seu celular, contra dois da casa. Cada um monta a sua build e a Glória dos dois soma.',
    );
    y += 80;
    if (erro) this.linha(cx, y, erro, 22, PALETA.coloradoEscuro);
    y += 70;
    if (salva) {
      const c = salva.dados.jogadores[lugarNaDupla(salva) / 2]!.corrida;
      this.botao(cx, y, 440, `Continuar (pago ${c.pago})`, CORES.principal, () => this.continuar(salva));
      y += 98;
    }
    this.botao(cx, y, 440, 'Criar sala', salva ? CORES.neutro : CORES.principal, () => this.abrir({ anfitriao: true }));
    this.botao(cx, y + 98, 440, 'Entrar com código', CORES.neutro, () => {
      this.digitando = '';
      this.desenhar();
    });
    this.botao(cx, y + (PAISAGEM ? 186 : 202), 240, 'Voltar', CORES.neutro, () => this.voltar(), PAISAGEM ? 60 : 80);
  }

  private continuar(s: DuplaSalva) {
    this.abrir({ anfitriao: s.anfitriao, lugar: lugarNaDupla(s), codigo: s.codigo, aparelhos: s.aparelhos, dados: s.dados });
  }

  private telaAbrindo(anfitriao: boolean) {
    const { cx, topo } = this.quadro(420, anfitriao ? 'Criando a sala' : 'Entrando na sala');
    this.linha(cx, topo + 190, 'Só um instante…', 28);
    this.botao(cx, topo + 320, 240, 'Cancelar', CORES.neutro, () => this.voltar());
  }

  /** No trio, quem entrou primeiro espera o terceiro. */
  private telaDeEsperaDoConvidado(codigo: string) {
    const { cx, topo } = this.quadro(480, 'Você está na sala');
    this.linha(cx, topo + 200, 'Falta mais um parceiro entrar. Deixe o jogo aberto enquanto espera.');
    this.linha(cx, topo + 290, `Sala ${codigo}`, PAISAGEM ? 20 : LETRA_MIN, PALETA.cinza);
    this.botao(cx, topo + 380, 240, 'Sair da sala', CORES.neutro, () => this.voltar());
  }

  private telaDeEspera(codigo: string, presentes: number) {
    const { cx, topo } = this.quadro(640, 'Sala criada');
    this.linha(cx, topo + 140, !this.trio ? 'Mande este código para o seu parceiro:' : presentes === 1 ? 'Mande este código para os seus dois parceiros:' : 'Um parceiro já entrou. Falta mais um:');
    this.camada.add(cabecalho(this, cx, topo + 250, codigo.split('').join(' '), 110, PALETA.tinta));
    this.linha(cx, topo + 350, `${this.trio ? 'Eles tocam em "Em trio"' : 'Ele toca em "Em dupla"'} e depois em "Entrar com código". Deixe o jogo aberto enquanto espera.`, 22);
    this.botao(cx, topo + 450, 440, 'Mandar convite', CORES.principal, () => void this.convidar(codigo));
    this.botao(cx, topo + 555, 240, 'Cancelar', CORES.neutro, () => this.voltar(), PAISAGEM ? 60 : 80);
  }

  private async convidar(codigo: string) {
    const url = new URL(location.href);
    url.searchParams.set(CONVITE[this.pessoas], codigo);
    const text = `Vamos jogar truco em ${CONVITE[this.pessoas]} no Pago Assombrado? O código da sala é ${codigo}.`;
    try {
      if (navigator.share) return await navigator.share({ text, url: url.href });
      await navigator.clipboard.writeText(`${text} ${url.href}`);
      avisar(this, 'Convite copiado. Agora é só colar na conversa.');
    } catch (e) {
      // Fechar a janela de compartilhar não é erro.
      if ((e as Error).name !== 'AbortError') avisar(this, `Passe o código: ${codigo}`);
    }
  }

  private telaDeVolta(codigo: string) {
    const { cx, topo } = this.quadro(480, this.trio ? 'Esperando os parceiros' : 'Esperando o parceiro');
    this.linha(
      cx,
      topo + 200,
      `${this.trio ? 'Os três precisam abrir o jogo, tocar em "Em trio"' : 'Seu parceiro também precisa abrir o jogo, tocar em "Em dupla"'} e depois em "Continuar". A corrida segue de onde parou.`,
    );
    this.linha(cx, topo + 290, `Sala ${codigo}`, PAISAGEM ? 20 : LETRA_MIN, PALETA.cinza);
    this.botao(cx, topo + 380, 240, 'Cancelar', CORES.neutro, () => this.voltar());
  }

  private telaDoCodigo(codigo: string) {
    const { cx, topo } = this.quadro(700, 'Código da sala');
    for (let i = 0; i < DIGITOS_DO_CODIGO; i++) {
      const x = cx + (i - (DIGITOS_DO_CODIGO - 1) / 2) * 96;
      const g = this.add.graphics();
      desenharQuadro(g, x - 40, topo + 112, 80, 96, i === codigo.length ? CORES.colorado : CORES.tinta);
      this.camada.add(g);
      if (codigo[i]) this.camada.add(cabecalho(this, x, topo + 160, codigo[i]!, 58, PALETA.tinta));
    }
    ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'Voltar', '0', 'Apagar'].forEach((t, i) => {
      const x = cx + ((i % 3) - 1) * 160;
      const y = topo + 275 + Math.floor(i / 3) * 96;
      const numero = /\d/.test(t);
      this.botao(x, y, 148, t, numero ? CORES.neutro : CORES.neutro, () => (t === 'Voltar' ? this.voltar() : this.tecla(numero ? t : 'Backspace')));
    });
  }

  private tecla(t: string) {
    if (this.digitando === null) return;
    if (t === 'Backspace') this.digitando = this.digitando.slice(0, -1);
    else if (/^\d$/.test(t)) this.digitando += t;
    else return;
    if (this.digitando.length === DIGITOS_DO_CODIGO) this.abrir({ anfitriao: false, codigo: this.digitando });
    else this.desenhar();
  }

  private telaDosBaralhos() {
    const { sessao, sala } = duplaAberta()!;
    const { cx, topo } = this.quadro(620, this.trio ? 'Trio formado!' : 'Dupla formada!');
    const meu = sessao.meuBaralho;
    this.linha(cx, topo + 150, `${this.trio ? `Você é o ${nomeDoParceiro(sessao, sessao.lugar)}${meu ? ', com' : '. Escolha o seu baralho.'}` : meu ? 'Você vai com' : 'Escolha o seu baralho.'}${meu ? ` o ${BARALHOS[meu].nome}.` : ''}`, 26);
    // Antes da corrida nada está salvo: o convidado que fechou o jogo volta pelo código, mas o
    // anfitrião que fechou só consegue abrir uma sala nova.
    const quem = this.trio ? quemCaiu(sessao) : 'Seu parceiro perdeu a conexão';
    const comoVolta = sala.anfitriao || sessao.semConexao.length
      ? `Esperando voltar. Quem fechou o jogo entra de novo com o código ${sala.codigo}.`
      : `Esperando voltar. Se ${this.trio ? 'o Jogador 1' : 'ele'} fechou o jogo, vai criar outra sala: saia desta e entre com o código novo.`;
    const parceiro = !sessao.ligada
      ? `${quem}. ${comoVolta}`
      : sessao.lugaresDosParceiros
          .map((l) => {
            const dele = sessao.baralhoDe(l);
            return `${this.trio ? nomeDoParceiro(sessao, l) : 'Seu parceiro'} ${dele ? `escolheu o ${BARALHOS[dele].nome}.` : 'ainda está escolhendo…'}`;
          })
          .join('\n');
    this.linha(cx, topo + 240, parceiro, 24, PALETA.cinza);
    this.botao(cx, topo + 390, 440, meu ? 'Trocar de baralho' : 'Escolher baralho', meu ? CORES.neutro : CORES.principal, () => this.escolher());
    this.botao(cx, topo + 510, 240, 'Sair da sala', CORES.neutro, () => this.voltar(), PAISAGEM ? 60 : 80);
  }

  private escolher() {
    this.escolhendo = true;
    const fechou = () => {
      this.escolhendo = false;
      if (duplaAberta()) this.desenhar();
    };
    mostrarEscolhaDoBaralho(
      this,
      '',
      (id) => {
        this.escolhendo = false;
        duplaAberta()?.sessao.escolherBaralho(id);
      },
      fechou,
    );
  }
}
