# ai-103 Revisión de importes extraídos de facturas

## English summary
`facturas.json` simulates fields already extracted from invoices. `validar` is a pure function that flags missing amounts and totals that do not match subtotal plus tax. All amounts are integer cents and euros only appear when formatting for display.

### Validate extracted invoice amounts

From the `ai-103` directory with Node.js 22 or newer, run `node --test check.test.mjs`.

Trace F1, F2 and F3 through the validator. A missing total and a mismatched total need separate review paths. Change the total of F3 to 12100 in a separate fixture and check the result.

[Study guide in English](https://certifiedfast.app/guias/en/ai-103-invoice-extraction/?utm_source=github&utm_medium=post09)

## Practice · Práctica

[¿Cómo preparar AI-103 validando tres facturas extraídas con dos errores?](https://certifiedfast.app/guias/ai-103-facturas/?utm_source=github&utm_medium=post09)

[Practice Azure AI in English](https://certifiedfast.app/examen/ai-103/en/?utm_source=github&utm_medium=post09) · [Practicar en español](https://certifiedfast.app/examen/ai-103/?utm_source=github&utm_medium=post09)

## Comandos
Ejecutar desde la carpeta `ai-103`.

```
node --test check.test.mjs
node check.mjs
```

## Datos
| id | currency | subtotalCents | taxCents | totalCents |
|---|---|---|---|---|
| F1 | EUR | 10000 | 2100 | 12100 |
| F2 | EUR | 10000 | 2100 | null |
| F3 | EUR | 10000 | 2100 | 12500 |

## Contrato
- `validar(factura)` no modifica la entrada y devuelve `id`, `estado` y `motivos`.
- `estado` vale `ok` sin motivos y `revisar` con al menos uno.
- Motivo `falta` si un importe es `null` o no existe.
- Motivo `no_centimos` si un importe no es un entero no negativo, por ejemplo `121.5`.
- Motivo `moneda` si `currency` no es `EUR`.
- Motivo `descuadre` si `subtotalCents + taxCents` difiere de `totalCents`. Solo se evalúa con los tres importes válidos.
- `validarLote(facturas)` aplica `validar` a cada factura y conserva el orden.
- `formatEur(cents)` convierte céntimos enteros a texto en euros solo para mostrar.

## Procedimiento
1. Revisar a mano F1, F2 y F3.
2. Ejecutar las pruebas.
3. Ejecutar `node check.mjs` y comparar con el resultado esperado.

## Resultado esperado
`node check.mjs` imprime una línea JSON por factura.

```
{"id":"F1","estado":"ok","motivos":[]}
{"id":"F2","estado":"revisar","motivos":[{"codigo":"falta","campo":"totalCents"}]}
{"id":"F3","estado":"revisar","motivos":[{"codigo":"descuadre","campo":"totalCents","esperado":12100,"recibido":12500,"diferencia":400}]}
```

F3 tiene 400 céntimos de diferencia, es decir 4,00 EUR. Todas las pruebas pasan.
