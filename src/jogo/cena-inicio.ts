import Phaser from 'phaser';
import { Corrida, type MesaSolo } from '../regras';
import { TORRE } from '../ia/torre';
import { CORES, FONTE, PAISAGEM, aoGirar, cabecalho, criarBotao, desenharFolha, encaixarRotulo, texto } from './desenho';
import { carregarFundos, fundoFixo } from './cenario';
import { comecarCarga, quandoPronto } from './carga';
import { marcarBoasVindasVista, mostrarBoasVindas, primeiraVisita } from './boas-vindas';
import { carregarCorrida, carregarDupla, salvarCorrida } from './salvar';
import { mostrarComoJogar, mostrarConfiguracoes } from './menu';
import { mostrarOrdemDasCartas } from './paineis';
import { temConvite } from './cena-sala-dupla';
import { conviteDasEquipes } from './sessao-equipes';
import { codigoDoConvite } from './sessao-online';
import { nomesDoAdversario } from './textos';
import { mostrarMinhasCorridas, registrarCorrida } from './registro';
import { PALETA } from './paleta';
import { codigoDoDesafio } from './cena-rapida';
import { esperaAtual } from './espera';
import { mostrarRecados } from './recado';
import { corDaLetra, placa } from './gravura';
import { criarRetrato, mostrarPerfil } from './cena-versus';
import { carregarEquipes, carregarPerfil, carregarSala, carregarSubida } from './salvar-versus';
import { atalho } from './teclado';
import { config } from './configuracoes';
import { abrirTrilha, opcoesDaTrilha } from './salvar-trilha';
import { escolherSaida, mostrarTrilha } from './trilha';

/** "Pago 3, no Bolicho · 12 pila". */
function ondeParou(c: Corrida, mesa: MesaSolo | null): string {
  const onde =
    c.fase === 'bolicho' || c.fase === 'recompensa'
      ? 'no Bolicho'
      : c.fase === 'prenda'
        ? 'escolhendo a prenda'
        : `${mesa ? 'no meio da mesa' : 'mesa'} ${nomesDoAdversario(c).do}`;
  return `Pago ${c.pago}, ${onde} · ${c.pila} pila`;
}

export class CenaInicio extends Phaser.Scene {
  constructor() {
    super('inicio');
  }

  /** Só o que a tela inicial mostra: o resto vem por trás (`carga.ts`). */
  preload() {
    const barra = document.querySelector<HTMLElement>('#abertura i');
    if (barra) {
      barra.style.animation = 'none';
      this.load.on('progress', (v: number) => (barra.style.width = `${Math.round(v * 100)}%`));
    }
    for (const id of ['lobisomem', carregarPerfil().retrato]) this.load.image(`retrato-${id}`, `retratos/${id}.webp`);
    carregarFundos(this, ['capa']);
  }

  create() {
    document.getElementById('abertura')?.remove();
    const novato = primeiraVisita();
    comecarCarga(this);
    // Chegou pelo link de um convite: vai direto para a sala, assim que a arte chegar.
    if (temConvite()) {
      quandoPronto(this, () => this.scene.start('sala-dupla'), false);
      return;
    }
    const convite = codigoDoConvite();
    if (convite) {
      this.entrarNoConvite('sala', { convite });
      return;
    }
    const equipes = conviteDasEquipes();
    if (equipes) {
      this.entrarNoConvite('sala-equipes', { n: equipes.n, convite: equipes.codigo });
      return;
    }
    const desafio = codigoDoDesafio();
    if (desafio) {
      this.entrarNoConvite('rapida', { codigo: desafio });
      return;
    }
    // Voltar para cá é desistir da fila.
    esperaAtual()?.parar();
    aoGirar(this, () => this.scene.restart());
    // A capa já traz o nome do jogo e as assombrações: em pé, as folhas ficam embaixo;
    // deitada, à direita da gravura.
    fundoFixo(this, 'capa');
    const save = carregarCorrida();
    const salva = save?.corrida ?? null;
    abrirTrilha(salva);
    this.desenharFolhas(salva, save?.mesa ?? null);
    if (novato)
      mostrarBoasVindas(this, (curso) =>
        this.depois(() => {
          marcarBoasVindasVista();
          this.scene.start('aulas', { curso });
        }),
      );
  }

  /** O convite só sai do endereço quando a sala vai abrir: recarregar durante a barra não o perde. */
  private entrarNoConvite(cena: string, dados: object) {
    quandoPronto(
      this,
      () => {
        history.replaceState(null, '', location.pathname);
        this.scene.start(cena, dados);
      },
      false,
    );
  }

