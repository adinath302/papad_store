import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { cookies } from "next/headers";
import { validateCsrfToken } from "@/lib/csrf";

// Only slots with a real built-in asset are listed. Empty slots stay unset so
// the storefront shows a skeleton until an admin uploads an image.
const DEFAULT_IMAGES: Record<string, string> = {
  logo: "/logo.png",
};

export async function GET() {
  try {
    const rows = await prisma.siteimage.findMany();
    const map: Record<string, string> = { ...DEFAULT_IMAGES };
    for (const row of rows) {
      map[row.key] = row.url;
    }
    return NextResponse.json(map, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error: any) {
    console.error("Site images GET error:", error);
    return NextResponse.json(DEFAULT_IMAGES);
  }
}

export async function POST(req: Request) {
  try {
    const csrfToken = req.headers.get("x-csrf-token");
    if (!(await validateCsrfToken(csrfToken))) {
      return NextResponse.json({ error: "Invalid CSRF token" }, { status: 403 });
    }

    const cookieStore = await cookies();
    const userId = cookieStore.get("userId")?.value;
    if (!userId) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const user = await prisma.user.findUnique({ where: { id: userId } });
    if (!user || user.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json();
    const { images } = body as { images: Record<string, string> };

    if (!images || typeof images !== "object") {
      return NextResponse.json({ error: "Invalid images data" }, { status: 400 });
    }

    const upserts = Object.entries(images).map(([key, url]) =>
      prisma.siteimage.upsert({
        where: { key },
        update: { url },
        create: { key, url },
      })
    );

    await Promise.all(upserts);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Site images POST error:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
