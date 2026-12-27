import Phaser from 'phaser';
import { DIGITOS_DO_CODIGO, type MotivoFechada } from '../rede/sala';
import { ALVO_DAS_EQUIPES, type Assento, type Roda, equipeDe } from '../regras';
import { criarRetrato, desenharCodigo, desenharTecladoDoCodigo, fundoVersus, mandarConvite, mostrarPerfil } from './cena-versus';
import { CORES, LETRA_MIN, PAISAGEM, TELA_A, TELA_L, aoGirar, cabecalho, criarBotao, desenharFolha, desenharQuadro, entre, texto } from './desenho';
import { contorno } from './gravura';
import { PALETA } from './paleta';
import { carregarEquipes, carregarPerfil, carregarSala, salvarEquipes } from './salvar-versus';
import { SessaoEquipes, linkDasEquipes } from './sessao-equipes';

export const FORMATO = {
  4: { titulo: '2 contra 2', equipe: 'Dupla', nossa: 'da nossa dupla' },
  6: { titulo: '3 contra 3 com testa', equipe: 'Trio', nossa: 'do nosso trio' },
} as const;

/** Truco entre amigos: escolher quantos jogam. */
export class CenaAmigos extends Phaser.Scene {
  constructor() {
    super('amigos');
  }

  create() {
    aoGirar(this, () => this.scene.restart());
    fundoVersus(this, 'Contra amigos', () => this.scene.start('inicio'));
    const D = PAISAGEM;
    texto(this, TELA_L / 2, D ? 112 : 124, 'Cada um no seu celular. Um cria a sala e manda o convite.', D ? 23 : 24, PALETA.papel, { stroke: PALETA.tinta, strokeThickness: 9 });
    const um = carregarSala();
    const equipes = carregarEquipes();
    const aberta = (n: Roda) => (equipes?.n === n ? equipes.codigo : null);
    this.cartao(0, '1 contra 1', 2, 'Dois celulares, cada um por si, até 12 tentos.', um?.codigo ?? null, '1', () => this.scene.start('sala'));
    this.cartao(1, FORMATO[4].titulo, 4, `Quatro celulares, duas duplas, até ${ALVO_DAS_EQUIPES[4]} tentos.`, aberta(4), '2', () => this.scene.start('sala-equipes', { n: 4 }));
    this.cartao(2, FORMATO[6].titulo, 6, `Seis celulares, dois trios, até ${ALVO_DAS_EQUIPES[6]} tentos. Na testa, cada um enfrenta só quem está na sua frente.`, aberta(6), '3', () => this.scene.start('sala-equipes', { n: 6 }));
  }

  private cartao(i: number, titulo: string, pessoas: number, frase: string, aberta: string | null, tecla: string, ir: () => void) {
    const D = PAISAGEM;
    // Em pé, os três cartões dividem a altura que sobra.
    const y0 = entre(170, 196);
    const vao = entre(14, 24);
    const emPe = Math.min(420, Math.floor((TELA_A - y0 - 24 - vao * 2) / 3));
    const [larg, alt] = D ? [386, 470] : [640, emPe];
    const x = D ? 42 + i * 405 : 40;
    const y = D ? 160 : y0 + i * (alt + vao);
    const folga = D ? 0 : (alt - 340) / 3;
    desenharFolha(this.add.graphics(), x, y, larg, alt);
    const cx = x + larg / 2;
    cabecalho(this, cx, y + 48 + folga / 2, titulo, D ? 34 : 38, PALETA.tinta);
    // Um chapéu por pessoa: metade de cada lado.
    const retratos = [carregarPerfil().retrato, 'castelhano', 'comadre', 'tropeiro', 'domador', 'posteiro'].slice(0, pessoas);
    const raio = pessoas === 6 ? 22 : 32;
    const passo = raio * 2 + (pessoas === 6 ? 8 : 12);
    const metade = pessoas / 2;
    const yr = y + (D ? 140 : 116 + folga);
    retratos.forEach((id, k) => criarRetrato(this, id, cx + (k < metade ? -1 : 1) * (28 + raio) + (k < metade ? k - metade + 1 : k - metade) * passo, yr, raio));
    cabecalho(this, cx, yr, '×', 34, PALETA.coloradoEscuro);
    texto(this, cx, y + (D ? 252 : 188 + folga * 1.5), frase, 22, PALETA.tinta, { align: 'center', wordWrap: { width: larg - 50 } });
    if (aberta) texto(this, cx, y + (D ? 330 : 232 + folga * 2), `Sala ${aberta} em aberto`, D ? 19 : LETRA_MIN, PALETA.coloradoEscuro, { fontStyle: 'bold' });
    criarBotao(this, cx, y + alt - 54, 300, D ? 72 : 80, 'Jogar', CORES.principal, ir, [tecla]);
  }
}

