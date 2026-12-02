# Backend TODO

> **Never enable `NEXT_PUBLIC_ENABLE_NEW_FEATURES` in production until the mock services are replaced — mock data lives in server memory.**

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
| `highestQualification` | enumeration | `SSCE / WAEC / NECO`, `OND`, `HND`, `B.Sc / B.Eng / B.Tech`, `M.Sc / MBA`, `Ph.D`, `Currently in university / polytechnic`, `Other` (or a string) | yes |
| `classMode` | enumeration | `Online`, `Physical`, `Hybrid` | yes (form requires it) |
| `preferredTime` | enumeration | `Morning Batch`, `Noon Batch`, `Evening Batch` | yes |
| `preferredDays` | json | array of `Mon`…`Sat`, at least 2 (sent as comma string, service splits to an array) | yes |
| `preferredStartDate` | date | at least 7 days after the submission date | yes |
| `dateOfBirth` | date | applicant at least 14 years old | no |
| `placementLetter` | media (single; images + files) | PDF/JPG/PNG, max 2MB; only for category `IT & SIWES` | when category is IT & SIWES |

- **Permissions:** Authenticated: `create` on enrollment (already granted) and `upload` (already used for passport/ID). Admin: read the new fields in the enrollees view (Module 7).
- **Already sent today (not new):** `preferredLanguage`, `preferredNetwork`, `numberForData` — these existed before Module 4 and are always sent. The form now offers a language dropdown (English, Yoruba, Hausa, Igbo, French) instead of free text; the attribute stays a string.
- **Not built (in the design, not requested):** "Notes for admissions".

### Relax the name rule on `enrollment.firstName` / `lastName`

Today Strapi requires `^[A-Za-z]{2,50}$` with `maxLength: 20`, which rejects names like
"Ade-Ola" or "O'Brien". Change both attributes to:

- **regex:** `^[A-Za-z][A-Za-z'-]{0,38}[A-Za-z]$` (letters, hyphens and apostrophes; starts and ends with a letter; 2–40 characters)
- **maxLength:** `40`

Then update the form rule in `lib/application/validation.ts` (`name()`), and the `maxLength={20}` on the name inputs in `features/application/steps.tsx`, to match. Until then the form keeps today's rule (letters only, 2–20) so Strapi never rejects a name the form accepted.

## Payments (Module 5)

Payments are now verified on the server (`actions/payment/checkout.actions.ts`): Paystack
`/transaction/verify` with `PAYSTACK_SECRET_KEY`, owner + amount checks against
`lib/payment-plans.ts` (+ ₦2,000 fee), then (a) mark paid + batch, (b) payment + audit,
(c) dues — once per reference. These Strapi changes make it robust:

### 1. Make `payment.reference` unique — and the remaining race
The app checks for an existing payment with the reference before writing, serialises
verifications per reference within one server process, and the browser runs verify once
per page load. **Remaining race:** two verifications of the same reference handled by
*different* server instances at the same moment can both pass the check and create two
payments (and dues). Only a database constraint closes it:
- `payment.reference`: set **unique** (and required for `paymentMode: "Online"`).
- Once unique, a duplicate create fails; the verify action already treats a failed create
  as "retry", and the retry finds the existing payment and shows success.

### 2. Record the plan category
Post Secondary plans use the same ids as Online (`gold`/`silver`/`bronze`), so a stored
payment can't tell them apart. Add to `payment`, `payment-due` and `enrollment`:
- `planCategory` — enumeration `online`, `siwes`, `post-secondary`.
- Optional on `payment`: `paystackCustomerCode` (string) — shown on the success screen today but not stored.
Then send `planCategory` from `verifyPlanPaymentAction` (step 5b/5c).

### 3. Server token for payment writes (`STRAPI_API_TOKEN`)
Create a **custom** API token in Strapi (Settings → API Tokens) with only:
- `enrollment`: `find`, `findOne`, `update`
- `payment`: `find`, `create`
- `payment-due`: `create`
Set it as `STRAPI_API_TOKEN` (server only). When set, the verify action uses it for the
batch count, marking paid, the payment lookup/create and the dues; otherwise it falls back
to the student's token (today's behaviour).

Once the token is in use, switch these **off for the Authenticated role**:
- `enrollment.update` (students could otherwise set `isPaymentDone` / `batchName` themselves
  by calling Strapi directly with their login token). If students must still edit their
  profile (Module 6), replace it with a policy that blocks `isPaymentDone`, `batchName`,
  `selectedPlan`, `planName`, `planAmount`, `planDiscount`.
- `payment.create`, `payment.update`, `payment.delete`
- `payment-due.create`, `payment-due.delete`
- `payment.find` / `payment-due.find` for *all* records → restrict to the student's own
  (`userDocumentId` = their id) with a policy or custom controller.
Since Module 6, instalment payments also go through server verification
(`startInstalmentCheckoutAction` / `verifyPlanPaymentAction`), so with the token in use you can
also switch off `payment-due.update` for Authenticated. The token additionally needs
`payment-due`: `find`, `findOne`, `update`.

### 4. Paystack webhook (later)
A `charge.success` webhook (`app/api/paystack/webhook/route.ts`, signature = HMAC-SHA512 of
the raw body with `PAYSTACK_SECRET_KEY`) would record payments even if the student closes
the tab before verify runs. It has no user session, so it needs `STRAPI_API_TOKEN` (item 3).
Until then: reopening `/payment/verify?reference=…`, or support using the reference from
Paystack's receipt email, recovers the payment (verification is idempotent).

