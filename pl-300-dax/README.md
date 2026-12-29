# Which denominator did the DAX measure use?

A small Node.js lab about filter context. It reproduces three DAX share measures over the same four rows and shows which one loses the date filter.

## Problem

A fictional academy records the seats and occupied seats of two study rooms. The report has a date slicer and one row per room. Room A looks identical to Room B in the occupancy column, and somebody asks which room brings in more students. The share measure needs a denominator that ignores the room and still respects the selected day.

## Run it

Requires Node.js 22 or later. No dependencies, account or network access are needed. From this directory run:

```
node lab.mjs
node --test lab.test.mjs
```

## Predict before running

1. With Monday selected, what do the two shares add up to if the denominator uses `REMOVEFILTERS ( )` with no arguments?
2. With no day selected, can you tell the correct measure from the broken one?
3. Is Room A's share for both days the average of its two daily shares?

## Expected output

```
2026-11-09
measure                  Room A   Room B      sum
occupancy                 30.0%    30.0%    60.0%
share, room removed       60.0%    40.0%   100.0%
share, all removed        25.7%    17.1%    42.9%
mixed denominator         18.0%    12.0%    30.0%

2026-11-10
measure                  Room A   Room B      sum
occupancy                 50.0%    25.0%    75.0%
share, room removed       75.0%    25.0%   100.0%
share, all removed        42.9%    14.3%    57.1%
mixed denominator         30.0%    10.0%    40.0%

no date selected
measure                  Room A   Room B      sum
occupancy                 40.0%    27.5%    67.5%
share, room removed       68.6%    31.4%   100.0%
share, all removed        68.6%    31.4%   100.0%
mixed denominator         24.0%    11.0%    35.0%
```

### Answers to the predictions

1. To 42.9%, because 30 occupied seats are divided by the 70 of both days.
2. No. Without a date filter there is nothing to lose, and both measures return 68.6% and 31.4%.
3. No. The average of 60% and 75% is 67.5%, and the real share is 48 / 70, or 68.6%.

## From the model to DAX

| Lab | DAX |
| --- | --- |
| `share, room removed` | `DIVIDE ( [Occupied], CALCULATE ( [Occupied], REMOVEFILTERS ( Room ) ) )` |
| `share, all removed` | `DIVIDE ( [Occupied], CALCULATE ( [Occupied], REMOVEFILTERS ( ) ) )` |
| `mixed denominator` | `DIVIDE ( [Occupied], CALCULATE ( [Seats], REMOVEFILTERS ( Room ) ) )` |

## Assignment

Add a third room with 20 seats and no occupied seats on Monday. Predict its occupancy and its share, and whether the shares still add up to 100%. Then add a test for it.

## Limitations

- The lab models a filter context as a plain object with one value per column. It has no relationships, row context, `KEEPFILTERS`, `ALLSELECTED` or multiple selection.
- It does not run DAX. Check the measures in your own Power BI model.

## Instrucciones en español

Ejecuta `node lab.mjs` y `node --test lab.test.mjs` desde esta carpeta con Node.js 22 o posterior. Antes, predice cuánto suman las dos aportaciones del lunes si el denominador quita todos los filtros. El resultado es 42,9 %, porque divide entre los 70 asientos ocupados de los dos días. Sin día seleccionado, la medida correcta y la rota coinciden, así que hay que probarlas con un día elegido.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/pl-300-dax-percent-of-total/?utm_source=github&utm_medium=post43) · [Guía en español](https://certifiedfast.app/guias/pl-300-calcular-porcentaje-dax/?utm_source=github&utm_medium=post43)

[REMOVEFILTERS reference](https://learn.microsoft.com/en-us/dax/removefilters-function-dax)
