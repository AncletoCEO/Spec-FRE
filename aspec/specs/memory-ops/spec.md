# Spec: memory-ops

## Purpose

Operaciones de portabilidad y mantenimiento de la memoria del proyecto
(`.ancleto-fre/memory.db`): export e import de nodos activos vía JSON y garbage collection de
nodos superseded. Expuestas como subcomandos del grupo `ancleto-fre memory`.

## Requirements

### Requirement: Export de nodos activos a JSON

El sistema SHALL exponer un método `exportActive()` en el engine de memoria que devuelva un
array de nodos activos (rules y decisions) en formato JSON. Cada nodo SHALL incluir los
campos `memory_key`, `type`, `content`, `justification`, `scope`, `createdAt`. Los nodos con
`status='superseded'` NO SHALL incluirse en el export. Antes de escribir, el sistema SHALL
sanitizar los campos `content` y `justification` reemplazando paths absolutos (patrones
Windows `X:\...` y Unix `/home/...`, `/Users/...`) con `<redacted>`.

#### Scenario: Export de nodos activos

- **WHEN** se invoca `exportActive()` sobre una BD con 2 nodos activos y 1 superseded
- **THEN** el resultado es un array de 2 elementos
- **AND** cada elemento tiene los campos `memory_key`, `type`, `content`, `justification`,
  `scope`, `createdAt`
- **AND** el nodo superseded no está incluido

#### Scenario: Sanitización de paths absolutos

- **WHEN** un nodo activo tiene en `content` un path absoluto como `C:\Users\damia\repo`
- **THEN** el export reemplaza ese path con `<redacted>`

### Requirement: Comando CLI `ancleto-fre memory export`

El sistema SHALL exponer el subcomando `ancleto-fre memory export [--out <file>]` que invoca
`exportActive()` y escribe el resultado. Si `--out` no se especifica, la salida SHALL ir a
`stdout`. Si se especifica, SHALL escribirse al archivo indicado.

#### Scenario: Export a stdout

- **WHEN** se ejecuta `ancleto-fre memory export` sin `--out`
- **THEN** el JSON se imprime en `stdout`

#### Scenario: Export a archivo

- **WHEN** se ejecuta `ancleto-fre memory export --out backup.json`
- **THEN** el archivo `backup.json` contiene el JSON de nodos activos

### Requirement: Import de nodos desde JSON con upsert por memory_key

El sistema SHALL exponer un método `importNodes(json)` en el engine que recibe un array de
nodos en el formato de export y los inserta o actualiza en la BD. Para cada entrada, el
sistema SHALL buscar un nodo existente por `memory_key`. Si no existe, SHALL insertarlo con
el `createdAt` del JSON. Si existe y tiene `status='active'`, SHALL comparar `createdAt`: si
el del JSON es más reciente, SHALL superseder el existente; si el existente es más reciente o
igual, SHALL dejarlo sin cambios (idempotencia). Si existe y tiene `status='superseded'`,
SHALL saltarlo sin modificarlo (los nodos superseded son historial y NO SHALL ser
reactivados por el import). El sistema SHALL validar que cada entrada tenga los campos
requeridos antes de procesar; si alguna falla, SHALL abortar todo el import (transacción) y
reportar el error.

#### Scenario: Import en BD vacía

- **WHEN** se invoca `importNodes(json)` sobre una BD vacía con 3 nodos
- **THEN** los 3 nodos quedan activos con el `createdAt` del JSON

#### Scenario: Import idempotente

- **WHEN** se invoca `importNodes(json)` dos veces con el mismo archivo
- **THEN** después del segundo import los nodos tienen el mismo `createdAt`, `content` y
  `justification` que después del primero

#### Scenario: Import con nodo más reciente supersede al existente

- **WHEN** existe un nodo activo con `memory_key='api-error-format'` y `createdAt=T1`
- **AND** se importa un nodo con `memory_key='api-error-format'` y `createdAt=T2` donde
  `T2 > T1`
- **THEN** el nodo original queda `superseded`
- **AND** el nuevo nodo queda activo con `createdAt=T2`

#### Scenario: Import con nodo más antiguo no sobrescribe

