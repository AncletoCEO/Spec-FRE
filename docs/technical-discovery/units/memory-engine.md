---
node: units/memory-engine
kind: dossier
read_when: "motor de memoria (SQLite+FTS5), nodo finding, working-context, ops export/import/gc"
generatedAt: 2026-10-15T00:00:00Z
pluginVersion: 0.1.0
skillVersion: '2.3'
---

# Dossier — Motor de memoria (`src/core/memory/**`)

## Responsabilidades

Persistir reglas, decisiones y hallazgos del proyecto en SQLite nativo con búsqueda FTS5, y exponerlos
al IDE como tools MCP.

## Componentes

- `database.js`: abre `.ancleto-fre/memory.db`, PRAGMAs (WAL, foreign_keys), **migraciones**
  (`memory_nodes` + `superseded_at` + `memory_fts`; `findings` + `findings_fts` con `content_rowid='id'` y triggers),
  y `runImmediateTransaction`/`runReadTransaction` con retry acotado (`MEMORY_DB_BUSY`).
- `engine.js`: `buildWorkingContext` (orden determinístico, críticas, presupuesto configurable),
  `searchMemory` BM25-first task-aware (preview/`expand`/`keys`/`required`), refs normalizadas/validadas/resueltas,
  idempotencia de `recordNode`, supersesión atómica por `memory_key`, `exportActive`/`importNodes`/`classifyImport`/
  `gcSuperseded`/`merge`/`consolidate`/`repairRefs`; y el bloque de **findings** (`recordFinding`,
  `searchFindings`, `markStaleFindings`, `promoteFinding`).
- `tools.js` + `mcp-server.js`: MCP `ancleto-fre-memory` con `searchMemory`, `recordRule`, `recordDecision`.
- `working-context.js`: render compartido (día-cero/día-con-reglas), presupuesto `ANCLETO_FRE_WORKING_CONTEXT_TOKENS`
  → `memory.maxTokens` → 4000, claves críticas y detección de staleness de `.ancleto-fre/working-context.md`.
- `doctor.js`: **read-only por defecto** (5 checks, incluido `Refs de nodos activos`); `--rebuild` es la única vía de escritura.
- `snapshot.js` (`VACUUM INTO` con historial), `status.js` (gap de memoria tras clone), `curation.js` (curaduría read-only).
- `src/cli/commands/memory.js`: subcomandos `context|list|doctor|export|import|gc|snapshot|merge|consolidate|curate|repair|status|search|record`.
- Las tablas de `evidence-memory` (`findings`/`findings_fts`) se preservan; el MCP `ancleto-fre-memory` no expone `source`.

## Reglas y distinciones

- **Memoria del repo vs del agente**: `.ancleto-fre/memory.db` es del repo (compartible); engram es del
  agente (sesión). Una entrada vive en una sola.
- **`memory_nodes.source`** = procedencia de escritura **runtime-owned** (auditoría); **no** se expone
  en los `inputSchema` del MCP de memoria.
- **`findings.source`/`findings.tool`** = provenance del **caller** (obligatoria); se exponen por el
  MCP de RE.
- `findings` es **aditivo**: no modifica `memory_nodes` ni sus tools.

## Paths clave

`src/core/memory/database.js`, `engine.js`, `tools.js`, `mcp-server.js`, `working-context.js`, `doctor.js`, `snapshot.js`, `status.js`, `curation.js`, `src/cli/commands/memory.js`.
