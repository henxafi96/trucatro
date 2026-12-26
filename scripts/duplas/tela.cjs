// Situações difíceis da dupla e do trio, tocadas na tela com um navegador por pessoa: pular com prenda,
// mates e causos, chefes que mexem na mão, girar o celular, mala no Bolicho e fim de corrida.
// As do trio terminam em 3. Cada uma começa de uma corrida salva montada na hora, e no fim os aparelhos têm de
// estar iguais, sem erro na página.
// Rode com: node scripts/duplas/tela.cjs [pasta dos prints] [em-pe|deitada] [situações, com vírgula]
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const [pasta = '/tmp/prints-tela', posicao = 'em-pe', quais = ''] = process.argv.slice(2);
// Cada posição usa portas próprias, para as duas poderem rodar ao mesmo tempo.
const PORTA_SALAS = Number(process.env.PORTA_SALAS ?? (posicao === 'deitada' ? 9143 : 9142));
const PORTA_JOGO = PORTA_SALAS - 3900;
const URL_JOGO = `http://localhost:${PORTA_JOGO}/`;
const EM_PE = { width: 390, height: 780 };
const DEITADA = { width: 844, height: 390 };
const TELA = posicao === 'deitada' ? DEITADA : EM_PE;
const OUTRA_TELA = posicao === 'deitada' ? EM_PE : DEITADA;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Ajudantes de dentro da página: acham na tela um texto que dá para tocar. */
const AJUDANTES = () => {
  const cenas = () => window.trucatro.scene.getScenes(true);
  const naTela = (cena, x, y) => {
    const cam = cena.cameras.main;
    cam.preRender();
    const r = window.trucatro.canvas.getBoundingClientRect();
    const k = r.width / window.trucatro.canvas.width;
    return { x: r.left + (x - cam.worldView.x) * cam.zoom * k, y: r.top + (y - cam.worldView.y) * cam.zoom * k };
  };
  const textos = (cena) => {
    const lista = [];
    const andar = (objs, fundo) => {
      for (const o of objs) {
        if (o.visible === false) continue;
        const f = Math.max(fundo, o.depth ?? 0);
        if (o.type === 'Text') lista.push({ o, f });
        if (o.list) andar(o.list, f);
      }
    };
    andar(cena.children.list, 0);
    return lista;
  };
  /** Onde tocar no texto. `solto`: vale também texto que não é botão (cartões do Bolicho). */
  window.achar = (rotulo, solto = false, comeca = false) => {
    for (const cena of cenas()) {
      const todos = textos(cena);
      const topo = Math.max(0, ...todos.filter((t) => t.f >= 100 && t.f < 200 && t.o.parentContainer?.input).map((t) => t.f));
      for (const { o, f } of todos.reverse()) {
        if (!(comeca ? o.text.startsWith(rotulo) : o.text === rotulo) || f < topo) continue;
        if (!solto && !o.parentContainer?.input?.enabled) continue;
        const m = o.getWorldTransformMatrix();
        const onde = naTela(cena, m.tx, m.ty);
        // Painel comprido rola: só serve o que está à vista.
        if (onde.x < 0 || onde.y < 0 || onde.x > innerWidth || onde.y > innerHeight) continue;
        return onde;
      }
    }
    return null;
  };
  window.cena = () => cenas()[0];
  window.cartaDaMao = (k) => {
    const c = window.cena();
    const carta = c?.mao?.cartasNaMao(0)[k];
    const p = carta && c.posicoes.get(carta);
    return p ? naTela(c, p.x, p.y) : null;
  };
  window.possoJogar = () => {
    const c = window.cena();
    if (!['mesa', 'mesa-dupla'].includes(c?.sys.settings.key) || !c.mao || c.ocupado || c.painel || c.gloriaExibida !== null) return false;
    return c.acoesAgora().some((a) => a.tipo === 'jogar') && !c.sessao?.esperandoResposta && !c.mao.terminada;
  };
  window.sessaoDupla = () => import('/src/jogo/dupla.ts').then((m) => m.duplaAberta()?.sessao ?? null);
};

/** Monta uma corrida salva dentro da página. `preparo` mexe na `CorridaDupla` antes de guardar. */
const montar = async (p, preparo) =>
  p.evaluate(async (fonte) => {
    const { CorridaDupla } = await import('/src/regras/index.ts');
    return new Function('CorridaDupla', `return (${fonte})(CorridaDupla)`)(CorridaDupla).paraDados();
  }, preparo.toString());

const pagoOito = (chefe, extra) => `(CorridaDupla) => {
  const d = new CorridaDupla(4242);
  for (const c of d.corridas) { c.pago = 8; c.mesaIndice = 2; c.pila = 30; c.chefes[7] = '${chefe}'; (${extra})(c); }
  return d;
}`;

