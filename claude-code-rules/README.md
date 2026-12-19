# Where does each team rule belong in Claude Code

A small Node.js lab about placing team rules in memory, permission rules and hooks.

## Problem

The fictional team Taller Norte works on the `tienda-api` repository and has five rules:

1. Use Spanish domain names and pure functions in `src/dominio`, with a Vitest test alongside each one.
2. Do not read or edit `.env` files.
3. Run Prettier after each edit.
4. Prevent forced Git pushes.
5. Ask for confirmation before running migrations.

`CLAUDE.md` provides guidance: Claude Code treats it as context, not enforced configuration. Claude Code, rather than the model, applies permission rules. Hooks run code at fixed points in the tool lifecycle. Put each rule in the mechanism suited to whether it must always be enforced, should ask permission or merely guides the work.

## Run it

Requires Node.js 22 or later. From this directory run:

```sh
node --test lab.test.mjs
node lab.mjs
```

The first command runs the tests; the second prints the case tables. No dependencies, network, account or API key are required.

## Predict before running

1. In `memoryOnly`, all five rules are written in `CLAUDE.md`. What happens to c1, reading `.env`, and how many of the 12 calls are denied?
2. In `split`, c7 `npm run migrate up` matches both `Bash(npm run *)` allow and `Bash(npm run migrate *)` ask. What happens to c7 and to c11, `npm run test && npm run migrate up`?
3. In `hooksOnly`, `no-force-push` exits 1. What happens to c8, `git push --force origin main`, and what is in `notes`? What if the hook exits 2?
4. Add `Bash(git push *)` to `split` allow rules. What happens to c10 and to c12, `git push origin main --force`? And to `git push --force-with-lease origin main`, which is not one of the twelve calls? What changes if `guardiaPush` is added as well?

## Walkthrough

- `splitCompound(command)` splits the simplified Bash text at `&&`, `||`, `|`, `;`, `&` and newlines.
- `matchRule(rule, call)` checks the tool and the command or path pattern, including wildcards and anchored paths.
- `evaluate(layers, call, options)` runs effective pre-hooks, then deny, ask and allow rules, then default mode. It returns the decision, source, rule, reason and notes. Read denies also block edits and writes on that path.
- `afterRun(layers, call, options)` simulates matching post-hooks and reports feedback; it cannot change an already made decision.
- `runCase(layers, calls, options)` evaluates calls and records post-hooks only for executed calls. `approveAsk` simulates approval.
- `summarize(rows)` counts allow, ask and deny decisions.

Layers represent managed, user, project and local configuration. Memory never enforces a decision. Permission lists normally combine, but managed options can restrict the effective permission rules or hooks to managed layers. In an untrusted workspace, project allow rules wait for trust; deny and ask still apply. `PEOPLE` selects the layers seen by each fictional person.

| Call | memoryOnly | hooksOnly | split | company* |
|---|---|---|---|---|
| c1 | allow | deny | deny | deny |
| c2 | ask | deny | deny | deny |
| c3 | allow | deny | deny | deny |
| c4 | allow | allow | allow | allow |
| c5 | ask | ask | allow | ask |
| c6 | ask | ask | allow | ask |
| c7 | ask | ask | ask | ask |
| c8 | ask | ask | deny | deny |
| c9 | ask | ask | deny | deny |
| c10 | ask | ask | ask | ask |
| c11 | ask | ask | ask | ask |
| c12 | ask | ask | deny | deny |
| **allow/ask/deny** | **3/9/0** | **1/8/3** | **3/3/6** | **1/5/6** |

*Company combines managed settings and `split`, but `allowManagedPermissionRulesOnly` excludes project permission rules. The project post-hook still applies because hooks are controlled separately.

### Answers to the predictions

1. c1 is `allow`; no calls are denied. Reading within the working directory is allowed in default mode and memory cannot change that. The totals are 3 allow, 9 ask and 0 deny.
2. Both c7 and c11 are `ask`. Deny comes before ask and ask before allow, regardless of specificity. In c11 one matching subcommand is enough for ask.
3. c8 is `ask` from default mode; `notes` is `['no-force-push salió con 1: error no bloqueante']`. Exit 2 instead gives `deny` from `hook-exit-2`. In Claude Code a `PreToolUse` hook also blocks with a JSON `deny` decision, and exit 1 blocks only if the hook sets `onFailure: "block"` (v2.1.295 or later); the lab's hooks have no such field.
4. c10 is `allow` and c12 stays `deny`, because the rule `Bash(git push * --force)` still matches it: `*` can sit in the middle of a pattern. `git push --force-with-lease origin main` becomes `allow`, since no deny rule matches it. With `guardiaPush` it becomes `deny` from `hook-exit-2`, c10 remains `allow` and `git -C . push --force origin main` still only asks.

