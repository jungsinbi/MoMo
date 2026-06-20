"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDate } from "@/lib/dateUtils";

interface Gye {
  id: number;
  title: string;
  round_count: number;
  total_amount: number;
  start_date: string;
  end_date: string;
  members: { id: number }[];
}

export default function HomePage() {
  const [gyes, setGyes] = useState<Gye[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/gyes")
      .then((r) => r.json())
      .then((data) => {
        setGyes(data);
        setLoading(false);
      });
  }, []);

  return (
    <div className="pb-20">
      <header className="sticky top-0 bg-white border-b border-gray-200 z-10">
        <div className="px-4 py-4 flex items-center justify-between">
          <h1 className="text-2xl font-bold">곗돈 관리</h1>
          <Link
            href="/gye/new"
            className="bg-black text-white text-base font-semibold px-4 py-2 rounded-xl"
          >
            + 새 계 만들기
          </Link>
        </div>
      </header>

      <main className="px-4 pt-4 space-y-3">
        {loading ? (
          <div className="text-center py-16 text-gray-400 text-lg">불러오는 중...</div>
        ) : gyes.length === 0 ? (
          <div className="text-center py-20 text-gray-400">
            <div className="text-5xl mb-4">📋</div>
            <p className="text-xl font-medium">등록된 계가 없습니다</p>
            <p className="text-base mt-2">새 계를 만들어 시작하세요</p>
          </div>
        ) : (
          gyes.map((gye) => (
            <Link
              key={gye.id}
              href={`/gye/${gye.id}`}
              className="block bg-white border border-gray-200 rounded-2xl p-4 shadow-sm active:bg-gray-50"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-bold">{gye.title}</h2>
                  <p className="text-gray-500 text-base mt-1">
                    {gye.round_count}계 · {(gye.total_amount / 10000).toLocaleString()}만원
                  </p>
                </div>
                <span className="text-gray-400 text-2xl">›</span>
              </div>
              <div className="mt-3 flex gap-4 text-sm text-gray-500 border-t border-gray-100 pt-3">
                <span>계원 {gye.members?.length ?? 0}명</span>
                <span>{formatDate(gye.start_date)} ~ {formatDate(gye.end_date)}</span>
              </div>
            </Link>
          ))
        )}
      </main>
    </div>
  );
}
