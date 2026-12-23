# Spec: prompt-contracts

## Purpose

TBD

## Requirements

### Requirement: El proposal registra las decisiones con su alternativa descartada

Todo `proposal.md` generado SHALL incluir `## Decisiones` con una entrada por decisión durable usando
el bloque canónico (`memory_key`, `Elección`, `Descartado`, `Justificación`, `Refs`, `Estado`) o la
forma de una línea `decisión | alternativa descartada | por qué | fuente/evidencia`. `Estado` SHALL ser
uno de `propuesto`, `aprobado`, `enmendado`, `descartado`. El shape SHALL declararse una sola vez en
`agents/spec-writer.md` y referenciarse desde las skills `fre-propose`, `fre-ff`, `fre-continue`,
`fre-new`, `fre-onboard` y `fre-upgrade`. El slot se completa también durante la implementación ante
un tradeoff no anticipado.

#### Scenario: Proposal generado con decisiones

- **WHEN** una skill generadora produce un `proposal.md` con decisiones durables
- **THEN** el archivo incluye `## Decisiones` con el shape canónico o la forma de una línea equivalente

#### Scenario: Decisión trivial no se registra

- **WHEN** la elección fue obvia y sin alternativa descartada relevante
- **THEN** no se agrega una entrada en `## Decisiones`

### Requirement: El checkpoint de aprobación aprueba el contrato del cambio

El checkpoint posterior a `@spec-writer` SHALL aprobar el contrato del cambio —intención, alcance,
`Requirement` nuevo o existente, riesgos, decisión de arquitectura si aplica, validación prevista y
paths autorizados— en menos de una pantalla, sin enumerar documentos ni depender de `design.md`.

#### Scenario: Aprobación en una pantalla

- **WHEN** el orquestador presenta el resultado de `@spec-writer`
- **THEN** el checkpoint muestra el contrato mencionado y no enumera documentos

### Requirement: Retiro de `design.md` y `context.md` sin artifact sucesor

Los generadores de change nuevo NO SHALL emitir `design.md` ni `context.md`; las decisiones de diseño
durables viven en `proposal.md ## Decisiones`. Los consumidores los tratan como legado opcional;
`fre-archive` SHALL mover el change sin modificarlos y NO SHALL borrar `context.md` en changes
legados.

#### Scenario: Change nuevo no genera design ni context

- **WHEN** se crea un change nuevo con las skills generadoras
- **THEN** no se crean `design.md` ni `context.md`

#### Scenario: Change legado se archiva sin tocarlo

- **WHEN** se archiva un change legado que tiene `context.md`
- **THEN** el archivo se mueve sin modificaciones

### Requirement: Clasificación de conformidad frente a cambio funcional

El flujo SHALL discriminar de forma explícita entre un change de conformidad (sin delta funcional) y
un cambio funcional. Para conformidad, `@spec-writer` NO SHALL generar `specs/` y el archive SHALL ser
un no-op que deja una cita `spec:<capability>#<requirement>` resoluble y relevante. El criterio SHALL
ser compartido por `agents/orchestrator.md`, `skills/triage-clarifier`, `skills/fre-workflow` y
`skills/fre-continue`.

#### Scenario: Change de conformidad sin specs

- **WHEN** un change solo corrige conformidad respecto de un requirement existente
- **THEN** `@spec-writer` no genera el directorio `specs/` del change
- **AND** el archive registra la cita `spec:<capability>#<requirement>`

#### Scenario: Cambio funcional sí tiene delta

- **WHEN** el change altera comportamiento especificado
- **THEN** se genera `specs/<capability>/spec.md` con el delta correspondiente

### Requirement: Sync de delta al archivar ruteado por specs merge con orden endurecido

`fre-archive` y `fre-bulk-archive` SHALL rutear el sync de delta exclusivamente por
`ancleto-fre specs merge --change <slug>`. El orden SHALL ser: merge/sync → preflight de solo lectura
→ promoción de `## Decisiones` aprobadas → move → commit. Una falla de promoción NO SHALL mover el
change; una falla de move posterior a la promoción SHALL reportar `memoria promovida; NO archivado`
(`memory promoted; NOT archived`).

#### Scenario: Archive con merge fallido no mueve el change

- **WHEN** `specs merge` falla cerrado durante el archive
- **THEN** el change no se mueve y no se promociona memoria

#### Scenario: Move fallido después de promocionar

- **WHEN** la promoción de memoria tuvo éxito y el move del change falla
- **THEN** el reporte indica `memoria promovida; NO archivado`

