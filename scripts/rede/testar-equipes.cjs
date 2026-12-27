// Joga o versus entre equipes (2x2 ou 3x3 com testa) com um navegador por pessoa, tocando na tela, com um
// servidor de salas local. Confere se os aparelhos ficam iguais, inclusive depois de uma queda, da
// volta do anfitrião e da revanche.
// Rode com: node scripts/rede/testar-equipes.cjs [pasta dos prints] [em-pe|deitada] [4|6 pessoas] [falas]
// Com "falas", para depois de conferir as falas prontas (na testa e na mão de todos).
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');
const { PeerServer } = require('peer');

const [pasta = '/tmp/prints-equipes', posicao = 'em-pe', quantos = '4', parte = ''] = process.argv.slice(2);
const N = Number(quantos);
const PORTA_SALAS = 9143;
const PORTA_JOGO = 5208;
const URL_JOGO = `http://localhost:${PORTA_JOGO}/`;
const TELA = posicao === 'deitada' ? { width: 844, height: 390 } : { width: 390, height: 780 };
const NOMES = ['Henrique', 'Maria Clara', 'Tio Beto', 'Joana', 'Seu Valdomiro', 'Guri'];
const RETRATOS = ['capataz', 'comadre', 'tropeiro', 'castelhano', 'domador', 'posteiro'];
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Ajudantes que rodam dentro da página: acham um botão pelo texto, como o jogador faz. */
const AJUDANTES = () => {
  const cena = () => window.trucatro?.scene.getScenes(true)[0];
  const naTela = (c, x, y) => {
    const cam = c.cameras.main;
    cam.preRender();
    const r = window.trucatro.canvas.getBoundingClientRect();
    const k = r.width / window.trucatro.canvas.width;
    return { x: r.left + (x - cam.worldView.x) * cam.zoom * k, y: r.top + (y - cam.worldView.y) * cam.zoom * k };
  };
  const botoes = () => {
    const c = cena();
    const lista = [];
    const andar = (objs, fundo) => {
      for (const o of objs) {
        if (o.visible === false) continue;
        const f = Math.max(fundo, o.depth ?? 0);
        if (o.type === 'Text' && o.parentContainer?.input?.enabled) lista.push({ o, f });
        if (o.list) andar(o.list, f);
      }
    };
    if (c) andar(c.children.list, 0);
    // Com um painel aberto, só valem os botões dele.
    const topo = Math.max(0, ...(c?.children.list ?? []).filter((o) => (o.depth ?? 0) >= 100 && o.depth < 200 && o.list).map((o) => o.depth));
    return lista.filter((b) => b.f >= topo).reverse();
  };
  window.rotulos = () => botoes().map((b) => b.o.text);
  window.botao = (rotulo) => {
    const b = botoes().find((x) => x.o.text === rotulo);
    if (!b) return null;
    const m = b.o.parentContainer.getWorldTransformMatrix();
    return naTela(cena(), m.tx, m.ty);
  };
  /** O texto do balão de fala que está na tela. */
  window.fala = () => cena().children.list.filter((o) => o.depth === 105 && o.list).at(-1)?.list.find((o) => o.type === 'Text')?.text ?? null;
  window.ponto = (x, y) => naTela(cena(), x, y);
  window.tela = () => cena()?.sys.settings.key;
  window.carta = (qual) => {
    const c = cena();
    if (window.tela() !== 'luta-equipes' || !c.possoJogar()) return null;
    const jogadas = c.luta.acoesValidas(c.eu).filter((a) => a.tipo === 'jogar');
    if (!jogadas.length) return null;
    const p = c.posicoes.get(c.chave(c.eu, jogadas[qual % jogadas.length].carta));
    return p ? naTela(c, p.x, p.y) : null;
  };
  window.resumo = () => {
    const c = cena();
    if (window.tela() !== 'luta-equipes') return { tela: window.tela() };
    const l = c.equipes.luta;
    return { tela: 'luta-equipes', lances: l?.lances.length, naTela: c.luta.lances.length, placar: l?.placar, vencedor: l?.vencedor, testa: !!c.testa, vazas: c.vazasFechadas(), fim: !!c.refazerFim, ligada: c.sessao.ligada, pode: c.possoJogar() };
  };
  window.foto = () => JSON.stringify(cena().sessao.equipes.fotografia());
};

