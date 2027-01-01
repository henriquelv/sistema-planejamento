# Sistema de design da Rota Mogiana

Cores, letras, peças, gráficos e maquetes do sistema de planejamento. Tudo que aparece numa tela sai daqui.

```
npm run catalogo           # abre o catálogo vivo
npm run catalogo:arquivo   # gera dist/design-system/index.html, um arquivo só, que abre sem servidor
```

O catálogo mostra cada peça funcionando, no tema claro e no marinho, com números calculados na hora pelo núcleo para a concessão fictícia. Nada é digitado à mão.

| Arquivo | Conteúdo |
|---|---|
| `tokens.css` | Cores, letras, espaços, raios, sombras e os papéis de cada superfície |
| `pecas.css` e `pecas.ts` | Botões, vidro, abas, listas, situação, deslizar, folha, dica, busca |
| `graficos.ts` | Gráficos em SVG, com tabela equivalente |
| `maquete.ts` | Rodovia, praça, pórtico, obra, ponte, base e o mapa |
| `icones.ts` | 61 ícones sólidos (Phosphor 2.1.1, licença MIT) |
| `contraste.test.ts` | Reprova qualquer par de cor ilegível |
| `pecas.test.ts` | Regras de comportamento: limite de 85%, escala, efeitos sobre um total |
| `catalogo/` | A página de demonstração |

Sem dependência de React, Vue ou outro: são CSS e funções que devolvem elementos. Uma interface em qualquer tecnologia usa os mesmos tokens e classes.

## Seis princípios

1. **Número primeiro.** O valor é o maior elemento do bloco. A unidade vem ao lado, menor.
2. **Sem subtexto desnecessário.** Se a frase não muda a decisão, sai.
3. **Uma ação principal por contexto.** O resto é secundário ou neutro.
4. **Estado tem ícone, palavra e cor.** Nunca só cor.
5. **Todo número abre a própria origem.** Tocar mostra a composição e a regra.
6. **3D só para o que existe na estrada.** Dinheiro é plano.

## 01 Cor

| Papel | Cor | Uso |
|---|---|---|
| Azul-marinho | `#021A54` | Identidade, seleção, painel de leitura, tema escuro |
| Azul institucional | `#0056FF` | Ação, navegação, realizado, painel de destaque |
| Ciano | `#00D5FB` | Destaque dentro de azul e marinho; ação sobre marinho |
| Branco | `#FFFFFF` | Superfície |
| Verde | `#087A3F` | Favorável, confirmado |
| Vermelho | `#C4231C` | Desfavorável, destrutivo |
| Âmbar | `#FFA30F` | Atenção, pendência, obra |

**Institucional e significado não se misturam.** Azul não quer dizer "bom"; verde não é enfeite. Receita é azul e saídas são marinho, para o vermelho continuar valendo como alerta.

**Proporção na tela:** neutros 65%, marinho 20%, azul 10%, ciano 5%. Verde, vermelho e âmbar aparecem só quando há estado; não entram na conta.

**Três superfícies, as mesmas peças.** A peça usa papéis (`--acao`, `--texto`, `--ok`), nunca a cor direta. Cada superfície redefine os papéis:

| | Branco | Marinho | Azul |
|---|---|---|---|
| Ação principal | azul, texto branco | ciano, texto marinho | branco, texto azul |
| Ação secundária | contorno azul | contorno ciano | contorno branco |
| Seleção | marinho | branco | branco |
| Situação aprovada ou recusada | cor cheia, texto branco | branco, texto na cor | branco, texto na cor |
| Excluir, primeiro toque | contorno vermelho | fundo branco, texto vermelho | fundo branco, texto vermelho |
| Variação | seta e texto na cor | seta na cor em círculo branco, texto branco | igual ao marinho |
| Pendente | âmbar, texto marinho | igual | igual |
| Texto de apoio | cinza-azulado | azul claro | branco puro |

Para mudar a superfície de um bloco: `data-superficie="claro | marinho | azul"`. Para o tema inteiro: `data-tema="marinho"` na raiz.

**Verde e vermelho não mudam de tom.** Clarear a cor para ler no escuro vira menta e salmão. No marinho e no azul a marca fica com a cor da paleta e ganha contorno branco, como placa de sinalização; o texto fica branco e a seta vai dentro de um círculo branco. O teste reprova qualquer outro tom.

**Por que a ação muda de cor.** Azul sobre marinho tem contraste 2,9:1 e um botão sumiria. Ciano sobre marinho tem 9,3:1.

