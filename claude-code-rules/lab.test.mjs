import { test } from 'node:test'
import assert from 'node:assert/strict'
import { ROOT, CALLS, HOOKS, LAYERS, PEOPLE, withRules, withHooks, splitCompound, matchRule, evaluate, afterRun, runCase, summarize } from './lab.mjs'

const bash = (command) => ({ id: 'custom', tool: 'Bash', input: { command } })
const file = (tool, file_path) => ({ id: 'custom', tool, input: { file_path } })
const call = (id) => CALLS.find((item) => item.id === id)
const layer = (permissions = {}, hooks = [], scope = 'project') => ({ scope, permissions, hooks })
const count = (allow, ask, deny) => ({ allow, ask, deny })
const pushAllowed = withRules(LAYERS.split, 'allow', ['Bash(git push *)'])
const guarded = withHooks(pushAllowed, [HOOKS.guardiaPush])

test('Bash rules match command text, wildcards and trailing star', () => {
  const commands = ['git push --force origin main', 'git push --force', 'git push origin main --force', 'git -C . push --force origin main']
  for (const rule of ['Bash(git push --force *)', 'Bash(git push --force:*)']) {
    assert.deepEqual(commands.map((command) => matchRule(rule, bash(command))), [true, true, false, false])
  }
  const middle = [...commands, 'git push --force-with-lease origin main']
  assert.deepEqual(middle.map((command) => matchRule('Bash(git push * --force)', bash(command))), [false, false, true, false, false])
  assert.equal(matchRule('Bash(npm run *)', call('c6')), true)
  assert.equal(matchRule('Bash(npm run *)', bash('npm install')), false)
  assert.deepEqual(['ls -la', 'ls', 'lsof'].map((command) => matchRule('Bash(ls *)', bash(command))), [true, true, false])
  assert.equal(matchRule('Bash(git * main)', bash('git push origin main')), true)
  assert.equal(matchRule('Bash(echo a.b)', bash('echo axb')), false)
  assert.equal(matchRule('Bash', bash('anything')), true)
  assert.deepEqual(splitCompound('npm run test && npm run migrate up'), ['npm run test', 'npm run migrate up'])
  assert.deepEqual(splitCompound('ls || pwd | cat; echo x & wc\ndiff'), ['ls', 'pwd', 'cat', 'echo x', 'wc', 'diff'])
})

test('path rules anchor at the project root', () => {
  assert.equal(matchRule('Read(./.env)', call('c1')), true)
  assert.equal(matchRule('Read(./.env.*)', call('c3')), true)
  assert.equal(matchRule('Read(./.env.*)', call('c1')), false)
  assert.equal(matchRule('Read(//**/.env)', call('c1')), true)
  assert.equal(matchRule('Read(//**/.env)', file('Read', '/work/otro/.env')), true)
  assert.equal(matchRule('Read(//**/.env)', file('Read', '/.env')), true)
  assert.equal(matchRule('Edit(./src/**)', call('c5')), true)
  assert.equal(matchRule('Edit(./src/**)', file('Edit', `${ROOT}/README.md`)), false)
  assert.equal(matchRule('Edit(./.env)', file('Write', `${ROOT}/.env`)), true)
  assert.equal(matchRule('Write(./.env)', file('Write', `${ROOT}/.env`)), false)
  assert.equal(matchRule('Read(./src)', file('Read', `${ROOT}/src/a/b`)), true)
  assert.equal(matchRule('Read(./src/*)', file('Read', `${ROOT}/src/a/b`)), true)
  assert.throws(() => matchRule('Read(.env)', call('c1')), /patrón no soportado/)
  assert.throws(() => matchRule('Bash(', call('c6')), /regla no válida/)
})

