-- Rankeado do truco normal e caixa de recados. Só a função `jogo` chega às tabelas: ninguém
-- entra pela chave pública, porque não há permissão nem política para ela.

create table public.jogadores (
  id uuid primary key,
  chave text not null unique,          -- resumo (SHA-256) do código de recuperação, nunca o código
  canal text not null unique,
  nome text not null,
  retrato text not null,
  elo int not null default 1000,
  jogos int not null default 0,
  vitorias int not null default 0,
  criado timestamptz not null default now()
);
create index jogadores_elo on public.jogadores (elo desc) where jogos > 0;

create table public.partidas (
  id uuid primary key,
  j0 uuid not null references public.jogadores (id),
  j1 uuid not null references public.jogadores (id),
  elo0 int not null,
  elo1 int not null,
  dados jsonb not null,
  versao int not null default 1,
  chegou0 boolean not null default false,
  chegou1 boolean not null default false,
  prazo bigint not null,
  vale boolean not null,
  fim text check (fim in ('placar', 'tempo', 'desistiu', 'cancelada')),
  vencedor smallint check (vencedor in (0, 1)),
  delta0 int not null default 0,
  delta1 int not null default 0,
  criada timestamptz not null default now(),
  terminada timestamptz
);
-- Cada um só pode estar numa partida aberta por vez.
create unique index partidas_aberta_j0 on public.partidas (j0) where fim is null;
create unique index partidas_aberta_j1 on public.partidas (j1) where fim is null;
create index partidas_j0 on public.partidas (j0, criada);
create index partidas_j1 on public.partidas (j1, criada);

create table public.fila (
  jogador uuid primary key references public.jogadores (id) on delete cascade,
  desde bigint not null,
  visto bigint not null
);
create table public.salas (
  codigo text primary key,
  dono uuid not null unique references public.jogadores (id) on delete cascade,
  visto bigint not null
);
create table public.limites (
  oque text not null,
  hora bigint not null,
  usos int not null,
  primary key (oque, hora)
);
create table public.recados (
  id bigint generated always as identity primary key,
  tipo text not null check (tipo in ('bug', 'ideia')),
  texto text not null,
  contato text not null default '',
  contexto text not null default '',
  jogador uuid references public.jogadores (id) on delete set null,
  criado timestamptz not null default now(),
  resolvido boolean not null default false
);
create index recados_jogador on public.recados (jogador);

alter table public.jogadores enable row level security;
alter table public.partidas enable row level security;
alter table public.fila enable row level security;
alter table public.salas enable row level security;
alter table public.limites enable row level security;
alter table public.recados enable row level security;
revoke all on public.jogadores, public.partidas, public.fila, public.salas, public.limites, public.recados from anon, authenticated;
grant select, insert, update, delete on public.jogadores, public.partidas, public.fila, public.salas, public.limites, public.recados to service_role;

create function public.sentar(p_a uuid, p_b uuid, p_id uuid, p_dados jsonb, p_prazo bigint, p_desde timestamptz, p_limite int)
returns uuid language plpgsql set search_path = '' as $$
declare v_juntos int;
begin
  select count(*) into v_juntos from public.partidas
   where vale and fim is distinct from 'cancelada' and criada > p_desde
     and ((j0 = p_a and j1 = p_b) or (j0 = p_b and j1 = p_a));
  insert into public.partidas (id, j0, j1, elo0, elo1, dados, prazo, vale)
  select p_id, a.id, b.id, a.elo, b.elo, p_dados, p_prazo, v_juntos < p_limite
    from public.jogadores a, public.jogadores b where a.id = p_a and b.id = p_b;
  delete from public.fila where jogador in (p_a, p_b);
  delete from public.salas where dono in (p_a, p_b);
  return p_id;
end $$;

create function public.ocupado(p_id uuid) returns boolean language sql stable set search_path = '' as $$
  select exists (select 1 from public.partidas where fim is null and (j0 = p_id or j1 = p_id));
$$;

-- As duas entradas passam por uma tranca só: nunca sentam a mesma pessoa em duas partidas.
create function public.entrar_na_fila(p_eu uuid, p_id uuid, p_dados jsonb, p_prazo bigint, p_agora bigint, p_visto bigint, p_desde timestamptz, p_limite int)
returns uuid language plpgsql set search_path = '' as $$
declare v_outro uuid;
begin
  perform pg_advisory_xact_lock(7001);
  if public.ocupado(p_eu) then return null; end if;
  select f.jogador into v_outro
    from public.fila f join public.jogadores j on j.id = f.jogador, public.jogadores eu
   where eu.id = p_eu and f.jogador <> p_eu and f.visto >= p_visto and not public.ocupado(f.jogador)
   order by abs(j.elo - eu.elo), f.desde limit 1;
  if v_outro is not null then
    return public.sentar(v_outro, p_eu, p_id, p_dados, p_prazo, p_desde, p_limite);
  end if;
  insert into public.fila (jogador, desde, visto) values (p_eu, p_agora, p_agora)
    on conflict (jogador) do update set visto = excluded.visto;
  return null;