const pagoOitoTrio = (chefe, extra = '(c) => {}') => `(CorridaDupla) => {
  const d = new CorridaDupla(4242, ['normal', 'florido', 'miudo']);
  for (const c of d.corridas) { c.pago = 8; c.mesaIndice = 2; c.pila = 30; c.chefes[7] = '${chefe}'; (${extra})(c); }
  return d;
}`;
/** Uma mesa contra um chefe a três: fotos da testa, da mão de seis e dos resumos, jogando até `maos` mãos. */
const chefeATres = (chefe, maos = 4) => ({
  pessoas: 3,
  salvo: pagoOitoTrio(chefe),
  async jogar(m) {
    const { a, todos, foto } = m;
    await foto('0-antes');
    await sentar(m);
    const vistas = new Set();
    for (const fim = Date.now() + 200000; ; await dormir(120)) {
      if (Date.now() > fim) throw new Error(`Não chegou à mão ${maos}: ${JSON.stringify(await m.estado(a))}`);
      const e = await m.estado(a);
      if (e.fim || e.maos >= maos) break;
      const vazas = await a.evaluate(() => { const c = window.cena(); return c.mao && !c.painel && !c.ocupado && !c.sessao.preparando ? c.mao.vazas.length : null; });
      const resumo = await a.evaluate(() => !!window.achar('Continuar'));
      const nome = resumo ? `${e.maos}-resumo` : vazas !== null ? `${e.maos + 1}-${e.maos % 2 ? 'seis' : 'testa'}-vaza${vazas}` : null;
      if (nome && !vistas.has(nome) && vistas.size < 12) {
        vistas.add(nome);
        await foto(nome);
      }
      for (const p of todos) if (!(await jogarCarta(m, p))) await seguirAdiante(m, p);
    }
    await dormir(1500);
    await foto('9-fim');
  },
});

