import { describe, it, expect } from "vitest";
import {
  calcPrincipal,
  calcInterest,
  calcReceiveInterest,
  calcRound,
  dateToRoundNo,
  roundNoToDate,
} from "./calculations";

// 설계문서 예시 공통 조건
// total_amount=1000만, unit_amount=50만, interest_amount=10만
const UNIT = 500_000;
const INTEREST = 100_000;
const TOTAL = 10_000_000;

function d(year: number, month: number): Date {
  return new Date(year, month - 1, 1);
}

const START = d(2024, 1); // 1회차 = 2024-01

// ---------------------------------------------------------------------------
// dateToRoundNo / roundNoToDate
// ---------------------------------------------------------------------------
describe("dateToRoundNo", () => {
  it("시작월은 1회차", () => {
    expect(dateToRoundNo(d(2024, 1), START)).toBe(1);
  });
  it("다음달은 2회차", () => {
    expect(dateToRoundNo(d(2024, 2), START)).toBe(2);
  });
  it("12개월 후는 13회차", () => {
    expect(dateToRoundNo(d(2025, 1), START)).toBe(13);
  });
});

describe("roundNoToDate", () => {
  it("1회차 → start_date", () => {
    const result = roundNoToDate(1, START);
    expect(result.getFullYear()).toBe(2024);
    expect(result.getMonth()).toBe(0); // January
  });
  it("3회차 → 3개월 후", () => {
    const result = roundNoToDate(3, START);
    expect(result.getFullYear()).toBe(2024);
    expect(result.getMonth()).toBe(2); // March
  });
});

// ---------------------------------------------------------------------------
// calcPrincipal
// ---------------------------------------------------------------------------
describe("calcPrincipal", () => {
  it("수령 없는 회차: shareCount × unit_amount", () => {
    expect(calcPrincipal(3, UNIT, [], 2, START)).toBe(3 * UNIT);
  });

  it("수령하는 회차: shareCount × unit - 1 × unit", () => {
    const receipts = [{ received_date: d(2024, 3), is_owner_first_share: false }];
    // 3회차에 1몫 수령 → 할인 1
    expect(calcPrincipal(3, UNIT, receipts, 3, START)).toBe(2 * UNIT);
  });

  it("수령 이후 회차: 다시 full 납부", () => {
    const receipts = [{ received_date: d(2024, 3), is_owner_first_share: false }];
    // 4회차에는 수령 없음 → 3 × unit
    expect(calcPrincipal(3, UNIT, receipts, 4, START)).toBe(3 * UNIT);
  });
});

// ---------------------------------------------------------------------------
// calcInterest — 설계문서 3.2: flat 이자 (경과 회차 곱하면 안 됨)
// ---------------------------------------------------------------------------
describe("calcInterest (flat 모델)", () => {
  it("수령 전 회차: 이자 0", () => {
    const receipts = [{ received_date: d(2024, 3), is_owner_first_share: false }];
    // 2회차 — 수령은 3회차, 아직 이자 없음
    expect(calcInterest(INTEREST, receipts, 2, START)).toBe(0);
  });

  it("수령한 그 회차: 이자 0 (다음 회차부터 시작)", () => {
    const receipts = [{ received_date: d(2024, 3), is_owner_first_share: false }];
    expect(calcInterest(INTEREST, receipts, 3, START)).toBe(0);
  });

  it("수령 다음 회차: interest_amount × 1 (flat)", () => {
    const receipts = [{ received_date: d(2024, 3), is_owner_first_share: false }];
    expect(calcInterest(INTEREST, receipts, 4, START)).toBe(INTEREST);
  });

  it("수령 2회차 후: 여전히 interest_amount × 1 (누적 증가 없음)", () => {
    const receipts = [{ received_date: d(2024, 3), is_owner_first_share: false }];
    // 5회차 — flat이므로 여전히 10만
    expect(calcInterest(INTEREST, receipts, 5, START)).toBe(INTEREST);
  });

  it("몫 2개, 각각 다른 회차 수령: 둘 다 이자 대상이면 2×interest_amount", () => {
    const receipts = [
      { received_date: d(2024, 3), is_owner_first_share: false }, // 3회차 수령
      { received_date: d(2024, 4), is_owner_first_share: false }, // 4회차 수령
    ];
    // 5회차: 두 몫 모두 이자 대상 → 10만 + 10만 = 20만
    expect(calcInterest(INTEREST, receipts, 5, START)).toBe(2 * INTEREST);
  });

  it("is_owner_first_share=true인 몫은 영구 면제", () => {
    const receipts = [{ received_date: d(2024, 1), is_owner_first_share: true }];
    // 10회차여도 이자 0
    expect(calcInterest(INTEREST, receipts, 10, START)).toBe(0);
  });

  it("계주: 1회차 몫(면제) + 5회차 몫(이자 대상) — 6회차 이후 이자 10만", () => {
    const receipts = [
      { received_date: d(2024, 1), is_owner_first_share: true },  // 면제
      { received_date: d(2024, 5), is_owner_first_share: false }, // 5회차 수령
    ];
    // 6회차: 1회차 면제, 5회차 몫 이자 시작 → 10만
    expect(calcInterest(INTEREST, receipts, 6, START)).toBe(INTEREST);
    // 8회차: flat이므로 여전히 10만
    expect(calcInterest(INTEREST, receipts, 8, START)).toBe(INTEREST);
  });
});

