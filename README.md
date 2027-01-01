# Sistema de Planejamento

Substitui as planilhas de orçamento de uma concessionária de rodovias. Projeta receita, folha, Opex, Capex, dívida e tributos e gera DRE, Fluxo de Caixa e Balanço integrados, com versões de até 30 anos, forecast de 24 meses, aprovações, acesso por perfil e análise.

Os dados são fictícios, de uma concessão fictícia. Não há servidor nem login: o aplicativo roda no navegador e guarda tudo nele. O núcleo (`src/`) tem os cálculos, as regras e as análises e não depende das telas, então uma API pode chamar as mesmas funções. A primeira interface está guardada na marca `interface-completa` do git.

As telas estão descritas em [docs/telas.md](docs/telas.md) e usam só as peças do [sistema de design](design-system/README.md), que tem um catálogo vivo com os números do núcleo.

## Como rodar

```
npm install
npm run dev        # abre o aplicativo em http://localhost:5173
npm test           # testes dos cálculos, das regras e das análises
npm run build      # confere os tipos
npm run catalogo   # abre o catálogo do sistema de design
```

Ponto de partida: `calcularPlano(premissasDemo())`, em `src/dominio/plano.ts` e `src/dominio/demo.ts`.

## Estrutura

| Pasta | O que tem |
|---|---|
| `src/engine/` | Motor de cálculo: funções puras, sem tela. `mensal.ts` monta DRE, Fluxo e Balanço mês a mês, na ordem da seção 4.15 |
| `src/dominio/` | Premissas editáveis, concessão fictícia (`demo.ts`) e o montador do plano (`plano.ts`) |
| `src/gestao/` | Calendário, versões, aprovações, perfis, auditoria, tarefas e comentários |
| `src/motor/` | Motor de dados: relações entre setores, conferências e previsões |
| `src/analise/` | Relatórios, alertas, cascatas, marcos e respostas em texto |
| `src/exportar/` | Leitura e escrita de Excel |
| `design-system/` | Cores, letras, peças, gráficos, maquetes e o catálogo |
| `telas/` | O aplicativo: uma tela por arquivo, blocos comuns e as regras de tela |
| `docs/telas.md` | Quem vê cada tela, regras TL-01 a TL-19 e critérios de aceite |
| `docs/fonte/` | Fonte principal do projeto: o método de análise e o conhecimento do domínio |
| `docs/roteiro.md` | Os 70 itens de melhoria, com situação, peça e ordem |
| `docs/motor-de-dados.md` | Regras do motor de dados, MD-01 a MD-13 |
| `docs/entrega.md` | Cobertura dos requisitos, pendências e decisões |

## Como customizar

- **Valores**: tudo que muda o cálculo (tarifa, VDM, índices, prazos, alíquotas com vigência, dissídio, contratos, investimentos) está em `src/dominio/premissas.ts`. Nada fica fixo no motor.
- **Dados da concessão**: `src/dominio/demo.ts`. Para usar dados reais, substitua `premissasDemo()` pelos dados importados do Protheus.
- **Rubricas e relatórios**: `src/analise/relatorio.ts` define as linhas de cada demonstrativo e como o total anual é obtido.
- **Regras**: cada função do motor e da gestão cita o ID da regra do documento (por exemplo RN-LAL-03) e tem teste com o mesmo ID.
