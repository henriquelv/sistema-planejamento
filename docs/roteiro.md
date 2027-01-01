# Roteiro de funcionalidades

Todos os 70 itens da lista de melhorias, com a situação real do núcleo. Serve para escolher o próximo item sabendo o que já existe, o que falta e de que dado ou decisão ele depende.

**Situação**

- **Na tela**: a pessoa já usa no aplicativo.
- **Pronto**: o cálculo existe no núcleo e tem teste. Falta só a tela.
- **Parcial**: existe uma parte; a coluna "Falta" diz qual é o resto.
- **Falta**: nada no núcleo ainda.

O que cada tela faz está em [telas.md](telas.md). A coluna "Peça" indica o componente do [sistema de design](../design-system/README.md) que atende o item; as peças estão vivas no catálogo (`npm run catalogo`).

## Resumo

| Grupo | Na tela | Pronto | Parcial | Falta | Total |
|---|---|---|---|---|---|
| Navegação e experiência | 2 | 0 | 5 | 3 | 10 |
| Visualização e análise | 9 | 1 | 2 | 0 | 12 |
| Planejamento financeiro | 8 | 0 | 5 | 1 | 14 |
| Específicas da concessão | 3 | 0 | 7 | 5 | 15 |
| Motor de dados | 4 | 1 | 3 | 1 | 9 |
| Colaboração e produtividade | 5 | 0 | 4 | 1 | 10 |
| **Soma** | **31** | **2** | **26** | **11** | **70** |

## 1. Navegação e experiência

| Nº | Item | Situação | Existe no núcleo | Peça | Falta |
|---|---|---|---|---|---|
| 1 | Busca universal com Ctrl K | Parcial | `responder` e `sugestoesDoPlano` (`analise/assistente.ts`) | Busca universal | Índice de telas, versões, contas e praças |
| 2 | Busca por valores e perguntas | Parcial | `responder` entende pergunta em português por regras próprias | Busca universal | "Por que caiu?" comparar com o orçado, não só com o ano seguinte |
| 3 | Mapa interativo da rodovia | Parcial | Receita por praça (`receitaPraca`) e obras (`investimentos`) | Mapa da rodovia | Quilômetro de cada praça e obra (dúvida 23) |
| 4 | Navegação contextual | Parcial | `partesDe` liga cada linha às suas partes | Folha de origem, linha de lista | Ligar número, praça, conta e centro de custo entre si |
| 5 | Favoritos e acessos recentes | Falta | | Busca universal, sem texto digitado | Guardar por pessoa; depende do servidor para acompanhar o usuário |
| 6 | Filtros persistentes | Falta | | Lista de escolha | Guardar versão, período e cenário por pessoa |
| 7 | Personalização por usuário e cargo | Parcial | Perfis e permissões (`gestao/gestao.ts`) | Painel | Quais números cada cargo vê primeiro |
| 8 | Modo apresentação executiva | Na tela | Os números existem | Tipo indicador e cartão de gráfico | |
| 9 | Navegação sem menu lateral | Na tela | | Abas em vidro | |
| 10 | Principais funções em um clique | Falta | | Vidro circular e pílula | Definir as funções com quem usa |

## 2. Visualização e análise

| Nº | Item | Situação | Existe no núcleo | Peça | Falta |
|---|---|---|---|---|---|
| 11 | Rastreabilidade de qualquer número | Na tela | `partesDe` e `EXPLICACOES`, com a regra de cada linha | Folha de origem | |
| 12 | Drill-down nos gráficos | Na tela | `ponteEbitda` e contas por rubrica | Cascata que abre | |
| 13 | Memória de cálculo visual | Na tela | `nosDoPlano` | Árvore de direcionadores | |
| 14 | Explicação automática de desvios | Na tela | `acompanhar`, ordenado pelo efeito em reais | Leitura do período | |
| 15 | Análise de causa-raiz | Parcial | Causa por regra: `medirElos` | Mapa de calor de impactos | Causa pelo histórico pede 48 meses de dado real (MD-06) |
| 16 | Waterfall interativo | Na tela | `ponteEbitda` | Cascata | |
| 17 | Mapas de calor | Na tela | `medirElos` | Mapa de calor | Praça por hora pede dado horário |
| 18 | Diagrama Sankey | Na tela | `reparteDaReceita` | Fluxo | |
| 19 | Análise multidimensional | Na tela | `fatosDe` e `pivotar`, com 10 dimensões | Tabela com abertura | |
| 20 | Comparação entre períodos | Pronto | Séries mensais e anuais (`serieMensal`, `serieAnual`) | Linha com dois puxadores | |
| 21 | Anomalias automáticas | Parcial | `conferirQualidade` acha erro de digitação, escala, falha e repetição | Situação divergente | Anomalia de comportamento (mediana móvel), que pede dado diário |
| 22 | Qualidade e confiabilidade do dado | Na tela | `conferirQualidade` e `reconciliar` | Lista de conferências | |

## 3. Planejamento financeiro

