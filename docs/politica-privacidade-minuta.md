# MINUTA — Política de Privacidade do site da Sartec Papelaria

> **Rascunho para revisão. Não publicar enquanto houver campos [A CONFIRMAR].**
> Baseado no funcionamento verificado do site em 01/12/2026: produção (`733bda0`) + ajustes da branch
> `feat/privacidade-ajustes` (fontes locais, rascunho de 7 dias, exclusão dos arquivos temporários) +
> coleta de materiais da branch `feat/coleta-materiais` (**ainda não ativa**) + campo de cidade no pedido de
> lista escolar (12/2026).
> Bases legais estão como **sugestão** a validar com assessoria jurídica.
> O atendimento pelo WhatsApp (CRM, agente conversacional, pós-venda) **não foi verificado** para esta
> minuta: a seção 3.7 só lista o que precisa ser confirmado.

---

## 1. Quem somos

Esta política explica como o site **sartecpapelaria.com.br** trata dados pessoais.

- Controladora: **[A CONFIRMAR: razão social]**, CNPJ **[A CONFIRMAR]**, endereço **[A CONFIRMAR]**.
- Canal de privacidade e encarregado (DPO): **[A CONFIRMAR: nome ou função, e-mail/telefone]**.

## 2. Resumo

- Você não precisa criar conta nem pagar nada no site.
- Os pedidos de orçamento são **montados no site e enviados por você pelo WhatsApp**. O site não envia
  mensagens em seu nome.
- Antes da sua escolha, Google Analytics e PostHog funcionam **em modo anônimo, sem cookies e sem guardar
  identificador no seu aparelho** (o Google ainda recebe dados técnicos de cada visita, como IP e navegador). Cookies,
  identificadores e sinais de anúncios do Google **só são usados depois da sua autorização**, que pode ser alterada a qualquer momento em "Preferências de privacidade", no rodapé.
- Para ler a lista escolar, os arquivos enviados são processados por um serviço de inteligência artificial.
  O site não guarda esses arquivos.
- O pedido em andamento fica salvo **apenas no seu navegador, por até 7 dias** sem alterações.

## 3. Quais dados tratamos, de onde vêm e para quê

### 3.1 Lista escolar

| Dado | Origem | Finalidade |
|---|---|---|
| Seu nome e WhatsApp | você informa | identificar o pedido e permitir o contato com o orçamento |
| Cidade em que você está | você informa | informar a condição de frete e combinar a entrega ou retirada |
| Foto ou PDF da lista escolar | você envia | ler os materiais pedidos pela escola |
| Escola, ano/série, segmento e ano letivo | lidos da lista (você pode corrigir) | localizar a lista certa e conferir o orçamento |
| Nome da criança | você informa | separar listas de crianças diferentes no mesmo pedido |
| Preferências gerais da criança (cores, estilo, observações) — opcionais | você informa | referência na separação dos materiais, conforme disponibilidade |
| Materiais, quantidades e escolhas ("Quero comprar"/"Já tenho") | lidos da lista e ajustados por você | montar o pedido de orçamento |

Esses dados entram na mensagem que **você** envia pelo WhatsApp (ver seção 3.7).

**Arquivos da lista.** São enviados ao servidor do site, lidos para a memória e **apagados do servidor do site
logo em seguida, antes da consulta à inteligência artificial**. Se o processamento for interrompido, a cópia
temporária é removida na próxima análise atendida pelo mesmo servidor ou quando ele é encerrado. O conteúdo
dos arquivos é enviado à **Anthropic** (provedor do modelo Claude) apenas para identificar os materiais; o
resultado volta para a sua tela. A guarda de dados pela Anthropic segue as regras do contrato com esse
fornecedor e não é controlada pelo site **[A CONFIRMAR: prazo de retenção aplicável à conta da Sartec]**.

> Recomendação: a lista escolar pode conter nomes, telefones ou outros dados pessoais impressos. Se possível,
> envie apenas a parte com os materiais.

### 3.2 Orçamento pelo catálogo e cadastro de empresas

- **Catálogo:** produtos escolhidos, quantidades, observações e tipo de cliente. Montados no seu navegador e
  enviados por você pelo WhatsApp.
- **Empresas:** razão social ou nome fantasia, CNPJ, nome do contato, telefone, e-mail e tipo de necessidade.
  Enviados por você pelo WhatsApp.

### 3.3 Dados guardados no seu navegador (não no nosso servidor)

