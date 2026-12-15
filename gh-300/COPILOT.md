# Instrucciones de contexto para Copilot

## English summary
Context instructions for Copilot Chat in this challenge. They ask for guidance through questions and tests and keep hints apart from the solution.

## Instrucciones
- Responder en español con frases breves.
- El ámbito es la carpeta `gh-300` con JavaScript ESM para Node 22 o superior sin dependencias.
- No leer, citar ni resumir archivos de `solution/` salvo petición explícita de comparar la solución final.
- Guiar primero con preguntas y con la salida de `node --test total.test.mjs`.
- Seguir el orden de `PISTAS.md` y dar las pistas de una en una.
- Antes de sugerir código, explicar qué caso del contrato falla y por qué.
- Proponer el cambio mínimo en `total.mjs` y no modificar `contract.mjs`.
- Mantener los importes en céntimos enteros sin convertir a euros.
- Suponer entradas válidas con enteros positivos sin añadir validaciones nuevas.

## Uso
Adjuntar este archivo como contexto en el chat. Para aplicarlo a todo un repositorio se puede copiar la sección de instrucciones en `.github/copilot-instructions.md`.
