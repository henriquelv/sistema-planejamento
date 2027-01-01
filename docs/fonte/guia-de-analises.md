# Guia de análises da concessão

Fonte principal do projeto para tudo que lê, calcula, explica e mostra dado. Adaptação do guia de arquitetura de motor de dados, versão de 24/11/2026, para uma concessionária de rodovias.

Como os documentos se dividem:

| Documento | Responde |
|---|---|
| Este guia | O método: princípios, motor, técnicas, validação, frases, gráficos e contrato de dados |
| [Conhecimento do domínio](conhecimento-do-dominio.md) | O que se liga a quê numa concessão e o que vale investigar |
| [Motor de dados](../motor-de-dados.md) | As regras MD-01 a MD-13, que já estão no código e têm teste |
| [Sistema de design](../../design-system/README.md) | Como cada resposta aparece |
| [Roteiro](../roteiro.md) | O que existe, o que falta e a ordem |

Se dois documentos discordarem, vale a regra com teste no código. A diferença é anotada aqui.

## 1. Princípios

1. **Só leitura na origem.** O sistema lê o Protheus e o sistema de pedágio. Nunca grava neles.
2. **Exceção primeiro.** A tela abre pelo que fugiu do plano, ordenado pelo efeito em reais.
3. **Número com frase e imagem.** Todo indicador diz o que significa. Número solto é defeito.
4. **Associação não é prova de causa.** O aviso acompanha toda relação medida no histórico (MD-01).
5. **Previsão precisa vencer uma regra simples.** Se não vence o mesmo mês do ano anterior corrigido pelo ritmo recente, fica de fora, e isso fica registrado (MD-07).
6. **Dado ausente fica ausente.** Nunca vira zero nem média (MD-08). Aparece como "Sem dados".
7. **Problema no dado é notícia.** Lacuna, erro de digitação, unidade trocada e código de falha são apontados em frase, nunca corrigidos em silêncio (MD-09).
8. **Frase por regra.** A mesma entrada gera sempre a mesma frase, com teste (MD-11).
9. **O sistema informa, a pessoa decide.** Nenhum cálculo aprova orçamento, muda tarifa ou bloqueia pagamento.
10. **Equipe, nunca pessoa.** Horas extras, folha e atendimentos são totais por centro de custo, função ou praça. Nome, placa e número de TAG não entram em análise (MD-12).
11. **Permissão antes do cálculo.** Quem não pode ver um centro de custo não recebe o número nem a soma que permita deduzi-lo.

### Resultado negativo também é resultado

Boa parte das previsões elaboradas não supera uma regra simples bem escolhida. Quando isso acontece, o sistema mostra "Não venceu a regra simples" com as duas notas lado a lado. Esconder o fracasso faria a diretoria confiar no que não funciona.

### Vetos do domínio

Nenhum cálculo pode:

- estimar desempenho de pessoa identificável;
- usar placa, TAG, imagem de veículo ou trajeto individual;
- afirmar que existe direito a reequilíbrio contratual: o sistema calcula o efeito, e o Jurídico e o Regulatório interpretam;
- recomendar tarifa acima do limite do contrato;
- mostrar previsão sem dizer de que data é o dado.

`[NEEDS CLARIFICATION: confirmar esta lista com Controladoria, Jurídico e Regulatório]`

## 2. Áreas de análise

| Área | Pergunta que abre a tela | Número principal | Bom é |
|---|---|---|---|
| Receita e tráfego | A arrecadação está no plano? | Receita de pedágio | subir |
| Custos e operação | Onde se gastou fora do orçado? | Custos por rubrica | descer |
| Pessoas | O quadro e os encargos cabem no orçamento? | Folha com encargos | descer |
| Obras e investimentos | O cronograma e o gasto andam juntos? | Investimento realizado | no plano |
| Caixa e dívida | Falta dinheiro em algum mês? | Caixa no fim do mês | subir |
| Tributos | O que se paga e quando? | Tributos do período | no plano |
| Concessão em 30 anos | O contrato se paga? | EBITDA e caixa por ano | subir |
| Qualidade do dado | Posso confiar neste número? | Conferências que fecham | subir |

