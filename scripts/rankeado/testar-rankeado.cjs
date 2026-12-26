// Joga o rankeado com dois navegadores e um servidor local: fila, partida inteira, tempo esgotado,
// sala com amigo, recuperação de conta e recados. Precisa do Playwright com Chromium.
// Rode com: node scripts/rankeado/testar-rankeado.cjs [pasta das telas]
const { spawn } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const { chromium } = require('playwright');

const pasta = process.argv[2] ?? '/tmp/rankeado';
mkdirSync(pasta, { recursive: true });
const URL_JOGO = 'http://localhost:5198/';
const URL_SERVIDOR = 'http://localhost:9300';
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function ate(p, f, oQue, limite = 30000, arg) {
  const fim = Date.now() + limite;
  while (Date.now() < fim) {
    if (await p.evaluate(f, arg)) return;
    await dormir(100);
  }
  await p.screenshot({ path: `${pasta}/falha.png` });
  console.error(await p.evaluate(() => {
    const c = window.trucatro.scene.getScene('luta');
    return JSON.stringify({ cenas: window.trucatro.scene.getScenes(true).map((x) => x.scene.key), painel: !!c.painel, ocupado: c.ocupado, enviando: c.mao?.enviando, terminada: c.mao?.terminada, naMao: c.mao === c.luta?.mao, quem: c.mao?.quemDecide, eu: c.eu, fim: c.luta?.fim, vista: c.luta?.vista });
  }));
  throw new Error(`Não aconteceu: ${oQue}`);
}
const naCena = (p, chave) => ate(p, (c) => window.trucatro?.scene.isActive(c), `cena ${chave}`, 60000, chave);
/** Toca no botão com este texto, procurando de cima para baixo na lista de desenho. */
const tocar = (p, rotulo) =>
  p.evaluate((r) => {
    const cena = window.trucatro.scene.getScenes(true)[0];
    const achar = (lista) => {
      for (const o of [...lista].reverse()) {
        if (!o.list) continue;
        const dentro = achar(o.list);
        if (dentro) return dentro;
        if (o.input && o.list.some((x) => x.text?.replace('\n', ' ') === r)) return o;
      }
    };
    const b = achar(cena.children.list);
    if (!b) throw new Error(`Sem botão "${r}"`);
    b.emit('pointerdown', { x: 0, y: 0 });
    b.emit('pointerup', { x: 0, y: 0 });
  }, rotulo);

/** Joga sozinho: a cada volta, faz um lance válido ou passa o resumo. */
const jogarSozinho = (p) =>
  p.evaluate(() => {
    clearInterval(window.auto);
    window.auto = setInterval(() => {
      const c = window.trucatro.scene.getScene('luta');
      if (!window.trucatro.scene.isActive('luta') || !c.mao || c.refazerFim) return;
      if (c.painel && c.mao.terminada) return c.continuar();
      if (c.painel || c.ocupado || c.mao !== c.luta.mao || c.mao.quemDecide !== c.eu) return;
      const a = c.mao.acoesValidas().filter((x) => !(x.tipo === 'cantar' && /falta|resto/.test(x.canto)) && x.tipo !== 'ir_ao_baralho');
      if (a.length) c.aplicar(a[Math.floor(Math.random() * a.length)]);
    }, 60);
  });

