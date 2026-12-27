// Joga todas as aulas num navegador de verdade, tocando onde a aula destaca.
// Precisa do Playwright com Chromium. Rode com:
//   node scripts/aulas/testar-aulas.cjs [pasta das telas] [em-pe|deitada] [aula]
const { spawn } = require('node:child_process');
const fs = require('node:fs');
const { chromium } = require('playwright');

const [pasta, modo = 'em-pe', so] = process.argv.slice(2);
const PORTA = modo === 'em-pe' ? 5201 : 5202;
const TELA = modo === 'em-pe' ? { width: 412, height: 915 } : { width: 915, height: 412 };
const URL = `http://localhost:${PORTA}/`;
const dormir = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** O que a aula espera agora, e onde tocar (em pixels da página). */
const estado = () => {
  const jogo = window.trucatro;
  const cena = jogo.scene.getScenes(true)[0];
  const chave = cena.scene.key;
  const a = cena.andamento;
  const r = jogo.canvas.getBoundingClientRect();
  const cam = cena.cameras.main;
  const naTela = (x, y) => ({ x: r.left + ((x - cam.scrollX) * cam.zoom * r.width) / jogo.canvas.width, y: r.top + ((y - cam.scrollY) * cam.zoom * r.height) / jogo.canvas.height });
  // Botões à vista, com o rótulo.
  const botoes = [];
  const olhar = (o, dx, dy) => {
    if (!o.list) return;
    const x = dx + o.x;
    const y = dy + o.y;
    const t = o.input && o.list.find((f) => f.type === 'Text');
    if (t) botoes.push({ rotulo: t.text.replace(/\n/g, ' '), ...naTela(x, y) });
    for (const f of o.list) olhar(f, x, y);
  };
  for (const o of cena.children.list) olhar(o, 0, 0);
  const area = cena.areaDoPasso && a && a.passo ? cena.areaDoPasso() : null;
  return {
    chave,
    indice: a ? a.indice : -1,
    passo: a ? a.passo : null,
    falando: chave === 'aula-bolicho' || !!cena.falando,
    painel: !!cena.painel,
    alvo: area ? naTela(area.x + area.larg / 2, area.y + area.alt / 2) : null,
    botoes,
  };
};

