// Joga uma corrida em dupla (ou em trio) em dois (ou três) navegadores de verdade, tocando nos botões da tela, com um
// servidor de salas local. Confere se os aparelhos ficam iguais, inclusive depois de uma queda.
// Rode com: node scripts/rede/testar-dupla.cjs [pasta dos prints] [em-pe|deitada] [mesas] [2|3 pessoas]
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const [pasta = '/tmp/prints-dupla', posicao = 'em-pe', mesas = '2', quantos = '2'] = process.argv.slice(2);
const TRIO = quantos === '3';
const ENTRADA = TRIO ? 'Em trio' : 'Em dupla';
const CHAVE = TRIO ? 'trucatro.trio.v1' : 'trucatro.dupla.v1';
// Cada variação tem portas próprias. O Vite só aceita um servidor por projeto: rode uma de cada vez.
const VARIACAO = (TRIO ? 2 : 0) + (posicao === 'deitada' ? 1 : 0);
const PORTA_SALAS = 9133 + VARIACAO;
const PORTA_JOGO = 5198 + VARIACAO;
const URL_JOGO = `http://localhost:${PORTA_JOGO}/`;
const TELA = posicao === 'deitada' ? { width: 844, height: 390 } : { width: 390, height: 780 };
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Ajudantes que rodam dentro da página: acham um botão pelo texto, como o jogador faz. */
const AJUDANTES = () => {
  const naTela = (cena, x, y) => {
    const cam = cena.cameras.main;
    cam.preRender();
    const r = window.trucatro.canvas.getBoundingClientRect();
    const k = r.width / window.trucatro.canvas.width;
    return { x: r.left + (x - cam.worldView.x) * cam.zoom * k, y: r.top + (y - cam.worldView.y) * cam.zoom * k };
  };
  const cenas = () => window.trucatro.scene.getScenes(true);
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
  window.botao = (rotulo) => {
    for (const cena of cenas()) {
      const todos = textos(cena);
      const topo = Math.max(0, ...todos.filter((t) => t.f >= 100 && t.f < 200 && t.o.parentContainer?.input).map((t) => t.f));
      for (const { o, f } of todos.reverse()) {
        if (o.text !== rotulo || f < topo || !o.parentContainer?.input?.enabled) continue;
        const m = o.parentContainer.getWorldTransformMatrix();
        return naTela(cena, m.tx, m.ty);
      }
    }
    return null;
  };
  window.minhaCarta = () => {
    const cena = cenas()[0];
    if (cena?.sys.settings.key !== 'mesa-dupla' || !cena.mao || cena.ocupado || cena.painel || cena.gloriaExibida !== null) return null;
    const jogada = cena.acoesAgora().find((a) => a.tipo === 'jogar');
    if (!jogada || cena.sessao.esperandoResposta || cena.mao.terminada) return null;
    const p = cena.posicoes.get(jogada.carta);
    return p ? naTela(cena, p.x, p.y) : null;
  };
  /** Quantas vazas já fecharam na mão de seis em jogo, ou `null` se não é uma. */
  window.maoDeSeis = () => {
    const c = cenas()[0];
    return c?.mao?.dupla?.n === 6 && !c.ocupado && !c.painel ? c.mao.vazas.filter((v) => v.vencedor !== undefined).length : null;
  };
  window.tela = () => cenas()[0]?.sys.settings.key;
};

