import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { name, share_count, is_owner } = body;

  const current = await prisma.member.findUnique({ where: { id: Number(id) } });
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const member = await prisma.member.update({
    where: { id: Number(id) },
    data: {
      name: name ?? current.name,
      share_count: share_count ?? current.share_count,
      is_owner: is_owner ?? current.is_owner,
    },
  });
  return NextResponse.json(member);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.member.delete({ where: { id: Number(id) } });
  return NextResponse.json({ ok: true });
}