- **WHEN** existe un nodo activo con `memory_key='api-error-format'` y `createdAt=T2`
- **AND** se importa un nodo con `memory_key='api-error-format'` y `createdAt=T1` donde
  `T1 < T2`
- **THEN** el nodo existente permanece activo sin cambios

#### Scenario: Import saltea nodos superseded existentes

- **WHEN** existe un nodo con `memory_key='api-error-format'` y `status='superseded'`
- **AND** se importa un nodo con `memory_key='api-error-format'`
- **THEN** el nodo superseded permanece sin cambios (NO se reactiva)
- **AND** el import lo cuenta como `skipped`

#### Scenario: Import con entrada inválida aborta todo

- **WHEN** se invoca `importNodes(json)` con una entrada que no tiene `memory_key`
- **THEN** el import aborta sin insertar ningún nodo
- **AND** se reporta un error indicando el campo faltante

### Requirement: Comando CLI `ancleto-fre memory import`

El sistema SHALL exponer el subcomando `ancleto-fre memory import <file>` que lee el archivo JSON,
invoca `importNodes(json)`, y reporta un resumen (cantidad de nodos insertados, actualizados,
omitidos).

#### Scenario: Import exitoso

- **WHEN** se ejecuta `ancleto-fre memory import backup.json`
- **THEN** se reporta la cantidad de nodos insertados, actualizados y omitidos

### Requirement: Garbage collection de nodos superseded

El sistema SHALL exponer un método `gcSuperseded(opts)` en el engine que purga nodos con
`status='superseded'` y antigüedad mayor al umbral (default 30 días). La antigüedad SHALL
medirse usando `created_at` como proxy de la edad del nodo (la columna `superseded_at` no
existe en el schema y los cambios de schema están fuera de scope). El umbral SHALL ser
configurable vía `opts.days`. Después del purge, el sistema SHALL ejecutar `VACUUM` y
`REINDEX` post-commit (SQLite no permite VACUUM dentro de una transacción). Los nodos con
`status='active'` NO SHALL ser afectados bajo ninguna condición.

#### Scenario: GC purga solo superseded antiguos

- **WHEN** hay 2 nodos superseded, uno con `created_at` de hace 40 días y otro de hace
  10 días
- **AND** se invoca `gcSuperseded({ days: 30 })`
- **THEN** solo el nodo de 40 días es purgado
- **AND** el nodo de 10 días permanece

#### Scenario: GC no toca nodos activos

- **WHEN** hay nodos activos y superseded
- **AND** se invoca `gcSuperseded({ days: 30 })`
- **THEN** todos los nodos activos permanecen intactos

#### Scenario: Dry-run reporta sin borrar

- **WHEN** se invoca `gcSuperseded({ days: 30, dryRun: true })`
- **THEN** se reporta la cantidad de nodos que serían purgados y el tamaño estimado a liberar
- **AND** ningún nodo es borrado

### Requirement: Comando CLI `ancleto-fre memory gc`

El sistema SHALL exponer el subcomando `ancleto-fre memory gc [--dry-run] [--days <n>]` que invoca
`gcSuperseded(opts)`. Sin `--dry-run`, SHALL ejecutar el purge + VACUUM + REINDEX y reportar
la cantidad de nodos purgados. Con `--dry-run`, SHALL solo reportar sin modificar la BD.

#### Scenario: GC con dry-run

- **WHEN** se ejecuta `ancleto-fre memory gc --dry-run`
- **THEN** se reporta cuántos nodos serían purgados y el tamaño estimado
- **AND** la BD no se modifica

#### Scenario: GC sin dry-run

- **WHEN** se ejecuta `ancleto-fre memory gc`
- **THEN** los nodos superseded antiguos son purgados
- **AND** se ejecuta VACUUM + REINDEX
- **AND** se reporta la cantidad de nodos purgados

### Requirement: Snapshot consistente de la base de memoria

El sistema SHALL exponer una función de snapshot (`src/core/memory/snapshot.js`) que produzca una
copia consistente de `.ancleto-fre/memory.db` usando `VACUUM INTO`, incluyendo el historial completo
(`status='superseded'` y `superseded_by`). SHALL rechazar sin escribir cuando el destino resuelto sea
igual a la fuente, SHALL rechazar sobrescribir un destino existente salvo `--force`, NO SHALL migrar
el esquema ni ejecutar checkpoint sobre la fuente y SHALL escapar la ruta del destino.

