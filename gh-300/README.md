# gh-300 Reto de regresión

## English summary
Regression challenge. `total.mjs` bills each line once and ignores `qty` on purpose. The shared contract in `contract.mjs` exposes the bug with one failing test. A fixed version lives in `solution/` and passes the same contract.

### Debug a shopping cart with Copilot

From the `gh-300` directory with Node.js 22 or newer, run `node --test total.test.mjs`.

The starter has one deliberate failure. For two items at 350 cents each and one at 150, the correct total is 850. Find the missing multiplication. Run `node --test solution/total.test.mjs` to check the reference implementation.

[Study guide in English](https://certifiedfast.app/guias/en/gh-300-github-copilot-lab/?utm_source=github&utm_medium=post02)

## Practice · Práctica

[Cómo preparar GH-300 con GitHub Copilot y una prueba que falla](https://certifiedfast.app/guias/gh-300-github-copilot/?utm_source=github&utm_medium=post02)

[Practice GitHub Copilot in English](https://certifiedfast.app/examen/gh-300/en/?utm_source=github&utm_medium=post02) · [Practicar en español](https://certifiedfast.app/examen/gh-300/?utm_source=github&utm_medium=post02)

## Comandos
Ejecutar desde la carpeta `gh-300`.

```
node --test total.test.mjs
node --test solution/total.test.mjs
```

## Archivos
- `total.mjs` contiene el enunciado con el defecto intencionado.
- `contract.mjs` define los casos compartidos.
- `total.test.mjs` aplica el contrato al enunciado.
- `COPILOT.md` contiene instrucciones de contexto para Copilot.
- `PISTAS.md` contiene pistas sin código.
- `solution/` contiene la versión corregida y su prueba.

## Contrato
- `totalCents(lines)` recibe un array de líneas `{ priceCents, qty }` y devuelve el total en céntimos.
- Las entradas válidas usan enteros positivos en `priceCents` y `qty`.
- El total es la suma de `priceCents * qty` de cada línea.
- Un array vacío devuelve `0`.
- Ambos ficheros de prueba usan los mismos casos de `contract.mjs`.

## Procedimiento
1. Ejecutar `node --test total.test.mjs` y leer el fallo.
2. Adjuntar `COPILOT.md` como contexto en el chat de Copilot.
3. Consultar `PISTAS.md` de una en una antes de abrir `solution/`.
4. Corregir una copia local de `total.mjs` sin modificar `contract.mjs`.
5. Comparar con `solution/total.mjs` y ejecutar su prueba.

El enunciado conserva el defecto a propósito y el arreglo no se sube a `total.mjs`.

## Resultado esperado
- `node --test total.test.mjs` informa 3 pruebas, 2 superadas y 1 fallida, con código de salida 1.
- La prueba fallida compara 500 con 850 céntimos.
- `node --test solution/total.test.mjs` informa 3 pruebas superadas y código de salida 0.
