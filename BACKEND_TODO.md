# Backend TODO

> **Never enable `NEXT_PUBLIC_ENABLE_NEW_FEATURES` in production until the mock services are replaced — mock data lives in server memory.**

Features built frontend-first. Each one has typed mock data in `lib/services/` with the same
function signatures the real Strapi calls will use, and is hidden behind
`NEXT_PUBLIC_ENABLE_NEW_FEATURES` (see `lib/config/features.ts`). To go live: build the Strapi
content type and permissions listed, swap the mock body of each service for the real fetch,
then turn the flag on.

## Live setup: `STRAPI_API_TOKEN` and the Authenticated role (read this first)

Everything below that says "server token" uses `strapiWriteToken()` / `adminReadToken()`: they use
`STRAPI_API_TOKEN` when it's set and **fall back to the logged-in admin's own login** when it isn't.
So no Authenticated-role permission may be switched off until the token is **live in production**.

### The token: one custom API token with exactly these permissions

| Content type | Permissions | Used by |
|---|---|---|
| enrollment | find, findOne, update | checkout verify (mark paid + batch), manual payments, admin profile edit, admin reads |
| payment | find, findOne, create | checkout verify, manual payments, admin reads |
| payment-due | find, findOne, create, update | checkout verify (dues, instalments), manual payments, admin reads |
| weekly-schedule | find, findOne, create, update | admin timetable editor (`saveBatchScheduleAction`), admin reads |
| upload | upload | admin profile edit (replacing passport / ID / placement letter) |
| users-permissions → user | find | Add enrollee "email already registered" check (optional) |
| audit-log | find, findOne | admin activity log and overview |

The token does **not** need `audit-log.create`: every audit entry is written with the user's own
login (admin or student), so the entry carries their name.

### Authenticated role: what must stay on

