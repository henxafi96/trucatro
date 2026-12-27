import Phaser from 'phaser';
import { Corrida, type MesaSolo } from '../regras';
import { TORRE } from '../ia/torre';
import { CORES, FONTE, LETRA_MIN, PAISAGEM, TELA_A, aoGirar, cabecalho, criarBotao, criarBotaoExplicado, desenharFolha, encaixarRotulo, entre, texto } from './desenho';
import { carregarFundos, fundoFixo } from './cenario';
import { comecarCarga, quandoPronto } from './carga';
import { marcarBoasVindasVista, mostrarBoasVindas, primeiraVisita } from './boas-vindas';
import { carregarCorrida, carregarDupla, salvarCorrida } from './salvar';
import { mostrarComoJogar, mostrarConfiguracoes, mostrarListaDeBotoes } from './menu';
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

/** Do mais completo ao mais curto, para o botão estreito da tela em pé. */
function ondeParouCurto(c: Corrida, mesa: MesaSolo | null): string[] {
  const inteiro = ondeParou(c, mesa);
  const curto = inteiro.replace('no meio da mesa', 'mesa').replace('escolhendo a prenda', 'na prenda');
  return [inteiro, curto, curto.split(' · ')[0]!, `Pago ${c.pago}`];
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
    if (PAISAGEM) fundoFixo(this, 'capa');
    else {
      // Em pé ela não cresce com a tela: o nome e a cena ficam no alto, e a tinta segue atrás das folhas.
      this.add.rectangle(0, 0, 720, TELA_A, CORES.tinta).setOrigin(0);
      this.add.image(0, 0, 'fundo-capa-em-pe').setOrigin(0).setDisplaySize(720, 1280);
    }
    const save = carregarCorrida();
    const salva = save?.corrida ?? null;
    abrirTrilha(salva);
    if (PAISAGEM) this.desenharDeitada(salva, save?.mesa ?? null);
    else this.desenharEmPe(salva, save?.mesa ?? null);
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

  /** Em pé: uma folha para cada jogo, empilhadas a partir do pé da tela, e a barra das ajudas embaixo. */
  private desenharEmPe(salva: Corrida | null, mesa: MesaSolo | null) {
    const x = 22;
    const larg = 676;
    const bx = x + 22;
    const dentro = larg - 44;
    const metade = (dentro - 12) / 2;
    // Na tela curta, os vãos e os botões apertam.
    const topo = entre(14, 18);
    const vao = entre(10, 15);
    const grande = entre(88, 94);
    const menor = entre(80, 84);
    const altFolha = topo + 80 + vao + grande + vao + menor + entre(16, 28);
    const altBarra = entre(80, 84);
    const yBarra = TELA_A - entre(16, 40) - altBarra;
    const y2 = yBarra - entre(16, 34) - altFolha;
    const y1 = y2 - entre(14, 18) - altFolha;
    const linha1 = (y: number) => y + topo + 80 + vao + grande / 2;
    const linha2 = (y: number) => linha1(y) + grande / 2 + vao + menor / 2;
    const meia = (i: number) => bx + metade / 2 + i * (metade + 12);

    this.folhaEmPe(x, y1, larg, topo, altFolha, 'Corrida assombrada', 'Oito pagos, com chefes', () => this.depois(() => this.scene.start('aulas', { curso: 'corrida' })), true);
    criarRetrato(this, 'lobisomem', bx + 38, y1 + topo + 40, 36);
    if (salva) {
      const nova = 150;
      const cont = dentro - 12 - nova;
      criarBotaoExplicado(this, bx + cont / 2, linha1(y1), cont, grande, 'Continuar sozinho', this.queCabe(ondeParouCurto(salva, mesa), cont - 16), CORES.principal, () => this.depois(() => this.continuar(salva, mesa)), ['enter']);
      this.botao(bx + dentro - nova / 2, linha1(y1), nova, grande, 'Nova', 37, CORES.neutro, () => this.depois(() => this.novaCorrida(salva)), ['n']);
    } else this.botao(bx + dentro / 2, linha1(y1), dentro, grande, 'Sozinho', 37, CORES.principal, () => this.depois(() => this.novaCorrida(null)), ['enter']);
    for (const [i, pessoas, nome, tecla] of [
      [0, 2, 'Em dupla', 'd'],
      [1, 3, 'Em trio', 't'],
    ] as const) {
      const guardada = carregarDupla(pessoas);
      const ir = () => this.depois(() => this.scene.start('sala-dupla', { pessoas }));
      const frase = guardada && `Continuar no pago ${guardada.dados.jogadores[0].corrida.pago}`;
      if (frase) criarBotaoExplicado(this, meia(i), linha2(y1), metade, menor, nome, frase, CORES.apoio, ir, [tecla]);
      else this.botao(meia(i), linha2(y1), metade, menor, nome, 31, CORES.apoio, ir, [tecla]);
    }

    this.folhaEmPe(x, y2, larg, topo, altFolha, 'Truco normal', 'Até 12 tentos', () => this.depois(() => this.scene.start('aulas', { curso: 'truco' })));
    this.retratoDoJogador(bx + 38, y2 + topo + 40, 36);
    const ir = (cena: string) => () => this.depois(() => this.scene.start(cena));
    criarBotaoExplicado(this, bx + dentro / 2, linha1(y2), dentro, grande, 'Partida rápida', 'Online, valendo elo', CORES.principal, ir('rapida'), ['r'], [33, 24]);
    const subida = carregarSubida();
    const torre = subida.campeao ? 'Torre vencida!' : subida.andar || subida.luta || subida.totalQuedas ? `Andar ${subida.andar + 1} de ${TORRE.length}` : null;
    const sala = carregarSala() ?? carregarEquipes();
    (
      [
        ['Contra a máquina', torre, 'torre', 'm'],
        ['Contra amigos', sala && `Sala ${sala.codigo} em aberto`, 'amigos', 'a'],
      ] as const
    ).forEach(([nome, frase, cena, tecla], i) => {
      if (frase) criarBotaoExplicado(this, meia(i), linha2(y2), metade, menor, nome, frase, CORES.apoio, ir(cena), [tecla], [27, LETRA_MIN]);
      else this.botao(meia(i), linha2(y2), metade, menor, nome, 27, CORES.apoio, ir(cena), [tecla]);
    });

    this.barraDeAjudas(x, yBarra, larg, altBarra, 10, 26);
  }

  /** Deitada: as folhas à direita da gravura. */
  private desenharDeitada(salva: Corrida | null, mesa: MesaSolo | null) {
    const x = 664;
    const larg = 590;
    // Deitada sobra altura: tudo cresce um pouco para baixo.
    const f = 1.18;
    const dentro = larg - 32;
    const metade = dentro / 2 - 5;
    const direita = x + 16 + metade + 10;

    let y = 54;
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
    this.retratoDoJogador(x + 49, y + 46 * f, 28);
    const subida = carregarSubida();
    const torre = subida.campeao ? 'Torre vencida!' : subida.andar || subida.luta || subida.totalQuedas ? `Andar ${subida.andar + 1} de ${TORRE.length}` : `Torre de ${TORRE.length}`;
    const sala = carregarSala() ?? carregarEquipes();
    const terco = (dentro - 20) / 3;
    const botao = (i: number, nome: string, frase: string, cor: number, cena: string, tecla: string) =>
      this.botaoExplicado(x + 16 + i * (terco + 10), y + 86 * f, terco, 58 * f, nome, frase, cor, () => this.depois(() => this.scene.start(cena)), [tecla]);
    botao(0, 'Partida rápida', 'Online, valendo elo', CORES.principal, 'rapida', 'r');
    botao(1, 'Contra a máquina', torre, CORES.apoio, 'torre', 'm');
    botao(2, 'Contra amigos', sala ? `Sala ${sala.codigo} em aberto` : '1x1, 2x2 ou 3x3', CORES.apoio, 'amigos', 'a');

    y += 158 * f + 20;
    this.barraDeAjudas(x, y, larg, 60, 10, 22);
  }

  private barraDeAjudas(x: number, y: number, larg: number, alt: number, vao: number, tam: number) {
    const ajudas: [string, () => void][] = [
      ['Trilha', () => this.depois(() => mostrarTrilha(this))],
      ['Corridas', () => this.depois(() => mostrarMinhasCorridas(this, () => {}))],
      ['Cartas', () => this.depois(() => mostrarOrdemDasCartas(this, [], [], () => {}))],
      ['Ajuda', () => this.ajuda()],
      ['Ajustes', () => this.depois(() => mostrarConfiguracoes(this, () => {}))],
    ];
    const passo = (larg + vao) / ajudas.length;
    ajudas.forEach(([rotulo, aoTocar], i) => this.botao(x + passo * i + (passo - vao) / 2, y + alt / 2, passo - vao, alt, rotulo, tam, CORES.tintaClara, aoTocar));
  }

  private ajuda() {
    mostrarListaDeBotoes(this, 'Ajuda', [
      { rotulo: 'Como jogar', cor: CORES.principal, acao: () => this.depois(() => mostrarComoJogar(this, () => {})) },
      { rotulo: 'Bugs e ideias', acao: () => mostrarRecados(this) },
      { rotulo: 'Voltar', acao: () => {} },
    ]);
  }

  /** Botão de um nome só, com a letra do tamanho pedido. */
  private botao(x: number, y: number, larg: number, alt: number, nome: string, tam: number, cor: number, aoTocar: () => void, teclas: string[] = []) {
    const b = criarBotao(this, x, y, larg, alt, '', cor, aoTocar, teclas);
    const t = texto(this, 0, 0, nome, tam, corDaLetra(cor), { fontStyle: 'bold' });
    t.setScale(Math.min(1, (larg - 8) / t.width));
    b.add(t);
  }

  /** A primeira frase que cabe na largura sem encolher a letra. */
  private queCabe(frases: string[], larg: number): string {
    return (
      frases.find((frase) => {
        const t = texto(this, 0, 0, frase, LETRA_MIN);
        const cabe = t.width <= larg;
        t.destroy();
        return cabe;
      }) ?? frases.at(-1)!
    );
  }

  private folhaEmPe(x: number, y: number, larg: number, topo: number, alt: number, nome: string, frase: string, aprender: () => void, beta = false) {
    desenharFolha(this.add.graphics(), x, y, larg, alt);
    const tx = x + 22 + 76 + 15;
    const xAprender = x + larg - 22 - 84;
    const titulo = cabecalho(this, tx, y + topo + 22, nome, 41, PALETA.tinta).setOrigin(0, 0.5);
    titulo.setScale(Math.min(1, (xAprender - 94 - tx) / titulo.width));
    const t = texto(this, tx, y + topo + 60, frase, 24, PALETA.cinza).setOrigin(0, 0.5);
    if (beta) this.selo(tx + t.width + 12, y + topo + 60, 'beta', LETRA_MIN);
    criarBotao(this, xAprender, y + topo + 40, 168, 80, 'Aprender', CORES.neutro, aprender);
  }

  /** Pequena placa com um rótulo ao lado do título, como o "beta" da Corrida assombrada. */
  private selo(x: number, y: number, rotulo: string, tam = 18) {
    const larg = (rotulo.length * 11 * tam) / 18 + 18;
    const alt = tam + 8;
    placa(this.add.graphics(), CORES.apoio, x, y - alt / 2, larg, alt, 3);
    texto(this, x + larg / 2, y, rotulo, tam, corDaLetra(CORES.apoio)).setOrigin(0.5);
  }

  /** Folha de um dos jogos: nome, o que ele é e o botão de aprender. */
  private folha(x: number, y: number, larg: number, alt: number, f: number, nome: string, frase: string, aprender: () => void, beta = false) {
    desenharFolha(this.add.graphics(), x, y, larg, alt);
    const titulo = cabecalho(this, x + 92, y + 32 * f, nome, 36, PALETA.tinta).setOrigin(0, 0.5);
    if (beta) {
      // Ao lado do título quando cabe antes do botão Aprender; senão, carimbado na borda de cima.
      const ao = titulo.x + titulo.displayWidth + 12;
      const cabe = ao + 'beta'.length * 11 + 18 <= x + larg - 160;
      if (cabe) this.selo(ao, y + 32 * f, 'beta');
      else this.selo(x + 92, y, 'beta');
    }
    const t = texto(this, x + 92, y + 63 * f, frase, 21, PALETA.cinza).setOrigin(0, 0.5);
    encaixarRotulo(t, larg - 250, 40);
    criarBotao(this, x + larg - 85, y + 44 * f, 130, 60, 'Aprender', CORES.neutro, aprender);
  }

  /** Botão com o nome do modo e, embaixo, uma linha que explica ou diz onde você parou. */
  private botaoExplicado(x: number, y: number, larg: number, alt: number, nome: string, frase: string, cor: number, aoTocar: () => void, teclas: string[]) {
    const b = criarBotao(this, x + larg / 2, y + alt / 2, larg, alt, '', cor, aoTocar, teclas);
    const letra = corDaLetra(cor);
    const n = texto(this, 0, -alt * 0.18, nome, cor === CORES.principal ? 26 : 22, letra, { fontStyle: 'bold' });
    const t = texto(this, 0, alt * 0.21, frase, 18, letra);
    for (const linha of [n, t]) encaixarRotulo(linha, larg - 8, alt * 0.55);
    b.add([n, t]);
  }

  /** O retrato com que você joga o truco normal: tocar nele troca nome e imagem. */
  private retratoDoJogador(x: number, y: number, raio: number) {
    const r = criarRetrato(this, carregarPerfil().retrato, x, y, raio);
    const tam = PAISAGEM ? 18 : LETRA_MIN;
    const faixa = tam + 6;
    r.add([this.add.rectangle(0, raio - faixa / 2 + 2, raio * 2 + 6, faixa, CORES.tinta), this.add.text(0, raio - faixa / 2 + 2, 'Trocar', { fontFamily: FONTE, fontStyle: '800', fontSize: `${tam}px`, color: PALETA.papel, resolution: 3 }).setOrigin(0.5)]);
    r.setSize(Math.max(80, raio * 2), Math.max(80, raio * 2)).setInteractive({ useHandCursor: true });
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
