# OpenAI Studio integration

This branch adds authenticated OpenAI script and image generation to AFRO ROOSTER STUDIO 5.0.

## Included
- Supabase Auth gate for Studio AI controls.
- Server-side OpenAI calls through the `openai-studio` Supabase Edge Function.
- Responses API production-script and scene-plan generation.
- Images API image generation in vertical, landscape, and square formats.
- Per-user server-side guardrails: up to 20 script requests and 5 image requests per rolling 24 hours, with a 30-second per-action cooldown.
- Explicit cost confirmation before each request.
- No OpenAI API key in browser code or GitHub.

## Setup before testing
1. Apply `supabase/migrations/20261215010000_openai_studio_usage.sql` to the intended Supabase project.
2. Set `OPENAI_API_KEY` as a Supabase Edge Function secret. Never put it in GitHub, browser code, or chat.
3. Deploy `supabase/functions/openai-studio/index.ts` with JWT verification enabled.
4. Confirm the OpenAI API project has billing and access to the selected GPT Image model. Organization verification may be required for image generation.
5. Test one script request and one image request, then review usage and billing.

## Video limitation
OpenAI's Videos API and Sora API endpoints were shut down on 24 September 2026 and have no one-to-one replacement. This integration generates scripts and images, not finished video files. The storyboard editor remains the planning and export workflow.

## Release safety
- This branch does not change `main` or the live GitHub Pages site.
- No Edge Function is deployed by these code changes.
- No paid API request is made by these code changes.
- Airtel Money and PR #2 are untouched.
- Merge only after reviewing the pull request, configuring the secret, deploying to an approved test project, and passing the checks above.
