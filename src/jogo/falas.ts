import Phaser from 'phaser';
import { FALAS, falaValida } from '../versus/falas';
import { CORES, LARGURA, PAISAGEM, TELA_A, TOQUE_MIN, criarBotao, encaixarRotulo, texto } from './desenho';
import { contorno, placa, recorte } from './gravura';
import type { ItemMenu } from './menu';
import { avisar } from './paineis';
import { PALETA } from './paleta';
import { registrarPainel } from './teclado';

/** Uma aba da gaveta: as falas com careta ou os recados de combinar jogada, só com texto. */
export interface AbaDeFalas {
  nome: string;
  itens: readonly { texto: string; careta?: string }[];
  aoEscolher: (i: number) => void;
}
export const abaDeFalas = (nome: string, aoEscolher: (i: number) => void): AbaDeFalas => ({ nome, itens: FALAS, aoEscolher });
export const abaDeRecados = (nome: string, recados: readonly string[], aoEscolher: (i: number) => void): AbaDeFalas => ({ nome, itens: recados.map((t) => ({ texto: t })), aoEscolher });

/** Pausa entre uma mensagem e outra. */
const PAUSA_MS = 4000;
/** Quem manda mais depressa que isto está com o jogo mexido. Menor que a pausa, por causa da demora da rede. */
const PAUSA_DE_QUEM_OUVE_MS = 1500;
const NA_TELA_MS = 2600;

/** As mensagens prontas de uma mesa: a gaveta para escolher, os balões, a pausa entre elas e o silêncio. */
export class Conversa {
  private silenciada = false;
  private ultimaMinha = 0;
  private readonly ultimaDe = new Map<number, number>();
  private readonly baloes = new Map<number, Phaser.GameObjects.Container>();

  constructor(private readonly cena: Phaser.Scene) {}

  /** Abre a gaveta no pé da mesa. A mesa segue visível e o jogo não para. */
  abrir(abas: AbaDeFalas[], qual = 0): void {
    if (Date.now() - this.ultimaMinha < PAUSA_MS) return avisar(this.cena, 'Espere um instante para falar de novo.', TELA_A / 2, 1200);
    const { cena } = this;
    const aba = abas[qual]!;
    const [x, y, larg, alt] = PAISAGEM ? [326, 322, 648, 390] : [10, TELA_A - 580, LARGURA - 20, 570];
    const cont = cena.add.container(0, 0).setDepth(90);
    registrarPainel(cont);
    const fechar = () => cont.destroy();
    cena.events.once('tela', fechar);
    cont.once('destroy', () => cena.events.off('tela', fechar));
    // Tocar fora fecha; o toque não passa para as cartas embaixo.
    cont.add(cena.add.rectangle(LARGURA / 2, TELA_A / 2, 4000, 4000, CORES.tinta, 0).setInteractive().on('pointerup', fechar));
    const g = cena.add.graphics();
    recorte(g, CORES.papel, x - 4, y - 4, larg + 8, alt + 8);
    placa(g, CORES.papel, x, y, larg, alt, 0);
    cont.add([g, cena.add.rectangle(x + larg / 2, y + alt / 2, larg, alt, CORES.tinta, 0).setInteractive()]);

    // Em pé, os botões têm o tamanho de um dedo.
    const [altAba, topo] = PAISAGEM ? [60, 80] : [TOQUE_MIN, 106];
    const yAbas = y + topo / 2 + 2;
    if (abas.length > 1) {
      abas.forEach((a, i) => {
        const trocar = () => {
          fechar();
          this.abrir(abas, i);
        };
        cont.add(criarBotao(cena, x + 112 + i * 200, yAbas, 188, altAba, a.nome, i === qual ? CORES.tinta : CORES.neutro, i === qual ? () => {} : trocar, []));
      });
    } else cont.add(texto(cena, x + 24, yAbas, aba.nome, 26, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5));
    cont.add(criarBotao(cena, x + larg - 90, yAbas, 144, altAba, 'Fechar', CORES.neutro, fechar));

    const linhas = Math.ceil(aba.itens.length / 2);
    const passo = (alt - topo - 8) / linhas;
    const largItem = (larg - 48) / 2;
    aba.itens.forEach((it, i) => {
      const escolher = () => {
        fechar();
        this.ultimaMinha = Date.now();
        aba.aoEscolher(i);
      };
      const b = criarBotao(cena, x + 18 + largItem / 2 + (i % 2) * (largItem + 12), y + topo + (Math.floor(i / 2) + 0.5) * passo, largItem, passo - (PAISAGEM ? 10 : 12), '', CORES.papelSombra, escolher, [String(i + 1)]);
      const lado = it.careta ? Math.min(74, passo - 20) : 0;
      if (it.careta) b.add(cena.add.image(-largItem / 2 + 10 + lado / 2, 0, `careta-${it.careta}`).setDisplaySize(lado, (lado * 124) / 120));
      const vao = largItem - lado - (lado ? 34 : 24);
      const t = texto(cena, 0, 0, it.texto, 25, PALETA.tinta, { fontStyle: 'bold' });
      encaixarRotulo(t, vao, passo - 16);
      b.add(lado ? t.setOrigin(0, 0.5).setPosition(-largItem / 2 + lado + 24, 0) : t);
      cont.add(b);
    });
  }

