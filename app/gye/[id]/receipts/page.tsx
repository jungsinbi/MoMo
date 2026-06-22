"use client";

import { use, useEffect, useState, useCallback, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, usePathname } from "next/navigation";
import { formatDate } from "@/lib/dateUtils";

interface ReceiptRecord {
  id: number;
  received_date: string;
  is_owner_first_share: boolean;
  memo: string | null;
}

interface Member {
  id: number;
  name: string;
  share_count: number;
  is_owner: boolean;
  receipt_records: ReceiptRecord[];
}

interface Gye {
  id: number;
  title: string;
  start_date: string;
  unit_amount: number;
  interest_amount: number;
}

type Tab = "member" | "date";

export default function ReceiptsPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={<div className="flex items-center justify-center h-40 text-gray-400 text-lg">불러오는 중...</div>}>
      <ReceiptsContent params={params} />
    </Suspense>
  );
}

function ReceiptsContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const searchParams = useSearchParams();
  const pathname = usePathname();
  const focusMemberId = searchParams.get("member") ? Number(searchParams.get("member")) : null;

  const [gye, setGye] = useState<Gye | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [tab, setTab] = useState<Tab>("member");
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const [receiptModal, setReceiptModal] = useState<Member | null>(null);
  const [receiptForm, setReceiptForm] = useState({ date: "", memo: "" });
  const [editModal, setEditModal] = useState<ReceiptRecord | null>(null);
  const [editForm, setEditForm] = useState({ date: "", memo: "" });
  const [dateSort, setDateSort] = useState<"desc" | "asc">("desc");
  const memberRefs = useRef<Record<number, HTMLDivElement | null>>({});

  const load = useCallback(() => {
    Promise.all([
      fetch(`/api/gyes/${id}`).then((r) => r.json()),
    ]).then(([g]) => {
      setGye(g);
      setMembers(g.members);
    });
  }, [id]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    if (focusMemberId && members.length > 0) {
      setExpanded((prev) => new Set([...prev, focusMemberId]));
      setTimeout(() => {
        memberRefs.current[focusMemberId]?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 100);
    }
  }, [focusMemberId, members.length]);

  if (!gye) return <div className="flex items-center justify-center h-40 text-gray-400 text-lg">불러오는 중...</div>;

  const defaultReceiptDate = (gyeStartDate: string) => {
    const today = new Date();
    const start = new Date(gyeStartDate);
    return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(start.getDate()).padStart(2, "0")}`;
  };

  const openReceiptModal = (m: Member) => {
    setReceiptForm({ date: defaultReceiptDate(gye.start_date), memo: "" });
    setReceiptModal(m);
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
    load();
  };

  const openEditModal = (r: ReceiptRecord) => {
    setEditForm({ date: r.received_date.slice(0, 10), memo: r.memo ?? "" });
    setEditModal(r);
  };

  const saveEdit = async () => {
    if (!editModal) return;
    await fetch(`/api/receipts/${editModal.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ received_date: editForm.date, memo: editForm.memo || null }),
    });
    setEditModal(null);
    load();
  };

  const deleteReceipt = async (r: ReceiptRecord) => {
    if (!confirm("이 수령 기록을 삭제하시겠습니까?")) return;
    await fetch(`/api/receipts/${r.id}`, { method: "DELETE" });
    load();
  };

  const toggleAll = (expand: boolean) => {
    setExpanded(expand ? new Set(members.map((m) => m.id)) : new Set());
  };

  const remainingShare = (m: Member) => m.share_count - m.receipt_records.length;

  // 날짜별 뷰 데이터
  const allReceipts = members
    .flatMap((m) => m.receipt_records.map((r) => ({ ...r, member: m })))
    .sort((a, b) => {
      const diff = new Date(a.received_date).getTime() - new Date(b.received_date).getTime();
      return dateSort === "desc" ? -diff : diff;
    });

  const byDate = allReceipts.reduce<Record<string, typeof allReceipts>>((acc, r) => {
    const key = formatDate(r.received_date);
    if (!acc[key]) acc[key] = [];
    acc[key].push(r);
    return acc;
  }, {});

  return (
    <div className="pb-24">
      <header className="sticky top-0 bg-white border-b border-gray-200 z-10">
        <div className="px-4 py-4 flex items-center gap-3">
          <Link href={`/gye/${id}`} className="text-2xl text-gray-600">‹</Link>
          <h1 className="text-xl font-bold flex-1">수령 관리</h1>
        </div>
        <div className="px-4 flex gap-2 pb-3">
          {(["member", "date"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-full text-base font-medium transition-colors ${
                tab === t ? "bg-black text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              {t === "member" ? "계원별" : "날짜별"}
            </button>
          ))}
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

      {tab === "member" && (
        <div className="px-4 py-4">
          <div className="flex justify-end gap-4 mb-4">
            <button onClick={() => toggleAll(true)} className="text-base font-semibold text-gray-700">전체 펼치기</button>
            <button onClick={() => toggleAll(false)} className="text-base font-semibold text-gray-700">전체 닫기</button>
          </div>

          <div className="space-y-3">
            {members.map((m) => {
              const rem = remainingShare(m);
              const isOpen = expanded.has(m.id);
              return (
                <div
                  key={m.id}
                  ref={(el) => { memberRefs.current[m.id] = el; }}
                  className="bg-white border border-gray-200 rounded-2xl overflow-hidden shadow-sm"
                >
                  <button
                    className="w-full px-4 py-4 flex items-center justify-between text-left"
                    onClick={() => setExpanded((prev) => {
                      const s = new Set(prev);
                      s.has(m.id) ? s.delete(m.id) : s.add(m.id);
                      return s;
                    })}
                  >
                    <div className="flex items-center gap-3">
                      <span className="text-xl font-bold">{m.name}</span>
                      {rem > 0 ? (
                        <span className="text-sm font-bold bg-black text-white px-2.5 py-0.5 rounded-full">잔여 {rem}몫</span>
                      ) : (
                        <span className="text-sm font-medium bg-gray-100 text-gray-400 px-2.5 py-0.5 rounded-full">완료</span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-base text-gray-500">
                        {(gye.unit_amount * m.share_count / 10000).toLocaleString()}만원({m.share_count}몫)
                      </span>
                      <span className="text-gray-400">{isOpen ? "▲" : "▼"}</span>
                    </div>
                  </button>

                  {isOpen && (
                    <div className="border-t border-gray-100 px-4 py-3 space-y-2">
                      {m.receipt_records.length === 0 ? (
                        <p className="text-gray-400 text-base py-2">수령 기록 없음</p>
                      ) : (
                        m.receipt_records
                          .slice()
                          .sort((a, b) => new Date(a.received_date).getTime() - new Date(b.received_date).getTime())
                          .map((r) => (
                            <div key={r.id} className="flex items-center justify-between py-1">
                              <div>
                                <span className="text-base font-medium">{formatDate(r.received_date)}</span>
                                {r.is_owner_first_share && (
                                  <span className="ml-2 text-xs text-gray-400">(이자면제)</span>
                                )}
                                {r.memo && <span className="ml-2 text-sm text-gray-400">{r.memo}</span>}
                              </div>
                              <div className="flex gap-3">
                                <button onClick={() => openEditModal(r)} className="text-sm text-gray-400 underline">수정</button>
                                <button onClick={() => deleteReceipt(r)} className="text-sm text-red-400 underline">삭제</button>
                              </div>
                            </div>
                          ))
                      )}
                      <button
                        onClick={() => rem > 0 && openReceiptModal(m)}
                        disabled={rem <= 0}
                        className={`mt-2 w-full text-base font-semibold py-3 rounded-xl transition-colors ${
                          rem > 0
                            ? "bg-black text-white"
                            : "bg-gray-100 text-gray-400 cursor-not-allowed"
                        }`}
                      >
                        수령
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {tab === "date" && (
        <div className="px-4 py-4 space-y-6">
          <div className="flex gap-2">
            {(["desc", "asc"] as const).map((s) => (
              <button
                key={s}
                onClick={() => setDateSort(s)}
                className={`px-4 py-1.5 rounded-full text-base font-medium transition-colors ${
                  dateSort === s ? "bg-black text-white" : "bg-gray-100 text-gray-600"
                }`}
              >
                {s === "desc" ? "최신순" : "과거순"}
              </button>
            ))}
          </div>
          {Object.keys(byDate).length === 0 ? (
            <p className="text-center py-16 text-gray-400 text-lg">수령 기록이 없습니다</p>
          ) : (
            Object.entries(byDate).map(([date, records]) => (
              <div key={date}>
                <div className="sticky top-[120px] bg-gray-100 text-gray-600 font-semibold text-sm px-3 py-1.5 rounded-lg mb-2 z-10">
                  {date}
                </div>
                <div className="space-y-2">
                  {records.map((r) => (
                    <div key={r.id} className="flex items-center justify-between px-1 py-2 border-b border-gray-100">
                      <button
                        onClick={() => {
                          setTab("member");
                          setExpanded(new Set([r.member.id]));
                          setTimeout(() => {
                            memberRefs.current[r.member.id]?.scrollIntoView({ behavior: "smooth", block: "start" });
                          }, 100);
                        }}
                        className="text-left"
                      >
                        <div className="flex items-center gap-2">
                          <span className="text-lg font-bold">{r.member.name}</span>
                          {r.memo && <span className="text-sm text-gray-400">{r.memo}</span>}
                        </div>
                        {gye && (
                          <div className="text-base text-gray-600 mt-0.5">
                            {((gye.unit_amount * r.member.share_count) / 10000).toLocaleString()}만원({r.member.share_count}몫)
                            {" · "}잔여 {r.member.share_count - r.member.receipt_records.length}몫
                          </div>
                        )}
                      </button>
                      <div className="flex gap-3 shrink-0 ml-2">
                        <button onClick={() => openEditModal(r)} className="text-sm text-gray-400 underline">수정</button>
                        <button onClick={() => deleteReceipt(r)} className="text-sm text-red-400 underline">삭제</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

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

      {/* 수령 수정 모달 */}
      {editModal && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end">
          <div className="bg-white w-full max-w-lg mx-auto rounded-t-3xl p-6 space-y-4">
            <h3 className="text-xl font-bold">수령 수정</h3>
            <Field label="수령일">
              <input
                type="date"
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
                className="input-base"
              />
            </Field>
            <Field label="메모 (선택)">
              <input
                value={editForm.memo}
                onChange={(e) => setEditForm({ ...editForm, memo: e.target.value })}
                placeholder="메모 입력..."
                className="input-base"
              />
            </Field>
            <div className="flex gap-3 pt-2">
              <button onClick={() => setEditModal(null)} className="flex-1 border-2 border-gray-200 text-gray-600 text-base font-semibold py-3 rounded-2xl">취소</button>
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
