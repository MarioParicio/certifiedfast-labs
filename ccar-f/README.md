# ccar-f Agente de reserva de salas con idempotencia

## English summary
Deterministic local simulation of an agent that books a room by operation id, room and time slot. No real language model is involved. The agent asks for missing data, confirms complete requests and, after a timeout, checks the status by operation id and stops if the outcome is still unknown. The fake service runs the side effect at most once per key.

### Stop a booking agent after a timeout

From the `ccar-f` directory with Node.js 22 or newer, run `node --test agent.test.mjs`.

Predict how many reservations are created after an ambiguous timeout. Inspect the counters for reservation and status calls separately. Compare the traces for missing input, known success and a result that is still unknown.

[Study guide in English](https://certifiedfast.app/guias/en/claude-certified-architect-agent-simulation/?utm_source=github&utm_medium=post10)

## Practice · Práctica

[Claude Certified Architect en español, ¿cuándo debe parar un agente de reservas?](https://certifiedfast.app/guias/claude-certified-architect/?utm_source=github&utm_medium=post10)

[Practice Claude Certified Architect in English](https://certifiedfast.app/examen/ccar-f/en/?utm_source=github&utm_medium=post10) · [Practicar en español](https://certifiedfast.app/examen/ccar-f/?utm_source=github&utm_medium=post10)

## Comandos
Ejecutar desde la carpeta `ccar-f`.

```
node --test agent.test.mjs
```

## Contrato
- `createBookingService(options)` crea un servicio falso en memoria con `reserve`, `status` y `stats`.
- `reserveFault` acepta `timeout_after_commit` o `timeout_before_commit` y se aplica una sola vez.
- `statusFault` con valor `unknown` impide saber si la operación se confirmó.
- `reserve` ejecuta el efecto la primera vez por `operationId` y devuelve el resultado guardado en llamadas posteriores. Con la misma clave y otros datos devuelve `IDEMPOTENCY_CONFLICT`.
- `status(operationId)` devuelve `confirmed`, `not_found` o `unknown`.
- `bookRoom(request, service)` exige `operationId`, `room` y `slot` y nunca llama dos veces a `reserve` en la misma ejecución.

| Situación | estado | Efectos |
|---|---|---|
| Petición completa | confirmada vía reserva | 1 |
| Falta franja | falta_dato con campo slot | 0 |
| Timeout y consulta confirmada | confirmada vía consulta | 1 |
| Timeout y consulta incierta | incierta con acción detener | 1 |
| Timeout antes de confirmar | incierta con detalle not_found | 0 |
| Reanudar con la misma clave | confirmada vía repeticion | 1 |
| Misma clave con otra sala | rechazada por IDEMPOTENCY_CONFLICT | 1 |

## Procedimiento
1. Leer `bookRoom` y seguir cada rama.
2. Ejecutar las pruebas.
3. Comprobar en cada caso el contador `effects` y las llamadas de `stats()`.

## Resultado esperado
Todas las pruebas pasan y `effects` nunca supera 1 por clave.

## Soporte de idempotencia necesario en el servicio
- Aceptar una clave de idempotencia elegida por el cliente, aquí `operationId`, generada antes del primer intento y reutilizada en cada reintento.
- Registrar la clave, una huella de los datos y el resultado en la misma transacción que el efecto.
- Devolver el resultado guardado ante repeticiones sin ejecutar de nuevo el efecto.
- Rechazar la misma clave con datos distintos.
- Ofrecer una consulta de estado por clave que distinga confirmado, no encontrado y en curso.
- Serializar peticiones concurrentes con la misma clave mediante restricción única o bloqueo.
- Conservar las claves más tiempo que la ventana máxima de reintentos.

## Límites del modelo
- Las decisiones son reglas fijas, sin modelo de lenguaje ni planificación.
- El tiempo de espera se simula con una excepción, sin relojes reales.
- No modela ocupación de salas entre operaciones distintas ni concurrencia.
- `not_found` tras un timeout se trata como incierto porque la petición podría seguir en curso.