### Requirement: Promoción al archivar sólo de decisiones duraderas aprobadas

Al archivar, `@memory-keeper` SHALL promover sólo las decisiones de `proposal.md ## Decisiones` que
tengan `memory_key` propia y `Estado: aprobado`, con preflight del lote. Sin candidatos NO SHALL
escribir ni delegar. La promoción SHALL correr después del merge de specs; gate en `fre-archive`,
`fre-bulk-archive` y `fre-verify`.

#### Scenario: Sin candidatos no escribe memoria

- **WHEN** el proposal no tiene decisiones con `memory_key` y `Estado: aprobado`
- **THEN** `@memory-keeper` no escribe ni delega

#### Scenario: Promoción tras el merge

- **WHEN** hay decisiones aprobadas y `specs merge` terminó con éxito
- **THEN** las decisiones se registran en `.ancleto-fre/memory.db` antes del move del change

### Requirement: Ownership de commit, merge y push

`@coder` SHALL ser el único agente que commitea y sólo los paths nombrados en el checkpoint. `git push`
SHALL estar denegado como capacidad en toda definición con `bash`; el merge requiere aprobación
explícita del usuario caso por caso. `task` SHALL declararse en las diez definiciones de agente, `true`
sólo en el orquestador. Ningún agente SHALL borrar una carpeta de change; `@spec-writer` no recibe
capacidad de borrado.

#### Scenario: Coder commitea sólo paths autorizados

- **WHEN** `@coder` cierra una tarea con commit
- **THEN** sólo commitea los paths nombrados en el checkpoint

#### Scenario: Push denegado

- **WHEN** un agente con `bash` intenta `git push`
- **THEN** la capacidad está denegada en su definición

### Requirement: Intake de sesión con estado del árbol y changes activos

El orquestador SHALL detectar changes activos en `aspec/changes/` excluyendo `archive/` y reportarlos
sólo si difieren del solicitado; SHALL delegar un único `git status --short` a `@technical-discovery`
cuando el pedido toca el estado del repo y no emitir salida si no hay nada que reportar. Los archivos
nombrados explícitamente por el usuario quedan exentos del techo de lecturas hasta 5 por mensaje.

#### Scenario: Change activo no solicitado se reporta

- **WHEN** existen changes activos distintos del solicitado
- **THEN** el intake los reporta

#### Scenario: Sin cambios en el repo no hay salida

- **WHEN** el árbol está limpio y el pedido no toca el estado del repo
- **THEN** el intake no emite salida

### Requirement: Política de validaciones declarativa por proyecto

Las validaciones SHALL declararse en `PRODUCT.md` sección `## Project Commands`; el sistema SHALL
correr sólo lo declarado, saltear y registrar lo ausente y nunca inventar comandos. Sin formatter
declarado, el format check SHALL ser `not-configured`.

#### Scenario: Proyecto sin formatter

- **WHEN** `PROJECT.md ## Project Commands` no declara formatter
- **THEN** el format check reporta `not-configured` y no inventa una herramienta

### Requirement: affected-set determinístico por grafo de imports

El sistema SHALL calcular el affected-set de forma determinística por grafo de imports
(`src/core/affected-set.js`) y publicar el plan de selección de tests con manifiesto cerrado; el
consumidor `npm run test:affected` SHALL caer fail-closed a la suite completa cuando no pueda
seleccionar.

#### Scenario: Imports dinámicos no resolubles

- **WHEN** un archivo importa un módulo relativo irresoluble o dinámico no analizable
- **THEN** el affected-set lo clasifica como `unresolved`

### Requirement: Evidencia `file:line`, change diff del tester y reglas destiladas

`@documenter` SHALL citar `archivo:línea` en cada afirmación actualizada o confirmada. `@tester` SHALL
devolver un `change diff` (`-U3`, tope de 200 líneas, truncamiento declarado) que `@reviewer` consume
como evidencia manteniendo `bash: false`. Las reglas de memoria del proyecto SHALL destilarse por
delegación (5 reglas / 1500 bytes).

#### Scenario: Documenter cita archivo y línea

- **WHEN** `@documenter` actualiza o confirma una afirmación
- **THEN** la afirmación incluye una cita `archivo:línea`

#### Scenario: Tester devuelve change diff acotado

- **WHEN** `@tester` retorna un diff mayor a 200 líneas
- **THEN** el diff se trunca de forma declarada y conserva `-U3`
