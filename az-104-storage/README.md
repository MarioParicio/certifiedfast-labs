# Can a replica bring back a deleted blob?

A small Node.js lab that compares the six Azure Storage redundancy options against a zone outage, a region outage and an accidental delete.

## Problem

A fictional hiking club keeps its maps in a storage account with 14 days of blob soft delete. Two days ago somebody deleted the winter route. Three minutes ago somebody uploaded the spring route. The club asks whether the copy in the other region can bring the winter map back.

## Run it

Requires Node.js 22 or later. No dependencies, account or network access are needed. From this directory run:

```
node lab.mjs
node --test lab.test.mjs
```

## Predict before running

1. Which options let you read the maps during a region outage, before any failover?
2. Is the winter map still readable in the secondary region?
3. What happens to the spring map if you fail over now?

## Expected output

```
option   zone outage  region outage  deleted map readable therelost in failover
LRS      nothing      nothing        no secondary              no failover
ZRS      primary      nothing        no secondary              no failover
GRS      nothing      nothing        no                        spring-route.pdf
RA-GRS   secondary    secondary      no                        spring-route.pdf
GZRS     primary      nothing        no                        spring-route.pdf
RA-GZRS  primary      secondary      no                        spring-route.pdf

Soft delete can restore winter-route.pdf: yes
```

### Answers to the predictions

1. RA-GRS and RA-GZRS. GRS and GZRS hold a copy you cannot read until a failover completes.
2. No. The delete was replicated like any other operation.
3. It is lost. It was uploaded 3 minutes ago and the example replica runs 10 minutes behind.

## Assignment

Change `softDeleteDays` to 1 and check which test you would have to rewrite. Then set `now` to five minutes after the delete and explain why the secondary briefly disagrees with the primary, and why that is not a recovery plan.

## Limitations

- The 10-minute lag is an example, not a service figure. In a real account, check the Last Sync Time property.
- A zone outage here means the zone that holds the datacenter of an LRS or GRS primary.
- Soft delete is modelled only as a time limit. Overwrites, snapshots, versions, the deletion of a whole container or account, and planned failover are left out.

## Instrucciones en español

Ejecuta `node lab.mjs` y `node --test lab.test.mjs` desde esta carpeta con Node.js 22 o posterior. Antes, predice si el mapa borrado hace dos días se puede leer en la región secundaria. No se puede, porque el borrado también se replica. Lo recupera la eliminación temporal, que conserva 14 días. El retraso de 10 minutos de la réplica es un ejemplo.

## Study notes · Material de estudio

[English walkthrough](https://certifiedfast.app/guias/en/az-104-azure-storage-redundancy/?utm_source=github&utm_medium=post57) · [Guía en español](https://certifiedfast.app/guias/az-104-lrs-zrs-grs-gzrs/?utm_source=github&utm_medium=post57)

[Azure Storage redundancy](https://learn.microsoft.com/en-us/azure/storage/common/storage-redundancy) · [Soft delete for blobs](https://learn.microsoft.com/en-us/azure/storage/blobs/soft-delete-blob-overview)
