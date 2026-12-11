-- Funil anônimo do site (sem cookies, sem identificar a pessoa).
-- Projeto Supabase: "Sartec CRM" (sa-east-1). NÃO aplicar sem confirmação do projeto.
--
-- Desenho:
--   * a tabela fica no schema site_funil, que não é exposto pela API do Supabase;
--   * RLS ligada e nenhuma política: anon/authenticated não leem nem escrevem na tabela;
--   * a única porta de escrita é public.registrar_funil_evento(...), que o papel anon pode chamar;
--   * a função grava só os campos abaixo (CHECKs rejeitam qualquer valor fora da lista fechada);
--   * leitura: só service_role / SQL Editor (dono do banco).
-- Nada aqui guarda IP, User-Agent, referrer, nome, WhatsApp, cidade ou conteúdo de lista.

create schema if not exists site_funil;
revoke all on schema site_funil from public, anon, authenticated;

create table if not exists site_funil.eventos (
  id_evento     uuid primary key,                       -- deduplica reenvios
  evento        text not null check (evento in (
                  'lista_page_view', 'lista_file_selected', 'lista_analisar_click',
                  'lista_resultado_view', 'lista_whatsapp_click', 'whatsapp_click_geral',
                  'store_directions_click')),
  criado_em     timestamptz not null default now(),     -- UTC
  sessao        text not null check (sessao ~ '^[0-9a-f]{16,32}$'),  -- aleatório, só em memória da página
  caminho       text not null check (caminho ~ '^/[A-Za-z0-9._/-]{0,99}$'),
  utm_source    text check (char_length(utm_source)   <= 100),
  utm_medium    text check (char_length(utm_medium)   <= 100),
  utm_campaign  text check (char_length(utm_campaign) <= 100),
  utm_content   text check (char_length(utm_content)  <= 100),
  dispositivo   text not null check (dispositivo in ('mobile', 'desktop')),
  consentimento text not null check (consentimento in ('aceitou', 'recusou', 'sem_escolha')),
  ambiente      text not null check (ambiente in ('producao', 'preview', 'local'))
);

comment on table site_funil.eventos is
  'Contagem anônima do funil da lista escolar. Sem cookies, sem IP, sem dados pessoais. Escrita só pela função public.registrar_funil_evento.';

alter table site_funil.eventos enable row level security;
revoke all on table site_funil.eventos from public, anon, authenticated;

create index if not exists eventos_criado_em_idx on site_funil.eventos (criado_em);
create index if not exists eventos_campanha_idx  on site_funil.eventos (utm_campaign, criado_em);

create or replace function public.registrar_funil_evento(
  p_id            uuid,
  p_evento        text,
  p_sessao        text,
  p_caminho       text,
  p_utm_source    text,
  p_utm_medium    text,
  p_utm_campaign  text,
  p_utm_content   text,
  p_dispositivo   text,
  p_consentimento text,
  p_ambiente      text
) returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into site_funil.eventos (
    id_evento, evento, sessao, caminho,
    utm_source, utm_medium, utm_campaign, utm_content,
    dispositivo, consentimento, ambiente
  ) values (
    p_id, p_evento, p_sessao, p_caminho,
    left(p_utm_source, 100), left(p_utm_medium, 100), left(p_utm_campaign, 100), left(p_utm_content, 100),
    p_dispositivo, p_consentimento, p_ambiente
  )
  on conflict (id_evento) do nothing;
end;
$$;

-- O Supabase concede EXECUTE a anon/authenticated por padrão: fecha tudo e abre só para anon.
revoke all on function public.registrar_funil_evento(uuid, text, text, text, text, text, text, text, text, text, text) from public, anon, authenticated;
grant execute on function public.registrar_funil_evento(uuid, text, text, text, text, text, text, text, text, text, text) to anon;
