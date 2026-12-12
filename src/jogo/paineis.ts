import Phaser from 'phaser';
import {
  AMULETOS,
  CAUSOS,
  type Carta,
  type Corrida,
  type EscolhaMala,
  NAIPES,
  NOME_MALA,
  forca,
  nomeCarta,
} from '../regras';
import { CORES, LARGURA, ALTURA, abrirPainel, criarBotao, criarCarta, criarFichaAmuleto, sigla, texto } from './desenho';
import { DESCRICAO_MARCA, NOME_BENZIVEL, NOME_MARCA, NOME_RARIDADE } from './textos';

/** Mensagem curta no meio da tela que some sozinha. */
export function avisar(cena: Phaser.Scene, msg: string, y = ALTURA / 2, duracao = 2200) {
  const t = texto(cena, 0, 0, msg, 30, CORES.tinta, { fontStyle: 'bold', align: 'center', wordWrap: { width: 580 } });
  const larg = Math.min(660, t.width + 56);
  const alt = t.height + 32;
  const g = cena.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-larg / 2 + 4, -alt / 2 + 6, larg, alt, 20);
  g.fillStyle(CORES.papel).fillRoundedRect(-larg / 2, -alt / 2, larg, alt, 20);
  g.lineStyle(4, CORES.ouro).strokeRoundedRect(-larg / 2, -alt / 2, larg, alt, 20);
  const cont = cena.add.container(LARGURA / 2, y, [g, t]).setDepth(200).setScale(0.7);
  cena.tweens.add({ targets: cont, scale: 1, duration: 180, ease: 'Back.easeOut' });
  cena.tweens.add({ targets: cont, alpha: 0, delay: duracao, duration: 400, onComplete: () => cont.destroy() });
}

/** Ficha quadrada de causo. */
export function criarFichaCauso(cena: Phaser.Scene, x: number, y: number, lado: number, nome: string): Phaser.GameObjects.Container {
  const g = cena.add.graphics();
  g.fillStyle(0x000000, 0.35).fillRoundedRect(-lado / 2 + 2, -lado / 2 + 4, lado, lado, lado * 0.2);
  g.fillStyle(0x8a5a2a).fillRoundedRect(-lado / 2, -lado / 2, lado, lado, lado * 0.2);
  g.lineStyle(3, CORES.ouro).strokeRoundedRect(-lado / 2, -lado / 2, lado, lado, lado * 0.2);
  const t = texto(cena, 0, 0, sigla(nome.replace(/^Causo d[oa] /, '')), Math.round(lado * 0.42), CORES.textoClaro, { fontStyle: 'bold' });
  const cont = cena.add.container(x, y, [g, t]);
  cont.setSize(lado, lado);
  return cont;
}

/** Título e descrição de uma opção de mala. */
export function descreverEscolha(corrida: Corrida, e: EscolhaMala): { titulo: string; descricao: string } {
  switch (e.tipo) {
    case 'causo':
      return { titulo: CAUSOS[e.id].nome, descricao: CAUSOS[e.id].descricao };
    case 'benzedura':
      return {
        titulo: `Benzedura: ${NOME_BENZIVEL[e.alvo]}`,
        descricao: `Sobe para o nível ${(corrida.niveis[e.alvo] ?? 1) + 1}: +15 de Lastro e +1 de Gana por nível ao vencer.`,
      };
    case 'carta':
      return {
        titulo: `${nomeCarta(e.carta)}${e.carta.marca ? ` · ${NOME_MARCA[e.carta.marca]}` : ''}`,
        descricao: `Entra no seu baralho. ${e.carta.marca ? DESCRICAO_MARCA[e.carta.marca] : ''}`,
      };
    case 'amuleto': {
      const d = AMULETOS[e.id];
      return { titulo: `${d.nome} (${NOME_RARIDADE[d.raridade]})`, descricao: d.descricao };
    }
  }
}

/** Painel da mala de mascate aberta: escolha 1 de 3, ou nenhuma. */
export function mostrarMala(cena: Phaser.Scene, corrida: Corrida, aoFechar: () => void) {
  const mala = corrida.malaAberta;
  if (!mala) return aoFechar();
  const { cont, topo } = abrirPainel(cena, 1080);
  const fechar = () => {
    cont.destroy();
    aoFechar();
  };
  cont.add(texto(cena, LARGURA / 2, topo + 60, NOME_MALA[mala.mala], 42, CORES.tinta, { fontStyle: 'bold' }));
  cont.add(texto(cena, LARGURA / 2, topo + 108, 'Escolha uma coisa para levar.', 24, '#7a5a2a', { fontStyle: 'italic' }));
  mala.opcoes.forEach((e, i) => {
    const y = topo + 150 + i * 270;
    const g = cena.add.graphics();
    g.fillStyle(CORES.papelSombra).fillRoundedRect(60, y, LARGURA - 120, 250, 20);
    cont.add(g);
    const ix = 140;
    const iy = y + 110;
    if (e.tipo === 'carta') cont.add(criarCarta(cena, e.carta, ix, iy, 110));
    else if (e.tipo === 'amuleto') cont.add(criarFichaAmuleto(cena, ix, iy, 48, AMULETOS[e.id].nome, AMULETOS[e.id].raridade));
    else if (e.tipo === 'causo') cont.add(criarFichaCauso(cena, ix, iy, 92, CAUSOS[e.id].nome));
    else cont.add(cena.add.star(ix, iy, 5, 22, 48, 0x8a6408));
    const { titulo, descricao } = descreverEscolha(corrida, e);
    cont.add(texto(cena, 230, y + 28, titulo, 26, CORES.tinta, { fontStyle: 'bold', wordWrap: { width: 400 } }).setOrigin(0, 0));
    cont.add(texto(cena, 230, y + 66, descricao, 21, CORES.tinta, { wordWrap: { width: 400 } }).setOrigin(0, 0));
    const pode = corrida.podeEscolherDaMala(i);
    const rotulo = pode ? 'Levar' : e.tipo === 'causo' ? 'Sem vaga (2 causos)' : 'Sem vaga';
    cont.add(
      criarBotao(cena, 430, y + 205, 300, 58, rotulo, pode ? 0x3f7a3a : 0x6b6158, () => {
        if (!corrida.podeEscolherDaMala(i)) return;
        corrida.escolherDaMala(i);
        fechar();
      }),
    );
  });
  cont.add(
    criarBotao(cena, LARGURA / 2, topo + 1000, 320, 70, 'Não levar nada', 0x6b5a4a, () => {
      corrida.escolherDaMala();
      fechar();
    }),
  );
}

