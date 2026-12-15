# Pre-merge planner for a Delta upsert

A pure JavaScript model of the clean-up you run before `MERGE INTO` on a Delta table. One fixed batch, one fixed day, 24-hour `HH:MM` times, no Spark.

## Problem

The inventory target holds A100 with 25, B200 with 9 and C300 with 10. The batch brings six rows.

| sku | stock | updatedAt |
|---|---|---|
| A100 | 20 | 10:00 |
| A100 | 18 | 10:05 |
| B200 | 7 | 09:30 |
| B200 | 7 | 09:30 |
| C300 | 12 | 11:00 |
| C300 | 15 | 11:00 |

A MERGE needs at most one source row per key. Delta rejects a MERGE in which several source rows match and try to modify the same target row, and picking one row arbitrarily would make the result depend on row order. The planner keeps the newest row per key, collapses exact duplicates and sends keys with an unresolved latest tie to quarantine without touching the target.

## Predict before running

Write down your answers first.

1. Which stock does each sku hold after the merge?
2. How many rows survive DISTINCT, how many share rank 1 and how many land in quarantine?
3. If both C300 rows carried stock 12, what would change?

## Run

Use Node.js 22 or newer from this directory.

```
node --test lab.test.mjs
```

## Walkthrough

| Step | Function | SQL idea | Rows after step |
|---|---|---|---|
| Collapse exact duplicates | `dedupe` | `SELECT DISTINCT sku, stock, updatedAt` | 6 - 1 = 5 |
| Keep the latest time per key, ties included | `latestPerKey` | `RANK() OVER (PARTITION BY sku ORDER BY updatedAt DESC)` with rank 1 | 4 |
| Split clean keys from ties | `planMerge` | `COUNT(*) OVER (PARTITION BY sku)` equal to 1 or greater | 2 upserts and 2 quarantined |
| Apply upserts | `planMerge` | `WHEN MATCHED THEN UPDATE` and `WHEN NOT MATCHED THEN INSERT` | 3 inventory rows |

- A100 has two different times, so 10:05 wins and the target moves from 25 to 18.
- B200 arrives twice with identical values. DISTINCT keeps one copy and the target moves from 9 to 7.
- C300 has two different stocks in the same minute. Nothing in the data says which one is newer, so both rows go to quarantine and the target keeps 10.

RANK gives tied rows the same position, which keeps the conflict visible to the count that follows. ROW_NUMBER would silently pick one of them and hide the problem.

The final inventory is A100 18, B200 7 and C300 10. For the third prediction, the two C300 rows would become exact duplicates, DISTINCT would collapse them, C300 would be updated to 12 and quarantine would be empty.

Keys that appear only in the batch are inserted. Target keys absent from the batch stay as they are, because the merge has no `WHEN NOT MATCHED BY SOURCE` clause. A tied key that is new to the target is not inserted at all. The `unchanged` stat counts every target key left as it was, quarantined keys included.

Every output list is sorted by sku, then stock, then time, so the plan is identical for any input row order. The tests check three permutations of the batch and a reversed target.

## Simplified time and newest semantics

- `updatedAt` is a wall-clock minute inside one fixed day. Zero-padded `HH:MM` strings sort the same way as their minute values, and `toMinutes` rejects anything outside 00:00 to 23:59.
- There is no date, time zone or seconds. A row stamped 00:05 that really belongs to the next day still loses to 23:55, and one test pins that behaviour down.
- Newest is decided only among rows of the same batch. The target stores no timestamp, so the merge cannot tell whether its current value is newer than the incoming one.
- A late batch, one that arrives after another batch but carries older times, therefore overwrites newer data. In the late-batch test A100 at 18 from 10:05 is replaced by 30 from 09:00.

## Assignment

Make the target time-aware so late rows cannot overwrite newer data.

1. Let target rows carry `updatedAt` and keep it in `upserts` and `inventory`.
2. In `planMerge`, apply an upsert to an existing key only when the batch time is strictly later than the target time. This mirrors `WHEN MATCHED AND s.updatedAt > t.updatedAt THEN UPDATE`.
3. Drop stale rows from `upserts` and count them as neither matched nor inserted.

Expected result

- With a target of A100 25 at 10:30, B200 9 at 08:00 and C300 10 at 08:00, the guide batch leaves A100 at 25, sets B200 to 7 and leaves C300 at 10. The stats show `matched` 1 and `unchanged` 2.
- Starting from that same time-aware target, the late batch with A100 30 at 09:00 changes nothing, with `matched` 0 and `unchanged` 3.
- Tests that compare `upserts` and `inventory` must now include `updatedAt`, and the late-batch test must be rewritten around the new rule. Change those expectations deliberately, since that change is the point of the exercise.

## Expected output

All 8 tests pass. The summary reports tests 8, pass 8 and fail 0. The exact layout depends on the reporter Node picks for your terminal.

## Limitations

- This is an in-memory model of the logic only. It does not run SQL, Spark or Delta and says nothing about performance, partitioning or concurrent writers.
- Quarantine is a returned list. In a real pipeline the quarantine insert and the MERGE are separate statements, so you must decide how to recover if one succeeds and the other fails.
- There are no deletes, schema checks or stock validation, and quarantined rows carry no reason or batch id.
- A trustworthy ingestion sequence would resolve many ties as a second ordering criterion. This model has none, so every same-minute conflict is quarantined.
- Keys are compared as exact, case-sensitive strings.

## Instrucciones en español

**Problema.** El inventario tiene A100 con 25, B200 con 9 y C300 con 10. El lote trae seis filas con horas `HH:MM` de un único día. Antes del MERGE debe quedar una sola fila por clave.

**Predicción.** Antes de ejecutar, anota el stock final de cada sku, cuántas filas quedan tras DISTINCT y cuántas van a cuarentena. Piensa también qué pasaría si las dos filas de C300 tuvieran stock 12.

**Ejecución.** Lanza `node --test lab.test.mjs` desde esta carpeta con Node.js 22 o superior.

**Recorrido.** `dedupe` quita los duplicados exactos y deja 5 filas. `latestPerKey` conserva la hora más reciente de cada clave y mantiene juntos los empates, igual que RANK. `planMerge` aplica las claves limpias y envía las empatadas a cuarentena. El inventario final queda en A100 18, B200 7 y C300 10, con las dos filas de C300 en cuarentena. Las claves nuevas se insertan y las ausentes del lote no cambian.

**Tarea.** Añade `updatedAt` al destino y actualiza solo si la hora del lote es estrictamente posterior. Con A100 25 a las 10:30, B200 9 a las 08:00 y C300 10 a las 08:00, el lote deja A100 en 25, B200 en 7 y C300 en 10. Un lote tardío con A100 30 a las 09:00 ya no cambia nada. Ajusta a propósito las pruebas afectadas.

**Salida esperada.** 8 pruebas, 8 superadas y 0 fallidas.

**Limitaciones.** Es un modelo en memoria sin Spark ni Delta. Las horas pertenecen a un solo día sin fecha ni zona horaria, así que 00:05 pierde frente a 23:55. El destino no guarda hora, por eso un lote tardío con horas antiguas sobrescribe datos más nuevos.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/dp-750-delta-merge-duplicate-keys/?utm_source=github&utm_medium=post69) · [Guía en español](https://certifiedfast.app/guias/dp-750-delta-merge-duplicados/?utm_source=github&utm_medium=post69)

[Technical reference](https://learn.microsoft.com/en-us/azure/databricks/delta/merge)
