import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const MODEL = "fal-ai/wan/v2.7/text-to-video";
const FAL_QUEUE = "https://queue.fal.run";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(data: unknown, status = 200, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...corsHeaders, ...extraHeaders } });
}

async function dbRequest(path: string, serviceKey: string, init: RequestInit = {}) {
  return await fetch(`${Deno.env.get("SUPABASE_URL")}/rest/v1/${path}`, {
    ...init,
    headers: {
      apikey: serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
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

    const identity = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
    });
    if (!identity.ok) return json({ error: "Please sign in to use AI video generation." }, 401);
    const verifiedUser = await identity.json();
    if (!verifiedUser?.id) return json({ error: "A signed-in user account is required." }, 401);

    const falKey = Deno.env.get("FAL_API_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!falKey) return json({ error: "Server configuration is missing FAL_API_KEY." }, 500);
    if (!serviceKey) return json({ error: "Server configuration is missing the database service key. Video requests are safely disabled until it is configured." }, 503);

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

      // Atomic database reservation: at most one request per minute and five per rolling day per user.
      const reservationResponse = await dbRequest("rpc/reserve_fal_video_job", serviceKey, {
        method: "POST",
        body: JSON.stringify({ p_user_id: verifiedUser.id }),
      });
      if (!reservationResponse.ok) {
        console.error("Fal video quota reservation failed:", await reservationResponse.text());
        return json({ error: "Video generation is temporarily unavailable. Please try again later." }, 503);
      }
      const reservationId = await reservationResponse.json();
      if (!reservationId) {
        return json({ error: "Video generation limit reached. Please wait at least one minute between requests; the daily limit is five requests per account." }, 429, { "Retry-After": "60" });
      }

      let response: Response;
      try {
        response = await fetch(`${FAL_QUEUE}/${MODEL}`, {
          method: "POST",
          headers: { "Authorization": `Key ${falKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            prompt,
            aspect_ratio: aspectRatio,
            resolution,
            duration,
            enable_safety_checker: true,
          }),
        });
      } catch (error) {
        await dbRequest(`fal_video_jobs?id=eq.${reservationId}`, serviceKey, { method: "DELETE" });
        throw error;
      }

      const data = await response.json();
      if (!response.ok || typeof data?.request_id !== "string") {
        await dbRequest(`fal_video_jobs?id=eq.${reservationId}`, serviceKey, { method: "DELETE" });
        return json({ error: data?.detail ?? data?.message ?? "FAL rejected the video request." }, response.ok ? 502 : response.status);
      }

      const saved = await dbRequest(`fal_video_jobs?id=eq.${reservationId}&user_id=eq.${verifiedUser.id}`, serviceKey, {
        method: "PATCH",
        headers: { Prefer: "return=minimal" },
        body: JSON.stringify({ fal_request_id: data.request_id }),
      });
      if (!saved.ok) {
        console.error("Could not save FAL request ownership:", await saved.text());
        // Do not return a request ID that the user cannot securely retrieve.
        return json({ error: "The request was submitted but could not be safely registered. Contact Studio support before retrying." }, 502);
      }

      return json({ ok: true, request_id: data.request_id, queue_position: data.queue_position ?? null });
    }

    if (action === "status" || action === "result") {
      const requestId = typeof body.request_id === "string" ? body.request_id : "";
      if (!/^[A-Za-z0-9_-]{8,160}$/.test(requestId)) {
        return json({ error: "A valid video request ID is required." }, 400);
      }

      const owned = await dbRequest(
        `fal_video_jobs?select=id&user_id=eq.${encodeURIComponent(verifiedUser.id)}&fal_request_id=eq.${encodeURIComponent(requestId)}&limit=1`,
        serviceKey,
      );
      if (!owned.ok) {
        console.error("FAL ownership lookup failed:", await owned.text());
        return json({ error: "Unable to verify video request ownership." }, 503);
      }
      const rows = await owned.json();
      if (!Array.isArray(rows) || rows.length !== 1) {
        return json({ error: "This video request was not found for your account." }, 404);
      }

      const endpoint = action === "status"
        ? `${FAL_QUEUE}/${MODEL}/requests/${encodeURIComponent(requestId)}/status`
        : `${FAL_QUEUE}/${MODEL}/requests/${encodeURIComponent(requestId)}`;
      const response = await fetch(endpoint, {
        method: "GET",
        headers: { "Authorization": `Key ${falKey}` },
      });
      const data = await response.json();
      if (!response.ok) {
        return json({ error: data?.detail ?? data?.message ?? "FAL request failed." }, response.status);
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