  /** Uma folha para cada jogo, a corrida e o truco normal, e as ajudas numa barra embaixo. */
  private desenharFolhas(salva: Corrida | null, mesa: MesaSolo | null) {
    const D = PAISAGEM;
    const x = D ? 664 : 36;
    const larg = D ? 590 : 648;
    // Deitada sobra altura: tudo cresce um pouco para baixo.
    const f = D ? 1.18 : 1;
    const dentro = larg - 32;
    const metade = dentro / 2 - 5;
    const direita = x + 16 + metade + 10;

    let y = D ? 54 : 792;
    this.folha(x, y, larg, 236 * f, f, 'Corrida assombrada', 'Oito pagos, com amuletos e chefes', () => this.depois(() => this.scene.start('aulas', { curso: 'corrida' })), true);
    criarRetrato(this, 'lobisomem', x + 49, y + 46 * f, 28);
    const y1 = y + 88 * f;
    const a1 = 70 * f;
    if (salva) {
      this.botaoExplicado(x + 16, y1, dentro * 0.68, a1, 'Continuar sozinho', ondeParou(salva, mesa), CORES.principal, () => this.depois(() => this.continuar(salva, mesa)), ['enter']);
      const xn = x + 26 + dentro * 0.7;
      criarBotao(this, (xn + x + 16 + dentro) / 2, y1 + a1 / 2, x + 16 + dentro - xn, a1, 'Nova', CORES.neutro, () => this.depois(() => this.novaCorrida(salva)), ['n']);
    } else this.botaoExplicado(x + 16, y1, dentro, a1, 'Sozinho', 'Você contra a máquina', CORES.principal, () => this.depois(() => this.novaCorrida(null)), ['enter']);
    for (const [pessoas, nome, frase, tecla, xb] of [
      [2, 'Em dupla', 'Você e 1 amigo, juntos', 'd', x + 16],
      [3, 'Em trio', 'Você e 2 amigos, juntos', 't', direita],
    ] as const) {
      const guardada = carregarDupla(pessoas);
      const estado = guardada ? `Continuar no pago ${guardada.dados.jogadores[0].corrida.pago}` : frase;
      this.botaoExplicado(xb, y1 + a1 + 11, metade, 56 * f, nome, estado, CORES.apoio, () => this.depois(() => this.scene.start('sala-dupla', { pessoas })), [tecla]);
    }

    y += 236 * f + 18;
    this.folha(x, y, larg, 158 * f, f, 'Truco normal', 'Até 12 tentos, sem amuletos', () => this.depois(() => this.scene.start('aulas', { curso: 'truco' })));
    this.retratoDoJogador(x + 49, y + 46 * f);
    const subida = carregarSubida();
    const torre = subida.campeao ? 'Torre vencida!' : subida.andar || subida.luta || subida.totalQuedas ? `Torre: andar ${subida.andar + 1} de ${TORRE.length}` : `Torre de ${TORRE.length} adversários`;
    const sala = carregarSala() ?? carregarEquipes();
    const terco = (dentro - 20) / 3;
    const botao = (i: number, nome: string, frase: string, cor: number, cena: string, tecla: string) =>
      this.botaoExplicado(x + 16 + i * (terco + 10), y + 86 * f, terco, 58 * f, nome, frase, cor, () => this.depois(() => this.scene.start(cena)), [tecla]);
    botao(0, 'Partida rápida', 'Online, valendo elo', CORES.principal, 'rapida', 'r');
    botao(1, 'Contra a máquina', torre, CORES.apoio, 'torre', 'm');
    botao(2, 'Contra amigos', sala ? `Sala ${sala.codigo} em aberto` : '1x1, 2x2 ou 3x3', CORES.apoio, 'amigos', 'a');

    y += 158 * f + 20;
    const ajudas: [string, () => void][] = [
      ['A trilha', () => this.depois(() => mostrarTrilha(this))],
      ['Minhas\ncorridas', () => this.depois(() => mostrarMinhasCorridas(this, () => {}))],
      ['Lista de\ncartas', () => this.depois(() => mostrarOrdemDasCartas(this, [], [], () => {}))],
      ['Como\njogar', () => this.depois(() => mostrarComoJogar(this, () => {}))],
      ['Bugs e\nideias', () => mostrarRecados(this)],
      ['Ajustes', () => this.depois(() => mostrarConfiguracoes(this, () => {}))],
    ];
    const passo = (larg + 10) / ajudas.length;
    const alt = D ? 60 : 50;
    ajudas.forEach(([rotulo, aoTocar], i) => {
      const b = criarBotao(this, x + passo * i + (passo - 10) / 2, y + alt / 2, passo - 10, alt, '', CORES.tintaClara, aoTocar);
      b.add(texto(this, 0, 0, rotulo, 19, PALETA.papel, { align: 'center', lineSpacing: -4 }));
    });
  }