(async () => {
  mkdirSync(pasta, { recursive: true });
  PeerServer({ port: PORTA_SALAS, host: '127.0.0.1', path: '/' });
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA_JOGO), '--strictPort'], {
    env: { ...process.env, VITE_SERVIDOR_SALAS: `localhost:${PORTA_SALAS}` },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let saidaDoVite = '';
  for (const c of [vite.stdout, vite.stderr]) c.on('data', (d) => (saidaDoVite = (saidaDoVite + d).slice(-2000)));
  const erros = [];
  let navegador;
  let falhou = false;
  let paginas = [];
  try {
    for (let i = 0; ; i++) {
      if (await fetch(URL_JOGO).then((r) => r.ok, () => false)) break;
      if (vite.exitCode !== null) throw new Error('O vite fechou: ' + saidaDoVite);
      if (i > 100) throw new Error('O vite não subiu. ' + saidaDoVite);
      await dormir(200);
    }
    navegador = await chromium.launch({ args: ['--use-gl=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    const nova = async (nome) => {
      const ctx = await navegador.newContext({ viewport: TELA, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      const p = await ctx.newPage();
      p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}\n${e.stack}`));
      p.on('console', (m) => m.type() === 'error' && !m.text().includes('Failed to load') && erros.push(`${nome}: ${m.text()}`));
      await p.addInitScript(() => localStorage.setItem('trucatro.config.v1', JSON.stringify({ velocidade: 'rapida' })));
      await p.addInitScript(AJUDANTES);
      await p.goto(URL_JOGO);
      return p;
    };
    const foto = (p, nome) => p.screenshot({ path: `${pasta}/${nome}.png` });
    const tocar = async (p, ponto) => p.touchscreen.tap(ponto.x, ponto.y);
    const botao = async (p, rotulo, limite = 25000) => {
      for (const fim = Date.now() + limite; Date.now() < fim; await dormir(120)) {
        const ponto = await p.evaluate((r) => window.trucatro && window.botao(r), rotulo).catch(() => null);
        if (!ponto) continue;
        await dormir(250); // painel ainda entrando
        const certo = (await p.evaluate((r) => window.botao(r), rotulo)) ?? ponto;
        return tocar(p, certo);
      }
      throw new Error(`Não achei o botão "${rotulo}"`);
    };
    const nomes = TRIO ? ['anfitrião', 'convidado 1', 'convidado 2'] : ['anfitrião', 'convidado'];
    for (const n of nomes) paginas.push(await nova(n));
    const [a, b] = paginas;
    const convidados = paginas.slice(1);

    await botao(a, ENTRADA);
    await dormir(500);
    await foto(a, '01-dupla');
    await botao(a, 'Criar sala');
    let codigo = null;
    for (let i = 0; i < 100 && !codigo; i++) {
      await dormir(200);
      codigo = await a.evaluate(() => import('/src/jogo/dupla.ts').then((m) => (m.duplaAberta()?.sala.estado === 'esperando' ? m.duplaAberta().sala.codigo : null)));
    }
    await dormir(300);
    await foto(a, '02-codigo');
    for (const [i, p] of convidados.entries()) {
      await botao(p, ENTRADA);
      await botao(p, 'Entrar com código');
      await dormir(400);
      await botao(p, codigo[0]);
      await dormir(300);
      if (i === 0) await foto(p, '03-digitar');
      for (const d of codigo.slice(1)) await botao(p, d);
      if (TRIO && i === 0) {
        await dormir(1500);
        await foto(a, '03b-falta-um');
        await foto(p, '03c-convidado-espera');
      }
    }
    await botao(a, 'Escolher baralho');
    await botao(a, 'Jogar com este');
    await dormir(600);
    await foto(a, '04-esperando-baralho');
    for (const p of convidados) {
      await botao(p, 'Escolher baralho');
      await botao(p, 'Jogar com este');
    }
    await dormir(1200);
    await foto(a, '05-caminho');

    const estado = (p) =>
      p.evaluate(() => import('/src/jogo/dupla.ts').then((m) => {
        const s = m.duplaAberta()?.sessao;
        return { tela: window.tela(), etapa: s?.dupla?.etapa ?? -1, lances: s?.dupla?.quantosLances ?? 0, fim: s?.dupla?.fim ?? null, ligada: s?.ligada, dados: s?.dupla ? JSON.stringify(s.dupla.paraDados()) : '' };
      }));
    const ORDEM = ['Topo', 'Pronto', 'Continuar', 'Ir ao Bolicho', 'Seguir viagem', 'Sentar à mesa', 'Enfrentar o Patrão', 'Enfrentar o chefe', 'Quero'];
    const fotos = new Set();
    let caiu = false;
    let parado = 0;
    let antes = '';
    for (const fim = Date.now() + 180000 * (1 + Number(mesas)); ; ) {
      if (Date.now() > fim) throw new Error('Demorou demais.');
      for (const [i, p] of paginas.entries()) {
        const quem = 'abc'[i];
        const e = await estado(p);
        const vezDeFoto = `${e.tela}-${quem}-${e.tela === 'mesa-dupla' ? Math.min(12, e.lances) : 'x'}`;
        if (e.etapa <= 2 && !fotos.has(vezDeFoto)) {
          fotos.add(vezDeFoto);
          await foto(p, `10-${vezDeFoto}`);
        }
        const deSeis = await p.evaluate(() => window.maoDeSeis());
        if (deSeis !== null && !fotos.has(`seis-${quem}-${deSeis}`)) {
          fotos.add(`seis-${quem}-${deSeis}`);
          await foto(p, `15-mao-de-seis-${quem}-${deSeis}`);
        }
        // Uma fala por tipo de mão: chega aos parceiros com a careta.
        const tipoDeMao = await p.evaluate(() => { const c = window.trucatro.scene.getScenes(true)[0]; return window.minhaCarta() && c.mao.vazas.length ? (c.mao.dupla ? 'todos' : 'testa') : null; });
        if (i === 1 && tipoDeMao && !fotos.has(`fala-${tipoDeMao}`)) {
          fotos.add(`fala-${tipoDeMao}`);
          await botao(p, 'Falar');
          await dormir(300);
          await foto(p, `16-gaveta-${tipoDeMao}`);
          await botao(p, 'Escapei por pouco');
          await dormir(600);
          const viram = await Promise.all(paginas.map((q) => q.evaluate(() => window.trucatro.scene.getScenes(true)[0].children.list.some((o) => o.depth === 105 && o.list?.some((t) => t.text === 'Escapei por pouco')))));
          await Promise.all(paginas.map((q, k) => foto(q, `17-fala-${tipoDeMao}-vista-por-${k}`)));
          if (viram.includes(false)) throw new Error(`Fala não chegou: ${viram}`);
          console.log('ok  fala pronta,', tipoDeMao);
          await dormir(2600);
        }
        const carta = await p.evaluate(() => window.minhaCarta());
        if (carta) {
          await tocar(p, carta);
          continue;
        }
        for (const r of ORDEM) {
          const ponto = await p.evaluate((x) => window.botao(x), r);
          if (!ponto) continue;
          if (r === 'Continuar' && !fotos.has(`resumo-${quem}`)) {
            fotos.add(`resumo-${quem}`);
            await dormir(300);
            await foto(p, `20-resumo-${quem}`);
          }
          await tocar(p, ponto);
          break;
        }
      }
      await dormir(150);
      const [ea, eb] = [await estado(a), await estado(b)];
      const agora = `${ea.tela}${eb.tela}${ea.etapa}-${ea.lances}`;
      parado = agora === antes ? parado + 1 : 0;
      antes = agora;
      if (parado > 90) throw new Error(`Travou em ${JSON.stringify([ea, eb].map(({ dados, ...x }) => x))}`);
      if (!caiu && ea.etapa === 1 && ea.lances >= 5) {
        // O convidado fecha o jogo no meio da mão e volta por "Continuar".
        caiu = true;
        await b.reload();
        await dormir(10500);
        await foto(a, '30-parceiro-caiu');
        await botao(b, ENTRADA);
        await dormir(400);
        await foto(b, '31-continuar');
        const rotulo = await b.evaluate((k) => { const c = JSON.parse(localStorage.getItem(k)); return `Continuar (pago ${c.dados.jogadores[1].corrida.pago})`; }, CHAVE);
        await botao(b, rotulo);
        await dormir(2500);
        await foto(b, '32-voltou');
        console.log('ok  convidado fechou o jogo e voltou para a mão');
      }
      if (ea.fim || ea.etapa >= Number(mesas) * 2) {
        for (let i = 0; i < 40; i++) {
          if ((await Promise.all(convidados.map(estado))).every((e) => e.etapa === ea.etapa)) break;
          await dormir(200);
        }
        const [x, ...outros] = await Promise.all(paginas.map(estado));
        const semConta = (d) => { const j = JSON.parse(d); return JSON.stringify([j.semente, j.etapa, j.jogadores.map((q) => [q.corrida.pago, q.corrida.gloriaTotal, q.corrida.mesasVencidas])]); };
        for (const y of outros) if (semConta(x.dados) !== semConta(y.dados)) throw new Error(`Os aparelhos ficaram diferentes:\n${semConta(x.dados)}\n${semConta(y.dados)}`);
        await dormir(2500);
        await foto(a, '40-fim-a');
        await foto(b, '40-fim-b');
        console.log(`ok  ${Math.floor(x.etapa / 2)} mesas jogadas, aparelhos iguais, ${x.fim ?? 'corrida em andamento'}`);
        break;
      }
    }
    if (erros.length) throw new Error(`Erros na página:\n${[...new Set(erros)].join('\n')}`);
  } catch (e) {
    falhou = true;
    console.error('FALHOU', e.message);
    if (erros.length) console.error([...new Set(erros)].slice(0, 5).join('\n'));
    for (const [i, p] of paginas.entries()) await p.screenshot({ path: `${pasta}/99-falha-${i}.png` }).catch(() => {});
  } finally {
    await navegador?.close();
    vite.kill();
  }
  process.exit(falhou ? 1 : 0);
})();
