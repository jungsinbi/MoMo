"use client";

import { use, useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface MemoItem {
  type: "receipt" | "payment";
  id: number;
  member_name: string;
  sort_ts: number;
  round_no?: number;
  memo: string | null;
}

export default function MemosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const pathname = usePathname();
  const [memos, setMemos] = useState<MemoItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [sort, setSort] = useState<"desc" | "asc">("desc");

  const load = useCallback(() => {
    fetch(`/api/gyes/${id}/memos`)
      .then((r) => r.json())
      .then((data) => {
        setMemos(data);
        setLoading(false);
      });
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const deleteMemo = async (m: MemoItem) => {
    if (!confirm("이 메모를 삭제하시겠습니까?")) return;
    const url = m.type === "receipt"
      ? `/api/receipts/${m.id}`
      : `/api/payments/${m.id}`;
    await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ memo: null }),
    });
    load();
  };

  const sorted = [...memos].sort((a, b) =>
    sort === "desc" ? b.sort_ts - a.sort_ts : a.sort_ts - b.sort_ts
  );

  return (
    <div className="pb-24">
      <header className="sticky top-0 bg-white border-b border-gray-200 z-10">
        <div className="px-4 py-4 flex items-center gap-3">
          <Link href={`/gye/${id}`} className="text-2xl text-gray-600">‹</Link>
          <h1 className="text-xl font-bold">메모 모아보기</h1>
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

      <main className="px-4 py-4">
        {loading ? (
          <div className="text-center py-16 text-gray-400 text-lg">불러오는 중...</div>
        ) : (
          <>
            {memos.length > 0 && (
              <div className="flex gap-2 mb-4">
                {(["desc", "asc"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setSort(s)}
                    className={`px-4 py-1.5 rounded-full text-base font-medium transition-colors ${
                      sort === s ? "bg-black text-white" : "bg-gray-100 text-gray-600"
                    }`}
                  >
                    {s === "desc" ? "최신순" : "과거순"}
                  </button>
                ))}
              </div>
            )}
            {sorted.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <div className="text-4xl mb-3">📝</div>
                <p className="text-lg font-medium">메모가 없습니다</p>
              </div>
            ) : (
              <div className="space-y-3">
                {sorted.map((m, i) => (
                  <div key={i} className="bg-white border border-gray-200 rounded-2xl p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-lg font-bold">{m.member_name}</span>
                          {m.type === "payment" && (
                            <span className="text-sm font-bold px-2.5 py-0.5 rounded-full shrink-0 bg-gray-200 text-gray-800">
                              {m.round_no}회차
                            </span>
                          )}
                        </div>
                        <p className="text-base text-gray-800 break-words">{m.memo}</p>
                      </div>
                      <button
                        onClick={() => deleteMemo(m)}
                        className="text-sm text-red-400 underline shrink-0"
                      >
                        삭제
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
