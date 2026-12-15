# Same title, different books. Two library tools and an agent that asks

## Problem

A fictional library lists three editions of «La casa del faro» in this order.

| ID | Author | Year | Features | Available |
|---|---|---|---|---|
| DEMO-B | Tomás Vidal | not stated | none | 0 |
| DEMO-A | Lucía Arnal | 2015 | none | 3 |
| DEMO-C | Lucía Arnal | 2023 | illustrated | 1 |

A student asks for «the Arnal novel». `lab.mjs` models two local tools and the agent that uses them.

- `searchByTitle({ title, author, year }, catalog)` takes a required title plus optional author and year. It returns `{ total, items, notice }` with candidates but never stock.
- `stockById(id, catalog)` accepts exactly one ID string and returns `{ id, found, available }` for that edition only.
- `decide(request, catalog)` is the agent boundary. It returns `answer`, `ask` or `report-none`, plus `calls`, the tool calls it made in order.

Everything is plain JavaScript. There is no real MCP server, no MCP SDK and no real ISBN. The `DEMO-*` values are dummy IDs playing the role a unique edition identifier would play.

## Predict before you run

1. An agent searches by title only and reports the first result. What number does the student get?
2. Another agent sums availability for every title match. What does it report, and why does that number look right for the wrong reason?
3. For «the Arnal novel», how many `stockById` calls should happen before the agent replies?

## Walkthrough

- Search never chooses. It returns every candidate with ID, author, year and features in catalog order, with `total` and an explicit `notice` when nothing matches or the list is cut at `PAGE_SIZE` (5).
- `decide` forwards author and year to the search and then filters locally by a feature such as `illustrated`.
- When exactly one candidate remains, it makes one stock call and answers. Arnal 2015 gives 3 and the illustrated edition gives 1.
- When several remain, it asks which, with one labelled option per edition, and `calls` is just `['search']`. This is the outcome for the Arnal request.
- It sums only when `authorTotal` is true, an author was given and every remaining candidate has that same author. The Arnal total is 3 + 1 = 4 and Vidal never enters the sum.
- With more matches than `PAGE_SIZE`, it asks the user to narrow instead of summing a partial page.

The prediction answers are 0, 4 and zero calls. Taking the first match returns Vidal's empty shelf. Summing every match also gives 4, but only because Vidal contributes 0, which is why the test `a total request without an author still asks` exists. The reversed-order test confirms that the decision does not depend on which edition happens to be listed first.

## Assignment

Add a test to `lab.test.mjs` that uses an extended catalog without changing `CATALOG`.

```js
const extended = [...CATALOG, {
  id: 'DEMO-D', title: 'La casa del faro', author: 'Lucía Arnal',
  year: 2023, features: [], available: 2,
}]
```

### Expected results

- `decide({ title: 'La casa del faro', author: 'Arnal', year: 2023 }, extended)` returns `action: 'ask'` with options `'DEMO-C | Lucía Arnal | 2023 | illustrated'` and `'DEMO-D | Lucía Arnal | 2023'`, and `calls` equal to `['search']`.
- Adding `authorTotal: true` to that request returns `ids: ['DEMO-C', 'DEMO-D']` and `available: 3`.
- `decide({ title: 'La casa del faro', author: 'Arnal', authorTotal: true }, extended)` returns `available: 6`.
- `decide({ title: 'La casa del faro', author: 'Arnal', year: 2023, feature: 'illustrated' }, extended)` still returns `available: 1`.

A year identified an edition only while it was unique. The ID always does.

## Expected output

Run `node --test lab.test.mjs` from this directory with Node.js 22 or later. All 9 tests pass and the summary reports 9 passing and 0 failing. The reporter layout varies with the Node version and the terminal, but the counts stay the same.

## Limitations

- This simulates tool contracts and is not an MCP implementation. No protocol messages, schemas, transport or model are involved, and `decide` is a fixed rule set rather than a language model.
- `DEMO-*` IDs are not ISBNs and carry no check digits.
- Publisher and total copies are left out because the case does not state them. Vidal's year is `null` for the same reason.
- Title matching is exact after trimming and lowercasing. Accents are not folded, so `Lucia` does not match `Lucía`.
- Author matching is a substring test, so `Autor 1` also matches `Autor 10`, `Autor 11` and `Autor 12`. One test shows this on purpose.
- Search returns one page of at most five candidates and offers no pagination.
- Stock is a static number with no loans, reservations or concurrent updates.

## Instrucciones en español

Ejercicio complementario sobre una biblioteca ficticia. No hay servidor MCP real, ni SDK, ni ISBN reales. Los identificadores `DEMO-*` son ficticios.

1. Lee `lab.mjs`. `searchByTitle` busca por título con autor y año opcionales y nunca devuelve existencias. `stockById` acepta un único ID. `decide` elige entre responder, preguntar o avisar de que no hay resultados.
2. Antes de ejecutar, responde las tres preguntas de la sección Predict before you run.
3. Ejecuta `node --test lab.test.mjs` desde esta carpeta con Node.js 22 o posterior. Deben pasar 9 pruebas y fallar 0.
4. Ante «la novela de Arnal» el agente pregunta qué edición quiere el alumno sin consultar existencias. Solo suma 4 ejemplares (3 de A y 1 de C) si se pide expresamente el total de la autora, y nunca cuenta a Vidal.
5. Tarea. Añade en una prueba nueva un catálogo ampliado con la edición ficticia `DEMO-D` (Lucía Arnal, 2023, sin ilustraciones, 2 disponibles). Con autor Arnal y año 2023 el agente debe preguntar entre DEMO-C y DEMO-D. Con total expreso obtiene 3, sin año obtiene 6 y con la característica `illustrated` obtiene 1.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/claude-mcp-tool-design/?utm_source=github&utm_medium=post71) · [Guía en español](https://certifiedfast.app/guias/claude-mcp-diseno-herramientas/?utm_source=github&utm_medium=post71)

[Technical reference](https://www.anthropic.com/engineering/writing-tools-for-agents)
