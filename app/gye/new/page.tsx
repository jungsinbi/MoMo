"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { addMonths, formatDate } from "@/lib/dateUtils";

export default function NewGyePage() {
  const router = useRouter();
  const today = new Date();
  const defaultDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

  const [form, setForm] = useState({
    title: "",
    round_count: "",
    total_amount: "",
    start_date: defaultDate,
    interest_amount: "10",
  });
  const [saving, setSaving] = useState(false);

  const rc = Number(form.round_count);
  const ta = Number(form.total_amount) * 10000;
  const unitAmount = rc > 1 ? Math.round(ta / (rc - 1)) : 0;
  const endDate = rc > 0 && form.start_date
    ? addMonths(new Date(form.start_date), rc - 1)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await fetch("/api/gyes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: form.title,
        round_count: rc,
        total_amount: ta,
        start_date: form.start_date,
        interest_amount: Number(form.interest_amount) * 10000,
      }),
    });
    if (res.ok) {
      const gye = await res.json();
      router.push(`/gye/${gye.id}`);
    }
    setSaving(false);
  };

  return (
    <div>
      <header className="sticky top-0 bg-white border-b border-gray-200 z-10">
        <div className="px-4 py-4 flex items-center gap-3">
          <Link href="/" className="text-2xl text-gray-600">‹</Link>
          <h1 className="text-xl font-bold">새 계 만들기</h1>
        </div>
      </header>

      <form onSubmit={handleSubmit} className="px-4 py-6 space-y-6">
        <Field label="계 이름">
          <input
            required
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="예: 26년 11계"
            className="input-base"
          />
        </Field>

        <Field label="전체 회차 수">
          <div className="flex items-center gap-2">
            <input
              required
              type="number"
              min={2}
              value={form.round_count}
              onChange={(e) => setForm({ ...form, round_count: e.target.value })}
              placeholder="21"
              className="input-base flex-1"
            />
            <span className="text-lg font-medium text-gray-600">계</span>
          </div>
        </Field>

        <Field label="1몫 수령 금액">
          <div className="flex items-center gap-2">
            <input
              required
              type="number"
              min={1}
              value={form.total_amount}
              onChange={(e) => setForm({ ...form, total_amount: e.target.value })}
              placeholder="1000"
              className="input-base flex-1"
            />
            <span className="text-lg font-medium text-gray-600">만원</span>
          </div>
        </Field>

        <Field label="계 시작일">
          <input
            required
            type="date"
            value={form.start_date}
            onChange={(e) => setForm({ ...form, start_date: e.target.value })}
            className="input-base"
          />
        </Field>

        <Field label="1몫 이자 (기본 10만원)">
          <div className="flex items-center gap-2">
            <input
              required
              type="number"
              min={0}
              value={form.interest_amount}
              onChange={(e) => setForm({ ...form, interest_amount: e.target.value })}
              className="input-base flex-1"
            />
            <span className="text-lg font-medium text-gray-600">만원</span>
          </div>
        </Field>

        {rc > 1 && ta > 0 && (
          <div className="bg-gray-50 rounded-2xl p-4 space-y-2 text-base">
            <div className="flex justify-between">
              <span className="text-gray-500">1몫당 금액</span>
              <span className="font-semibold">{(unitAmount / 10000).toLocaleString()}만원</span>
            </div>
            {endDate && (
              <div className="flex justify-between">
                <span className="text-gray-500">계 종료일</span>
                <span className="font-semibold">{formatDate(endDate)}</span>
              </div>
            )}
          </div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="w-full bg-black text-white text-lg font-semibold py-4 rounded-2xl mt-4 disabled:opacity-50"
        >
          {saving ? "저장 중..." : "계 만들기"}
        </button>
      </form>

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

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <label className="block text-base font-semibold text-gray-700">{label}</label>
      {children}
    </div>
  );
}