| Nº | Item | Situação | Existe no núcleo | Peça | Falta |
|---|---|---|---|---|---|
| 23 | Simulação nos gráficos | Na tela | `aplicarCenario` e `calcularPlano` | Árvore com reguladores | |
| 24 | Planejamento por direcionadores | Na tela | Tráfego, tarifa, quadro, índices e prazos em `premissas.ts` | Árvore de direcionadores | |
| 25 | Impactos em cadeia | Na tela | `medirElos`: 8 entradas em 8 resultados | Mapa de calor de impactos | |
| 26 | Comparação inteligente de versões | Na tela | `diferencasPremissas` e `ponteEbitda` entre versões | Cascata e tabela | |
| 27 | Cenários otimista, pessimista e próprio | Parcial | `aplicarCenario` com 6 alavancas | Lista de escolha de cenário | Valores de cada cenário são do gestor (dúvidas 7 e 8); compartilhar com a equipe (dúvida 19) |
| 28 | Rolling forecast | Parcial | `preverIntegrado` refaz os três demonstrativos | Linha com trecho hachurado | Mês de corte hoje fixo em junho; fechamento em dezembro, custos mês a mês e tarifa em novembro (dúvida 9) |
| 29 | Forecast preditivo | Parcial | Previsão de 3 meses que só vale se vencer a linha de base (MD-07) | Leque | Histórico real de 48 meses |
| 30 | Goal seek | Na tela | `buscarMeta` | Regulador | |
| 31 | Análise de sensibilidade | Na tela | `sensibilidade` | Tornado | |
| 32 | Monte Carlo | Na tela | `simularRisco` | Leque | Faixas de variação vêm do gestor (dúvida 7) |
| 33 | Necessidade de capital | Na tela | Captação calculada pelo caixa mínimo | Cartão de indicador | Taxa da captação futura é decisão da Tesouraria |
| 34 | Covenants | Parcial | `avaliarAlertas` e `salvarAlertas`: margem, cobertura e dívida sobre EBITDA, com limite editável | Régua de limite | Cobertura sem descontar IR e CSLL (dúvida 6) e os limites reais (dúvida 5) |
| 35 | Rentabilidade | Parcial | EBITDA, margem e resultado da concessão | Painel | EBITDA ajustado, sem a provisão de manutenção (dúvida 10) |
| 36 | TIR, VPL, WACC e payback | Falta | O fluxo de caixa de 30 anos já existe | Cartão de indicador e régua | Quatro cálculos novos; WACC pede custo do capital próprio, que é decisão do acionista |

## 4. Específicas da concessão

| Nº | Item | Situação | Existe no núcleo | Peça | Falta |
|---|---|---|---|---|---|
| 37 | Mapa geográfico | Falta | | Mapa da rodovia | Traçado e quilômetros (dúvidas 18 e 23) |
| 38 | Vista isométrica das rodovias | Na tela | No sistema de design (`maquete.ts`) | Maquetes e mapa | |
| 39 | Indicadores sobre cada praça | Na tela | `receitaPraca`, tráfego diário médio e ISS por praça | Mapa da rodovia | |
| 40 | Rentabilidade por praça e trecho | Falta | Só a receita é por praça | Cascata por praça | Regra de divisão dos custos comuns entre praças, que é decisão da Controladoria |
| 41 | Tráfego por categoria de veículo | Parcial | Leve e pesado, com uma participação só para toda a concessão | Composição e tabela | Categorias do contrato, eixos e volume de cada uma por praça |
| 42 | Elasticidade tarifa x demanda | Parcial | Hipótese "tarifa afasta veículos" já declarada em `hipoteses.ts` | Dispersão com faixa | Histórico diário com mais de um reajuste. Sem isso não se mede elasticidade |
| 43 | Reajustes tarifários | Na tela | Alavanca `tarifa`, índice por ano e mês do reajuste (`mesReajuste`) | Árvore com reguladores | |
| 44 | Free Flow | Falta | | Maquete do pórtico | Confirmar se o contrato prevê, e a forma de cobrança |
| 45 | Evasão | Falta | | Régua e mapa | Passagens sem pagamento por praça |
| 46 | Arrecadação x recebimento | Parcial | `reconciliar` confere receita, recebimento e valor a receber | Lista de conferências | Extrato por meio de pagamento (dinheiro, AVI, cartão) |
| 47 | Físico-financeiro de obras | Parcial | Cronograma financeiro (`serieCapex`) | Par orçado e realizado, maquete da obra | Percentual físico medido por obra |
| 48 | Cronograma interativo de investimentos | Parcial | `investimentos` com cronograma e entrada em operação | Linha do tempo (a desenhar) | Arrastar a obra na linha do tempo: hoje se digita o mês novo |
| 49 | Reequilíbrio econômico-financeiro | Falta | | Comparação de cenários | Cláusula do contrato e fluxo de caixa marginal definido pelo regulador |
| 50 | Obrigações contratuais | Parcial | Marcos da concessão (`marcosDaConcessao`) | Lista com situação | Lista de obrigações, prazos e responsáveis |
| 51 | Impacto das obras em receita, caixa e dívida | Parcial | Caixa, depreciação e dívida por obra | Cascata e árvore | Efeito da obra no tráfego, que precisa de estudo |

