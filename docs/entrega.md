# Entrega: situação, cobertura e pendências

Valores em R$ mil. Todas as regras citadas vêm do documento "Documentação do sistema de planejamento".

## O que roda hoje

Aplicativo web com 27 telas, calculando 30 anos (360 meses) na hora. Dados fictícios. Tudo no navegador: sem servidor, sem Protheus, sem login corporativo.

Cobertura dos 47 requisitos funcionais: 39 prontos, 7 parciais e 1 fora (integração com o Protheus).

## Verificação (resultado medido)

| Verificação | Resultado |
|---|---|
| Testes unitários | 223 passam (motor, gestão, plano completo, fórmulas, exportação, importação .xlsx, backup, diferenças entre versões, armazenamento, cálculo no Worker, desempenho, passos dos botões − e +, glossário) |
| Testes de ponta a ponta (Edge) | 41 passam (rodados na última versão): usabilidade US-01 a US-05, backup e restauração, importação .xlsx, comparação de versões, praça nova, endereço próprio por tela, cascatas da DRE e do Fluxo, aprovação até a reprovação do Conselho, bloqueio durante a aprovação, acesso por perfil, Opex com justificativa e Desfazer, persistência após recarregar, teclado na DRE, detalhe por CC, `.xlsx` baixado, Indicadores, Simulador, celular (390 px), tela grande (1920 px), erro de plano guardado, navegador sem IndexedDB e console sem erro |
| `react-doctor` | nota 55 de 100, 0 erros (começou em 41, com 5 erros). Sobram avisos de estilo e falsos positivos avaliados um a um |
| Critérios de aceite CA-01 a CA-14 | Todos têm teste com o ID no nome |
| Check do Balanço | Zero em todos os meses: 360 meses da concessão fictícia e 40 cenários aleatórios com prejuízo, captação e dividendos |
| Desempenho (RNF-04) | 30 anos em cerca de 0,1 s; com 680 linhas de Opex e 600 investimentos, 245 ms (meta do documento: 10 min) |
| Tipos (`tsc`) e build de produção | Sem erros |
| Lint | Sem erros; restam avisos de estilo React |
| Regras de risco | Testadas também as recusas: perfil sem permissão, fora do calendário, versão congelada, quem elabora aprovar, Check diferente de zero, reprovação sem motivo |

## Além do documento

- **Assistente:** pergunta em português e resposta com número, gráfico ou tabela, calculada na hora pelo próprio sistema. Simula mudanças ("E se o tráfego cair 10%?"), explica variações e diz quando não entendeu. Não usa serviço externo.
- **Acompanhamento:** o sistema ordena sozinho os desvios pelo efeito em reais e confere limites (margem, cobertura, dívida, caixa, captação) em todos os anos do plano.
- **Cenários:** até três, lado a lado com o plano, com a diferença em cada resultado e um gráfico comum.
- **Faixas de risco:** 400 recálculos do plano com premissas sorteadas; mostra a faixa provável de cada resultado e a chance de precisar captar por ano.
- **Usuários e perfis:** o Administrador cria, edita e encerra acessos; toda mudança vai para a auditoria. Em "Meu perfil", cada pessoa escolhe tema, tamanho das letras e a tela que abre primeiro.
- **A estrada da concessão:** na Visão geral, arrastar o marcador troca o ano de todos os números.

- **Apresentação:** dez quadros com os números da versão aberta, em tela cheia ou PDF, para a reunião do Conselho.
- **Sensibilidade e metas:** qual premissa mais mexe com cada resultado e quanto ela precisa mudar para chegar a uma meta.
- **De cada R$ 100 arrecadados** (DRE) e **o caixa mês a mês em todos os anos** (Fluxo de caixa).
- **Regras completadas:** dívida de curto e longo prazo no Balanço, com ajuste entre os dois; pagamento de custos dividido em até quatro meses; numerário em trânsito.

## Requisitos funcionais

Legenda: **Pronto** = tela e cálculo funcionando e testados. **Parcial** = existe, mas falta uma parte (descrita). **Fora** = não feito nesta entrega.

