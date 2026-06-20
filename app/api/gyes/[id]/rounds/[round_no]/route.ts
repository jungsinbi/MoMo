import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { calcRound } from "@/lib/calculations";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ id: string; round_no: string }> }
) {
  const { id, round_no } = await params;
  const gyeId = Number(id);
  const roundNo = Number(round_no);

  const gye = await prisma.gye.findUnique({
    where: { id: gyeId },
    include: {
      members: {
        include: { receipt_records: { orderBy: { received_date: "asc" } } },
      },
    },
  });
  if (!gye) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const memberInputs = gye.members.map((m) => ({
    id: m.id,
    name: m.name,
    share_count: m.share_count,
    is_owner: m.is_owner,
    receipts: m.receipt_records.map((r) => ({
      received_date: r.received_date,
      is_owner_first_share: r.is_owner_first_share,
    })),
  }));

  const calculated = calcRound(
    {
      id: gye.id,
      round_count: gye.round_count,
      total_amount: gye.total_amount,
      unit_amount: gye.unit_amount,
      interest_amount: gye.interest_amount,
      start_date: gye.start_date,
    },
    memberInputs,
    roundNo
  );

  const existing = await prisma.paymentRecord.findMany({
    where: { gye_id: gyeId, round_no: roundNo },
  });
  const existingMap = new Map(existing.map((p) => [p.member_id, p]));

  const records = await Promise.all(
    calculated.map(async (calc) => {
      const ex = existingMap.get(calc.member_id);
      if (ex) {
        // 재계산: due_principal/due_interest는 항상 최신 값으로 업데이트
        // actual_amount는 이전 자동계산값과 같으면 새 계산값으로 업데이트 (사용자 미수정 판단)
        const oldAuto = ex.due_principal + ex.due_interest;
        const newAuto = calc.due_principal + calc.due_interest;
        const actualSynced = ex.actual_amount === oldAuto;
        const oldAutoReceive = ex.receive_principal + ex.receive_interest;
        const newAutoReceive = calc.receive_principal + calc.receive_interest;
        const receiveSynced = ex.actual_receive_amount === oldAutoReceive;

        return prisma.paymentRecord.update({
          where: { id: ex.id },
          data: {
            due_principal: calc.due_principal,
            due_interest: calc.due_interest,
            actual_amount: actualSynced ? newAuto : ex.actual_amount,
            receive_principal: calc.receive_principal,
            receive_interest: calc.receive_interest,
            actual_receive_amount: receiveSynced ? newAutoReceive : ex.actual_receive_amount,
          },
        });
      }

      return prisma.paymentRecord.create({
        data: {
          gye_id: gyeId,
          round_no: roundNo,
          member_id: calc.member_id,
          due_principal: calc.due_principal,
          due_interest: calc.due_interest,
          actual_amount: calc.due_principal + calc.due_interest,
          receive_principal: calc.receive_principal,
          receive_interest: calc.receive_interest,
          actual_receive_amount: calc.receive_principal + calc.receive_interest,
        },
      });
    })
  );

  const membersById = new Map(gye.members.map((m) => [m.id, m]));
  const result = records.map((r) => ({
    ...r,
    member: membersById.get(r.member_id),
  }));

  return NextResponse.json({ gye, round_no: roundNo, records: result });
}
