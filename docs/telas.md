# Telas do sistema

As telas usam só as peças do [sistema de design](../design-system/README.md) e só os números do núcleo (`src/`). A tela desenha; não calcula.

```
npm run dev     # abre em http://localhost:5173
```

Sem servidor e sem login: os dados ficam no navegador de quem usa. O botão do usuário troca de perfil para mostrar o que cada um vê.

## Quem vê o quê

| Tela | Responde | Controladoria | Gerência, Diretoria e Conselho | Área |
|---|---|---|---|---|
| Painel | Como estamos? | sim | sim | não |
| Resultado | Por que o resultado mudou? | sim | sim | não |
| Custos | Quem gastou mais que o orçado? | sim | sim | só os seus centros de custo |
| Simular | E se a premissa mudar? | sim, e salva como versão | sim | não |
| Premissas | De onde saem os números? | altera | consulta | lança equipe e contas dos seus centros |
| Versões | Em que etapa está e de quem é a vez? | sim | sim | sim |
| Dados | Dá para confiar? | confere, carrega e restaura | confere | não |

O Administrador não vê números e a tela de acessos depende de login; por isso o perfil não aparece na troca de usuário.

## Regras

| Código | Regra | Origem |
|---|---|---|
| TL-01 | A aba sem permissão não aparece, e o endereço dela leva à primeira aba permitida | RN-GER-03 |
| TL-02 | Gasto mais de 5% acima do orçado pede justificativa, por conta, centro de custo e mês de corte. Economia não pede | dúvida 20 |
| TL-03 | Premissa alterada recalcula o plano antes de gravar. Se o plano não fecha, nada é gravado e o campo diz por quê | RF-01 |
| TL-04 | Toda premissa gravada mostra o efeito no EBITDA e no caixa e pode ser desfeita por quem alterou | RF-01 |
| TL-05 | Versão aprovada, em aprovação, fora do calendário ou de módulo não reaberto fica travada e diz o motivo | RN-GER-01, 05, 09 e 10 |
| TL-06 | Valor mensal de conta além do limite de desvio só grava com justificativa | RN-OPX-08 |
| TL-07 | O próximo passo da versão aparece só para quem pode dar o passo; os outros leem de quem é a vez | tabela 4.1 |
| TL-08 | Reprovar exige motivo; a Gerência indica os módulos reabertos | RN-GER-09 |
| TL-09 | Comparar versões usa o mesmo ano do calendário nas duas | RF-28 |
| TL-10 | A área lê no histórico só o que ela fez e as mudanças de etapa | RN-GER-03 |
| TL-11 | Arquivo com linha recusada mostra a linha e o motivo; só as aceitas são gravadas | RF-02 |
| TL-12 | Restaurar uma cópia pede confirmação e pode ser desfeito | RNF-08 |

## Critérios de aceite

1. Cada tela abre em todos os perfis que têm acesso, nos dois temas, de 360 a 1920 px, sem rolagem lateral da página e sem erro no console.
2. Toda recusa das regras acima foi tentada e aparece com o motivo em português.
3. Fechar e abrir o navegador mantém o que foi gravado.
4. O catálogo e as telas usam o mesmo código de painel, busca, árvore e origem do número.

## Fora desta entrega

- Acessos de usuários: depende de login e servidor.
- Alíquotas por vigência, sazonalidade, cronograma das obras e limites de alerta: o cálculo usa, a tela ainda não edita.
- Consolidação com a controlada, apresentação e análise livre: o núcleo calcula, sem tela.
