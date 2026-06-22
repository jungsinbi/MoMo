"use client";

import { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { formatDate, addMonths } from "@/lib/dateUtils";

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
  round_count: number;
  total_amount: number;
  start_date: string;
  end_date: string;
  unit_amount: number;
  interest_amount: number;
  members: Member[];
}

export default function GyeDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const pathname = usePathname();
  const [gye, setGye] = useState<Gye | null>(null);
  const [tab, setTab] = useState<"info" | "members">("info");
  const [editInfo, setEditInfo] = useState(false);
  const [infoForm, setInfoForm] = useState<{
    title: string;
    round_count: string;
    total_amount: string;
    start_date: string;
    interest_amount: string;
  } | null>(null);
  const [memberModal, setMemberModal] = useState<{ mode: "new" } | { mode: "edit"; member: Member } | null>(null);
  const [memberForm, setMemberForm] = useState({ name: "", share_count: "", is_owner: false });

  const load = useCallback(() => {
    fetch(`/api/gyes/${id}`)
      .then((r) => r.json())
      .then(setGye);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (!gye) {
    return (
      <div className="flex items-center justify-center h-40 text-gray-400 text-lg">
        불러오는 중...
      </div>
    );
  }

  const remainingShare = (m: Member) =>
    m.share_count - m.receipt_records.length;

  const openEditInfo = () => {
    setInfoForm({
      title: gye.title,
      round_count: String(gye.round_count),
      total_amount: String(gye.total_amount / 10000),
      start_date: gye.start_date.slice(0, 10),
      interest_amount: String(gye.interest_amount / 10000),
    });
    setEditInfo(true);
  };

  const saveInfo = async () => {
    if (!infoForm) return;
    const rc = Number(infoForm.round_count);
    const ta = Number(infoForm.total_amount) * 10000;
    await fetch(`/api/gyes/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: infoForm.title,
        round_count: rc,
        total_amount: ta,
        start_date: infoForm.start_date,
        interest_amount: Number(infoForm.interest_amount) * 10000,
      }),
    });
    setEditInfo(false);
    load();
  };

  const deleteGye = async () => {
    if (!confirm(`"${gye.title}" 계를 삭제하시겠습니까?\n모든 데이터가 삭제됩니다.`)) return;
    await fetch(`/api/gyes/${id}`, { method: "DELETE" });
    router.push("/");
  };

  const openNewMember = () => {
    setMemberForm({ name: "", share_count: "", is_owner: false });
    setMemberModal({ mode: "new" });
  };

  const openEditMember = (m: Member) => {
    setMemberForm({ name: m.name, share_count: String(m.share_count), is_owner: m.is_owner });
    setMemberModal({ mode: "edit", member: m });
  };

  const saveMember = async () => {
    if (!memberModal) return;
    const body = {
      name: memberForm.name,
      share_count: Number(memberForm.share_count),
      is_owner: memberForm.is_owner,
    };
    if (memberModal.mode === "new") {
      await fetch(`/api/gyes/${id}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } else {
      await fetch(`/api/members/${memberModal.member.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    }
    setMemberModal(null);
    load();
  };

  const deleteMember = async (m: Member) => {
    if (!confirm(`"${m.name}" 계원을 삭제하시겠습니까?`)) return;
    await fetch(`/api/members/${m.id}`, { method: "DELETE" });
    load();
  };

  const rc = infoForm ? Number(infoForm.round_count) : gye.round_count;
  const ta = infoForm ? Number(infoForm.total_amount) * 10000 : gye.total_amount;
  const previewUnit = rc > 1 ? Math.round(ta / (rc - 1)) : 0;
  const previewEnd = rc > 0 && infoForm?.start_date
    ? addMonths(new Date(infoForm.start_date), rc - 1)
    : null;

  return (
    <div className="pb-24">
      <header className="sticky top-0 bg-white border-b border-gray-200 z-10">
        <div className="px-4 py-4 flex items-center gap-3">
          <Link href="/" className="text-2xl text-gray-600">‹</Link>
          <h1 className="text-xl font-bold flex-1 truncate">{gye.title}</h1>
        </div>
        <div className="px-4 flex gap-2 pb-3">
          {(["info", "members"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-1.5 rounded-full text-base font-medium transition-colors ${
                tab === t ? "bg-black text-white" : "bg-gray-100 text-gray-600"
              }`}
            >
              {t === "info" ? "계 정보" : "계원 관리"}
            </button>
          ))}
        </div>
      </header>

      {/* 하단 네비게이션 */}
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

      {tab === "info" && (
        <div className="px-4 py-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">계 정보</h2>
            {!editInfo && (
              <button onClick={openEditInfo} className="text-base text-gray-500 underline">
                수정
              </button>
            )}
          </div>

          {!editInfo ? (
            <div className="space-y-3">
              <InfoRow label="계 이름" value={gye.title} />
              <InfoRow label="전체 회차" value={`${gye.round_count}계`} />
              <InfoRow label="1몫 수령 금액" value={`${(gye.total_amount / 10000).toLocaleString()}만원`} />
              <InfoRow label="1몫당 금액" value={`${(gye.unit_amount / 10000).toLocaleString()}만원`} />
              <InfoRow label="1몫 이자" value={`${(gye.interest_amount / 10000).toLocaleString()}만원`} />
              <InfoRow label="시작일" value={formatDate(gye.start_date)} />
              <InfoRow label="종료일" value={formatDate(gye.end_date)} />
              <button
                onClick={deleteGye}
                className="mt-6 w-full border-2 border-red-200 text-red-500 text-base font-medium py-3 rounded-2xl"
              >
                이 계 삭제
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <Field label="계 이름">
                <input
                  value={infoForm!.title}
                  onChange={(e) => setInfoForm({ ...infoForm!, title: e.target.value })}
                  className="input-base"
                />
              </Field>
              <Field label="전체 회차 수">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={2}
                    value={infoForm!.round_count}
                    onChange={(e) => setInfoForm({ ...infoForm!, round_count: e.target.value })}
                    className="input-base flex-1"
                  />
                  <span className="text-lg font-medium text-gray-600">계</span>
                </div>
              </Field>
              <Field label="1몫 수령 금액">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={infoForm!.total_amount}
                    onChange={(e) => setInfoForm({ ...infoForm!, total_amount: e.target.value })}
                    className="input-base flex-1"
                  />
                  <span className="text-lg font-medium text-gray-600">만원</span>
                </div>
              </Field>
              <Field label="계 시작일">
                <input
                  type="date"
                  value={infoForm!.start_date}
                  onChange={(e) => setInfoForm({ ...infoForm!, start_date: e.target.value })}
                  className="input-base"
                />
              </Field>
              <Field label="1몫 이자">
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    value={infoForm!.interest_amount}
                    onChange={(e) => setInfoForm({ ...infoForm!, interest_amount: e.target.value })}
                    className="input-base flex-1"
                  />
                  <span className="text-lg font-medium text-gray-600">만원</span>
                </div>
              </Field>
              {rc > 1 && ta > 0 && (
                <div className="bg-gray-50 rounded-2xl p-4 space-y-2 text-base">
                  <div className="flex justify-between">
                    <span className="text-gray-500">1몫당 금액</span>
                    <span className="font-semibold">{(previewUnit / 10000).toLocaleString()}만원</span>
                  </div>
                  {previewEnd && (
                    <div className="flex justify-between">
                      <span className="text-gray-500">종료일</span>
                      <span className="font-semibold">{formatDate(previewEnd)}</span>
                    </div>
                  )}
                </div>
              )}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => setEditInfo(false)}
                  className="flex-1 border-2 border-gray-200 text-gray-600 text-base font-semibold py-3 rounded-2xl"
                >
                  취소
                </button>
                <button
                  onClick={saveInfo}
                  className="flex-1 bg-black text-white text-base font-semibold py-3 rounded-2xl"
                >
                  저장
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === "members" && (
        <div className="px-4 py-4">
          <div className="flex justify-between items-center mb-4">
            <h2 className="text-lg font-bold">계원 ({gye.members.length}명)</h2>
            <button
              onClick={openNewMember}
              className="bg-black text-white text-base font-semibold px-4 py-2 rounded-xl"
            >
              + 추가
            </button>
          </div>

          <div className="space-y-3">
            {gye.members.length === 0 ? (
              <p className="text-center py-10 text-gray-400 text-lg">계원이 없습니다</p>
            ) : (
              gye.members.map((m) => {
                const rem = remainingShare(m);
                return (
                  <Link
                    key={m.id}
                    href={`/gye/${id}/receipts?member=${m.id}`}
                    className="block bg-white border border-gray-200 rounded-2xl p-4 shadow-sm"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <span className="text-xl font-bold">{m.name}</span>
                        {m.is_owner && (
                          <span className="text-xs font-semibold bg-gray-800 text-white px-2 py-0.5 rounded-full">
                            계주
                          </span>
                        )}
                        {rem > 0 ? (
                          <span className="text-sm font-bold bg-black text-white px-2.5 py-0.5 rounded-full">
                            잔여 {rem}몫
                          </span>
                        ) : (
                          <span className="text-sm font-medium bg-gray-100 text-gray-400 px-2.5 py-0.5 rounded-full">
                            완료
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-base text-gray-500">
                          {(gye.unit_amount * m.share_count / 10000).toLocaleString()}만원({m.share_count}몫)
                        </span>
                        <button
                          onClick={(e) => { e.preventDefault(); openEditMember(m); }}
                          className="text-gray-400 text-base px-2 py-1"
                        >
                          수정
                        </button>
                        <button
                          onClick={(e) => { e.preventDefault(); deleteMember(m); }}
                          className="text-red-400 text-base px-2 py-1"
                        >
                          삭제
                        </button>
                      </div>
                    </div>
                  </Link>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* 계원 추가/수정 모달 */}
      {memberModal !== null && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end">
          <div className="bg-white w-full max-w-lg mx-auto rounded-t-3xl p-6 space-y-4">
            <h3 className="text-xl font-bold">
              {memberModal.mode === "new" ? "계원 추가" : `${memberModal.member.name} 수정`}
            </h3>
            <Field label="이름">
              <input
                value={memberForm.name}
                onChange={(e) => setMemberForm({ ...memberForm, name: e.target.value })}
                placeholder="계원 이름"
                className="input-base"
              />
            </Field>
            <Field label="보유 몫 수">
              <input
                type="number"
                min={1}
                value={memberForm.share_count}
                onChange={(e) => setMemberForm({ ...memberForm, share_count: e.target.value })}
                placeholder="1"
                className="input-base"
              />
            </Field>
            <label className="flex items-center gap-3 text-base font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={memberForm.is_owner}
                onChange={(e) => setMemberForm({ ...memberForm, is_owner: e.target.checked })}
                className="w-5 h-5"
              />
              계주 여부
            </label>
            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setMemberModal(null)}
                className="flex-1 border-2 border-gray-200 text-gray-600 text-base font-semibold py-3 rounded-2xl"
              >
                취소
              </button>
              <button
                onClick={saveMember}
                className="flex-1 bg-black text-white text-base font-semibold py-3 rounded-2xl"
              >
                저장
              </button>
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
        .input-base:focus {
          border-color: #111;
        }
      `}</style>
    </div>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between items-center py-3 border-b border-gray-100">
      <span className="text-base text-gray-500">{label}</span>
      <span className="text-base font-semibold">{value}</span>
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
