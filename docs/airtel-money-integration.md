# Airtel Money integration — AFRO ROOSTER STUDIO 5.0

## Scope and safety

This work is isolated on `feat/airtel-money-integration`. It does not change the live dashboard, production database, existing authentication, or payment settings.

The selected payment rail is **Airtel Money Uganda (UGX)**. The existing database already contains `membership_plans`, `user_subscriptions`, and `payment_events`; this integration must use those records rather than inventing a second billing store.

**No live payment request is enabled by this document.** Airtel's full API reference is account-gated in the developer portal. Public material establishes the broad OAuth → collection request → customer PIN approval → callback/status verification flow, but does not establish the exact Uganda application request schema, message-signing requirements, or callback authentication settings for this merchant's application. Those must be read from the actual approved app before implementing the wire protocol.

## Confirmed application state

- Supabase project: `rkqejbbsfyxgfxoqgiey`
- Existing project tables: `studio_projects`, `membership_plans`, `user_subscriptions`, `payment_events`, `project_likes`.
- Existing `user_subscriptions.provider` defaults to `airtel_money`.
- Existing `payment_events` stores provider references, amount, currency, status, and metadata.
- Existing private media bucket: `studio-media`.
- The current deployed project had no Edge Functions at the time of inspection.
- The current `index.html` has Supabase sign-in and project persistence, but no Airtel checkout implementation.

## Required Airtel application facts before wiring requests

Confirm these in the Airtel Uganda Developer Portal for the app belonging to this merchant:

1. Collection API product is added and the application is approved for UAT.
2. UAT client ID and client secret are issued for Uganda.
3. Exact UAT API base URL and request/response schema are confirmed from the portal's API reference.
4. Whether Uganda collection requests require message signing, and the exact signing algorithm/headers/key material if enabled.
5. Callback URL and whether callback authorization/signature validation is enabled; obtain the exact verification contract.
6. UAT test numbers/scenarios and the procedure for production approval.
7. Production credentials and production callback settings are issued only after UAT acceptance.

Do not place credentials in GitHub, browser JavaScript, chat, or database rows. Configure them as Supabase Edge Function secrets using the Supabase dashboard/CLI after the merchant supplies them directly to the secure secret manager.

## Intended implementation

### 1. Create a payment attempt

An authenticated user selects an active plan. The server:
- validates the user's Supabase JWT;
- loads the plan by ID from `membership_plans`;
- uses the plan's stored `price_minor` and `currency` (never a browser-supplied amount);
- creates a unique internal payment reference and a pending `payment_events` row;
- calls Airtel's UAT collection endpoint using server-side credentials and the verified request contract;
- stores the provider transaction ID and returns only a safe pending result to the browser.

### 2. Confirm payment

A browser acknowledgement is not proof of payment. Access is granted only after the backend verifies a final success using the configured authenticated callback and/or Airtel transaction inquiry endpoint. Treat pending, unknown, timeout, and ambiguous states as pending. Never grant a subscription from a client-side success redirect.

### 3. Idempotent settlement

The callback/status handler must:
- validate the callback authentication/signature exactly as Airtel specifies;
- locate the payment using the stored provider transaction ID/internal reference;
- reject amount/currency/plan mismatches;
- process a given provider transaction once only;
- update the payment event and subscription in one database transaction;
- preserve the original provider payload in restricted metadata with secrets redacted;
- never downgrade a previously confirmed success because a duplicate or delayed failure notification arrives.

### 4. Reconciliation

A scheduled job should re-query pending transactions with backoff and flag unresolved transactions for review. Do not automatically refund or make payouts as part of this collection integration.

## Required secrets (names are proposed, values are not present here)

- `AIRTEL_BASE_URL` — exact UAT host from the portal
- `AIRTEL_CLIENT_ID`
- `AIRTEL_CLIENT_SECRET`
- `AIRTEL_COUNTRY=UG`
- `AIRTEL_CURRENCY=UGX`
- callback verification secret/key only if the portal requires one
- signing key material only if the Uganda application requires request signing

Never commit secret values. Do not configure production credentials until UAT tests pass and Airtel confirms go-live.

## Acceptance tests before release

- Unauthenticated user cannot initiate a payment.
- A user cannot pay for or activate another user's subscription.
- Browser-tampered amount/currency is ignored.
- Invalid phone number and non-Airtel number are handled safely.
- Airtel accepted/pending response does not activate a plan.
- Successful verified UAT callback activates exactly one subscription.
- Failed, cancelled, timeout, and ambiguous outcomes do not activate a plan.
- Duplicate callbacks do not duplicate subscriptions or extend billing twice.
- Invalid callback signature is rejected.
- Transaction inquiry can reconcile a lost callback.
- Logs redact credentials, access tokens, phone numbers where practical, and signing material.
- Existing sign-in, dashboard, project storage, and media bucket behavior remains unchanged.

## Release rule

Do not merge to `main`, deploy a payment function, or expose a checkout button until the exact Airtel Uganda API contract and required credentials are configured and the UAT acceptance tests pass.