export interface SelecaoBaralho {
  titulo: string;
  minimo: number;
  maximo: number;
  /** Texto do botão de confirmar. */
  confirmar: string;
  aoConfirmar: (indices: number[]) => void;
}

/** Ordem de exibição do baralho: por naipe e, dentro do naipe, da mais forte para a mais fraca. */
function ordemDoBaralho(baralho: readonly Carta[]): number[] {
  return baralho
    .map((_, i) => i)
    .sort((a, b) => {
      const ca = baralho[a]!;
      const cb = baralho[b]!;
      return NAIPES.indexOf(ca.naipe) - NAIPES.indexOf(cb.naipe) || forca(cb) - forca(ca);
    });
}

/**
 * Mostra o baralho do jogador. Com `selecao`, deixa escolher cartas (a ordem dos toques
 * importa: a Lavadeira usa o naipe da primeira).
 */
export function mostrarBaralho(cena: Phaser.Scene, corrida: Corrida, selecao: SelecaoBaralho | null, aoFechar: () => void) {
  const { cont, topo } = abrirPainel(cena, 1230, LARGURA - 24);
  const escolhidas: number[] = [];
  const grade = cena.add.container(0, 0);
  cont.add(grade);
  const baralho = corrida.baralho;
  const ordem = ordemDoBaralho(baralho);
  const colunas = baralho.length > 48 ? 9 : 8;
  const passoX = colunas === 9 ? 72 : 80;
  const larg = colunas === 9 ? 62 : 68;
  const linhas = Math.ceil(baralho.length / colunas);
  const passoY = Math.min(larg * 1.45 + 8, 820 / linhas);
  const escala = Math.min(1, (passoY - 6) / (larg * 1.45));
  const fechar = () => {
    cont.destroy();
    aoFechar();
  };

  cont.add(
    texto(cena, LARGURA / 2, topo + 48, selecao ? selecao.titulo : `Seu baralho · ${baralho.length} cartas`, selecao ? 26 : 32, CORES.tinta, {
      fontStyle: 'bold',
      align: 'center',
      wordWrap: { width: 640 },
    }),
  );
  const info = texto(cena, LARGURA / 2, topo + 1050, 'Toque numa carta com marca para ver o que ela faz.', 20, '#7a5a2a', {
    align: 'center',
    wordWrap: { width: 640 },
  });
  cont.add(info);

  const botoes = cena.add.container(0, 0);
  cont.add(botoes);

  const desenhar = () => {
    grade.removeAll(true);
    botoes.removeAll(true);
    ordem.forEach((k, pos) => {
      const c = baralho[k]!;
      const x = LARGURA / 2 + ((pos % colunas) - (colunas - 1) / 2) * passoX;
      const y = topo + 110 + larg * 0.72 * escala + Math.floor(pos / colunas) * passoY;
      const carta = criarCarta(cena, c, x, y, larg).setScale(escala);
      grade.add(carta);
      const n = escolhidas.indexOf(k);
      if (n >= 0) {
        const g = cena.add.graphics();
        g.lineStyle(5, 0xffd76a).strokeRoundedRect(x - (larg * escala) / 2 - 3, y - (larg * 1.45 * escala) / 2 - 3, larg * escala + 6, larg * 1.45 * escala + 6, 8);
        g.fillStyle(0x3f7a3a).fillCircle(x, y, 18);
        grade.add(g);
        grade.add(texto(cena, x, y, String(n + 1), 22, '#ffffff', { fontStyle: 'bold' }));
      }
      carta.setInteractive({ useHandCursor: true });
      carta.on('pointerup', () => {
        if (c.marca) info.setText(`${nomeCarta(c)} · ${NOME_MARCA[c.marca]}: ${DESCRICAO_MARCA[c.marca]}`);
        if (!selecao) return;
        const i = escolhidas.indexOf(k);
        if (i >= 0) escolhidas.splice(i, 1);
        else if (escolhidas.length < selecao.maximo) escolhidas.push(k);
        desenhar();
      });
    });
    const yb = topo + 1150;
    if (selecao) {
      const pronto = escolhidas.length >= selecao.minimo;
      botoes.add(
        criarBotao(cena, LARGURA / 2 - 150, yb, 270, 76, `${selecao.confirmar} (${escolhidas.length})`, pronto ? 0x3f7a3a : 0x6b6158, () => {
          if (escolhidas.length < selecao.minimo) return;
          cont.destroy();
          selecao.aoConfirmar([...escolhidas]);
        }),
      );
      botoes.add(criarBotao(cena, LARGURA / 2 + 150, yb, 270, 76, 'Cancelar', 0x6b5a4a, fechar));
    } else {
      botoes.add(criarBotao(cena, LARGURA / 2, yb, 280, 76, 'Fechar', 0x6b5a4a, fechar));
    }
  };
  desenhar();
}
