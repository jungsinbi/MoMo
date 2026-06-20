/**
 * 계산 로직 (설계문서 3절 기준)
 *
 * 용어:
 *   unit_amount = total_amount / (round_count - 1)
 *   수령기록(ReceiptRecord): 몫을 받은 기록 1건 = 1몫 수령
 *
 * receipts: 특정 계원의 수령기록 배열 (received_date 오름차순 정렬 가정)
 *   각 원소: { received_date: Date, is_owner_first_share: boolean }
 *
 * 회차 번호는 1부터 시작
 */

export interface ReceiptInfo {
  received_date: Date;
  is_owner_first_share: boolean;
}

export interface MemberCalcInput {
  id: number;
  name: string;
  share_count: number;
  is_owner: boolean;
  receipts: ReceiptInfo[]; // 이 계원이 받은 몫 목록
}

export interface RoundPayment {
  member_id: number;
  due_principal: number;
  due_interest: number;
  receive_principal: number;
  receive_interest: number; // 수령자가 아니면 0 (이자풀은 수령자 레코드에만)
}

/**
 * 특정 회차(round_no)에서 계원 1인의 납부 원금 계산 (설계문서 3.1)
 *
 * 규칙:
 * - 기본: share_count × unit_amount
 * - 그 회차에 수령하는 몫이 있으면: 수령하는 몫 1개당 unit_amount 할인
 *   (수령 이후 회차부터는 다시 share_count × unit_amount로 복귀)
 */
export function calcPrincipal(
  shareCount: number,
  unitAmount: number,
  receiptsBeforeOrAtRound: ReceiptInfo[], // round_no 회차에 수령하는 몫 포함
  roundNo: number,
  gyeStartDate: Date
): number {
  const receivingThisRound = receiptsBeforeOrAtRound.filter((r) =>
    isSameRound(r.received_date, roundNo, gyeStartDate)
  );
  const discount = receivingThisRound.length * unitAmount;
  return shareCount * unitAmount - discount;
}

/**
 * 특정 회차(round_no)에서 계원 1인의 납부 이자 계산 (설계문서 3.2, 3.3)
 *
 * 규칙:
 * - 이미 받은 몫에 대해 받은 회차의 다음 회차부터 interest_amount 추가
 * - is_owner_first_share=true인 몫은 영구 면제
 */
export function calcInterest(
  interestAmount: number,
  allReceipts: ReceiptInfo[], // 이 계원의 모든 수령기록
  roundNo: number,
  gyeStartDate: Date
): number {
  let total = 0;
  for (const r of allReceipts) {
    if (r.is_owner_first_share) continue; // 계주 1회차 몫 영구면제
    const receiptRound = dateToRoundNo(r.received_date, gyeStartDate);
    if (receiptRound < roundNo) {
      // 수령 다음 회차부터 이자 시작; 경과 회차만큼 누적 증가
      total += interestAmount * (roundNo - receiptRound);
    }
  }
  return total;
}

/**
 * 수령자가 받는 이자풀 계산 (회차 번호 절대 기준)
 * 1~2회차: 0, 3회차: interest_amount, 4회차: 2×interest_amount, ...
 * 공식: interest_amount × max(0, roundNo - 2)
 */
export function calcReceiveInterest(interestAmount: number, roundNo: number): number {
  return interestAmount * Math.max(0, roundNo - 2);
}

/**
 * 특정 회차 전체 계산 결과 반환
 */
export function calcRound(
  gye: {
    id: number;
    round_count: number;
    total_amount: number;
    unit_amount: number;
    interest_amount: number;
    start_date: Date;
  },
  members: MemberCalcInput[],
  roundNo: number
): RoundPayment[] {
  return members.map((m) => {
    const receiptsUpToNow = m.receipts.filter(
      (r) => dateToRoundNo(r.received_date, gye.start_date) <= roundNo
    );
    const isReceivingThisRound = receiptsUpToNow.some((r) =>
      isSameRound(r.received_date, roundNo, gye.start_date)
    );

    const due_principal = calcPrincipal(
      m.share_count,
      gye.unit_amount,
      receiptsUpToNow,
      roundNo,
      gye.start_date
    );
    const due_interest = calcInterest(
      gye.interest_amount,
      m.receipts,
      roundNo,
      gye.start_date
    );

    return {
      member_id: m.id,
      due_principal,
      due_interest,
      receive_principal: isReceivingThisRound ? gye.total_amount : 0,
      receive_interest: isReceivingThisRound ? calcReceiveInterest(gye.interest_amount, roundNo) : 0,
    };
  });
}

/** 날짜 → 회차 번호 변환 (1-based) */
export function dateToRoundNo(date: Date, gyeStartDate: Date): number {
  const d = new Date(date);
  const s = new Date(gyeStartDate);
  return (
    (d.getFullYear() - s.getFullYear()) * 12 +
    (d.getMonth() - s.getMonth()) +
    1
  );
}

/** 회차 번호 → 날짜 변환 */
export function roundNoToDate(roundNo: number, gyeStartDate: Date): Date {
  const s = new Date(gyeStartDate);
  const result = new Date(s);
  result.setMonth(s.getMonth() + roundNo - 1);
  return result;
}

/** 날짜가 해당 회차인지 확인 */
function isSameRound(date: Date, roundNo: number, gyeStartDate: Date): boolean {
  return dateToRoundNo(date, gyeStartDate) === roundNo;
}
