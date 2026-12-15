# gh-300 Solución

## English summary
Fixed `totalCents` that multiplies price by quantity. It passes the same shared contract used by the challenge.

## Comandos
Ejecutar desde la carpeta `gh-300/solution`.

```
node --test total.test.mjs
```

## Contrato
Mismo contrato que `../contract.mjs`. El total es la suma de `priceCents * qty` y un array vacío devuelve `0`.

## Procedimiento
1. Comparar este `total.mjs` con el del enunciado.
2. Ejecutar la prueba y comprobar que los tres casos pasan.

## Resultado esperado
3 pruebas superadas, 0 fallidas y código de salida 0. El caso de 350 por 2 más 150 por 1 devuelve 850 céntimos.