const MOTIVO: Record<MotivoFechada, string> = {
  nao_existe: 'Não achei essa sala. Confira o código, e se quem criou escolheu este mesmo modo e está com ela aberta.',
  cheia: 'Essa sala já está completa.',
  sem_servidor: 'Não consegui ligar. Confira a internet e tente de novo.',
  saiu: 'Alguém saiu, e a sala fechou.',
};

/** Reunir a turma do 2x2 ou do 3x3: o código, quem já entrou e quem joga com quem. */
export class CenaSalaEquipes extends Phaser.Scene {
  private n: Roda = 4;
  private sessao: SessaoEquipes | null = null;
  private tela: 'escolha' | 'codigo' | 'perfil' | 'sala' = 'escolha';
  private digitado = '';
  private recado = '';
  private pedido: { anfitriao: boolean; codigo?: string } = { anfitriao: true };
  private pronta = false;
  /** Escolhendo nome e retrato por cima da sala. */
  private mudandoPerfil = false;

  constructor() {
    super('sala-equipes');
  }

  init(dados: { n?: Roda; convite?: string; sessao?: SessaoEquipes }) {
    this.sessao = dados.sessao ?? null;
    this.n = this.sessao?.equipes.n ?? dados.n ?? 4;
    this.tela = this.sessao ? 'sala' : 'escolha';
    this.digitado = '';
    this.recado = '';
    this.pronta = false;
    this.mudandoPerfil = false;
    if (dados.convite) this.apresentar({ anfitriao: false, codigo: dados.convite });
  }

  create() {
    aoGirar(this, () => {
      const mudando = this.mudandoPerfil;
      this.mudandoPerfil = false;
      this.desenhar();
      if (mudando) this.mudarPerfil();
    });
    this.events.once('shutdown', () => {
      this.pronta = false;
      this.fecharCampoDoNome();
    });
    this.pronta = true;
    if (this.sessao) this.ligar(this.sessao);
    this.desenhar();
  }

  /** Quem ainda não tem nome escolhe nome e retrato antes: com quatro ou seis na mesa, eles é que dizem quem é quem. */
  private apresentar(o: { anfitriao: boolean; codigo?: string }) {
    if (carregarPerfil().nome) return this.abrir({ ...o, n: this.n });
    this.pedido = o;
    this.tela = 'perfil';
  }

  private abrir(o: ConstructorParameters<typeof SessaoEquipes>[0]) {
    this.sessao = new SessaoEquipes(o);
    this.tela = 'sala';
    this.recado = '';
    this.ligar(this.sessao);
  }

  private ligar(sessao: SessaoEquipes) {
    const mudou = () => {
      if (this.pronta && sessao.equipes.luta && sessao.ligada) this.scene.start('luta-equipes', { sessao });
      else this.desenhar();
    };
    sessao.ouvir({
      aoTrocarLuta: mudou,
      aoMudar: mudou,
      aoLance() {},
      aoRecado() {},
      aoFala() {},
      aoRecusarBaralho() {},
      aoEstado: (estado, motivo) => {
        if (estado === 'fechada') {
          this.sessao = null;
          this.recado = MOTIVO[motivo ?? 'sem_servidor'];
          this.tela = 'escolha';
          this.mudandoPerfil = false;
          this.fecharCampoDoNome();
          this.desenhar();
        } else mudou();
      },
    });
  }

