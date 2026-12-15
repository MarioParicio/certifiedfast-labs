# az-104 Cuenta de almacenamiento con RBAC y directiva

## English summary
Local model of a storage account creation in one resource group. It has one role assignment, Reader or Contributor, and one deny policy that requires the tag `entorno=lab`. The role check runs before the policy check, in this simplified model. No cloud access or credentials are used.

### Diagnose two Azure denials

From the `az-104` directory with Node.js 22 or newer, run `node --test lab.test.mjs`.

Change the role first. Then change the tag `entorno=lab`. Which change fixes `AuthorizationFailed` and which fixes `RequestDisallowedByPolicy`? The checks are a teaching model with one scope and one policy.

[Study guide in English](https://certifiedfast.app/guias/en/az-104-azure-rbac-vs-azure-policy/?utm_source=github&utm_medium=post03)

## Practice · Práctica

[Laboratorio AZ-104 en español · Cómo distinguir un bloqueo de RBAC y Azure Policy](https://certifiedfast.app/guias/az-104-rbac-azure-policy/?utm_source=github&utm_medium=post03)

[Practice Azure Administrator in English](https://certifiedfast.app/examen/az-104/en/?utm_source=github&utm_medium=post03) · [Practicar en español](https://certifiedfast.app/examen/az-104/?utm_source=github&utm_medium=post03)

## Comandos
Ejecutar desde la carpeta `az-104`.

```
node --test lab.test.mjs
```

## Contrato
- `createLab(role)` crea el grupo `rg-lab` con una única asignación para `usuario-demo` y el rol `Reader` o `Contributor`. Otro rol lanza un error.
- `createStorageAccount(lab, request)` recibe `principal`, `name` y `tags`.
- Sin permiso de escritura devuelve `AuthorizationFailed` con estado 403.
- Con permiso y sin `entorno=lab` devuelve `RequestDisallowedByPolicy` con estado 403.
- Con permiso y etiqueta correcta devuelve estado 201 y añade el recurso al grupo.
- `trace` indica qué controles se evaluaron y en qué orden.

## Procedimiento
1. Leer `lab.mjs` y localizar el control de rol y el de directiva.
2. Ejecutar las pruebas.
3. Cambiar el rol o la etiqueta en una prueba y predecir el código antes de ejecutar.

## Resultado esperado
| Rol | Etiqueta | Resultado |
|---|---|---|
| Reader | entorno=lab | AuthorizationFailed |
| Contributor | entorno=lab | 201 creada |
| Contributor | sin etiqueta | RequestDisallowedByPolicy |

Todas las pruebas pasan.

## Límites del modelo
- No contacta con Azure ni valida nombres de cuenta, unicidad global ni regiones.
- Solo hay una asignación en el ámbito del grupo, sin herencia desde suscripción o grupo de administración, sin asignaciones de denegación y sin condiciones.
- `Contributor` se modela como acceso total y omite sus `NotActions` reales.
- La directiva solo implementa el efecto deny sobre una etiqueta. No hay audit, modify, append, exenciones ni parámetros.
- La comparación de la etiqueta es exacta y distingue mayúsculas. El servicio real puede comparar de otra forma.
- No hay retrasos de propagación de roles ni de directivas, que en Azure pueden tardar minutos.
- La creación es síncrona y no modela despliegues ni estados de aprovisionamiento.
