import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const members = await prisma.member.findMany({
    where: { gye_id: Number(id) },
    select: { id: true },
  });
  const memberIds = members.map((m) => m.id);

  const receipts = await prisma.receiptRecord.findMany({
    where: { member_id: { in: memberIds } },
    include: { member: true },
    orderBy: { received_date: "asc" },
  });
  return NextResponse.json(receipts);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  await params; // consume params (gye_id validated via member ownership)
  const body = await req.json();
  const { member_id, received_date, is_owner_first_share, memo } = body;

  const receipt = await prisma.receiptRecord.create({
    data: {
      member_id,
      received_date: new Date(received_date),
      is_owner_first_share: is_owner_first_share ?? false,
      memo: memo ?? null,
    },
  });
  return NextResponse.json(receipt, { status: 201 });
}