| ID | Situação | Observação |
|---|---|---|
| RF-01 Premissas | Pronto | Por ano quando for preciso: tarifa, tráfego, CDI, quadro, encargos e dissídio aceitam valor próprio em cada ano |
| RF-02 Importar tráfego e receita reais | Pronto | Por arquivo; a receita real do ano anterior aparece ao lado da projeção em Receita e tarifa |
| RF-03 Crescimento, sazonalidade, tarifa | Pronto | |
| RF-04 Ajuste manual das médias | Pronto | Guarda calculado, ajustado, motivo e autor (RN-REC-06) |
| RF-05 PIS, COFINS, ISS | Pronto | ISS por município, com fator de vigência |
| RF-06 CBS, IBS, ICMS | Parcial | Calculados por alíquota com vigência. A regra de crédito e débito não está no documento |
| RF-07 Opex: média por CC e conta | Pronto | Realizado por arquivo; média dividida pelos meses do período (RN-OPX-02) |
| RF-08 Contas de exceção | Parcial | Mecanismo pronto (percentual da receita). A lista de contas é a decisão 10 |
| RF-09 Digitação ou arquivo | Pronto | Opex planejado por arquivo, 1º e 2º ano, com justificativa exigida acima do limite |
| RF-10 OBZ | Pronto | Valor digitado por mês prevalece sobre a média |
| RF-11 Justificativa por linha | Pronto | Obrigatória acima do limite de desvio (RN-OPX-08) |
| RF-12 Folha real e quantitativos | Pronto | Por arquivo: médias por CC, função e nível, e quantitativo por mês |
| RF-13 Salário, encargos, benefícios | Pronto | Por CC, função e nível; dissídio por sindicato e data-base |
| RF-14 2º ano de Folha e Opex | Pronto | Índice próprio por conta, valores digitados do 2º ano e premissas de folha por ano |
| RF-15 Depreciação dos bens existentes | Pronto | Carga por arquivo dos valores mensais |
| RF-16 Depreciação dos bens planejados | Pronto | Linear, mês seguinte à entrada, teto do custo e do fim da concessão |
| RF-17 Capex e frota | Parcial | Cadastro de investimentos pronto. A renovação de frota tem limites por tipo, mas não gera investimento sozinha (decisão 22) |
| RF-18 Receita financeira | Pronto | Realizado importado por arquivo; os meses seguintes são calculados sobre o caixa |
| RF-19 Contratos existentes | Pronto | Editáveis e carregados por arquivo |
| RF-20 Novos contratos | Pronto | Cadastro de novo contrato na tela, com mês de contratação, SAC ou Price e juros por contrato |
| RF-21 Outras despesas financeiras | Pronto | Valor mensal digitado |
| RF-22 LALUR | Parcial | IR e CSLL com saldos separados, compensação de 30%, virada de ano e histórico por arquivo. Diferidos não (decisão 16) |
| RF-23 Consolidação | Parcial | Eliminação, minoritários, equivalência e bloqueio por diferença, com duas empresas e uma coligada de demonstração (decisão 21) |
| RF-24 e RF-42 Simulador | Pronto | |
| RF-25 DRE, Fluxo, Balanço do Modelo | Parcial | Estrutura com as principais rubricas e os códigos DRE. O Modelo.xlsx não estava disponível para conferir todas |
| RF-26 Calendário | Pronto | |
| RF-27 Versões de até 30 anos | Pronto | |
| RF-28 Aprovação por nível | Pronto | |
| RF-29 Acesso por módulo e CC | Pronto | Dentro do aplicativo (ver pendência 1) |
| RF-30 Mapa de custos | Pronto | |
| RF-31 Justificativa de variações | Pronto | |
| RF-32 Comparações | Pronto | Orçado x real do mês, acumulado e orçado do ano x forecast |
| RF-33 Detalhe até conta e CC | Pronto | |
| RF-34 EBITDA e indicadores | Pronto | EBITDA e margem, mais indicadores criados por fórmula na tela Indicadores |
| RF-35 Forecast de 24 meses | Pronto | Integrado: rever receita, custos ou investimentos recalcula os três demonstrativos, com o Balanço fechado |
| RF-47 Visões mensal e anual juntas | Pronto | Anos expansíveis; 2 primeiros abertos por padrão |
| RF-36 Modelo multidimensional | Pronto | Análise livre: linhas, colunas e filtros por versão, empresa, período, rubrica, conta, CC, praça e canal |
| RF-37 Grade tipo planilha | Pronto | Validação imediata, edição por célula e colar uma linha do Excel no Opex |
| RF-38 Distribuição de valores | Pronto | Ratear total anual no Opex: igual, proporcional à sazonalidade ou por pesos |
| RF-39 Motor de recálculo | Pronto | Recalcula tudo a cada alteração (não incremental, e é rápido o bastante) |
| RF-40 Cadastro de fórmulas | Pronto | Parâmetros, índices e fórmulas de indicadores sem novo desenvolvimento |
| RF-41 Cópia e comparação de versões | Pronto | Cópia e comparação lado a lado, com gráfico |
| RF-43 Painéis configuráveis | Pronto | Cada pessoa cria os seus gráficos e tabelas na Visão geral, além de ligar, desligar e reordenar blocos |
| RF-44 Tarefas e avisos | Parcial | Pendências, aviso de prazo e central de avisos (sino); sem notificação externa |
| RF-45 Comentários | Pronto | Visíveis só a quem tem acesso ao CC |
| RF-46 Integração com o Protheus | Fora | Dez cargas por arquivo, com registro de rejeições e total para conferência; falta a conexão agendada |

