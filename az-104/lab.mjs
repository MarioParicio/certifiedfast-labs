// Modelo local y simplificado de Azure Resource Manager.
export const STORAGE_WRITE = 'Microsoft.Storage/storageAccounts/write'

const ROLE_ACTIONS = {
  Reader: ['*/read'],
  Contributor: ['*']
}

export function createLab(role) {
  if (!Object.hasOwn(ROLE_ACTIONS, role)) {
    throw new Error(`Rol no admitido ${role}`)
  }
  return {
    resourceGroup: 'rg-lab',
    assignment: { principal: 'usuario-demo', role, scope: 'rg-lab' },
    policy: { name: 'exigir-entorno-lab', effect: 'deny', tagName: 'entorno', tagValue: 'lab' },
    resources: []
  }
}

function allows(role, action) {
  return ROLE_ACTIONS[role].some(
    (pattern) => pattern === '*' || (pattern === '*/read' && action.endsWith('/read'))
  )
}

export function createStorageAccount(lab, { principal, name, tags = {} }) {
  const trace = []
  const { assignment, policy } = lab

  const authorized = principal === assignment.principal && allows(assignment.role, STORAGE_WRITE)
  trace.push(authorized ? 'rbac-permitido' : 'rbac-denegado')
  if (!authorized) {
    return { ok: false, status: 403, code: 'AuthorizationFailed', trace }
  }

  const compliant = tags[policy.tagName] === policy.tagValue
  trace.push(compliant ? 'directiva-cumplida' : 'directiva-denegada')
  if (!compliant) {
    return { ok: false, status: 403, code: 'RequestDisallowedByPolicy', policy: policy.name, trace }
  }

  const resource = {
    type: 'Microsoft.Storage/storageAccounts',
    name,
    resourceGroup: lab.resourceGroup,
    tags: { ...tags }
  }
  lab.resources.push(resource)
  return { ok: true, status: 201, resource, trace }
}