  private voltar() {
    if (this.tela === 'escolha') return void this.scene.start('amigos');
    // Quem reabriu uma partida e desistiu de esperar ainda pode voltar a ela depois.
    const salva = carregarEquipes();
    this.sessao?.sair();
    if (salva) salvarEquipes(salva);
    this.sessao = null;
    this.tela = 'escolha';
    this.digitado = '';
    this.desenhar();
  }

  // ---------- Desenho ----------

  private desenhar(): void {
    // Uma notícia da sala pode chegar antes de a cena estar pronta; o `create` desenha. E o painel
    // do perfil não some porque alguém entrou.
    if (!this.pronta || this.mudandoPerfil) return;
    this.children.removeAll(true);
    this.tweens.killAll();
    fundoVersus(this, FORMATO[this.n].titulo, () => this.voltar());
    const cx = TELA_L / 2;
    switch (this.tela) {
      case 'perfil':
        return mostrarPerfil(this, () => (this.abrir({ ...this.pedido, n: this.n }), this.desenhar()), this.pedido.anfitriao ? 'Criar sala' : 'Entrar na sala', () => this.desenhar());
      case 'codigo': {
        const topo = PAISAGEM ? 100 : (TELA_A - 600) / 2 + 40;
        desenharFolha(this.add.graphics(), cx - 310, topo, 620, 600);
        return desenharTecladoDoCodigo(this, cx, topo, this.digitado, (codigo) => {
          this.digitado = codigo;
          if (codigo.length === DIGITOS_DO_CODIGO) this.apresentar({ anfitriao: false, codigo });
          this.desenhar();
        });
      }
      case 'escolha':
        return this.desenharEscolha(cx);
      case 'sala': {
        const { equipes } = this.sessao!;
        // O anfitrião vê a sala logo; o convidado, depois que o anfitrião contou quem está nela.
        if (equipes.luta) return this.desenharVolta(cx);
        if (this.sessao!.anfitriao || equipes.estado.perfis.some((p) => p)) return this.desenharSala();
        return this.desenharEntrando(cx);
      }
    }
  }

  private desenharEscolha(cx: number) {
    const achada = carregarEquipes();
    const salva = achada?.n === this.n ? achada : null;
    const topo = PAISAGEM ? 110 : (TELA_A - (salva ? 560 : 460)) / 2;
    desenharFolha(this.add.graphics(), cx - 310, topo, 620, salva ? 560 : 460);
    const aviso = this.recado || (this.n === 4 ? 'Quatro pessoas, cada uma no seu celular. Um cria a sala e manda o convite para os outros três.' : 'Seis pessoas, cada uma no seu celular. Um cria a sala e manda o convite para os outros cinco.');
    texto(this, cx, topo + 76, aviso, 23, this.recado ? PALETA.coloradoEscuro : PALETA.tinta, { fontStyle: this.recado ? 'bold' : 'normal', align: 'center', wordWrap: { width: 540 } });
    let y = topo + 196;
    if (salva) {
      criarBotao(this, cx, y, 440, 84, `Voltar para a sala ${salva.codigo}`, CORES.principal, () => {
        this.abrir({ n: this.n, anfitriao: salva.anfitriao, salva });
        this.desenhar();
      }, ['v']);
      texto(this, cx, y + 60, 'A luta segue de onde parou. Os outros também precisam voltar.', PAISAGEM ? 19 : LETRA_MIN, PALETA.cinza);
      y += 130;
    }
    criarBotao(this, cx, y, 440, 84, 'Criar sala', salva ? CORES.neutro : CORES.principal, () => {
      this.apresentar({ anfitriao: true });
      this.desenhar();
    }, ['c']);
    criarBotao(this, cx, y + 110, 440, 84, 'Entrar com código', CORES.neutro, () => {
      this.tela = 'codigo';
      this.digitado = '';
      this.recado = '';
      this.desenhar();
    }, ['e']);
  }

