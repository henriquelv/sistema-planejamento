# Telas do sistema

As telas usam só as peças do [sistema de design](../design-system/README.md) e só os números do núcleo (`src/`). A tela desenha; não calcula.

```
npm run dev     # abre em http://localhost:5173
```

Sem servidor e sem login: os dados ficam no navegador de quem usa. O botão do usuário troca de perfil para mostrar o que cada um vê.

## Como cada tela se lê

A barra junta as telas na ordem do trabalho: **Acompanhar** (Painel, Resultado, Custos, Analisar), **Planejar** (Premissas, Simular, Versões) e **Conferir** (Dados, Acessos). Toda tela segue o mesmo roteiro, de cima para baixo:

1. **Situação.** A faixa marinho abre com a conclusão em uma frase, os números que a sustentam e, sempre à direita, a versão, o período e a ação principal.
2. **Explicação.** O primeiro cartão responde por que a situação é essa.
3. **Ação.** Ao lado, onde mexer. Cada linha leva ao lugar certo.
4. **Detalhe.** Tabelas, comparação e histórico.

O título de cada cartão é curto, sem frase de resposta embaixo. Verde marca o que ajudou o resultado e vermelho o que pesou. No Painel e em Premissas, a conta da receita ao resultado também comanda o gráfico: tocar numa linha mostra aquela linha ao longo do tempo.

O Painel e o sino pedem as mesmas ações, na mesma ordem (TL-21), e cada uma abre a tela já no lugar de resolver.

| Tela | O que vem depois da situação |
|---|---|
| Resultado | A ponte do resultado líquido ao lado dos limites, os demonstrativos, para onde vai a receita, os marcos e o grupo |
| Analisar | A frase que monta a consulta, o gráfico da resposta e a lista que escolhe a linha do gráfico |
| Simular | Três abas: E se mudar?, Chegar a uma meta e Medir o risco. Só a primeira salva uma versão. Na aba Premissas, o que mudou desde que a versão foi aberta mostra o valor anterior e "Voltar ao original" desfaz |
| Versões | Cada versão com EBITDA, resultado e caixa e a diferença para a aprovada, a etapa, a decisão de quem está na vez e a comparação com outra versão |
| Dados | Os valores a corrigir, com o que veio no arquivo e o normal da série, antes das conferências |

## Quem vê o quê

| Tela | Responde | Controladoria | Gerência, Diretoria e Conselho | Área |
|---|---|---|---|---|
| Painel | Como estamos? | sim | sim | não |
| Resultado | Por que o resultado mudou? | sim | sim | não |
| Custos | Quem gastou mais que o orçado? | sim | sim | só os seus centros de custo |
| Analisar | Quanto custa ou rende cada conta, centro ou praça, por mês, trimestre ou ano? | sim | sim | só os custos dos seus centros |
| Simular | E se a premissa mudar? | sim, e salva como versão | sim | não |
| Premissas | De onde saem os números? | altera | consulta | lança equipe e contas dos seus centros |
| Versões | Em que etapa está e de quem é a vez? | sim | sim | sim |
| Dados | Dá para confiar? | confere, carrega e restaura | confere | não |

O Administrador vê só a tela **Acessos**: quem entra, com que perfil e em que centros de custo. Ele não vê número nenhum.

O **sino** separa o que é a vez da pessoa, o que merece atenção na versão aberta e o que está com os outros. Cada linha abre a tela, e a conta quando é o caso.

Em **Dados**, "Códigos aceitos" lista os códigos que a carga reconhece, com o nome de cada um.

A **apresentação** sai do botão Apresentar, no Painel: sete quadros em tela cheia, com setas do teclado. O último reúne o que decidir agora. Imprimir gera um PDF com um quadro por página.

A **busca** (Ctrl K) responde com número, tabela ou ida à tela. A pergunta "E se o tráfego cair 10%?" abre o Simular com a mudança já aplicada.

## Regras