  /**
   * A fala `i` de `de`, num balão com a careta. `onde` é o lugar de um balão comum de quem falou, e
   * `dir` para que lado fica a pessoa: 1 embaixo do balão, -1 em cima.
   */
  mostrar(de: number, i: number, onde: { x: number; y: number }, dir: 1 | -1): void {
    const { cena } = this;
    const fala = FALAS[i]!;
    this.baloes.get(de)?.destroy();
    const lado = 92;
    const t = texto(cena, 0, 0, fala.texto, 28, PALETA.tinta, { fontStyle: 'bold' }).setOrigin(0, 0.5);
    const larg = lado + t.width + 44;
    const alt = lado + 16;
    const py = (dir * alt) / 2;
    const g = cena.add.graphics();
    recorte(g, CORES.tinta, -larg / 2 + 4, -alt / 2 + 6, larg, alt);
    recorte(g, CORES.papel, -larg / 2, -alt / 2, larg, alt);
    contorno(g, 4, CORES.tinta, -larg / 2, -alt / 2, larg, alt);
    const rosto = cena.add.image(-larg / 2 + 12 + lado / 2, 0, `careta-${fala.careta}`).setDisplaySize(lado, (lado * 124) / 120);
    t.setX(-larg / 2 + lado + 22);
    const [min, max] = PAISAGEM ? [326, 974] : [12, LARGURA - 12];
    const x = Phaser.Math.Clamp(onde.x, min + larg / 2, max - larg / 2);
    // A ponta continua em quem falou, mesmo quando o balão não cabe centrado nele.
    const xp = Phaser.Math.Clamp(onde.x - x, -larg / 2 + 28, larg / 2 - 28);
    g.fillStyle(CORES.papel).fillTriangle(xp - 16, py - dir * 3, xp + 16, py - dir * 3, xp, py + dir * 20);
    g.lineStyle(4, CORES.tinta).lineBetween(xp - 16, py, xp, py + dir * 20).lineBetween(xp + 16, py, xp, py + dir * 20);
    // Mais alto que um balão comum: cresce para longe de quem falou. Fica por cima do resumo da mão.
    const cont = cena.add.container(x, onde.y - (dir * (alt - 60)) / 2, [g, rosto, t]).setDepth(105).setScale(0.6);
    this.baloes.set(de, cont);
    cena.tweens.add({ targets: cont, scale: 1, duration: 160, ease: 'Back.easeOut' });
    cena.tweens.add({ targets: cont, alpha: 0, delay: NA_TELA_MS, duration: 300, onComplete: () => cont.destroy() });
  }

  /** Chegou a fala `i` de `de`: é para mostrar? */
  aceita(de: number, i: unknown): i is number {
    const agora = Date.now();
    if (this.silenciada || !falaValida(i) || agora - (this.ultimaDe.get(de) ?? 0) < PAUSA_DE_QUEM_OUVE_MS) return false;
    this.ultimaDe.set(de, agora);
    return true;
  }

  /** Liga e desliga as falas dos outros nesta mesa. Os recados de jogada dos parceiros continuam. */
  itemDoMenu(voltar: () => void): ItemMenu {
    return {
      rotulo: this.silenciada ? 'Voltar a ouvir as falas' : 'Silenciar as falas',
      acao: () => {
        this.silenciada = !this.silenciada;
        voltar();
        avisar(this.cena, this.silenciada ? 'Falas silenciadas nesta mesa.' : 'As falas voltaram.', TELA_A / 2, 1400);
      },
    };
  }
}
