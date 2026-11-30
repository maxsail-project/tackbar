# Contributing to TackBar

Thanks for your interest. TackBar is an open-source project running a controlled real-sailing pilot, so contributions are welcome but follow a small process. / Gracias por tu interés. TackBar es un proyecto open-source con un piloto controlado en navegaciones reales, así que las contribuciones son bienvenidas pero siguen un proceso breve.

---

## English

### Reporting a bug or proposing an improvement

1. Search the [open Issues](https://github.com/maxsail-project/tackbar/issues) first.
2. If nothing matches, open a new Issue with the **Product / Engineering Increment** form. It asks for the problem and evidence, the goal, scope and non-goals, and acceptance criteria. Fill in what you know; maintainers refine the rest.
3. Maintainers apply the labels (one of `group:product`, `group:analytics` or `group:operations`, plus `bug` or `research` when it applies) and the `[#id]` title prefix.

An Issue's **Status** describes how well defined the work is. It does not mean the work is approved: implementation starts only after the product owner approves it.

For the collaboration method, see the [playbook](docs/playbook.md). To start or resume work on an Issue, follow the [Issue-start workflow](docs/workflows/change-issue.md).

### Pull requests

Please open or comment on an Issue before starting work, so the scope can be agreed first. A pull request should reference its Issue and stay within the approved scope. Behavior is specified in [`docs/current`](docs/current/index.md); changes that alter it should update the matching document.

### Working with AI coding agents

- **Rules:** Codex reads [`AGENTS.md`](AGENTS.md) directly; Claude Code loads it through [`CLAUDE.md`](CLAUDE.md). Follow the applicable repository instructions and [Issue-start workflow](docs/workflows/change-issue.md).
- **Governed flow:** The product owner authorizes an Issue that is `Ready for implementation` with no open decisions, then starts it with `Implement #N`. The agent follows the [Issue-start workflow](docs/workflows/change-issue.md); the coordinator presents the completed [implementation handoff](docs/workflows/implementation-handoff.md) before delegating to a separate implementation agent. An independent reviewer reviews the diff, the agent reports the template's `git status --short` output and checks, and the product owner accepts the result. See [implementation start](AGENTS.md#implementation-start) and the [report template](docs/workflows/implementation-handoff.md#report).
- **Git authority:** Normal Git actions remain human-controlled. Issue-scoped continuous mode requires explicit product-owner authorization recorded in an owner-posted Issue comment or confirmed by the owner in the coordinating session; an assistant-recorded comment alone is insufficient. See [Git and release safety](AGENTS.md#git-release-and-production-safety) and [continuous mode](AGENTS.md#issue-scoped-continuous-delivery-mode).
- **Practical notes:** An Issue's recommended development model/tool is guidance, not a requirement ([model-selection rule](AGENTS.md#issue-scoped-continuous-delivery-mode)). In PowerShell, run frontend tests with `npm.cmd test` from `frontend`; see [`docs/local-runbook.md`](docs/local-runbook.md#9-optional-test-and-build-checks). The [report template](docs/workflows/implementation-handoff.md#report) also lists suggested Git commands; use them only when authorized.

### Running locally

The local development workflow is described in [`docs/local-runbook.md`](docs/local-runbook.md). The supported setup is Windows with PowerShell, and it uses a runtime data directory outside the repository.

### Privacy and security

Never put private pilot data in a public Issue or pull request: no participant names or emails, GPS tracks, access links, credentials or tokens. Report vulnerabilities through the private process in [SECURITY.md](SECURITY.md). For other operational concerns that could disrupt the service, email [hello@tackbar.eu](mailto:hello@tackbar.eu) instead of opening a public Issue.

### Questions

Project questions: [maxsail.project@gmail.com](mailto:maxsail.project@gmail.com).

---

## Español

### Reportar un error o proponer una mejora

1. Busca antes en los [Issues abiertos](https://github.com/maxsail-project/tackbar/issues).
2. Si no hay ninguno, abre un Issue con el formulario **Product / Engineering Increment**. Pide el problema y su evidencia, el objetivo, el alcance y lo que queda fuera, y los criterios de aceptación. Rellena lo que sepas; los maintainers completan el resto.
3. Los maintainers aplican las etiquetas (una de `group:product`, `group:analytics` o `group:operations`, más `bug` o `research` si corresponde) y el prefijo `[#id]` del título.

El **Status** de un Issue describe lo bien definido que está el trabajo. No significa que esté aprobado: la implementación empieza solo cuando el product owner lo aprueba.

Para conocer el método de colaboración, consulta el [playbook](docs/playbook.md). Para empezar o retomar el trabajo sobre un Issue, sigue el [procedimiento de inicio](docs/workflows/change-issue.md).

### Pull requests

Abre o comenta un Issue antes de empezar, para acordar primero el alcance. Un pull request debe referenciar su Issue y ceñirse al alcance aprobado. El comportamiento se especifica en [`docs/current`](docs/current/index.md); los cambios que lo alteren deben actualizar el documento correspondiente.

### Trabajar con agentes de programación con IA

- **Reglas:** Codex lee [`AGENTS.md`](AGENTS.md) directamente; Claude Code lo carga a través de [`CLAUDE.md`](CLAUDE.md). Sigue las instrucciones aplicables del repositorio y el [procedimiento de inicio del Issue](docs/workflows/change-issue.md).
- **Flujo gobernado:** El product owner autoriza un Issue con estado `Ready for implementation` y sin decisiones abiertas, y lo inicia con `Implement #N`. El agente sigue el [procedimiento de inicio del Issue](docs/workflows/change-issue.md); antes de delegar a un agente de implementación distinto, el coordinador presenta el [handoff de implementación](docs/workflows/implementation-handoff.md) completo. Una persona revisora independiente revisa el diff, el agente comunica la salida `git status --short` que exige la plantilla y las comprobaciones, y el product owner acepta el resultado. Consulta el [inicio de implementación](AGENTS.md#implementation-start) y la [plantilla del informe](docs/workflows/implementation-handoff.md#report).
- **Autoridad de Git:** Las acciones habituales de Git siguen bajo control humano. El modo continuo por Issue requiere autorización explícita del product owner, registrada en un comentario publicado por este en el Issue o confirmada por el owner en la sesión de coordinación; un comentario registrado solo por el asistente no basta. Consulta las [reglas de Git y releases](AGENTS.md#git-release-and-production-safety) y el [modo continuo](AGENTS.md#issue-scoped-continuous-delivery-mode).
- **Notas prácticas:** El modelo/herramienta de desarrollo recomendado en un Issue es orientativo, no obligatorio (consulta la [regla de selección del modelo](AGENTS.md#issue-scoped-continuous-delivery-mode)). En PowerShell, ejecuta las pruebas del frontend con `npm.cmd test` desde `frontend`; consulta [`docs/local-runbook.md`](docs/local-runbook.md#9-optional-test-and-build-checks) (en inglés). La [plantilla del informe](docs/workflows/implementation-handoff.md#report) también incluye comandos Git sugeridos; úsalos solo con autorización.

### Ejecución local

El flujo de desarrollo local se describe en [`docs/local-runbook.md`](docs/local-runbook.md) (en inglés). El entorno soportado es Windows con PowerShell, y usa un directorio de datos de ejecución fuera del repositorio.

### Privacidad y seguridad

No publiques datos privados del piloto en un Issue o pull request público: ni nombres o emails de participantes, ni tracks GPS, enlaces de acceso, credenciales o tokens. Informa de vulnerabilidades mediante el proceso privado de [SECURITY.md](SECURITY.md). Para otros problemas operativos que puedan afectar al servicio, escribe a [hello@tackbar.eu](mailto:hello@tackbar.eu) en lugar de abrir un Issue público.

### Preguntas

Consultas sobre el proyecto: [maxsail.project@gmail.com](mailto:maxsail.project@gmail.com).
