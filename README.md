# CertifiedFast Labs

Fifteen local exercises for cloud, data, AI and GitHub certifications. Each one comes with synthetic data or fixtures, a short investigation and runnable tests. Use Node.js 22 or later. No account, dependencies or cloud resources required.

[Study guides in English](https://certifiedfast.app/guias/en/) · [Guías en español](https://certifiedfast.app/guias/)

## Try a lab

```sh
git clone https://github.com/MarioParicio/certifiedfast-labs.git
cd certifiedfast-labs
node --test ai-300/lab.test.mjs
```

Read the exercise, predict the outcome, then run the test. The codes identify the skill being practiced. The lab models are independent teaching examples, not certification exam items or replicas of the services.

| Lab | Experiment |
| --- | --- |
| [GH-300 · Debug a shopping cart with Copilot](gh-300/README.md) | Turn a failing quantity test green. |
| [AZ-104 · Diagnose two Azure denials](az-104/README.md) | Change a role, then change a tag. |
| [PL-300 · Find duplicate sales after a join](pl-300/README.md) | Reconcile two small CSV files. |
| [AI-103 · Validate extracted invoice amounts](ai-103/README.md) | Check the sum in integer cents. |
| [CCAR-F · Stop a booking agent after a timeout](ccar-f/README.md) | Stop without duplicating a room booking. |
| [AI-300 · When a more accurate classifier costs more](ai-300/README.md) | Change the price of an error and recalculate both thresholds. |
| [AI-200 · Keep a queue replay from adding points twice](ai-200/README.md) | Trace a crash, a redelivery and a conflicting award. |
| [DP-750 · Quarantine conflicting rows before a Delta MERGE](dp-750/README.md) | Reverse the batch order and check that inventory stays the same. |
| [CCAR-F · Design two tools for ambiguous book requests](mcp-editions/README.md) | Separate a request for one edition from an explicit total across editions. |
| [CCDV-F · Catch impossible dates in a structured response](ccdv-f/README.md) | Test a leap day, a reversed date range and a retry without evidence. |
| [CCDV-F · Pick a Claude model by cost per resolved ticket](ccdv-f-model-choice/README.md) | Halve what the validator catches and see which routing policy still meets the target. |
| [CCAR-F · Put each Claude Code rule where it is enforced](claude-code-rules/README.md) | Move a rule from CLAUDE.md to a permission rule or a hook and count the calls it blocks. |
| [CCAR-P · Prompt caching, batches or both](ccar-p-caching/README.md) | Shorten the deadline or lower the cache hit rate and recalculate the cheapest plan. |
| [PL-300 · Find the DAX denominator that lost the date](pl-300-dax/README.md) | Select a day and see which share measure stops adding up to 100%. |
| [AZ-104 · Try to recover a deleted blob from a replica](az-104-storage/README.md) | Compare six redundancy options against an outage and an accidental delete. |

## Run all fifteen solutions

```sh
node --test gh-300/solution/total.test.mjs az-104/lab.test.mjs pl-300/reconcile.test.mjs ai-103/check.test.mjs ccar-f/agent.test.mjs ai-300/lab.test.mjs ai-200/lab.test.mjs dp-750/lab.test.mjs mcp-editions/lab.test.mjs ccdv-f/lab.test.mjs ccdv-f-model-choice/lab.test.mjs claude-code-rules/lab.test.mjs ccar-p-caching/lab.test.mjs pl-300-dax/lab.test.mjs az-104-storage/lab.test.mjs
```

The GH-300 starter is a separate debugging exercise. Run `node --test gh-300/total.test.mjs` to reproduce its one intentional failure. The command above runs the reference solution.

## Primera prueba en español

Entra en una carpeta y lee las instrucciones del README antes de ejecutar el caso. La orden anterior comprueba los quince ejercicios resueltos. El fichero de partida de GH-300 incluye un fallo intencionado para aprender a localizarlo.

## Elige el caso que quieres resolver

| Caso y material | Qué puedes comprobar | Practica después |
| --- | --- | --- |
| [GH-300 · Carrito de compra](gh-300/README.md) | Una prueba que pasa oculta que se factura una sola unidad por línea. Aísla el fallo usando el mismo contrato antes y después. | [GitHub Copilot](https://certifiedfast.app/examen/gh-300/?utm_source=github&utm_medium=post02) |
| [AZ-104 · Dos motivos para un 403](az-104/README.md) | Cambia únicamente el rol o la etiqueta y observa qué control detiene la solicitud simulada. | [Azure Administrator](https://certifiedfast.app/examen/az-104/?utm_source=github&utm_medium=post03) |
| [PL-300 · Una venta aparece dos veces](pl-300/README.md) | Descarga [ventas](pl-300/ventas.csv) y [devoluciones](pl-300/devoluciones.csv). Reconcilia los totales por producto antes de crear la medida. | [Power BI](https://certifiedfast.app/examen/pl-300/?utm_source=github&utm_medium=post08) |
| [AI-103 · Tres facturas](ai-103/README.md) | Separa un campo ausente de un importe incoherente con [datos sintéticos](ai-103/facturas.json). | [Aplicaciones y agentes de IA](https://certifiedfast.app/examen/ai-103/?utm_source=github&utm_medium=post09) |
| [Claude Certified Architect · Reserva de sala](ccar-f/README.md) | El servicio tarda en responder. Comprueba qué sabe el agente antes de reintentar y cuántas reservas ha creado. | [Arquitectura de agentes](https://certifiedfast.app/examen/ccar-f/?utm_source=github&utm_medium=post10) |
| [AI-300 · Comparar el coste de dos clasificadores](ai-300/README.md) | Compara la pérdida al cambiar el coste de un falso positivo. | [Resolver el caso](https://certifiedfast.app/guias/ai-300-precision-recall/?utm_source=github&utm_medium=post65) |
| [AI-200 · Detectar una entrega repetida](ai-200/README.md) | Prueba un reinicio, un mensaje duplicado y un abono distinto. | [Resolver el caso](https://certifiedfast.app/guias/ai-200-idempotencia-colas/?utm_source=github&utm_medium=post66) |
| [DP-750 · Limpiar un lote antes de MERGE](dp-750/README.md) | Invierte el lote y conserva en cuarentena los empates contradictorios. | [Resolver el caso](https://certifiedfast.app/guias/dp-750-delta-merge-duplicados/?utm_source=github&utm_medium=post69) |
| [CCAR-F · Distinguir ediciones con herramientas para un agente](mcp-editions/README.md) | Cambia el orden de los libros y comprueba cuándo hay que preguntar. | [Resolver el caso](https://certifiedfast.app/guias/claude-mcp-diseno-herramientas/?utm_source=github&utm_medium=post71) |
| [CCDV-F · Validar fechas extraídas de un correo](ccdv-f/README.md) | Contrasta el calendario y el orden de las fechas antes de aceptar la salida. | [Resolver el caso](https://certifiedfast.app/guias/claude-salidas-estructuradas-validacion/?utm_source=github&utm_medium=post72) |
| [CCDV-F · Elegir modelo por coste por incidencia resuelta](ccdv-f-model-choice/README.md) | Reduce a la mitad lo que detecta la validación y comprueba qué política sigue cumpliendo el objetivo. | [Resolver el caso](https://certifiedfast.app/guias/claude-elegir-modelo-coste-por-tarea/?utm_source=github&utm_medium=post119) |
| [CCAR-F · CLAUDE.md, permisos y hooks en Claude Code](claude-code-rules/README.md) | Pasa una norma de CLAUDE.md a una regla de permiso o a un hook y cuenta qué llamadas se bloquean. | [Resolver el caso](https://certifiedfast.app/guias/claude-code-claude-md-hooks-permisos/?utm_source=github&utm_medium=post118) |
| [CCAR-P · Caché de prompts, lotes o las dos cosas](ccar-p-caching/README.md) | Acorta el plazo o baja el porcentaje de aciertos de caché y recalcula el plan más barato. | [Resolver el caso](https://certifiedfast.app/guias/claude-cache-de-prompts-o-lotes/?utm_source=github&utm_medium=post116) |
| [PL-300 · El denominador de DAX que pierde la fecha](pl-300-dax/README.md) | Elige un día y mira qué medida de aportación deja de sumar 100 %. | [Resolver el caso](https://certifiedfast.app/guias/pl-300-calcular-porcentaje-dax/?utm_source=github&utm_medium=post43) |
| [AZ-104 · Recuperar un blob borrado desde una réplica](az-104-storage/README.md) | Compara seis opciones de redundancia ante una caída y ante un borrado. | [Resolver el caso](https://certifiedfast.app/guias/az-104-lrs-zrs-grs-gzrs/?utm_source=github&utm_medium=post57) |

Para abrir un solo ejercicio entra en su carpeta y sigue el README. Antes de ejecutar cada prueba, cambia una condición y escribe qué resultado esperas. Si el resultado te sorprende, compara las entradas con el contrato del ejercicio.

Material didáctico independiente de CertifiedFast. Los ejemplos se probaron en local con datos ficticios. Los modelos simplificados sirven para razonar sobre decisiones concretas. Para conocer las condiciones de cada servicio y el contenido de cada examen consulta al proveedor.

## Si todavía estás eligiendo examen

Consulta [el mapa de certificaciones de Power Platform por perfil](https://certifiedfast.app/guias/certificaciones-power-platform/?utm_source=github&utm_medium=post01) o [el comprobador de requisitos de AB-100](https://certifiedfast.app/guias/ab-100-requisitos/?utm_source=github&utm_medium=post04) antes de planificar el estudio.

## Referencias

- [GitHub Copilot · GH-300](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/gh-300)
- [Azure Policy · deny](https://learn.microsoft.com/en-us/azure/governance/policy/concepts/effect-deny)
- [Combinar consultas en Power Query](https://learn.microsoft.com/en-us/power-query/merge-queries-overview)
- [Modelo de facturas de Document Intelligence](https://learn.microsoft.com/en-us/azure/ai-services/document-intelligence/prebuilt/invoice?view=doc-intel-4.0.0)
- [Claude · ejecución de herramientas](https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls)
