# Tasks: Adopción selectiva de mejoras del upstream ancleto/spec (v0.14–v0.46)

> Alcance: port selectivo por olas, preservando identidad `ancleto-fre`/`fre-*`/`.ancleto-fre/`,
> contrato zero-dependencies y frontera `evidence-memory` (`source` prohibido en el MCP de memoria).
> Validación por ola: `npm run lint` y `npm test` (`node --test "test/*.test.js"`). El repo no define
> `typecheck` (JS sin TS). No tocar `src/cli` de `buildDefaultMcp()`/`setupHostMcp()` (change activo
> `re-mcp-per-target`).

## Fase 1 — Ola 1: frescura y exclusión del discovery

- [x] Portar la semántica por segmentos de `config.exclude` desde upstream (`**/`, `/**`, `**`, `*`, `?`) con escapado de metacaracteres: `**/*.test.*` y `**/*.spec.*` excluyen archivos reales.
- [x] Cachear el `RegExp` compilado por glob en el matcher de `discovery.exclude` sin cambiar semántica.
- [x] Excluir del cálculo de frescura de `discovery --check` las rutas efímeras/derivadas: `.ancleto-fre/**` y `.discovery-map.json` de la raíz; conservar `STALE` con cero rutas cambiadas.
- [x] Excluir del cálculo de frescura las rutas gitignored (`documentation/**`, `audit logs/**`).
- [x] Normalizar el `version` de `package.json` raíz a hash semántico aditivo (bump de versión no es cambio material; hashes crudos conservados).
- [x] Emitir `seedMapPresent` en todos los estados de `discovery --check` (`MISSING`, `FRESH`, `STALE`, `PARTIAL`) y rechazar un `seed-map.json` con `docs` no-objeto.
- [x] Implementar `--help`/`-h` en subcomandos que mutan estado (`install`, `update`, `upgrade`, `init`, `memory`, `import`, `export`, `mcp`, `specs`, `specs merge`, `projects`, `list --projects`): imprime uso en stdout, exit 0, cero escrituras.
- [x] Agregar tests de frescura/exclusión y de `--help` sin escritura; ejecutar `npm run lint` y `npm test`.

## Fase 2 — Ola 2: memoria (motor y contratos)

- [x] Normalizar refs `change:`/`spec:`/`path:` dentro de `content` en `recordNode`, con validación fail-closed y exención única `context.source === 'runtime'`; `cli:import` conserva LWW.
- [x] Implementar resolución de refs con unicidad y reporte de ambigüedad: `change:<slug>` sin prefijo de fecha, `spec:` por heading canónico, `path:` normalizando separadores y `.`.
- [x] Rechazar credenciales/secretos en el camino de escritura sin eco del valor.
- [x] Hacer `recordNode` idempotente ante reescritura idéntica (mismo `type`, `scope`, `content`, `justification` → no crea nodo ni supersede).
- [x] Renderizar `<ProjectMemoryRules>` sólo con la prosa de la regla, sin el bloque `refs:`.
- [x] Orden determinístico de inyección de reglas (scope, anclaje declarado, recencia, `memory_key`) y manifiesto de reglas omitidas en `<ContextOverflowWarning>` (tope 40 claves + sufijo `+N`).
- [x] Implementar recall task-aware ordenado: `required → bm25 ascendente → anclaje → scope → memory_key`; preview literal de hasta 240 chars con `content_truncated`, `limit` default 5, `expand: true`, `keys`, y `required` fail-closed.
- [x] Agregar `memory.criticalKeys` en `.ancleto-fre.rc` con fallo explícito nombrando la clave cuando no existe, está inactiva o no entra al presupuesto (sin sobrescribir working-context previo).
- [x] Hacer configurable el presupuesto del working-context: `ANCLETO_FRE_WORKING_CONTEXT_TOKENS` → `memory.maxTokens` → default 4000 tokens (16000 chars); `0`/`"unlimited"` sin tope; críticas fail-closed.
- [x] Serializar escritores de `.ancleto-fre/memory.db` con retry acotado (3 intentos, backoff 200/600 ms) sobre `busy_timeout` + `BEGIN IMMEDIATE`, con error nombrado `MEMORY_DB_BUSY`.
- [x] Refrescar `.ancleto-fre/working-context.md` tras escrituras CLI (`memory import`) y detectar staleness/ausencia del artefacto.
- [x] Adaptar `src/core/memory/working-context.js` y el server MCP a la forma compacta (críticas en prosa + índice) preservando el guard que prohíbe `source` en `inputSchema` (`test/mcp.test.js`).
- [x] Agregar/portar tests de refs, secretos, idempotencia, recall, críticas, presupuesto, concurrencia y working-context; ejecutar `npm run lint` y `npm test`.

## Fase 3 — Ola 3: memoria (superficies operativas)

