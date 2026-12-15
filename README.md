# CertifiedFast Labs

**Five small, reproducible certification exercises.** Each lab runs locally with Node.js 22 or later. No account, packages, cloud resources, real invoices or AI service required. The READMEs include English summaries and instructions in Spanish.

Start with [the cart regression](gh-300/README.md). Predict the total before running the code. Why does one extra unit change nothing?

```sh
git clone https://github.com/MarioParicio/certifiedfast-labs.git
cd certifiedfast-labs
node --test gh-300/total.test.mjs
```

The starter intentionally fails one test. Find out why without editing the test or its expected value. Then compare your change with the reference implementation. The following command runs the five **solved** labs.

```sh
node --test gh-300/solution/total.test.mjs az-104/lab.test.mjs pl-300/reconcile.test.mjs ai-103/check.test.mjs ccar-f/agent.test.mjs
```

## Elige el caso que quieres resolver

| Caso y material | Qué puedes comprobar | Practica después |
| --- | --- | --- |
| [GH-300 · Carrito de compra](gh-300/README.md) | Una prueba que pasa oculta que se factura una sola unidad por línea. Aísla el fallo usando el mismo contrato antes y después. | [GitHub Copilot](https://certifiedfast.app/examen/gh-300/?utm_source=github&utm_medium=post02) |
| [AZ-104 · Dos motivos para un 403](az-104/README.md) | Cambia únicamente el rol o la etiqueta y observa qué control detiene la solicitud simulada. | [Azure Administrator](https://certifiedfast.app/examen/az-104/?utm_source=github&utm_medium=post03) |
| [PL-300 · Una venta aparece dos veces](pl-300/README.md) | Descarga [ventas](pl-300/ventas.csv) y [devoluciones](pl-300/devoluciones.csv). Reconcilia los totales por producto antes de crear la medida. | [Power BI](https://certifiedfast.app/examen/pl-300/?utm_source=github&utm_medium=post08) |
| [AI-103 · Tres facturas](ai-103/README.md) | Separa un campo ausente de un importe incoherente con [datos sintéticos](ai-103/facturas.json). | [Aplicaciones y agentes de IA](https://certifiedfast.app/examen/ai-103/?utm_source=github&utm_medium=post09) |
| [Claude Certified Architect · Reserva de sala](ccar-f/README.md) | El servicio tarda en responder. Comprueba qué sabe el agente antes de reintentar y cuántas reservas ha creado. | [Arquitectura de agentes](https://certifiedfast.app/examen/ccar-f/?utm_source=github&utm_medium=post10) |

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
