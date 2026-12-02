# Backend TODO

Features built frontend-first. Each one has typed mock data in `lib/services/` with the same
function signatures the real Strapi calls will use, and is hidden behind
`NEXT_PUBLIC_ENABLE_NEW_FEATURES` (see `lib/config/features.ts`). To go live: build the Strapi
content type and permissions listed, swap the mock body of each service for the real fetch,
then turn the flag on.

## Flag-gated pieces already in place

| Piece | Where | Notes |
|---|---|---|
| Dark mode | `components/theme/ThemeToggle.tsx`, `actions/theme/set-theme.actions.ts` | No backend needed. Gated only until the dashboard sections are restyled (Modules 6–7). |
| New dashboard nav items | `lib/config/dashboard-nav.ts` (`newFeature: true`) | Routes are added in Modules 6–7. |

## Mock services

Each entry lists: the service file, its types, the Strapi content type and fields it needs,
and the permissions per role (Public / Authenticated / Admin).

<!-- Filled in from Module 4 (new application fields) and Module 6 onward. Template:

### <Feature>
- **Service:** `lib/services/<name>.service.ts` — `fnName(args): Promise<Type>`
- **Types:** `lib/types/<name>.types.ts` — `Type`
- **Strapi content type:** `api::<name>.<name>` — fields: …
- **Permissions:** Authenticated: find (own), create · Admin: find, update, delete
- **Notes:** …
-->