(async () => {
  const processos = [
    spawn('npx', ['tsx', 'scripts/rankeado/servidor-local.ts', '9300'], { stdio: 'inherit', detached: true }),
    spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', '5198', '--strictPort'], { env: { ...process.env, VITE_SERVIDOR_JOGO: URL_SERVIDOR }, stdio: 'ignore', detached: true }),
  ];
  let navegador;
  let falhou = false;
  const erros = [];
  try {
    for (const u of [URL_JOGO, `${URL_SERVIDOR}/teste/recados`]) {
      for (let i = 0; !(await fetch(u).then((r) => r.ok, () => false)); i++) {
        if (i > 100) throw new Error(`${u} não subiu.`);
        await dormir(200);
      }
    }
    navegador = await chromium.launch();
    const abrir = async (nome, retrato, tela, endereco = URL_JOGO) => {
      const ctx = await navegador.newContext({ viewport: tela, hasTouch: true });
      await ctx.addInitScript(([n, r]) => {
        if (!localStorage.getItem('trucatro.versus.perfil.v1')) localStorage.setItem('trucatro.versus.perfil.v1', JSON.stringify({ nome: n, retrato: r }));
        localStorage.setItem('trucatro.config.v1', JSON.stringify({ velocidade: 'rapida', sons: false }));
      }, [nome, retrato]);
      const p = await ctx.newPage();
      p.on('pageerror', (e) => erros.push(`${nome}: ${e.message}`));
      await p.goto(endereco);
      return p;
    };
    const foto = (p, nome) => p.screenshot({ path: `${pasta}/${nome}.png` });
    const EM_PE = { width: 390, height: 844 };
    const DEITADA = { width: 844, height: 390 };
    const a = await abrir('Ana', 'prenda', EM_PE);
    const b = await abrir('Beto', 'cusco', DEITADA);
    await Promise.all([naCena(a, 'inicio'), naCena(b, 'inicio')]);
    await dormir(600);
    await foto(a, '01-inicio-em-pe');
    await foto(b, '02-inicio-deitada');
    for (const p of [a, b]) {
      await tocar(p, 'Partida rápida');
      await naCena(p, 'rapida');
      await ate(p, () => !!window.trucatro.scene.getScene('rapida').ficha, 'ficha da conta');
    }
    await dormir(400);
    await foto(a, '03-menu-em-pe');
    await foto(b, '04-menu-deitada');
    await tocar(a, 'Minha conta');
    await dormir(200);
    await foto(a, '05-conta');
    await tocar(a, 'Fechar');
    await tocar(a, 'Procurar adversário');
    await dormir(1500);
    await foto(a, '06-fila');
    await a.evaluate(() => (window.trucatro.scene.getScene('rapida').ofereceu = false));
    await tocar(b, 'Procurar adversário');
    await Promise.all([naCena(a, 'luta'), naCena(b, 'luta')]);
    console.log('ok  a fila juntou os dois');
    await dormir(4500);
    await foto(a, '07-luta-em-pe');
    await foto(b, '08-luta-deitada');
    // O que está na memória do jogo não pode ter as cartas do outro.
    const cartas = (p) => p.evaluate(() => { const c = window.trucatro.scene.getScene('luta'); return { minhas: c.mao.cartasNaMao(c.eu), dele: c.mao.cartasNaMao(1 - c.eu) }; });
    const [ca, cb] = [await cartas(a), await cartas(b)];
    if (JSON.stringify(cb.dele) === JSON.stringify(ca.minhas) || JSON.stringify(ca.dele) === JSON.stringify(cb.minhas)) throw new Error('Dá para espiar as cartas!');
    console.log('ok  as cartas do outro não estão no aparelho');
    // Falas prontas, passando pelo servidor; silenciadas, não aparecem.
    const fala = (p) => p.evaluate(() => window.trucatro.scene.getScene('luta').children.list.filter((o) => o.depth === 105 && o.list).at(-1)?.list.find((o) => o.text)?.text ?? null);
    const falar = async (p, qual) => {
      await tocar(p, 'Falar');
      await dormir(300);
      await foto(p, `08b-gaveta-${qual}`);
      await tocar(p, qual);
    };
    await falar(a, 'Te conheço, tchê!');
    await ate(b, () => window.trucatro.scene.getScene('luta').children.list.some((o) => o.depth === 105), 'fala do outro');
    await dormir(400);
    await foto(a, '08c-minha-fala');
    await foto(b, '08d-fala-dele');
    if ((await fala(b)) !== 'Te conheço, tchê!') throw new Error('Fala errada.');
    await tocar(a, 'Falar');
    await dormir(200);
    if (await a.evaluate(() => window.trucatro.scene.getScene('luta').children.list.some((o) => o.depth === 90))) throw new Error('Falou sem esperar a pausa.');
    await tocar(a, 'Menu');
    await dormir(300);
    await foto(a, '08e-menu');
    await tocar(a, 'Silenciar as falas');
    await falar(b, 'Quá quá quá!');
    await dormir(2500);
    if ((await fala(a)) !== null) throw new Error('A fala silenciada apareceu.');
    console.log('ok  falas prontas, pausa e silêncio');
    await Promise.all([jogarSozinho(a), jogarSozinho(b)]);
    const acabou = (p) => ate(p, () => !!window.trucatro.scene.getScene('luta').refazerFim, 'fim da partida', 90000);
    await dormir(9000);
    await foto(a, '09-meio-da-luta');
    await Promise.all([acabou(a), acabou(b)]);
    await dormir(3500);
    await foto(a, '10-fim-em-pe');
    await foto(b, '11-fim-deitada');
    const fins = await Promise.all([a, b].map((p) => p.evaluate(() => { const c = window.trucatro.scene.getScene('luta'); return { ...c.luta.fim, placar: c.luta.placar, eu: c.eu }; })));
    if (fins[0].delta + fins[1].delta !== 0 || Math.abs(fins[0].delta) !== 16) throw new Error(`Elo errado: ${JSON.stringify(fins)}`);
    if (JSON.stringify(fins[0].placar) !== JSON.stringify(fins[1].placar)) throw new Error('Placares diferentes.');
    console.log(`ok  partida inteira, ${fins[0].placar.join(' x ')}, elo ${fins.map((f) => f.elo).join(' e ')}`);

    // Tempo esgotado: os dois param de jogar.
    for (const p of [a, b]) await p.evaluate(() => clearInterval(window.auto));
    await tocar(a, 'Sair');
    await tocar(b, 'Sair');
    for (const p of [a, b]) await ate(p, () => window.trucatro.scene.isActive('rapida') && window.trucatro.scene.getScene('rapida').tela === 'menu', 'menu de novo');
    await dormir(300);
    await foto(a, '12-menu-com-elo');
    await tocar(a, 'Os melhores');
    await dormir(800);
    await foto(a, '13-melhores');
    await tocar(a, 'Fechar');
    await tocar(a, 'Chamar amigo');
    await ate(a, () => window.trucatro.scene.getScene('rapida').children.list.some((x) => /^\d{4}$/.test(x.text ?? '')), 'código da sala');
    await foto(a, '14-sala');
    const codigo = await a.evaluate(() => window.trucatro.scene.getScene('rapida').children.list.find((x) => /^\d{4}$/.test(x.text ?? '')).text);
    await tocar(b, 'Tenho um código');
    await b.fill('#campo-codigo', codigo);
    await foto(b, '15-digitar-codigo');
    await b.click('button[type=submit]');
    await Promise.all([naCena(a, 'luta'), naCena(b, 'luta')]);
    console.log('ok  sala com código valendo elo');
    await dormir(4000);
    await a.evaluate(() => (window.trucatro.scene.getScene('luta').luta.prazo = Date.now() + 12000));
    await dormir(400);
    await foto(a, '16-contagem');
    // Fecha e reabre o jogo no meio: volta sozinho para a partida.
    await b.reload();
    await naCena(b, 'inicio');
    await tocar(b, 'Partida rápida');
    await naCena(b, 'luta');
    console.log('ok  quem fecha o jogo volta para a partida');
    await fetch(`${URL_SERVIDOR}/teste/adiantar`, { method: 'POST', body: '80000' });
    await Promise.all([acabou(a), acabou(b)]);
    await dormir(3000);
    await foto(b, '17-perdeu-por-tempo');
    const motivos = await Promise.all([a, b].map((p) => p.evaluate(() => window.trucatro.scene.getScene('luta').luta.fim.motivo)));
    if (motivos.join() !== 'tempo,tempo') throw new Error(`Motivos: ${motivos}`);
    console.log('ok  quem fica parado perde por tempo');

    // Conta em outro aparelho, pelo código.
    const chave = await a.evaluate(() => localStorage.getItem('trucatro.conta.v1'));
    const elo = await a.evaluate(() => window.trucatro.scene.getScene('luta').luta.fim.elo);
    const c = await abrir('Outra', 'coruja', EM_PE);
    await naCena(c, 'inicio');
    await tocar(c, 'Partida rápida');
    await ate(c, () => !!window.trucatro.scene.getScene('rapida').ficha, 'ficha nova');
    await tocar(c, 'Minha conta');
    await tocar(c, 'Já tenho outra conta');
    await c.fill('#campo-chave', 'errado');
    await c.click('button[type=submit]');
    await c.waitForFunction(() => document.querySelector('[role=alert]')?.textContent.includes('Conta'));
    await c.fill('#campo-chave', chave.toLowerCase().match(/.{1,5}/g).join(' '));
    await foto(c, '18-recuperar');
    await c.click('button[type=submit]');
    await ate(c, (e) => window.trucatro.scene.getScene('rapida').ficha?.elo === e && window.trucatro.scene.getScene('rapida').ficha.nome === 'Ana', 'conta recuperada', 15000, elo);
    console.log('ok  conta recuperada em outro aparelho');

    // Recados.
    await tocar(c, 'Voltar');
    await naCena(c, 'inicio');
    await tocar(c, 'Bugs e ideias');
    await dormir(300);
    await foto(c, '19-bugs-e-ideias');
    await tocar(c, 'Reportar bug');
    await c.fill('#campo-texto', 'A carta sumiu quando girei o celular.');
    await foto(c, '20-reportar-bug');
    await c.click('button[type=submit]');
    await dormir(700);
    await foto(c, '21-recebido');
    const recados = await (await fetch(`${URL_SERVIDOR}/teste/recados`)).json();
    if (recados.length !== 1 || !recados[0].contexto.includes('versao') || recados[0].contexto.includes(chave)) throw new Error('Recado errado.');
    console.log('ok  bug reportado, com a versão e sem a chave da conta');
    if (erros.length) throw new Error(`Erros na página: ${erros.join(' | ')}`);
  } catch (e) {
    falhou = true;
    console.error('FALHOU', e.message, erros);
  } finally {
    await navegador?.close();
    for (const p of processos) {
      try {
        process.kill(-p.pid);
      } catch {
        // já tinha parado
      }
    }
  }
  process.exit(falhou ? 1 : 0);
})();
