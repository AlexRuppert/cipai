# Agent guidance

- Start with [business logic](docs/business-logic.md),
  [architecture](docs/architecture.md), and
  [development and operations](docs/development.md) for the relevant area.
  Treat the code as authoritative when documentation and implementation differ.
- Before implementing a change, consult the relevant sections of the
  [technical stack guide](docs/technical-guide.md) for integration patterns,
  trust boundaries, change checklists, and validation.
- Keep the documentation and [README](README.md) current when changes affect
  behavior, architecture, setup, or operations. Document intended behavior
  separately from limitations or unfinished functionality.
- Follow the existing project and component instructions in
  [.github/copilot-instructions.md](.github/copilot-instructions.md) and
  [.github/instructions/svelte-components.instructions.md](.github/instructions/svelte-components.instructions.md).
  In particular, use Drizzle ORM and do not write migrations by hand; use
  drizzle-kit for schema migration generation.
