# Verified project state — 12 December 2026

This is a read-only readiness snapshot for AFRO ROOSTER STUDIO 5.0. It supplements the Airtel integration plan and deliberately makes no production payment or schema changes.

## Repository

- Repository: `drumexplumber-creator/afro-rooster-studio-5.0`
- Default branch: `main`
- Dashboard repair PR #1 is merged. The merged dashboard source is present on `main`; the old PR #1 description is historical and should not be treated as current deployment status.
- Airtel preparation PR #2 remains open and draft. It is documentation-only; no payment implementation has been merged or deployed.
- No GitHub Actions workflow runs were found for the Airtel preparation commit.

## Supabase project

- Project ref: `rkqejbbsfyxgfxoqgiey`
- Project health: `ACTIVE_HEALTHY`
- Existing public tables: `studio_projects`, `membership_plans`, `user_subscriptions`, `payment_events`, `project_likes`.
- RLS is enabled on all five public tables.
- The `studio-media` Storage bucket exists and is private.
- No Edge Functions are currently deployed.
- Current row counts observed: 0 in `studio_projects`, `membership_plans`, `user_subscriptions`, and `payment_events`. In particular, no membership prices/plans have been approved or seeded.
- Existing RLS policies scope project, subscription, payment-event and like reads to the authenticated owner. Active membership plans are readable by anon/authenticated users. Payment events and subscriptions have no client-side insert/update policy; payment settlement must remain server-side.

## Readiness and release blockers

1. Obtain the merchant's Airtel Uganda Collection UAT approval, exact UAT API contract, credentials, callback verification contract, and test scenarios from the account-gated Airtel developer portal.
2. Agree the membership plan names, billing intervals, UGX prices, and included features before inserting plan rows. Do not invent prices or silently activate a default plan.
3. Configure credentials only as Supabase Edge Function secrets; never commit them or place them in browser code, chat, or database rows.
4. Implement payment initiation, callback/status verification, idempotent settlement, and reconciliation only against the verified Uganda API contract.
5. Test pending, success, failure, cancellation, timeout, invalid callback, duplicate callback, amount/currency mismatch, and lost-callback recovery in UAT.
6. Confirm the deployed site's Data API access and private Storage policies with authenticated and unauthenticated tests before release.
7. Keep checkout hidden and do not merge/deploy payment code or production credentials until the acceptance tests pass.

## Safe current conclusion

The dashboard and project persistence work is already merged in GitHub. The remaining safe work is UAT preparation, pricing decisions, policy verification, and test design. Do not create placeholder Edge Functions or seed speculative prices: neither would move the live integration forward safely.
