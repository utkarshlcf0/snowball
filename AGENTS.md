# Working on Snowball

Read [SPEC.md](SPEC.md) for V1 scope and open decisions. Discuss each implementation step with the user before coding. Work through one screen or endpoint at a time and explain the choices as you go.

Use pnpm workspaces. Keep one `pnpm-lock.yaml` at the repository root and declare dependencies in the workspace that uses them.

## Readability

Prefer the simplest code that handles the current requirements correctly. Use descriptive names and straightforward control flow. Introduce helpers or extra layers when they make the code easier to follow or remove meaningful duplication. Avoid abstractions for hypothetical features. Use comments to explain non-obvious decisions.

## TypeScript conventions

- Apply the same naming rules in `apps/mobile`, `apps/api` and `packages/shared`. Name implementation files `index.ts` or `index.tsx` for JSX. Keep filenames required by frameworks and tooling, such as Expo Router's `_layout.tsx`.
- Give directories descriptive names. Use PascalCase for components and screens, camelCase for features and hooks.
- Keep code at the narrowest scope that uses it. A screen or component can own its own components, hooks, types, constants, styles and utilities. Move code shared within a feature to that module's root. Use each application's `modules/common` for code shared across features. Keep common independent of features.
- Create directories only when needed. When an implementation grows, split out named subdirectories such as `hooks/useTopics/index.ts`. Avoid re-exporting entire directory trees through barrel files.

## Module boundaries

- Keep Expo Router entries thin. Put screen rendering and behavior in mobile feature modules. For example, `modules/problems/screens/ProblemsScreen/components/SearchBar/hooks/index.ts` owns hooks specific to that search bar.
- Organize Express by domain. Routes wire middleware and controllers, controllers handle HTTP, and services implement business rules and call Prisma directly. Start without a separate repository layer. Example paths include `modules/attempts/services/index.ts` and `modules/common/database/index.ts` under `apps/api/src`.
- Keep cross-application contracts, validation schemas and enums in `packages/shared`. Keep this package independent of the mobile and server runtimes.