| Par | Contraste | Regra |
|---|---|---|
| Branco sobre azul | 5,6:1 | Texto |
| Ciano sobre azul | 3,2:1 | Só linha e gráfico, nunca texto |
| Ciano sobre marinho | 9,3:1 | Texto e ação |
| Marinho sobre âmbar | 8,2:1 | Texto |
| Branco sobre âmbar | 2,0:1 | Proibido |
| Branco sobre verde | 5,4:1 | Texto |
| Branco sobre vermelho | 5,8:1 | Texto |

Mínimo: 4,5:1 para texto, 3:1 para controle e marca de gráfico. O teste confere os três conjuntos de papéis, inclusive o vidro sobre o pior fundo.

**Não usar:** pastel, fluorescente, degradê decorativo, sombra colorida, cor nova sem papel. O tom claro de azul só existe no mapa de calor, onde significa "pouco". No marinho a mesma escala vai do fundo ao branco, passando por azul e ciano: quanto mais claro, maior o efeito.

## 02 Tipo

| Nível | Letra | Tamanho e linha | Peso |
|---|---|---|---|
| Indicador principal | Red Hat Display | 46/48 | 800 |
| Título | Red Hat Display | 34/37 | 800 |
| Destaque | Red Hat Display | 20/25 | 700 |
| Corpo | Red Hat Text | 17/23 | 500 |
| Rótulo | Red Hat Text | 15/20 | 600 |
| Legenda | Red Hat Text | 13/17 | 600 |

- Algarismos de largura fixa em todo lugar: a coluna de valores alinha sozinha. A regra é uma só, em `pecas.css`, porque o atalho `font` do CSS desliga isso sem avisar.
- Formato brasileiro: `1.234,56`, `R$ 2,1 mi`, `−6,6%`. `R$` sempre na frente, a grandeza atrás. Sinal de menos de verdade, não hífen.
- Valor e unidade não se separam na quebra de linha.
- Legenda de 13 px só para eixo de gráfico e cabeçalho de tabela.
- Os seis tamanhos valem do celular à tela grande. Não existe tamanho intermediário.
- Um indicador de 46 por painel. Um segundo total no mesmo painel usa 34 e diz o período logo abaixo.

## 03 Ações

| Peça | Quando |
|---|---|
| Primário | A ação do contexto. Uma só |
| Secundário | A alternativa |
| Neutro | Cancelar, voltar, abrir tabela |
| Destrutivo | Confirmação de algo que não volta |
| Destrutivo leve | O primeiro toque, antes da confirmação |
| Vidro circular | Voltar, buscar, avisos, fechar: controle que flutua sobre conteúdo |
| Vidro pílula | O mesmo, quando precisa de nome |

**Estados:** padrão, pressionado, foco, selecionado, carregando, desativado. Selecionado só existe no que liga e desliga (Comparar, Tabela); Salvar e Excluir não têm. Desativado usa contorno tracejado, além do cinza. Carregando mantém o texto e a largura.

**Medidas:** altura 48, alvo de toque nunca menor que 44. Foco: contorno de 3 com folga de 3.

### Deslizar para aprovar

- Antes de 85% do curso, solta e volta sozinho. Em 85% ou mais, aprova.
- Sempre com o botão **Aprovar** ao lado, que pede uma confirmação. Quem não arrasta também aprova.
- Teclado: setas andam 10%, End aprova, Esc volta.
- Depois de aprovar, mostra **Desfazer** enquanto a regra permitir.
- Só para decisão importante. Não usar em ação do dia a dia.

### Lista de escolha

Uma só no sistema inteiro: `seletor()`. Nunca o `<select>` do navegador.

- Setas andam, Enter escolhe, Esc fecha e devolve o foco, letra pula para a opção.
- Com mais de 8 opções ganha campo de busca, que ignora acento.
- A opção pode ter nota à direita ("Aprovado", "Projetado") ou estar bloqueada.
- No celular abre como folha encostada na base da tela.

## 04 Peças

**Ícones** sólidos, 30 px em lista e 44 px isolados. Nunca no lugar da palavra em ação importante.

**Listas** agrupadas, com divisória que começa no texto. A linha inteira é o botão.

**Número que abre a origem** tem uma linha fina embaixo, sempre visível, na tela e no gráfico. É o único sinal para essa ação; não precisa de dica nem de ícone. Exceção: o número que a própria tela abre no lugar (grupo de contas, tabela do Analisar, praça no mapa) não repete a folha.

**Condição do dado** ("Concessão fictícia", "Limites de exemplo") é texto com ícone, sem fundo, para não parecer botão.

**Faixa de abertura** (`capa`) em marinho, de ponta a ponta: nome da tela, conclusão em uma frase, controles à direita e os números que a sustentam. É o único bloco escuro da tela, fora o painel de destaque.

