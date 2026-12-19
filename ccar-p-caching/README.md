# Cache, batches, or both?

A small Node.js lab about choosing between prompt caching, batches, or both for a fictional bulk job.

## Problem

Nubalia Seguros, a fictional insurer, must reclassify 10,000 claim files. Every request starts with the same 50,000 tokens of instructions and general conditions, then adds 1,500 changing tokens and gets a 400-token answer. The job can wait 48 hours. Which plan is cheapest: nothing, prompt caching, the Message Batches API, or both?

The lab uses multipliers published in the Claude documentation and an **example** base price of 5 USD per million input tokens and 25 USD per million output tokens. These are not a tariff; check official pricing before preparing a real budget.

## Run it

Requires Node.js 22 or later. No dependencies, account, API key or network access are needed. From this directory run:

```
node lab.mjs
node --test
```

The first command prints the comparison; the second runs 12 tests.

## Predict before running

1. What share of the unoptimized cost is the shared prefix: roughly a third, half, or nine tenths?
2. Which is cheaper on its own here, caching or batches?
3. With a 96% cache hit rate in batches, caching plus batches wins. Below which hit rate does caching alone win again?
4. If every request carried a different document, with nothing to share, would caching still help?

## Walkthrough

1. The shared prefix is 50,000 × 10,000 = 500 million input tokens. At the example price of 5 USD per million, that is 2,500 USD before optimizing. The changing input and output add 75 and 100 USD respectively.
2. A 5-minute cache write costs 1.25 times the input price; a 1-hour write costs twice the input price. A cache read costs 0.1 times the input price in this example. The sequential run writes once, then reads the same prefix 9,999 times as each request refreshes the entry before it expires. This ideal count assumes the other requests are sent after the first response has started, because a cache entry is available only then.
3. Batches halve all input and output charges, including cache writes and reads. Cache hits during batches are best effort, not guaranteed: the model uses a pilot's hit rate and rounds the number of hits down. Here 96% of the 9,999 non-opening requests gives 9,599 hits. There is no separate pre-warming request: the first request writes the prefix and every miss writes again, 401 writes in total.
4. If the prefix is smaller than `minCacheable`, caching is ineffective and the corresponding plan costs the same as its non-cache counterpart. The minimum and read multiplier depend on the model.
5. A batch may take up to 24 hours, so batch plans are allowed only when the business deadline is at least 24 hours. The cheapest allowed plan wins; ties follow the printed plan order. Costs are compared using exact integer arithmetic after the read multiplier is rounded to thousandths.

### Answers to the predictions

1. About nine tenths: 2,500.00 of 2,675.00 USD, or 93.5%.
2. Caching: 425.29 USD against 1,337.50 USD for batches. A cache read costs 0.1 times the input price, a larger discount than the 50% batch discount, and the prefix accounts for nearly all the cost.
3. Below 92%: it is the first whole percentage at which the combination wins, and the exact break-even is 91.05% of the 9,999 non-opening requests (about 9,104 reads). At 91% the combination costs 426.49 USD, above caching alone at 425.29 USD; at 92% it costs 402.74 USD. Against batches alone, the combination already wins from 53%.
4. No: caching adds cost. With nothing shared, every request pays a cache write: 3,300.00 USD against 2,675.00 USD without optimization, or 23.36% more. Batches alone win at 1,337.50 USD.

## Assignment

Set `readMultiplier` in `CASE` to `0.05`, which the documentation lists for some models. Use `breakEvenHitPercent` to find the smallest batch hit rate at which caching plus batches is strictly cheaper than batches alone, and then than caching alone. Compare the two totals at a 96% batch hit rate.

Expected result: 52% against batches alone and 94% against caching alone. At 96%, caching costs 300.30 USD and caching plus batches costs 247.74 USD.

## Expected output

```
CCAR-P caching lab | example prices, not a real tariff: input 5 USD/MTok, output 25 USD/MTok
Case: 10,000 requests | prefix 50,000 tokens | variable part 1,500 | output 400 | deadline 48 h | batch hit rate 96%

plan          allowed   writes    hits   prefix USD   variable input USD   output USD   total USD
none          yes            0       0     2,500.00                75.00       100.00    2,675.00
cache         yes            1   9,999       250.29                75.00       100.00      425.29
batch         yes            0       0     1,250.00                37.50        50.00    1,337.50
cache+batch   yes          401   9,599       220.24                37.50        50.00      307.74

Recommended: cache+batch (307.74 USD)
```

## Limitations

- The base price and multipliers are examples. Check official pricing and prompt-caching documentation for your model: read multipliers and minimum cacheable sizes vary.
- The batch hit rate is one number measured in a pilot. Actual batch hit rates vary; the documentation cites 30% to 98%.
- The sequential plan assumes constant spacing between requests sharing a prefix and ignores rate limits, retries and cache evictions. It also ignores the time needed to send the requests: at one request per second, 10,000 requests take 2 h 46 min 40 s, so a 2-hour deadline needs the requests sent in parallel once the first response has started.
- There is no tokenizer: token counts are inputs and real counts depend on the model.
- Batch request and size limits, 29-day result retention and batch expiration are not modelled.
- Only the listed plans are compared. Extended features, such as a shorter prefix for some requests, are outside the lab.

## Instrucciones en español

Este laboratorio compara cuatro planes para un trabajo masivo con un prefijo común: sin optimizar, caché, lotes y ambos. Necesita Node.js 22 o superior; no usa dependencias, cuenta, red ni clave de API. Desde esta carpeta ejecuta `node lab.mjs` y `node --test`.

Antes de ejecutar, responde las cuatro preguntas de predicción y contrasta después tus respuestas con el informe. Para la tarea, cambia `readMultiplier` a `0.05` y usa `breakEvenHitPercent`: los umbrales esperados son 52 % frente a lotes y 94 % frente a caché. Los precios son **de ejemplo**: estos importes sirven para entender la decisión, no para presupuestar.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/claude-prompt-caching-vs-batch-api/?utm_source=github&utm_medium=post116) · [Guía en español](https://certifiedfast.app/guias/claude-cache-de-prompts-o-lotes/?utm_source=github&utm_medium=post116)