"No plano" quer dizer que fugir para qualquer lado pede explicação: gastar menos em obra pode ser atraso, não economia.

## 3. Motor em três velocidades

| Velocidade | O que roda | Situação |
|---|---|---|
| 1. Direto em memória | O plano inteiro: 30 anos, três demonstrativos, cenários, sensibilidade, risco, relações em 48 a 60 meses | **Em uso**, em TypeScript, fora da linha principal do navegador |
| 2. Colunar no servidor (DuckDB sobre Parquet) | Passagens por praça, hora e categoria; percentis e cruzamentos grandes | **Quando houver dado horário e servidor** |
| 3. Em lote, fora do horário (Python) | Técnicas da seção 5 que pedem centenas de observações | **Quando houver histórico real de 48 meses** |

**Quando passar para a velocidade 2.** O guia de origem mediu que o cálculo direto ganha até cerca de 400 mil valores. Aqui:

| Dado | Conta | Valores por ano | Velocidade |
|---|---|---|---|
| 12 indicadores por mês | 12 x 12 | 144 | 1 |
| Plano de 30 anos com 680 linhas de custo | 680 x 360 | 244.800 no total | 1 |
| Praça por hora e por categoria (exemplo com 3 praças e 10 categorias) | 3 x 10 x 8.760 | 262.800 | 1 no primeiro ano, 2 a partir do segundo |
| Cada passagem (38 mil veículos por dia na concessão de exemplo) | 38.000 x 365 | 13,9 milhões | 2 |

Medir de novo com o volume real antes de instalar qualquer coisa.

### Caminho do dado quando houver servidor

```mermaid
flowchart LR
  P[(Protheus)] -- leitura a cada hora --> E[Extração só leitura]
  T[(Sistema de pedágio)] -- leitura a cada hora --> E
  X[Planilhas] --> V[Validação por linha]
  E --> V
  V --> Q[Qualidade e conferência]
  Q --> N[Núcleo de cálculo]
  N --> F[Frases por regra]
  F --> C[Contrato da área]
  C --> I[Tela]
  N --> C
```

- **Extração**: conta que só lê, colunas escolhidas uma a uma, sem dado pessoal, senha fora dos arquivos.
- **Hora em hora** para o Protheus, como a Controladoria pediu (dúvida 3). O acesso técnico ainda não existe.
- **Cache por área**, de 5 a 15 minutos, apagado quando entra carga nova. Cem pessoas abrindo o mesmo painel geram um cálculo só.
- **Aviso de mudança** leva só o identificador. A tela busca o número de novo, passando pela permissão.
- **Treino nunca roda junto com a consulta.** O lote entrega um arquivo de resultado; o servidor confere e grava.

### Peças de código aberto, na ordem em que fazem falta

As licenças são as informadas no guia de origem. Conferir de novo no dia da adoção.

| Quando | Peça | Para quê | Licença |
|---|---|---|---|
| Em uso | `simple-statistics` | Correlação, mediana e normal | ISC |
| Servidor | `duckdb/duckdb` | Percentis e cruzamentos grandes | MIT |
| Servidor | `apache/arrow` | Troca de tabelas em Parquet | Apache 2.0 |
| Histórico real | `scikit-learn`, `statsmodels`, `scipy` | Técnicas da seção 5 | BSD-3 |
| Histórico real | `shap` | Explicar cada previsão | MIT |
| Histórico diário longo | `amazon-science/chronos-forecasting` | Previsão de tráfego, sempre contra a regra simples | Apache 2.0 |
| Nunca embarcar | `biolab/orange3` | Só para estudo | GPL-3.0 |

Os gráficos são próprios, em SVG, no sistema de design. Biblioteca pronta só se um gráfico necessário não couber nele.

## 4. Qualidade e comparação