| Permission | Why it must stay | Can be switched off when |
|---|---|---|
| enrollment.create, upload.upload | students apply (and Add enrollee applies with the new student's session) | never |
| enrollment.update | the **student Profile page** saves with the student's own login (`update-enrollment.actions.ts`) | an owner + field policy is in place (only their own enrollment; block `isPaymentDone`, `batchName`, `selectedPlan`, `planName`, `planAmount`, `planDiscount`), or the profile save moves to the server token |
| enrollment.find / findOne | students read their own enrollment (filtered by their user id) | an owner policy or a `/enrollments/me` route exists |
| payment.find / payment-due.find (+ findOne) | students read their own payments and dues | an owner policy or `/me` routes exist |
| weekly-schedule.find | students read timetables | never (timetables aren't personal) |
| weekly-schedule.create / update | admins' timetable saves fall back to their own login while the token isn't set | the token is live in production |
| audit-log.create | all audit entries are written with the user's own login | audit writes move to the server token |
| users-permissions: me, user.update (own) | identity checks; account settings | never |

Safe to switch off **once the token is live in production** (nothing uses them with a user's own
login any more): `payment.create/update/delete`, `payment-due.create/update/delete`,
`audit-log.find/findOne`, `weekly-schedule.delete`.

### The admin tools switch: `NEXT_PUBLIC_ENABLE_ADMIN_TOOLS`

"Record payment" (payments page and the enrollee Payment tab) and "Add enrollee" are behind
`NEXT_PUBLIC_ENABLE_ADMIN_TOOLS` (default `false`). While it's off the buttons and the Payment tab
are hidden and their server actions refuse with a readable message. Edit profile and the rest of
the admin dashboard are not affected (Edit profile falls back to the admin's own login without the
token).

**Turn on after the token, sign-up settings and live email are confirmed:**
1. `STRAPI_API_TOKEN` is set in production with the permissions in the table above
   (Record payment also refuses on its own while the token is missing).
2. Public register is on and email confirmation is off (Add enrollee, below).
3. Live email works: a test forgot-password email arrives.

Then set `NEXT_PUBLIC_ENABLE_ADMIN_TOOLS=true` and **rebuild** (it's inlined at build time).

### Graduate plans: `planId` enumeration, then `NEXT_PUBLIC_ENABLE_GRADUATE_PLANS`

The Graduate category uses its own plan ids so it never clashes with Online's `gold`/`silver`/`bronze`.
Strapi rejects them today, so add these values to the **`planId` enumeration** on both content types:

| Content type | Field | Add |
|---|---|---|
| `payment` | `planId` (enumeration) | `gold-graduate`, `silver-graduate`, `bronze-graduate` |
| `payment-due` | `planId` (enumeration, required) | `gold-graduate`, `silver-graduate`, `bronze-graduate` |

Existing values stay, so no existing records change. `enrollment.currentEducationLevel` is a plain
string, so the new application category "Graduate" needs no change. `enrollment.selectedPlan` isn't
written by the app.

**Turn on `NEXT_PUBLIC_ENABLE_GRADUATE_PLANS` only after this is deployed** (then rebuild). Until
then Graduate is hidden everywhere, and checkout and Record payment refuse it: a Graduate payment
taken before the change would be charged on Paystack and then rejected by Strapi.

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
- `planCategory` — enumeration `online`, `siwes`, `post-secondary`, `graduate`.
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

(The full, current token permission list is in "Live setup" at the top of this file.)

Once the token is **live in production**, switch these **off for the Authenticated role**:
- `enrollment.update` — **only after** an owner + field policy replaces it (students could
  otherwise set `isPaymentDone` / `batchName` themselves). The student Profile page saves with
  the student's own login, so switching it off without the policy breaks profile editing. The
  policy: only their own enrollment, and block `isPaymentDone`, `batchName`, `selectedPlan`,
  `planName`, `planAmount`, `planDiscount`.
- `payment.create`, `payment.update`, `payment.delete`
- `payment-due.create`, `payment-due.delete`
- `payment.find` / `payment-due.find` for *all* records → restrict to the student's own
  (`userDocumentId` = their id) with a policy or custom controller (don't just switch them off:
  students read their own payments and dues with their login).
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

## Admin dashboard (Module 7)

### Immediate fix: admin-wide reads through `STRAPI_API_TOKEN`
Every admin-wide read now runs on the server **after** `requireAdmin()` (identity verified
with `/api/users/me`) and uses `adminReadToken()` → `STRAPI_API_TOKEN` when set:
all enrollments, all payments, all payment dues, payments by enrollment, audit logs,
dashboard metrics, batch statistics, monthly trends, revenue report, free-data lines.
Students' own-record reads keep their own token (filtered by their user id).

Give the API token (in addition to the Module 5 write permissions) **find/findOne** on:
`enrollment`, `payment`, `payment-due`, `audit-log`, `weekly-schedule` (full list: "Live setup" at
the top). It doesn't need `audit-log.create`: audit entries are written with the user's own login.

Once `STRAPI_API_TOKEN` is **live in production**, switch **off** these Authenticated-role permissions — they
are what let any student read everyone's data directly from Strapi with their own token:
- `enrollment` → **find** (all enrollments). Students read their own through
  `GET /api/enrollments?filters[user][id][$eq]=<me>`, so keep `find` only if you add an
  `is-owner` policy that forces that filter; otherwise switch it off and replace with a
  custom `GET /api/enrollments/me` route. Same for **findOne**.
- `payment` → **find**, **findOne** (all payments): students read theirs filtered by
  `userDocumentId`; same note — owner policy or a `/payments/me` route.
- `payment-due` → **find**, **findOne**: same as payments.
- `audit-log` → **find**, **findOne**: admins only now. Keep **create** (students' actions
  write audit entries) until audit writes also move to the server token.
- `weekly-schedule` → keep **find** (timetables are not personal). Admins save timetables through
  the server with the token (`saveBatchScheduleAction`), so the token needs **create/update**;
  Authenticated keeps **create/update** until the token is live in production (the save falls
  back to the admin's own login without it), then they can be switched off. **delete** isn't
  used and can be switched off.
This is an interim fix; the proper fix is the Admin role below.

### Admin role
Create a Strapi role "Admin" for staff accounts with the find/update permissions above,
restrict Authenticated to own records, and change `isAdmin()` (`lib/auth/roles.ts`) to
`role.type === "admin"` (the verified `/users/me?populate=role` response already has it).

### Manual payments (Module 8a): the kept actions now have a screen
Payments → **Record payment** (`features/admin/payments/RecordPayment.tsx`) records cash, bank
transfer, POS and cheque payments through `actions/payment/manual-payment.actions.ts`
(`requireAdmin()`, `strapiWriteToken()`, same plan amounts and order as the online checkout,
₦2,000 fee per instalment covered — `MANUAL_FEE_PER_INSTALMENT_KOBO` in
`lib/payments/manual-payment.ts`). References look like `SNC-CASH-20261208-7K2QX9` (never
Paystack's `TRAN…`) and are checked unused before saving. Every manual payment writes an audit
entry: "Recorded by <admin>: <method>, <reference> …" with the method's own reference, the note
and the date received in `metadata`.

The older single-purpose admin actions are kept and now also check `requireAdmin()` and write
with `strapiWriteToken()`: `mark-paid.actions.ts`, `create-payment.actions.ts`,
`update-payment.actions.ts`, and the admin writes in `payment-dues.actions.ts`.

**Strapi changes that make it complete:**
- `payment`: add `channelReference` (string, ≤40: teller no. / transfer reference / POS ID /
  cheque no.), `note` (string, ≤120) and `recordedBy` (relation to user, or the admin's id as
  integer). Until they exist these live only in the audit log, so the receipt can't show them.
  Then send them from `recordManualPaymentAction` (step b).
- `payment.paymentMode`: today a free string (`Online`, `Cash`, `Bank transfer`, `POS`,
  `Cheque`). Optionally make it an enumeration of exactly those.
- **`STRAPI_API_TOKEN` is required.** Without it the Record payment button shows "Manual
  payments aren't available yet…" and the actions refuse: manual payments never write with an
  admin's own login token.
- `payment.paymentDate` is a `date` field: manual payments send the date received as
  `YYYY-MM-DD` (Lagos). Online payments still send a full timestamp, which Strapi cuts to a
  date in the server's timezone; consider sending the Lagos date there too.
- `payment.reference` unique (item 1 above) also protects manual references.
- Token permissions: see "Live setup" at the top (`enrollment` find/findOne/update, `payment`
  find/findOne/create, `payment-due` find/findOne/create/update). Audit entries are written with the
  admin's own login.

### Add enrollee and edit profile (Module 8b)
Enrollees → **Add enrollee**, and the enrollee modal's **Profile** tab (Edit profile) and
**Payment** tab (record payment). Actions: `actions/enrollment/admin-enrollee.actions.ts`
(`requireAdmin()`); same fields and rules as the application form
(`lib/application/admin-enrollee.ts`, `features/application/steps.tsx`).

**How adding works (no Strapi change needed today):** the enrollment `create` controller only
accepts a logged-in student (it attaches `ctx.state.user`), so an API token can't create an
enrollment for someone else. The action therefore:
1. creates the account with `POST /api/auth/local/register` (username from the name + 4 digits,
   a random password nobody sees or stores);
2. submits the application with the new student's own session, exactly like applying
   themselves (uploads + `POST /api/enrollments`; Strapi also sends its usual "enrollment
   submitted" email);
3. calls `POST /api/auth/forgot-password` so the student gets a link to set a password, and
   writes an audit entry ("Added by <admin>: …").
If the email can't be sent the account and enrollment are kept and the admin sees "Account
created, but the email couldn't be sent. Ask the student to use Forgot password on the login
page." (logged, audit severity warning).

**Strapi requirements:**
- **Live Strapi email must work** (the email plugin / SMTP used by forgot-password). Check the
  reset-password email template links to the site's reset page (`/forgetPassword/otp`).
- Public **register** must stay enabled, and **email confirmation must be off** (if Strapi asks
  new accounts to confirm their email, register returns no session and the application can't be
  added; the admin sees a readable message).
- Strapi rate-limits `/auth/*` per IP; adding many students within a minute can hit it (the admin
  sees "wait a minute and try again").
- Token permissions (`STRAPI_API_TOKEN`), in addition to the payment ones:
  `users-permissions` → **user.find** (to check an email isn't already registered before
  creating the account; without it the register response is used),
  `enrollment` → **update**, `upload` → **upload** (edit profile replaces passport / ID / letter).
- Optional, for office registrations: **make `passport`, `schoolIdCard` and `numberForData`
  optional** on `enrollment` (some walk-in students won't have them to hand). Until then the add
  form requires them, same rules as the application form (photos compressed in the browser).
- Cleaner long-term: a custom admin route (e.g. `POST /api/enrollments/admin-create` with an
  Admin-role policy) that creates the user and the enrollment in one transaction, instead of
  signing up and applying on the student's behalf.

**Editing:** `PUT /api/enrollments/:documentId` with the server token; the login email is read-only
(it's the student's sign-in). Changes show in the student's portal on their next page load.
Audit: `enrollment_updated` listing the changed field names (never the values).

### Known performance issue: `AdminPaymentsSection` loads everything
The admin Payments page (`features/admin/payments/useAdminPayments.ts`, logic kept from the
old `AdminPaymentsSection`) loads **all** payments, all dues and the first 100 enrollees and
filters in the browser. Fine for hundreds of records, slow for thousands. Fix: a Strapi
endpoint (or the server-paged pattern used by Payment history) that merges payments + open
dues with filters/paging on the server. Note the 100-enrollee lookup cap: names of students
beyond the first 100 fall back to the email on the payment.

### Plans & processing fee (payment settings editor)
`plan` collection — `category` (enum online|siwes|post-secondary), `tier` (enum gold|silver|bronze),
`planId` (string, unique), `name`, `amount`, `firstPayment`, `subsequentPayment` (integers, kobo),
`instalments`, `intervalMonths` (integers), `features` (json), `active` (boolean).
`payment-setting` single type — `processingFee` (integer, kobo). Then checkout reads these
instead of `lib/payment-plans.ts` / `PLATFORM_FEE_KOBO`, and the preview editor
(`lib/services/payment-settings.service.ts`) can write them. Admin role: full; Authenticated: find active plans.

### Revenue sharing
`revenue-partner` collection — `name`, `percent` (decimal), `active`, `effectiveFrom` (date);
optional `revenue-payout` — `partner` (relation), `period`, `amount`, `paidAt`, `reference`.
Until then the split lives in `lib/config/revenue-share.ts` (server-only, "confirm with finance").

### Extra fields for the mock features
- Announcements: `pinned` (boolean), `priority` (enum normal|important|urgent), `audience` (enum all|online|siwes|post-secondary).
- Data deliveries: `method` (enum VTU app|Network app / USSD|Other), `transactionId` (string).
- Support tickets: `assignedTo` (relation to user), `internalNote` (text).
- Batch change approval: approving sets `enrollment.timeBatch`.
- `hybrid-plan` collection: `timeBatch` (enum), `day` (enum Mon–Sat), `mode` (enum online|physical), unique per batch+day.
- User notification preferences: `notifyEmail`, `notifySms`, `notifyPush`, `notifyNewPayment` (booleans). The Settings card is behind the flag until these exist.
- Monthly trends: 6 count queries + one payments read per overview load; a custom aggregate endpoint would be faster later.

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

### Individual class schedules (Module 8c)
- **Service:** `lib/services/individual-schedule.service.ts` — `fetchIndividualSchedules(token)`,
  `fetchMyIndividualSchedule(token, userId)`, `saveIndividualSchedules(token, schedules)`,
  `removeIndividualSchedule(token, userId)`
- **Types / rules:** `lib/schedule/individual.ts` — `IndividualSchedule`, `PersonalDay`, `validateIndividual`
- **Actions:** admin `actions/admin/individual-schedule.actions.ts` (flag + `requireAdmin()`;
  students and whole batches are resolved from the real enrollments, "whole batch" = `batchName`);
  student `getMyIndividualScheduleAction` in `actions/student/student.actions.ts` (own user id only).
- **UI:** Batch schedule → Individual schedules (admin); Class schedule shows "Personal schedule"
  while one applies, and the .ics / Google Calendar links use its days, start date and end date
  (`UNTIL`), with online / in person in the event title.
- **Strapi content type:** `api::individual-schedule.individual-schedule` —
  `user` (relation, oneToOne to users-permissions user, unique: one personal schedule per student),
  `enrollment` (relation to enrollment), `days` (json: 7 × `{ day, off, start "HH:MM", end "HH:MM",
  mode "online"|"in-person" }`), `from` (date, optional), `until` (date, optional),
  `reason` (string, ≤80, shown to the student), `baseTimetable` (enum `morning|noon|evening`,
  optional), `groupLabel` (string, optional, e.g. "Batch 3" when set for a whole batch),
  `updatedBy` (relation to user).
- **Permissions:** Authenticated: `find` **own only** (policy on `user` = me; never other students').
  Admin role / server token: `find`, `create`, `update`, `delete`.
- **Notes:** saving for several students should be one request (a custom bulk route, or a
  transaction) so a batch is never half-updated. Add an audit entry (`schedule_updated`) per save
  and removal once it's real.

### Semesters and promotion (Module 8d)
- **Service:** `lib/services/semester.service.ts` — `fetchSessions`, `saveSession`, `deleteSession`,
  `setCurrentSession`, `fetchSemesterSettings`, `saveSemesterSettings`, `fetchSemesterRecords`,
  `fetchSemesterRecord(token, userId)`, `saveSemesterRecords` (all take the token first).
- **Rules:** `lib/semester/semesters.ts` — due = a semester has ended (plus grace days) since the
  student last moved; instalments needed for semester s = ceil(s × parts / 4) (Gold 1, Silver 1 per
  2 semesters, Bronze 1 per semester); "cleared" = the next semester (or, in Semester 4, the whole
  plan) is paid; promoting from Semester 4 marks Completed; undo removes the latest move only (never
  the starting semester; a wrong one is corrected with "Set semester", recorded as a `set`).
  Fee progress always comes from the **real** payments and dues (`feeProgressFrom`).
- **Actions:** admin `actions/admin/semester.actions.ts` (flag + `requireAdmin()`; promotion
  re-reads students, fees and settings on the server); student `getMySemesterAction` (own record only,
  without who moved them). Add enrollee sends `startingSemester` (flag on).
- **UI:** `/dashboard/semesters` (admin, sidebar count of students due), Settings → Academic,
  student Overview semester card (only when "Show semesters to students" is on).
- **Strapi content types / fields:**
  - `api::academic-session.academic-session` — `name` (string, unique, `YYYY/YYYY`), `semesters`
    (repeatable component `semester-dates`: `number` 1–4, `start` date, `end` date; exactly 4),
    `isCurrent` (boolean; only one true — enforce in a lifecycle hook).
  - `api::academic-setting.academic-setting` (single type) — `semesterLengthMonths` (integer 3|4|6),
    `graceDays` (integer 0–60), `holdUntilPaid`, `requireNote`, `showToStudents`, `notifyStudents` (booleans).
  - On `enrollment`: `semester` (integer 1–4, default 1), `semesterStatus` (enum `active|completed`),
    `semesterSince` (datetime), `semesterSession` (string or relation to academic-session),
    `completedAt` (datetime).
  - `api::semester-move.semester-move` — `enrollment` (relation), `from` (integer), `to` (string:
    `1`–`4` or `completed`), `kind` (enum `start|promote|set`: `start` = the starting placement from
    Add enrollee / transfers, never undoable; `set` = an admin correction via "Set semester", note
    required), `note` (string ≤120), `by` (relation to user), `notified` (boolean), `createdAt`. Undo
    deletes the latest move (refused for `start`) and restores the enrollment fields in one request
    (custom route), so the two can't disagree.
- **Permissions:** Authenticated: read **own** enrollment semester fields and own semester-moves,
  read academic sessions and the `showToStudents` flag; nothing else. Admin role / server token:
  full on all four.
- **Notifications (not built):** "Notify students" only records `notified: true` on each move. Real
  messages need a sender: an email template ("You've moved up to Semester N" / "You've completed the
  programme"), sent from a `semester-move` afterCreate lifecycle hook when `notifyStudents` is on, or
  an in-portal announcement to that student. Nothing is sent today.
- **Notes:** promoting many students should be one bulk request in a transaction; add an audit entry
  per promotion and undo once it's real.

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
