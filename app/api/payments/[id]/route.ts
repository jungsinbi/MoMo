import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { is_paid, actual_amount, is_received, actual_receive_amount, memo } = body;

  const current = await prisma.paymentRecord.findUnique({ where: { id: Number(id) } });
  if (!current) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const record = await prisma.paymentRecord.update({
    where: { id: Number(id) },
    data: {
      is_paid: is_paid !== undefined ? is_paid : current.is_paid,
      actual_amount: actual_amount !== undefined ? actual_amount : current.actual_amount,
      is_received: is_received !== undefined ? is_received : current.is_received,
      actual_receive_amount:
        actual_receive_amount !== undefined
          ? actual_receive_amount
          : current.actual_receive_amount,
      memo: memo !== undefined ? memo : current.memo,
    },
  });
  return NextResponse.json(record);
}