## Requisitos não funcionais

| ID | Situação |
|---|---|
| RNF-01 Segurança por perfil | Parcial: aplicada em telas, relatórios, exportações e detalhe, mas no navegador (pendência 1) |
| RNF-02 Login único corporativo | Fora |
| RNF-03 Auditoria | Pronto: valor, premissa, aprovação, calendário |
| RNF-04 Desempenho | Pronto |
| RNF-05 Rastreabilidade | Pronto: clique em qualquer número |
| RNF-06 Precisão | Pronto: sem arredondamento intermediário |
| RNF-07 Exportação | Pronto: .xlsx nativo (zip validado, abertura no Excel não testada) e impressão para PDF |
| RNF-08 Backup e restauração | Parcial: cópia de segurança em arquivo e restauração validada (Auditoria e acessos); o backup diário automático depende do servidor |
| RNF-09 Privacidade da folha | Pronto: sempre agregada por CC |

## Como rodar os testes

```
npm test        # unitários (Vitest)
npm run e2e     # ponta a ponta no Edge (liga o servidor sozinho se precisar)
```

## Revisão de design (honesta)

Um revisor independente de design avaliou o aplicativo em 23 rodadas. As sete primeiras reprovaram (de 5,1 a 6,75 de 10). Da oitava em diante a nota subiu de 7,0 até 9,0, e a última rodada **aprovou as 19 telas com nota 9** (meta do cliente: nenhuma tela abaixo de 9), em 1440 px, 1920 px, celular de 390 px e tema escuro.

O que mudou para chegar lá: cascatas da DRE e do Fluxo (barras horizontais no celular); frase de conclusão no topo de todas as telas de cálculo; total do ano logo após o nome em todas as tabelas; os 12 meses cabem sem rolar a partir de 1280 px; aviso e esmaecimento quando a tabela rola; marcos da concessão com legenda nos gráficos de 30 anos; mesmo formato de data (mmm/aa), de unidade (sufixo dentro do campo) e de casas decimais em todas as telas; Simulador com a origem marcada em cada controle; Consolidação, Importações, Indicadores e Versões reorganizados; celular sem nenhuma tela mais larga que 390 px (há um teste automático para isso).

