# Replay-safe points consumer

A queue consumer awards loyalty points per order. A queue that uses peek-lock only removes a message after the consumer completes it, so the same event can arrive more than once. This lab models one consumer step as a pure, immutable transition and shows how a business key stops a replay from awarding points twice.

Requires Node.js 22 or later. No dependencies.

## Problem

Customer `C-88` starts with 300 points. The event for order `P-5521`, movement `award-1`, adds 120 points. The tests simulate four situations around it.

- The consumer crashes after computing the new balance but before committing it
- The consumer commits, the acknowledgement is lost and the queue redelivers with a new delivery id
- The order later earns a legitimate second award, movement `award-2`, worth 30 points
- A message arrives with the same order and movement but 150 points

## Predict first

Before running anything, write down the balance of `C-88` after each of the five steps in the full replay test and the outcome of delivery `d-5`. Then decide whether any delivery id changes the balance twice.

## Run

```
node --test lab.test.mjs
```

## Walkthrough

- `businessKey(orderId, movementId)` encodes both parts as a JSON array. A naive `orderId + ':' + movementId` turns `P-1:award` with `1` and `P-1` with `award:1` into the same string. The JSON form keeps them apart.
- `payloadFingerprint(delivery)` records customer and points for each key. The delivery id is left out because the transport assigns a new one on every redelivery.
- `applyDelivery(state, delivery)` returns a new frozen state with outcome `applied`, or the very same state object with `duplicate` (same key, same payload) or `conflict` (same key, different payload).
- `attempt(state, delivery, { crashBeforeCommit })` adds the settlement the consumer would send, `complete` for applied and duplicate, `deadLetter` for conflict. A simulated crash returns the original state and no settlement.
- `replay(state, steps)` folds attempts in order and returns the final state plus a log.
- `createState` and `balanceOf` build and read state.

The lost acknowledgement never appears inside the consumer. Its only trace is the redelivery, which hits an existing key with the same fingerprint and is completed without changing the balance.

| Step | Delivery | Outcome | Balance |
| --- | --- | --- | --- |
| 1 | `d-1` crashes before commit | `crashed` | 300 |
| 2 | `d-2` redelivery | `applied` | 420 |
| 3 | `d-3` after lost acknowledgement | `duplicate` | 420 |
| 4 | `d-4` movement `award-2` | `applied` | 450 |
| 5 | `d-5` same key, 150 points | `conflict` | 450 |

## Assignment

In `applyDelivery` inside `lab.mjs`, replace `delivery.movementId` with `delivery.deliveryId` when building the key. This mirrors a key built from anything that changes on every delivery, such as the receive time.

Expected result. 3 of 8 tests fail. The lost acknowledgement test gets `applied` instead of `duplicate` and the balance would reach 540. The conflict test gets `applied` because the altered message now looks new. The full replay ends at 720 instead of 450. Revert the change when done.

## Expected output

With the original code all 8 tests pass. The summary at the end reports `tests 8`, `pass 8` and `fail 0`. The exact prefix and layout depend on the reporter Node picks for your terminal.

## Limitations

- This is not exactly-once delivery. The queue still delivers at least once, and the code only makes the points effect idempotent.
- There is no distributed locking or concurrency control. Two consumers reading the same snapshot would both treat the key as new. In production, store the business key under a unique constraint and write it in the same atomic transaction as the balance update, so a concurrent duplicate fails the insert and the whole write rolls back.
- If the key and the balance live in different stores, a failure between the two writes leaves one without the other.
- Side effects outside that transaction, such as a notification email, can still repeat and need their own key.
- The producer must send a stable movement id. A key derived from the delivery id or the receive time defeats the check.
- The fingerprint covers customer and points only. Other fields would have to be added to detect changes in them.
- Processed keys stay in memory forever. A real store needs a retention policy longer than the maximum redelivery window.

## Instrucciones en español

Ejercicio sobre un consumidor de puntos que tolera reentregas. Requiere Node.js 22 o superior y no tiene dependencias.

1. Antes de ejecutar, predice el saldo de `C-88` tras cada paso de la prueba de repetición completa y el resultado de la entrega `d-5`.
2. Ejecuta `node --test lab.test.mjs` desde esta carpeta. Deben pasar las 8 pruebas.
3. Lee `applyDelivery`. La clave de negocio combina pedido y movimiento codificados como array JSON para evitar colisiones de delimitador. El identificador de entrega no forma parte de la clave.
4. Tarea. En `applyDelivery` sustituye `delivery.movementId` por `delivery.deliveryId` al construir la clave. Resultado esperado, fallan 3 de 8 pruebas, la reentrega tras perder la confirmación vuelve a sumar y el saldo llega a 540, y la repetición completa termina en 720 en lugar de 450. Deshaz el cambio al terminar.
5. Límites. No hay entrega exactamente una vez ni bloqueo distribuido. En producción la clave necesita una restricción de unicidad y debe escribirse en la misma transacción atómica que el saldo.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/ai-200-idempotent-queue-consumers/?utm_source=github&utm_medium=post66) · [Guía en español](https://certifiedfast.app/guias/ai-200-idempotencia-colas/?utm_source=github&utm_medium=post66)

[Technical reference](https://learn.microsoft.com/en-us/azure/architecture/patterns/competing-consumers)
