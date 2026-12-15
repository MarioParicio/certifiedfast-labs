# Shape is not chronology

A small Node.js lab about validating a date period extracted by a model into structured output.

## Problem

A fictional academy turns emails into internship records with four fields, `student`, `start`, `end` and `status`. For Nerea the output matches the schema, yet it says the internship starts on `2026-03-12` and ends on `2026-03-05`. The email says "from the 5th to the 12th". Another email never mentions an end date.

A schema guarantees shape only. Whether a day exists on the calendar and whether the period moves forward in time are separate questions. Each one needs its own check and its own decision, and none of them may be solved by guessing.

## Run it

Requires Node.js 22 or later. From this directory run

```
node --test lab.test.mjs
```

## Predict before running

1. Does `2026-02-29` fail the shape layer or a later layer? What about `2028-02-29`?
2. How many days does `dayNumber` count from `2028-02-27` to `2028-03-02`?
3. With no evidence, what trace does Nerea's reversed output produce, and are the dates swapped?
4. With evidence for 5 to 12 March, what happens if the retry still says 12 to 5 and a third attempt is correct?

## Walkthrough

`lab.mjs` keeps each concern in its own function.

- `checkShape(raw)` parses JSON and checks keys, types and patterns. It reports `not-json`, `not-object`, `extra:<key>`, `missing:<key>`, `type:student`, `format:<field>`, `enum:status` and `status-mismatch`. A `YYYY-MM-DD` pattern is all it checks, so `2026-02-30` still passes this layer.
- `isCalendarDay(text)` checks that the day exists, including Gregorian leap years. 2000 and 2028 are leap years, 1900 and 2026 are not.
- `classify(raw)` runs shape, then calendar, then chronology and returns `shape`, `calendar`, `missing-end`, `reversed` or `ok`. `dayNumber` counts days with integer arithmetic, so results never depend on time zones or the `Date` object.
- `step(state, check, evidence)` is the whole state machine. From `first`, a valid output is accepted. A failure moves to `retry` only when `evidence` holds two real calendar days, otherwise it goes to `review`. From `retry`, the output is accepted only if it is valid and equal to the evidence.
- `processExtraction(attempts, evidence)` feeds at most two fixture attempts through `step` and returns `state`, `reason`, `trace`, `feedback`, `record`, `days`, `pending` and `errors`.

Evidence stands for dates already confirmed in the source by a person or a separate deterministic parser. The lab never derives it from text.

| Situation | Decision | Reason |
|---|---|---|
| Valid shape, real days, end not before start | accepted | `valid`, 0 days for a same-day period |
| Any failure and no precise evidence | review | `no-evidence` |
| End absent and absent from the evidence | review | `end-unavailable` |
| Any failure with precise evidence | one retry with a hint | `retry` |
| Retry valid and equal to the evidence | accepted | `corrected` |
| Retry still invalid | review | `retry-failed` |
| Retry valid but different from the evidence | review | `retry-unsupported` |
| Retry expected but no second attempt | review | `retry-missing` |

### Answers to the predictions

1. `2026-02-29` passes shape and fails the calendar layer with `calendar:start`. `2028-02-29` is valid.
2. 4 days, because 2028 has a 29 February. The same span in 2026 gives 3.
3. `['first:reversed->review']` with reason `no-evidence`. `pending` keeps start `2026-03-12` and end `2026-03-05` unchanged for a person to inspect.
4. `['first:reversed->retry', 'retry:reversed->review']` with reason `retry-failed`. The third attempt is never read.

## Assignment

Add a business rule that sends periods longer than 180 days to review. In `classify`, after the chronology check, return kind `too-long` with its `days` when `days > 180`. In `step`, send that kind to `review` with reason `too-long` from any state and without a retry, because a faithful retry cannot shorten a real period.

Expected result. Add two tests.

- `processExtraction([out('2026-01-01', '2026-06-30')], null)` is accepted with `days` equal to 180.
- `processExtraction([out('2026-01-01', '2026-07-01')], EVIDENCE)` goes to review with reason `too-long` and trace `['first:too-long->review']`.

All existing tests keep passing.

## Expected output

All 12 tests pass. The final summary reports 12 tests, 12 passing and 0 failing. Durations vary between runs.

## Limitations

- Attempts are fixed strings. No model is called and no retry prompt is sent, `feedback` only shows the hint that would be sent.
- Evidence is hand-labelled fixture data. There is no natural language processing.
- A valid first attempt is accepted without comparing it with the evidence. This is a deliberate gap. Try the test “an ordered pair can still misquote the document”. For a workflow that requires source fidelity, compare both dates with the source on the first attempt too.
- Dates are calendar days with four-digit years in the proleptic Gregorian calendar. Times and time zones are out of scope.
- `student` is only checked to be a non-empty string.
- The single retry is fixed in code rather than configurable.

## Instrucciones en español

Ejercicio para Node.js 22 o superior. Ejecuta `node --test lab.test.mjs` desde este directorio.

1. Antes de ejecutar, responde las cuatro preguntas de predicción.
2. Lee `lab.mjs`. `checkShape` valida la forma, `isCalendarDay` comprueba que el día exista con años bisiestos y `classify` aplica después la cronología.
3. Sigue la máquina de estados en `step`. Hay como máximo un reintento y solo si la evidencia contiene dos fechas reales. La salida corregida debe coincidir con la evidencia. Las fechas invertidas nunca se intercambian y un fin ausente nunca se inventa.
4. Tarea. Añade la regla `too-long` para periodos de más de 180 días. Del `2026-01-01` al `2026-06-30` se acepta con 180 días. Del `2026-01-01` al `2026-07-01` va a revisión con motivo `too-long` y sin reintento.
5. Resultado esperado. Las 12 pruebas pasan sin fallos y las dos nuevas también.

Limitaciones. Los intentos y la evidencia son datos fijos. No hay llamadas a modelos ni procesamiento de lenguaje natural.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/claude-structured-output-validation/?utm_source=github&utm_medium=post72) · [Guía en español](https://certifiedfast.app/guias/claude-salidas-estructuradas-validacion/?utm_source=github&utm_medium=post72)

[Technical reference](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
