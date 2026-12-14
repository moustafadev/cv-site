import {getSharedStore, type Row, type Stmt} from "@/lib/blog-db";

/**
 * What people who worked with Mostafa say about him. Anyone can submit from /recommend;
 * nothing reaches the CV page until it is approved in /admin, so the section can't be
 * filled by whoever finds the form. Shares the blog's D1 database and dev SQLite file.
 */

export class TestimonialsNotConfiguredError extends Error {
  constructor() {
    super("testimonials_not_configured");
  }
}

const SCHEMA: Stmt[] = [
  {
    sql: `CREATE TABLE IF NOT EXISTS testimonials (
      id TEXT PRIMARY KEY NOT NULL,
      created_at INTEGER NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT '',
      company TEXT NOT NULL DEFAULT '',
      linkedin_url TEXT NOT NULL DEFAULT '',
      relationship TEXT NOT NULL DEFAULT '',
      body TEXT NOT NULL,
      locale TEXT NOT NULL DEFAULT 'en',
      status TEXT NOT NULL DEFAULT 'pending',
      ip_hash TEXT NOT NULL DEFAULT '',
      approved_at INTEGER NOT NULL DEFAULT 0
    )`
  },
  {sql: `CREATE INDEX IF NOT EXISTS idx_testimonials_live ON testimonials(status, approved_at)`},
  {sql: `CREATE INDEX IF NOT EXISTS idx_testimonials_ip ON testimonials(ip_hash, created_at)`}
];

const ready = globalThis as unknown as {__testimonialsReady?: boolean};

async function query(sql: string, params?: (string | number)[]): Promise<Row[]> {
  const store = getSharedStore();
  if (!store) throw new TestimonialsNotConfiguredError();
  if (!ready.__testimonialsReady) {
    await store.batch(SCHEMA);
    ready.__testimonialsReady = true;
  }
  const [rows] = await store.batch([{sql, params}]);
  return rows ?? [];
}

export function hasTestimonialsStore(): boolean {
  return getSharedStore() !== null;
}

/** How the person knows him — shown next to the quote, so a reader can weigh it. */
export const RELATIONSHIPS = ["client", "manager", "colleague", "teammate", "other"] as const;
export type Relationship = (typeof RELATIONSHIPS)[number];

export type Testimonial = {
  id: string;
  createdAt: number;
  name: string;
  role: string;
  company: string;
  linkedinUrl: string;
  relationship: Relationship;
  body: string;
  locale: string;
  status: "pending" | "approved";
};

const str = (v: unknown) => (typeof v === "string" ? v : "");
const num = (v: unknown) => Number(v) || 0;

function toTestimonial(row: Row): Testimonial {
  const rel = str(row.relationship);
  return {
    id: str(row.id),
    createdAt: num(row.created_at),
    name: str(row.name),
    role: str(row.role),
    company: str(row.company),
    linkedinUrl: str(row.linkedin_url),
    relationship: (RELATIONSHIPS as readonly string[]).includes(rel) ? (rel as Relationship) : "other",
    body: str(row.body),
    locale: str(row.locale) || "en",
    status: row.status === "approved" ? "approved" : "pending"
  };
}

const COLUMNS = `id, created_at, name, role, company, linkedin_url, relationship, body, locale, status`;

/** Approved only — what the CV page shows, newest approval first. */
export async function listApprovedTestimonials(): Promise<Testimonial[]> {
  const rows = await query(
    `SELECT ${COLUMNS} FROM testimonials WHERE status = 'approved' ORDER BY approved_at DESC LIMIT 50`
  );
  return rows.map(toTestimonial);
}

export async function listAllTestimonials(): Promise<Testimonial[]> {
  const rows = await query(
    `SELECT ${COLUMNS} FROM testimonials
     ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC LIMIT 200`
  );
  return rows.map(toTestimonial);
}

export type NewTestimonial = {
  name: string;
  role: string;
  company: string;
  linkedinUrl: string;
  relationship: Relationship;
  body: string;
  locale: string;
  ipHash: string;
};

export type SubmitResult = {ok: true} | {ok: false; error: string};

/** Validates and stores one submission as pending. */
export async function addTestimonial(input: NewTestimonial): Promise<SubmitResult> {
  const name = input.name.trim().replace(/\s+/g, " ");
  const body = input.body.trim().replace(/\n{3,}/g, "\n\n");
  const linkedinUrl = input.linkedinUrl.trim();

  if (name.length < 2 || name.length > 80) return {ok: false, error: "invalid_name"};
  if (body.length < 40 || body.length > 1200) return {ok: false, error: "invalid_body"};
  // Optional, but when given it has to be a real LinkedIn profile, not any link.
  if (linkedinUrl && !/^https:\/\/([a-z]{2,3}\.)?linkedin\.com\/(in|company)\/[^\s]+$/i.test(linkedinUrl)) {
    return {ok: false, error: "invalid_linkedin"};
  }

  await query(
    `INSERT INTO testimonials (id, created_at, name, role, company, linkedin_url, relationship, body, locale, status, ip_hash)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`,
    [
      crypto.randomUUID(),
      Date.now(),
      name,
      input.role.trim().slice(0, 100),
      input.company.trim().slice(0, 100),
      linkedinUrl.slice(0, 300),
      input.relationship,
      body,
      input.locale === "ru" ? "ru" : "en",
      input.ipHash
    ]
  );
  return {ok: true};
}

export async function countRecentSubmissions(ipHash: string, sinceMs: number): Promise<number> {
  const rows = await query(`SELECT COUNT(*) AS n FROM testimonials WHERE ip_hash = ? AND created_at > ?`, [
    ipHash,
    sinceMs
  ]);
  return num(rows[0]?.n);
}

export async function setTestimonialStatus(id: string, status: "approved" | "pending"): Promise<void> {
  await query(`UPDATE testimonials SET status = ?, approved_at = ? WHERE id = ?`, [
    status,
    status === "approved" ? Date.now() : 0,
    id
  ]);
}

export async function deleteTestimonial(id: string): Promise<void> {
  await query(`DELETE FROM testimonials WHERE id = ?`, [id]);
}