- [x] Implementar `src/core/memory/snapshot.js` con `VACUUM INTO`, historial completo (`superseded_by`), rechazo de destino = fuente, sobrescritura sólo con `--force`, ruta escapada y verificación de destino.
- [x] Agregar `ancleto-fre memory snapshot --out <archivo> [--force] [--json]`.
- [x] Hacer `memory doctor` estrictamente read-only por defecto (`{ migrate: false, readonly: true }`), con los 5 checks y el quinto check `Refs de nodos activos`; `--rebuild` como única vía de escritura y transaccional.
- [x] Implementar `memory merge --target <key> --sources <k1,k2,...> [--dry-run] [--json]` con supersesión y refresco del working-context.
- [x] Implementar `memory consolidate [--dry-run|--apply] [--json]` con near-duplicates y puerta de criticidad (`--force-critical`, exit 2 con `critical-key-gate`).
- [x] Implementar `memory curate [--json] [--strict]` read-only sobre un único snapshot y con `--strict` opt-in.
- [x] Implementar `memory import --dry-run [--json]` con clasificación `nuevo/identico/divergente/tombstone` y acción predicha `insert/supersede/skip`; validar `scope` como string no vacío también en dry-run.
- [x] Implementar `memory repair refs` read-only por defecto con `--apply`, allowlist de motivo `inexistente`, `--force-critical` y salida `--json` determinística.
- [x] Implementar `memory status [--json]` advisory read-only con estados `ok/empty/no-db/uninitialized` y `gap`/`recovery`.
- [x] Endurecer superficies de lectura (`context`, `list`, `export`, `curate`, `status`, `doctor`, `merge --dry-run`, `repair refs` sin `--apply`, `import --dry-run`) a apertura read-only sin DDL/migración/VACUUM.
- [x] Corregir `memory gc` para medir elegibilidad por `julianday(COALESCE(superseded_at, created_at))` y detachar `superseded_by`; documentar `status='deleted'` como reservado.
- [x] Extraer el bloque `memory` del CLI a `src/cli/commands/memory.js` (cero dependencias) y agregar `memory search`/`memory record`.
- [x] Agregar/portar tests de cada comando (incluida la restauración de snapshot y el read-only estricto) y preservar `evidence-memory`; ejecutar `npm run lint` y `npm test`.

## Fase 4 — Ola 4: ciclo de specs y decisiones

- [x] Implementar `src/core/specs-merge.js` y `ancleto-fre specs merge --change <slug> [--dry-run] [--json]` con operaciones `ADDED/MODIFIED/REMOVED/RENAMED` por título exacto, idempotencia, fail-closed (exit 2, cero escrituras), guard de heading de delta y bootstrap de capability `ADDED`-only.
- [x] Validar estructuralmente los delta specs de changes activos en la suite (`test/delta-spec-structure.test.js`), excluyendo `aspec/changes/archive` por identidad.
- [x] Rutear `fre-archive` y `fre-bulk-archive` por `specs merge` y fijar el orden: merge/sync → preflight read-only → promoción de `## Decisiones` aprobadas → move → commit.
- [x] Emitir `## Decisiones` en el proposal (`@spec-writer` y skills `fre-propose`, `fre-ff`, `fre-continue`, `fre-new`, `fre-onboard`, `fre-upgrade`) con el shape canónico en `agents/spec-writer.md`.
- [x] Retirar `design.md` y `context.md` del flujo de change nuevo (generadores no los emiten; consumidores los tratan como legado opcional; archive no los borra).
- [x] Implementar la clasificación conformidad vs cambio funcional (conformidad sin `specs/`, archive no-op con cita `spec:<capability>#<requirement>`) y alinear orquestador/skills/agentes.
- [x] Implementar el modo Promotion de `@memory-keeper` (sólo decisiones con `memory_key` propia y `Estado: aprobado`, con preflight del lote) y los resolutores de refs.
- [x] Agregar/portar tests del merge (cuatro operaciones, idempotencia, fail-closed, dry-run, bootstrap, guard) y de conformidad; ejecutar `npm run lint` y `npm test`.

## Fase 5 — Ola 5: contratos de agentes y entorno

- [x] Aplicar el contrato de delegación: `@coder` es el único que commitea (sólo paths del checkpoint); `push` denegado en toda definición con `bash`; merge con aprobación explícita; `task` declarado con `true` sólo en el orquestador; ningún agente borra change folders.
- [x] Portar el intake de sesión del orquestador (changes activos excluyendo `archive/`, `git status --short` delegado a `@technical-discovery` sólo si aplica) y el tope de lecturas con exención de archivos nombrados.
- [x] Portar la política de validaciones declarativa por proyecto (`PRODUCT.md ## Project Commands`; correr sólo lo declarado, saltear y registrar lo ausente, `not-configured` sin formatter).
- [x] Portar `affected-set` determinístico por grafo de imports (`src/core/affected-set.js`) y la selección de tests (`--tests`).
- [x] Portar el `change diff` del retorno de `@tester`, la evidencia `file:line` de `@documenter` y las reglas de proyecto destiladas por delegación (5 reglas / 1500 bytes).
- [x] Implementar `.ancleto-fre/machine-env.md` no versionado (exclusión local vía `check-ignore --no-index` + `info/exclude`), regenerado en `init`/`install --project`/`upgrade`, con plataforma, shell y fuente, fin de línea y sonda de disponibilidad de cinco herramientas; entrega a subagentes con `bash`.
- [x] Adaptar `@memory-keeper`/`@documenter` a la forma realineada del checkpoint de aprobación (intención, alcance, requirement, riesgos, decisión de arquitectura, validación, paths autorizados).
- [x] Agregar/portar tests de contratos/guards de comportamiento y de `machine-env`; ejecutar `npm run lint` y `npm test`.

## Fase 6 — Validación y cierre

- [x] Barrido de identidad: ninguna referencia portada conserva `.ancleto/`, `ancleto-*` (salvo `@ancleto/spec-fre` y nombre de paquete) ni `/cleto-*`.
- [x] `npm run lint` y `npm test` en verde; verificar explícitamente `test/mcp.test.js` (frontera `source`) y la suite de `evidence-memory`.
- [x] Verificar que `buildDefaultMcp()`/`setupHostMcp()` quedaron intactos y que no hay cambios fuera de las olas.
- [x] Actualizar `docs/technical-discovery/` (`units/` y mapa) con las piezas nuevas y regenerar el seed si quedó `STALE`.
- [x] Verificar `package.json` sin nuevas `dependencies` (contrato zero-dependencies).
- [x] Actualizar `CHANGELOG.md` con la versión del port.
- [x] Cerrar/archivar el change con `fre-archive` (ahora rutado por `specs merge`).