const SITUACOES = {
  /** Os dois pulam o Peão, escolhem a prenda um depois do outro e abrem a mala. */
  pular: {
    salvo: `(CorridaDupla) => {
      for (let s = 1; ; s++) {
        const d = new CorridaDupla(s);
        const antes = d.paraDados();
        d.lance({ tipo: 'pular' });
        if (d.corridas.every((c) => c.prendas.some((p) => p.tipo === 'mala'))) return { paraDados: () => antes };
      }
    }`,
    async jogar({ a, b, foto, tocarEm, espera }) {
      const pular = posicao === 'deitada' ? 'Pular · ganha prenda' : 'Pular';
      const pedirPular = async (p) => {
        await tocarEm(p, pular);
        await dormir(500);
        await tocarEm(p, 'Pular'); // a confirmação
      };
      await pedirPular(a);
      await espera(b, (s) => s.querDoParceiro === 'pular');
      await foto('1-um-quer-pular');
      await pedirPular(b);
      for (const p of [a, b]) await espera(p, (s) => s.corrida.fase === 'prenda');
      await dormir(700);
      await foto('2-prendas');
      for (const p of [a, b]) {
        const mala = await p.evaluate(() => window.sessaoDupla().then((s) => s.corrida.prendas.findIndex((x) => x.tipo === 'mala')));
        const nome = await p.evaluate((i) => import('/src/regras/index.ts').then((m) => window.sessaoDupla().then((s) => m.NOME_MALA[s.corrida.prendas[i].mala])), mala);
        await tocarEm(p, `${nome} de graça`);
        await dormir(800);
        await foto(p === a ? '3-mala-do-anfitriao' : '4-mala-do-convidado');
        await tocarEm(p, 'Levar');
        await dormir(800);
      }
      await foto('5-proxima-mesa');
      for (const p of [a, b]) await espera(p, (s) => s.dupla.prontos && s.corrida.mesaIndice === 1);
    },
  },

  /** Mates, causos de mão e de mesa contra o Boitatá; vitória, e "Outra corrida em dupla" com um tocando antes. */
  boitata: {
    salvo: pagoOito('boitata', `(c) => { c.causos = ['ferrador', 'contrabandista']; for (const k of ['envido', 'flor', 'truco', 'vaza', 'mao']) c.niveis[k] = 1; c.amuletos = []; }`),
    async jogar(m) {
      const { a, b, foto, tocarEm, espera } = m;
      await sentar(m);
      for (const p of [a, b]) await maoPronta(m, p);
      await foto('1-comeco-da-mao');
      await tocarEm(a, 'Mate (', false, true);
      await dormir(300);
      await m.tocarCarta(a, 0);
      await m.tocarCarta(a, 1);
      await dormir(300);
      await foto('2-escolhendo-troca');
      await tocarEm(a, 'Trocar 2');
      await espera(b, (s) => s.dupla.quantosLances >= 2);
      await dormir(500);
      await foto('3-parceiro-tomou-mate');
      await b.evaluate(() => window.cena().mostrarCausos());
      await dormir(500);
      await foto('4-causos');
      await tocarEm(b, 'Escolher cartas');
      await dormir(300);
      await m.tocarCarta(b, 1);
      await dormir(200);
      await tocarEm(b, 'Usar');
      await espera(a, (s) => s.corridaDoParceiro.causos.length === 1);
      await dormir(400);
      await foto('5-causo-usado');
      await m.iguais();
      await jogarAteOFim(m);
    },
  },

  /** Um pede para ir ao baralho e o outro topa, até a derrota; depois o anfitrião pede outra corrida antes. */
  mula: {
    salvo: pagoOito('mula_sem_cabeca', '(c) => {}'),
    async jogar(m) {
      const { a, b, foto, tocarEm } = m;
      await sentar(m);
      // Como se a dupla tivesse escolhido os baralhos nesta mesma abertura do jogo.
      for (const p of [a, b]) await p.evaluate(() => window.sessaoDupla().then((s) => (s.meuBaralho = s.baralhoDoParceiro = 'normal')));
      let fotos = 0;
      for (const fim = Date.now() + 150000; ; await dormir(150)) {
        if (Date.now() > fim) throw new Error('A derrota não chegou.');
        if ((await m.estado(a)).fim) break;
        for (const [p, outro] of [[a, b], [b, a]]) {
          if (!(await p.evaluate(() => window.possoJogar()))) {
            await seguirAdiante(m, p);
            continue;
          }
          const ir = await p.evaluate(() => window.achar('Ir ao\nbaralho') ?? window.achar('Ir ao baralho'));
          if (!ir) {
            await m.tocarCarta(p, 0);
            continue;
          }
          await m.tocar(p, ir);
          await tocarEm(p, 'Perguntar', false, false, 4000);
          if (!fotos++) {
            await dormir(500);
            await foto('1-pedido-de-baralho');
          }
          await tocarEm(outro, 'Topo', false, false, 6000);
          if (fotos > 1) continue;
          fotos++;
          // Para não jogar dez mãos iguais, os adversários passam a 1 tento do fim nos dois aparelhos.
          for (const q of [a, b]) {
            for (let k = 0; k < 100 && !(await q.evaluate(() => window.achar('Continuar'))); k++) await dormir(120);
            await q.evaluate(() => window.sessaoDupla().then((s) => {
              const { mesa } = s.dupla;
              for (const x of [mesa, ...mesa.lugares]) x.tentosAdversario = mesa.alvoAdversario - 1;
            }));
          }
        }
      }
      await dormir(3000);
      await foto('2-derrota');
      await outraCorrida(m, a, b);
    },
  },

  /** Teiniaguá, girando o celular em cada momento da mão. */
  girar: {
    salvo: pagoOito('teiniagua', `(c) => { c.causos = ['ferrador']; }`),
    async jogar(m) {
      const { a, b, foto, tocarEm } = m;
      const girar = async (p, tela) => (await p.setViewportSize(tela), await dormir(900));
      await sentar(m);
      for (const p of [a, b]) await maoPronta(m, p);
      await girar(a, OUTRA_TELA);
      await foto('1-girou-no-preparo');
      await tocarEm(a, 'Mate (', false, true);
      await dormir(200);
      await m.tocarCarta(a, 0);
      await girar(a, TELA);
      await foto('2-girou-escolhendo-troca');
      await tocarEm(a, 'Trocar 1');
      await dormir(600);
      await b.evaluate(() => window.cena().mostrarCausos());
      await dormir(400);
      await girar(b, OUTRA_TELA);
      await foto('3-girou-com-painel');
      await tocarEm(b, 'Fechar');
      let girou = 0;
      let resumo = false;
      for (const fim = Date.now() + 90000; ; await dormir(150)) {
        if (Date.now() > fim) throw new Error('A mão não acabou depois de girar.');
        if (!resumo && (await a.evaluate(() => !!window.achar('Continuar')))) {
          resumo = true;
          await girar(a, OUTRA_TELA);
          await foto('5-girou-no-resumo');
        }
        const e = await m.estado(a);
        if (e.maos >= 1 && resumo) break;
        for (const p of [a, b]) {
          if (await p.evaluate(() => window.possoJogar())) {
            await m.tocarCarta(p, 0);
            // Gira com a carta ainda no ar.
            if (girou++ < 2) {
              await p.setViewportSize(girou === 1 ? OUTRA_TELA : TELA);
              await dormir(700);
              await foto(`4-girou-com-carta-no-ar-${girou}`);
            }
          } else if (!(await p.evaluate(() => !!window.achar('Continuar')))) await seguirAdiante(m, p);
        }
      }
      for (const p of [a, b]) await tocarEm(p, 'Continuar', false, false, 15000);
      for (const p of [a, b]) await maoPronta(m, p, 2);
      await foto('6-mao-seguinte');
    },
  },

  /** No Bolicho: um compra a mala enquanto o outro já quer sentar, e volta ao Bolicho depois de sair. */
  mala: {
    salvo: `(CorridaDupla) => {
      const d = new CorridaDupla(99);
      for (const c of d.corridas) { c.mesaIndice = 0; c.pago = 2; c.fase = 'bolicho'; c.pila = 60; c.gerarOferta(); }
      return d;
    }`,
    async jogar(m) {
      const { a, b, foto, tocarEm, espera } = m;
      await dormir(600);
      await foto('1-bolicho');
      await tocarEm(b, 'Seguir viagem');
      await dormir(700);
      await tocarEm(b, 'Sentar à mesa');
      await tocarEm(a, 'Mala de mascate', true);
      await dormir(400);
      await tocarEm(a, 'Comprar · ', false, true);
      await dormir(800);
      await foto('2-mala-aberta-e-o-outro-quer-sentar');
      if (await a.evaluate(() => window.sessaoDupla().then((s) => !!s.corrida.malaAberta))) {
        const levar = await a.evaluate(() => window.achar('Levar') ?? window.achar('Não levar nada'));
        await m.tocar(a, levar);
        await dormir(600);
      }
      await tocarEm(b, 'Voltar ao Bolicho');
      await espera(a, (s) => s.corridaDoParceiro.fase === 'bolicho' && s.querDoParceiro === null);
      await dormir(500);
      await foto('3-voltou-ao-bolicho');
      for (const p of [a, b]) await tocarEm(p, 'Seguir viagem');
      await sentar(m);
      for (const p of [a, b]) await maoPronta(m, p);
      await foto('4-na-mesa');
    },
  },

  /** O Lobisomem na terceira mão (lua cheia), com o aviso na tela dos dois. */
  lobisomem: {
    salvo: pagoOito('lobisomem', '(c) => {}'),
    async jogar(m) {
      const { a, b, foto } = m;
      await sentar(m);
      for (const fim = Date.now() + 120000; ; await dormir(120)) {
        if (Date.now() > fim) throw new Error('A terceira mão não chegou.');
        const e = await m.estado(a);
        if (e.fim) return;
        if (e.maos >= 2 && (await a.evaluate(() => window.cena().mao && !window.cena().mao.terminada && !window.cena().ocupado && !window.cena().painel))) break;
        for (const p of [a, b]) if (!(await jogarCarta(m, p))) await seguirAdiante(m, p);
      }
      await dormir(500);
      await foto('1-lua-cheia');
    },
  },
};

