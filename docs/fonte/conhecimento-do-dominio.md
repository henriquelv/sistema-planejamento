# Conhecimento do domínio

O que se liga a quê numa concessionária de rodovias, o que vale investigar e com que cuidado. Adaptação da base de conhecimento de um motor de dados industrial: os setores, as relações e as conferências foram trocados pelos de uma concessão de pedágio.

**O que este documento é:** lista de hipóteses de negócio. Não prova nenhuma relação, não descreve as tabelas do Protheus nem do sistema de pedágio e não autoriza mudança em sistema nenhum.

O método está no [guia de análises](guia-de-analises.md).

## 1. Regras de uso

- Cada relação é hipótese, não causa.
- Separar quatro coisas: dependência de operação, associação estatística, relação contábil e causa.
- Usar só o que já se sabia na data da previsão. Receita fechada de junho não prevê junho.
- Não inventar tabela, coluna ou chave. Os nomes daqui são conceitos a procurar na fonte real.
- Cruzar dado não melhora previsão por si só. A melhora tem de aparecer no teste (MD-07).
- Dado de pessoa fica fora. Folha, horas e atendimentos entram somados.

Símbolos: `A → B`, A pode ajudar a prever ou explicar B. `A ↔ B`, um confere o outro. **P1**, investigar primeiro. **P2**, depois.

## 2. Setores

| Setor | Assuntos | No núcleo hoje |
|---|---|---|
| Arrecadação | Receita por praça, meio de pagamento, tarifa, receitas acessórias | Receita por praça e por canal (cobrança manual e AVI), com tarifa leve e pesada, mais receitas acessórias |
| Operação | Tráfego, atendimentos na pista, guinchos, inspeção, centro de controle | Tráfego médio por praça; atendimentos só no histórico de exemplo |
| Conservação | Pavimento, sinalização, roçada, drenagem | Custo por conta e centro de custo |
| Obras | Ampliações, recapeamentos, recuperação de estruturas | Investimento com cronograma e entrada em operação |
| Frota | Sete tipos de veículo, combustível, manutenção, renovação | Limites de idade e quilômetro; falta o cadastro por tipo (dúvida 14) |
| Pessoas | Quadro, escalas, horas extras, dissídio por sindicato | Folha por centro de custo, função e sindicato |
| Suprimentos | Pedidos, contratos, prazos | Só no histórico de exemplo |
| Financeiro | Caixa, recebimentos, pagamentos, dívida, captação | Fluxo de caixa, contratos e caixa mínimo |
| Tributos | PIS, COFINS, ISS por município, IR, CSLL e a transição para CBS e IBS | Alíquotas com vigência; crédito e débito em estudo (dúvida 15) |
| Controladoria | Orçamento, realizado, fechamento, consolidação | Versões, aprovação, justificativa e auditoria |
| Regulatório | Contrato, obrigações, fiscalização, reajuste, reequilíbrio | Marcos da concessão |

Os sete tipos de veículo da frota: leve da operação, guincho leve, guincho pesado, leve da administração, caminhão-pipa, caminhão boiadeiro e inspeção de tráfego.

## 3. Como os setores se alimentam

```mermaid
flowchart LR
  OP[Operação] --> AR[Arrecadação]
  OP --> CV[Conservação]
  OP --> FR[Frota]
  OP --> PE[Pessoas]
  CV --> SU[Suprimentos]
  OB[Obras] --> OP
  OB --> FI[Financeiro]
  SU --> FI
  AR --> FI
  AR --> TR[Tributos]
  PE --> CO[Controladoria]
  FR --> CO
  CV --> CO
  TR --> FI
  FI --> CO
  RG[Regulatório] --> AR
  RG --> OB
  CO --> RG
```

A seta é fluxo de informação para análise, não ordem de execução. Ciclo é normal: obra muda tráfego, tráfego desgasta a pista, a pista pede obra. Trata-se com foto datada e defasagem.

## 4. Relações entre setores

**Situação:** *regra* já é calculada pelas fórmulas do plano; *testada* está em `src/motor/hipoteses.ts` e espera histórico real; *a mapear* ainda não tem dado.

### P1, investigar primeiro

| Origem → destino | O que olhar na origem | O que explicar | Por quê | Situação |
|---|---|---|---|---|
| Operação → Arrecadação | Veículos por dia, categoria, isentos | Receita de pedágio | Cada passagem paga tarifa | Regra e testada |
| Regulatório → Arrecadação | Reajuste, data, arredondamento | Receita | A tarifa vem do contrato | Regra |
| Arrecadação → Financeiro | Receita por meio de pagamento | Recebimento | O automático cai na conta depois; o dinheiro, na hora | Regra e testada |
| Operação → Conservação | Tráfego pesado, eixos | Gasto com pavimento, meses depois | O peso desgasta a pista | Testada |
| Operação → Pessoas | Atendimentos por turno | Horas extras | Ocorrência fora do normal estica o turno | Testada |
| Operação → Frota | Atendimentos, quilômetro rodado | Combustível e manutenção | Cada chamado põe viatura na estrada | Testada |
| Obras → Financeiro | Cronograma, medição | Captação e juros | O investimento vem antes da receita | Regra |
| Suprimentos → Financeiro | Pedidos, condição de pagamento | Pagamentos | Pedido de hoje vence depois | Testada |
| Operação → Operação | Feriado, férias, chuva, safra | Tráfego do dia | O calendário muda o volume | A mapear |

