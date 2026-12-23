# Proposal: Adopción selectiva de mejoras del upstream ancleto/spec (v0.14–v0.46)

## Problem

Spec-FRE es un fork de `damianarganaras/spec` con base en el commit `8290eb7` (~v0.13.x). El
upstream avanzó hasta **0.46.0** (2026-12-23): decenas de releases con correcciones y capacidades
que el fork no tiene. Sin portarlas, el fork arrastra bugs conocidos y duplica de forma manual
flujos que upstream ya resolvió de forma determinística:

- **Discovery**: el matcher de `config.exclude` interpreta el `*` de un glob `**` como cuantificador
  regex sin escapar, por lo que `**/*.test.*` y `**/*.spec.*` excluyen **0** archivos (upstream
  0.30.0); la frescura del seed se ensucia con rutas efímeras (`.ancleto/`, `.discovery-map.json`),
  con el bump de `version` y con rutas gitignored (0.27–0.29).
- **Memoria**: no existen `snapshot`, `merge`, `consolidate`, `curate`, `status`, `repair refs`,
  `import --dry-run`; `memory doctor` escribe en modo default; las superficies de lectura pueden
  migrar/crear la base; no hay serialización de escritores concurrentes ni recall BM25-first;
  el presupuesto del working-context es fijo.
- **Ciclo de specs**: no existe `specs merge` determinístico; el archive sincroniza specs a mano;
  `proposal.md` no registra `## Decisiones`; el flujo nuevo sigue emitiendo `design.md` y
  `context.md`; no hay promoción de decisiones aprobadas al archivar ni clasificación de changes de
  conformidad sin delta.
- **Contratos de agentes**: falta el contrato de delegación (quién commitea, push denegado), el
  intake de sesión, la evidencia `file:line` del documenter, el `change diff` del tester y la
  declaración explícita de `task`.

El upstream también agregó cosas que **no** conviene traer mecánicamente porque el fork las removió
a propósito (tiers, catálogo de modelos, Azure DevOps) o porque chocan con decisiones vigentes
(perfil `test` del fork, change activo `re-mcp-per-target`).

## Proposed change

Portar al fork, de forma **selectiva y por olas**, las mejoras fork-neutral del upstream entre
v0.14 y v0.46, adaptando toda la identidad al fork (`ancleto-fre`, `fre-*`, `.ancleto-fre/`,
`.ancleto-fre.rc`, `ancleto-fre-memory`) y preservando el contrato zero-dependencies y la frontera de
memoria de evidencia (`evidence-memory`). El port se organiza en cinco olas independientemente
verificables:

1. **Ola 1 — Frescura del discovery** (`cli-diagnostics`): semántica por segmentos de `exclude`,
   cacheo del `RegExp`, exclusión de rutas efímeras/derivadas y gitignored, versión semántica en
   `--check`, `seedMapPresent` en todos los estados, y `--help` sin efecto en subcomandos que mutan
   estado.
2. **Ola 2 — Memoria: motor y contratos** (`memory-engine`): refs normalizadas/validadas/resueltas,
   rechazo de secretos, `recordNode` idempotente, orden determinístico de inyección y manifiesto de
   overflow, recall task-aware BM25-first (preview/`expand`/`keys`/`required`), conjunto crítico
   `memory.criticalKeys`, presupuesto de tokens configurable (default 4000), serialización de
   escritores (`MEMORY_DB_BUSY`), frescura/staleness del working-context desde CLI y render sin
   bloque `refs:`.
3. **Ola 3 — Memoria: superficies operativas** (`memory-ops`): `snapshot`, `merge`, `consolidate`
   con puerta de criticidad, `curate`, `repair refs`, `status`, `import --dry-run/--json` y validación
   de `scope`, `doctor` estrictamente read-only con `--rebuild` transaccional, superficies de lectura
   read-only, `gc` por `superseded_at`/`julianday`, y subcomandos `memory search`/`memory record`.
4. **Ola 4 — Ciclo de specs y decisiones** (`spec-sync`, `prompt-contracts`): `specs merge`
   determinístico con bootstrap de capability `ADDED`-only, fail-closed y dry-run; archive/bulk-archive
   ruteados por el merge, con promoción de decisiones antes del move; `## Decisiones` en el
   proposal; retiro de `design.md`/`context.md` del flujo nuevo; changes de conformidad sin delta.
5. **Ola 5 — Contratos de agentes y entorno** (`prompt-contracts`, `machine-environment`):
   ownership de commit/merge/push, intake de sesión, validaciones declarativas por proyecto,
   `affected-set` determinístico, `change diff` del tester, evidencia `file:line` del documenter,
   ningún agente borra change folders, y bloque `.ancleto-fre/machine-env.md` no versionado.

