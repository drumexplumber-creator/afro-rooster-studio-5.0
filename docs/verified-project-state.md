# Verified project state — 12 December 2026

This readiness snapshot records the repository and Supabase checks performed for AFRO ROOSTER STUDIO 5.0. It distinguishes safe dashboard access work from the still-blocked Airtel payment integration.

## Repository

- Repository: `drumexplumber-creator/afro-rooster-studio-5.0`
- Default branch: `main`
- Dashboard repair PR #1 is merged. Its description has been corrected to distinguish the merge from deployment; deployment itself has not been independently verified.
- Airtel preparation PR #2 remains open and draft. It contains documentation only; no payment implementation has been merged or deployed.
- No GitHub Actions workflow runs were found for the Airtel preparation commit.

## Supabase project

- Project ref: `rkqejbbsfyxgfxoqgiey`
- Project health: `ACTIVE_HEALTHY`
- Existing public tables: `studio_projects`, `membership_plans`, `user_subscriptions`, `payment_events`, `project_likes`.
- RLS is enabled on all five public tables.
- The `studio-media` Storage bucket exists and is private, with owner-folder policies for upload, read, update and delete.
- No Edge Functions are currently deployed.
- At audit time, `studio_projects`, `membership_plans`, `user_subscriptions`, and `payment_events` each had 0 rows. No membership prices/plans have been approved or seeded.
- Existing RLS policies scope project, subscription, payment-event and like reads to the authenticated owner. Active membership plans are readable by anon/authenticated users. Payment events and subscriptions have no client-side insert/update policy; payment settlement must remain server-side.

## Access correction applied

The app's browser client uses the Supabase Data API, but the effective table privileges for the required client operations were missing despite the RLS policies being present. I applied and verified migration `grant_minimal_studio_data_api_access`:

- `authenticated`: SELECT/INSERT/UPDATE/DELETE on `studio_projects`, constrained by existing owner RLS policies.
- `authenticated`: SELECT/INSERT/DELETE on `project_likes`, constrained by existing owner RLS policies.
- `anon` and `authenticated`: SELECT on `membership_plans`, constrained by the active-plan policy.
- `authenticated`: SELECT only on `user_subscriptions` and `payment_events`.
- No browser-role payment-event or subscription writes were granted.
- Effective privileges were re-queried after migration and matched the intended matrix. Supabase security/performance/health checks returned no warning-level findings.

## Readiness and release blockers

1. Obtain the merchant's Airtel Uganda Collection UAT approval, exact UAT API contract, credentials, callback verification contract, and test scenarios from the account-gated Airtel developer portal.
2. Agree the membership plan names, billing intervals, UGX prices, and included features before inserting plan rows. Do not invent prices or silently activate a default plan.
3. Configure credentials only as Supabase Edge Function secrets; never commit them or place them in browser code, chat, or database rows.
4. Implement payment initiation, callback/status verification, idempotent settlement, and reconciliation only against the verified Uganda API contract.
5. Test pending, success, failure, cancellation, timeout, invalid callback, duplicate callback, amount/currency mismatch, and lost-callback recovery in UAT.
6. Confirm the deployed site's Data API access and private Storage policies with authenticated and unauthenticated tests before release.
7. Keep checkout hidden and do not merge/deploy payment code or production credentials until the acceptance tests pass.

## Safe current conclusion

The dashboard repair is merged in GitHub, and the minimum Data API grants required by the existing owner-scoped RLS model are now applied and verified. The Airtel integration remains blocked on merchant-specific UAT facts and agreed plan pricing. No payment request was sent, no checkout was enabled, and no customer funds were affected.
