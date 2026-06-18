# ATLAS Multi-Provider AI Gateway Architecture

This document outlines the architectural specifications, routing topologies, error mitigation strategies, and operational guidelines for the production-grade ATLAS AI Provider Reliability Layer.

---

## 1. Architectural Overview

The ATLAS AI Gateway abstracts the execution of large language models (LLMs) from individual backend business services (e.g. resume extraction, matching analysis, chatbot oracle, cover letter writing). By replacing direct LiteLLM invocations with a unified interface, the gateway acts as a high-performance reliability broker, ensuring fault-tolerance and continuous uptime.

```mermaid
graph TD
    Client[ATLAS App Service] -->|Request| Gateway[AI Gateway]
    Gateway -->|1. Try| Groq[Groq API]
    Gateway -->|2. Fallback| Gemini[Google AI Studio]
    Gateway -->|3. Fallback| Cerebras[Cerebras Cloud]
    Gateway -->|4. Fallback| OpenRouter[OpenRouter API]
    Gateway -->|5. Fallback| Together[Together AI]
```

---

## 2. Configuration & Credentials

All providers are initialized dynamically from environment variables defined in `backend/.env`. Missing API keys will automatically mark that provider as disabled without interrupting the system or causing boot crashes.

### Provider Environment Settings
* `GROQ_API_KEY`: API credential for Groq console.
* `GEMINI_API_KEY`: API credential for Google AI Studio.
* `CEREBRAS_API_KEY`: API credential for Cerebras Cloud.
* `OPENROUTER_API_KEY`: API credential for OpenRouter.
* `TOGETHER_API_KEY`: API credential for Together AI.

---

## 3. Workload-Specific Routing Strategy

Different engineering tasks require different trade-offs between speed, latency, and context depth. The gateway routes requests dynamically using priority chains optimized per workload:

| Workload Type | Preferred Provider | Secondary Fallback | Description |
| :--- | :--- | :--- | :--- |
| `resume_parsing` | **Cerebras** (Ultra-fast) | **Gemini** | Highly structured extraction of complex entities |
| `matching` | **Gemini** | **Groq** | Core resume-to-job matching computations |
| `cover_letter` | **Gemini** | **Groq** | Long-form generation requiring strong coherence |
| `interview_prep` | **Gemini** | **Groq** | TA Tailored technical & behavioral questions |
| `resume_optimization` | **Gemini** | **Groq** | STAR-framed resume bullet rewriting |
| `default` | **Groq** | **Gemini** | Standard early-career radar tasks |

---

## 4. Automatic Failover & Recovery Sequence

When an AI operation is requested:
1. The gateway resolves the workload type and fetches all enabled providers sorted by their priority score.
2. The gateway filters out unhealthy providers (those whose circuit breakers are currently tripped).
3. If no healthy providers are available, the gateway falls back to all configured providers as a last-resort safety measure.
4. The gateway makes the completion request. If a provider fails:
   - If the error is **client-side/non-transient** (e.g., `InvalidRequestError`), the error is raised immediately (no retry or failover).
   - If the error is **transient** (e.g., rate limits, server 503 errors, connection timeouts):
     - The gateway retries the request with **exponential backoff** on that provider.
     - If all retries are exhausted, the provider is marked with a failure, and the gateway attempts the next provider in the chain.

---

## 5. Retry Policy & Backoff Math

Transient failures are retried up to the configured retry count (default is `2` retries, meaning `3` total attempts per provider). Between retries, the system sleeps with an exponential backoff formula:

$$\text{backoff\_seconds} = 2^{\text{attempt}}$$

* Attempt 1 (First retry): $2^0 = 1\text{ second}$ delay.
* Attempt 2 (Second retry): $2^1 = 2\text{ seconds}$ delay.

---

## 6. Circuit Breaker Design

To prevent overloading failing providers (retry storms) and to eliminate the latency of attempting known dead endpoints, the gateway implements a circuit breaker per provider:

* **Tripping Threshold**: If a provider yields `3` consecutive transient failures, the circuit breaker **trips** and shifts state to `Unhealthy`.
* **Routing Exclusion**: Unhealthy providers are excluded from the candidate list for subsequent route actions.
* **Cooldown window**: The circuit breaker remains open for a cooldown window of **$60\text{ seconds}$**.
* **Half-Open Recovery**: After the cooldown expires, the provider enters a `Half-Open` state. The next request to this provider acts as a probe. If it succeeds, the breaker resets to `Healthy`. If it fails, the cooldown resets.

---

## 7. Metrics & Observability

To support operational dashboards and trace AI execution performance, the gateway tracks the following metrics in real-time in memory:
* Total requests, success counts, and failure counts.
* Accumulated latency (allowing average latency tracking per provider).
* Explicit rate limit (429) counts and connection timeout counts.
* Circuit breaker trip counts.

Metrics are accessible programmatically via the `ai_gateway.get_metrics()` method.
