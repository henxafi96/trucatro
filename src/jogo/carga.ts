/**
 * O resto da arte e os sons baixam por trás da tela inicial, que assim aparece cedo. Quem toca
 * num modo antes de tudo chegar vê a barra e segue sozinho quando ela enche.
 */
import Phaser from 'phaser';
import { carregarFundos } from './cenario';
import { CORES, LARGURA, abrirPainel, carregarArteDasCartas, carregarIconesDosItens, carregarRetratos, criarBotao, texto } from './desenho';
import { PALETA } from './paleta';
import { baixarSons } from './som';

let iniciada = false;
let pronta = false;
let progresso = 0;
let semInternet = false;
let rodadas = 0;
const aoAndar = new Set<() => void>();
const aoTerminar = new Set<() => void>();

/** Uma cena à parte, sem nada na tela: ela continua baixando mesmo se a tela inicial for refeita. */
export class CenaCarga extends Phaser.Scene {
  constructor() {
    super('carga');
  }

  preload() {
    this.load.on('progress', (v: number) => {
      progresso = v;
      aoAndar.forEach((f) => f());
    });
    this.load.on('filecomplete', () => {
      semInternet = false;
      aoAndar.forEach((f) => f());
    });
    carregarArteDasCartas(this);
    carregarIconesDosItens(this);
    carregarRetratos(this);
    carregarFundos(this, ['campo', 'mesa', 'bolicho']);
  }

  create() {
    // Faltou arquivo: tenta de novo daqui a pouco. O que já chegou não é pedido outra vez. Se só
    // um ou outro nunca vem, o defeito é do arquivo: melhor jogar sem ele do que não jogar.
    if (this.load.totalFailed > (++rodadas > 3 ? 3 : 0)) {
      semInternet = true;
      aoAndar.forEach((f) => f());
      const tentar = () => this.scene.restart();
      this.time.delayedCall(4000, tentar);
      window.addEventListener('online', tentar);
      this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => window.removeEventListener('online', tentar));
      return;
    }
    pronta = true;
    // Os testes no navegador esperam isto antes de pular direto para uma cena.
    this.registry.set('carregado', true);
    void baixarSons();
    aoTerminar.forEach((f) => f());
    aoTerminar.clear();
    this.scene.stop();
  }
}

export function comecarCarga(cena: Phaser.Scene): void {
  if (iniciada) return;
  iniciada = true;
  cena.scene.launch('carga');
}

/** Chama `acao` quando tudo tiver chegado (na hora, se já chegou). */
export function aoCarregar(acao: () => void): void {
  if (pronta) acao();
  else aoTerminar.add(acao);
}

/** Como `aoCarregar`, mas mostra a barra enquanto a pessoa espera. `comVoltar` deixa desistir da espera. */
export function quandoPronto(cena: Phaser.Scene, acao: () => void, comVoltar = true): void {
  if (pronta) {
    acao();
    return;
  }
  const larg = 520;
  const { cont, topo, esquerda } = abrirPainel(cena, comVoltar ? 290 : 190, larg + 80);
  const x = esquerda + 40;
  const barra = cena.add.rectangle(x, topo + 126, larg, 34, CORES.principal).setOrigin(0, 0.5);
  const moldura = cena.add.rectangle(x, topo + 126, larg, 34).setOrigin(0, 0.5).setStrokeStyle(4, CORES.tinta);
  const recado = texto(cena, LARGURA / 2, topo + 60, '', 30, PALETA.tinta);
  cont.add([recado, barra, moldura]);
  if (comVoltar) cont.add(criarBotao(cena, LARGURA / 2, topo + 220, 260, 70, 'Voltar', CORES.neutro, () => cont.destroy()));
  const andar = () => {
    recado.setText(semInternet ? 'Sem internet, tentando de novo...' : 'Juntando o baralho...');
    barra.setScale(progresso, 1);
  };
  andar();
  const seguir = () => {
    cont.destroy();
    acao();
  };
  aoAndar.add(andar);
  aoTerminar.add(seguir);
  // A pessoa voltou, ou a tela foi refeita (o celular girou): esta espera não vale mais.
  cont.once(Phaser.GameObjects.Events.DESTROY, () => {
    aoAndar.delete(andar);
    aoTerminar.delete(seguir);
  });
}
