# pl-300 Conciliación de ventas y devoluciones

## English summary
Two small CSV files show how a left outer join from sales to returns duplicates sale V1 because it has two returns. Summing `importe` after the join gives 340 instead of 240. The fix aggregates refunds per sale before relating them and then computes net amounts per product.

### Find duplicate sales after a join

From the `pl-300` directory with Node.js 22 or newer, run `node --test reconcile.test.mjs`.

Predict the sums before opening the tests. The columns `venta`, `importe` and `reembolso` mean sale ID, amount and refund. Returning multiple rows for V1 increases gross sales from 240 to 340. Aggregate by sale ID first to recover net sales of 195.

[Study guide in English](https://certifiedfast.app/guias/en/pl-300-power-bi-duplicate-sales/?utm_source=github&utm_medium=post08)

## Practice · Práctica

[PL-300 · Por qué cambia el total de ventas en Power BI al combinar devoluciones](https://certifiedfast.app/guias/pl-300-ventas-devoluciones/?utm_source=github&utm_medium=post08)

[Practice Power BI in English](https://certifiedfast.app/examen/pl-300/en/?utm_source=github&utm_medium=post08) · [Practicar en español](https://certifiedfast.app/examen/pl-300/?utm_source=github&utm_medium=post08)

## Comandos
Ejecutar desde la carpeta `pl-300`.

```
node --test reconcile.test.mjs
```

## Datos
`ventas.csv`

| venta | producto | importe |
|---|---|---|
| V1 | A | 100 |
| V2 | A | 60 |
| V3 | B | 80 |

`devoluciones.csv`

| devolucion | venta | reembolso |
|---|---|---|
| D1 | V1 | 10 |
| D2 | V1 | 15 |
| D3 | V3 | 20 |

Ambos usan coma como separador e importes enteros.

## Contrato
- `parseCsv(text, intColumns)` lee CSV simple sin comillas y convierte a entero las columnas indicadas. Un valor no entero lanza un error.
- `leftJoin(ventas, devoluciones)` devuelve una fila por cada par de venta y devolución y conserva las ventas sin devolución con `devolucion` y `reembolso` a `null`.
- `sumImporte(rows)` suma la columna `importe`.
- `reconcile(ventas, devoluciones)` agrega reembolsos por venta antes de relacionar y devuelve totales por producto y total neto. Una devolución de una venta inexistente lanza un error.

## Procedimiento
1. Calcular a mano la suma de ventas y la de reembolsos.
2. Ejecutar las pruebas y observar las 4 filas de la unión.
3. Relacionar el error con Combinar consultas de Power Query en modo externa izquierda y con una relación de uno a varios en el modelo.

## Resultado esperado
| producto | ventas | reembolsos | neto |
|---|---|---|---|
| A | 160 | 25 | 135 |
| B | 80 | 20 | 60 |
| Total | 240 | 45 | 195 |

La suma tras la unión externa izquierda da 340 porque V1 aparece dos veces. Todas las pruebas pasan.