(async () => {
  mkdirSync(pasta, { recursive: true });
  PeerServer({ port: PORTA_SALAS, host: '127.0.0.1', path: '/' });
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA_JOGO), '--strictPort'], {
    env: { ...process.env, VITE_SERVIDOR_SALAS: `localhost:${PORTA_SALAS}` },
    stdio: 'ignore',
  });
  const erros = [];
  const paginas = [];
  let navegador;
  let falhou = false;
  const foto = (p, nome) => p.screenshot({ path: `${pasta}/${nome}.png` });
  try {
    for (let i = 0; !(await fetch(URL_JOGO).then((r) => r.ok, () => false)); i++) {
      if (i > 100) throw new Error('O vite não subiu.');
      await dormir(200);
    }
    navegador = await chromium.launch({ args: ['--use-gl=swiftshader', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'] });
    const vigiar = (p, nome) => {
      p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}\n${e.stack}`));
      p.on('console', (m) => m.type() === 'error' && !m.text().includes('Failed to load') && erros.push(`${nome}: ${m.text()}`));
    };
    const nova = async (i, busca = '') => {
      const ctx = await navegador.newContext({ viewport: TELA, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      const p = await ctx.newPage();
      vigiar(p, NOMES[i]);
      await p.addInitScript(([nome, retrato]) => {
        localStorage.setItem('trucatro.config.v1', JSON.stringify({ velocidade: 'rapida' }));
        localStorage.setItem('trucatro.versus.perfil.v1', JSON.stringify({ nome, retrato }));
      }, [NOMES[i], RETRATOS[i]]);
      await p.addInitScript(AJUDANTES);
      await p.goto(URL_JOGO + busca);
      return p;
    };
    const tocar = (p, ponto) => p.touchscreen.tap(ponto.x, ponto.y);
    const botao = async (p, rotulo, limite = 40000) => {
      for (const fim = Date.now() + limite; Date.now() < fim; await dormir(120)) {
        if (!(await p.evaluate((r) => window.botao(r), rotulo).catch(() => null))) continue;
        await dormir(250); // painel ainda entrando
        const ponto = await p.evaluate((r) => window.botao(r), rotulo);
        if (ponto) return tocar(p, ponto);
      }
      await foto(p, 'erro-botao');
      throw new Error(`Não achei o botão "${rotulo}". Há: ${await p.evaluate(() => window.rotulos().join(' | '))}`);
    };
    const ate = async (oQue, f, limite = 60000) => {
      for (const fim = Date.now() + limite; Date.now() < fim; await dormir(150)) if (await f().catch(() => false)) return;
      throw new Error(`Não aconteceu: ${oQue}. ${JSON.stringify(await Promise.all(paginas.map((p) => p.evaluate(() => window.resumo()).catch(String))))}`);
    };
    const todosEm = (tela) => ate(`todos em ${tela}`, async () => (await Promise.all(paginas.map((p) => p.evaluate(() => window.tela())))).every((t) => t === tela));
    const iguais = async (quando) => {
      await ate(`aparelhos iguais ${quando}`, async () => new Set(await Promise.all(paginas.map((p) => p.evaluate(() => window.foto())))).size === 1);
      console.log('ok  aparelhos iguais', quando);
    };

    // Reunir a turma: um cria, um digita o código, os outros chegam pelo convite.
    const casa = await nova(0);
    paginas.push(casa);
    await botao(casa, 'Contra amigos');
    await ate('escolha do formato', () => casa.evaluate(() => window.tela() === 'amigos'));
    await dormir(300);
    await foto(casa, '02-amigos');
    await tocar(casa, await casa.evaluate((n) => {
      const c = window.trucatro.scene.getScenes(true)[0];
      const jogar = c.children.list.filter((o) => o.list?.some((t) => t.text === 'Jogar'))[n === 4 ? 1 : 2];
      return window.ponto(jogar.x, jogar.y);
    }, N));
    await botao(casa, 'Criar sala');
    await ate('sala aberta', () => casa.evaluate(() => window.trucatro.scene.getScene('sala-equipes').sessao?.sala.estado === 'esperando'));
    const codigo = await casa.evaluate(() => window.trucatro.scene.getScene('sala-equipes').sessao.sala.codigo);
    const segundo = await nova(1);
    paginas.push(segundo);
    await ate('tela inicial', () => segundo.evaluate(() => window.tela() === 'inicio'));
    await ate('a arte chegar', () => segundo.evaluate(() => window.trucatro.registry.get('carregado')));
    await segundo.evaluate((n) => window.trucatro.scene.getScenes(true)[0].scene.start('sala-equipes', { n }), N);
    await botao(segundo, 'Entrar com código');
    for (const d of codigo) await botao(segundo, d);
    await ate('segundo na sala', () => casa.evaluate(() => window.trucatro.scene.getScene('sala-equipes').sessao.equipes.estado.perfis[1] !== null));
    await dormir(400);
    await foto(casa, '03-sala-esperando');
    const chegam = [];
    for (let i = 2; i < N; i++) chegam.push(nova(i, `?${N === 4 ? '2x2' : '3x3'}=${codigo}`));
    paginas.push(...(await Promise.all(chegam)));
    await ate('sala completa', () => casa.evaluate(() => window.trucatro.scene.getScene('sala-equipes').sessao.equipes.completa));
    await iguais('na sala de espera');
    // O último troca de lugar com o segundo lugar da mesa.
    const ultimo = paginas[N - 1];
    const antes = await casa.evaluate(() => window.foto());
    await tocar(ultimo, await ultimo.evaluate(() => {
      const c = window.trucatro.scene.getScene('sala-equipes');
      const alvo = c.children.list.filter((o) => o.type === 'Rectangle' && o.input)[0];
      return window.ponto(alvo.x, alvo.y);
    }));
    await ate('troca de lugar', async () => (await casa.evaluate(() => window.foto())) !== antes);
    await iguais('depois de trocar de lugar');
    await dormir(400);
    await foto(casa, '04-sala-completa');
    await foto(ultimo, '05-sala-convidado');

    await botao(casa, 'Começar');
    await todosEm('luta-equipes');
    await dormir(900);
    await foto(casa, '06-vs');

    // Jogar até o fim. Quem está na vez às vezes canta; os outros respondem.
    const fotos = new Set();
    let toques = 0;
    let caiu = false;
    let voltou = false;
    /** Cada um manda uma fala, e quem a vê na tela é quem deve. Depois, um recado só para os parceiros. */
    const conferirFalas = async (tipo) => {
      const FALAS = ['Bem jogado!', 'Te conheço, tchê!', 'Quá quá quá!', 'Que sorte, hein?', 'Mas bah!', 'Escapei por pouco'];
      const lugares = await Promise.all(paginas.map((p) => p.evaluate(() => window.trucatro.scene.getScene('luta-equipes').eu)));
      for (const [i, p] of paginas.entries()) {
        await botao(p, 'Falar');
        if (i < 2) await dormir(300), await foto(p, `17-${tipo}-gaveta-${i}`);
        await botao(p, FALAS[i]);
        await ate('a minha fala na tela', () => p.evaluate((f) => window.fala() === f, FALAS[i]));
        await dormir(500);
        const viram = await Promise.all(paginas.map((q) => q.evaluate(() => window.fala())));
        if (i < 3) await Promise.all([0, 1].map((k) => foto(paginas[k], `18-${tipo}-fala-de-${i}-vista-por-${k}`)));
        viram.forEach((v, k) => {
          const deve = tipo === 'mao' || (lugares[k] - lugares[i] + N) % 2 === 0 || (lugares[k] - lugares[i] + N) % N === N / 2;
          if ((v === FALAS[i]) !== deve) throw new Error(`Fala de ${lugares[i]} vista por ${lugares[k]}: ${v}`);
        });
        await dormir(2700);
      }
      console.log('ok  falas prontas,', tipo);
    };
    const jogarAteOFim = async (limite) => {
      for (const fim = Date.now() + limite; ; ) {
        if (Date.now() > fim) throw new Error('A luta não acabou a tempo: ' + JSON.stringify(await Promise.all(paginas.map((p) => p.evaluate(() => window.resumo())))));
        const estados = await Promise.all(paginas.map((p) => p.evaluate(() => window.resumo())));
        if (estados.every((e) => e.fim)) return;
        const e0 = estados[0];
        const tipo = e0.testa ? 'testa' : 'mao';
        if (!fotos.has('falas-' + tipo) && e0.vazas >= 1 && estados.every((e) => !e.fim && e.testa === e0.testa && e.naTela === e.lances) && !(await casa.evaluate(() => window.trucatro.scene.getScene('luta-equipes').ocupado))) {
          fotos.add('falas-' + tipo);
          await conferirFalas(tipo);
          if (parte === 'falas' && tipo === 'mao') return;
        }
        for (const v of [1, 2]) {
          if (e0.vazas >= v && e0.naTela === e0.lances && !fotos.has(tipo + v)) {
            fotos.add(tipo + v);
            await foto(casa, `10-${tipo}-vaza-${v}`);
          }
        }
        if (!caiu && e0.lances >= 7) {
          // Um convidado fecha o jogo no meio da mão e volta pelo botão.
          caiu = true;
          const p = paginas[2];
          await p.reload();
          await ate('anfitrião nota a queda', () => casa.evaluate(() => !window.resumo().ligada));
          await dormir(500);
          await foto(casa, '11-sem-sinal');
          await p.evaluate(() => 0);
          await ate('tela inicial de novo', () => p.evaluate(() => window.tela() === 'inicio' && window.trucatro.registry.get('carregado')));
          await p.evaluate((n) => window.trucatro.scene.getScenes(true)[0].scene.start('sala-equipes', { n }), N);
          await botao(p, `Voltar para a sala ${codigo}`);
          await todosEm('luta-equipes');
          await iguais('depois de um convidado cair e voltar');
          continue;
        }
        if (caiu && !voltou && e0.lances >= 14 && e0.vencedor === null) {
          // O anfitrião fecha o jogo e reabre a sala.
          voltou = true;
          await casa.reload();
          await ate('convidado nota a queda', () => paginas[1].evaluate(() => !window.resumo().ligada));
          await ate('tela inicial de novo', () => casa.evaluate(() => window.tela() === 'inicio' && window.trucatro.registry.get('carregado')));
          await casa.evaluate((n) => window.trucatro.scene.getScenes(true)[0].scene.start('sala-equipes', { n }), N);
          await botao(casa, `Voltar para a sala ${codigo}`);
          await dormir(600);
          await foto(casa, '12-anfitriao-voltando');
          await ate('luta de volta', () => casa.evaluate(() => window.tela() === 'luta-equipes'));
          await iguais('depois de o anfitrião cair e voltar');
          continue;
        }
        await Promise.all(paginas.map(async (p, i) => {
          const rotulos = await p.evaluate(() => window.rotulos());
          const tem = (r) => rotulos.includes(r);
          let alvo = null;
          if (tem('Continuar') && !tem('Sair da sala')) {
            const nome = estados[i].testa ? '13-resumo-testa' : '14-resumo-mao';
            if (i === 0 && !fotos.has(nome)) {
              await dormir(300);
              fotos.add(nome);
              await foto(p, nome);
            }
            alvo = 'Continuar';
          } else if (tem('Topo')) {
            if (!fotos.has('baralho')) fotos.add('baralho'), await foto(p, '15-pergunta-baralho');
            alvo = 'Topo';
          } else if (tem('Perguntar')) alvo = 'Perguntar';
          else if (tem('Quero')) {
            if (i === 0 && !fotos.has('resposta')) fotos.add('resposta'), await foto(p, '16-responder');
            alvo = Math.random() < 0.7 ? 'Quero' : tem('Não quero') ? 'Não quero' : 'Quero';
          } else if (tem('Truco') && Math.random() < 0.15) alvo = 'Truco';
          else if (tem('Envido') && Math.random() < 0.5) alvo = 'Envido';
          else if (tem('Envido…') && Math.random() < 0.25) alvo = 'Envido…';
          else if (tem('Flor') && Math.random() < 0.5) alvo = 'Flor';
          else if (tem('Ir ao baralho') && !estados[i].testa && !fotos.has('baralho') && Math.random() < 0.2) alvo = 'Ir ao baralho';
          const ponto = alvo ? await p.evaluate((r) => window.botao(r), alvo) : await p.evaluate((k) => window.carta(k), Math.floor(Math.random() * 3));
          if (!ponto) return;
          await tocar(p, ponto);
          toques++;
        }));
        await dormir(120);
      }
    };
    await jogarAteOFim(N === 6 ? 1500000 : 900000);
    if (parte === 'falas') {
      if (erros.length) throw new Error('Erros nas páginas:\n' + erros.join('\n'));
      await navegador.close();
      vite.kill();
      process.exit(0);
    }
    await iguais('no fim da luta');
    await dormir(1500);
    await foto(casa, '20-fim');
    await foto(paginas[1], '21-fim-outro');
    for (const p of paginas) {
      await tocar(p, await p.evaluate(() => window.ponto(360, 700))); // mostra tudo de uma vez
      await botao(p, 'Revanche');
    }
    await ate('revanche', async () => (await Promise.all(paginas.map((p) => p.evaluate(() => window.resumo())))).every((e) => e.lances === 0 && !e.fim));
    await iguais('na revanche');
    // Alguém sai: todos ficam sabendo.
    await paginas[1].evaluate(() => window.trucatro.scene.getScene('luta-equipes').sairDaSala());
    await ate('aviso da saída', () => casa.evaluate(() => window.trucatro.scene.getScene('luta-equipes').acabouSala === 'saiu'));
    await dormir(500);
    await foto(casa, '22-alguem-saiu');
    console.log(`ok  luta inteira com ${N} navegadores, ${toques} toques, queda de convidado: ${caiu}, volta do anfitrião: ${voltou}`);
    if (erros.length) throw new Error('Erros nas páginas:\n' + erros.join('\n'));
  } catch (e) {
    falhou = true;
    console.error('FALHOU', e.message, erros.slice(0, 5).join('\n'));
    for (const [i, p] of paginas.entries()) await foto(p, `erro-${i}`).catch(() => {});
  } finally {
    await navegador?.close();
    vite.kill();
  }
  process.exit(falhou ? 1 : 0);
})();
