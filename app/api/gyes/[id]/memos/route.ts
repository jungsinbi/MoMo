import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { roundNoToDate } from "@/lib/calculations";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const gyeId = Number(id);

  const [gye, members] = await Promise.all([
    prisma.gye.findUnique({ where: { id: gyeId }, select: { start_date: true } }),
    prisma.member.findMany({ where: { gye_id: gyeId }, select: { id: true, name: true } }),
  ]);
  if (!gye) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const memberIds = members.map((m) => m.id);
  const memberMap = new Map(members.map((m) => [m.id, m.name]));

  const [receipts, payments] = await Promise.all([
    prisma.receiptRecord.findMany({
      where: { member_id: { in: memberIds }, memo: { not: null } },
    }),
    prisma.paymentRecord.findMany({
      where: { gye_id: gyeId, memo: { not: null } },
    }),
  ]);

  const result = [
    ...receipts.map((r) => ({
      type: "receipt" as const,
      id: r.id,
      member_name: memberMap.get(r.member_id) ?? "",
      sort_ts: new Date(r.received_date).getTime(),
      round_no: undefined as number | undefined,
      memo: r.memo,
    })),
    ...payments.map((p) => ({
      type: "payment" as const,
      id: p.id,
      member_name: memberMap.get(p.member_id) ?? "",
      sort_ts: roundNoToDate(p.round_no, gye.start_date).getTime(),
      round_no: p.round_no,
      memo: p.memo,
    })),
  ];

  return NextResponse.json(result);
}