Object.assign(SITUACOES, {
  fantasma3: chefeATres('fantasma_tropeiro', 2),
  porca3: chefeATres('porca_dos_sete_leitoes', 3),
  noiva3: chefeATres('noiva_da_serra', 2),
  maedagua3: chefeATres('mae_dagua', 2),
  baile3: chefeATres('baile_dos_enforcados', 3),
  lobisomem3: chefeATres('lobisomem', 3),

  /** Jogo de uma pessoa: o aviso de cada chefe durante uma mão (a mesa em dupla herda essa tela). */
  avisos1: {
    pessoas: 1,
    salvo: null,
    async jogar(m) {
      const { a, foto, tocarEm } = m;
      for (let i = 0; i < 100 && !(await a.evaluate(() => window.trucatro && !!window.achar('Nova corrida'))); i++) await dormir(200);
      for (const chefe of ['porca_dos_sete_leitoes', 'noiva_da_serra', 'lobisomem', 'boitata', 'baile_dos_enforcados']) {
        await a.evaluate(async (qual) => {
          const { Corrida, aleatorioComSemente } = await import('/src/regras/index.ts');
          const c = new Corrida(aleatorioComSemente(7));
          Object.assign(c, { pago: 8, mesaIndice: 2, pila: 30 });
          c.chefes[7] = qual;
          window.cena().scene.start('caminho', { corrida: c });
        }, chefe);
        await tocarEm(a, 'Enfrentar o chefe');
        await tocarEm(a, 'Sentar à mesa');
        const vistas = new Set();
        for (const fim = Date.now() + 60000; Date.now() < fim; await dormir(120)) {
          const e = await a.evaluate(() => { const c = window.cena(); return c.mao && !c.ocupado && !c.painel ? { maos: c.mesa.historico.length, vazas: c.mao.vazas.length } : null; });
          if (e && (e.maos >= 1 || e.vazas >= 3)) {
            await foto(`${chefe}-ultima`);
            break;
          }
          if (e && !vistas.has(e.vazas)) {
            vistas.add(e.vazas);
            await dormir(500);
            await foto(`${chefe}-vaza${e.vazas}`);
          }
          if (!(await jogarCarta(m, a))) await seguirAdiante(m, a);
        }
      }
    },
  },

  /** Antes de a corrida existir: um convidado fecha o jogo na escolha do baralho e volta; depois o anfitrião fecha. */
  escolha3: {
    pessoas: 3,
    salvo: null,
    async jogar(m) {
      const { a, b, c, todos, foto, tocarEm } = m;
      const presentes = (p) => p.evaluate(() => import('/src/jogo/dupla.ts').then((x) => x.duplaAberta()?.sala.presentes?.length ?? 0));
      const digitar = async (p, codigo) => {
        await tocarEm(p, 'Em trio');
        await tocarEm(p, 'Entrar com código');
        await dormir(400);
        for (const d of codigo) await tocarEm(p, d);
      };
      const criar = async () => {
        await tocarEm(a, 'Em trio');
        await tocarEm(a, 'Criar sala');
        for (let i = 0; i < 100; i++, await dormir(200)) {
          const codigo = await a.evaluate(() => import('/src/jogo/dupla.ts').then((x) => (x.duplaAberta()?.sala.estado === 'esperando' ? x.duplaAberta().sala.codigo : null)));
          if (codigo) return codigo;
        }
        throw new Error('A sala não abriu.');
      };
      const juntos = async () => {
        for (let i = 0; i < 200; i++, await dormir(200)) if ((await Promise.all(todos.map(presentes))).every((n) => n === 3)) return;
        throw new Error(`Os três não se juntaram: ${await Promise.all(todos.map(presentes))}`);
      };
      const escolher = async (p) => {
        await tocarEm(p, 'Escolher baralho');
        await tocarEm(p, 'Jogar com este');
        await dormir(500);
      };
      let codigo = await criar();
      for (const p of [b, c]) await digitar(p, codigo);
      await juntos();
      await escolher(a);
      await c.reload();
      await dormir(10500);
      await foto('1-convidado-caiu-na-escolha');
      await digitar(c, codigo);
      await juntos();
      await foto('2-convidado-voltou');
      await a.reload();
      await dormir(10500);
      await foto('3-anfitriao-caiu-na-escolha');
      codigo = await criar();
      for (const p of [b, c]) {
        await tocarEm(p, 'Sair da sala');
        await tocarEm(p, 'Entrar com código');
        await dormir(400);
        for (const d of codigo) await tocarEm(p, d);
      }
      await juntos();
      for (const p of todos) await escolher(p);
      for (const p of todos) await m.espera(p, (s) => s.corrida.pago === 1);
      await foto('5-comecou');
    },
  },

  /** Volta à corrida com o Jogador 3 digitando o código em vez de tocar em "Continuar". */
  codigo3: {
    pessoas: 3,
    salvo: pagoOitoTrio('boitata'),
    async entrar({ a, b, c, foto, tocarEm }, codigo) {
      const continuar = async (p) => {
        await tocarEm(p, 'Em trio');
        await tocarEm(p, 'Continuar (pago ', false, true);
      };
      await continuar(a);
      await dormir(1500);
      await tocarEm(c, 'Em trio');
      await dormir(400);
      await foto('1-opcoes');
      await tocarEm(c, 'Entrar com código');
      await dormir(400);
      for (const d of codigo) await tocarEm(c, d);
      await dormir(3000);
      await foto('2-entrou-pelo-codigo');
      await continuar(b);
      await dormir(6000);
      await foto('3-o-outro-continuou');
    },
    async jogar(m) {
      await m.foto('4-ligados');
      const lugares = await Promise.all(m.todos.map((p) => p.evaluate(() => window.sessaoDupla().then((s) => s.lugar))));
      if (String(lugares) !== '0,2,4') throw new Error(`Lugares trocados: ${lugares}`);
    },
  },

  /** Bolicho a três: compra, um que já quer sentar, um que volta, e a mesa seguinte. */
  bolicho3: {
    pessoas: 3,
    salvo: `(CorridaDupla) => {
      const d = new CorridaDupla(99, ['normal', 'florido', 'miudo']);
      for (const c of d.corridas) { c.mesaIndice = 0; c.pago = 2; c.fase = 'bolicho'; c.pila = 60; c.gerarOferta(); }
      return d;
    }`,
    async jogar(m) {
      const { a, b, c, todos, foto, tocarEm } = m;
      await dormir(600);
      await foto('1-bolicho');
      await tocarEm(c, 'Seguir viagem');
      await dormir(600);
      await tocarEm(c, 'Sentar à mesa');
      await dormir(600);
      await foto('2-um-ja-quer-sentar');
      await tocarEm(b, 'Seguir viagem');
      await tocarEm(b, 'Sentar à mesa');
      await dormir(600);
      await foto('3-dois-querem-sentar');
      await tocarEm(c, 'Voltar ao Bolicho');
      await dormir(600);
      await foto('4-um-voltou-ao-bolicho');
      await tocarEm(c, 'Seguir viagem');
      await tocarEm(c, 'Sentar à mesa');
      await tocarEm(a, 'Seguir viagem');
      await tocarEm(a, 'Sentar à mesa');
      for (const p of todos) await tocarEm(p, 'Sentar à mesa').catch(() => {});
      for (const p of todos) await maoPronta(m, p);
      await foto('5-na-mesa');
    },
  },

  /** Vitória da corrida inteira a três e "Outra corrida em trio" com um tocando antes. */
  vitoria3: {
    pessoas: 3,
    salvo: pagoOitoTrio('boitata', `(c) => { for (const k of ['envido', 'flor', 'truco', 'vaza', 'mao']) c.niveis[k] = 100000; }`),
    async jogar(m) {
      const { a, b, c, todos, foto, tocarEm } = m;
      await sentar(m);
      for (const fim = Date.now() + 200000; ; await dormir(120)) {
        if (Date.now() > fim) throw new Error(`A corrida não acabou: ${JSON.stringify(await m.estado(a))}`);
        if ((await m.estado(a)).fim) break;
        for (const p of todos) if (!(await jogarCarta(m, p))) await seguirAdiante(m, p);
      }
      await dormir(3000);
      await foto('1-fim');
      console.log(`        fim: ${(await m.estado(a)).fim}`);
      const escolher = async (p) => {
        await tocarEm(p, 'Outra corrida em trio');
        await tocarEm(p, 'Escolher baralho');
        await tocarEm(p, 'Jogar com este');
        await dormir(1200);
      };
      await escolher(a);
      await foto('2-anfitriao-pediu-outra');
      await escolher(c);
      await foto('3-dois-pediram');
      await escolher(b);
      for (const p of todos) await m.espera(p, (s) => !!s.dupla && !s.dupla.fim && s.corrida.pago === 1);
      await dormir(600);
      await foto('4-corrida-nova');
    },
  },

  /** No meio da testa: o anfitrião fecha o jogo e volta; depois os dois convidados ao mesmo tempo. */
  queda3: {
    pessoas: 3,
    salvo: pagoOitoTrio('boitata'),
    async jogar(m) {
      const { a, b, c, todos, foto, tocarEm } = m;
      const voltar = async (p) => {
        await tocarEm(p, 'Em trio');
        await tocarEm(p, 'Continuar (pago ', false, true);
      };
      const seguemIguais = async () => {
        for (const p of todos) await m.espera(p, (s) => s.ligada, 40000);
        await dormir(1500);
        await m.iguais();
      };
      await sentar(m);
      for (const p of todos) await maoPronta(m, p);
      for (let k = 0; k < 6; k++, await dormir(150)) for (const p of todos) await seguirAdiante(m, p);
      await a.reload();
      await dormir(10500);
      await foto('1-anfitriao-caiu');
      await voltar(a);
      await seguemIguais();
      await foto('2-anfitriao-voltou');
      for (const p of todos) await jogarCarta(m, p);
      await dormir(800);
      await Promise.all([b.reload(), c.reload()]);
      await dormir(10500);
      await foto('3-convidados-cairam');
      await voltar(c);
      await dormir(2500);
      await foto('4-um-voltou');
      await voltar(b);
      await seguemIguais();
      await foto('5-todos-voltaram');
      const antes = (await m.estado(a)).maos;
      for (const fim = Date.now() + 90000; ; await dormir(120)) {
        if (Date.now() > fim) throw new Error('A mão não andou depois das quedas.');
        const e = await m.estado(a);
        if (e.fim || e.maos > antes) break;
        for (const p of todos) if (!(await jogarCarta(m, p))) await seguirAdiante(m, p);
      }
    },
  },

  /** Gira os aparelhos na testa, no resumo e na mão de seis. */
  girar3: {
    pessoas: 3,
    salvo: pagoOitoTrio('teiniagua', `(c) => { c.causos = ['ferrador']; }`),
    async jogar(m) {
      const { a, b, todos, foto, tocarEm } = m;
      const girar = async (p, tela) => (await p.setViewportSize(tela), await dormir(900));
      await sentar(m);
      for (const p of todos) await maoPronta(m, p);
      await girar(a, OUTRA_TELA);
      await foto('1-girou-no-preparo');
      // Quem é mão não tem o botão "Pronto": joga direto.
      await seguirAdiante(m, a);
      await b.evaluate(() => window.cena().mostrarCausos());
      await dormir(400);
      await girar(b, OUTRA_TELA);
      await foto('2-girou-com-painel');
      await tocarEm(b, 'Fechar');
      let girou = 0;
      let resumo = false;
      for (const fim = Date.now() + 120000; ; await dormir(150)) {
        if (Date.now() > fim) throw new Error('A mão de seis não chegou depois de girar.');
        if (!resumo && (await a.evaluate(() => !!window.achar('Continuar')))) {
          resumo = true;
          await girar(a, TELA);
          await foto('4-girou-no-resumo');
        }
        const e = await m.estado(a);
        if (e.fim || (e.maos === 1 && (await a.evaluate(() => { const c = window.cena(); return c.mao?.dupla?.n === 6 && c.mao.vazas.length > 0 && !c.ocupado && !c.sessao.preparando; })))) break;
        for (const p of todos) {
          if (await jogarCarta(m, p)) {
            if (girou++ < 2) {
              await p.setViewportSize(girou === 1 ? TELA : OUTRA_TELA);
              await dormir(700);
              await foto(`3-girou-com-carta-no-ar-${girou}`);
            }
          } else await seguirAdiante(m, p);
        }
      }
      await girar(a, OUTRA_TELA);
      await foto('5-girou-na-mao-de-seis');
    },
  },
});

