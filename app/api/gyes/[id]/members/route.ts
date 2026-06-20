import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const members = await prisma.member.findMany({
    where: { gye_id: Number(id) },
    include: { receipt_records: { orderBy: { received_date: "asc" } } },
  });
  return NextResponse.json(members);
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const body = await req.json();
  const { name, share_count, is_owner } = body;

  const member = await prisma.member.create({
    data: {
      gye_id: Number(id),
      name,
      share_count,
      is_owner: is_owner ?? false,
    },
  });
  return NextResponse.json(member, { status: 201 });
}
