---
title: "Maybe your application doesn't need Rust"
description: "Before rewriting an application in a faster language, identify the workload, measure latency, and find the actual bottleneck."
date: "2026-12-14"
categories: ["Backend Engineering"]
tags: ["performance", "rust", "observability", "profiling", "distributed-systems"]
summary: "A language affects performance, but it is not always the limiting factor. Learn to distinguish CPU-bound and I/O-bound workloads, locate bottlenecks, and validate optimizations with measurements."
coverAlt: "A cover asking whether the language is really the bottleneck, with bars comparing application work to database wait time."
---

When an application starts responding slowly, it is tempting to blame the language or runtime. Is Node.js too slow? Maybe it is time to move to Go. If Go is not enough, perhaps Rust will help. And if Python cannot keep up, C++ might seem like the answer.

But a theoretically faster language does not automatically make the whole system faster. Before planning a migration, find out what work the application does and where it actually spends its time. **Optimization starts with understanding the problem, not choosing a language.**

## Is the workload CPU-bound or I/O-bound?

A useful first distinction is whether the workload is primarily **CPU-bound** or **I/O-bound**.

A CPU-bound workload spends a significant portion of its time executing instructions: image processing, compression, intensive cryptography, simulations, or transformations across large datasets. In these cases, algorithmic cost, memory use, and opportunities for parallelism can limit throughput.

An I/O-bound workload spends more time waiting for external operations than executing code: database queries, HTTP requests to other services, file access, or network communication. Reducing waits, network round trips, and contention may matter more here than making an individual function run faster.

This distinction does not permanently classify an entire application. A service can contain components with different profiles, and its bottleneck can change with traffic or request type. The distinction helps guide investigation: if a query takes 200 ms, optimizing an internal operation that takes 2 ms is unlikely to be the most noticeable improvement.

## Making one part faster does not speed up everything

Consider a request that takes 100 ms from start to finish:

| Work | Time |
| :--- | ---: |
| Business logic | 5 ms |
| Waiting for the database | 85 ms |
| Other operations | 10 ms |
| **Total** | **100 ms** |