async function sentar({ a, todos, tocarEm, estado }) {
  await dormir(400);
  const rotulo = (await estado(a)).chefe ? 'Enfrentar o chefe' : 'Sentar à mesa';
  for (const p of todos) await tocarEm(p, rotulo);
  for (const p of todos) {
    for (let i = 0; i < 100 && (await estado(p)).tela !== 'mesa-dupla'; i++) await dormir(100);
    await tocarEm(p, 'Sentar à mesa');
  }
}
async function maoPronta(m, p, maos = 0) {
  for (let i = 0; i < 150; i++, await dormir(120)) {
    if (await p.evaluate(() => { const c = window.cena(); return !!c.mao && c.mao === c.mesa.maoAtual && !c.ocupado && !c.painel; })) return;
  }
  throw new Error(`A mão ${maos + 1} não chegou a uma das telas.`);
}
async function jogarCarta(m, p) {
  if (!(await p.evaluate(() => window.possoJogar()))) return false;
  // A primeira que pode sair: a Noiva, por exemplo, prende uma carta.
  const k = await p.evaluate(() => {
    const c = window.cena();
    const podem = c.acoesAgora().filter((x) => x.tipo === 'jogar').map((x) => x.carta);
    return c.mao.cartasNaMao(0).findIndex((x) => podem.includes(x));
  });
  await m.tocarCarta(p, Math.max(0, k));
  return true;
}
async function seguirAdiante(m, p) {
  for (const r of ['Topo', 'Pronto', 'Continuar', 'Quero']) {
    const onde = await p.evaluate((x) => window.achar(x), r);
    if (onde) return m.tocar(p, onde);
  }
}
async function jogarAteOFim(m) {
  const { a, b, foto } = m;
  for (const fim = Date.now() + 200000; ; await dormir(120)) {
    if (Date.now() > fim) throw new Error(`A corrida não acabou: ${JSON.stringify(await m.estado(a))}`);
    if ((await m.estado(a)).fim) break;
    for (const p of [a, b]) if (!(await jogarCarta(m, p))) await seguirAdiante(m, p);
  }
  await dormir(3000);
  await foto('6-fim');
  await outraCorrida(m, b, a);
}
/** Um toca antes em "Outra corrida" e escolhe o baralho; o outro ainda está vendo o resultado. */
async function outraCorrida(m, primeiro, segundo) {
  const { foto, tocarEm } = m;
  await tocarEm(primeiro, 'Outra corrida em dupla');
  await tocarEm(primeiro, 'Escolher baralho');
  await tocarEm(primeiro, 'Jogar com este');
  await dormir(1500);
  await foto('7-um-pediu-outra');
  const { tela, fim } = await m.estado(segundo);
  if (tela !== 'mesa-dupla' || !fim) throw new Error(`Quem ainda via o resultado foi tirado da tela: está em "${tela}".`);
  await tocarEm(segundo, 'Outra corrida em dupla');
  await tocarEm(segundo, 'Escolher baralho');
  await tocarEm(segundo, 'Jogar com este');
  for (const p of [primeiro, segundo]) await m.espera(p, (s) => !!s.dupla && !s.dupla.fim && s.corrida.pago === 1);
  await dormir(600);
  await foto('8-corrida-nova');
}

