# Cheapest per token is not cheapest per resolved task

A small Node.js lab that prices three Claude model policies per resolved task, with exact integer arithmetic.

## Problem

Redes Aldaba, a fictional fibre-optic company, receives about 50,000 incident tickets a month. Claude extracts customer, product, fault type and urgency as JSON. An automatic validator compares the output with the customer contract and flags mismatches. The evaluation contains 2,000 hand-labelled tickets. A policy must resolve at least 95% correctly without human review and have a p95 latency of at most 5 seconds. Anything still detected as wrong after the last attempt is pending human review.

A cheaper model costs less per attempt, not necessarily per resolved task. Failed attempts are billed too, retries are not independent draws, and an escalation only helps if the validation can see the failures.

Compare these policies using the fictional evaluation data and Claude API base prices:

- `large`: one Opus 5.5 attempt.
- `smallRetry`: Haiku 5.5, followed by one Haiku retry with validation feedback if the first attempt fails validation.
- `smallEscalate`: Haiku 5.5, followed by Opus 5.5 if validation detects a failure.
- `medium`: one Sonnet 5.5 attempt, as a reference.

Costs are billed per attempt. The retry includes 300 extra input tokens; escalation sends only the original ticket. The second-step success rates are measured on the first model's failures, not assumed independent.

## Run it

Requires Node.js 22 or later. From this directory run

```
node --test lab.test.mjs
```

No dependencies, network, account or API key are needed.

## Predict before running

1. With `smallEscalate` on 2,000 tickets, how many attempts does Haiku make and how many does Opus make?
2. Which policy costs the least per 1,000 correct tickets, and does `choose` select it?
3. If validation detects only half of errors, does the monthly `smallEscalate` bill rise or fall, and how many wrong tickets reach customers unnoticed each month?
4. If the p95 limit falls from 5,000 to 4,000 ms, which policy does `choose` select and why?

## Walkthrough

`lab.mjs` keeps each calculation in its own function. Money is stored in integer nanodollars and ratios used for decisions are compared by integer cross-multiplication.

- `attemptCostNano(model, kind)` computes the model's first-attempt or retry cost.
- `share(count, num, den)` applies a fraction only when the resulting count is an integer.
- `simulate(steps, options)` walks sequential attempts, detection, costs and latency groups; unmeasured transitions are rejected.
- `evaluateAll(policies, options)` simulates each named policy.
- `meanLatencyMs(groups)` computes the weighted mean; `percentileMs(groups, pct)` uses the nearest rank.
- `costPerCorrect(outcome)` returns the exact cost fraction and `usdPerThousand(fraction)` formats dollars per 1,000 correct tickets with half-up rounding.
- `formatUsd(nano)` formats nanodollars exactly; `perMonth(value, tickets, volume)` scales an evaluation to monthly volume.
- `meetsSla(outcome, sla)` checks correctness and p95 separately; `choose(outcomes, sla)` picks the lowest cost per correct ticket among policies meeting both, using total cost and then name as tie-breakers.
- `minRecall(steps, minCorrect)` returns the reduced theoretical detection fraction for a two-step policy, or `null` if unavailable or impossible. `simulate` additionally requires whole ticket counts, so it can reject that exact fraction.

| Situation | Decision |
|---|---|
| Correct on the attempt | accepted, nothing else is paid |
| Wrong and detected, another step left | goes to the next step |
| Wrong and detected on the last step | pending (human review) |
| Wrong and not detected | accepted as if correct, counted in `acceptedWrong` |

### Answers to the predictions

1. Haiku makes 2,000 attempts and Opus makes 440: `attempts` is `[2000, 440]` because only Haiku's detected failures escalate.
2. `smallRetry` is cheapest at USD 0.368 per 1,000 correct tickets, but `choose` returns `smallEscalate` at USD 2.955. `smallRetry` resolves 1,692 of 2,000 (84.6%), below the 95% limit.
3. The monthly bill falls from USD 144.50 to USD 78.50 as fewer tickets escalate. There are 231 wrong tickets per 2,000, or 5,775 per month, versus 1,000 with `large`. Correct results fall to 1,758 (87.9%).
4. `large`. Although the `smallEscalate` mean is 1,770 ms, its p95 is 4,500 ms: 22% of tickets make two sequential calls (1,000 + 3,500 ms).

