import Phaser from 'phaser';
import { Corrida, type MesaSolo } from '../regras';
import { CORES, LARGURA, PAISAGEM, aoGirar, carregarArteDasCartas, carregarIconesDosItens, carregarRetratos, criarBotao, texto } from './desenho';
import { carregarFundos, fundoFixo } from './cenario';
import { carregarCorrida, salvarCorrida } from './salvar';
import { mostrarComoJogar, mostrarConfiguracoes } from './menu';
import { mostrarOrdemDasCartas } from './paineis';
import { temConvite } from './cena-sala-dupla';
import { conviteDasEquipes } from './sessao-equipes';
import { codigoDoConvite } from './sessao-online';
import { nomesDoAdversario } from './textos';
import { mostrarMinhasCorridas, registrarCorrida } from './registro';
import { PALETA } from './paleta';
import { abrirTrilha, opcoesDaTrilha } from './salvar-trilha';
import { escolherSaida, mostrarTrilha } from './trilha';

export class CenaInicio extends Phaser.Scene {
  constructor() {
    super('inicio');
  }

  preload() {
    if (!this.textures.exists('carta-ouros-1-g')) carregarArteDasCartas(this);
    if (!this.textures.exists('item-benzedura')) carregarIconesDosItens(this);
    if (!this.textures.exists('retrato-peao')) carregarRetratos(this);
    carregarFundos(this, ['capa', 'campo', 'mesa', 'bolicho']);
  }

  create() {
    if (temConvite()) {
      this.scene.start('sala-dupla');
      return;
    }
    // Chegou pelo link de um convite: vai direto para a sala.
    const convite = codigoDoConvite();
    if (convite) {
      this.scene.start('sala', { convite });
      return;
    }
    const equipes = conviteDasEquipes();
    if (equipes) {
      this.scene.start('sala-equipes', { n: equipes.n, convite: equipes.codigo });
      return;
    }
    aoGirar(this, () => this.scene.restart());
    // A capa já traz o nome do jogo e as assombrações: em pé, os botões ficam no escuro de baixo;
    // deitada, à direita da gravura.
    fundoFixo(this, 'capa');
    const save = carregarCorrida();
    const salva = save?.corrida ?? null;
    abrirTrilha(salva);
    const cx = PAISAGEM ? 950 : LARGURA / 2;
    let y = PAISAGEM ? (salva ? 110 : 170) : salva ? 812 : 866;
    if (PAISAGEM || !salva) texto(this, cx, y, 'Truco gaudério em oito pagos', PAISAGEM ? 28 : 26, PALETA.papel);

    y += PAISAGEM ? 90 : salva ? 78 : 72;
    if (salva) {
      const onde =
        salva.fase === 'bolicho' || salva.fase === 'recompensa'
          ? 'no Bolicho'
          : salva.fase === 'prenda'
            ? 'escolhendo a prenda'
            : `${save?.mesa ? 'no meio da mesa' : 'mesa'} ${nomesDoAdversario(salva).do}`;
      criarBotao(this, cx, y, 540, 84, 'Continuar corrida', CORES.principal, () => this.continuar(salva, save!.mesa));
      texto(this, cx, y + 60, `Pago ${salva.pago}, ${onde} · ${salva.pila} pila`, 21, PALETA.cinzaClaro);
    } else criarBotao(this, cx, y, 540, 84, 'Nova corrida', CORES.principal, () => this.novaCorrida(null));

    // Os outros modos e as ajudas, dois por linha.
    const linhas: [string, () => void, string[]?][][] = [
      [
        ['Versus', () => this.scene.start('versus'), ['v']],
        ['Em dupla', () => this.scene.start('sala-dupla', { pessoas: 2 }), ['d']],
        ['Em trio', () => this.scene.start('sala-dupla', { pessoas: 3 }), ['t']],
      ],
      [
        ['A trilha', () => mostrarTrilha(this)],
        ['Minhas corridas', () => mostrarMinhasCorridas(this, () => {})],
        ['Lista de cartas', () => mostrarOrdemDasCartas(this, [], [], () => {})],
      ],
      [
        ['Como jogar', () => mostrarComoJogar(this, () => {})],
        ['Ajustes', () => mostrarConfiguracoes(this, () => {})],
      ],
    ];
    y += salva ? 108 : 92;
    if (salva) {
      criarBotao(this, cx, y, 540, 58, 'Nova corrida', CORES.neutro, () => this.novaCorrida(salva));
      y += 68;
    }
    linhas.forEach((linha, i) => {
      linha.forEach(([rotulo, aoTocar, teclas], k) => {
        criarBotao(this, cx + (k - (linha.length - 1) / 2) * (552 / linha.length), y + i * (salva ? 68 : 74), 552 / linha.length - 12, 58, rotulo, i === 0 ? CORES.apoio : CORES.neutro, aoTocar, teclas);
      });
    });
  }

  private novaCorrida(salva: Corrida | null) {
    escolherSaida(this, salva ? 'Começar outra abandona a corrida salva.' : '', (baralho, geada) => {
      // Começar outra por cima da salva conta como abandonar a antiga.
      if (salva) registrarCorrida(salva, 'abandonada');
      const c = new Corrida(Math.random, baralho, opcoesDaTrilha(geada));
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