  /** Pequena placa com um rótulo ao lado do título, como o "beta" da Corrida assombrada. */
  private selo(x: number, y: number, rotulo: string) {
    const larg = rotulo.length * 11 + 18;
    const alt = 26;
    placa(this.add.graphics(), CORES.apoio, x, y - alt / 2, larg, alt, 3);
    texto(this, x + larg / 2, y, rotulo, 18, corDaLetra(CORES.apoio)).setOrigin(0.5);
  }

  /** Folha de um dos jogos: nome, o que ele é e o botão de aprender. */
  private folha(x: number, y: number, larg: number, alt: number, f: number, nome: string, frase: string, aprender: () => void, beta = false) {
    desenharFolha(this.add.graphics(), x, y, larg, alt);
    const titulo = cabecalho(this, x + 92, y + 32 * f, nome, 36, PALETA.tinta).setOrigin(0, 0.5);
    if (beta) {
      // Ao lado do título quando cabe antes do botão Aprender (em pé); deitada, carimbado na borda de cima.
      const ao = titulo.x + titulo.displayWidth + 12;
      const cabe = ao + 'beta'.length * 11 + 18 <= x + larg - 160;
      if (cabe) this.selo(ao, y + 32 * f, 'beta');
      else this.selo(x + 92, y, 'beta');
    }
    const t = texto(this, x + 92, y + 63 * f, frase, 21, PALETA.cinza).setOrigin(0, 0.5);
    encaixarRotulo(t, larg - 250, 40);
    criarBotao(this, x + larg - 85, y + 44 * f, 130, 50, 'Aprender', CORES.neutro, aprender);
  }

  /** Botão com o nome do modo e, embaixo, uma linha que explica ou diz onde você parou. */
  private botaoExplicado(x: number, y: number, larg: number, alt: number, nome: string, frase: string, cor: number, aoTocar: () => void, teclas: string[]) {
    const b = criarBotao(this, x + larg / 2, y + alt / 2, larg, alt, '', cor, aoTocar, teclas);
    const letra = corDaLetra(cor);
    const n = texto(this, 0, -alt * 0.18, nome, cor === CORES.principal ? 26 : 22, letra, { fontStyle: 'bold' });
    const t = texto(this, 0, alt * 0.21, frase, 18, letra);
    for (const linha of [n, t]) encaixarRotulo(linha, larg - 24, alt * 0.55);
    b.add([n, t]);
  }

  /** O retrato com que você joga o truco normal: tocar nele troca nome e imagem. */
  private retratoDoJogador(x: number, y: number) {
    const r = criarRetrato(this, carregarPerfil().retrato, x, y, 28);
    r.add([this.add.rectangle(0, 21, 60, 20, CORES.tinta), this.add.text(0, 21, 'Trocar', { fontFamily: FONTE, fontStyle: '800', fontSize: '15px', color: PALETA.papel, resolution: 3 }).setOrigin(0.5)]);
    r.setSize(72, 72).setInteractive({ useHandCursor: true });
    const trocar = () => this.depois(() => mostrarPerfil(this, () => this.scene.restart()));
    r.on('pointerup', trocar);
    atalho(r, ['p'], trocar);
  }

  /** Quase tudo aqui precisa da arte que ainda pode estar chegando. */
  private depois(acao: () => void) {
    quandoPronto(this, acao);
  }

  private novaCorrida(salva: Corrida | null) {
    escolherSaida(this, salva ? 'Começar outra abandona a corrida salva.' : '', (baralho, geada) => {
      // Começar outra por cima da salva conta como abandonar a antiga.
      if (salva) registrarCorrida(salva, 'abandonada');
      const c = new Corrida(Math.random, baralho, { ...opcoesDaTrilha(geada), contaNova: config.ferramentasDeTeste && config.contaNova, doisMontes: config.ferramentasDeTeste && config.doisMontes });
      salvarCorrida(c);
      this.scene.start('caminho', { corrida: c });
    });
  }

  private continuar(c: Corrida, mesa: MesaSolo | null) {
    if (mesa) this.scene.start('mesa', { corrida: c, retomar: mesa });
    else if (c.fase === 'bolicho') this.scene.start('bolicho', { corrida: c });
    else if (c.fase === 'recompensa') {
      c.irAoBolicho();
      salvarCorrida(c);
      this.scene.start('bolicho', { corrida: c });
    } else this.scene.start('caminho', { corrida: c });
  }
}
