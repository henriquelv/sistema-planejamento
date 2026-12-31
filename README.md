# Sistema de Planejamento

Substitui as planilhas de orçamento de uma concessionária de rodovias. Projeta receita, folha, Opex, Capex, dívida e tributos e gera DRE, Fluxo de Caixa e Balanço integrados, com versões de até 30 anos, forecast de 24 meses, aprovações, acesso por perfil e análise.

Esta versão é uma demonstração: roda inteira no navegador, com dados fictícios de uma concessão fictícia. O estado do que você altera fica guardado no próprio navegador. Veja `docs/entrega.md` para o que está pronto e o que depende de terceiros.

## Como rodar

```
npm install
npm run dev        # abre em http://127.0.0.1:5173
npm test           # 159 testes unitários: motor de cálculo, regras de gestão e o plano completo
npm run e2e        # 56 testes de ponta a ponta no Edge
npm run build      # versão de produção em dist/
```

O botão "Restaurar dados de demonstração" (Ctrl K) volta tudo ao início.

## Como usar na demonstração

- **Ver como**: no topo, troque o perfil (Controladoria, área de negócio, Gerência, Diretoria, Conselho, administrador). Cada perfil vê e faz só o que a tabela de permissões da seção 6.1 permite. Tente uma ação proibida: o sistema recusa e cita a regra.
- **Clique em qualquer número** da DRE, do Fluxo ou do Balanço para ver a fórmula, as premissas, a origem e o detalhe por centro de custo.
- **Premissas**: mude a tarifa, o tráfego, um índice ou uma alíquota. Cada campo valida na hora, o plano recalcula e a alteração vai para a auditoria.
- **Simulador**: mexa nos controles e veja o efeito no EBITDA, no caixa e no resultado, sem alterar a versão de origem.
- **Versões e aprovações**: percorra o fluxo (área, Controladoria, Gerência, Diretoria, Conselho), reprove com motivo, crie uma nova versão e compare duas versões lado a lado.
- **Indicadores**: crie um indicador digitando uma fórmula, como `DRE200 / DRE100`. O sistema valida na hora e mostra o resultado de cada ano.
- **Opex**: cole uma linha inteira do Excel numa célula, ou use Ratear para repartir um total anual pelos meses.
- **Painel**: use Personalizar painel para escolher o que aparece e em que ordem. Ctrl Z desfaz a última alteração de premissa.
- **Roteiro**: o ícone de informação na barra superior guia a demonstração em sete passos.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/engine/` | Motor de cálculo: funções puras, sem tela. `mensal.ts` monta DRE, Fluxo e Balanço mês a mês, na ordem da seção 4.15 |
| `src/dominio/` | Premissas editáveis, concessão fictícia (`demo.ts`) e o montador do plano (`plano.ts`) |
| `src/gestao/` | Calendário, versões, aprovações, perfis, auditoria, tarefas e comentários |
| `src/ui/` | Telas, gráficos e componentes |
| `docs/entrega.md` | Cobertura dos requisitos, pendências e decisões |
| `DESIGN.md` | Direção visual |

## Como customizar

- **Valores**: tudo que muda o cálculo (tarifa, VDM, índices, prazos, alíquotas com vigência, dissídio, contratos, investimentos) está em `src/dominio/premissas.ts` e se edita pela tela Premissas. Nada fica fixo no motor.
- **Dados da concessão**: `src/dominio/demo.ts`. Para usar dados reais, substitua `premissasDemo()` pelos dados importados do Protheus.
- **Rubricas e relatórios**: `src/ui/relatorio.ts` define as linhas de cada demonstrativo e como o total anual é obtido.
- **Cores e tipografia**: tokens no início de `src/index.css`, com tema claro e escuro.
- **Regras**: cada função do motor e da gestão cita o ID da regra do documento (por exemplo RN-LAL-03) e tem teste com o mesmo ID.
