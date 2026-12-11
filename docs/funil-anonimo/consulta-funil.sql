-- Funil da lista escolar por dia e por utm_campaign (fonte oficial: tabela anônima).
-- Cada etapa conta SESSÕES distintas (uma abertura da página), não linhas: quem envia vários arquivos
-- ou clica duas vezes conta uma vez. Rode no SQL Editor (leitura só por serviço).
-- Troque 'producao' por 'preview' para ver os testes. Datas no fuso de São Paulo.
--   taxa_etapa = % em relação à etapa anterior · taxa_total = % em relação às aberturas da página.
with etapas as (
  select
    (criado_em at time zone 'America/Sao_Paulo')::date as dia,
    coalesce(utm_campaign, '(sem campanha)')           as campanha,
    count(distinct sessao) filter (where evento = 'lista_page_view')      as page_view,
    count(distinct sessao) filter (where evento = 'lista_file_selected')  as file_selected,
    count(distinct sessao) filter (where evento = 'lista_analisar_click') as analisar_click,
    count(distinct sessao) filter (where evento = 'lista_resultado_view') as resultado_view,
    count(distinct sessao) filter (where evento = 'lista_whatsapp_click') as whatsapp_click
  from site_funil.eventos
  where ambiente = 'producao'
  group by 1, 2
)
select
  dia, campanha,
  page_view, file_selected, analisar_click, resultado_view, whatsapp_click,
  round(100.0 * file_selected  / nullif(page_view, 0), 1)      as taxa_arquivo,
  round(100.0 * analisar_click / nullif(file_selected, 0), 1)  as taxa_analisar,
  round(100.0 * resultado_view / nullif(analisar_click, 0), 1) as taxa_resultado,
  round(100.0 * whatsapp_click / nullif(resultado_view, 0), 1) as taxa_whatsapp,
  round(100.0 * whatsapp_click / nullif(page_view, 0), 1)      as taxa_total
from etapas
order by dia desc, campanha;