## 5. Motor de dados

| Nº | Item | Situação | Existe no núcleo | Peça | Falta |
|---|---|---|---|---|---|
| 52 | Cruzamento entre módulos | Na tela | `medirElos` (regra) e `medirRelacoes` (histórico) | Mapa de calor de impactos | |
| 53 | Assistente financeiro contextual | Parcial | `responder`, sem serviço externo | Busca universal | Saber qual tela e qual número a pessoa está vendo |
| 54 | Tendência e sazonalidade | Parcial | Sazonalidade é premissa; o motor desconta tendência e estação (MD-04) | Linha | Medir a estação a partir do histórico real |
| 55 | Correlações | Na tela | `medirRelacoes`, com 12 hipóteses e correção de Holm | Tabela e dispersão | Dado real no lugar do exemplo |
| 56 | Validação estatística das previsões | Pronto | Teste fora do tempo, linha de base e embaralhamento (MD-07) | Quadro de notas | |
| 57 | Gestão por exceção | Na tela | `acompanhar` e `avaliarAlertas` | Leitura do período | |
| 58 | Alertas priorizados | Na tela | Ordem pelo efeito em reais | Situação e lista | Envio por e-mail e Teams, opcional por pessoa (dúvida 4), depende do servidor |
| 59 | Recomendações fundamentadas | Falta | | Leitura do período | Regra escrita por quem decide: o sistema mostra a medida e o efeito calculado, a pessoa escolhe |
| 60 | Precisão das previsões | Parcial | Erro medido no período de teste | Par previsto e realizado | Guardar cada previsão emitida para comparar com o que aconteceu |

## 6. Colaboração e produtividade

| Nº | Item | Situação | Existe no núcleo | Peça | Falta |
|---|---|---|---|---|---|
| 61 | Comentários ligados a valores | Na tela | `comentar`, com alvo e centro de custo | Vidro pílula e folha | |
| 62 | Menções a responsáveis | Falta | | Lista de escolha com busca | Regra de quem pode ser chamado, conforme o acesso ao centro de custo |
| 63 | Pedido de justificativa | Na tela | `justificar` e `exigeJustificativa` | Situação "Justificar" | Um limite só, de 5%, para os dois casos (dúvida 20) |
| 64 | Aprovação contextual | Na tela | `aprovar`, `reprovar` e `avancar`, com recusas testadas | Deslizar para aprovar | |
| 65 | Histórico visual de alterações | Parcial | Auditoria com antes, depois, autor e hora | Lista agrupada | Linha do tempo por número |
| 66 | Central de pendências | Na tela | `tarefasDe` | Lista e vidro circular com ponto | |
| 67 | Importação inteligente de planilhas | Parcial | `validarCarga`: rejeita linha com motivo | Situação por linha | Reconhecer colunas com outros nomes |
| 68 | Integração com Excel nos dois sentidos | Parcial | `lerXlsx` e `gerarXlsx` | Botão neutro | Devolver a mesma planilha alterada, sem perder a formatação de quem enviou |
| 69 | Exportar apresentações | Parcial | | Cartão de gráfico | Arquivo editável: hoje sai PDF, um quadro por página |
| 70 | Auditoria e controle de versões | Na tela | `novaVersaoDe`, `definirOficial` e auditoria | Seletor de versão e situação | |

## Ordem sugerida

Cada passo usa só o que o anterior deixou pronto.

1. **Respostas que já chegaram.** Mudam número; por isso vêm antes de qualquer tela.
   - Falta no código: EBITDA ajustado, sem a provisão de manutenção (dúvida 10); cobertura sem descontar IR e CSLL (6); frota pelos sete tipos de veículo, com quantidade, quilômetro por ano e custo de manutenção (14); mês de corte como premissa, hoje fixo em junho (9).
   - Já é premissa, falta o valor certo: limite de 5% para justificar o planejamento do Opex, hoje 20% (20); reajuste da tarifa em novembro, hoje julho no exemplo (9); limites de covenant (5); variação de cada premissa (7 e 8).
2. **Indicadores de investimento** (36). O fluxo de 30 anos já existe, e a diretoria decide por eles.
3. **Telas do que está pronto.** Feitas; sobram os itens ainda marcados como Pronto.
4. **Praças por dentro**: categoria de veículo (41), divisão de custos (40), meio de pagamento (46). Dependem de dado da operação.
5. **Servidor, acesso e carga do Protheus de hora em hora** (dúvidas 2 e 3). Libera favoritos, filtros, avisos por e-mail e Teams e cenários da equipe.
6. **Histórico real de 48 meses** (dúvida 21). Libera causa pelo histórico, previsão, elasticidade e precisão.
7. **O que depende do contrato**: Free Flow (44), evasão (45), reequilíbrio (49) e obrigações (50).

## O que este roteiro não decide

- Custo do capital próprio, taxa da captação futura, valores dos cenários e limites de covenant: são da empresa.
- Interpretação do contrato de concessão: é do Jurídico e do Regulatório.
