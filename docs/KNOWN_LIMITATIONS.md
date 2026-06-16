# ATLAS Career Copilot: Known Limitations

This document captures the active constraints, limits, and integration boundaries of the ATLAS Career Copilot (Phase 5 & 6) implementation.

---

## 1. LLM Performance & Rate Limits

* **Dependency on Groq Cloud API**: Rephrasing bullet points, cover letters, and interview questions relies on the Groq API key configured in `.env`. If the key is missing or rate limits are reached, services will fallback gracefully with generic or standard templates.
* **Network Latencies**: Generative LLM endpoints require a network roundtrip of 1 to 3 seconds. The FastAPI router uses asynchronous async-def handlers to ensure these do not block overall application concurrency.

---

## 2. Deferred Features (Intentionally Excluded)

As per the Future Technology Policy, the following systems are deferred:
* **Audio Voice Recording**: The mock interview workspace does not capture or process voice audio input yet. It is designed to consume text submissions only.
* **Autonomous Apply Automation**: No browser automation tools (e.g., Playwright) are mounted on `/api/career/application/update`. Status changes are manually tracked via user status inputs.
* **Email & Calendar Automation**: Notifications and reminders do not sync to external calendars or email servers.

---

## 3. Database Constraints

* **Convex HTTP Latency**: Convex mutations and queries triggered via the REST gateway (using `call_convex`) add a small overhead (10ms to 40ms) compared to native direct database clients.
* **No Real-time Subscriptions in FastAPI**: The FastAPI application does not hold WebSockets open to Convex. Profile updates are requested on page navigation triggers or state update mutations.
