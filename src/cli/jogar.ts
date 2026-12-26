// Partida de teste no terminal: você (jogador 0) contra o bot Peão, até 12 tentos.
// Rode com: npm run jogar

import { createInterface } from 'node:readline/promises';
import { stdin, stdout } from 'node:process';
import { botPeao } from '../ia/bot';
import {
  type Acao,
  type Evento,
  type Jogador,
  type Mao,
  Partida,
  calcularGloria,
  nomeCarta,
  pontosEnvido,
  pontosFlor,
  temFlor,
} from '../regras';

const NOMES_CANTO: Record<string, string> = {
  envido: 'Envido',
  real_envido: 'Real envido',
  falta_envido: 'Falta envido',
  flor: 'Flor',
  contraflor: 'Contraflor',
  contraflor_resto: 'Contraflor e o resto',
  truco: 'Truco',
  retruco: 'Retruco',
  vale_quatro: 'Vale quatro',
};

const quem = (j: Jogador) => (j === 0 ? 'Você' : 'Peão');

function descreverAcao(a: Acao): string {
  switch (a.tipo) {
    case 'jogar':
      return `Jogar ${nomeCarta(a.carta)}`;
    case 'cantar':
      return `Cantar ${NOMES_CANTO[a.canto]}`;
    case 'quero':
      return 'Quero';
    case 'nao_quero':
      return 'Não quero';
    case 'ir_ao_baralho':
      return 'Ir ao baralho';
  }
}

function descreverEvento(e: Evento): string | null {
  switch (e.tipo) {
    case 'jogou':
      return `${quem(e.jogador)} jogou ${nomeCarta(e.carta)}.`;
    case 'cantou':
      return `${quem(e.jogador)}: "${NOMES_CANTO[e.canto]}!"`;
    case 'quis':
      return `${quem(e.jogador)}: "Quero!"`;
    case 'nao_quis':
      return `${quem(e.jogador)}: "Não quero."`;
    case 'foi_ao_baralho':
      return `${quem(e.jogador)} foi ao baralho.`;
    case 'vaza':
      return e.vencedor === null
        ? `Vaza ${e.indice + 1}: parda.`
        : `Vaza ${e.indice + 1}: ${quem(e.vencedor)} venceu.`;
    case 'pontos':
      return `  +${e.pontos} tento(s) para ${quem(e.jogador)} (${e.motivo.replaceAll('_', ' ')}).`;
    case 'saci':
      return `  O Saci trocou ${nomeCarta(e.sai)} por ${nomeCarta(e.entra)}!`;
    case 'fim':
      return null;
  }
}

async function main() {
  const rl = createInterface({ input: stdin, output: stdout });
  const linhas = rl[Symbol.asyncIterator]();
  const perguntar = async (texto: string): Promise<string> => {
    stdout.write(texto);
    const r = await linhas.next();
    if (r.done) process.exit(0);
    return r.value;
  };
  const partida = new Partida({ alvo: 12 });
  let gloriaTotal = 0;
  console.log('\n=== Pago Assombrado: partida de teste contra o Peão (12 tentos) ===\n');

  while (!partida.terminada) {
    const mao: Mao = partida.novaMao();
    let lidos = 0;
    const minhas = mao.cartasIniciais[0];
    console.log(`\n--- Nova mão. Placar: Você ${partida.placar[0]} x ${partida.placar[1]} Peão ---`);
    console.log(`${mao.mao === 0 ? 'Você é mão.' : 'O Peão é mão.'}`);
    console.log(`Suas cartas: ${minhas.map(nomeCarta).join(', ')}`);
    console.log(
      temFlor(minhas)
        ? `Você tem FLOR (${pontosFlor(minhas)}).`
        : `Seu envido: ${pontosEnvido(minhas)}.`,
    );

    while (!mao.terminada) {
      for (; lidos < mao.eventos.length; lidos++) {
        const t = descreverEvento(mao.eventos[lidos]!);
        if (t) console.log(t);
      }
      if (mao.quemDecide === 1) {
        mao.aplicar(botPeao(mao));
        continue;
      }
      const acoes = mao.acoesValidas();
      console.log('');
      acoes.forEach((a, i) => console.log(`  ${i + 1}) ${descreverAcao(a)}`));
      let escolha: Acao | undefined;
      while (!escolha) {
        const r = await perguntar('Sua escolha: ');
        escolha = acoes[Number(r) - 1];
      }
      mao.aplicar(escolha);
    }
    for (; lidos < mao.eventos.length; lidos++) {
      const t = descreverEvento(mao.eventos[lidos]!);
      if (t) console.log(t);
    }
    console.log(`Cartas do Peão: ${mao.cartasIniciais[1].map(nomeCarta).join(', ')}`);
    const g = calcularGloria(mao, 0);
    gloriaTotal += g.gloria;
    console.log(
      `Glória nesta mão: (${g.lastro} + 20 × ${g.tentos}) × ${g.gana} = ${g.gloria}  |  Total: ${gloriaTotal}`,
    );
    partida.encerrarMao();
  }

  console.log(
    `\n=== Fim! ${partida.vencedor === 0 ? 'Você venceu' : 'O Peão venceu'}: ${partida.placar[0]} x ${partida.placar[1]}. Glória total: ${gloriaTotal} ===\n`,
  );
  rl.close();
}

main();