## Assignment

Add `mediumEscalate`: Sonnet first, then Opus if validation detects a failure. Opus resolves 144 of Sonnet's 160 failures. Add `'sonnet>opus:first': { ok: 144, of: 160 }` to `CONDITIONAL` and put the new policy in a separate object, leaving `POLICIES` unchanged so the 12 original tests continue to pass:

```js
export const EXTRA_POLICIES = {
  ...POLICIES,
  mediumEscalate: [{ model: 'sonnet', kind: 'first' }, { model: 'opus', kind: 'first' }],
}
```

Add two tests, one for the outcome and SLA and one for the choice. With perfect detection expect:

- `attempts: [2000, 160]`, `costNano: 12920000000` (USD 12.92), 1,984 correct (99.2%), 0 accepted wrong and 16 pending.
- Latency groups `[{ ms: 2000, count: 1840 }, { ms: 5500, count: 160 }]`, mean 2,280 ms and p95 5,500 ms.
- USD 6.512 per 1,000 correct and USD 323.00 monthly. `meetsSla` is `{ correct: true, latency: false, ok: false }`.
- It resolves the most tickets but fails the latency limit, so `choose` over all five policies still returns `smallEscalate`.

With `recall: [1, 2]`, this policy meets both limits: only 80 tickets escalate, so p95 falls to 2,000 ms. It has 1,912 correct, 84 wrong delivered (4.2%, twice the 40 from `large`), 4 pending, costs USD 11.96 and USD 6.255 per 1,000 correct. Meeting the 95% threshold does not guarantee few silent errors; production needs an additional limit on wrong deliveries.

## Expected output

All 12 tests pass. The summary reports 12 tests, 12 passing and 0 failing. With the assignment, 14 tests pass. Durations vary between runs.

## Limitations

- No model is called. Successes, tokens, retry and escalation rates, and latencies are fictional. Only prices are from the official documentation as of 19 December 2026 (Claude API base prices, without prompt caching, batch, fast mode or changes in `effort`).
- Validation uses one detection fraction for every model. Detected failures are assumed representative of all failures, so the same measured conditional rates apply to the subset.
- There is only one sequential retry or escalation. Queues, rate limits, validation time and API errors are excluded.
- Human review and silently delivered errors have no price. The SLA limits the proportion of correct tickets, not silent errors.
- The 2,000-ticket evaluation has no confidence intervals. A real evaluation should estimate uncertainty and be repeated after model or price changes.
- Percentiles use the nearest-rank definition.

## Instrucciones en español

Ejercicio para Node.js 22 o superior. Ejecuta `node --test lab.test.mjs` desde este directorio.

1. Antes de ejecutar, responde las cuatro preguntas de predicción.
2. Lee `lab.mjs`. `attemptCostNano` calcula el coste de un intento en nanodólares, `simulate` recorre los pasos de una política con la detección de la validación (`recall`) y `choose` elige la política más barata por incidencia correcta entre las que cumplen los dos límites.
3. Compara las tres políticas con la validación perfecta y con detección de la mitad. La factura de la política (c) baja, pero las correctas bajan y 231 de cada 2000 incidencias llegan erróneas sin aviso.
4. Tarea. Añade la política `mediumEscalate` (Sonnet primero y Opus si falla la validación; Opus resuelve 144 de los 160 fallos de Sonnet). Resultado esperado: 1984 correctas (99,2 %), 12,92 USD por 2000 incidencias, 6,512 USD por 1000 correctas, p95 de 5500 ms. Cumple el 95 % pero no los 5 s, así que `choose` sigue devolviendo `smallEscalate`.
5. Resultado esperado. Las 12 pruebas pasan sin fallos y las dos nuevas también.

Limitaciones. Los datos de aciertos, tokens y latencias son ficticios. No hay llamadas a modelos. Solo los precios proceden de la documentación oficial a 19/12/2026.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/claude-model-selection-cost-per-task/?utm_source=github&utm_medium=post119) · [Guía en español](https://certifiedfast.app/guias/claude-elegir-modelo-coste-por-tarea/?utm_source=github&utm_medium=post119)

[Technical reference](https://platform.claude.com/docs/en/about-claude/models/optimizing-for-cost-and-intelligence)
