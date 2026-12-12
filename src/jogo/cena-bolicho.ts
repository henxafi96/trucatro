import Phaser from 'phaser';
import {
  AMULETOS,
  type Corrida,
  type ItemBolicho,
  MAX_AMULETOS,
  NOME_ADVERSARIO,
  TIPOS_MESA,
  METAS,
  definicao,
} from '../regras';
import { CORES, LARGURA, abrirPainel, criarBotao, criarFichaAmuleto, texto, COR_RARIDADE } from './desenho';
import { salvarCorrida } from './salvar';
import { NOME_BENZIVEL, NOME_RARIDADE } from './textos';

export class CenaBolicho extends Phaser.Scene {
  private corrida!: Corrida;
  private camada!: Phaser.GameObjects.Container;
  private painel: Phaser.GameObjects.Container | null = null;

  constructor() {
    super('bolicho');
  }

  init(dados: { corrida: Corrida }) {
    this.corrida = dados.corrida;
    this.painel = null;
  }

  create() {
    const g = this.add.graphics();
    g.fillStyle(0x3b2616).fillRect(0, 0, LARGURA, 1280);
    // Tábuas da parede.
    g.lineStyle(2, 0x000000, 0.25);
    for (let y = 0; y < 1280; y += 64) g.lineBetween(0, y, LARGURA, y);
    g.fillStyle(CORES.feltroEscuro).fillRect(0, 0, LARGURA, 130);
    this.camada = this.add.container(0, 0);
    this.desenhar();
  }

  private salvarERedesenhar() {
    salvarCorrida(this.corrida);
    this.desenhar();
  }

  private desenhar() {
    this.camada.removeAll(true);
    const add = <T extends Phaser.GameObjects.GameObject>(o: T) => {
      this.camada.add(o);
      return o;
    };
    const c = this.corrida;

    add(texto(this, 30, 42, 'Bolicho', 44, '#f4ead2', { fontStyle: 'bold' }).setOrigin(0, 0.5));
    add(texto(this, LARGURA - 30, 42, `${c.pila} pila`, 34, '#ffd76a', { fontStyle: 'bold' }).setOrigin(1, 0.5));
    const prox = this.proximaMesa();
    add(texto(this, 30, 98, `Próxima: pago ${prox.pago}, mesa do ${prox.nome} (meta ${prox.meta})`, 22, '#b8ad8f').setOrigin(0, 0.5));

    // Mercadoria: 2 × 2.
    c.oferta.forEach((item, i) => {
      const x = 30 + (i % 2) * 340;
      const y = 160 + Math.floor(i / 2) * 330;
      this.desenharItem(add, item, i, x, y);
    });

    add(
      criarBotao(this, LARGURA / 2, 860, 420, 76, `Trocar mercadoria (${c.custoTroca} pila)`, c.pila >= c.custoTroca ? 0x8a6408 : 0x4a4038, () => {
        if (c.pila < c.custoTroca) return;
        c.trocarMercadoria();
        this.salvarERedesenhar();
      }),
    );

    // Amuletos do jogador.
    add(texto(this, 30, 940, `Seus amuletos (${c.amuletos.length}/${MAX_AMULETOS}) · toque para vender ou mudar a ordem`, 20, '#e8dcb5').setOrigin(0, 0.5));
    for (let i = 0; i < MAX_AMULETOS; i++) {
      const x = 90 + i * 135;
      const a = c.amuletos[i];
      if (!a) {
        const vazio = add(this.add.graphics());
        vazio.lineStyle(3, 0xffffff, 0.15).strokeCircle(x, 1010, 40);
        continue;
      }
      const def = definicao(a.id);
      const ficha = add(criarFichaAmuleto(this, x, 1010, 40, def.nome, def.raridade, a.estado ? `+${a.estado}` : ''));
      ficha.setInteractive({ useHandCursor: true });
      ficha.on('pointerup', () => this.mostrarAmuleto(i));
      add(texto(this, x, 1068, def.nome, 16, '#e8dcb5', { align: 'center', wordWrap: { width: 128 } }).setOrigin(0.5, 0));
    }

    const niveis = Object.entries(c.niveis)
      .filter(([, n]) => (n ?? 1) > 1)
      .map(([k, n]) => `${NOME_BENZIVEL[k as keyof typeof NOME_BENZIVEL]} ${n}`)
      .join(' · ');
    add(texto(this, LARGURA / 2, 1135, niveis ? `Benzeduras: ${niveis}` : 'Nenhuma benzedura ainda', 20, '#b8ad8f', { align: 'center', wordWrap: { width: 660 } }));

    add(
      criarBotao(this, LARGURA / 2, 1210, 440, 90, 'Seguir para a mesa', 0x3f7a3a, () => {
        c.seguir();
        salvarCorrida(c);
        this.scene.start('mesa', { corrida: c });
      }),
    );
  }

