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

## New application fields (Module 4)

Built in the application form (`features/application/`). Sent only when the flag is on
(`lib/application/payload.ts` → `buildEnrollmentFormData(..., includeNewFields)`); with the
flag off the payload is identical to before. `lib/services/enrollment.service.ts` copies any
of these keys that are present into the enrollment `data` and uploads the placement letter.
Strapi rejects unknown attributes, so **add these to the `enrollment` content type before
turning the flag on**.

- **Types:** `lib/types/application.types.ts` — `NewApplicationFields`, `ClassMode`, `PreferredTime`, `WeekDay`
- **Strapi content type:** `api::enrollment.enrollment` — add:

| Attribute | Strapi type | Values / notes | Required |
|---|---|---|---|
| `classMode` | enumeration | `Online`, `Physical`, `Hybrid` | yes (form requires it) |
| `preferredTime` | enumeration | `Morning Batch`, `Noon Batch`, `Evening Batch` | yes |
| `preferredDays` | json | array of `Mon`…`Sat`, at least 2 (sent as comma string, service splits to an array) | yes |
| `preferredStartDate` | date | at least 7 days after the submission date | yes |
| `dateOfBirth` | date | applicant at least 14 years old | no |
| `placementLetter` | media (single; images + files) | PDF/JPG/PNG, max 2MB; only for category `IT & SIWES` | when category is IT & SIWES |

- **Permissions:** Authenticated: `create` on enrollment (already granted) and `upload` (already used for passport/ID). Admin: read the new fields in the enrollees view (Module 7).
- **Already sent today (not new):** `preferredLanguage`, `preferredNetwork`, `numberForData` — these existed before Module 4 and are always sent. The form now offers a language dropdown (English, Yoruba, Hausa, Igbo, French) instead of free text; the attribute stays a string.
- **Not built (in the design, not requested):** "Highest academic qualification" select and "Notes for admissions".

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