| Detector | Regra | Exemplo na concessão | No código |
|---|---|---|---|
| Cobertura | Parte dos períodos esperados que tem registro | Praça sem carga no fim de semana faz a média parecer maior | MD-09 |
| Duas unidades | Valor 100 vezes fora da mediana em 5% ou mais dos registros | Receita em reais misturada com R$ mil | MD-09 |
| Digitação | O mesmo, em menos de 5% | Uma vírgula fora do lugar | MD-09 |
| Campo repetido | 50% ou mais dos valores iguais aos de outro campo | Recebido copiado do faturado | MD-09 |
| Código de falha | -1, 999, 9999 | Contador de pista fora do ar | MD-09 |
| Zero que é ausência | Zero onde não é possível ser zero | Praça aberta com tráfego zero | Falta: pede a lista de campos |

**Comparar sempre com a base escrita.** Nesta ordem: orçado do mesmo período; mesmo mês do ano anterior; cenário escolhido. Nunca mês contra mês anterior em receita, porque férias e feriados enganam. Sem base, a tela diz "Sem base de comparação".

**Desvio que pede justificativa:** 5% para planejar e para acompanhar (dúvida 20, resposta B). O código ainda usa 20% no planejamento do Opex; está no primeiro passo do roteiro.

**Migração:** quando os dados do Modelo.xlsx chegarem, rodar as mesmas entradas na planilha e no sistema e comparar até quatro casas. Toda diferença tem de ser explicada.

## 5. Técnicas

Cada técnica entra com pergunta, entrada, regra simples a vencer, critério e amostra mínima. Abaixo da amostra, a resposta é "Base insuficiente", com quanto falta.

A frequência do dado decide o que é possível:

| Dado | 200 observações em |
|---|---|
| Mensal | 16 anos e 8 meses |
| Diário | 6 meses e 20 dias |
| Por hora | 9 dias, mas o ciclo semanal pede pelo menos 4 semanas |

Por isso, com dado mensal vale correlação e comparação simples; floresta, rede neural e regras de associação esperam dado diário.

| Técnica | Pergunta na concessão | Vence quando | Amostra | Situação |
|---|---|---|---|---|
| Correlação com defasagem | Mais tráfego antecipa gasto com pavimento? | MD-05 | 48 meses | No código |
| Previsão contra regra simples | O tráfego ajuda a prever atendimentos? | MD-07 | 48 meses | No código |
| Simulação de Monte Carlo | Qual a faixa provável do EBITDA? | Descritiva | Não se aplica | No código |
| Carta de controle | O tráfego de hoje está fora do normal para este dia da semana? | Descritiva, limite de 3 desvios | 20 observações | Com dado diário |
| Mediana móvel | Que dias fogem do comum? | Descritiva, 3,5 desvios robustos | 14 períodos | Com dado diário |
| Ciclo do dia e da semana | Quando a praça enche? | R² de teste de 0,05 ou mais | 200 e 4 ciclos | Com dado por hora |
| Regressão com intervalo | Quanto um feriado soma no tráfego? | R² de teste 0,01 acima da média | 200 | Com dado diário |
| Intervalo de Wilson | A evasão da praça A é mesmo maior que a da B? | Intervalos separados | 20 por praça | Com dado de evasão |
| Kruskal-Wallis | O custo por quilômetro muda entre trechos? | p abaixo de 0,01 com Holm | 20 por trecho | Com custo por trecho |
| Kaplan-Meier | Quanto dura um recapeamento até nova intervenção? | Descritiva | 30 eventos | Com histórico de obras |
| Floresta e reforço de gradiente | O que mais pesa no número de atendimentos? | 0,02 acima da regressão linear | 200 | Velocidade 3 |

**Fora por padrão:** texto livre de ocorrências (risco de dado pessoal), casos parecidos um a um, e preencher vazio com média.

**Elasticidade da tarifa** não sai de correlação mensal. Tarifa muda uma vez por ano, junto com inflação e época. Só vale com dado diário em torno de mais de um reajuste e com controle de calendário.

## 6. Validação

1. Treino no passado, teste no futuro. Nunca sorteio de linhas.
2. Regra simples declarada antes do teste.
3. Critério de vitória em função com teste.
4. Cem embaralhamentos; a nota real precisa superar 95.
5. Correção de Holm quando se testam vários pares.
6. Amostra mínima sem exceção.
7. Erro na unidade do negócio: "erra R$ 180 mil por mês", não só uma nota.
8. Explicação de cada previsão.
9. Todos os pares testados aparecem, inclusive os que falharam (MD-03).