#### Scenario: Copia con historial

- **WHEN** la fuente tiene un nodo activo y un nodo superseded con `superseded_by`
- **THEN** el snapshot contiene ambos nodos y conserva `superseded_by`

#### Scenario: Destino igual a la fuente

- **WHEN** la ruta resuelta del destino es igual a la de la fuente
- **THEN** la operación falla nombrando el conflicto y no borra ni escribe archivos

#### Scenario: Destino existente sin `--force`

- **WHEN** el destino ya existe y no se pidió sobrescritura explícita
- **THEN** la operación falla nombrando la ruta y el archivo existente queda intacto

#### Scenario: Destino con apóstrofo

- **WHEN** el destino es una ruta válida que contiene `'`
- **THEN** el snapshot se crea y resulta una base SQLite válida

### Requirement: Comando CLI `ancleto-fre memory snapshot`

El sistema SHALL exponer `ancleto-fre memory snapshot --out <archivo.db> [--force] [--json]` como
wrapper fino de la función de snapshot. Sin `--json` SHALL imprimir un resumen legible con ruta y
tamaño; con `--json` SHALL imprimir un objeto con al menos `out` y `bytes`. Faltando `--out`, fuente
inexistente, destino igual a la fuente o destino existente sin `--force`, SHALL salir con código
distinto de 0 nombrando el motivo.

#### Scenario: Snapshot con `--json`

- **WHEN** se ejecuta `ancleto-fre memory snapshot --out backup.db --json`
- **THEN** la salida es JSON parseable con `out` y `bytes`

#### Scenario: Falta `--out`

- **WHEN** se ejecuta `ancleto-fre memory snapshot` sin `--out`
- **THEN** el comando sale con código distinto de 0 y muestra el uso

### Requirement: `memory doctor` estrictamente read-only con reparación `--rebuild`

`memory doctor` SHALL abrir la base con `{ migrate: false, readonly: true }` en su modo por defecto y
NO SHALL ejecutar checkpoint, DDL, `INSERT` sobre `memory_fts` ni pragmas mutantes. El reporte SHALL
mantener `{ checks: [{ name, ok, detail }], healthy, rebuilt }` y los cinco checks: `Integridad DB`,
`Indice FTS5`, `Reglas activas (unicidad)`, `Refs de nodos activos` y `Checkpoint WAL`. `--rebuild`
SHALL ser la única vía de escritura y SHALL ejecutarse dentro del helper de transacción inmediata
compartido. Sobre una base sin esquema SHALL completar los cinco checks y salir con código distinto de
0 sin stack trace.

#### Scenario: Doctor por defecto no escribe

- **WHEN** se ejecuta `ancleto-fre memory doctor` sobre una base existente
- **THEN** el contenido de la base no cambia y no se ejecuta DDL ni checkpoint

#### Scenario: Base sin esquema

- **WHEN** la base existe sin el esquema inicializado
- **THEN** `doctor` reporta los cinco checks con `ok: false` y `detail` de no verificable
- **AND** sale con código distinto de 0 sin excepción no capturada

#### Scenario: `--rebuild` transaccional

- **WHEN** se ejecuta `ancleto-fre memory doctor --rebuild`
- **THEN** el rebuild de FTS y el integrity-check corren en la transacción inmediata compartida

### Requirement: Merge de nodos por supersesión

El sistema SHALL exponer `ancleto-fre memory merge --target <key> --sources <k1,k2,...> [--dry-run]
[--json]` que marca cada source con `superseded_by` hacia un target activo existente en una sola
transacción, exigiendo mismas `type` y sin tablas nuevas. El merge real SHALL refrescar
`.ancleto-fre/working-context.md`; si el refresco falla, SHALL reportar que el merge se aplicó y que
el bloque quedó desactualizado, con exit code distinto de 0.

#### Scenario: Merge exitoso

- **WHEN** target y sources existen con la misma `type`
- **THEN** cada source queda superseded con `superseded_by` apuntando al target
- **AND** el working-context se refresca

#### Scenario: Merge con dry-run

- **WHEN** se ejecuta `memory merge --target t --sources a,b --dry-run`
- **THEN** se reporta el plan sin modificar la base

