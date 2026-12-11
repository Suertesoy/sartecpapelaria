-- Acrescenta o evento store_directions_click (botões Maps/Waze da loja) à lista fechada da tabela do funil.
-- Projeto Supabase: "Sartec CRM" (sa-east-1). Só amplia a lista; não altera nem apaga dados.
alter table site_funil.eventos drop constraint eventos_evento_check;
alter table site_funil.eventos add constraint eventos_evento_check check (evento in (
  'lista_page_view', 'lista_file_selected', 'lista_analisar_click',
  'lista_resultado_view', 'lista_whatsapp_click', 'whatsapp_click_geral',
  'store_directions_click'));