## Assignment

Add a sixth rule: no deletion with `rm`.

1. Use `withRules` to add `Bash(rm *)` to the `split` deny rules. `rm -rf build/` is `deny` from `rule-deny`; `/bin/rm -rf build/` and `bash -c 'rm -rf build/'` remain `ask` from `default-mode`. A Bash rule matches command text, not the program.
2. Write a `PreToolUse` hook named `sin-rm`, with matcher `Bash`. Exit 2 when the first word of any subcommand, stripped of its path with `.split('/').pop()`, is `rm`. Add it with `withHooks`. `/bin/rm -rf build/` becomes `deny`, source `hook-exit-2`, rule `sin-rm`. `bash -c 'rm -rf build/'` remains `ask`: the hook cannot see inside `bash -c` either. The product documentation points to sandboxing for that case; this lab does not model it.
3. Add three tests for the rule, hook and remaining wrapper gap. All 12 existing tests and all three new tests should pass: 15 in total.

## Expected output

All 12 tests pass. The final summary reports 12 tests, 12 passing and 0 failing. Durations vary between runs.

## Limitations

- This is an educational model, not Claude Code. It calls no model, executes no commands, reads no files and launches no real hooks. Hooks are JavaScript functions returning simulated exit, stderr and decision data.
- Only default mode is modeled, not `acceptEdits`, `plan`, `auto`, `dontAsk` or `bypassPermissions`.
- Only `Read`, `Edit`, `Write` and `Bash` are modeled, not `Glob`, `Grep`, `WebFetch`, `Agent`, MCP tools or PowerShell.
- Bash matching does not unwrap `timeout`, `nice` or variable assignments, or parse subshells, substitutions or redirects. Its read-only list is reduced; the product recognizes more, including read-only Git forms. Rules match the text Claude writes, not a security boundary: `git push --force-with-lease origin main`, `git -C . push --force` and `bash -c '…'` can evade a pattern. c12 is denied only because of the extra rule `Bash(git push * --force)`. The lab demonstrates the gap with the first of those commands, which is not one of the twelve calls, and in the assignment.
- Path matching supports a minimal `./`, `//`, `*`, `**` grammar, not `~/`, single-slash anchored patterns, `!` negation or unanchored basename matching. It does not follow symlinks or normalize Windows paths.
- A Read deny blocks Edit and Write on the same path (Write needs Claude Code v2.1.228 or later; NotebookEdit is not covered). The lab does not model best-effort coverage for `Grep`, `Glob` and `@` mentions, or scripts opening files independently. An OS boundary needs a sandbox, which is not modeled here.
- Hooks omit `if` filters, timeouts, `onFailure`, `updatedInput`, async hooks and HTTP, prompt and agent hooks. A real `PostToolUse` matcher `Edit|Write` does not fire when Bash rewrites a file either; the lab matches the tool name only.
- The four scopes are `managed`, `user`, `project` and `local`. The lab omits single-value precedence, `--settings`, `managed-settings.d`, MDM delivery and managed `CLAUDE.md`. Trust affects only project allow rules.
- All team, repository and person data are fictional.

## Instrucciones en español

Ejercicio para Node.js 22 o superior. Ejecuta `node --test lab.test.mjs` desde este directorio.

1. Responde las cuatro predicciones antes de ejecutar.
2. Lee `lab.mjs`: `matchRule` decide si una regla casa y `evaluate` aplica hooks, reglas y modo por defecto en ese orden.
3. Comprueba con `memoryOnly` que una norma solo escrita en `CLAUDE.md` no bloquea nada.
4. Tarea: añade la sexta norma, `rm`, con su regla y su hook.
5. Resultado esperado: las 12 pruebas pasan y las tres nuevas también.

Limitaciones: es un modelo didáctico, no una réplica de Claude Code.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/claude-code-claude-md-hooks-permissions/?utm_source=github&utm_medium=post118) · [Guía en español](https://certifiedfast.app/guias/claude-code-claude-md-hooks-permisos/?utm_source=github&utm_medium=post118)

[Technical reference](https://code.claude.com/docs/en/permissions) · [Hooks](https://code.claude.com/docs/en/hooks) · [Memory](https://code.claude.com/docs/en/memory) · [Settings](https://code.claude.com/docs/en/settings)
