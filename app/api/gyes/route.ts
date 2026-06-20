import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { addMonths } from "@/lib/dateUtils";

export async function GET() {
  const gyes = await prisma.gye.findMany({
    orderBy: { created_at: "desc" },
    include: { members: true },
  });
  return NextResponse.json(gyes);
}

export async function POST(req: Request) {
  const body = await req.json();
  const { title, round_count, total_amount, start_date, interest_amount } = body;

  const unit_amount = Math.round(total_amount / (round_count - 1));
  const startDt = new Date(start_date);
  const end_date = addMonths(startDt, round_count - 1);

  const gye = await prisma.gye.create({
    data: {
      title,
      round_count,
      total_amount,
      start_date: startDt,
      end_date,
      unit_amount,
      interest_amount: interest_amount ?? 100000,
    },
  });
  return NextResponse.json(gye, { status: 201 });
}