O revisor trabalhou só com capturas de tela: o navegador dele não conectou em nenhuma rodada. Interação, foco por teclado e estados de erro foram verificados pelos testes de ponta a ponta, não pelo revisor. Ficaram como sugestões opcionais, sem baixar nota: sobra de espaço no fim de dois cartões do Painel, recuo do texto de dois botões discretos em Indicadores e nomes longos em três linhas na tabela de investimentos do celular.

## Usabilidade para todos os públicos

Regras US-01 a US-05 em `docs/usabilidade.md`, com teste de aceite para cada uma (`e2e/usabilidade.spec.ts`):

- US-01 alvos de toque de 44 px no celular e no tablet;
- US-02 botão "Letras maiores", guardado no aparelho;
- US-03 "?" ao lado de EBITDA, VDM, Opex, Capex, CDI, Payout e outros 19 termos, com a explicação em palavras simples;
- US-04 botões − e + nos campos de número em tela de toque, com as mesmas validações da digitação;
- US-05 Orçado x real em cartões no celular, sem rolagem lateral.

O botão Desfazer agora diz o que vai desfazer ("Desfazer: Tarifa leve (R$)").

## Regras ajustadas depois da revisão

- Nas etapas de aprovação, ninguém edita premissas, nem a Controladoria (tabela 4.1). Para reabrir, reprova-se a versão.
- O limite de desvio do Opex (20%) é premissa e só a Controladoria altera. Antes, qualquer área podia mudar o limite que a controla.
- Desfazer: só quem fez a alteração desfaz, nunca em versão aprovada, e o desfazer fica na auditoria.
- Juros por contrato: cada financiamento rende na sua taxa. Um contrato novo só passa a render no mês seguinte ao da captação.

## Pendências para decidirmos

As perguntas ao cliente, com opções e recomendação, estão em `docs/duvidas.md`.

1. **Segurança real.** O "Ver como" é um seletor de demonstração e as permissões são aplicadas no navegador. Em produção elas precisam ser aplicadas no servidor, com login único. Sem isso, nada é seguro. Recomendação: antes de qualquer uso com dados reais, construir o servidor e o login.
2. **Decisão 4 (de/para entre os demonstrativos).** Usei o de/para proposto no anexo do documento. Precisa da validação da Controladoria. Os arquivos originais (Modelo.xlsx, Descritivo, diagramas) não estavam na pasta; confirmar as rubricas contra eles.
3. **Decisão 21 (consolidação).** Quais empresas, participação e método. A demonstração usa duas empresas e uma coligada fictícias.
4. **Decisão 22 (renovação de frota).** Os limites por tipo de veículo são parâmetros de exemplo.
5. **Regra de CBS e IBS.** Crédito e débito não estão no documento. As alíquotas da reforma tributária na demonstração são ilustrativas e neutras em relação ao regime atual. A área fiscal precisa confirmar o calendário (o documento avisa que ele veio de resumos de busca).
6. **Decisão 16 (IR e CSLL diferidos), decisão 13 (fórmula do EBITDA) e decisão 10 (contas de exceção).** Seguem pendentes. O EBITDA usa a fórmula literal RN-DRE-06.
7. **Captação sugerida para o caixa mínimo.** Usa a taxa do primeiro contrato. A taxa de captação futura é uma decisão da Tesouraria.
8. **Persistência.** Os dados ficam no IndexedDB do navegador (com migração do armazenamento antigo e gravação agrupada). Em produção, banco de dados no servidor.
9. **Itens de plataforma que ficaram fora:** notificações externas (e-mail) e conexão agendada com o Protheus.
10. **Qualidade do código:** sem erros no `react-doctor`. Ficam avisos que avaliei e não corrigi por não terem impacto real: chaves por índice em listas fixas de meses e rótulos, buscas em vetores de poucos itens, exportações de arquivo que só afetam a recarga em desenvolvimento, funções de tela longas (Painel, Gestão, Relatórios) que podem ser divididas quando crescerem.
11. **Gráficos próprios** ficam no navegador de cada pessoa. Com servidor, passam a acompanhar o usuário.
12. **Realizado de demonstração.** Enquanto não houver carga, os meses realizados são fictícios. O mês de corte (junho) é fixo nesta entrega.
