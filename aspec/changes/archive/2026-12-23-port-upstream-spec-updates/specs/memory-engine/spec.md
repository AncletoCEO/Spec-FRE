# Spec: memory-engine

## ADDED Requirements

### Requirement: Refs normalizadas materializadas en el contenido del nodo

El camino único de escritura (`recordNode`) SHALL normalizar las refs `change:`, `spec:` y `path:`
dentro de `content` y validarlas de forma fail-closed. La única exención SHALL ser
`context.source === 'runtime'`; `cli:import` queda fuera del camino de escritura normalizado y
conserva LWW. Una ref inválida NO SHALL persistirse.

#### Scenario: Ref normalizada al registrar

- **WHEN** se registra un nodo con una ref `change:mi-slug` en `content`
- **THEN** la ref se normaliza y valida antes de persistir

#### Scenario: Ref inválida falla cerrado

- **WHEN** se registra un nodo con una ref `spec:` a un heading inexistente o mal formada
- **THEN** la escritura se rechaza sin crear ni superseder el nodo

### Requirement: Resolución de refs `change:`, `spec:` y `path:` con unicidad

El sistema SHALL resolver refs `change:<slug>` (anclada a `YYYY-MM-DD-<slug>` pero con el slug sin
prefijo de fecha), `spec:<capability>#<heading>` por heading canónico exacto y `path:<ruta>`
normalizando separadores y `.`. La resolución SHALL reportar `inexistente` cuando no encuentra un
único destino y `ambiguo (<n> coincidencias)` cuando encuentra más de uno, sin adivinar.

#### Scenario: Path con separadores Windows/Linux