  private desenharEntrando(cx: number) {
    const topo = PAISAGEM ? 130 : (TELA_A - 440) / 2;
    desenharFolha(this.add.graphics(), cx - 310, topo, 620, 440);
    desenharCodigo(this, cx, topo + 120, this.sessao!.sala.codigo);
    this.piscando(cx, topo + 236, 'Entrando na sala...');
    criarBotao(this, cx, topo + 345, 240, PAISAGEM ? 70 : 80, 'Cancelar', CORES.neutro, () => this.voltar());
  }

  /** A luta já começou e falta gente: espera todos voltarem. */
  private desenharVolta(cx: number) {
    const { equipes, sala, ausentes } = this.sessao!;
    const topo = PAISAGEM ? 130 : (TELA_A - 500) / 2;
    desenharFolha(this.add.graphics(), cx - 310, topo, 620, 500);
    desenharCodigo(this, cx, topo + 120, sala.codigo);
    const nomes = ausentes.map((a) => equipes.perfilDe(a)?.nome).filter(Boolean);
    this.piscando(cx, topo + 226, 'Esperando todos voltarem para a sala...');
    if (nomes.length) texto(this, cx, topo + 300, `Falta${nomes.length > 1 ? 'm' : ''}: ${nomes.join(', ')}`, 23, PALETA.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 540 } });
    criarBotao(this, cx, topo + 410, 240, PAISAGEM ? 70 : 80, 'Cancelar', CORES.neutro, () => this.voltar());
  }

  private piscando(x: number, y: number, msg: string) {
    const t = texto(this, x, y, msg, 24, PALETA.cinza);
    this.tweens.add({ targets: t, alpha: 0.4, duration: 800, yoyo: true, repeat: -1 });
  }

  /** Quem já entrou, em que equipe, e o código para chamar os outros. */
  private desenharSala() {
    const D = PAISAGEM;
    const { equipes, sala, anfitriao } = this.sessao!;
    const faltam = equipes.estado.perfis.filter((p) => !p).length;
    const aberta = sala.estado !== 'abrindo';

    // O código e os botões.
    const p = D ? { x: 40, y: 104, l: 520, a: 590 } : { x: 40, y: entre(100, 124), l: 640, a: 270 };
    desenharFolha(this.add.graphics(), p.x, p.y, p.l, p.a);
    const cx = p.x + p.l / 2;
    texto(this, cx, p.y + 34, aberta ? 'Código da sala' : 'Abrindo a sala...', 22, PALETA.tinta);
    desenharCodigo(this, cx, p.y + 112, aberta ? sala.codigo : '');
    const convidar = () =>
      void mandarConvite(this, `Bora um truco ${this.n === 4 ? '2x2' : '3x3 com testa'} no Pago Assombrado? Sala ${sala.codigo}`, linkDasEquipes(this.n, sala.codigo), sala.codigo);
    if (aberta) criarBotao(this, cx, p.y + 218, 400, D ? 72 : 80, 'Mandar convite', faltam ? CORES.principal : CORES.neutro, convidar, ['m']);

    // As duas equipes, lado a lado. Na testa, cada linha é um duelo.
    const linhas: [Assento, Assento][] = this.n === 4 ? [[0, 1], [2, 3]] : [[0, 3], [2, 5], [4, 1]];
    // Em pé, na tela comprida, os lugares crescem.
    const altLinha = this.n === 4 ? (D ? 150 : entre(150, 186)) : D ? 128 : entre(128, 160);
    const q = D ? { x: 600, y: 104, l: 640, a: 590 } : { x: 40, y: p.y + 296, l: 640, a: (this.n === 4 ? 170 : 176) + linhas.length * altLinha };
    desenharFolha(this.add.graphics(), q.x, q.y, q.l, q.a);
    [0, 1].forEach((e) => cabecalho(this, q.x + q.l * (0.25 + 0.5 * e), q.y + 42, `${FORMATO[this.n].equipe} ${e + 1}`, 32, PALETA.tinta));
    linhas.forEach((linha, i) => linha.forEach((a) => this.desenharLugar(a, q.x + 18 + (q.l / 2 - 6) * equipeDe(a), q.y + 78 + i * altLinha, q.l / 2 - 30, altLinha - 14)));
    const dica = `Toque num lugar para trocar com quem está nele.${this.n === 6 ? ' Na testa, cada um enfrenta quem está ao lado.' : ' Os parceiros sentam um na frente do outro.'}`;
    texto(this, q.x + q.l / 2, q.y + 78 + linhas.length * altLinha + 34, dica, D ? 20 : LETRA_MIN, PALETA.cinza, { align: 'center', wordWrap: { width: q.l - 60 } });

    // Começar: só quem criou a sala, com todos dentro.
    const situacao = faltam ? `Falta${faltam > 1 ? 'm' : ''} ${faltam} ${faltam > 1 ? 'jogadores' : 'jogador'}` : anfitriao ? 'Todos aqui!' : `Todos aqui! ${this.nomeDoAnfitriao()} vai começar.`;
    // Em pé, os botões ficam no pé da tela.
    const yP = D ? p.y + p.a - 60 : TELA_A - 64;
    const yS = D ? p.y + 300 : yP - 172;
    texto(this, cx, yS, situacao, 24, D ? PALETA.tinta : PALETA.papel, { fontStyle: 'bold', align: 'center', wordWrap: { width: p.l - 40 }, ...(D ? {} : { stroke: PALETA.tinta, strokeThickness: 8 }) });
    if (anfitriao && !faltam) criarBotao(this, cx, yS + 74, 400, 88, 'Começar', CORES.principal, () => equipes.comecar(), ['enter']);
    criarBotao(this, cx, yP, 340, D ? 62 : 80, 'Mudar meu nome', CORES.neutro, () => this.mudarPerfil(), ['n']);
  }

  private nomeDoAnfitriao(): string {
    const { equipes } = this.sessao!;
    return equipes.perfilDe(equipes.lugarDe(0))?.nome ?? 'Quem criou a sala';
  }

  private desenharLugar(a: Assento, x: number, y: number, larg: number, alt: number) {
    const { equipes } = this.sessao!;
    const perfil = equipes.perfilDe(a);
    const meu = a === equipes.meuLugar;
    const g = this.add.graphics();
    desenharQuadro(g, x, y, larg, alt);
    if (meu) contorno(g, 6, CORES.colorado, x, y, larg, alt);
    const cy = y + alt / 2;
    if (perfil) {
      criarRetrato(this, perfil.retrato, x + 56, cy, 38);
      const t = texto(this, x + 110, cy - (meu ? 14 : 0), perfil.nome, 25, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5);
      t.setScale(Math.min(1, (larg - 122) / t.width));
      if (meu) texto(this, x + 110, cy + 18, 'você', PAISAGEM ? 19 : LETRA_MIN, PALETA.coloradoEscuro, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    } else texto(this, x + larg / 2, cy, 'Vago', 23, PALETA.cinza);
    if (meu) return;
    const toque = this.add.rectangle(x + larg / 2, cy, larg, alt, CORES.tinta, 0.001).setInteractive({ useHandCursor: true });
    toque.on('pointerup', () => equipes.trocarCom(a));
  }

  /** A luta pode começar com o campo do nome aberto por cima do jogo. */
  private fecharCampoDoNome() {
    document.getElementById('nome-do-jogador')?.closest('form')?.remove();
    this.input.enabled = true;
  }

  private mudarPerfil() {
    this.mudandoPerfil = true;
    mostrarPerfil(this, () => {
      this.mudandoPerfil = false;
      this.sessao?.equipes.mudarPerfil(carregarPerfil());
      this.desenhar();
    });
  }
}
