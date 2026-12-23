# Agent guidance

- Start with [business logic](docs/business-logic.md),
  [architecture](docs/architecture.md), and
  [development and operations](docs/development.md) for the relevant area.
  Treat the code as authoritative when documentation and implementation differ.
- Before changing product behavior, read [concepts](docs/concepts.md) and the
  [roadmap](docs/roadmap.md). Each document has one job: concepts holds intended
  behavior and decisions, business logic holds current behavior, and the roadmap
  holds the difference, open topics and next steps. To resume earlier work,
  start at "Next session" in the roadmap, and keep that section current.
- When a change closes a gap, update business logic and remove the gap from the
  roadmap in the same change. Add newly found gaps to the roadmap.
- Do not invent product intent. If concepts does not answer a product question,
  ask the user, then record the decision there.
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