**Faixa de indicadores** (`kpis`): de três a cinco números lado a lado, separados por uma linha fina, sem caixa em volta. No celular, dois por linha.

**Conta que comanda o gráfico** (`tabelaConta`): as linhas da receita ao resultado. A linha inteira é o botão; a escolhida ganha fundo e barra na esquerda.

**Abas** horizontais, em marinho no topo e sólidas dentro de cartão. O marcador desliza. No topo podem vir em grupos, com o nome do grupo em cima e uma linha entre eles; até 1180 px descem para a base da tela.

**Campo** com rótulo, unidade e erro embaixo. Número inválido não grava e diz por quê.

**Recado** embaixo da tela confirma o que foi feito, com o efeito e o Desfazer.

**Etapas** mostram onde a versão está. No tablet só a atual tem nome; no celular a lista fica em pé.

**Tabela no celular** tem duas formas: a primeira coluna fica parada e o resto rola (`rm-rola`), ou cada linha vira um bloco com o nome do valor ao lado (`empilha`).

**Busca universal** com Ctrl K: aceita valor, pergunta e simulação ("E se o tráfego cair 10%?").

### Natureza e situação

São duas coisas e nunca usam a mesma marca.

**Natureza** diz que tipo de número é. A marca é a textura:

| Natureza | Marca |
|---|---|
| Realizado | cheio |
| Orçado | contorno |
| Projetado | hachura |
| Simulado | tracejado |

Vale no gráfico também: na ponte o Orçado é contorno e o Realizado é cheio; no uso do orçamento o tubo é o orçado e o nível é o realizado. Hachura quer dizer uma coisa em todo o sistema: ainda não aconteceu.

**Situação** diz o que se decidiu ou descobriu. A marca é ícone, palavra e cor cheia:

| Situação | Cor | Quando |
|---|---|---|
| Aprovado | verde | Decisão registrada |
| Pendente | âmbar | Espera alguém |
| Recusado | vermelho | Volta com motivo |
| Bloqueado | marinho | Não aceita mudança |
| Divergente | contorno vermelho | Duas fontes não batem |
| Sem dados | contorno tracejado | Nunca mostrar zero no lugar |

**Diferença contra o orçado:** seta pelo sentido, cor pelo efeito. Tributo que cai tem seta para baixo e cor verde. Dividendo não recebe cor: cair não é bom nem ruim por si.

### Estados de cada bloco

| Estado | O que mostrar |
|---|---|
| Vazio | O que falta e a ação que resolve. Nunca um gráfico zerado |
| Carregando | O bloco no tamanho final. Nada pula quando o número chega |
| Erro | O que não deu certo e o que fazer |
| Bloqueado | Situação Bloqueado e quem pode liberar |
| Sem permissão | O bloco não aparece |

## 05 Forma e matéria

- **Espaço:** 4, 8, 12, 16, 24, 32, 48. Margem de painel: 24.
- **Raio:** ícone 8, grupo e cartão 22, painel de destaque (marinho ou azul) 34, controle em pílula. Quem está dentro tem raio menor. Marca de dado com até 20 px de altura (barra, amostra de legenda) usa 4.
- **Cartão** branco se separa do fundo por uma linha de 1 px e pela sombra mais leve. Painel de destaque não tem sombra.
- **Sombra, três níveis:** cartão; controle que flutua; lista, folha e busca. Sombra indica altura, não enfeite.
- **Vidro** só em busca, abas, voltar e controles que flutuam. Nunca vidro sobre vidro, nunca atrás de tabela ou texto longo. Com a opção de menos transparência ligada no aparelho, vira cor sólida.
- **Topo fixo:** o conteúdo some antes de passar por trás dos controles.
- **Movimento:** mola sem repique. Aperto em 100 ms, troca em 180, painel em 320. Com menos movimento ligado, some.

### Maquetes

Vista isométrica única, luz vinda da esquerda, mesmas cores e acabamento.

| Cor | Significa |
|---|---|
| Cinza-azulado | Cenário: terreno, asfalto, árvore |
| Azul e ciano | Ativo da concessão |
| Âmbar | Obra em andamento |

Disponíveis: rodovia, praça de pedágio, pórtico Free Flow, obra, ponte e viaduto, base e frota, e o mapa que junta todos. O mapa espaça as praças por igual enquanto não houver o quilômetro de cada uma.

## 06 Gráficos

Todo cartão tem um título curto e o desenho, sem frase embaixo. Há botão **Tabela** quando o desenho não escreve todos os números. Tabelas de leitura usam `lida` (linha inteira clicável, no máximo três colunas, no celular cada linha vira um bloco) com `medido` (barra ao lado do número).

