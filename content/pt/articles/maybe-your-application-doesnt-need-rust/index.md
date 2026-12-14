---
title: "Talvez a tua aplicação não precise de Rust"
description: "Antes de reescrever uma aplicação numa linguagem mais rápida, identifica a carga de trabalho, mede a latência e encontra o verdadeiro gargalo."
date: "2026-12-14"
categories: ["Backend Engineering"]
tags: ["performance", "rust", "observability", "profiling", "distributed-systems"]
summary: "A linguagem influencia o desempenho, mas nem sempre é o principal limite. Aprende a distinguir cargas de trabalho limitadas pela CPU ou por operações de entrada e saída, localizar gargalos e validar optimizações com medições."
coverAlt: "Capa com a pergunta ‘A linguagem é mesmo o gargalo?’ e barras que comparam o tempo de execução da aplicação com a espera pela base de dados."
---

Quando uma aplicação começa a responder lentamente, é tentador culpar a linguagem ou o runtime. Node.js parece lento? Talvez seja altura de passar para Go. Se Go não chegar, podemos experimentar Rust. E, se Python não acompanhar a carga, C++ pode parecer a resposta.

Mas uma linguagem teoricamente mais rápida não torna automaticamente o sistema mais rápido. Antes de planear uma migração, convém descobrir que trabalho a aplicação está a fazer e onde passa realmente o tempo. **A optimização começa por compreender o problema, não por escolher uma linguagem.**

## O workload é CPU-bound ou I/O-bound?

Uma primeira distinção útil é perceber se o workload é sobretudo **CPU-bound** ou **I/O-bound**.

Um workload CPU-bound passa uma parte significativa do tempo a executar instruções: processamento de imagens, compressão, criptografia intensiva, simulações ou transformações de grandes volumes de dados. Nestes casos, o custo dos algoritmos, a utilização de memória e a possibilidade de paralelizar o trabalho podem limitar o débito.

Um workload I/O-bound passa mais tempo à espera de operações externas do que a executar código: consultas à base de dados, pedidos HTTP a outros serviços, acesso a ficheiros ou comunicação de rede. Aqui, reduzir esperas, viagens de rede e contenção pode ter mais impacto do que acelerar a execução de uma função.

A distinção não classifica para sempre uma aplicação inteira. Um serviço pode ter partes com perfis diferentes, e o bottleneck pode mudar com o tráfego ou com o tipo de pedido. Serve para orientar a investigação: se uma query demora 200 ms, optimizar uma operação interna que leva 2 ms dificilmente será a melhoria mais visível.

## Acelerar uma parte não acelera tudo

Considera um pedido que demora 100 ms no total:

| Trabalho | Tempo |
| :--- | ---: |
| Lógica de negócio | 5 ms |
| Espera pela base de dados | 85 ms |
| Outras operações | 10 ms |
| **Total** | **100 ms** |

