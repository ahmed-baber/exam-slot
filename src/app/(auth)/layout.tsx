import { GraduationCap } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex flex-1 items-center justify-center bg-gradient-to-b from-brand-50 to-slate-50 px-4 py-10">
      <div className="page-enter w-full max-w-sm">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-800 text-white">
            <GraduationCap className="h-7 w-7" aria-hidden />
          </span>
          <h1 className="text-2xl font-semibold text-slate-900">ExamSlot</h1>
          <p className="text-sm text-slate-600">Virtual University · Exam Date Sheet Portal</p>
        </div>
        {children}
      </div>
    </main>
  );
}