## Mock services

Each service lives in `lib/services/`, keeps data **in server memory** (`mock-store.ts`) and
has the signature the real call will use (`token, userId, …`). The server actions in
`actions/student/student.actions.ts` already check the flag and the verified student, so
replacing a mock means changing only the service body.

### Announcements
- **Service:** `lib/services/announcement.service.ts` — `fetchAnnouncements(token, userId)`, `markAnnouncementRead(token, userId, id)`
- **Types:** `lib/types/announcement.types.ts` — `Announcement`, `AnnouncementCategory`
- **Strapi:** `api::announcement.announcement` — `title` (string), `body` (richtext/text), `category` (enum `general|class|payment|event`), `important` (boolean), `publishedAt` (draft & publish), optional `audience` (enum `all|online|siwes|post-secondary`, or relation to batches). Read tracking: `api::announcement-read.announcement-read` — `announcement` (relation), `user` (relation), unique per pair.
- **Permissions:** Authenticated: `announcement.find/findOne` (published only); `announcement-read.create` + `find` scoped to own user (policy). Admin (Module 7): full CRUD on announcements.

### Batch change requests & hybrid days
- **Service:** `lib/services/schedule-request.service.ts` — `fetchBatchChangeRequests`, `createBatchChangeRequest`, `fetchHybridDays`, `saveHybridDays`
- **Types:** `lib/types/schedule-request.types.ts` — `BatchChangeRequest`, `HybridDaysPreference`
- **Strapi:** `api::batch-change-request.batch-change-request` — `enrollment` (relation), `fromTimeBatch`/`toTimeBatch` (enum `morning|noon|evening`), `reason` (text, ≤500), `status` (enum `pending|approved|declined`, default pending), `adminNote` (text). On `enrollment`: `hybridDays` (json array of `Mon`…`Sat`).
- **Permissions:** Authenticated: `create` and `find` own (policy on `enrollment.user`). Admin: `find`, `update` (approve/decline, Module 7).

### Free data deliveries & line change
- **Service:** `lib/services/free-data.service.ts` — `fetchDataDeliveries(token, userId, line)`, `fetchDataLineRequests`, `createDataLineRequest`
- **Types:** `lib/types/free-data.types.ts` — `DataDelivery`, `DataLineChangeRequest`, `DataNetwork`
- **Strapi:** `api::data-delivery.data-delivery` — `enrollment` (relation), `month` (integer 1–12), `network` (enum `Mtn|Glo|Airtel|mobile9`), `number` (string, 10 digits), `bundle` (string), `status` (enum `scheduled|delivered|failed`), `scheduledFor`, `deliveredAt` (datetime). `api::data-line-request.data-line-request` — `enrollment`, `network`, `number`, `status` (pending/approved/declined).
- **Permissions:** Authenticated: `data-delivery.find` own; `data-line-request.create` + `find` own. Admin: full (Module 7 free data view).

### Referrals
- **Service:** `lib/services/referral.service.ts` — `fetchReferralSummary(token, userId, username)`
- **Types:** `lib/types/referral.types.ts` — `ReferralSummary`, `Referral`
- **Strapi:** on `user` or `enrollment`: `myReferralCode` (string, unique, generated on enrolment). Referred students are enrollments whose existing `referralCode` equals it. Expose a custom endpoint `GET /api/referrals/me` returning masked names (first name + initial), joined date and paid status — never full records.
- **Permissions:** Authenticated: the custom `me` endpoint only.

### Support tickets
- **Service:** `lib/services/support-ticket.service.ts` — `fetchTickets`, `createTicket`, `replyToTicket`
- **Types:** `lib/types/support.types.ts` — `SupportTicket`, `TicketMessage`, `TicketCategory`, `TicketStatus`
- **Strapi:** `api::support-ticket.support-ticket` — `user` (relation), `subject` (string ≤120), `category` (enum `payment|class|account|data|other`), `status` (enum `open|answered|resolved`). `api::ticket-message.ticket-message` — `ticket` (relation), `from` (enum `student|support`), `body` (text ≤2000), `author` (relation to user).
- **Permissions:** Authenticated: create/find own tickets and messages (policy on `user`). Admin: full (Module 7 support inbox).

## Other Module 6 items

- **`enrollment.timeBatch`** (enum `morning|noon|evening`): which timetable a student attends. Until it exists the Class schedule page lets the student pick which timetable to view.
- **`enrollment.studentNumber`** (string, unique): a real student number. The ID card shows a display number derived from the enrollment id (`SNC-00042`) until then.
- **Identity:** all server checks now use `/api/users/me?populate=role` with the student's token (`lib/auth/verified-user.ts`); the `auth_user` cookie is display-only and no longer read. Admin is still "user id in `ADMIN_USER_IDS`" (`lib/auth/roles.ts`); consider moving it to a Strapi role (the verified response already includes `role`).
- **`users-permissions` → Authenticated → `me`** must stay enabled (identity depends on it).

<!-- Template for new entries:

### <Feature>
- **Service:** `lib/services/<name>.service.ts` — `fnName(args): Promise<Type>`
- **Types:** `lib/types/<name>.types.ts` — `Type`
- **Strapi content type:** `api::<name>.<name>` — fields: …
- **Permissions:** Authenticated: find (own), create · Admin: find, update, delete
- **Notes:** …
-->
