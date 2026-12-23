# Spec: cli-diagnostics

## Purpose

TBD

## Requirements

### Requirement: Semántica por segmentos de los patrones de exclusión del discovery

El sistema SHALL interpretar los globs de `discovery.exclude` (`.ancleto-fre.rc`) tokenizando por
segmentos `**/`, `/**`, `**`, `*` y `?` con anclaje conservado y escapando los metacaracteres regex
restantes. Los tokens `**` NO SHALL compilarse como cuantificadores regex sin escapar. El patrón
SHALL aplicarse al path relativo con separadores normalizados.

#### Scenario: Patrón `**/*.test.*` excluye archivos reales

- **WHEN** `discovery.exclude` contiene `**/*.test.*` y existe `test/cli.test.js`
- **THEN** el archivo queda excluido del discovery
- **AND** un archivo no coincidente como `src/cli/index.js` permanece incluido

#### Scenario: El matcher cachea el `RegExp` compilado por glob

- **WHEN** el mismo patrón se evalúa contra varios paths
- **THEN** el `RegExp` se compila una sola vez por string exacto de glob
- **AND** la semántica de matching no cambia

#### Scenario: Metacaracteres fuera de los tokens se escapan

- **WHEN** un glob contiene `.` o `+` fuera de `**/`, `/**`, `**`, `*`, `?`
- **THEN** esos caracteres se matchean literalmente y no como metacaracteres regex

### Requirement: Frescura del seed excluye rutas efímeras, derivadas, gitignored y bumps de versión

El cálculo de frescura de `ancleto-fre discovery --check` SHALL excluir: todo lo que está bajo
`.ancleto-fre/`, el `.discovery-map.json` de la raíz, las rutas gitignored (p. ej.
`documentation/**`, `audit logs/**`) y el `version` de primer nivel de `package.json` (normalizado a
hash semántico aditivo). Un mismatch de hash SHALL resolverse como `READY` sólo cuando cambió al
menos una ruta y todas las rutas cambiadas son efímeras; un mismatch con cero rutas cambiadas SHALL
ser `STALE`.

#### Scenario: Cambios de memoria no ensucian el seed

- **WHEN** solo cambia un archivo bajo `.ancleto-fre/`
- **AND** se ejecuta `ancleto-fre discovery --check`
- **THEN** el resultado es `READY`

#### Scenario: Bump de versión del paquete no es material

- **WHEN** solo cambia `package.json.version` respecto del estado de frescura
- **AND** se ejecuta `ancleto-fre discovery --check`
- **THEN** el estado no cambia de forma material

#### Scenario: `seedMapPresent` se reporta en todos los estados

- **WHEN** se ejecuta `ancleto-fre discovery --check` en estado `MISSING`, `FRESH`, `STALE` o `PARTIAL`
- **THEN** el JSON incluye `seedMapPresent` como booleano

#### Scenario: `seed-map.json` inválido no rompe la clasificación

- **WHEN** el `seed-map.json` tiene un campo `docs` que no es un objeto plano
- **THEN** se reporta como seed-map inválido

### Requirement: Manejo de `--help` sin ejecución en subcomandos que mutan estado

En `install`, `update`, `upgrade`, `init`, `memory`, `import`, `export`, `mcp`, `specs`,
`specs merge`, `projects` y `list --projects`, el flag `--help`/`-h` SHALL imprimir el uso en stdout
y salir con código 0 sin ejecutar ni escribir nada. `discovery --help` y la ayuda global conservan su
comportamiento.

#### Scenario: `--help` en subcomando mutante no escribe

- **WHEN** se ejecuta `ancleto-fre memory --help` o `ancleto-fre specs merge --help`
- **THEN** se imprime el uso en stdout y el proceso sale con código 0
- **AND** no se crea ni modifica ningún archivo