(async () => {
  const vite = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--port', String(PORTA), '--strictPort'], { stdio: 'ignore' });
  let navegador;
  let falhou = false;
  try {
    for (let i = 0; !(await fetch(URL).then((r) => r.ok, () => false)); i++) {
      if (i > 100) throw new Error('O vite não subiu.');
      await dormir(200);
    }
    navegador = await chromium.launch();
    /** Abre o jogo numa página nova e joga estas aulas. */
    const jogar = async (quais, completo) => {
      const ctx = await navegador.newContext({ viewport: TELA, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
      const p = await ctx.newPage();
      const erros = [];
      p.on('pageerror', (e) => erros.push(e.stack));
      await p.addInitScript(() => {
        localStorage.setItem('trucatro.config.v1', JSON.stringify({ velocidade: 'rapida', sons: false }));
        localStorage.setItem('trucatro.corrida.v1', localStorage.getItem('trucatro.corrida.v1') ?? 'intocada');
      });
      await p.goto(URL);
      const ver = () => p.evaluate(estado);
      const foto = async (nome) => {
        if (!pasta) return;
        fs.mkdirSync(pasta, { recursive: true });
        await p.screenshot({ path: `${pasta}/${modo}-${nome}.png` });
      };
      const ate = async (cond, oQue) => {
        for (let i = 0; i < 400; i++) {
          const e = await ver().catch(() => null);
          if (e && cond(e)) return e;
          if (erros.length) throw new Error(erros[0]);
          await dormir(100);
        }
        await foto('travou');
        throw new Error(`Não aconteceu: ${oQue}. ${JSON.stringify(await ver())}`);
      };
      const tocar = async (rotulo) => {
        const e = await ate((x) => x.botoes.some((b) => b.rotulo === rotulo), `botão ${rotulo}`);
        const b = e.botoes.filter((x) => x.rotulo === rotulo).pop();
        await p.touchscreen.tap(b.x, b.y);
      };
      await ate((e) => e.chave === 'inicio' && e.botoes.length > 3, 'tela inicial');
      await p.waitForFunction(() => window.trucatro.registry.get('carregado'));
      await dormir(500);
      await foto('inicio');
      await tocar('Aprender');
      await ate((e) => e.chave === 'aulas', 'lista de aulas');
      await dormir(400);
      await foto('lista');
      const aulas = await p.evaluate(async () => (await import('/src/regras/index.ts')).AULAS.map((a) => ({ id: a.id, curso: a.curso })));
      for (const { id, curso } of aulas) {
        if (!quais.includes(id)) continue;
        // Toca no botão da aula, pela posição na lista.
        await p.evaluate(() => window.trucatro.scene.getScenes(true)[0].scene.start('aulas', {}));
        await dormir(400);
        const lista = (await ver()).botoes.filter((b) => ['Começar', 'Repetir'].includes(b.rotulo));
        const alvo = lista[aulas.findIndex((a) => a.id === id)];
        await p.touchscreen.tap(alvo.x, alvo.y);
        let ultimo = -1;
        let testouErro = false;
        for (;;) {
          const e = await ate((x) => x.passo === null || (x.falando && x.indice !== ultimo && (!x.painel || x.passo.tipo === 'comprar')), `${id}: passo depois de ${ultimo}`);
          if (e.passo === null) break;
          const n = e.indice;
          await dormir(350);
          await foto(`${id}-${String(n).padStart(2, '0')}-${e.passo.tipo}`);
          const passo = e.passo;
          if (passo.tipo === 'fala') await tocar('Continuar');
          else if (passo.tipo === 'comprar') await tocar(e.botoes.find((b) => b.rotulo.startsWith('Comprar')).rotulo);
          else if (passo.tipo === 'ver_lista') {
            await p.touchscreen.tap(e.alvo.x, e.alvo.y);
            await ate((x) => x.painel, `${id}: lista de cartas aberta`);
            await dormir(300);
            await foto(`${id}-${n}-lista`);
            // Deitada, o "Fechar" fica no fim da lista, que rola.
            await p.mouse.move(TELA.width / 2, TELA.height / 2);
            await p.mouse.wheel(0, 3000);
            await dormir(400);
            await tocar('Fechar');
          } else if (passo.tipo === 'pergunta') {
            await tocar(passo.opcoes[(passo.certa + 1) % passo.opcoes.length]);
            await dormir(300);
            await foto(`${id}-${n}-errou`);
            if ((await ver()).indice !== n) throw new Error('A resposta errada passou.');
            await tocar(passo.opcoes[passo.certa]);
          } else {
            // Uma vez por aula, um lance errado: a aula explica e continua no mesmo passo.
            if (passo.tipo === 'vez' && !testouErro && passo.lance !== 'ir_ao_baralho' && e.botoes.some((b) => b.rotulo === 'Ir ao baralho')) {
              testouErro = true;
              await tocar('Ir ao baralho');
              await dormir(300);
              await foto(`${id}-${n}-errou`);
              if ((await ver()).indice !== n) throw new Error('O lance errado passou.');
            }
            // Toca no destaque até a aula andar (o mate e o "Envido…" pedem mais de um toque).
            for (let i = 0; i < 6; i++) {
              const agora = await ver();
              if (agora.indice !== n) break;
              if (agora.alvo) await p.touchscreen.tap(agora.alvo.x, agora.alvo.y);
              else await p.evaluate(() => window.trucatro.scene.getScenes(true)[0].corrigir('teste'));
              await dormir(350);
            }
          }
          await ate((x) => x.indice !== n || x.passo === null, `${id}: sair do passo ${n} (${passo.tipo})`);
          ultimo = n;
        }
        await ate((e) => e.painel, 'fim da aula');
        await dormir(400);
        await foto(`${id}-fim`);
        console.log(`${id} (${curso}): ok`);
      }
      if (completo) {
        await p.evaluate(() => localStorage.setItem('trucatro.aulas.v1', '["vazas","truco"]'));
        await p.evaluate(() => window.trucatro.scene.getScenes(true)[0].scene.start('aulas', {}));
        await dormir(400);
        await foto('lista-feita');
      }
      if ((await p.evaluate(() => localStorage.getItem('trucatro.corrida.v1'))) !== 'intocada') throw new Error('A aula mexeu na corrida salva.');
      if (erros.length) throw new Error(erros[0]);
      await ctx.close();
      return aulas.map((a) => a.id);
    };
    const ids = await jogar(so ? [so] : [], !so);
    // As aulas não dependem uma da outra: três de cada vez.
    if (!so) {
      const fila = [...ids];
      await Promise.all([0, 1, 2].map(async () => {
        while (fila.length) await jogar([fila.shift()], false);
      }));
    }
    console.log('Tudo certo.');
  } catch (e) {
    falhou = true;
    console.error(e);
  } finally {
    await navegador?.close();
    vite.kill();
    process.exit(falhou ? 1 : 0);
  }
})();