### Requirement: Consolidación determinística con puerta de criticidad

El sistema SHALL exponer `ancleto-fre memory consolidate [--dry-run|--apply] [--json]` que agrupa
duplicados exactos, reporta near-duplicates como informativo, dry-run por defecto y `--apply`
reversible por supersesión. Tanto `consolidate --apply` como `memory merge` SHALL rechazar de forma
atómica antes de escribir cuando el resultado afectaría un `memory_key` de `memory.criticalKeys`,
salvo `--force-critical`: sin el flag SHALL salir con exit 2 y JSON
`{"error":"critical-key-gate","criticalAffected":[...]}`. Una lista vacía o ausente desactiva el
bloqueo. `consolidate` sin base SHALL salir con código 1.

#### Scenario: Apply bloqueado por clave crítica

- **WHEN** `memory.criticalKeys` contiene una key que el `consolidate --apply` afectaría
- **AND** no se pasa `--force-critical`
- **THEN** el comando sale con exit 2 y el JSON de gate sin escribir

#### Scenario: `--force-critical` permite escribir

- **WHEN** se pasa `--force-critical` en el caso anterior
- **THEN** la consolidación se aplica

### Requirement: Curaduría read-only con `memory curate`

El sistema SHALL exponer `ancleto-fre memory curate [--json] [--strict]` que reporta refs
`spec:`/`change:`/`path:` sin resolver, `commit:`/`workitem:` como no verificables y grupos de
duplicados exactos con su nodo canónico. SHALL ser consultivo con exit 0 por defecto, `--strict`
opt-in, y un `no-db` NO SHALL reportarse como reporte limpio. Todas las consultas del reporte SHALL
resolverse contra un único snapshot de lectura read-only.

#### Scenario: `--strict` falla con refs sin resolver

- **WHEN** hay refs sin resolver y se ejecuta `memory curate --strict`
- **THEN** el comando sale con código distinto de 0

#### Scenario: Sin base no es reporte limpio

- **WHEN** no existe `.ancleto-fre/memory.db`
- **THEN** `memory curate` reporta el estado `no-db` y no un reporte limpio

### Requirement: Import con dry-run clasificado y validación de scope

`ancleto-fre memory import <file> [--dry-run] [--json]` SHALL clasificar cada entrada por
`memory_key` en `nuevo`, `identico`, `divergente` y `tombstone`, con acción predicha `insert`,
`supersede` o `skip`, usando la misma función de decisión que el import real y sin escribir en
`--dry-run`. La validación compartida SHALL rechazar un `scope` no-string o vacío también en
`--dry-run` (sin escribir).

#### Scenario: Dry-run predice sin escribir

- **WHEN** se ejecuta `memory import backup.json --dry-run --json`
- **THEN** el reporte clasifica cada entrada y predice la acción sin modificar la base

#### Scenario: `scope` inválido rechazado

- **WHEN** una entrada de import tiene `scope` no-string o vacío
- **THEN** el import (y su `--dry-run`) la rechaza nombrando la entrada

### Requirement: Reparación explícita de refs no resueltas

El sistema SHALL exponer `ancleto-fre memory repair refs --memory-key <key> [--apply]
[--force-critical] [--json]` sobre la conexión read-only por defecto y `--apply` como única vía de
escritura por supersede. SHALL remover sólo refs cuyo motivo sea exactamente `inexistente`,
preservando byte a byte el resto del `content`; las refs `commit:`/`workitem:` y cualquier otro motivo
(`ambiguo (<n> coincidencias)`, futuros) NO SHALL removerse. `--apply` sobre una clave de
`memory.criticalKeys` sin `--force-critical` SHALL fallar con exit 2 y JSON
`{"error":"critical-key-gate","criticalAffected":[...]}`.

#### Scenario: Dry-run no escribe

- **WHEN** se ejecuta `memory repair refs --memory-key k` sin `--apply`
- **THEN** se reporta `dry_run`, `removed[]` y `remaining` sin escribir

#### Scenario: Ref `inexistente` removida con prosa intacta

- **WHEN** se ejecuta `--apply` sobre un nodo con una ref inexistente y prosa alrededor
- **THEN** la ref se remueve y el resto del `content` permanece byte a byte igual