Suppose a new implementation makes the business logic ten times faster, taking it from 5 ms to 0.5 ms. [Amdahl's law](https://doi.org/10.1145/1465482.1465560) describes why the overall gain is limited: an optimization only shortens the part it affects, while the rest of the workload takes as long as before. Since business logic accounts for only 5 ms of the original 100 ms, making it ten times faster lowers total latency to 95.5 ms, a 4.5% reduction. This assumes the remaining work stays fixed. [Gustafson's law](https://dl.acm.org/doi/10.1145/42411.42415) considers a different case, where the problem grows as more resources become available.

## The bottleneck may be in another layer

A request travels through multiple components, each with its own limits. The application may contain expensive algorithms, blocking operations, or excessive allocations. In the database, a query may miss a useful index, trigger N+1 queries, or wait on locks. On the network, latency may come from too many round trips or large payloads. In the infrastructure, saturated CPUs, insufficient memory, or slow storage can constrain a service. At the architecture level, duplicated work, missing caches, or dependencies called sequentially without a need can increase total time.

Changing languages does not automatically fix any of these problems. Without data, choosing which one to investigate is only a guess.

## Use observability to find where the time goes

Imagine a request that takes 800 ms. The trace below represents a request whose spans happen sequentially; in a real system, parallel operations or nested spans can mean their durations do not add up directly.

```mermaid
sequenceDiagram
    participant Client
    participant API as Application
    participant DB as PostgreSQL
    participant External as External API
    Client->>API: HTTP request
    Note over API: Middleware takes 25 ms, business logic takes 45 ms
    API->>DB: Run query
    DB-->>API: Result after 620 ms
    API->>External: Send request
    External-->>API: Response after 90 ms
    Note over API: Serialization takes 20 ms
    API-->>Client: Response, 800 ms total
```

A table makes the time spent in each operation easier to compare:

| Operation | Duration |
| :--- | ---: |
| HTTP middleware | 25 ms |
| Business logic | 45 ms |
| PostgreSQL query | 620 ms |
| External API | 90 ms |
| Serialization | 20 ms |
| **Observed total** | **800 ms** |

The values are illustrative. Here, the query accounts for most of the observed duration. Investigating its execution plan, indexes, locks, and database connection latency is a more promising first step than rewriting the application in Rust.

**Traces** show a request's path and the duration of its operations. **Metrics** help track trends such as p50, p95, and p99 latency, request and error rates, throughput, and resource use. **Logs** preserve events and context that help explain what happened. Correlated together, these signals help turn “the request is slow” into more specific questions: which dependency takes the most time, which requests are affected, and whether the issue started after a change.

This article complements [System Observability: Metrics, Logs, and Traces](/blog/observability-systems/), which explains telemetry signals and the role of OpenTelemetry. OpenTelemetry can instrument applications and collect telemetry; the Collector routes it to backends such as Jaeger or Prometheus. These tools help reveal where to investigate, but they do not identify or fix the cause for us.

Telemetry also has costs. Data volume, sampling, metric cardinality, privacy, and instrumentation overhead all need consideration. Collecting everything without limits can add cost and noise rather than clarify the problem.

## Choose an optimization after identifying the cause

Once the bottleneck is known, the options become more concrete:

- For a CPU-bound workload, review the algorithm, memory use, and parallelism. If application execution remains the dominant cost, a more efficient language or runtime may help.
- For an I/O-bound workload, reducing round trips, parallelizing independent operations, reviewing connection pooling, or optimizing queries may have more impact.
- If the database is the constraint, investigating indexes, execution plans, and contention targets that layer directly.
- If the infrastructure is saturated, capacity and load distribution may need review.
- If work is duplicated or avoidably sequential, caching, batching, or architectural changes may reduce total time.

There is no universal fix. Language choice is an important engineering decision, but it should respond to the workload and constraints seen in the system, not a trend or an isolated benchmark.

## Measure again after optimizing

A change does not end the investigation. If an index reduces a query from 620 ms to 40 ms, the database may no longer be the largest part of the request latency. The external service call may become the main cost, or higher throughput may expose a capacity limit that was not visible before.

Optimization is therefore a cycle: instrument, observe, identify the bottleneck, form a hypothesis, change the system, and measure again. Validate results under representative load. A test in development may not reproduce the contention, concurrency, or dependencies found in production. Look beyond average latency, too: an acceptable average can hide very slow requests in the upper percentiles.

## Understand the workload before migrating

The question is not whether Rust is faster than Node.js, Go, Java, or Python in a particular benchmark. It is what work the system performs, which resources it consumes, and where it loses time. A lower-overhead language can make a difference when application execution is the actual constraint. If the dominant cost is a query or an external dependency, a migration may add complexity without significantly changing the user experience.

Measure before migrating. Identify before optimizing. Users do not experience the language you chose; they experience the latency and reliability of the whole system.

> Don't optimize what you assume is slow. Measure what actually is.

## Further reading

- [System Observability: Metrics, Logs, and Traces](/blog/observability-systems/) — a complementary article on telemetry signals and OpenTelemetry.
- [Observability primer](https://opentelemetry.io/docs/concepts/observability-primer/) — observability concepts in the OpenTelemetry documentation.
- [OpenTelemetry Collector](https://opentelemetry.io/docs/collector/) — the Collector's architecture and role in a telemetry pipeline.
- [Validity of the Single Processor Approach to Achieving Large Scale Computing Capabilities](https://doi.org/10.1145/1465482.1465560) — Gene Amdahl's original paper on the limits of speeding up a fraction of the work.
- [Reevaluating Amdahl's Law](https://dl.acm.org/doi/10.1145/42411.42415) — John Gustafson's analysis of workloads that scale with available resources.