Cada ola preserva las garantías propias del fork: el MCP `ancleto-fre-memory` no expone `source`
(guard de `test/mcp.test.js`), los `findings` siguen en tabla aditiva de `.ancleto-fre/memory.db`, y
la tabla/schema nuevo se suma sin romper los datos existentes.

Quedan **fuera** de este change (ver Scope) los tiers/catálogo de modelos/Azure, la suite
Playwright/`cleto-test`/remoción del perfil `test`, el guard/plugin de OpenCode, el juez externo,
el ruteo MCP por host y `stats failures`.

## Scope

In scope:

- Ola 1: correcciones de frescura y exclusión de `discovery --check`; `--help` en subcomandos que
  mutan estado.
- Ola 2: refs, secretos, idempotencia de `recordNode`, inyección/overflow, recall task-aware
  BM25-first, `criticalKeys`, presupuesto configurable, serialización de escritores, frescura/
  staleness del working-context y render sin `refs:`.
- Ola 3: `snapshot`, `merge`, `consolidate`, `curate`, `repair refs`, `status`, `import --dry-run`
  y validación de `scope`, read-only estricto de superficies de lectura y `doctor`, `gc` por
  `superseded_at`/`julianday`, `memory search`/`memory record`.
- Ola 4: `specs merge` (determinístico, idempotente, fail-closed, dry-run, bootstrap `ADDED`-only);
  archive/bulk-archive por merge con promoción de decisiones; `## Decisiones`; retiro de
  `design.md`/`context.md`; conformidad sin delta.
- Ola 5: contrato de delegación y ownership; intake de sesión; validaciones declarativas
  (`PRODUCT.md ## Project Commands`); `affected-set`; `change diff` del tester; `file:line` del
  documenter; prohibición de borrar change folders; `machine-environment`.
- Adaptación de identidad del fork en todo lo portado (`.ancleto-fre`, `ancleto-fre`, `fre-*`,
  `ancleto-fre-memory`, `ANCLETO_FRE_*`).
- Preservación de la frontera `evidence-memory` y del contrato zero-dependencies.

Out of scope:

- Tiers (`normal`/`minimo`/`gratis`), `tier-models`, `gratisModel`/Muse Spark, catálogo de modelos
  (`model-catalog`, `model-declarations`, `refresh-model-catalog`), avisos de modelo free y `minimo`.
- Azure DevOps y cualquier integración con Work Items.
- Suite Playwright, `cleto-test`/`fre-test` tool-agnostic y la remoción del perfil `test` del fork
  (`profiles/test`, comandos `fre-test-*`): requiere decisión propia del fork.
- `ancleto guard`/plugin de OpenCode y extracción de skills del orquestador (upstream 0.45.0).
- Juez externo advisory (`ancleto judge`, upstream 0.40.0) y `stats failures` (upstream 0.15.0).
- Ruteo MCP host-neutral por host (upstream 0.19–0.20.1); se difiere para no colisionar con el
  change activo `re-mcp-per-target`.
- `re-mcp-per-target`, inspectores de RE, perfiles `profiles/fre/**` y bridge.
- Releases, README bilingüe y publicación OIDC (ya resueltos en el fork).

## Risks

- **Scope creep por portar 33 releases**: mitigación con olas acotadas, cada una con tasks y specs
  propias; lo no fork-neutral queda explícitamente fuera.
- **Colisión con el change activo `re-mcp-per-target`**: mitigación excluir el ruteo MCP por host y
  no tocar `buildDefaultMcp()`/`setupHostMcp()` en este change.
- **Romper la frontera de evidencia (`source` prohibido en MCP de memoria)**: mitigación: requirement
  explícito de compatibilidad y ejecución del guard `test/mcp.test.js` en cada ola.
- **Romper datos existentes**: mitigación: schema aditivo, migraciones versionadas y snapshot previo;
  los tests de export/import/golden validan idempotencia y restauración.
- **Identidad filtrada del upstream (`.ancleto/`, `ancleto-*`, `cleto-*`)**: mitigación: adaptar
  specs/commands/skills/tests al renombre y barrido de referencias en cada ola (regla
  `spec-fre-rename-gotchas`: cuidado con `(?<!an)cleto-` y con identificadores camelCase).
- **Regresiones de comportamiento en memoria/tests**: mitigación: portar también los tests/oráculos
  del upstream y correr `npm run lint` + `npm test` antes de cerrar cada ola.

## Decisiones

- **memory_key:** `spec-fre-upstream-port-waves`
  **Elección:** adoptar las mejoras fork-neutral del upstream en cinco olas acotadas, preservando la
  identidad total del fork y el contrato zero-dependencies.
  **Descartado:** hacer un merge/rebase masivo de upstream que arrastre tiers/Azure/Playwright.
  **Justificación:** el fork diverge deliberadamente en identidad y en tiers; el port selectivo
  minimiza conflictos y permite validar cada ola por separado.
  **Refs:** `spec:fork-identity#Identidad total del fork`, `spec:fork-identity#Instalación sin tiers ni Azure`
  **Estado:** propuesto