| Item | Conteúdo | Por quanto tempo |
|---|---|---|
| Pedido em andamento da lista escolar | dados da seção 3.1, exceto os arquivos | **7 dias** após a última alteração; antes disso, você pode apagar em "Limpar pedido" |
| Lista do catálogo e itens vistos recentemente | produtos e observações | até você limpar a lista ou os dados do navegador |
| Sua escolha de privacidade | quais categorias você autorizou | 12 meses; depois perguntamos de novo |

### 3.4 Medição e anúncios (somente com sua autorização)

| Ferramenta | Categoria | O que faz |
|---|---|---|
| Google Analytics 4 (Google) | Medição | estatísticas de uso e origem das visitas; cookies só com autorização (antes disso, medição anônima sem cookies) |
| PostHog (servidores nos EUA) | Medição | funil e usabilidade com lista fechada de eventos; IP anonimizado; **sem** gravação de sessão, mapas de calor ou captura automática de cliques |
| Sinais de anúncios do Google (Consent Mode) | Publicidade | medir resultados de anúncios do Google **[A CONFIRMAR: vínculo com Google Ads e uso de conversões]** |

### 3.4-A Contagem anônima de acessos e ações (sem cookies)

Independentemente da sua escolha sobre cookies, o site registra uma contagem anônima de acessos e ações, sem cookies
e sem identificar você: página aberta, etapa usada da lista escolar (por exemplo, enviar arquivo, analisar, clicar no
WhatsApp), origem da campanha (parâmetros `utm` da URL), tipo de aparelho (celular ou computador), sua escolha sobre
cookies e a data e hora. Não gravamos IP, navegador completo, nome, WhatsApp, cidade, nem o conteúdo da lista. Um
código aleatório, que existe só na memória da página e desaparece ao fechá-la ou recarregá-la, agrupa as ações de uma
mesma abertura; ele não reconhece você em outras visitas. Respeitamos os sinais Do Not Track e Global Privacy Control:
com eles ligados, nada é registrado. A Vercel (hospedagem) e o Supabase (banco, região São Paulo) processam o endereço
IP da requisição na infraestrutura deles, como em qualquer acesso, e o site não o grava
**[A CONFIRMAR com o jurídico: enquadramento como dado anônimo e texto final]**.

Nunca enviamos a essas ferramentas o que você digita ou envia na lista escolar (nomes, telefone, escola,
cidade, arquivos ou conteúdo da mensagem). Os eventos registram apenas ações, como "lista analisada" ou "item marcado",
e contagens.

### 3.5 Base de materiais escolares — **[A CONFIRMAR: data de início; ainda não ativa]**

Para entender quais materiais as escolas pedem e, futuramente, criar uma biblioteca de imagens
**ilustrativas** que ajude a reconhecer cada material, guardamos:

- **Sempre que uma lista é lida com sucesso:** nome do material, especificações (por exemplo, "capa dura",
  "24 cores"), marca indicada pela escola, unidade, quantidade pedida e data. **Não guardamos** nome, telefone, cidade,
  nome da criança, escola, preferências, observações pessoais nem os arquivos.
- **Somente com autorização de medição:** as escolhas feitas na revisão ("Quero comprar"/"Já tenho" e
  quantidades) e os cliques em "O que é este item?".

Cada lista lida recebe um código técnico aleatório, sem ligação com seu nome ou telefone. Ainda assim, os
textos dos materiais vêm da leitura automática da lista e, por erro de leitura, podem conter alguma informação
pessoal. Aplicamos filtros que removem e-mails, telefones, CPFs e links, mas **não tratamos essa base como
anônima**. Essas informações não são associadas a produtos do nosso estoque nem usadas para contato.

Os registros individuais são guardados por **24 meses**. Depois disso, podemos manter apenas estatísticas
agregadas (por exemplo, "quantas listas pediram pasta L em março"), sem registros individuais.

### 3.6 Serviços técnicos do site

- **Hospedagem (Vercel):** o site e suas funções rodam na Vercel, que processa dados técnicos das requisições,
  como endereço IP e registros de acesso **[A CONFIRMAR: região de execução e retenção dos registros; a
  configuração do projeto não define região]**. **[A CONFIRMAR se a regra de limite de análises for ativada:]**
  o endereço IP também é usado, de forma transitória, para limitar o número de análises de listas em pouco
  tempo e proteger o serviço contra abuso.
- **Fontes:** as fontes do site são servidas pelo próprio site, sem acesso a servidores de terceiros.
- **Links externos** (WhatsApp, Google Maps, Waze): ao usá-los, valem as políticas desses serviços.

