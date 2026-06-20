import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addMonths } from "@/lib/dateUtils";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const gye = await prisma.gye.findUnique({
    where: { id: Number(id) },
    include: {
      members: {
        include: { receipt_records: { orderBy: { received_date: "asc" } } },
      },
    },
  });
  if (!gye) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(gye);
}

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { title, round_count, total_amount, start_date, interest_amount } = body;

  const current = await prisma.gye.findUnique({ where: { id: Number(id) } });
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const rc = round_count ?? current.round_count;
  const ta = total_amount ?? current.total_amount;
  const sd = start_date ? new Date(start_date) : current.start_date;

  const unit_amount = Math.round(ta / (rc - 1));
  const end_date = addMonths(sd, rc - 1);

  const gye = await prisma.gye.update({
    where: { id: Number(id) },
    data: {
      title: title ?? current.title,
      round_count: rc,
      total_amount: ta,
      start_date: sd,
      end_date,
      unit_amount,
      interest_amount: interest_amount ?? current.interest_amount,
    },
  });
  return NextResponse.json(gye);
}

export async function DELETE(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  await prisma.gye.delete({ where: { id: Number(id) } });
  return NextResponse.json({ ok: true });
}
