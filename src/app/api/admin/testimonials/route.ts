import {NextResponse} from "next/server";
import {hasTestimonialsStore, listAllTestimonials} from "@/lib/testimonials";
import {requireAdmin} from "@/lib/require-admin";

export async function GET() {
  const denied = await requireAdmin();
  if (denied) return denied;
  if (!hasTestimonialsStore()) return NextResponse.json({ok: true, configured: false, testimonials: []});
  try {
    return NextResponse.json({ok: true, configured: true, testimonials: await listAllTestimonials()});
  } catch (error) {
    console.error("[testimonials]", error);
    const detail = (error instanceof Error ? error.message : String(error)).slice(0, 300);
    return NextResponse.json({ok: false, error: "server_error", detail}, {status: 500});
  }
}
