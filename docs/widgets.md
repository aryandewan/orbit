# Blocks

The interface calls them blocks; the code calls them widgets. A page is an ordered list of them.

| Type | Name in the app | Notes |
| --- | --- | --- |
| `links` | Links | Up to 24, as tiles, icons or a list |
| `journey` | Journey | Needs a journey. Strip, fan, latest or list |
| `link` | One link | |
| `social` | One account | Recognises ten platforms from the pasted address |
| `project` | Project | With an optional picture |
| `image` | Picture | |
| `video` | Video | YouTube, Vimeo and Instagram play on the page. Others become a link |
| `text` | Words | Plain text only |
| `contact` | Contact | Email, phone, place |

Every block can be half or full width (links are always full), hidden, copied, moved and removed. A page holds up to 60.

## The parts of a type

Each type is described in four places under `features/widgets`. TypeScript won't compile if one is missing.

1. **`schemas.ts`**: the shape of its settings, checked by Zod in the browser, on the server and when reading back.
2. **`registry.ts`**: name, icon, defaults, allowed widths, the line shown in the list, and `isReady`.
3. **`renderers/index.tsx`**: how visitors see it. The editor's preview uses the same code.
4. **`editors/index.tsx`**: the form for its settings.

Renderers and editors are separate files so visitors never download the editor.

`isReady` answers "is there enough to show?". A block without an address or a picture can be saved in a draft, and visitors don't see it until it's finished.

## Adding a type

1. Add its schema to `configSchemas` and to the `widgetSchema` union.
2. Add its entry to the registry, the renderers and the editors.
3. Add the type's name to the `widgets_type_check` constraint in a new migration. If it points at another table, `save_profile_draft` has to check the owner.
4. Style it for the looks in `features/profiles/looks/looks.css`.
5. Add it to `tests/unit/widgets.test.ts`.

Three rules for renderers:

- Never render typed text as HTML.
- Addresses go through `httpUrlSchema`, which accepts only `http` and `https`.
- An iframe address is rebuilt from a checked id, as in `video.ts`, and its host has to be allowed in `config/security-headers.ts`.

## If a stored block no longer fits its schema

`readWidgets` drops that one block and shows the rest. When a schema changes, migrate the stored settings (`widgets.config` and `published_profiles.document`) in the same release.

## Looks

A look is a set of colours, fonts and shapes in `features/profiles/looks`. It changes how every block is drawn and never what is on the page, so switching is safe at any time. The landing page shows screenshots of the looks (`public/samples/look-*.webp`): remake them when a look changes.
