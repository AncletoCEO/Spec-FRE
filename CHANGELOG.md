# Changelog

Todas las versiones notables de `@ancleto/spec-fre`.

## [0.2.0] - 2026-12-23

### Added

- **Port selectivo del upstream ancleto/spec (v0.14–v0.46)**: olas de frescura del discovery,
  endurecimiento y operaciones de memoria, `specs merge` + archive por merge, decisiones en
  `proposal ## Decisiones` con promoción al archivar, y contratos de agentes/entorno.
- **Discovery**: semántica por segmentos de `discovery.exclude` (fix `**/*.test.*`), cache de
  `RegExp`, frescura que ignora rutas efímeras/derivadas y bumps de versión, `seedMapPresent` en
  todos los estados; `--help` sin efecto en subcomandos que mutan estado.
- **Memoria**: refs normalizadas/validadas/resueltas, rechazo de secretos, `recordNode` idempotente,
  recall BM25-first task-aware (preview/`expand`/`keys`/`required`), conjunto crítico
  `memory.criticalKeys`, presupuesto `ANCLETO_FRE_WORKING_CONTEXT_TOKENS`/`memory.maxTokens`
  (default 4000), serialización de escritores (`MEMORY_DB_BUSY`), working-context compacto/frescura.
- **Memory ops**: `snapshot`, `merge`, `consolidate` con puerta de criticidad, `curate`, `repair refs`,
  `status`, `import --dry-run/--json`, `doctor` read-only con `--rebuild`, superficies read-only,
  `gc` por `superseded_at`, `memory search/record`.
- **Ciclo SDD**: `ancleto-fre specs merge --change <slug>` determinístico con bootstrap `ADDED`-only,
  archive/bulk-archive ruteados por merge con promoción de decisiones antes del move, conformidad
  sin delta, retiro de `design.md`/`context.md` del flujo nuevo.
- **Agentes/entorno**: ownership de commit/merge/push, intake de sesión, validaciones declarativas
  en `PRODUCT.md ## Project Commands`, `affected-set` + `scripts/test-affected.mjs`, `change diff`
  del tester, evidencia `file:line` del documenter, `.ancleto-fre/machine-env.md` no versionado.
- **Tests**: portadas y adaptadas las suites de discovery, memoria, specs-merge, machine-env,
  affected-set/test-selection, curaduría, status, repair-refs y readonly surfaces.

### Not changed

- Sin tiers, catálogo de modelos ni Azure DevOps (removidos por el fork); Playwright/`fre-test`,
  guard/plugin OpenCode y el juez externo quedan diferidos fuera de este port.

## [0.1.2] - 2026-10-15

### Changed

- README: badges (npm/Node/licencia/dependencias/foco), ejemplo de ingeniería inversa y
  referencia CLI completa; mirrors en `docs/readme/README_en.md`.

## [0.1.1] - 2026-10-15

### Changed

- Publicación a npm vía **Trusted Publishing** (OIDC) en lugar de `NPM_TOKEN`.
- Seed técnico regenerado para el fork; specs sincronizadas (`fre-orchestrator`,
  `fre-core-inspectors`, `evidence-memory`, `fork-identity`, `npm-release`) y change
  `fre-foundation` archivado.

## [0.1.0] - 2026-10-15

### Added

- Fork inicial de `@ancleto/spec` (ANCLETO/aspec), base `8290eb7` (~v0.13.x), enfocado en
  ingeniería inversa: **Spec For Reverse Engineering**.

### Changed

- **Identidad total del fork**: CLI `ancleto-fre`, comandos `/fre-*`, skills `fre-*`, storage
  `.ancleto-fre/`, config `.ancleto-fre.rc`, servidor MCP `ancleto-fre-memory`, variables
  `ANCLETO_FRE_*`.
- **Instalación simplificada**: sin tiers ni Azure DevOps; el modelo es fijo por agente.
- **Banner**: se conserva la taza original; el wordmark pasa a `ANCLETO-FRE`.

### Removed

- Sistema de tiers (`normal` / `minimo` / `gratis`), `gratisModel` / Muse Spark y Azure DevOps.
- Documentación del upstream relativa a tiers/Azure (`optimizacion-de-tokens.md`, `BACKLOG.md`
  y los docs de `docs/` con identidad del upstream).
