"use client";

import { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { dateToRoundNo, roundNoToDate } from "@/lib/calculations";

interface Member {
  id: number;
  name: string;
  share_count: number;
  is_owner: boolean;
  receipt_records: { id: number }[];
}

interface PaymentRecord {
  id: number;
  round_no: number;
  member_id: number;
  due_principal: number;
  due_interest: number;
  is_paid: boolean;
  actual_amount: number | null;
  receive_principal: number;
  receive_interest: number;
  is_received: boolean;
  actual_receive_amount: number | null;
  memo: string | null;
  member?: Member;
}

interface RoundData {
  gye: {
    id: number;
    title: string;
    round_count: number;
    total_amount: number;
    unit_amount: number;
    interest_amount: number;
    start_date: string;
  };
  round_no: number;
  records: PaymentRecord[];
}

function roundLabel(n: number, startDate: string): string {
  const d = roundNoToDate(n, new Date(startDate));
  const yy = String(d.getFullYear()).slice(2);
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${n}회차 - ${yy}년 ${mm}월`;
}

export default function PaymentsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const pathname = usePathname();
  const [roundData, setRoundData] = useState<RoundData | null>(null);
  const [roundNo, setRoundNo] = useState<number | null>(null);
  const [gyeInfo, setGyeInfo] = useState<{ round_count: number; start_date: string } | null>(null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [receiptModal, setReceiptModal] = useState<Member | null>(null);
  const [receiptForm, setReceiptForm] = useState({ date: "", memo: "" });
  const [editModal, setEditModal] = useState<PaymentRecord | null>(null);
  const [editModalAsPayer, setEditModalAsPayer] = useState(false);
  const [editForm, setEditForm] = useState({
    is_paid: false,
    actual_amount: "",
    actual_receive_amount: "",
    memo: "",
  });

  const loadGye = useCallback(() => {
    fetch(`/api/gyes/${id}`).then((r) => r.json()).then((g) => {
      setGyeInfo({ round_count: g.round_count, start_date: g.start_date });
      const currentRound = dateToRoundNo(new Date(), new Date(g.start_date));
      const clampedRound = Math.min(Math.max(1, currentRound), g.round_count);
      setRoundNo(clampedRound);
    });
  }, [id]);

  const loadRound = useCallback(async (rn: number) => {
    const res = await fetch(`/api/gyes/${id}/rounds/${rn}`);
    const data = await res.json();
    setRoundData(data);
  }, [id]);

  useEffect(() => { loadGye(); }, [loadGye]);
  useEffect(() => { if (roundNo !== null) loadRound(roundNo); }, [roundNo, loadRound]);

  if (!roundData || !gyeInfo || roundNo === null) {
    return <div className="flex items-center justify-center h-40 text-gray-400 text-lg">불러오는 중...</div>;
  }

  const { gye, records } = roundData;
  const receivers = records.filter((r) => r.receive_principal > 0);
  const payers = records; // 수령자도 납부현황에 표시

  const openEditModal = (r: PaymentRecord, asPayer = false) => {
    setEditForm({
      is_paid: r.is_paid,
      actual_amount: String(r.actual_amount ?? r.due_principal + r.due_interest),
      actual_receive_amount: String(r.actual_receive_amount ?? r.receive_principal + r.receive_interest),
      memo: r.memo ?? "",
    });
    setEditModal(r);
    setEditModalAsPayer(asPayer);
  };

  const closeEditModal = () => {
    setEditModal(null);
    setEditModalAsPayer(false);
  };

  const saveEdit = async () => {
    if (!editModal) return;
    const isReceiveEdit = !editModalAsPayer && editModal.receive_principal > 0;
    await fetch(`/api/payments/${editModal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...(isReceiveEdit
          ? { actual_receive_amount: Number(editForm.actual_receive_amount) }
          : { is_paid: editForm.is_paid, actual_amount: Number(editForm.actual_amount) }),
        memo: editForm.memo || null,
      }),
    });
    closeEditModal();
    if (roundNo) loadRound(roundNo);
  };

  const togglePaid = async (r: PaymentRecord) => {
    await fetch(`/api/payments/${r.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ is_paid: !r.is_paid }),
    });
    loadRound(roundNo);
  };

  const fmt = (v: number) => `${(v / 10000).toLocaleString()}만원`;

  const defaultReceiptDate = () => {
    if (!gye || roundNo === null) return "";
    const d = roundNoToDate(roundNo, new Date(gye.start_date));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  const openReceiptModal = (member: Member) => {
    setReceiptForm({ date: defaultReceiptDate(), memo: "" });
    setReceiptModal(member);
  };

  const saveReceipt = async () => {
    if (!receiptModal) return;
    const isOwnerFirst = receiptModal.is_owner && receiptModal.receipt_records.length === 0;
    await fetch(`/api/gyes/${id}/receipts`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        member_id: receiptModal.id,
        received_date: receiptForm.date,
        is_owner_first_share: isOwnerFirst,
        memo: receiptForm.memo || null,
      }),
    });
    setReceiptModal(null);
    if (roundNo) loadRound(roundNo);
  };

  return (
    <div className="pb-24">
      <header className="sticky top-0 bg-white border-b border-gray-200 z-10">
        <div className="px-4 py-4 flex items-center gap-3">
          <Link href={`/gye/${id}`} className="text-2xl text-gray-600">‹</Link>
          <h1 className="text-xl font-bold flex-1">입금 내역</h1>
        </div>
        <div className="px-4 pb-3 flex items-center gap-3">
          <button
            onClick={() => setRoundNo((n) => Math.max(1, (n ?? 1) - 1))}
            disabled={roundNo <= 1}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 disabled:opacity-30 text-xl"
          >
            ‹
          </button>
          <button
            onClick={() => setSheetOpen(true)}
            className="flex-1 border-2 border-gray-200 rounded-xl px-3 py-2.5 text-base font-semibold text-center"
          >
            {roundLabel(roundNo, gyeInfo.start_date)}
          </button>
          <button
            onClick={() => setRoundNo((n) => Math.min(gyeInfo.round_count, (n ?? 1) + 1))}
            disabled={roundNo >= gyeInfo.round_count}
            className="w-10 h-10 flex items-center justify-center rounded-full bg-gray-100 text-gray-600 disabled:opacity-30 text-xl"
          >
            ›
          </button>
        </div>
      </header>

      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-white border-t border-gray-200 z-10">
        <div className="flex">
          {[
            { href: `/gye/${id}`, label: "계 정보" },
            { href: `/gye/${id}/receipts`, label: "수령 관리" },
            { href: `/gye/${id}/payments`, label: "입금 내역" },
            { href: `/gye/${id}/memos`, label: "메모" },
          ].map((item) => {
            const active = pathname === item.href;
            return (
              <Link key={item.href} href={item.href} className={`flex-1 py-3 text-center text-sm font-medium transition-colors ${active ? "bg-black text-white font-bold" : "text-gray-400"}`}>
                {item.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <div className="px-4 py-4 space-y-6">
        {/* 수령자 영역 - 수령 날짜가 입력된 경우에만 표시 */}
        {receivers.length > 0 && (
          <div>
            <h2 className="text-lg font-bold mb-3">이번 회차 수령자</h2>
            <div className="space-y-3">
              {receivers.map((r) => (
                <div key={r.id} className="bg-gray-50 border border-gray-200 rounded-2xl p-4">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xl font-bold">{r.member?.name}</span>
                    <button onClick={() => openEditModal(r, false)} className="text-sm text-gray-400 underline">수정</button>
                  </div>
                  <div className="space-y-2 text-base">
                    <div className="flex justify-between">
                      <span className="text-gray-500">원금</span>
                      <span className="font-semibold">{fmt(r.receive_principal)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">이자</span>
                      <span className="font-semibold">{fmt(r.receive_interest)}</span>
                    </div>
                    <div className="flex justify-between border-t border-gray-200 pt-2">
                      <span className="font-bold">합계</span>
                      <span className="font-bold text-lg">{fmt(r.receive_principal + r.receive_interest)}</span>
                    </div>
                    {r.actual_receive_amount !== null && r.actual_receive_amount !== r.receive_principal + r.receive_interest && (
                      <div className="flex justify-between text-gray-500">
                        <span>실제 지급액</span>
                        <span>{fmt(r.actual_receive_amount)}</span>
                      </div>
                    )}
                  </div>
                  {r.memo && <p className="mt-2 text-sm text-gray-400">{r.memo}</p>}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 납부자 영역 */}
        <div>
          <h2 className="text-lg font-bold mb-3">
            납부 현황{" "}
            <span className="text-base font-normal text-gray-500">
              ({payers.filter((r) => r.is_paid).length}/{payers.length}명 완료)
            </span>
          </h2>
          <div className="space-y-3">
            {payers.length === 0 ? (
              <p className="text-center py-8 text-gray-400">계원이 없습니다</p>
            ) : (
              payers.map((r) => (
                <div
                  key={r.id}
                  className={`border rounded-2xl p-4 transition-colors ${
                    r.is_paid ? "bg-gray-50 border-gray-200" : "bg-white border-gray-300"
                  }`}
                >
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xl font-bold">
                      {r.member?.name}
                    </span>
                    <div className="flex items-center gap-3">
                      <button onClick={() => openEditModal(r, true)} className="text-sm text-gray-400 underline">수정</button>
                      <button
                        onClick={() => togglePaid(r)}
                        className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-colors ${
                          r.is_paid
                            ? "bg-black text-white"
                            : "border-2 border-gray-300 text-gray-600"
                        }`}
                      >
                        {r.is_paid ? "✓ 입금" : "입금 확인"}
                      </button>
                    </div>
                  </div>
                  <div className="flex gap-4 text-sm text-gray-500">
                    <span>기준곗돈 {fmt(gye.unit_amount * (r.member?.share_count ?? 0))}</span>
                    <span>곗돈 {fmt(r.due_principal)}</span>
                    {r.due_interest > 0 && <span>이자 {fmt(r.due_interest)}</span>}
                  </div>
                  <div className="flex justify-between items-center mt-1">
                    <span className="text-base font-semibold">
                      합계 {fmt(r.due_principal + r.due_interest)}
                    </span>
                    {r.actual_amount !== null && r.actual_amount !== r.due_principal + r.due_interest && (
                      <span className="text-sm text-gray-400">실제 {fmt(r.actual_amount)}</span>
                    )}
                  </div>
                  {r.memo && <p className="mt-1 text-sm text-gray-400">{r.memo}</p>}
                  {r.member && (() => {
                    const rem = r.member.share_count - r.member.receipt_records.length;
                    return (
                      <button
                        onClick={() => rem > 0 && openReceiptModal(r.member!)}
                        disabled={rem <= 0}
                        className={`mt-2 w-full text-base font-semibold py-2 rounded-xl transition-colors ${
                          rem > 0
                            ? "border-2 border-gray-300 text-gray-700"
                            : "bg-gray-100 text-gray-400 cursor-not-allowed"
                        }`}
                      >
                        수령
                      </button>
                    );
                  })()}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 수령 모달 */}
      {receiptModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end">
          <div className="bg-white w-full max-w-lg mx-auto rounded-t-3xl p-6 space-y-4">
            <h3 className="text-xl font-bold">{receiptModal.name} 수령 처리</h3>
            {receiptModal.is_owner && receiptModal.receipt_records.length === 0 && (
              <div className="bg-gray-50 rounded-xl p-3 text-sm text-gray-600">
                계주의 첫 번째 수령은 이자가 영구 면제됩니다.
              </div>
            )}
            <Field label="수령일">
              <input
                type="date"
                value={receiptForm.date}
                onChange={(e) => setReceiptForm({ ...receiptForm, date: e.target.value })}
                className="input-base"
              />
            </Field>
            <Field label="메모 (선택)">
              <input
                value={receiptForm.memo}
                onChange={(e) => setReceiptForm({ ...receiptForm, memo: e.target.value })}
                placeholder="메모 입력..."
                className="input-base"
              />
            </Field>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setReceiptModal(null)} className="flex-1 border-2 border-gray-200 text-gray-600 text-base font-semibold py-3 rounded-2xl">취소</button>
              <button onClick={saveReceipt} className="flex-1 bg-black text-white text-base font-semibold py-3 rounded-2xl">수령</button>
            </div>
          </div>
        </div>
      )}

      {/* 회차 선택 바텀시트 */}
      {sheetOpen && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end" onClick={() => setSheetOpen(false)}>
          <div
            className="bg-white w-full max-w-lg mx-auto rounded-t-3xl pb-8 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <span className="text-lg font-bold">회차 선택</span>
              <button onClick={() => setSheetOpen(false)} className="text-gray-400 text-2xl leading-none">×</button>
            </div>
            <div className="overflow-y-auto max-h-80">
              {Array.from({ length: gyeInfo.round_count }, (_, i) => i + 1).map((n) => (
                <button
                  key={n}
                  onClick={() => { setRoundNo(n); setSheetOpen(false); }}
                  className={`w-full px-6 py-4 text-left text-base flex items-center justify-between border-b border-gray-50 ${
                    n === roundNo ? "bg-gray-50 font-bold" : "font-medium"
                  }`}
                >
                  <span>{roundLabel(n, gyeInfo.start_date)}</span>
                  {n === roundNo && <span className="text-gray-400 text-sm">현재</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 수정 모달 */}
      {editModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end">
          <div className="bg-white w-full max-w-lg mx-auto rounded-t-3xl p-6 space-y-4">
            <h3 className="text-xl font-bold">{editModal.member?.name} 수정</h3>
            {!editModalAsPayer && editModal.receive_principal > 0 ? (
              <Field label={`실제 지급액 (자동: ${fmt(editModal.receive_principal + editModal.receive_interest)})`}>
                <input
                  type="number"
                  value={editForm.actual_receive_amount}
                  onChange={(e) => setEditForm({ ...editForm, actual_receive_amount: e.target.value })}
                  className="input-base"
                />
              </Field>
            ) : (
              <>
                <label className="flex items-center gap-3 text-base font-medium cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editForm.is_paid}
                    onChange={(e) => setEditForm({ ...editForm, is_paid: e.target.checked })}
                    className="w-5 h-5"
                  />
                  입금 완료
                </label>
                <Field label={`실제 입금액 (자동: ${fmt(editModal.due_principal + editModal.due_interest)})`}>
                  <input
                    type="number"
                    value={editForm.actual_amount}
                    onChange={(e) => setEditForm({ ...editForm, actual_amount: e.target.value })}
                    className="input-base"
                  />
                </Field>
              </>
            )}
            <Field label="메모 (선택)">
              <input
                value={editForm.memo}
                onChange={(e) => setEditForm({ ...editForm, memo: e.target.value })}
                placeholder="메모 입력..."
                className="input-base"
              />
            </Field>
            <div className="flex gap-3 pt-2">
              <button onClick={closeEditModal} className="flex-1 border-2 border-gray-200 text-gray-600 text-base font-semibold py-3 rounded-2xl">취소</button>
              <button onClick={saveEdit} className="flex-1 bg-black text-white text-base font-semibold py-3 rounded-2xl">저장</button>
            </div>
          </div>
        </div>
      )}

      <style jsx global>{`
        .input-base {
          width: 100%;
          border: 2px solid #e5e7eb;
          border-radius: 12px;
          padding: 12px 14px;
          font-size: 17px;
          outline: none;
          background: white;
          font-family: inherit;
        }
        .input-base:focus { border-color: #111; }
      `}</style>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="block text-base font-semibold text-gray-700">{label}</label>
      {children}
    </div>
  );
}