## 7. Vida de uma previsão

| Estado | Efeito |
|---|---|
| Sombra | Calcula e guarda, só a área técnica vê |
| Ativa | Aprovada por uma pessoa, com nome e data. Pode gerar aviso |
| Aposentada | Trocada ou desligada. O histórico fica |

Para virar ativa: pelo menos quatro semanas em sombra e comparação com o que aconteceu. Previsão guardada não se altera; só se preenche depois o valor real. Uma versão ativa por assunto.

`[NEEDS CLARIFICATION: quem aprova a ativação em cada área]`

O mesmo desenho já vale para o orçamento: versão com estado, aprovação nomeada, recusa de quem elabora aprovar e auditoria de tudo.

## 8. Frases

A abertura de cada área é uma lista de achados do mais pesado para o mais leve. O primeiro aparece em destaque; no máximo mais cinco.

Cada regra de frase tem: identificador interno (nunca na tela), gatilho com amostra mínima, peso em reais, base de comparação, formato e fecho.

| Padrão | Molde |
|---|---|
| Desvio contra o orçado | "EBITDA R$ 2,1 mi abaixo do orçado" |
| Concentração | "2 de 6 contas somam 78% do gasto a mais; a maior é Manutenção" |
| Caixa | "Caixa precisa de R$ 21,7 mi de captação entre 2028 e 2030" |
| Limite | "Cobertura da dívida fica abaixo de 2,00 vezes em 2031 e 2032" |
| Praça | "Mogi Mirim é a praça mais distante do plano" |
| Relação no histórico | "Tráfego e atendimentos andam juntos (r = 0,52 em 48 meses). Associação não é prova de causa." |
| Qualidade | "Faltam 4 de 31 dias na praça de Itapira. O total de maio está incompleto." |

Estilo: frase curta, número no começo ou logo depois do nome, sem jargão, sem código interno. Reais com "mil", "mi" ou "bi"; vírgula decimal; uma casa em percentuais; sinal sempre escrito na variação.

## 9. Gráficos

Todo gráfico tem a pergunta no título, a resposta em número logo abaixo, o desenho e a tabela equivalente. Nenhum depende só de cor.

| Pergunta | Gráfico | No sistema de design |
|---|---|---|
| Como evoluiu e o que mudou entre dois pontos? | Linha com dois puxadores | `intervalo` |
| Por que mudou? | Cascata que abre em cada efeito | `cascata` |
| Para onde vai o dinheiro? | Fluxo (Sankey) | `fluxo` |
| O que mais mexe com o resultado? | Tornado | `tornado` |
| Qual a faixa provável? | Leque | `leque` |
| Quão perto do limite? | Régua | `regua` |
| Quanto já usei do orçamento? | Colunas de uso | `colunasUso` |
| Quanto falta ou sobra num índice? | Arco | `medidor` |
| Está subindo ou caindo? | Linha com dois puxadores | `intervalo` |
| O que afeta o quê? | Mapa de calor de impactos | `rm-calor` |
| Como a conta é feita? | Árvore de direcionadores | catálogo, seção Gráficos |
| Onde, na rodovia? | Mapa com maquetes | `mapa` |
| Realizado contra orçado, um número | Par de barras | `par` |

**A desenhar quando o dado chegar:** cronograma de obras, faixa de dias (coleta por praça), histograma, dispersão com faixa, quadrante de prioridade (volume x evasão por praça), quadro de notas da previsão, caixa por grupo.

**Maquete só para coisa que existe na estrada.** Número financeiro nunca vira barra em três dimensões.

**Desempenho:** o gráfico é desenhado na largura real, e a letra não encolhe por escala. Cálculo pesado só começa quando a seção chega perto da tela.

**Diferença em relação ao guia de origem:** ele pede letra de pelo menos 14 px em gráfico. A escala da marca tem legenda de 13 px; ela fica só para eixo e nota, em peso 600 e contraste de texto normal.

## 10. Contrato entre núcleo e tela

A tela desenha; não calcula. Tudo que aparece sai pronto do núcleo ou do servidor, com a origem junto.

