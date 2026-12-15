import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MODEL = "fal-ai/wan/v2.7/text-to-video";
const FAL_QUEUE = "https://queue.fal.run";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

function queueUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.hostname !== "queue.fal.run") return null;
    return url.toString();
  } catch {
    return null;
  }
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);

  try {
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    if (!token || !supabaseUrl || !publishableKey) {
      return json({ error: "A valid signed-in Studio account is required." }, 401);
    }

    // Verify the bearer token with Supabase Auth. Gateway JWT validation alone
    // is not sufficient to distinguish a real user session from a public key.
    const identity = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
    });
    if (!identity.ok) return json({ error: "Please sign in to use AI video generation." }, 401);
    const verifiedUser = await identity.json();
    if (!verifiedUser?.id) return json({ error: "A signed-in user account is required." }, 401);

    const falKey = Deno.env.get("FAL_API_KEY");
    if (!falKey) return json({ error: "Server configuration is missing FAL_API_KEY." }, 500);

    const body = await req.json();
    const action = body?.action;

    if (action === "submit") {
      const prompt = typeof body.prompt === "string" ? body.prompt.trim() : "";
      if (!prompt || prompt.length > 5000) {
        return json({ error: "Enter a prompt between 1 and 5000 characters." }, 400);
      }

      const aspectRatio = ["16:9", "9:16", "1:1", "4:3", "3:4"].includes(body.aspect_ratio)
        ? body.aspect_ratio : "9:16";
      const resolution = ["720p", "1080p"].includes(body.resolution)
        ? body.resolution : "720p";
      const duration = Number(body.duration ?? 5);
      if (!Number.isInteger(duration) || duration < 2 || duration > 15) {
        return json({ error: "Duration must be a whole number from 2 to 15 seconds." }, 400);
      }

      const response = await fetch(`${FAL_QUEUE}/${MODEL}`, {
        method: "POST",
        headers: {
          "Authorization": `Key ${falKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          prompt,
          aspect_ratio: aspectRatio,
          resolution,
          duration,
          enable_safety_checker: true,
        }),
      });

      const data = await response.json();
      if (!response.ok) {
        return json({ error: data?.detail ?? data?.message ?? "FAL rejected the video request.", details: data }, response.status);
      }

      return json({
        ok: true,
        request_id: data.request_id,
        status_url: data.status_url,
        response_url: data.response_url,
        queue_position: data.queue_position ?? null,
      });
    }

    if (action === "status" || action === "result") {
      const target = queueUrl(action === "status" ? body.status_url : body.response_url);
      if (!target) return json({ error: "A valid FAL queue URL is required." }, 400);

      const response = await fetch(target, {
        method: "GET",
        headers: { "Authorization": `Key ${falKey}` },
      });
      const data = await response.json();

      if (!response.ok) {
        return json({ error: data?.detail ?? data?.message ?? "FAL request failed.", details: data }, response.status);
      }

      if (action === "status") {
        return json({
          ok: true,
          status: data.status,
          request_id: data.request_id,
          queue_position: data.queue_position ?? null,
          error: data.error ?? null,
        });
      }

      return json({
        ok: true,
        request_id: data.request_id,
        video: data.video ?? null,
        actual_prompt: data.actual_prompt ?? null,
        seed: data.seed ?? null,
      });
    }

    return json({ error: "Unknown action. Use submit, status, or result." }, 400);
  } catch (error) {
    console.error("fal-video error:", error);
    return json({ error: error instanceof Error ? error.message : "Unexpected server error." }, 500);
  }
});