import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createLab, createStorageAccount } from './lab.mjs'

const conEtiqueta = { principal: 'usuario-demo', name: 'stlabdemo01', tags: { entorno: 'lab' } }
const sinEtiqueta = { principal: 'usuario-demo', name: 'stlabdemo01', tags: {} }

test('Reader con etiqueta recibe AuthorizationFailed', () => {
  const lab = createLab('Reader')
  const result = createStorageAccount(lab, conEtiqueta)
  assert.equal(result.code, 'AuthorizationFailed')
  assert.equal(result.status, 403)
  assert.deepEqual(result.trace, ['rbac-denegado'])
  assert.equal(lab.resources.length, 0)
})

test('Reader sin etiqueta falla antes en el control de rol', () => {
  const result = createStorageAccount(createLab('Reader'), sinEtiqueta)
  assert.equal(result.code, 'AuthorizationFailed')
  assert.deepEqual(result.trace, ['rbac-denegado'])
})

test('Contributor con etiqueta pasa ambos controles', () => {
  const lab = createLab('Contributor')
  const result = createStorageAccount(lab, conEtiqueta)
  assert.equal(result.ok, true)
  assert.equal(result.status, 201)
  assert.deepEqual(result.trace, ['rbac-permitido', 'directiva-cumplida'])
  assert.deepEqual(lab.resources, [
    { type: 'Microsoft.Storage/storageAccounts', name: 'stlabdemo01', resourceGroup: 'rg-lab', tags: { entorno: 'lab' } }
  ])
})

test('Contributor sin etiqueta recibe RequestDisallowedByPolicy', () => {
  const lab = createLab('Contributor')
  const result = createStorageAccount(lab, sinEtiqueta)
  assert.equal(result.code, 'RequestDisallowedByPolicy')
  assert.equal(result.status, 403)
  assert.equal(result.policy, 'exigir-entorno-lab')
  assert.deepEqual(result.trace, ['rbac-permitido', 'directiva-denegada'])
  assert.equal(lab.resources.length, 0)
})

test('Contributor con entorno=prod también se deniega', () => {
  const result = createStorageAccount(createLab('Contributor'), { ...conEtiqueta, tags: { entorno: 'prod' } })
  assert.equal(result.code, 'RequestDisallowedByPolicy')
})

test('solo se admite Reader o Contributor', () => {
  assert.throws(() => createLab('Owner'), /Rol no admitido Owner/)
})
