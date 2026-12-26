import { Building2, ChartPie, FileText } from "lucide-react";
import type { ReactNode } from "react";

import { BrandMark } from "./ui";

/** Two-column frame shared by the sign-in and first-setup pages. */
export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside aria-label="عن النظام" className="hidden flex-col justify-between bg-linear-to-br from-navy to-primary p-12 text-navy-foreground lg:flex">
        <div className="flex items-center gap-3 text-lg font-bold">
          <span className="inline-flex size-12 items-center justify-center rounded-xl bg-white/15 text-2xl font-extrabold">ر</span>
          روافد | Rawafed
        </div>
        <div>
          <p className="text-4xl leading-snug font-extrabold">
            مدفوعات منظّمة
            <br />
            من الطلب إلى التحويل.
          </p>
          <p className="mt-4 max-w-md text-navy-foreground/80">
            أنشئ طلبات الدفع، تابع حالتها، وأدِر بيانات مورديك بآيبانات محقّقة من مكان واحد.
          </p>
          <ul className="mt-8 grid gap-4 text-sm">
            <li className="flex items-center gap-3">
              <FileText className="size-5 shrink-0" aria-hidden="true" /> طلبات دفعة مع صور الفواتير وتفاصيل إضافية
            </li>
            <li className="flex items-center gap-3">
              <Building2 className="size-5 shrink-0" aria-hidden="true" /> دليل موردين بالبنوك والآيبانات مع تحقق فوري من الصيغة
            </li>
            <li className="flex items-center gap-3">
              <ChartPie className="size-5 shrink-0" aria-hidden="true" /> تقارير وصلاحيات حسب الدور وسجل نشاط كامل
            </li>
          </ul>
        </div>
        <p className="text-xs text-navy-foreground/70">© {new Date().getFullYear()} روافد | Rawafed. جميع الحقوق محفوظة.</p>
      </aside>
      <main className="flex flex-col items-center justify-center bg-background p-6">
        <div className="mb-6 flex items-center gap-2.5 font-bold lg:hidden">
          <BrandMark /> روافد | Rawafed
        </div>
        {children}
      </main>
    </div>
  );
}