- **WHEN** una ref `path:` apunta a un archivo existente con `/` o `\` y `.`
- **THEN** la resolución normaliza la ruta y la encuentra existente

#### Scenario: Ambigüedad reportada

- **WHEN** dos changes matchean el mismo slug de ref `change:`
- **THEN** la resolución reporta `ambiguo (2 coincidencias)` y no elige uno

### Requirement: Rechazo de secretos en el camino de escritura

El camino de escritura de memoria SHALL rechazar credenciales/secretos detectables sin eco del valor
rechazado.

#### Scenario: Secreto rechazado sin eco

- **WHEN** un nodo contiene un token que coincide con un patrón de credencial
- **THEN** la escritura se rechaza y el mensaje no incluye el valor del secreto

### Requirement: Idempotencia de reescritura idéntica en `recordNode`

Reescribir una `memory_key` existente con `type`, `scope`, `content` y `justification` idénticos SHALL
ser no-op (`superseded: 0`) y devolver los valores persistidos. Cualquier diferencia SHALL superseder.

#### Scenario: Reescritura idéntica no crea nodo

- **WHEN** se llama `recordNode` con los mismos campos de un nodo activo existente
- **THEN** no se inserta nodo nuevo ni se marca el existente como superseded
- **AND** el resultado devuelve los valores persistidos

### Requirement: Render del bloque proactivo sin el bloque `refs:`

El bloque `<ProjectMemoryRules>` SHALL renderizar sólo la prosa de la regla y NO SHALL incluir el
bloque `refs:` dentro de la regla inyectada.

#### Scenario: Regla con refs se inyecta sin refs

- **WHEN** una regla activa de scope `project` tiene bloque `refs:`
- **THEN** el bloque `<ProjectMemoryRules>` muestra la prosa sin el bloque `refs:`

### Requirement: Orden determinístico de inyección de reglas y manifiesto de overflow

La inyección de reglas en `<ProjectMemoryRules>` SHALL ordenarse de forma determinística por scope,
anclaje declarado, recencia y `memory_key`. El presupuesto del bloque SHALL incluir el aviso; las
reglas omitidas SHALL listarse en `<ContextOverflowWarning>` con tope de 40 claves y sufijo `+N`.

#### Scenario: Overflow lista las omitidas con tope

- **WHEN** más reglas de las que entran en el presupuesto quedan fuera del bloque
- **THEN** `<ContextOverflowWarning>` nombra las omitidas hasta 40 y usa el sufijo `+N` para el resto

#### Scenario: El presupuesto incluye el aviso

- **WHEN** el aviso de overflow se agrega al bloque
- **THEN** el total del bloque no supera `maxTokens × CHARS_PER_TOKEN`

### Requirement: Recall task-aware con orden total, preview expandible y keys requeridas

`searchMemory` SHALL ordenar de forma total y determinística por
`required → bm25 ascendente → anclaje → scope → memory_key` (sin `rowid`), devolver por defecto un
preview literal de hasta 240 caracteres con `content_truncated` y `limit` default 5, expandir el
payload completo con `expand: true` y claves puntuales con `keys`. `required` SHALL promover la
`memory_key` al frente y fallar explícitamente si excede `limit` o no entra en el presupuesto.

#### Scenario: Match BM25 sube al frente

- **WHEN** dos reglas cumplen el filtro y una tiene mejor score BM25
- **THEN** el orden resultante es determinístico y BM25 manda antes que el desempate por anclaje/scope

#### Scenario: Preview truncado

- **WHEN** se consulta sin `expand` sobre un nodo cuyo `content` supera 240 caracteres
- **THEN** el resultado devuelve el prefijo literal de hasta 240 caracteres con `content_truncated: true`

#### Scenario: `required` fuera de presupuesto falla

- **WHEN** se pasa `required` con una `memory_key` ausente, inactiva o que no entra en el presupuesto
- **THEN** la llamada falla explícitamente nombrando la `memory_key`

### Requirement: Conjunto crítico estable del working-context

`.ancleto-fre.rc` SHALL declarar `memory.criticalKeys` como lista de `memory_key` que se inyectan
primero, en el orden declarado, mientras el relleno determinístico cubre el resto. Si una clave
crítica no existe, está inactiva o no entra en el presupuesto, el sistema SHALL fallar de forma
explícita nombrando la clave y NO SHALL sobrescribir un working-context previo.

#### Scenario: Crítica ausente falla explícita

- **WHEN** `memory.criticalKeys` incluye una clave que no existe
- **AND** se ejecuta `ancleto-fre memory context`
- **THEN** el comando sale con código distinto de cero nombrando la clave
- **AND** el `.ancleto-fre/working-context.md` previo no se sobrescribe

#### Scenario: Claves críticas van primero

- **WHEN** `memory.criticalKeys` declara `[k2, k1]` y ambas existen
- **THEN** el bloque inyecta `k2` antes que `k1` y luego el relleno determinístico

### Requirement: Presupuesto del working-context configurable

El tope de tokens del working-context SHALL resolverse por precedencia
`ANCLETO_FRE_WORKING_CONTEXT_TOKENS` (env) → `memory.maxTokens` (`.ancleto-fre.rc`) → default de
4000 tokens (16000 chars). `0` o `"unlimited"` desactivan el tope. `required`/`criticalKeys` SHALL
seguir siendo fail-closed.

#### Scenario: Precedencia de configuración

- **WHEN** existen env y `memory.maxTokens` con valores distintos
- **THEN** el presupuesto usa el valor del env

#### Scenario: Sin tope explícito

- **WHEN** el presupuesto se configura `0` o `"unlimited"`
- **THEN** no se aplica tope de tokens al bloque

### Requirement: Serialización de escritores concurrentes sobre la base de memoria

Los writers de `.ancleto-fre/memory.db` SHALL serializar la adquisición del lock con retry acotado
(3 intentos con backoff de 200/600 ms) por encima de `busy_timeout` y `BEGIN IMMEDIATE`, y fallar con
el error nombrado `MEMORY_DB_BUSY` en lugar de un `SQLITE_BUSY` crudo.

#### Scenario: Escrituras concurrentes no se pierden

- **WHEN** varios procesos escriben nodos distintos de forma concurrente
- **THEN** todas las escrituras confirmadas persisten
- **AND** hay un único nodo activo por `memory_key`

#### Scenario: Presupuesto de retry agotado

- **WHEN** el lock no se obtiene dentro del retry
- **THEN** el error es `MEMORY_DB_BUSY` y no un `SQLITE_BUSY` crudo

### Requirement: Frescura y staleness del working-context tras escrituras CLI

`ancleto-fre memory import` SHALL regenerar `.ancleto-fre/working-context.md` por el mismo camino de
render (`refreshWorkingContext`). El CLI SHALL reportar staleness o ausencia del artefacto.

#### Scenario: Import refresca el working-context

- **WHEN** se ejecuta `ancleto-fre memory import backup.json`
- **THEN** `.ancleto-fre/working-context.md` se regenera desde la memoria activa

#### Scenario: Staleness detectada

- **WHEN** el working-context está desactualizado respecto de la memoria activa
- **THEN** el CLI lo reporta de forma explícita

### Requirement: Working-context compacto con críticas en prosa e índice

`.ancleto-fre/working-context.md` SHALL renderizar las reglas críticas en prosa y el resto como
índice compacto de reglas activas, manteniendo el contrato de lectura del MCP
`ancleto-fre-memory`.

#### Scenario: Reglas no críticas como índice

- **WHEN** existen reglas activas que no son críticas
- **THEN** el working-context las lista en el índice compacto y no con su prosa completa

### Requirement: Compatibilidad del MCP de memoria con la frontera de evidencia del fork

El MCP `ancleto-fre-memory` NO SHALL exponer la clave `source` en los `inputSchema` de sus tools
(`test/mcp.test.js` lo guarda); los `findings` de RE viven en la tabla aditiva de evidencia. El port
del motor de memoria NO SHALL romper esa frontera ni las tablas de `evidence-memory`.

#### Scenario: El guard de la frontera sigue verde

- **WHEN** se ejecuta `npm test`
- **THEN** `test/mcp.test.js` pasa y ningún `inputSchema` del MCP de memoria contiene `source`
- **AND** las pruebas de `evidence-memory` siguen verdes
