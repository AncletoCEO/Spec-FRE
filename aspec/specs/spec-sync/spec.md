# Spec: spec-sync

## Purpose

TBD

## Requirements

### Requirement: Merge determinístico de delta specs sobre specs canónicos existentes

The system SHALL aplicar el delta spec de un change sobre el spec canónico de la misma capability por
título exacto de `### Requirement:` mediante `ancleto-fre specs merge --change <slug>`. SHALL soportar
`## ADDED Requirements`, `## MODIFIED Requirements`, `## REMOVED Requirements` y
`## RENAMED Requirements`, NO SHALL modificar requirements no mencionados y SHALL escribir únicamente
`aspec/specs/<capability>/spec.md` de las capabilities presentes en el delta.

Cuando `aspec/specs/<capability>/spec.md` no existe y el delta de esa capability tiene al menos un
requirement y todas sus operaciones son `ADDED`, el comando SHALL crear la spec canónica con la
plantilla determinística `# Spec: <capability>`, `## Purpose` con `TBD`, `## Requirements` y los
bloques `ADDED` en orden. En cualquier otro caso de capability ausente SHALL fallar cerrado con
`canonical spec not found`. `MODIFIED` SHALL reemplazar el bloque completo (cuerpo y escenarios);
`REMOVED` SHALL eliminar el bloque y ser no-op si ya no existe; `ADDED` SHALL insertar el bloque dentro
de `## Requirements` y ser no-op si el título ya existe con el mismo contenido; `RENAMED` SHALL
renombrar `FROM` a `TO` y ser no-op si `TO` ya existe.

El delta SHALL poder comenzar con a lo sumo un H1 a columna 0 (cualquier título), ignorado, seguido de
blancos opcionales y de la primera sección `## ` reconocida; un segundo H1 o una línea no vacía no-H1
antes de la primera sección SHALL ser fail-closed. `ADDED` SHALL insertar exactamente una línea en
blanco entre el bloque y la siguiente sección, y al final del archivo sin línea en blanco extra. Una
sección `## RENAMED Requirements` vacía SHALL ser no-op válido.

#### Scenario: Aplicación de las cuatro operaciones por título exacto

- **WHEN** el delta contiene requirements bajo `ADDED`, `MODIFIED`, `REMOVED` y `RENAMED`
- **THEN** cada operación se aplica sobre el requirement cuyo título coincide exactamente
- **AND** los requirements canónicos no mencionados quedan sin cambios

#### Scenario: Capability nueva con delta ADDED-only crea la spec canónica

- **WHEN** el delta corresponde a una capability sin spec canónico y contiene al menos un requirement bajo `## ADDED Requirements` sin otras operaciones
- **THEN** el comando sale con exit 0 y crea `aspec/specs/<capability>/spec.md` con `# Spec: <capability>`, `## Purpose` `TBD`, `## Requirements` y los bloques `ADDED`
- **AND** el resto de `aspec/specs/**` queda sin cambios

#### Scenario: MODIFIED reescribe cuerpo y escenarios

- **WHEN** un delta declara `MODIFIED` para un requirement existente
- **THEN** el bloque canónico completo se reemplaza por el bloque del delta sin fusión parcial

#### Scenario: Preámbulo H1 estructural

- **WHEN** el delta empieza con un único H1 a columna 0 seguido de una sección reconocida
- **THEN** el preámbulo se ignora y las operaciones se aplican
- **AND** un segundo H1 o contenido suelto previo a la primera sección produce exit 2 sin escribir

### Requirement: Idempotencia del merge de specs

The system SHALL ser idempotente: dos ejecuciones consecutivas del mismo
`ancleto-fre specs merge --change <slug>` SHALL producir cada spec canónico byte a byte idéntico, y una
corrida cuyo plan no contiene cambios SHALL no escribir ningún archivo.

#### Scenario: Segunda corrida byte a byte idéntica

- **WHEN** se ejecuta el mismo merge dos veces consecutivas
- **THEN** el contenido de cada `aspec/specs/<capability>/spec.md` resultante es byte a byte idéntico
- **AND** la segunda corrida no agrega, duplica ni reordena requirements

#### Scenario: Plan vacío no escribe

- **WHEN** todas las operaciones resultan no-op
- **THEN** el comando reporta éxito sin escribir y el contenido y `mtime` quedan inalterados

### Requirement: Fail-closed ante ambigüedad o delta inválido

