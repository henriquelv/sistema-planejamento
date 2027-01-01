# Motor de dados

Adaptação de dois documentos recebidos (guia de arquitetura de análises, versão de 24/11/2026, e base de conhecimento de um motor de dados industrial) para uma concessionária de rodovias. O motor lê o plano e o histórico, mede relações entre os setores e diz, em frases, o que se sustenta e o que não. Ele não altera premissas nem toma decisões.

Este documento tem as regras que estão no código. A adaptação completa dos dois documentos, com o que ainda depende de dado ou servidor, está em [docs/fonte](fonte/guia-de-analises.md).

## O que muda em relação aos documentos de origem

| No documento | Aqui | Motivo |
|---|---|---|
| Indústria de papel e sacos | Concessão rodoviária: praças, tráfego, conservação, frota, equipe | Domínio do sistema |
| Velocidade 1 e 2 (memória e DuckDB) | Cálculo direto em memória, num processo separado do navegador | O próprio guia mede que abaixo de 400 mil valores o cálculo direto é mais rápido. O histórico de 12 indicadores em 60 meses tem 720 valores |
| Velocidade 3 (Python, Parquet, agendamento), modelos ONNX, S3, tempo real | Fora desta entrega | Precisam de servidor e de fonte de dados ligada, que o sistema ainda não tem (itens 2 e 3 de `duvidas.md`) |
| Redes neurais, florestas, mineração não supervisionada | Fora desta entrega | Pedem de 100 a 200 observações por técnica; o histórico mensal tem dezenas |

Dependência incluída: `simple-statistics` (ISC), para correlação, mediana e distribuição normal.

## Regras

- **MD-01 Duas naturezas de relação.** Relação *de regra* vem das fórmulas do plano e é medida mudando uma entrada e recalculando tudo: é causa por construção. Relação *no histórico* é estatística e sempre vem com "Associação não é prova de causa". As duas nunca aparecem misturadas.
- **MD-02 Elos de regra.** Para cada entrada (tráfego, tarifa, salários, custos de operação, investimentos, CDI, tributos sobre a receita e prazo de recebimento), o motor aumenta 10% e informa quanto cada resultado do ano muda, em %.
- **MD-03 Hipóteses declaradas.** Só são testados os pares listados em `src/motor/hipoteses.ts`, cada um com setor de origem, setor de destino, motivo e prioridade. Todos os testados aparecem, inclusive os que não passam.
- **MD-04 Comparação sem tendência nem estação.** A relação é medida na variação contra o mesmo mês do ano anterior, para que inflação e sazonalidade não criem relação falsa.
- **MD-05 Critério de aprovação da relação.** Defasagem de 0 a 3 meses escolhida só no período de treino; |r| de pelo menos 0,30; na mudança de um mês para o outro, intervalo de 95% fora de zero (meses vizinhos se parecem, e sem isso contariam como provas separadas); p menor que 0,01 após correção de Holm sobre todos os pares e defasagens; mesmo sinal no período de teste (12 últimos meses).
- **MD-06 Amostra mínima.** 48 meses com os dois indicadores. Abaixo disso o resultado é "Base insuficiente", com quantos meses faltam.
- **MD-07 Previsão com linha de base.** A previsão de 3 meses à frente usa só o que já era conhecido na data. Três concorrentes: mesmo mês do ano anterior corrigido pelo ritmo recente (linha de base), a série com ela mesma, e a série com o indicador do outro setor. O cruzamento só vence se o intervalo de 95% da redução do erro ficar acima de zero e se superar 95 de 100 embaralhamentos.
- **MD-08 Dado ausente fica ausente.** Nunca vira zero nem média; o mês sai da conta.
- **MD-09 Qualidade.** Detecta meses sem registro, valores 100 vezes fora da mediana (menos de 5% é digitação; 5% ou mais são duas unidades no mesmo campo), códigos de falha (-1, 999, 9999) e indicador igual a outro. O valor suspeito sai da conta e é listado; o dado original não é corrigido.
- **MD-10 Reconciliação.** Confere se os módulos contam a mesma história: praças e DRE, contas e DRE, receita e recebimento, obras e ativo, contratos e balanço, ativo e passivo. Tolerância: R$ 1 mil por mês.
- **MD-11 Frases por regra.** Toda frase nasce de função com teste; a mesma entrada gera sempre a mesma frase. Semente fixa.
- **MD-12 Permissão.** Só abre para quem consulta os demonstrativos. Nenhum indicador é de pessoa: equipe e horas extras são totais.
- **MD-13 Histórico.** Entra por arquivo em Importações (`indicador;mes;valor`), só meses anteriores ao plano. Sem arquivo, o motor usa um histórico de exemplo fictício e a tela avisa.

## Parâmetros (decididos para começar, podem mudar)

Teste: 12 meses. Horizonte da previsão: 3 meses. Correlação mínima: 0,30. Embaralhamentos: 100. Reamostragens: 300. Os valores estão em `src/motor/parametros.ts`.

## Critérios de aceite

- CA-MD-02: aumentar o tráfego em 10% aumenta a receita e não muda a folha.
- CA-MD-05: relação plantada numa série é aprovada com a defasagem certa; séries independentes não são aprovadas; duas séries que só crescem juntas não são aprovadas.
- CA-MD-06: 30 meses devolvem "Base insuficiente" e dizem que faltam 18.
- CA-MD-07: com o setor vizinho informativo o cruzamento vence; sem relação, não vence.
- CA-MD-09: cada detector acusa o seu caso e não acusa a série limpa.
- CA-MD-10: o plano de demonstração reconcilia; mexer numa série faz a conferência falhar.
- CA-MD-12: o perfil Área de negócio não abre a tela.
- CA-MD-13: a carga recusa indicador desconhecido, mês do plano e valor inválido.
