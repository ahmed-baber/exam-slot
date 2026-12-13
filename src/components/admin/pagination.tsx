"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/components/ui";

const SIZES = [5, 10, 20, 50];

/** Page links + page-size picker. Every change is a new server request with ?page=&pageSize= (PDF 4.7). */
export function Pagination({ page, pageSize, total, totalPages }: { page: number; pageSize: number; total: number; totalPages: number }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();

  const href = (p: number, size = pageSize) => {
    const next = new URLSearchParams(params);
    next.set("page", String(p));
    next.set("pageSize", String(size));
    return `${pathname}?${next.toString()}`;
  };

  const from = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const to = Math.min(page * pageSize, total);
  const pages = Array.from(new Set([1, page - 1, page, page + 1, totalPages]))
    .filter((p) => p >= 1 && p <= totalPages)
    .sort((a, b) => a - b);

  const linkCls = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm";
  return (
    <div className="flex flex-col gap-3 border-t border-slate-200 px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between">
      <p aria-live="polite">
        Showing <strong>{from}</strong>–<strong>{to}</strong> of <strong>{total}</strong> · Page {page} of {totalPages}
      </p>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-1">
          <span className="sr-only sm:not-sr-only">Rows</span>
          <select
            value={pageSize}
            onChange={(e) => router.push(href(1, Number(e.target.value)))}
            className="rounded-md border border-slate-300 bg-white px-2 py-1"
            aria-label="Rows per page"
          >
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
        <nav className="flex items-center gap-1" aria-label="Pagination">
          {page > 1 ? (
            <Link href={href(page - 1)} className={cn(linkCls, "border-slate-300 hover:bg-slate-50")} aria-label="Previous page">
              <ChevronLeft className="h-4 w-4" />
            </Link>
          ) : (
            <span className={cn(linkCls, "border-slate-200 text-slate-300")} aria-disabled>
              <ChevronLeft className="h-4 w-4" />
            </span>
          )}
          {pages.map((p, i) => (
            <span key={p} className="flex items-center gap-1">
              {i > 0 && p - pages[i - 1] > 1 && <span className="px-1">…</span>}
              <Link
                href={href(p)}
                aria-current={p === page ? "page" : undefined}
                className={cn(linkCls, p === page ? "border-brand-800 bg-brand-800 text-white" : "border-slate-300 hover:bg-slate-50")}
              >
                {p}
              </Link>
            </span>
          ))}
          {page < totalPages ? (
            <Link href={href(page + 1)} className={cn(linkCls, "border-slate-300 hover:bg-slate-50")} aria-label="Next page">
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <span className={cn(linkCls, "border-slate-200 text-slate-300")} aria-disabled>
              <ChevronRight className="h-4 w-4" />
            </span>
          )}
        </nav>
      </div>
    </div>
  );
}