```json
{
  "area": "receita",
  "recorte": { "versao": "orcamento-2027", "de": "2027-01", "ate": "2027-06", "base": "orçado", "cenario": null },
  "dados_ate": "2027-06-30T23:00:00-03:00",
  "leitura": [
    { "tom": "atencao", "titulo": "Receita R$ 2,1 mi abaixo do orçado", "efeito": -2142.0, "grafico": "ponte" }
  ],
  "indicadores": [
    { "codigo": "DRE100", "nome": "Receita", "valor": 80319.0, "natureza": "real", "situacao": null,
      "base": 82461.0, "bom": "subir", "regra": "identificador da regra de cálculo" }
  ],
  "graficos": [
    { "id": "ponte", "tipo": "cascata", "pergunta": "Por que a receita ficou abaixo do orçado?",
      "resposta": "Menos tráfego em Mogi Mirim.", "dados": {}, "tabela": { "cab": [], "linhas": [] } }
  ]
}
```

- Valores em R$ mil, como número. A tela formata com as funções de `src/analise/format.ts`.
- `natureza`: `real`, `orcado`, `projetado` ou `simulado`. `situacao`: uma das seis do sistema de design, ou nula.
- Sem dado, a lista vem vazia e a tela explica. Nunca erro, nunca zero inventado.
- Sem permissão, a resposta é recusada antes do cálculo.

## 11. Parâmetros

| Decisão | Valor | De onde vem |
|---|---|---|
| Comparação padrão | Orçado do mesmo período | Este guia |
| Limite de justificativa | 5% | Dúvida 20 |
| Fechamento do ano | Dezembro | Dúvida 9 |
| Reajuste de custos | Mês a mês | Dúvida 9 |
| Reajuste da tarifa | Novembro | Dúvida 9 |
| Limites de covenant | Preenchidos pela empresa | Dúvida 5 |
| Variação das premissas | Preenchida pelo gestor, cada uma na sua data | Dúvidas 7 e 8 |
| Carga do Protheus | De hora em hora | Dúvida 3 |
| Amostra mínima mensal | 48 meses | MD-06 |
| Período de teste | 12 meses | `src/motor/parametros.ts` |
| Correlação mínima | 0,30 | `src/motor/parametros.ts` |
| Significância | 0,01 com Holm | `src/motor/parametros.ts` |
| Tempo de resposta | 2 segundos em 95 de cada 100 consultas | Guia de origem |
| Retenção de histórico e auditoria | `[NEEDS CLARIFICATION: prazo exigido pelo contrato e pela auditoria]` | |

## 12. Passos, com o que prova cada um

1. Lista de fontes, unidades, donos e as dez perguntas mais importantes. Pronto quando cada pergunta aponta a tabela e a coluna.
2. Vetos e dado pessoal. Pronto quando um teste prova que nome, placa e TAG não saem na extração.
3. Extração só leitura. Pronto quando os testes provam as recusas sem abrir conexão.
4. Qualidade. Pronto: MD-08 e MD-09.
5. Conferência entre módulos. Pronto: MD-10.
6. Frases. Pronto em `src/analise/alertas.ts`; cada área nova acrescenta as suas.
7. Contrato da seção 10 e permissão no servidor.
8. Dado por hora e velocidade 2, com a medição registrada.
9. Histórico real, técnicas da seção 5, uma por vez, com um caso que vence e um que perde.
10. Previsões em sombra, com o valor real preenchido depois.
11. Telas com as peças do sistema de design, de 390 a 1920 px, com volume alto de teste.
12. Aprovação nomeada, avisos opcionais por e-mail e Teams, e caminho de volta.

## 13. O que ficou de fora do guia de origem

| Parte | Motivo |
|---|---|
| Previsão instantânea a cada evento (ONNX) | Não há decisão em tempo real no orçamento |
| Armazenamento S3 e evidência congelada com hash | Só com servidor; a auditoria atual guarda antes, depois, autor e hora |
| Conjuntos de risco com garantia de cobertura | Só para aviso de classificação, que ainda não existe |
| Trocas por outras linguagens e fornecedores | O projeto já tem linguagem definida |