// ---------------------------------------------------------------------------
// calcReceiveInterest
// ---------------------------------------------------------------------------
describe("calcReceiveInterest (이자풀)", () => {
  it("1회차: 0", () => expect(calcReceiveInterest(INTEREST, 1)).toBe(0));
  it("2회차: 0", () => expect(calcReceiveInterest(INTEREST, 2)).toBe(0));
  it("3회차: interest_amount", () => expect(calcReceiveInterest(INTEREST, 3)).toBe(INTEREST));
  it("4회차: 2×interest_amount", () => expect(calcReceiveInterest(INTEREST, 4)).toBe(2 * INTEREST));
  it("6회차: 4×interest_amount", () => expect(calcReceiveInterest(INTEREST, 6)).toBe(4 * INTEREST));
});

// ---------------------------------------------------------------------------
// calcRound — 설계문서 3.5 표 예시 (11회차 축소판, 일부 회차)
// ---------------------------------------------------------------------------
describe("calcRound 통합", () => {
  // 설계문서 예시: 계원 a(3몫), b(4몫), c(1몫)×4명... 간소화하여 a·b만 사용
  const gye = {
    id: 1,
    round_count: 11,
    total_amount: TOTAL,
    unit_amount: UNIT,
    interest_amount: INTEREST,
    start_date: START,
  };

  it("1회차 — 수령자 없음, 이자 없음", () => {
    const members = [
      { id: 1, name: "a", share_count: 3, is_owner: false, receipts: [] },
      { id: 2, name: "b", share_count: 4, is_owner: false, receipts: [] },
    ];
    const result = calcRound(gye, members, 1);
    const a = result.find((r) => r.member_id === 1)!;
    const b = result.find((r) => r.member_id === 2)!;

    expect(a.due_principal).toBe(3 * UNIT);
    expect(a.due_interest).toBe(0);
    expect(a.receive_principal).toBe(0);
    expect(b.due_principal).toBe(4 * UNIT);
    expect(b.due_interest).toBe(0);
  });

  it("3회차 — a가 1몫 수령: 원금 할인, 이자 0 (수령 당회차), 이자풀 수령", () => {
    const members = [
      {
        id: 1,
        name: "a",
        share_count: 3,
        is_owner: false,
        receipts: [{ received_date: d(2024, 3), is_owner_first_share: false }],
      },
      { id: 2, name: "b", share_count: 4, is_owner: false, receipts: [] },
    ];
    const result = calcRound(gye, members, 3);
    const a = result.find((r) => r.member_id === 1)!;

    expect(a.due_principal).toBe(2 * UNIT); // 3몫 - 1 할인
    expect(a.due_interest).toBe(0);          // 수령 당회차 이자 없음
    expect(a.receive_principal).toBe(TOTAL);
    expect(a.receive_interest).toBe(INTEREST); // 3회차 이자풀 = interest × (3-2)
  });

  it("4회차 — a 수령 다음 회차: 원금 full, 이자 flat 10만 (경과 회차 곱 없음)", () => {
    const members = [
      {
        id: 1,
        name: "a",
        share_count: 3,
        is_owner: false,
        receipts: [{ received_date: d(2024, 3), is_owner_first_share: false }],
      },
      { id: 2, name: "b", share_count: 4, is_owner: false, receipts: [] },
    ];
    const result = calcRound(gye, members, 4);
    const a = result.find((r) => r.member_id === 1)!;

    expect(a.due_principal).toBe(3 * UNIT); // 수령 이후 full 복귀
    expect(a.due_interest).toBe(INTEREST);   // flat 10만, 경과 회차 곱 없음
  });

  it("6회차 — a 수령 3회차 후: 이자 여전히 flat 10만", () => {
    const members = [
      {
        id: 1,
        name: "a",
        share_count: 3,
        is_owner: false,
        receipts: [{ received_date: d(2024, 3), is_owner_first_share: false }],
      },
    ];
    const result = calcRound(gye, members, 6);
    const a = result[0];

    // flat이므로 10만, 30만이 아님
    expect(a.due_interest).toBe(INTEREST);
  });
});
