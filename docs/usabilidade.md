# Usabilidade para todos os públicos

Objetivo: qualquer pessoa da concessionária consegue usar o sistema, inclusive quem tem pouca familiaridade com termos financeiros, enxerga pior ou usa o dedo numa tela de toque.

Fontes: pedido do cliente (sistema fácil de usar e de entender), WCAG 2.2 (critérios 2.5.8 tamanho do alvo e 1.4.4 redimensionar texto), RNF-03 do documento de requisitos (interface simples).

## Regras

- **US-01 Alvos de toque.** Em tela de toque, todo botão, campo, lista de escolha e item de menu tem pelo menos 44 px de altura, e botões de ícone pelo menos 44 px de largura. Campos de texto usam letra de 16 px para o celular não ampliar a tela ao tocar.
- **US-02 Letras maiores.** Um botão no topo ("Letras maiores") aumenta texto e controles de todas as telas. A escolha fica guardada no aparelho e pode ser desfeita no mesmo botão.
- **US-03 Termos explicados.** Siglas e termos técnicos (EBITDA, VDM, Opex, Capex, DRE, CDI, Payout e outros) mostram ao lado um botão de ajuda que abre a explicação em palavras simples. A explicação fecha com Esc, com o botão Fechar ou tocando fora.
- **US-04 Mais e menos.** Em tela de toque, os campos de número têm botões "−" e "+" ao lado. Cada toque muda o valor em um passo e segue as mesmas validações da digitação (mínimo, máximo, perfil e versão).
- **US-05 Orçado x real no celular.** No celular, cada conta mostra o nome, a variação em destaque e o orçado e o realizado abaixo, sem rolagem lateral.

## Critérios de aceite

- CA-US-01: numa tela de 390 px com toque, nenhum botão, campo ou lista visível no topo e no conteúdo do Painel, das Premissas, do Orçado x real, do Acompanhamento, do Assistente, dos Cenários e das Faixas de risco tem altura menor que 44 px. Nenhuma das telas do menu fica mais larga que a tela do celular (sem rolagem para o lado).
- CA-US-02: ao tocar em "Letras maiores", o texto do conteúdo fica maior; depois de recarregar a página continua maior; tocar de novo volta ao normal.
- CA-US-03: no Painel, tocar na ajuda de EBITDA abre a explicação "Resultado da operação antes de juros, impostos sobre o lucro, depreciação e amortização"; Esc fecha.
- CA-US-04: em tela de toque, tocar em "+" na tarifa leve aumenta o valor em R$ 0,10 e o plano recalcula; o valor nunca passa dos limites do campo.
- CA-US-05: em 390 px, a variação de cada conta do Orçado x real aparece inteira dentro da tela.
