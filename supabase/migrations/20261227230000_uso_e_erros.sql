-- Números de uso e avisos de erro. Nada aqui diz quem é a pessoa: são somas por dia, sem conta,
-- aparelho ou endereço. Como nas outras tabelas, só a função `jogo` chega nelas.

create table public.contagens (
  dia date not null,
  oque text not null,
  detalhe text not null,
  vezes int not null,
  primary key (dia, oque, detalhe)
);

create table public.erros (
  assinatura text not null,            -- erros iguais numa mesma versão dividem a linha
  versao text not null,
  mensagem text not null,
  pilha text not null,
  cena text not null,
  aparelho text not null,              -- do primeiro que avisou
  vezes int not null default 1,
  primeiro timestamptz not null default now(),
  ultimo timestamptz not null default now(),
  primary key (assinatura, versao)
);
create index erros_primeiro on public.erros (primeiro);

alter table public.contagens enable row level security;
alter table public.erros enable row level security;
revoke all on public.contagens, public.erros from anon, authenticated;
grant select, insert, update, delete on public.contagens, public.erros to service_role;

-- Recebe [["abriu","novo"], ...], já conferido pelo servidor. O dia é o de São Paulo.
create function public.contar_uso(p_contagens jsonb)
returns void language sql set search_path = '' as $$
  insert into public.contagens (dia, oque, detalhe, vezes)
  select (now() at time zone 'America/Sao_Paulo')::date, c ->> 0, c ->> 1, count(*)
    from jsonb_array_elements(p_contagens) as c
   group by 2, 3 order by 2, 3
  on conflict (dia, oque, detalhe) do update set vezes = public.contagens.vezes + excluded.vezes;
$$;

-- No máximo 200 erros diferentes por dia, para ninguém encher o banco; some o que tem mais de 90 dias.
create function public.anotar_erro(p_assinatura text, p_versao text, p_mensagem text, p_pilha text, p_cena text, p_aparelho text)
returns void language plpgsql set search_path = '' as $$
begin
  update public.erros set vezes = vezes + 1, ultimo = now() where assinatura = p_assinatura and versao = p_versao;
  if found then return; end if;
  delete from public.erros where primeiro < now() - interval '90 days';
  if (select count(*) from public.erros where primeiro > now() - interval '1 day') >= 200 then return; end if;
  insert into public.erros (assinatura, versao, mensagem, pilha, cena, aparelho)
  values (p_assinatura, p_versao, p_mensagem, p_pilha, p_cena, p_aparelho)
  on conflict (assinatura, versao) do update set vezes = public.erros.vezes + 1, ultimo = now();
end $$;

revoke execute on function public.contar_uso(jsonb), public.anotar_erro(text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.contar_uso(jsonb), public.anotar_erro(text, text, text, text, text, text) to service_role;
