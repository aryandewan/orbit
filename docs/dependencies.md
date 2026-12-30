# Dependencies

npm is the package manager. The versions are in `package-lock.json`.

## Already in the project

| Package | Used for |
| --- | --- |
| `next`, `react`, `react-dom` | The app |
| `tailwindcss`, `@tailwindcss/turbopack`, `tw-animate-css`, `shadcn` | Styles |
| `@base-ui/react`, `class-variance-authority`, `cn` | Buttons, dialogs, switches, toasts |
| `lucide-react` | Icons in the app |
| `gsap`, `@gsap/react` | Scroll animation on the landing page |
| `motion` | Reordering blocks in the editor |
| `zod` | Checking everything that comes from outside: forms, Meta, stored settings |
| `zustand` | The editor's state |
| `typescript`, `eslint`, `eslint-config-next`, `@types/*` | Development |

## Added for the MVP

| Package | Why it was needed |
| --- | --- |
| `@supabase/supabase-js` | The official client for the database, auth and storage |
| `@supabase/ssr` | Keeps Supabase sessions in cookies, which server rendering needs |
| `supabase` (development) | Runs the database locally, applies migrations, generates types |
| `vitest` (development) | Unit and integration tests. Version 4, because version 5 would have forced an upgrade of `@types/node` |
| `@playwright/test` (development) | Browser tests. It uses the installed Chrome, so nothing extra is downloaded |

Nothing else was added. Encryption, signatures and hashing use Node's own `crypto`, charts are plain SVG, and calls to Meta use `fetch`.