end $$;

create function public.abrir_sala(p_eu uuid, p_codigo text, p_agora bigint)
returns text language plpgsql set search_path = '' as $$
declare v_codigo text;
begin
  perform pg_advisory_xact_lock(7001);
  delete from public.salas where visto < p_agora - 600000;
  update public.salas set visto = p_agora where dono = p_eu returning codigo into v_codigo;
  if v_codigo is not null then return v_codigo; end if;
  v_codigo := p_codigo;
  while exists (select 1 from public.salas where codigo = v_codigo) loop
    v_codigo := lpad(((v_codigo::int + 1) % 10000)::text, 4, '0');
  end loop;
  insert into public.salas (codigo, dono, visto) values (v_codigo, p_eu, p_agora);
  return v_codigo;
end $$;

create function public.entrar_na_sala(p_eu uuid, p_codigo text, p_id uuid, p_dados jsonb, p_prazo bigint, p_visto bigint, p_desde timestamptz, p_limite int)
returns uuid language plpgsql set search_path = '' as $$
declare v_dono uuid;
begin
  perform pg_advisory_xact_lock(7001);
  select dono into v_dono from public.salas where codigo = p_codigo and dono <> p_eu and visto >= p_visto;
  if v_dono is null or public.ocupado(v_dono) or public.ocupado(p_eu) then return null; end if;
  return public.sentar(v_dono, p_eu, p_id, p_dados, p_prazo, p_desde, p_limite);
end $$;

-- Guarda só se ninguém mexeu antes. Fim de partida e elo entram juntos, ou nenhum dos dois.
create function public.guardar_partida(p_id uuid, p_antes int, p_versao int, p_dados jsonb, p_chegou0 boolean, p_chegou1 boolean, p_prazo bigint, p_fim text, p_vencedor smallint, p_delta0 int, p_delta1 int)
returns boolean language plpgsql set search_path = '' as $$
declare v public.partidas;
begin
  update public.partidas set versao = p_versao, dados = p_dados, chegou0 = p_chegou0, chegou1 = p_chegou1, prazo = p_prazo,
         fim = p_fim, vencedor = p_vencedor, delta0 = p_delta0, delta1 = p_delta1,
         terminada = case when p_fim is null then null else now() end
   where id = p_id and versao = p_antes and fim is null
  returning * into v;
  if not found then return false; end if;
  if v.fim is not null and v.vencedor is not null and v.vale then
    update public.jogadores set
      elo = greatest(100, elo + case when id = v.j0 then v.delta0 else v.delta1 end),
      jogos = jogos + 1,
      vitorias = vitorias + case when (id = v.j0) = (v.vencedor = 0) then 1 else 0 end
    where id in (v.j0, v.j1);
  end if;
  return true;
end $$;

create function public.dentro_do_limite(p_oque text, p_hora bigint, p_maximo int)
returns boolean language plpgsql set search_path = '' as $$
declare v_usos int;
begin
  delete from public.limites where hora < p_hora - 24;
  insert into public.limites (oque, hora, usos) values (p_oque, p_hora, 1)
    on conflict (oque, hora) do update set usos = public.limites.usos + 1
  returning usos into v_usos;
  return v_usos <= p_maximo;
end $$;

-- Por padrão qualquer um pode chamar uma função nova: aqui, só o servidor.
revoke execute on function
  public.sentar(uuid, uuid, uuid, jsonb, bigint, timestamptz, int),
  public.ocupado(uuid),
  public.entrar_na_fila(uuid, uuid, jsonb, bigint, bigint, bigint, timestamptz, int),
  public.abrir_sala(uuid, text, bigint),
  public.entrar_na_sala(uuid, text, uuid, jsonb, bigint, bigint, timestamptz, int),
  public.guardar_partida(uuid, int, int, jsonb, boolean, boolean, bigint, text, smallint, int, int),
  public.dentro_do_limite(text, bigint, int)
from public, anon, authenticated;
grant execute on function
  public.sentar(uuid, uuid, uuid, jsonb, bigint, timestamptz, int),
  public.ocupado(uuid),
  public.entrar_na_fila(uuid, uuid, jsonb, bigint, bigint, bigint, timestamptz, int),
  public.abrir_sala(uuid, text, bigint),
  public.entrar_na_sala(uuid, text, uuid, jsonb, bigint, bigint, timestamptz, int),
  public.guardar_partida(uuid, int, int, jsonb, boolean, boolean, bigint, text, smallint, int, int),
  public.dentro_do_limite(text, bigint, int)
to service_role;