- **memory_key:** `spec-fre-skip-tier-model-catalog`
  **Elección:** no portar tiers, `tier-models`, catálogo de modelos, avisos de modelo free ni Azure
  DevOps.
  **Descartado:** reintroducir el catálogo de modelos para "paridad total" con upstream.
  **Justificación:** el fork eliminó el sistema de tiers por diseño y el modelo es fijo por agente;
  portar el catálogo reintroduce una superficie que el fork rechazó.
  **Refs:** `spec:fork-identity#Instalación sin tiers ni Azure`
  **Estado:** propuesto

- **memory_key:** `spec-fre-defer-playwright-test-profile`
  **Elección:** diferir la suite Playwright, `cleto-test`/`fre-test` y la remoción del perfil `test`;
  conservar `profiles/test` y los comandos `fre-test-*` del fork.
  **Descartado:** portar el change `remove-test-profile` del upstream (0.44.0).
  **Justificación:** el fork tiene un perfil `test` propio con cinco comandos; su remoción es un
  cambio breaking que requiere una decisión del fork, no un efecto colateral del port.
  **Refs:** `aspec/specs/test-profile/spec.md`
  **Estado:** propuesto

- **memory_key:** `spec-fre-defer-host-mcp-routing`
  **Elección:** diferir el descriptor MCP por host y el ruteo MCP host-neutral al change activo
  `re-mcp-per-target`.
  **Descartado:** portar 0.19–0.20.1 en paralelo a `re-mcp-per-target`.
  **Justificación:** ambos cambios redefinen dónde se escribe la config MCP del proyecto
  (`buildDefaultMcp`/`setupHostMcp` vs registro RE por target); hacerlo en simultáneo genera
  conflictos y contratos solapados.
  **Refs:** `aspec/changes/re-mcp-per-target/proposal.md`
  **Estado:** propuesto

- **memory_key:** `spec-fre-port-specs-merge`
  **Elección:** incorporar `specs merge` determinístico y rutear archive/bulk-archive por él, con
  promoción de decisiones antes del move y bootstrap de capability nueva `ADDED`-only.
  **Descartado:** mantener la sincronización manual de specs en `fre-archive`/`fre-bulk-archive`.
  **Justificación:** el merge determinístico elimina ediciones manuales propensas a error y da un
  orden de archive probado (merge/sync → preflight → promoción → move → commit).
  **Refs:** `aspec/changes/port-upstream-spec-updates/specs/spec-sync/spec.md`
  **Estado:** propuesto

- **memory_key:** `spec-fre-port-memory-ops`
  **Elección:** portar `snapshot`, `merge`, `consolidate`, `curate`, `repair refs`, `status`,
  `import --dry-run`, superficies read-only estrictas, `doctor` read-only y `gc` por `superseded_at`.
  **Descartado:** mantener solo el set mínimo actual (`export`/`import`/`gc`/`doctor`).
  **Justificación:** son operaciones de durabilidad y reparación probadas por los golden M01–M10 y
  compatibles con el schema aditivo del fork; sin ellas el repo de memoria no tiene recuperación ni
  diagnóstico seguro.
  **Refs:** `spec:memory-ops#Garbage collection de nodos superseded`, `spec:memory-ops#Import de nodos desde JSON con upsert por memory_key`
  **Estado:** propuesto

- **memory_key:** `spec-fre-port-prompt-contracts`
  **Elección:** adoptar `## Decisiones` en el proposal, el retiro de `design.md`/`context.md`, la
  clasificación de conformidad sin delta y los contratos de delegación/ownership de agentes.
  **Descartado:** conservar `design.md`/`context.md` y las decisiones repartidas en prosa.
  **Justificación:** el proposal pasa a ser la fuente única de decisiones durables y el archive
  puede promoverlas de forma verificable con `memory_key` y `Estado: aprobado`.
  **Refs:** `spec:artifact-update#Actualización in-place de artifacts de un change existente ante cambios de definición`
  **Estado:** propuesto

- **memory_key:** `spec-fre-port-machine-env`
  **Elección:** portar el bloque de entorno de máquina local `.ancleto-fre/machine-env.md` no
  versionado, regenerado en el ciclo de vida y entregado a subagentes con `bash`.
  **Descartado:** inferir shell/plataforma en cada invocación de subagente.
  **Justificación:** reduce fallos determinísticos por shell/plataforma y es fork-neutral; sólo
  cambia la ruta al `.ancleto-fre/` del fork.
  **Refs:** `spec:memory-engine#Raíz de proyecto del refresh disparado por MCP`
  **Estado:** propuesto
