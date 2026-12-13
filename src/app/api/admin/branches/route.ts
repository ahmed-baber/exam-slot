import { NextResponse, type NextRequest } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { parseListParams } from "@/lib/list";
import { listBranches } from "@/features/branches/queries";

/** GET /api/admin/branches?q=&page=&pageSize= — admin-only, returns one page + filtered total (PDF 4.7). */
export async function GET(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "admin") return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const params = parseListParams(Object.fromEntries(request.nextUrl.searchParams));
  return NextResponse.json(await listBranches(params));
}