#### Scenario: Ref `commit:` nunca se remueve

- **WHEN** el nodo tiene una ref `commit:abc`
- **THEN** la ref se conserva y no aparece en `removed[]`

### Requirement: Estado de memoria con `ancleto-fre memory status`

El sistema SHALL exponer `ancleto-fre memory status [--json]` read-only y advisory (exit 0 siempre)
que distingue los estados `ok`, `empty`, `no-db` y `uninitialized`, deriva `expected` de los
`proposal.md` archivados que declaran decisiones, calcula `gap = expected && status !== 'ok'` y
sugiere `recovery` vía `memory export`/`memory import`/`memory snapshot`.

#### Scenario: Repo clonado sin base declara gap

- **WHEN** hay proposals archivados con decisiones y no existe `.ancleto-fre/memory.db`
- **THEN** el estado es `no-db`, `gap` es `true` y se sugiere `recovery`

#### Scenario: Subdirectorio sin archive propio

- **WHEN** se ejecuta `memory status` desde un subdirectorio sin archive propio
- **THEN** la raíz usada para la DB y la evidencia es `cwd` y el estado no declara gap

### Requirement: Superficies de lectura de memoria estrictamente read-only

`memory context`, `list`, `export`, `curate`, `status`, `doctor`, `merge --dry-run`, `repair refs`
sin `--apply` e `import --dry-run` SHALL abrir la base con `{ readonly: true, migrate: false }` y NO
SHALL ejecutar DDL, migraciones, `VACUUM` ni checkpoint. Sobre una base existente el `.db` SHALL
conservar su hash SHA-256 y los objetos de `sqlite_master`; `context`/`export` no SHALL abrir en
escritura ni migrar una base de 0 bytes.

#### Scenario: Base de 0 bytes no se migra

- **WHEN** `.ancleto-fre/memory.db` existe con 0 bytes y se ejecuta `memory context`
- **THEN** el comando degrada con un mensaje acotado sin migrar ni crear esquema

#### Scenario: `list` sin esquema no lanza stack

- **WHEN** la base existe sin tablas y se ejecuta `memory list`
- **THEN** sale con código 0 nombrando el esquema no inicializado y sin stack trace

### Requirement: GC mide la supersesión por `superseded_at`

`memory gc` SHALL medir la elegibilidad por instante con
`julianday(COALESCE(superseded_at, created_at))` en los statements de purga, y SHALL detachar
`superseded_by` al purgar. Las fechas no parseables SHALL retenerse de forma conservadora. `--dry-run`
SHALL ser estrictamente read-only y un `status='deleted'` se documenta como reservado/inalcanzable.

#### Scenario: Fecha que no ordena lexicográficamente

- **WHEN** un nodo superseded tiene una fecha en formato no lexicográfico
- **THEN** la purga usa el instante calculado por `julianday` y no lo purga antes de tiempo

#### Scenario: Dry-run no toca la base

- **WHEN** se ejecuta `memory gc --dry-run`
- **THEN** la base se abre read-only y no se ejecuta DDL, `VACUUM` ni `REINDEX`

### Requirement: Subcomandos CLI `memory search` y `memory record`

El sistema SHALL exponer `ancleto-fre memory search` y `ancleto-fre memory record` en la familia
`memory`, extraída a `src/cli/commands/memory.js` con cero dependencias externas, sin cambiar la
semántica de las tools MCP.

#### Scenario: Search desde CLI

- **WHEN** se ejecuta `ancleto-fre memory search "query"`
- **THEN** se imprime el resultado con el mismo criterio de recall que `searchMemory`

#### Scenario: Extracción sin dependencias

- **WHEN** se audita `package.json`
- **THEN** no hay dependencias de runtime nuevas

### Requirement: Preservación de las tablas de evidencia de RE

Las operaciones nuevas (`snapshot`, `merge`, `consolidate`, `curate`, `import`, `gc`) NO SHALL romper
las tablas aditivas de `evidence-memory` (`findings`); el snapshot y el import SHALL conservarlas
cuando existan.

#### Scenario: Snapshot conserva findings

- **WHEN** la base tiene findings de RE y se crea un snapshot
- **THEN** el snapshot contiene las tablas de evidencia con sus filas activas
