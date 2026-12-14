import {NextResponse} from "next/server";
import {addTestimonial, countRecentSubmissions, RELATIONSHIPS, type Relationship} from "@/lib/testimonials";
import {clientIp, hashIp, verifyTurnstile} from "@/lib/blog-request";

const RATE_WINDOW_MS = 60 * 60 * 1000;
const RATE_MAX = 3;

type Body = {
  name?: unknown;
  role?: unknown;
  company?: unknown;
  linkedinUrl?: unknown;
  relationship?: unknown;
  body?: unknown;
  locale?: unknown;
  website?: unknown;
  turnstileToken?: unknown;
};

const text = (v: unknown) => (typeof v === "string" ? v : "");
const fail = (error: string, status = 400) => NextResponse.json({ok: false, error}, {status});

/** Public: anyone who worked with Mostafa can leave a recommendation. It is stored as pending. */
export async function POST(request: Request) {
  const input = (await request.json().catch(() => null)) as Body | null;
  if (!input) return fail("invalid_body");

  // Honeypot: a real person never fills a field they cannot see.
  if (text(input.website).trim()) return NextResponse.json({ok: true});

  const ip = clientIp(request);
  const ipHash = await hashIp(ip);

  if (!(await verifyTurnstile(text(input.turnstileToken), ip))) return fail("captcha_failed", 403);
  if ((await countRecentSubmissions(ipHash, Date.now() - RATE_WINDOW_MS)) >= RATE_MAX) {
    return fail("rate_limited", 429);
  }

  const rel = text(input.relationship);
  const result = await addTestimonial({
    name: text(input.name),
    role: text(input.role),
    company: text(input.company),
    linkedinUrl: text(input.linkedinUrl),
    relationship: (RELATIONSHIPS as readonly string[]).includes(rel) ? (rel as Relationship) : "other",
    body: text(input.body),
    locale: text(input.locale),
    ipHash
  });
  if (!result.ok) return fail(result.error);
  return NextResponse.json({ok: true});
}
