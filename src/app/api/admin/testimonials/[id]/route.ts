import {NextResponse} from "next/server";
import {deleteTestimonial, setTestimonialStatus} from "@/lib/testimonials";
import {requireAdmin} from "@/lib/require-admin";

type Ctx = {params: Promise<{id: string}>};

const failed = (error: unknown) => {
  console.error("[testimonials]", error);
  const detail = (error instanceof Error ? error.message : String(error)).slice(0, 300);
  return NextResponse.json({ok: false, error: "server_error", detail}, {status: 500});
};

/** Approve a recommendation, or put an approved one back out of sight. */
export async function PUT(request: Request, {params}: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const {id} = await params;
  const body = (await request.json().catch(() => null)) as {status?: unknown} | null;
  const status = body?.status === "approved" ? "approved" : "pending";
  try {
    await setTestimonialStatus(id, status);
    return NextResponse.json({ok: true, status});
  } catch (error) {
    return failed(error);
  }
}

export async function DELETE(_request: Request, {params}: Ctx) {
  const denied = await requireAdmin();
  if (denied) return denied;
  const {id} = await params;
  try {
    await deleteTestimonial(id);
    return NextResponse.json({ok: true});
  } catch (error) {
    return failed(error);
  }
}