test('the case matrix gives the documented decisions', () => {
  const splitRows = [
    ['deny', 'rule-deny', 'Read(./.env)', []],
    ['deny', 'rule-deny', 'Read(./.env)', []],
    ['deny', 'rule-deny', 'Read(./.env.*)', []],
    ['allow', 'default-mode', null, []],
    ['allow', 'rule-allow', 'Edit(./src/**)', ['prettier']],
    ['allow', 'rule-allow', 'Bash(npm run *)', []],
    ['ask', 'rule-ask', 'Bash(npm run migrate *)', []],
    ['deny', 'rule-deny', 'Bash(git push --force *)', []],
    ['deny', 'rule-deny', 'Bash(git push -f *)', []],
    ['ask', 'default-mode', null, []],
    ['ask', 'rule-ask', 'Bash(npm run migrate *)', []],
    ['deny', 'rule-deny', 'Bash(git push * --force)', []],
  ]
  assert.deepEqual(runCase([LAYERS.split]).map(({ decision, source, rule, post }) => [decision, source, rule, post]), splitRows)
  const columns = {
    memoryOnly: [[LAYERS.memoryOnly], 'a p a a p p p p p p p p', count(3, 9, 0)],
    hooksOnly: [[LAYERS.hooksOnly], 'd d d a p p p p p p p p', count(1, 8, 3)],
    hooksOnlyFixed: [[LAYERS.hooksOnlyFixed], 'd d d a p p p d p p p d', count(1, 6, 5)],
    split: [[LAYERS.split], 'd d d a a a p d d p p d', count(3, 3, 6)],
    ana: [PEOPLE.ana, 'd d d a a a p d d p p d', count(3, 3, 6)],
    luis: [PEOPLE.luis, 'a p a a p p p p p p p p', count(3, 9, 0)],
    company: [[LAYERS.company, LAYERS.split], 'd d d a p p p d d p p d', count(1, 5, 6)],
    pushAllowed: [[pushAllowed], 'd d d a a a p d d a p d', count(4, 2, 6)],
    guarded: [[guarded], 'd d d a a a p d d a p d', count(4, 2, 6)],
  }
  const decisions = { a: 'allow', p: 'ask', d: 'deny' }
  for (const [name, [layers, expected, counts]] of Object.entries(columns)) {
    const rows = runCase(layers)
    assert.deepEqual(rows.map((row) => row.decision), expected.split(' ').map((item) => decisions[item]), name)
    assert.deepEqual(summarize(rows), counts, name)
  }
  const companyRows = runCase([LAYERS.company, LAYERS.split])
  assert.equal(companyRows[0].rule, 'Read(//**/.env)')
  assert.equal(companyRows[2].rule, 'Read(//**/.env.*)')
  assert.equal(companyRows[6].rule, 'Bash(npm run migrate *)')
  assert.equal(companyRows[10].rule, 'Bash(npm run migrate *)')
})

test('a norm written only in CLAUDE.md blocks nothing', () => {
  const rows = runCase([LAYERS.memoryOnly])
  assert.deepEqual(summarize(rows), count(3, 9, 0))
  assert.equal(rows[0].decision, 'allow')
  assert.equal(rows[2].decision, 'allow')
  assert.ok(rows.every((row) => row.source === 'default-mode' && row.rule === null))
  assert.deepEqual(rows, runCase([{ ...LAYERS.memoryOnly, memory: [] }]))
  assert.deepEqual(rows, runCase([{ ...LAYERS.memoryOnly, memory: ['Bloquea todo'] }]))
})

test('deny beats ask beats allow whatever the specificity', () => {
  const migration = layer({ allow: ['Bash(npm run migrate up)'], ask: ['Bash(npm run *)'] })
  assert.equal(evaluate([migration], call('c7')).decision, 'ask')
  const allow = ['Bash(git push --force origin main)']
  const deny = ['Bash(git push --force *)']
  assert.equal(evaluate([layer({ allow, deny })], call('c8')).decision, 'deny')
  assert.equal(evaluate([layer({ allow }, [], 'user'), layer({ deny })], call('c8')).decision, 'deny')
  assert.equal(evaluate([layer({ deny }, [], 'user'), layer({ allow })], call('c8')).decision, 'deny')
  assert.equal(evaluate([layer({ deny: ['Read'] })], file('Write', `${ROOT}/any`)).decision, 'deny')
})

test('compound commands: ask and deny match any part, allow needs every part', () => {
  assert.equal(evaluate([LAYERS.split], call('c11')).decision, 'ask')
  const layers = [layer({ allow: ['Bash(npm run *)'] })]
  assert.deepEqual([evaluate(layers, bash('npm run test && npm install')).decision, evaluate(layers, bash('npm run test && npm install')).source], ['ask', 'default-mode'])
  assert.equal(evaluate(layers, bash('ls && npm run test')).decision, 'allow')
  assert.equal(evaluate(layers, bash('ls && npm run test')).rule, 'solo lectura')
  assert.equal(evaluate([layer({ deny: ['Bash(npm install)'] })], bash('ls && npm install')).decision, 'deny')
  assert.equal(evaluate(layers, bash(' && ')).decision, 'ask')
})

test('a PreToolUse hook blocks only with exit 2', () => {
  const result = evaluate([LAYERS.hooksOnly], call('c8'))
  assert.equal(result.decision, 'ask')
  assert.equal(result.source, 'default-mode')
  assert.deepEqual(result.notes, ['no-force-push salió con 1: error no bloqueante'])
  assert.equal(evaluate([LAYERS.hooksOnlyFixed], call('c8')).source, 'hook-exit-2')
  assert.equal(evaluate([LAYERS.hooksOnlyFixed], call('c9')).decision, 'ask')
  assert.equal(evaluate([LAYERS.hooksOnlyFixed], call('c12')).rule, 'no-force-push')
  const allowed = withRules(LAYERS.hooksOnlyFixed, 'allow', ['Bash(git push *)'])
  assert.equal(evaluate([allowed], call('c12')).decision, 'deny')
  for (const id of ['c1', 'c2', 'c3']) assert.equal(evaluate([LAYERS.hooksOnly], call(id)).rule, 'bloquear-env')
  for (const id of ['c7', 'c11']) assert.equal(evaluate([LAYERS.hooksOnly], call(id)).rule, 'confirmar-migraciones')
})

