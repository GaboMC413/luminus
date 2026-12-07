Objective: Improve mobile member signup and specialist applicant forms, navigation, and status recovery.
Branch: `platform/dev` (feature branch creation was blocked because `.git` is read-only).
Delivery: `ask-on-risk`; forecast approximately 330 authored lines, to be revised if the diff grows. Runner: `npm --prefix apps/platform test`.

## Specs

### S1 — Member signup forms
The user asked: “can you please revise the register in this plataform in terms of ux in mobile, i feell all is too small and hard to sign up in the platform”. The approved plan says: “Use a single-column layout with one prominent, full-width primary action per screen. Apply it to plan selection, account creation, profile setup, and paid checkout.” It also says: “Use 16 px text for mobile entry fields and at least 44 px tap targets for form actions.” Keep `/unirme` plan ordering and wording as-is per the user's final scope selection. Add visible account field labels, appropriate mobile keyboards and autofill, readable password guidance, inline validation, and mobile scrolling that lets members reach form actions while the keyboard is open. Preserve free signup, social signup, paid checkout, and existing billing behavior.

### S2 — Specialist applicant forms
The user asked: “also all the forms the especialst checking too”. The approved plan scopes “Applicant screens” to both new-account and existing-member applications and says: “Show the current step and its name on mobile in both the new-account and existing-member flows. Keep Volver easy to tap, preserve entered values when users move between steps, and show details for sessions, spaces, and courses only when applicants choose to add them.” Use full-width phone actions and make the final action read “Enviar aplicación”. Preserve eligibility checks and staff review behavior. Admin review screens are out of scope.

### S3 — Specialist upload and submission errors
The approved plan says: “Replace upload and submission alerts with readable, retryable errors that preserve entered values.” Keep the applicant in the current step and keep all entered data after a failed upload or submit. Use visible, accessible feedback with a clear recovery action.

### S4 — Application status and recovery
The approved plan says: “If the status check fails, show Reintentar so applicants can recover from the failed check before starting a new application. Make pending review and approval easy to distinguish, and preserve the existing reapplication path.” Prevent a failed status request from silently showing a new application. Show rejected applicants their status with a direct way into the existing reapplication flow. Preserve pending and approved routes.

### S5 — Verification
Acceptance checks from the approved plan: “At 320, 375, and 430 px, walk through free signup, paid checkout, and both specialist paths. Check iOS Safari and Android Chrome with the keyboard open, then verify desktop layout and keyboard navigation.” “Exercise invalid fields, an existing email, optional sections, back navigation, failed uploads, failed status checks, and successful submission. Verify that pending and approved applicants see the correct next action.” “Run the platform tests and design checks. Verify payment and application submission with isolated test data.” The earlier free-first proposal was explicitly excluded by the user's later selection of the mobile signup plan. Keep the plan picker unchanged. Run the platform suite, design check, and the Impeccable detector for changed targets.

## Tasks

- T1 — S1, member signup, profile, and checkout form usability — route inline — status implemented; local checks passed; browser and independent review pending — commit unavailable (workspace `.git` is read-only) — Risk: item 6 (no direct UI tests currently cover these flows).
- T2 — S2, shared specialist applicant steps and mobile progress/navigation — route inline — status implemented; local checks passed; independent review pending — commit unavailable (workspace `.git` is read-only) — Risk: item 6 (no direct UI tests currently cover these flows).
- T3 — S3–S4, applicant errors, status retry, rejection status, and reapplication — route inline — status implemented; local checks passed; independent review pending — commit unavailable (workspace `.git` is read-only) — Risk: item 4 (asynchronous status retries) and item 6 (no direct UI tests currently cover these flows).

## Log

- L1 — User request: “can you please revise the register in this plataform in terms of ux in mobile, i feell all is too small and hard to sign up in the platform, also all the forms the especialst checking too, idk, it should be simple for the users”
- L2 — User selected applicant-facing specialist flows: “Applicant screens (Recommended)”.
- L3 — User asked about making the free option clearer: “ok, and what do you think if we can make the free option more clear? in /unirme maybe is better if we do it accesible /plan”
- L4 — User asked to apply both implementation plans: “ok, apply the 2 implemtation plans in this caht”
- L5 — User narrowed the request to: “move with this plan # Simplify mobile signup and specialist applications”. The separate free-first `/unirme` reordering is out of scope for this implementation.
- L6 — Baseline: branch `platform/dev`; existing unrelated worktree changes are limited to `apps/platform/app/inicio/InicioClient.tsx`, `apps/platform/components/community/PostCard.tsx`, and untracked `.atl/`. The current workspace denies writes to `.git`, so no branch switch or commit can be made here.
- L7 — Read-only flow map: member account fields currently rely on placeholders; the shared inputs are 44px tall but use 12px text below `sm`. The interests page locks the mobile viewport and scrolls only its inner list. Both specialist entry paths reuse the same applicant steps, while the progress sidebar is hidden below `lg`. The existing-member application path renders a new form after status-fetch failure and after rejection. Prior project work aligned specialist form structure and kept Turnstile response errors recoverable; preserve those behaviors.
- L8 — Implemented 16px mobile input text, 14px form labels, visible labels/autofill on signup and checkout, mobile profile scrolling, inline validation/errors, mobile specialist progress, and stacked full-width applicant actions. The plan picker and its copy/order remain unchanged. Rejected applicants now see a status with the API-supported reapplication action; a failed status check shows a retry instead of the new application form.
- L9 — Local verification: `npm run test` passed (33 files, 159 tests); `npm run lint:design` passed (7 tests); `npx tsc --noEmit` passed; Impeccable detector completed with one pre-existing advisory for `animate-bounce` at `CompleteProfileView.tsx:932`, outside the changed diff. Browser preview could not reach the local server, so the specified 320/375/430 px, desktop, iOS Safari, Android Chrome, keyboard, and end-to-end payment/application checks remain unavailable.
- L10 — Independent verification initially found mobile applicant actions were two half-width columns; changed the shared and final-step actions to stack full-width below `sm`. The verifier then exhausted its usage limit before completing. The native review assessment was high risk but unassessable because untracked paths were undeclared; the required status operation then failed safely before starting with filesystem access denied under `.git`. Independent and native review remain pending. No feature branch or commit was possible because workspace `.git` is read-only.