(async () => {
  mkdirSync(pasta, { recursive: true });
  PeerServer({ port: PORTA_SALAS, host: '127.0.0.1', path: '/' });
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA_JOGO), '--strictPort'], {
    env: { ...process.env, VITE_SERVIDOR_SALAS: `localhost:${PORTA_SALAS}` },
    stdio: 'ignore',
  });
  let navegador;
  let falhas = 0;
  try {
    for (let i = 0; !(await fetch(URL_JOGO).then((r) => r.ok, () => false)); i++) {
      if (i > 100) throw new Error('O vite não subiu.');
      await dormir(200);
    }
    navegador = await chromium.launch({ args: ['--use-gl=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    const nomes = quais ? quais.split(',') : Object.keys(SITUACOES);
    for (const [i, nome] of nomes.entries()) {
      const { salvo, jogar, entrar, pessoas = 2 } = SITUACOES[nome];
      const QUEM = ['anfitrião', 'convidado', 'convidado 2'];
      const erros = [];
      const nova = async (quem) => {
        const ctx = await navegador.newContext({ viewport: TELA, hasTouch: true, isMobile: true, deviceScaleFactor: 1 });
        const p = await ctx.newPage();
        p.on('pageerror', (e) => erros.push(`${quem}: ${e.message}\n${(e.stack ?? '').split('\n').slice(1, 4).join('\n')}`));
        p.on('console', (m) => m.type() === 'error' && !m.text().includes('Failed to load') && erros.push(`${quem}: ${m.text()}`));
        await p.addInitScript(() => localStorage.setItem('trucatro.config.v1', JSON.stringify({ velocidade: 'rapida' })));
        await p.addInitScript(AJUDANTES);
        await p.goto(URL_JOGO);
        return p;
      };
      const todos = [];
      for (const quem of QUEM.slice(0, pessoas)) todos.push(await nova(quem));
      const [a, b, c] = todos;
      const m = {
        a,
        b,
        c,
        todos,
        foto: async (n) => {
          for (const [k, p] of todos.entries()) await p.screenshot({ path: `${pasta}/${nome}-${n}-${'abc'[k]}.png` });
        },
        tocar: (p, onde) => p.touchscreen.tap(onde.x, onde.y),
        tocarCarta: async (p, k) => {
          const onde = await p.evaluate((x) => window.cartaDaMao(x), k);
          if (!onde) throw new Error(`Não achei a carta ${k} na tela.`);
          await p.touchscreen.tap(onde.x, onde.y);
          await dormir(150);
        },
        tocarEm: async (p, rotulo, solto = false, comeca = false, limite = 15000) => {
          for (const fim = Date.now() + limite; Date.now() < fim; await dormir(120)) {
            const args = [rotulo, solto, comeca];
            const visto = await p.evaluate((x) => window.trucatro && window.achar(...x), args).catch(() => null);
            if (!visto) continue;
            await dormir(250); // painel ainda entrando
            const onde = (await p.evaluate((x) => window.achar(...x), args)) ?? visto;
            return p.touchscreen.tap(onde.x, onde.y);
          }
          throw new Error(`Não achei "${rotulo}" na tela do ${QUEM[todos.indexOf(p)]}.`);
        },
        espera: async (p, cond, limite = 12000) => {
          for (let k = 0; k < limite / 120; k++, await dormir(120)) {
            if (await p.evaluate((f) => window.sessaoDupla().then((s) => !!s?.dupla && !!new Function('s', `return (${f})(s)`)(s)), cond.toString())) return;
          }
          throw new Error(`Esperei demais por: ${cond}`);
        },
        estado: (p) =>
          p.evaluate(() =>
            window.sessaoDupla().then((s) => ({
              tela: window.cena()?.sys.settings.key,
              fim: s?.dupla?.fim ?? null,
              chefe: s?.dupla ? s.corrida.chefeAtual : null,
              maos: s?.dupla?.mesa?.historico.length ?? 0,
              gloria: s?.dupla?.mesa?.gloria ?? 0,
              tentos: s?.dupla?.mesa?.tentosAdversario ?? 0,
            })),
          ),
        iguais: async () => {
          const retrato = (p) => p.evaluate(() => window.sessaoDupla().then((s) => (s?.dupla ? JSON.stringify(s.dupla.paraDados()) : '')));
          let x, y;
          for (let k = 0; k < 40; k++, await dormir(150)) {
            const [meu, ...outros] = await Promise.all(todos.map(retrato));
            [x, y] = [meu, outros.find((o) => o !== meu)];
            if (y === undefined) return;
          }
          const onde = [...x].findIndex((c, k) => c !== y[k]);
          throw new Error(`Os aparelhos ficaram diferentes: …${x.slice(onde - 80, onde + 80)}… e …${y.slice(onde - 80, onde + 80)}…`);
        },
      };
      try {
        const dados = salvo && (await montar(a, salvo));
        const codigo = String(7001 + i);
        const trio = pessoas === 3;
        for (const [k, p] of (dados ? todos : []).entries()) {
          // No trio, o save do anfitrião diz de que aparelho é cada lugar.
          const aparelhos = trio && k === 0 ? { 2: 'aparelho-b', 4: 'aparelho-c' } : undefined;
          await p.evaluate((id) => localStorage.setItem('trucatro.aparelho.v1', id), `aparelho-${'abc'[k]}`);
          const guardada = { codigo, anfitriao: k === 0, lugar: k * 2, aparelhos, dados };
          await p.evaluate(([chave, d]) => localStorage.setItem(chave, JSON.stringify(d)), [trio ? 'trucatro.trio.v1' : 'trucatro.dupla.v1', guardada]);
          if (entrar) continue;
          await m.tocarEm(p, trio ? 'Em trio' : 'Em dupla');
          await m.tocarEm(p, 'Continuar (pago ', false, true);
        }
        await entrar?.(m, codigo);
        if (dados) for (const p of todos) await m.espera(p, (s) => s.ligada, 30000);
        await jogar(m);
        await m.iguais();
        if (erros.length) throw new Error('Houve erro na página.');
        console.log(`ok      ${nome}`);
      } catch (e) {
        falhas++;
        console.log(`FALHOU  ${nome}: ${e.message.split('\n')[0]}`);
        await m.foto('99-falha').catch(() => {});
      }
      for (const e of [...new Set(erros)].slice(0, 4)) console.log(`        ${e.replace(/\n/g, '\n        ')}`);
      for (const p of todos) await p.context().close();
    }
  } catch (e) {
    falhas++;
    console.error('FALHOU', e.message.split('\n')[0]);
  } finally {
    await navegador?.close();
    vite.kill();
  }
  process.exit(falhas ? 1 : 0);
})();