### P2, depois

| Origem → destino | O que olhar na origem | O que explicar | Por quê | Situação |
|---|---|---|---|---|
| Conservação → Suprimentos | Programa de obras de conservação | Compras de material | Obra consome insumo | Testada |
| Pessoas → Pessoas | Quadro | Horas extras | Equipe menor cobre turno com hora extra | Testada |
| Arrecadação → Operação | Tarifa | Tráfego | Tarifa maior pode desviar veículo | Testada, com ressalva na seção 6 |
| Operação → Controladoria | Tráfego | Energia das praças | Praça cheia pode gastar mais | Testada |
| Pessoas → Operação | Quadro | Atendimentos feitos | Equipe maior pode atender mais | Testada |
| Obras → Operação | Faixa interditada, desvio | Tráfego durante a obra | Obra pode afastar ou atrasar | A mapear |
| Obras → Operação | Faixa nova em operação | Tráfego depois da obra | Capacidade pode atrair | A mapear |
| Conservação → Operação | Estado do pavimento | Atendimentos e acidentes | Pista ruim causa pane | A mapear |
| Regulatório → Financeiro | Obrigações com prazo | Desembolso e multa | Atraso pode custar | A mapear |
| Tributos → Arrecadação | Alíquota por município e vigência | Receita líquida | O ISS muda conforme a praça | Regra |

## 5. Relações dentro dos módulos

| Origem → destino | Resultado | Cuidado |
|---|---|---|
| Tráfego por praça → receita por praça | Tarifa média efetiva | Separar isento, categoria e evasão. Não chamar a diferença de evasão sem prova |
| Receita por meio → valor a receber | Previsão de caixa | Prazo e taxa de cada administradora de TAG e de cartão |
| Cronograma da obra → depreciação | Despesa mensal | Só começa depois da entrada em operação e termina até o fim da concessão |
| Obra realizada → provisão de manutenção | EBITDA e EBITDA ajustado | O ajustado tira a provisão de manutenção (dúvida 10) |
| Dissídio por sindicato → folha | Custo do mês da data-base | Um sindicato por vez, com retroativo separado |
| Quadro → encargos e benefícios | Custo por função | Nunca por pessoa |
| Combustível → custo da frota | Custo por quilômetro | No mesmo mês é parcela da conta, não previsão |
| Despesa comum → resultado por praça | Rentabilidade por praça | Precisa de regra de divisão aprovada. Sem ela, só se mostra receita por praça |
| Dívida → cobertura | Distância do limite | A fórmula de hoje desconta IR e CSLL; a resposta da dúvida 6 diz para não descontar |

## 6. Assuntos próprios da concessão

**Tarifa e demanda.** A tarifa muda uma vez por ano, junto com inflação e época. Associação mensal não mede elasticidade. Precisa de dado diário antes e depois de vários reajustes, com calendário controlado, e vale só na faixa de preço já praticada.

**Free Flow.** A cobrança por pórtico muda o caixa: a passagem acontece antes e o pagamento pode vir depois ou não vir. Exige separar passagem, cobrança, pagamento e perda. `[NEEDS CLARIFICATION: o contrato prevê pórticos? Em que trechos e datas?]`

**Evasão.** Passagem sem pagamento, por praça ou pórtico. Não confundir com isenção, falha de leitura ou pagamento em atraso. Análise sempre por praça e período, nunca por veículo.

**Rentabilidade por praça e trecho.** Receita é por praça; quase todo custo é comum. A divisão pode ser por quilômetro, por tráfego ou por receita, e cada escolha muda quem "dá lucro". A tela deve dizer qual foi usada.

**Obras e receita.** Três efeitos distintos: durante (interdição), depois (capacidade) e pelo contrato (a entrega pode liberar reajuste ou evitar multa). Medir separados.

**Reequilíbrio.** O sistema compara o fluxo de caixa com e sem o evento. Se há direito, quem diz é o contrato e o regulador.

**Fim da concessão.** Depreciação, dívida e obrigações precisam terminar até a última data. Praça que sai antes do fim leva a receita, não a dívida.

## 7. Cruzamentos de vários setores

