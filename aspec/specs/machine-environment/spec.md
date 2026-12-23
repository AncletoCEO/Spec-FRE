# Spec: machine-environment

## Purpose

TBD

## Requirements

### Requirement: Artefacto de entorno de máquina no versionado

El sistema SHALL materializar el bloque de entorno de la máquina en `.ancleto-fre/machine-env.md`. El
bloque NO SHALL formar parte de `.ancleto-fre/working-context.md` ni de `AGENTS.md`, y
`templates/AGENTS.md` NO SHALL contener valores de la máquina.

El ciclo de vida SHALL garantizar que el path exacto no sea versionable sin gestionar el `.gitignore`
del proyecto: SHALL resolver la raíz del worktree y el prefijo del proyecto con
`git -C <projectRoot> rev-parse --show-toplevel` y `--show-prefix`, componer el patrón repo-root-relative
`<prefix>.ancleto-fre/machine-env.md` con separadores `/`, y comprobar/agregar la entrada exacta en la
exclusión local (`git rev-parse --git-path info/exclude`) con `git check-ignore --no-index`, preservando
byte a byte el contenido previo. La operación SHALL ser idempotente. Sin git o con `git` no disponible
NO SHALL escribir reglas y emitirá un warning no bloqueante. `ancleto-fre check` SHALL advertir, sin
cambiar su exit code, cuando `git ls-files` muestre el artefacto trackeado.

#### Scenario: Generación en repo que no ignora `.ancleto-fre/`

- **WHEN** se ejecuta `ancleto-fre init` en un repositorio git cuyo `.gitignore` no ignora `.ancleto-fre/`
- **THEN** se crea `.ancleto-fre/machine-env.md`
- **AND** `git check-ignore --no-index -q -- .ancleto-fre/machine-env.md` devuelve éxito
- **AND** `.gitignore` queda byte a byte sin cambios

#### Scenario: Proyecto en subdirectorio del repositorio

- **WHEN** se ejecuta `ancleto-fre install --project packages/app`
- **THEN** se crea `packages/app/.ancleto-fre/machine-env.md`
- **AND** la exclusión local contiene exactamente `packages/app/.ancleto-fre/machine-env.md`

#### Scenario: Proyecto sin git

- **WHEN** se ejecuta `ancleto-fre install --project` en un directorio que no es repositorio git
- **THEN** se crea `.ancleto-fre/machine-env.md`
- **AND** no se escribe ninguna regla de exclusión
- **AND** se reporta un warning no bloqueante

#### Scenario: Artefacto trackeado

- **WHEN** `.ancleto-fre/machine-env.md` figura en `git ls-files`
- **THEN** `ancleto-fre check` advierte nombrando el archivo sin cambiar su exit code

### Requirement: Generación y regeneración en el ciclo de vida

`ancleto-fre init`, `ancleto-fre install --project` y `ancleto-fre upgrade` SHALL generar o regenerar
`.ancleto-fre/machine-env.md` desde la detección local. La regeneración SHALL ser idempotente (misma
máquina y versión ⇒ contenido byte a byte idéntico, sin reescritura) y no destructiva (sólo escribe el
artefacto y la entrada de exclusión). Un fallo de generación o de exclusión SHALL reportarse como
warning no bloqueante y no abortar el ciclo de vida.

#### Scenario: Regeneración en `upgrade`

- **WHEN** cambió un hecho detectable de la máquina (p. ej. se instaló una herramienta) y se ejecuta `ancleto-fre upgrade`
- **THEN** el archivo regenerado refleja el hecho nuevo

#### Scenario: Segunda corrida sin cambios

- **WHEN** `ancleto-fre init` se ejecuta dos veces seguidas sin cambios en la máquina ni en la versión
- **THEN** el contenido no cambia y el archivo no se reescribe

### Requirement: Contenido mínimo del bloque

`.ancleto-fre/machine-env.md` SHALL declarar como mínimo: plataforma y release + arquitectura; shell
detectado con su variante de sintaxis (`unknown` si no se determina); fin de línea esperado y su fuente;
la lista fija de herramientas `rg`, `node`, `npm`, `git` y `python` con disponibilidad sí/no (resoluble
e invocable, no sólo presencia en `PATH`) y sin versión; el fallback en una línea para cada herramienta
no disponible; fecha de generación y versión de `ancleto-fre`; y una nota que declare el bloque como
pista de entorno. El bloque NO SHALL contener secretos, credenciales, tokens, el valor de `PATH` ni
versiones de herramientas.

#### Scenario: Herramienta no invocable

- **WHEN** `python` está en `PATH` pero no se puede invocar
- **THEN** figura como no disponible con su fallback en una línea

#### Scenario: Sin secretos ni PATH

- **WHEN** se inspecciona el contenido generado
- **THEN** no aparecen tokens, credenciales ni el valor de `PATH`

### Requirement: Sonda de invocabilidad de herramientas

La disponibilidad de cada herramienta SHALL determinarse con una sonda de invocación real, no por
presencia en `PATH`. Cuando la sonda observe un fallo, el sufijo aditivo `— bloqueado: <fallo saneado>`
SHALL agregarse al fallback; `<fallo saneado>` SHALL derivarse de la primera línea no vacía de `stderr`
(o del error de arranque), libre de secuencias ANSI/OSC y caracteres de control, espacios colapsados y
máximo 200 caracteres. La sonda NO SHALL volcar la salida estándar del candidato en el bloque.

#### Scenario: Fallo de invocación reportado sin volcar stdout

- **WHEN** un candidato falla al invocarse
- **THEN** el fallback incluye `— bloqueado:` con el fallo saneado y no incluye su stdout

### Requirement: Origen y declaración del shell

El shell SHALL detectarse con su variante que cambia la sintaxis (Windows PowerShell 5.1, PowerShell 7,
cmd, bash/Git Bash/MSYS, bash/WSL y shells POSIX reconocidos) y SHALL declararse `unknown` cuando no se
pueda determinar. El origen de la detección SHALL quedar declarado en el bloque.

#### Scenario: Shell desconocido

- **WHEN** no se puede determinar el shell
- **THEN** el bloque lo declara `unknown` en lugar de inventar un valor

### Requirement: Entrega a subagentes y precedencia

El bloque `.ancleto-fre/machine-env.md` SHALL entregarse a todos los subagentes con `bash` habilitado y
SHALL declarar su precedencia frente a instrucciones genéricas de entorno (la pista local prevalece para
hechos de la máquina). NO SHALL modificar el working-context ni el techo de lecturas del orquestador.

#### Scenario: Subagente con bash recibe el bloque

- **WHEN** un subagente con `bash` habilitado se ejecuta
- **THEN** su contexto incluye el bloque de entorno de máquina con la precedencia declarada

#### Scenario: Independencia del working-context

- **WHEN** se regenera el bloque de entorno
- **THEN** `.ancleto-fre/working-context.md` no cambia por esa regeneración