test('a hook that says allow cannot skip a deny or an ask rule', () => {
  const hook = (decision) => ({ event: 'PreToolUse', matcher: '*', name: decision, run: () => ({ exit: 0, decision }) })
  const allowAll = hook('allow')
  const layers = [withHooks(LAYERS.split, [allowAll])]
  assert.equal(evaluate(layers, call('c1')).decision, 'deny')
  assert.equal(evaluate(layers, call('c7')).decision, 'ask')
  assert.deepEqual([evaluate(layers, call('c10')).decision, evaluate(layers, call('c10')).source], ['allow', 'hook'])
  assert.equal(evaluate([layer({}, [allowAll, hook('ask'), hook('deny')])], call('c10')).decision, 'deny')
  assert.equal(evaluate([layer({}, [allowAll, hook('ask')])], call('c10')).decision, 'ask')
})

test('a PostToolUse hook cannot change the decision', () => {
  const rows = runCase([LAYERS.split])
  assert.deepEqual(rows[4].post, ['prettier'])
  assert.deepEqual(rows[1].post, [])
  const broken = { event: 'PostToolUse', matcher: 'Edit', name: 'broken', run: () => ({ exit: 2, stderr: 'formato roto' }) }
  const layers = [withHooks(LAYERS.split, [broken])]
  assert.equal(evaluate(layers, call('c5')).decision, 'allow')
  assert.deepEqual(afterRun(layers, call('c5'))[1], { name: 'broken', exit: 2, feedback: 'formato roto' })
  assert.deepEqual(runCase([LAYERS.hooksOnly], [call('c5')])[0].post, [])
  assert.deepEqual(runCase([LAYERS.hooksOnly], [call('c5')], { approveAsk: true })[0].post, ['prettier'])
})

test('scope decides who is protected', () => {
  assert.deepEqual(summarize(runCase(PEOPLE.ana)), count(3, 3, 6))
  assert.deepEqual(summarize(runCase(PEOPLE.luis)), count(3, 9, 0))
  assert.deepEqual(runCase(PEOPLE.luis), runCase([LAYERS.memoryOnly]))
  assert.deepEqual(summarize(runCase(PEOPLE.luisEmpresa)), count(1, 5, 6))
  assert.equal(evaluate([...PEOPLE.luisEmpresa, layer({ allow: ['Read(./.env)'] }, [], 'local')], call('c1')).decision, 'deny')
  assert.equal(evaluate([{ ...LAYERS.company, options: {} }, LAYERS.split], call('c5')).decision, 'allow')
  const managedHooks = { ...LAYERS.company, options: { allowManagedHooksOnly: true } }
  assert.deepEqual(afterRun([managedHooks, LAYERS.split], call('c5')), [])
  assert.equal(afterRun([LAYERS.split], call('c5'))[0].name, 'prettier')
})

test('allow rules in the project file wait for workspace trust', () => {
  const untrusted = (id) => evaluate([LAYERS.split], call(id), { trusted: false })
  assert.equal(untrusted('c5').decision, 'ask')
  assert.equal(untrusted('c6').decision, 'ask')
  assert.equal(untrusted('c1').decision, 'deny')
  assert.equal(untrusted('c7').source, 'rule-ask')
  assert.deepEqual(summarize(runCase([LAYERS.split], CALLS, { trusted: false })), count(1, 5, 6))
  assert.equal(evaluate([LAYERS.split], call('c5')).decision, 'allow')
  assert.equal(evaluate([LAYERS.split], call('c6'), { trusted: true }).decision, 'allow')
  assert.equal(evaluate([layer({ allow: ['Edit(./src/**)'] }, [], 'local')], call('c5'), { trusted: false }).decision, 'allow')
})

test('a pattern rule can leave a gap that a hook closes', () => {
  assert.deepEqual(['c8', 'c9', 'c10', 'c12'].map((id) => evaluate([pushAllowed], call(id)).decision), ['deny', 'deny', 'allow', 'deny'])
  const lease = bash('git push --force-with-lease origin main')
  assert.deepEqual([evaluate([LAYERS.split], lease).decision, evaluate([LAYERS.split], lease).source], ['ask', 'default-mode'])
  const open = evaluate([pushAllowed], lease)
  assert.deepEqual([open.decision, open.source, open.rule], ['allow', 'rule-allow', 'Bash(git push *)'])
  const closed = evaluate([guarded], lease)
  assert.deepEqual([closed.decision, closed.source, closed.rule], ['deny', 'hook-exit-2', 'guardia-push'])
  assert.equal(evaluate([guarded], call('c10')).decision, 'allow')
  assert.equal(evaluate([guarded], bash('git -C . push --force origin main')).decision, 'ask')
  assert.deepEqual(summarize(runCase([guarded])), count(4, 2, 6))
  assert.deepEqual(LAYERS.split.permissions.allow, ['Edit(./src/**)', 'Bash(npm run *)'])
  assert.deepEqual(LAYERS.split.hooks, [HOOKS.prettier])
})