  private proximaMesa() {
    const c = this.corrida;
    let pago = c.pago;
    let indice = c.mesaIndice + 1;
    if (indice >= TIPOS_MESA.length) {
      indice = 0;
      pago++;
    }
    return { pago, nome: NOME_ADVERSARIO[TIPOS_MESA[indice]!], meta: METAS[pago - 1]?.[indice] ?? 0 };
  }

  private desenharItem(
    add: <T extends Phaser.GameObjects.GameObject>(o: T) => T,
    item: ItemBolicho,
    i: number,
    x: number,
    y: number,
  ) {
    const c = this.corrida;
    const larg = 320;
    const alt = 300;
    const g = add(this.add.graphics());
    g.fillStyle(0x000000, 0.35).fillRoundedRect(x + 4, y + 6, larg, alt, 20);
    g.fillStyle(item.vendido ? 0x8a8070 : CORES.papel).fillRoundedRect(x, y, larg, alt, 20);
    const cx = x + larg / 2;
    let titulo: string;
    let subtitulo: string;
    let descricao: string;
    let cor: number;
    if (item.tipo === 'amuleto') {
      const def = AMULETOS[item.id];
      titulo = def.nome;
      subtitulo = `Amuleto · ${NOME_RARIDADE[def.raridade]}`;
      descricao = def.descricao;
      cor = COR_RARIDADE[def.raridade]!;
      add(criarFichaAmuleto(this, cx, y + 48, 30, def.nome, def.raridade));
    } else {
      const nivel = (c.niveis[item.alvo] ?? 1) + 1;
      titulo = `Benzedura: ${NOME_BENZIVEL[item.alvo]}`;
      subtitulo = `Sobe para o nível ${nivel}`;
      descricao = 'Cada vez que você vencer este canto ou fizer esta jogada: +15 de Lastro e +1 de Gana por nível acima do 1.';
      cor = 0x8a6408;
      add(this.add.star(cx, y + 48, 5, 14, 30, cor));
    }
    g.lineStyle(4, cor).strokeRoundedRect(x, y, larg, alt, 20);
    add(texto(this, cx, y + 102, titulo, 24, CORES.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: larg - 24 } }));
    add(texto(this, cx, y + 134, subtitulo, 18, '#7a5a2a', { fontStyle: 'italic' }));
    add(texto(this, cx, y + 190, descricao, 18, CORES.tinta, { align: 'center', wordWrap: { width: larg - 30 } }));
    if (item.vendido) {
      add(texto(this, cx, y + 262, 'Comprado', 26, '#3b2616', { fontStyle: 'bold' }));
      return;
    }
    const pode = c.podeComprar(i);
    const semVaga = item.tipo === 'amuleto' && c.amuletos.length >= MAX_AMULETOS;
    const rotulo = semVaga ? 'Sem vaga' : `Comprar · ${item.preco}`;
    add(
      criarBotao(this, cx, y + 260, 220, 56, rotulo, pode ? 0x3f7a3a : 0x6b6158, () => {
        if (!c.podeComprar(i)) return;
        c.comprar(i);
        this.salvarERedesenhar();
      }),
    );
  }

  private mostrarAmuleto(i: number) {
    const c = this.corrida;
    const a = c.amuletos[i];
    if (!a || this.painel) return;
    const def = definicao(a.id);
    const { cont, topo } = abrirPainel(this, 560);
    this.painel = cont;
    const fechar = () => {
      this.painel?.destroy();
      this.painel = null;
      this.salvarERedesenhar();
    };
    cont.add(criarFichaAmuleto(this, LARGURA / 2, topo + 70, 36, def.nome, def.raridade));
    cont.add(texto(this, LARGURA / 2, topo + 145, def.nome, 36, CORES.tinta, { fontStyle: 'bold' }));
    cont.add(texto(this, LARGURA / 2, topo + 230, def.descricao, 24, CORES.tinta, { align: 'center', wordWrap: { width: 560 } }));
    cont.add(
      criarBotao(this, LARGURA / 2 - 160, topo + 340, 140, 70, '← Mover', 0x4a4038, () => {
        c.moverAmuleto(i, i - 1);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2, topo + 340, 150, 70, `Vender · ${c.precoVenda(i)}`, 0x9b2a2a, () => {
        c.vender(i);
        fechar();
      }),
    );
    cont.add(
      criarBotao(this, LARGURA / 2 + 160, topo + 340, 140, 70, 'Mover →', 0x4a4038, () => {
        c.moverAmuleto(i, i + 1);
        fechar();
      }),
    );
    cont.add(texto(this, LARGURA / 2, topo + 410, 'A ordem importa: os amuletos valem da esquerda para a direita.', 18, '#7a5a2a', { align: 'center', wordWrap: { width: 540 } }));
    cont.add(criarBotao(this, LARGURA / 2, topo + 490, 220, 70, 'Fechar', 0x6b5a4a, fechar));
  }
}