Suponhamos que uma nova implementação torna a lógica de negócio dez vezes mais rápida: passa de 5 ms para 0,5 ms. A [Lei de Amdahl](https://doi.org/10.1145/1465482.1465560) explica por que o ganho global é limitado: uma optimização só reduz o tempo da parte que afecta, enquanto o resto continua a demorar o mesmo. Como a lógica de negócio representa apenas 5 ms dos 100 ms iniciais, acelerá-la dez vezes reduz a latência total para 95,5 ms, ou seja, 4,5%. Esta explicação pressupõe que o restante trabalho se mantém fixo. A [Lei de Gustafson](https://dl.acm.org/doi/10.1145/42411.42415) considera outro cenário, em que o problema cresce à medida que há mais recursos disponíveis.

## O bottleneck pode estar noutra camada

O caminho de um pedido atravessa vários componentes, cada um com limites próprios. Na aplicação, podem existir algoritmos dispendiosos, operações bloqueantes ou alocações excessivas. Na base de dados, uma query pode não usar um índice adequado, desencadear N+1 consultas ou esperar por locks. Na rede, a latência pode vir de demasiados round trips ou payloads grandes. Na infraestrutura, CPU saturada, memória insuficiente ou storage lento podem limitar o serviço. Na arquitectura, trabalho repetido, falta de caching ou dependências executadas sequencialmente podem aumentar o tempo total.

Nenhum destes problemas é automaticamente resolvido ao mudar de linguagem. E, sem dados, escolher qual deles investigar é apenas uma hipótese.

## Usar observabilidade para localizar o tempo

Imagina que uma operação demora 800 ms. O trace seguinte representa um pedido em que os spans decorrem sequencialmente; num sistema real, operações paralelas ou spans aninhados podem fazer com que as durações não se somem directamente.

```mermaid
sequenceDiagram
    participant Cliente
    participant API as Aplicação
    participant DB as PostgreSQL
    participant Externa as API externa
    Cliente->>API: Pedido HTTP
    Note over API: Middleware demora 25 ms, lógica de negócio demora 45 ms
    API->>DB: Executar query
    DB-->>API: Resultado após 620 ms
    API->>Externa: Fazer pedido
    Externa-->>API: Resposta após 90 ms
    Note over API: Serialização demora 20 ms
    API-->>Cliente: Resposta, 800 ms no total
```

A duração por operação fica mais fácil de comparar numa tabela:

| Operação | Duração |
| :--- | ---: |
| Middleware HTTP | 25 ms |
| Lógica de negócio | 45 ms |
| Query PostgreSQL | 620 ms |
| API externa | 90 ms |
| Serialização | 20 ms |
| **Total observado** | **800 ms** |

Os valores são ilustrativos. Neste exemplo, a query representa a maior parte da duração. Investigar o plano de execução, os índices, os locks e a latência da ligação à base de dados é uma hipótese mais promissora do que reescrever primeiro a aplicação em Rust.

Os **traces** mostram o percurso do pedido e a duração das operações. As **métricas** ajudam a observar tendências: latências p50, p95 e p99, taxa de pedidos e erros, throughput e utilização de recursos. Os **logs** preservam eventos e contexto úteis para perceber o que aconteceu. Correlacionados, estes sinais ajudam a passar de “o pedido está lento” para perguntas específicas: qual a dependência mais demorada, em que tipo de pedido ocorre o problema e se começou depois de uma alteração.

Este artigo complementa [Observabilidade de Sistemas: Métricas, Logs e Traces](/pt/blog/observability-systems/), que explica os sinais de telemetria e o papel do OpenTelemetry. O OpenTelemetry pode instrumentar aplicações e recolher telemetria; o Collector encaminha-a para backends como Jaeger ou Prometheus. Estas ferramentas ajudam a descobrir onde investigar, mas não identificam nem corrigem a causa por nós.

A telemetria também tem custos. Volume de dados, sampling, cardinalidade das métricas, privacidade e overhead precisam de ser considerados. Recolher tudo sem limites pode criar custos e ruído em vez de esclarecer o problema.

## Escolher a optimização depois de identificar a causa

Quando o bottleneck é conhecido, as opções ficam mais concretas:

- Num workload CPU-bound, pode fazer sentido rever o algoritmo, a utilização de memória e o paralelismo. Se a execução da aplicação continuar a dominar, uma linguagem ou runtime mais eficiente pode ajudar.
- Num workload I/O-bound, reduzir round trips, paralelizar operações independentes, rever o connection pooling ou optimizar queries pode trazer mais benefício.
- Se a base de dados for o limite, investigar índices, planos de execução e contenção ataca directamente essa camada.
- Se a infraestrutura estiver saturada, pode ser necessário rever a capacidade e a distribuição da carga.
- Se houver trabalho redundante ou dependências sequenciais evitáveis, caching, batching ou alterações de arquitectura podem reduzir o tempo total.

Não existe uma solução universal. A linguagem é uma decisão de engenharia importante, mas deve responder às características do workload e às restrições observadas, não a uma tendência ou a um benchmark isolado.

## Medir novamente faz parte da optimização

Uma alteração não encerra a investigação. Se um índice reduzir uma query de 620 ms para 40 ms, a base de dados pode deixar de ser o maior componente da latência. A chamada a um serviço externo pode passar para primeiro plano; ou o aumento do débito pode revelar um limite de capacidade que antes não era visível.

Por isso, optimização é um ciclo: instrumentar, observar, identificar o bottleneck, formular uma hipótese, alterar o sistema e medir novamente. Valida os resultados sob condições de carga representativas. Um teste isolado em desenvolvimento pode não reproduzir contenção, concorrência ou dependências de produção. Além do tempo médio, observa a distribuição da latência: uma média aceitável pode esconder pedidos muito lentos, visíveis nos percentis mais altos.

## Compreende o workload antes de migrar

A pergunta não é se Rust é mais rápido do que Node.js, Go, Java ou Python num benchmark. É que trabalho o sistema executa, que recursos consome e onde perde tempo. Uma linguagem de baixo overhead pode fazer diferença quando a execução da aplicação é realmente o limite. Se o custo dominante estiver numa query ou numa dependência externa, uma migração pode acrescentar complexidade sem alterar de forma significativa a experiência do utilizador.

Antes de migrar, mede. Antes de optimizar, identifica. Os utilizadores não sentem a linguagem escolhida; sentem a latência e a fiabilidade do sistema inteiro.

> Não optimizes o que supões estar lento. Mede o que está realmente lento.

## Para saber mais

- [Observabilidade de Sistemas: Métricas, Logs e Traces](/pt/blog/observability-systems/) — artigo complementar sobre sinais de telemetria e OpenTelemetry.
- [Observability primer](https://opentelemetry.io/docs/concepts/observability-primer/) — conceitos de observabilidade na documentação do OpenTelemetry.
- [OpenTelemetry Collector](https://opentelemetry.io/docs/collector/) — arquitectura e função do Collector no pipeline de telemetria.
- [Validity of the Single Processor Approach to Achieving Large Scale Computing Capabilities](https://doi.org/10.1145/1465482.1465560) — artigo original de Gene Amdahl sobre os limites de acelerar apenas parte do trabalho.
- [Reevaluating Amdahl's Law](https://dl.acm.org/doi/10.1145/42411.42415) — análise de John Gustafson sobre cargas de trabalho que crescem com os recursos disponíveis.
