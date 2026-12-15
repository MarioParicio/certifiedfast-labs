# Choosing a classification threshold by error cost

## Problem

A toy classifier scores 1000 held-out parts, and 80 of them are defective. A part is flagged as defective when its score is greater than or equal to the threshold. Missing a defective part costs 40 units and reviewing a good part costs 5. Which of the cutoffs 0.3 and 0.6 has the lower total error cost on this set, and when does the answer flip if reviewing a good part becomes more expensive?

## Row schema

Each element of the exported `rows` array is a frozen object `{ score, label }`.

- `score` is a number in [0, 1]
- `label` is 1 for a defective part (the positive class) and 0 for a good part

`rows` is expanded from ten score bands, so many rows share a score. Four bands sit exactly on a cutoff, which makes the `>=` rule observable.

## API

`evaluate(rows, threshold, fpCost = 5, fnCost = 40)` returns `{ tp, fp, fn, tn, precision, recall, accuracy, cost }` with `cost = fp * fpCost + fn * fnCost`.

- `precision` is `null` when nothing is flagged
- `recall` is `null` when the set has no actual positives
- `accuracy` is `null` for an empty set
- a non-finite threshold or a negative or non-finite cost throws `RangeError`
- a row without a score in [0, 1] or a label of 0 or 1 throws `TypeError`

## Predict first

Before running anything, write down your answers to these questions.

1. Which cutoff has higher accuracy, and which has lower cost with the default costs?
2. Keeping the false negative cost at 40, from which false positive cost does 0.6 become the cheaper cutoff?

## Walkthrough

At cutoff 0.3 every band from 0.3 upward is flagged. That gives 50 + 10 + 4 + 8 = 72 defective parts and 10 + 5 + 20 + 13 = 48 good ones. At 0.6 only the bands at 0.6, 0.7 and 0.9 are flagged, giving 60 defective and 15 good.

| Count or metric | Cutoff 0.3 | Cutoff 0.6 |
|---|---|---|
| TP, FP, FN, TN | 72, 48, 8, 872 | 60, 15, 20, 905 |
| Precision TP/(TP+FP) | 72/120 = 0.60 | 60/75 = 0.80 |
| Recall TP/(TP+FN) | 72/80 = 0.90 | 60/80 = 0.75 |
| Accuracy (TP+TN)/1000 | 0.944 | 0.965 |
| Cost FP×5 + FN×40 | 240 + 320 = 560 | 75 + 800 = 875 |

The lower cutoff wins on cost even though 0.6 has higher accuracy and higher precision. Accuracy weights every error equally, while here a missed defect costs eight times as much as a needless review.

Writing the totals as `48·c_fp + 8·c_fn` and `15·c_fp + 20·c_fn` shows that 0.6 is cheaper exactly when `33·c_fp > 12·c_fn`, which means the ratio c_fp/c_fn exceeds 12/33 ≈ 0.364. With `c_fn = 40` the break-even false positive cost is about 14.55. A cost of 14 still favors 0.3 (992 vs 1010) and 15 reverses the ranking (1040 vs 1025). With a false positive cost of 10 and a false negative cost of 5 the totals are 520 and 250.

The equality rule matters. Rows scored exactly 0.6 are flagged at cutoff 0.6. Moving the cutoff to 0.61 loses 10 true positives and 5 false positives, leaving 50 and 10 with a cost of 1250.

## Run

```
node --test lab.test.mjs
```

## Expected output

All ten tests pass. The final summary reports 10 tests, 10 passed and 0 failed. The exact layout depends on the Node.js version and the active reporter.

## Assignment

In `lab.mjs`, change the band `[0.6, 0, 5]` to `[0.59, 0, 5]` so the five good parts on the high cutoff fall just below it. Predict the new counts and the new break-even cost before running the tests.

### Expected result of the assignment

Cutoff 0.3 is unchanged with cost 560. Cutoff 0.6 becomes TP 60, FP 10, FN 20, TN 910, with precision 60/70 ≈ 0.857, accuracy 0.97 and cost 850. The break-even condition becomes `38·c_fp > 12·c_fn`, so with `c_fn = 40` the reversal now happens at a false positive cost of 13 (944 vs 930) while 12 still favors 0.3 (896 vs 920). Several tests pin the original 0.6 numbers and will fail until you update their expected values to match your predictions.

## Limitations

- The data are synthetic and grouped into ten score bands, so they illustrate counting rather than real model behavior.
- Each error type has one fixed cost. Real costs often vary from case to case.
- Only two cutoffs are compared on a single held-out set. Choosing a threshold and reporting its cost on the same rows is optimistic, and the sampling noise of a set this size is not quantified.
- Precision, cost and the best cutoff depend on the 8 percent defect rate. If prevalence changes, all of them must be recomputed.
- This is a toy comparison for learning, not deployment advice.

## Instrucciones en español

Ejecuta `node --test lab.test.mjs` desde la carpeta del ejercicio con Node.js 22 o posterior. Cada fila es `{ score, label }`, con `score` entre 0 y 1 y `label` igual a 1 si la pieza es defectuosa. Una pieza se marca como defectuosa si su puntuación es mayor o igual que el umbral. Antes de ejecutar, predice qué umbral cuesta menos con FP = 5 y FN = 40 y desde qué coste de FP gana 0,6. Con los costes por defecto, 0,3 cuesta 560 y 0,6 cuesta 875, aunque 0,6 tiene más exactitud y precisión. Con FP = 15 el orden se invierte (1040 frente a 1025). Como tarea, cambia la banda `[0.6, 0, 5]` por `[0.59, 0, 5]`, comprueba que 0,6 pasa a costar 850 y que la inversión ya ocurre con FP = 13, y actualiza los valores esperados de las pruebas afectadas. Es una comparación didáctica con datos sintéticos, no una recomendación para producción.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/ai-300-precision-vs-recall/?utm_source=github&utm_medium=post65) · [Guía en español](https://certifiedfast.app/guias/ai-300-precision-recall/?utm_source=github&utm_medium=post65)

[Technical reference](https://learn.microsoft.com/en-us/azure/machine-learning/how-to-understand-automated-ml)