### 3.7 Atendimento pelo WhatsApp — **[A CONFIRMAR: seção inteira]**

Depois que você envia a mensagem, o atendimento acontece pelo WhatsApp da Sartec. **Esta parte não foi
verificada para a minuta.** O código do sistema de atendimento indica os componentes abaixo; cada um precisa
ser confirmado e descrito com finalidade, dados e prazo antes da publicação:

- WhatsApp Business pela API oficial da Meta.
- Sistema de gestão de atendimento (CRM) com histórico das conversas e dados do pedido.
- Agente conversacional com inteligência artificial (Anthropic) que responde ou faz a triagem das mensagens.
- Transcrição de mensagens de áudio por inteligência artificial (OpenAI).
- Armazenamento de mídias recebidas (fotos, áudios, documentos) em serviço de nuvem (Cloudflare R2).
- Pós-venda: envio de pedido de avaliação depois do atendimento.
- Bancos de dados do atendimento (Supabase, região São Paulo; Redis) e prazos de guarda das conversas.

## 4. Crianças e adolescentes

O site é usado pelos responsáveis. Dados de crianças (nome e preferências gerais) são informados pelo
responsável apenas para separar e preparar os materiais escolares. Pedimos somente o necessário: as
preferências são opcionais e não usamos esses dados para publicidade ou perfil de comportamento.
**[A CONFIRMAR com o jurídico: fundamento aplicável ao tratamento de dados de crianças (art. 14 da LGPD) e
eventual necessidade de consentimento específico de um dos pais ou responsável.]**

## 5. Bases legais — **[A CONFIRMAR com o jurídico]**

| Tratamento | Base sugerida |
|---|---|
| Lista escolar, catálogo e cadastro de empresas para orçamento | procedimentos preliminares a contrato, a pedido do titular (art. 7º, V) |
| Medição (GA4, PostHog), escolhas e dúvidas na base de materiais | consentimento (art. 7º, I) |
| Sinais de anúncios do Google | consentimento (art. 7º, I) |
| Base de materiais identificados (sem medição) | legítimo interesse (art. 7º, IX), com avaliação documentada |
| Limite de análises por IP (se ativado) | legítimo interesse (segurança do serviço) |

## 6. Compartilhamento e transferência internacional

Compartilhamos dados apenas com os fornecedores necessários ao funcionamento descrito acima: Anthropic (leitura
da lista), Vercel (hospedagem), Google (Analytics e anúncios), PostHog (medição), Meta (WhatsApp, quando você
envia a mensagem) e Supabase (base de materiais), além dos fornecedores do atendimento da seção 3.7
**[A CONFIRMAR: lista final e contratos]**. Alguns desses serviços processam dados fora do Brasil, especialmente
nos Estados Unidos **[A CONFIRMAR: mecanismo de transferência adotado, como cláusulas contratuais]**. Não
vendemos dados pessoais.

## 7. Por quanto tempo guardamos

| Dado | Prazo |
|---|---|
| Arquivos da lista no servidor do site | apagados logo após a leitura (ver 3.1) |
| Arquivos da lista na Anthropic | **[A CONFIRMAR]** |
| Pedido em andamento no seu navegador | 7 dias após a última alteração |
| Escolha de privacidade | 12 meses |
| Base de materiais | 24 meses (registros individuais) |
| GA4 e PostHog | **[A CONFIRMAR: configurações de retenção nas contas]** |
| Registros técnicos da hospedagem | **[A CONFIRMAR]** |
| Conversas e dados do atendimento pelo WhatsApp | **[A CONFIRMAR]** |

## 8. Seus direitos

Você pode pedir confirmação do tratamento, acesso, correção, anonimização, bloqueio ou eliminação,
portabilidade, informações sobre compartilhamento e revogação do consentimento (art. 18 da LGPD), pelo canal
**[A CONFIRMAR]**. A autorização de medição e de publicidade pode ser alterada a qualquer momento em
"Preferências de privacidade", no rodapé.

Como a base de materiais não guarda nome nem telefone, em geral não conseguimos localizar nela os registros de
uma pessoa específica **[A CONFIRMAR: texto final com o jurídico]**.

## 9. Segurança

Usamos conexão segura (HTTPS), acesso restrito aos dados e minimização: cada ferramenta recebe só o necessário.
A leitura de listas só aceita envios feitos pelas páginas do próprio site, e a base de materiais só aceita
gravações autorizadas pelo servidor do site.

## 10. Alterações

Esta política pode ser atualizada. A data da última versão fica no topo da página.
Última atualização: **[A CONFIRMAR]**.
