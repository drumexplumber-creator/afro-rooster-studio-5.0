import "jsr:@supabase/functions-js/edge-runtime.d.ts";

const OPENAI_API = "https://api.openai.com/v1";
const TEXT_MODEL = "gpt-6.3-astra";
const IMAGE_MODEL = "gpt-image-2.6-flare";
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

async function sha256(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function reserveUsage(userId: string, action: string, serviceKey: string, supabaseUrl: string) {
  const response = await fetch(`${supabaseUrl}/rest/v1/rpc/reserve_openai_studio_request`, {
    method: "POST",
    headers: { apikey: serviceKey, Authorization: `Bearer ${serviceKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ p_user_id: userId, p_action: action }),
  });
  if (!response.ok) {
    console.error("OpenAI usage reservation failed:", await response.text());
    throw new Error("AI tools are temporarily unavailable. Please try again later.");
  }
  if (!await response.json()) throw new Error("Your Studio AI usage limit has been reached. Please try again later.");
}

function extractText(data: any): string {
  if (typeof data?.output_text === "string" && data.output_text.trim()) return data.output_text.trim();
  const parts: string[] = [];
  for (const item of Array.isArray(data?.output) ? data.output : []) {
    if (item?.type !== "message" || !Array.isArray(item.content)) continue;
    for (const content of item.content) {
      if (content?.type === "output_text" && typeof content.text === "string") parts.push(content.text);
    }
  }
  return parts.join("\n").trim();
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: corsHeaders });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL");
    const publishableKey = Deno.env.get("SUPABASE_ANON_KEY") ?? Deno.env.get("SUPABASE_PUBLISHABLE_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    const authHeader = req.headers.get("Authorization") ?? "";
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : "";
    if (!token || !supabaseUrl || !publishableKey) return json({ error: "A signed-in Studio account is required." }, 401);

    const identity = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: { apikey: publishableKey, Authorization: `Bearer ${token}` },
    });
    if (!identity.ok) return json({ error: "Please sign in to use Studio AI tools." }, 401);
    const user = await identity.json();
    if (!user?.id) return json({ error: "A valid Studio account is required." }, 401);
    if (!openaiKey) return json({ error: "OpenAI is not connected yet. The server needs the OPENAI_API_KEY secret." }, 503);
    if (!serviceKey) return json({ error: "The secure usage-control service is not configured." }, 503);

    const body = await req.json();
    const action = body?.action;
    const prompt = typeof body?.prompt === "string" ? body.prompt.trim() : "";
    if (!["script", "image"].includes(action)) return json({ error: "Choose script or image generation." }, 400);
    if (!prompt || prompt.length > 5000) return json({ error: "Enter a prompt between 1 and 5000 characters." }, 400);

    await reserveUsage(user.id, action, serviceKey, supabaseUrl);
    const safetyIdentifier = await sha256(user.id);

    if (action === "script") {
      const projectName = typeof body.project_name === "string" ? body.project_name.slice(0, 120) : "Untitled project";
      const format = typeof body.format === "string" ? body.format.slice(0, 100) : "Not specified";
      const response = await fetch(`${OPENAI_API}/responses`, {
        method: "POST",
        headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model: TEXT_MODEL, store: false, safety_identifier: safetyIdentifier, max_output_tokens: 2600,
          input: [
            { role: "system", content: "You are the AFRO ROOSTER STUDIO 5.0 production writer. Create original, practical, production-ready scripts for African audiences. Preserve the user's premise. Return a clear title, logline, characters, scene-by-scene action, dialogue or narration, camera direction, on-screen text, sound notes, and a concise closing. Keep Ugandan settings culturally grounded when requested. Do not claim that a video has been rendered." },
            { role: "user", content: `Project: ${projectName}\nFormat: ${format}\nCreative brief: ${prompt}\n\nWrite a usable production script and scene plan.` },
          ],
        }),
      });
      const data = await response.json();
      if (!response.ok) {
        console.error("OpenAI Responses API error:", data?.error?.message ?? response.status);
        return json({ error: data?.error?.message ?? "OpenAI could not generate the script." }, response.status);
      }
      const text = extractText(data);
      if (!text) return json({ error: "OpenAI returned no script text." }, 502);
      return json({ ok: true, text, model: TEXT_MODEL });
    }

    const ratio = body.aspect_ratio;
    const size = ratio === "9:16" ? "1024x1536" : ratio === "16:9" ? "1536x1024" : "1024x1024";
    const response = await fetch(`${OPENAI_API}/images/generations`, {
      method: "POST",
      headers: { Authorization: `Bearer ${openaiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: IMAGE_MODEL,
        prompt: `Create a polished cinematic production still for AFRO ROOSTER STUDIO 5.0. Follow this creative direction faithfully: ${prompt}`,
        size, quality: "medium", output_format: "png", n: 1, safety_identifier: safetyIdentifier,
      }),
    });
    const data = await response.json();
    if (!response.ok) {
      console.error("OpenAI Images API error:", data?.error?.message ?? response.status);
      return json({ error: data?.error?.message ?? "OpenAI could not generate the image." }, response.status);
    }
    const imageBase64 = data?.data?.[0]?.b64_json;
    if (typeof imageBase64 !== "string" || !imageBase64) return json({ error: "OpenAI returned no image data." }, 502);
    return json({ ok: true, image_base64: imageBase64, mime_type: "image/png", model: IMAGE_MODEL });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unexpected server error.";
    return json({ error: message }, message.includes("limit") ? 429 : 500);
  }
});