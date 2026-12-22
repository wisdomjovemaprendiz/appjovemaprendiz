import { NextResponse } from "next/server";
import { getRhRequestContext } from "@/lib/rh/acesso-rh";
import { standardDocumentCategories } from "@/lib/rh/documento-categorias";

export const dynamic = "force-dynamic";
export async function GET() {
  try {
    const ctx = await getRhRequestContext();
    if (!ctx) return NextResponse.json({ ok: false, message: "Acesso restrito ao RH." }, { status: 403 });
    const categories = [];
    for (let offset = 0; ; offset += 200) {
      const { data, error } = await ctx.supabase.from("student_document_categories").select("key,label").order("label").order("key").range(offset, offset + 199);
      if (error) throw error;
      categories.push(...(data ?? []).map((row) => ({ value: row.key as string, label: row.label as string })));
      if (!data || data.length < 200) break;
    }
    return NextResponse.json({ ok: true, categories: [...standardDocumentCategories, ...categories] }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[categorias]", error);
    return NextResponse.json({ ok: false, message: "Não foi possível carregar as categorias personalizadas." }, { status: 500 });
  }
}