| Fontes | O que prever | O que testar |
|---|---|---|
| Operação + calendário + clima | Tráfego dos próximos 90 dias | Dia da semana, feriado, férias, chuva, mesma data do ano anterior |
| Arrecadação + Financeiro + Tributos | Caixa dos próximos 3 meses | Meio de pagamento, prazo, vencimentos, guias |
| Operação + Conservação + Obras | Gasto com pavimento em 12 meses | Eixos acumulados, idade do pavimento, chuva |
| Operação + Pessoas + Frota | Custo de atendimento | Chamados, turno, quilômetro, tipo de viatura |
| Obras + Financeiro | Captação do próximo ano | Avanço físico, medição, caixa mínimo |
| Operação + Arrecadação | Receita sem explicação por praça | Passagens, categoria, isentos, falha de equipamento |

Cada previsão tem alvo, prazo, detalhe, data de emissão e medida próprios. Não existe uma previsão geral para tudo.

## 8. Conferências

| Um lado ↔ outro | O que confere | Diferença legítima | No código |
|---|---|---|---|
| Praças ↔ DRE | Receita por praça e receita da DRE | Receita acessória | Sim |
| Folha ↔ DRE | Folha por centro de custo e DRE | Nenhuma | Sim |
| Contas ↔ DRE | Contas de custo e DRE | Nenhuma | Sim |
| Receita ↔ caixa | Receita, recebimento e valor a receber | Prazo do meio de pagamento | Sim |
| Obras ↔ ativo | Gasto, depreciação e ativo | Obra ainda em andamento | Sim |
| Contratos ↔ balanço | Saldo devedor e balanço | Juros do mês | Sim |
| Ativo ↔ passivo | Balanço fecha | Nenhuma | Sim |
| Passagens ↔ arrecadação | Veículos x tarifa e valor arrecadado | Isentos, evasão, arredondamento, falha de leitura | Falta dado |
| Arrecadação ↔ extrato | Valor da praça e valor no banco | Prazo, taxa e cancelamento | Falta dado |
| Medição ↔ nota | Avanço físico e valor pago | Retenção e adiantamento | Falta dado |
| Folha real ↔ contabilidade | Folha e lançamentos | Provisão e competência | Falta dado |

Diferença é ponto a revisar, com a evidência junto. Nunca é chamada de fraude ou erro pelo sistema.

### Antes de qualquer análise

- **Completo:** todos os dias e todas as praças.
- **Único:** passagem ou nota repetida.
- **Ligado:** toda receita tem praça; todo custo tem centro de custo.
- **Mesma unidade:** R$ ou R$ mil, veículo ou eixo.
- **Atual:** data da última carga à vista.
- **Mesmo detalhe:** dia com dia, mês com mês.
- **Data certa:** passagem, competência, vencimento, pagamento e quando o dado ficou conhecido são cinco datas diferentes.
- **Permitido:** só as colunas necessárias.

## 9. Variáveis que valem teste

**Chaves:** praça, sentido, trecho e quilômetro, categoria, hora, centro de custo, conta, obra, contrato, tipo de veículo da frota. Nunca juntar por texto digitado.

**No tempo:** mesmo dia da semana do ano anterior, feriado prolongado, férias escolares, chuva, dias úteis, mês da data-base, mês do reajuste.

**Na razão:** receita por veículo, custo por quilômetro, custo por atendimento, horas extras por atendimento, folha por praça, investimento por quilômetro.

As janelas são ponto de partida. Ajustar pelo teste.

## 10. Registro de cada hipótese

```yaml
id: H-OPE-CON-001
origem: Operação
destino: Conservação
hipotese: O tráfego pesado de hoje antecipa o gasto com pavimento
prioridade: P1
alvo: gasto_pavimento
horizonte: 3 meses
detalhe: trecho e mês
campos_reais: []          # preencher com a fonte real
regra_simples: mesmo mês do ano anterior, corrigido pelo ritmo recente
medida: erro médio em R$ mil
riscos:
  - programa de obras decidido por prazo, não por desgaste
  - trecho recém-recapeado
resultado_teste: null
situacao: hipotese
```

Situações: `hipotese`, `mapeada`, `bloqueada_por_dado`, `em_teste`, `confirmada`, `rejeitada`, `acompanhada`. Sem dado, registrar o bloqueio. Nunca simular resultado e chamar de evidência.

## 11. Ordem

| Passo | Entrega |
|---|---|
| 1 | Lista real de fontes, com dono, detalhe, tempo de histórico e permissão |
| 2 | Ligação dos assuntos da seção 2 com os campos reais |
| 3 | Qualidade e conferências da seção 8 com dado real |
| 4 | Regras simples: tráfego, receita, caixa e pavimento |
| 5 | Relações P1, uma por vez, medindo o ganho de cada setor |
| 6 | Relações P2 e cruzamentos da seção 7 que tiverem dado |
| 7 | Registro, aprovação e acompanhamento |

## 12. Critério central

Transformar relação de negócio em hipótese testável, juntar as fontes com origem à vista e usar só o que ganha no teste. Conferência tem valor mesmo quando não melhora previsão. Qualidade do dado, capacidade de prever e causa são três coisas, e aparecem separadas.
