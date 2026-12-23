# Spec: memory-ops

## ADDED Requirements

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