| Código | Regra | Origem |
|---|---|---|
| TL-01 | A aba sem permissão não aparece, e o endereço dela leva à primeira aba permitida | RN-GER-03 |
| TL-02 | Gasto mais de 5% acima do orçado pede justificativa, por conta, centro de custo e mês de corte. Economia não pede | dúvida 20 |
| TL-03 | Premissa alterada recalcula o plano antes de gravar. Se o plano não fecha, nada é gravado e o campo diz por quê | RF-01 |
| TL-04 | Toda premissa gravada mostra o efeito no EBITDA e no caixa e pode ser desfeita por quem alterou: no aviso que aparece na hora ou na linha da última mudança do histórico da versão, enquanto a página não recarrega | RF-01 |
| TL-05 | Versão aprovada, em aprovação, fora do calendário ou de módulo não reaberto fica travada e diz o motivo | RN-GER-01, 05, 09 e 10 |
| TL-06 | Valor mensal de conta além do limite de desvio só grava com justificativa | RN-OPX-08 |
| TL-07 | O próximo passo da versão aparece só para quem pode dar o passo; os outros leem de quem é a vez | tabela 4.1 |
| TL-08 | Reprovar exige motivo; a Gerência indica os módulos reabertos | RN-GER-09 |
| TL-09 | Comparar versões usa o mesmo ano do calendário nas duas | RF-28 |
| TL-10 | A área lê no histórico só o que ela fez e as mudanças de etapa | RN-GER-03 |
| TL-11 | Arquivo com linha recusada mostra a linha e o motivo; só as aceitas são gravadas | RF-02 |
| TL-12 | Restaurar uma cópia pede confirmação e pode ser desfeito | RNF-08 |
| TL-13 | Mudar o mês em que a obra entra em operação leva as parcelas pelo mesmo número de meses; o total da obra não muda | RN-CPX-01 |
| TL-14 | Alíquota nova vale a partir do mês escolhido, até a próxima mudança já cadastrada. A primeira não sai | RN-TRI-03 |
| TL-15 | Reajuste e crescimento aceitam um valor por ano; ano vazio segue o padrão | RF-01 |
| TL-16 | A área analisa só os custos dos seus centros, sem receita nem resultado | RN-GER-03 e RF-36 |
| TL-17 | O grupo soma a concessionária e a Rota Serviços no primeiro ano e tira o que uma cobra da outra | RF-23 |
| TL-18 | Número com uma parte só abre direto nas partes dela. A origem mostra como se calcula e só cita a regra quando ela tem código | RNF-05 |
| TL-19 | Aprovar pede dois toques separados, não tem desfazer, e a tela diz isso antes | decisão desta entrega |
| TL-20 | A frase que abre a tela sai dos números e da situação da versão: diferença do orçado, de quem é a vez e se a pessoa pode mudar o plano. Nunca diz que o plano aceita mudança a quem não pode mudar | decisão desta entrega |
| TL-21 | Pede ação, nesta ordem: limite descumprido, contas sem justificativa (uma linha para todas), captação para manter o caixa mínimo e praça com a maior falta de receita. O que já foi resolvido sai da lista | decisão desta entrega |
| TL-22 | O número de uma versão de previsão soma o realizado até o mês de corte e o projetado dali em diante. O de um orçamento é o orçado do ano inteiro | decisão desta entrega |
| TL-23 | Em Analisar, realizado e diferença param no mês de corte; o orçado vai até o fim do período escolhido | decisão desta entrega |
| TL-25 | Nas demonstrações por mês ou por ano, a lista escolhe a linha e o gráfico a mostra no tempo, em vez de uma grade larga |

## Critérios de aceite

1. Cada tela abre em todos os perfis que têm acesso, nos dois temas, de 360 a 1920 px, sem rolagem lateral da página e sem erro no console.
2. Toda recusa das regras acima foi tentada e aparece com o motivo em português.
3. Fechar e abrir o navegador mantém o que foi gravado.
4. O catálogo e as telas usam o mesmo código de painel, busca, árvore e origem do número.

## Fora desta entrega

- Login: a tela Acessos grava a lista no navegador, e a troca de pessoa continua no botão do topo.
- Participação de outros sócios na Rota Serviços: não é premissa do plano, e a tela Resultado avisa.
- Analisar por versão ou por empresa: o núcleo tem essas dimensões; a tela oferece as de uma versão só.
- Valor presente e taxa de retorno: dependem do custo de capital, que é da empresa.
- Arquivo de apresentação editável: hoje sai PDF.