The system SHALL rechazar con exit code 2 y cero escrituras toda condición que no pueda aplicarse sin
ambigüedad, nombrando capability, requirement y motivo. Condiciones fail-closed: 0 o ≥2 requirements
con el título exacto; `MODIFIED`/`RENAMED` sin bloque o cuerpo; `ADDED` de título existente con
contenido distinto; `RENAMED` con ambos o ninguno de `FROM`/`TO` presentes; `FROM`/`TO` faltantes;
capability sin spec canónico cuyo delta no sea exclusivamente `ADDED` con al menos un requirement; 0 o
≥2 change dirs para el slug; bloque malformado; y `--change archive` o un slug que resuelva al
contenedor `aspec/changes/archive` (detectado por identidad de path, no por `proposal.md`). Una sección
de operación vacía es no-op válido. Ante cualquier falla, ninguna capability del lote se escribe.

**Guard de heading de delta en la spec canónica.** Toda spec canónica que el comando pudiera modificar
NO SHALL contener un heading ATX a columna 0 de `## ADDED Requirements`, `## MODIFIED Requirements`,
`## REMOVED Requirements` o `## RENAMED Requirements`. El guard SHALL cubrir los cuatro tipos, evaluarse
en la fase de plan, y bloquear todo el lote con exit 2 y cero escrituras nombrando la capability y el
heading ofensor; `--dry-run` produce el mismo exit 2. Un delta bajo `aspec/changes/**/specs/**` que
contenga esos headings sigue parseando como delta válido.

#### Scenario: Título ambiguo o inexistente

- **WHEN** un requirement buscado no coincide o coincide con dos o más headings canónicos
- **THEN** el comando sale con exit 2 nombrando capability, requirement y motivo
- **AND** ningún spec canónico se escribe

#### Scenario: Capability inexistente con delta no-ADDED

- **WHEN** el delta corresponde a una capability sin spec canónico e incluye `MODIFIED`, `REMOVED`, `RENAMED` o no tiene `ADDED`
- **THEN** el comando sale con exit 2 nombrando `canonical spec not found` y no crea la spec

#### Scenario: Contenedor archive no es un change

- **WHEN** se ejecuta `ancleto-fre specs merge --change archive`
- **THEN** el comando sale con exit 2 sin escribir, también con `--dry-run`

#### Scenario: Heading de delta en la canónica bloquea el lote

- **WHEN** una spec canónica contiene `## ADDED Requirements` (o cualquier heading de delta)
- **THEN** el comando falla cerrado con exit 2, nombra la capability y el heading, y no escribe ningún spec del change

### Requirement: Dry-run sin escrituras en specs merge

The system SHALL soportar `--dry-run`, que computa y reporta el plan sin escribir, con los mismos
códigos de salida (0 aplicable, 2 fail-closed). `--json` SHALL emitir el plan o el resultado en
formato legible por máquina.

#### Scenario: Dry-run no escribe specs

- **WHEN** se ejecuta `ancleto-fre specs merge --change <slug> --dry-run`
- **THEN** se reporta el plan por capability y operación sin escribir
- **AND** el contenido y `mtime` de todos los specs canónicos quedan inalterados

#### Scenario: Dry-run de capability nueva no crea directorio

- **WHEN** se hace dry-run de un delta `ADDED`-only para una capability sin spec canónico
- **THEN** sale con exit 0 y reporta la creación planificada sin crear archivo ni directorio

### Requirement: Alcance acotado del comando specs merge

The system SHALL limitar las escrituras a `aspec/specs/<capability>/spec.md` de las capabilities
presentes en el delta, creando sólo la spec de una capability ausente cuando el delta es exclusivamente
`ADDED` con al menos un requirement. NO SHALL modificar los archivos delta, la carpeta del change, la
memoria, el seed, `package.json`, `specs check` ni el affected-set.

#### Scenario: Escritura limitada a los specs canónicos del delta

- **WHEN** se ejecuta un merge exitoso
- **THEN** los únicos archivos escritos son los `aspec/specs/<capability>/spec.md` del delta
- **AND** los archivos delta, `.ancleto-fre/memory.db`, el seed y `package.json` quedan sin cambios

### Requirement: Validación estructural de delta specs de changes activos

La suite de tests declarada (`npm test`) SHALL validar la estructura de todo delta spec bajo
`aspec/changes/<change>/specs/<capability>/spec.md` de los changes activos con la misma gramática que
`ancleto-fre specs merge --change <slug>`. Un delta inválido SHALL hacer fallar la suite. El barrido
SHALL excluir `aspec/changes/archive` por identidad del nombre de la entrada.

#### Scenario: Delta malformado detectado antes del archive

- **WHEN** un change activo tiene un delta spec que la gramática del merge rechaza
- **THEN** la suite de tests falla

#### Scenario: Archive excluido del barrido

- **WHEN** un delta bajo `aspec/changes/archive/**` no pasa la gramática
- **THEN** no se evalúa ni se reporta por este guard
