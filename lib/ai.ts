import "server-only";
import { GoogleGenAI } from "@google/genai";

// Server-side only: keys never reach the browser.
const TEXT_MODEL = process.env.GEMINI_TEXT_MODEL || "gemini-3.5-flash-lite";

let client: GoogleGenAI | null = null;
function gemini() {
  if (!process.env.GEMINI_API_KEY) throw new Error("GEMINI_API_KEY is not set");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return client;
}

export type InlineImage = { mime: string; b64: string };

export function parseDataUrl(dataUrl: string): InlineImage | null {
  const m = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  return m ? { mime: m[1], b64: m[2] } : null;
}

/**
 * Describes each picture in plain visual terms so an image model can redraw it.
 * One Gemini call for all pictures (e.g. the frames of a video).
 */
export async function describeImages(images: InlineImage[], focus: string): Promise<string[]> {
  if (!images.length) return [];
  const instruction =
    `You will see ${images.length} picture(s). For EACH picture, in order, write one short description ` +
    `(max 25 words, starting with the main subject) of WHAT is shown, so an artist can redraw it in a completely different art style: the main subject ` +
    `(person, animal, product or object), clothing, colours, pose or action, and the setting. ` +
    `Do NOT describe how it was photographed: no words like photo, photograph, realistic, studio, lighting, camera, lens, shadow. ` +
    `No names, no guesses about identity, no text in the image. Focus: ${focus}. ` +
    `Reply as JSON: {"descriptions": ["...", ...]} with exactly ${images.length} item(s).`;
  const contents = [{ role: "user", parts: [{ text: instruction }, ...images.map((i) => ({ inlineData: { mimeType: i.mime, data: i.b64 } }))] }];
  // Free-tier models are sometimes busy (503): fall back through other free vision models.
  const models = [TEXT_MODEL, "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", TEXT_MODEL];
  let text = "";
  let lastErr: unknown;
  for (const model of models) {
    try {
      const res = await gemini().models.generateContent({ model, contents, config: { responseMimeType: "application/json", temperature: 0.2 } });
      text = res.text ?? "";
      if (text) break;
    } catch (e) {
      lastErr = e;
      await new Promise((r) => setTimeout(r, 600));
    }
  }
  if (!text) throw lastErr instanceof Error ? lastErr : new Error("Could not read the picture");
  const parsed = JSON.parse(text) as { descriptions?: unknown };
  const list = Array.isArray(parsed.descriptions) ? parsed.descriptions.map(String) : [];
  if (list.length < images.length) throw new Error("Could not read every picture");
  return list.slice(0, images.length).map((d) => d.replace(/\s+/g, " ").trim().slice(0, 500));
}

export type Generated = { mime: string; b64: string };

let keyBlockedUntil = 0;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function asImage(res: Response): Promise<Generated | null> {
  const mime = res.headers.get("content-type") ?? "";
  if (!res.ok || !mime.startsWith("image/")) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  return buf.length > 2000 ? { mime: mime.split(";")[0], b64: buf.toString("base64") } : null;
}

/**
 * Draws one image from a text prompt with Pollinations Flux.
 * 1. If POLLINATIONS_API_KEY has budget, the keyed endpoint is used (fast, no per-IP wait).
 * 2. Otherwise the free anonymous endpoint, which allows about 1 image per 45 seconds per IP:
 *    when it says "retry after N s" we wait and try again.
 * Throws on failure so the caller refunds the run.
 */
export async function drawImage(prompt: string, opts: { width: number; height: number; seed: number; maxWaitMs?: number }): Promise<Generated> {
  const p = encodeURIComponent(prompt.slice(0, 1400));
  const q = `model=flux&width=${opts.width}&height=${opts.height}&seed=${opts.seed}&nologo=true&private=true`;
  const key = process.env.POLLINATIONS_API_KEY;
  if (key && Date.now() > keyBlockedUntil) {
    try {
      const res = await fetch(`https://gen.pollinations.ai/image/${p}?${q}`, { headers: { Authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(90_000), cache: "no-store" });
      const img = await asImage(res);
      if (img) return img;
      if (res.status === 402 || res.status === 401 || res.status === 403) keyBlockedUntil = Date.now() + 10 * 60_000;
    } catch {
      // fall through to the free endpoint
    }
  }
  const deadline = Date.now() + (opts.maxWaitMs ?? 150_000);
  let lastErr: unknown = new Error("Image service failed");
  for (let attempt = 0; attempt < 5 && Date.now() < deadline; attempt++) {
    try {
      const res = await fetch(`https://image.pollinations.ai/prompt/${p}?${q}`, { signal: AbortSignal.timeout(90_000), cache: "no-store" });
      const img = await asImage(res);
      if (img) return img;
      const body = await res.text().catch(() => "");
      lastErr = new Error(`Image service answered ${res.status}`);
      const m = body.match(/retry after (\d+)\s*s/i);
      if (m) {
        const wait = (Number(m[1]) + 1) * 1000;
        if (Date.now() + wait > deadline) break;
        await sleep(wait);
        continue;
      }
      if (res.status !== 429 && res.status < 500) break;
    } catch (e) {
      lastErr = e;
    }
    await sleep(2000 * (attempt + 1));
  }
  throw lastErr instanceof Error ? lastErr : new Error("Image service failed");
}