| Gráfico | Função | Interação |
|---|---|---|
| Linha com dois puxadores | `intervalo` | Arrastar ou setas: compara dois pontos. Com o orçado (`base`), soma o trecho escolhido e compara com ele |
| Efeitos sobre um total | `efeitos` | Até 5 causas por ordem de peso; as menores juntas em "Outros". Verde ajudou, vermelho pesou. Tocar abre as partes |
| Fluxo | `fluxo` | Dica com o valor |
| Tornado | `tornado` | |
| Leque | `leque` | Dica por ano |
| Régua | `regua` | Trilho cheio é o lado permitido; selo Dentro ou Fora ao lado do nome |
| Arco | `medidor` | |
| Colunas por mês ou ano | `colunas` | Contorno é a referência. Dica com os dois valores |
| Colunas de uso | `colunasUso` | Dica com valor e total |
| Par orçado e realizado | `par` | |
| Ranking em barras | `barras` | Com `parte`, a barra é o total e o cheio é o que já se realizou |
| Mapa de calor | classe `rm-calor` | Dica com o efeito em reais |

- Até três séries de cor por gráfico, com rótulo direto. Quatro ou mais: separar em gráficos menores.
- Um eixo só. Duas medidas, dois gráficos.
- Escala sempre do zero.
- Vermelho e verde em gráfico significam contra e a favor. Sempre com sinal escrito.
- Valor negativo desce abaixo do zero; a linha do zero fica visível. Efeito zero é traço neutro, nunca verde.
- Controle que parte do plano (tráfego, reajuste) enche a barra a partir do zero, para o lado mexido.
- No celular o resultado da simulação acompanha a tela enquanto os controles estão à vista.
- O último ponto do eixo sempre tem nome. No leque, os nomes ficam na ponta das faixas quando há largura; a legenda aparece só no celular.

**Volume conferido:** lista com 360 opções, linha com 360 meses, efeitos com 26 itens, tornado com 40 variáveis e fluxo com 18 destinos, no computador e no celular. Tabela rola solta até 300 linhas; com 500 já perde quadros e com 2.000 trava visivelmente. Acima de 300, paginar ou abrir por grupo.

**Limite conhecido da paleta.** No verificador de paleta usado, azul, marinho e ciano escuro passam na separação para daltonismo e para visão comum, mas o marinho fica mais escuro do que a faixa recomendada para séries. Foi mantido por ser a cor da marca; é por isso que o rótulo direto é obrigatório.

## Acessibilidade

- Tudo que se faz com o mouse se faz com o teclado.
- Alvo de 44 px ou mais.
- Gráfico tem nome, e a tabela equivalente dá os valores ao leitor de tela.
- Respeita menos movimento, menos transparência, mais contraste e cores forçadas do sistema.
- Conferido de 390 a 1920 px de largura, sem rolagem lateral da página. Tabela larga rola dentro do próprio quadro, com a primeira coluna fixa no celular.

## Certo e errado

| Certo | Errado |
|---|---|
| "EBITDA R$ 2,1 mi abaixo do orçado" | "Análise de performance do EBITDA" |
| Um botão azul por painel | Três botões azuis lado a lado |
| "Sem dados" | "R$ 0" quando não houve carga |
| Maquete da praça | Barra de receita em 3D |
| Selo "Pendente" com ícone | Bolinha âmbar sozinha |
| Orçado em contorno, realizado cheio | Dois tons de azul para distinguir |
| `var(--acao)` | `#0056FF` escrito na tela |

## Como criar uma peça nova

1. Procurar se já existe. A maioria dos pedidos é combinação do que há.
2. Usar só papéis de `tokens.css`.
3. Desenhar os seis estados e as três superfícies.
4. Fazer funcionar por teclado.
5. Pôr no catálogo e, se houver regra, no teste.

## Referência visual

[Investment Dashboard, de Outcrowd](https://dribbble.com/shots/26847991-Investment-Dashboard).

| Aproveitado | Traduzido para |
|---|---|
| Navegação em pílula e botões circulares | Abas e controles de vidro |
| Painel de cor cheia com gráfico e dois puxadores | Painel azul de desempenho |
| Hachura para o que falta | Só para o projetado |
| Marcador de traços | Meses realizados |
| Faixa de ativos | Mapa da rodovia, com o número de cada praça no lugar dela |
| Arco | Folga para pagar a dívida |
| Cartão de dica | Leitura do período |

Ficou de fora: fundo preto, laranja e amarelo, foto de pessoa e número em peso fino.

## Pendências

- Logo em vetor oficial. O atual foi redesenhado a partir da imagem.
- Quilômetro de praças e obras, para o mapa ganhar distância real.
- Peças a desenhar: linha do tempo de obras, faixa de dias, quadrante e quadro de notas de previsão.
