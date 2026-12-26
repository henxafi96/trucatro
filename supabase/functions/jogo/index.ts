import { BancoSupabase } from '../../../src/rankeado/banco-supabase';
import { Recusa, Servidor } from '../../../src/rankeado/servidor';

/**
 * Função do Supabase que atende o jogo. `npm run servidor` junta tudo em `jogo.js`, que é o que
 * vai ao ar. As chaves vêm do ambiente do Supabase e nunca ficam no repositório.
 */
declare const Deno: { env: { get(nome: string): string | undefined }; serve(f: (r: Request) => Promise<Response>): void };

const url = Deno.env.get('SUPABASE_URL')!;
const segredo = (JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}') as Record<string, string>).default ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;

const sortear = () => crypto.getRandomValues(new Uint32Array(1))[0]! / 2 ** 32;

async function resumir(texto: string): Promise<string> {
  const bytes = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)));
  return [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const servidor = new Servidor({
  banco: new BancoSupabase(url, segredo),
  agora: Date.now,
  sortear,
  novoId: () => crypto.randomUUID(),
  resumir,
  // Aviso perdido não estraga a partida: o jogo também pergunta de tempos em tempos.
  async avisar(canal, aviso) {
    await fetch(`${url}/realtime/v1/api/broadcast`, {
      method: 'POST',
      headers: { apikey: segredo, 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [{ topic: canal, event: 'aviso', payload: aviso, private: false }] }),
    }).then((r) => r.body?.cancel(), () => {});
  },
});

const CABECALHOS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Content-Type': 'application/json',
};
const responder = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status, headers: CABECALHOS });

/**
 * Quem escreve o `cf-connecting-ip` é a Cloudflare, não quem pede. No IPv6 vale só a metade da rede:
 * a outra cada aparelho troca quando quer.
 */
const rede = (ip: string) => (ip.includes(':') ? ip.split(':').slice(0, 4).join(':') : ip);

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: CABECALHOS });
  if (req.method !== 'POST') return responder({ erro: 'pedido', mensagem: 'Só POST.' }, 405);
  try {
    const corpo = await req.text();
    if (corpo.length > 100_000) return responder({ erro: 'pedido', mensagem: 'Pedido grande demais.' }, 413);
    const origem = rede(req.headers.get('cf-connecting-ip') ?? 'desconhecida');
    return responder(await servidor.atender(JSON.parse(corpo), `${origem}|${segredo.slice(-12)}`));
  } catch (e) {
    if (e instanceof Recusa) return responder({ erro: e.codigo, mensagem: e.message }, 400);
    if (e instanceof SyntaxError) return responder({ erro: 'pedido', mensagem: 'Pedido estragado.' }, 400);
    console.error(e);
    return responder({ erro: 'servidor', mensagem: 'O servidor tropeçou. Tente de novo.' }, 500);
  }
});
