import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { received_date, memo } = body;

  const current = await prisma.receiptRecord.findUnique({ where: { id: Number(id) } });
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const receipt = await prisma.receiptRecord.update({
    where: { id: Number(id) },
    data: {
      received_date: received_date ? new Date(received_date) : current.received_date,
      memo: memo !== undefined ? memo : current.memo,
    },
  });
  return NextResponse.json(receipt);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.receiptRecord.delete({ where: { id: Number(id) } });
  return NextResponse.json({ ok: true });
}
