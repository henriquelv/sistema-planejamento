# Dúvidas para o cliente e para a Controladoria

Cada item traz o que foi adotado até a resposta chegar. Tudo é reversível. Responda com o número e a letra, por exemplo "1A".

## Decisões que mudam o produto

1. **Assistente com modelo de linguagem externo.** Hoje o Assistente entende perguntas em português por regras próprias e responde com o cálculo do sistema: nada sai do computador e ele nunca inventa número. Em troca, só entende os assuntos para os quais foi preparado.
   - A. Manter assim. **Recomendado até existir servidor.**
   - B. Ligar a um modelo externo para interpretar a pergunta, deixando o cálculo no sistema. Precisa de servidor, chave contratada e autorização para enviar o texto das perguntas.
   - C. Enviar também os números do plano ao modelo. Precisa de aval jurídico, porque são dados financeiros da concessionária.
2. **Servidor, login e banco de dados.** Hoje os dados ficam no navegador e "Ver como" troca de perfil sem senha. Serve para demonstrar, não para operar com dados reais.
   - A. Servidor próprio da concessionária, com login corporativo. **Recomendado.**
   - B. Nuvem contratada, com o mesmo login.
3. **Protheus.** A carga é feita por arquivo. Para a conexão agendada faltam: responsável técnico, forma de acesso (API ou consulta ao banco), tabelas de origem e horário.
R: carga com base de dados por hora, sem conexão

4. **Avisos fora do sistema.** Os avisos aparecem no sino e em Acompanhamento. Querem receber por e-mail ou Teams? Depende do servidor (item 2).
R: pode por ambos facultativo

## Valores que precisam ser confirmados

5. **Limites do Acompanhamento.** Os três limites iniciais são exemplos e a tela avisa: margem EBITDA mínima de 45%, cobertura do serviço da dívida mínima de 2 vezes, dívida líquida de até 3 vezes o EBITDA. Quais são os limites do contrato de financiamento e da política da empresa?
R: deixe como campo de premissa que preenchemos manualmente

6. **Fórmula da cobertura da dívida.** Adotada: EBITDA menos IR e CSLL pagos, dividido por juros e amortização do ano. O contrato pode descontar impostos, investimentos ou usar outra janela de meses. Precisamos da cláusula.
R: Aualmente nao esta descontando ir e csll

7. **Quanto cada premissa varia (Faixas de risco).** Os valores de partida são tráfego 5%, reajuste da tarifa, inflação do Opex e dissídio 1 ponto, custo das obras 10%. Não vieram do histórico. Enviar o tráfego e os índices dos últimos anos permite calibrar.
R: O campo premissa sera estabelecido pelo gestor conforme inflação

8. **As premissas andam juntas?** Na simulação elas variam de forma independente. Na prática, inflação e reajuste da tarifa costumam subir juntos.
   - A. Manter independentes. Adotado.
   - B. Ligar inflação, dissídio e reajuste. **Recomendado depois de calibrar o item 7.**
R: Serão separadas em momentos e taxas distintas

9. **Mês de corte.** Fixo em junho. Quem muda o mês e quando o realizado de um mês é considerado fechado?
R: O fechamento é sempre em dezembro (ano comercial) porem os reajustes de custos pode ser feito mes a mes e tarifas em novembro. Isso é campo de premissa

## Regras do documento ainda abertas

10. **EBITDA (decisão 13).** Usada a fórmula literal da regra RN-DRE-06. Confirmar se provisões e outorga entram.
   R: Dois calculos de ebtida o ebtida e ebtida ajustado que tira a provisão de manutenção

11. **IR e CSLL diferidos (decisão 16).** Não calculados. Confirmar se entram nesta fase.
R: vamos calcular ao fazer detalhamento do laur

12. **Contas de exceção do Opex (decisão 10).** Falta a lista.
13. **Consolidação (decisão 21).** Quais empresas, com que participação e por qual método. A demonstração usa empresas fictícias.
R: depois definimos as regras de consolidação

14. **Renovação de frota (decisão 22).** Limites de idade e quilometragem por tipo de veículo.
R: O custo de manutenção e compra com parametro por padrao estabelecido, a renovação existe uma regra por cada tipo de veiculos precisamos de um campo para indicar a quantia de veiculos km rodado por ano custo estimado de manutenção por tipo de veiculos. os tipos de veiculos sao:
Veiculos leves da opeção
Guincho leve
Guincho pesadp
Veiculo leve da administração
Caminhao pipa
Caminha boiadero
Inspeção de trafgo

15. **Créditos de CBS e IBS.** O documento não define crédito e débito. As alíquotas atuais são ilustrativas; a área fiscal precisa confirmar.
R: Estamos estudando a reforma tributari, foramato a estabelecer

16. **De/para dos demonstrativos (decisão 4).** Precisamos do arquivo Modelo.xlsx para conferir as rubricas.

## Material

17. **Logo em vetor** (SVG ou PDF). O atual foi redesenhado a partir da imagem recebida.
18. **Mapa da rodovia.** Com o quilômetro de cada praça e das obras, a estrada da Visão geral pode ganhar uma versão geográfica.
19. **Cenários guardados.** Hoje são de cada pessoa, neste navegador.
   - A. Manter pessoais. Adotado.
   - B. Permitir compartilhar com a equipe. **Recomendado quando houver servidor.**
   R:B
20. **Dois limites para justificar.** No planejamento do Opex, a conta que passa de 20% da média do realizado pede justificativa. No Orçado x real, o limite é 5% sobre o orçado, no acumulado.
   - A. Manter os dois, cada um na sua tela. Adotado.
   - B. Um limite só. Recomendação: manter os dois, porque planejar e executar toleram desvios diferentes; confirmar os percentuais.
   B cinco por cento para ambos

## Motor de dados

21. **Histórico real.** O Motor de dados mostra relações entre setores com um histórico de exemplo, fictício. Para valer, precisamos de pelo menos 48 meses, mês a mês, dos indicadores listados na parte Dados da tela (tráfego, atendimentos na pista, pavimento, combustível, equipe e outros). Quem fornece cada um?
22. **Rigor para confirmar uma relação.** Adotado: correlação de pelo menos 0,30, confirmada nos 12 meses mais recentes. Mais rígido mostra menos relações; mais frouxo mostra relações que podem ser coincidência. Recomendação: manter até a primeira carga real.
23. **Quilômetro das praças.** A estrada em 3D espaça as praças por igual. Com o quilômetro de cada uma, a distância passa a ser a real.
