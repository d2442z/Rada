import type { Metadata } from "next";
import { importQuestionsAction } from "@/app/actions/admin";
import { ActionForm, FormField } from "@/components/action-form";
import { Card, PageHeader, Textarea } from "@/components/ui";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "درون‌ریزی سؤالات" };

const SAMPLE = `[
  {
    "field": "مهندسی کامپیوتر",
    "subject": "ساختمان داده‌ها",
    "topic": "درخت‌ها",
    "year": 1402,
    "examType": "official",
    "number": 12,
    "difficulty": "medium",
    "text": "ارتفاع یک درخت دودویی کامل با $n$ گره چقدر است؟",
    "options": ["$\\\\log_2 n$", "$n$", "$n^2$", "$\\\\sqrt{n}$"],
    "correct": 1,
    "explanation": "در درخت کامل، ارتفاع از مرتبه $\\\\lfloor \\\\log_2 n \\\\rfloor$ است.",
    "source": "کنکور ۱۴۰۲",
    "status": "published"
  }
]`;

export default async function ImportPage() {
  await requireAdmin();
  return (
    <div className="max-w-3xl space-y-5">
      <PageHeader title="درون‌ریزی سؤالات" subtitle="افزودن گروهی سؤالات از فایل یا متن JSON" />
      <Card className="space-y-3 text-sm leading-8 text-slate-700">
        <p>
          هر سؤال باید شامل رشته، درس، متن، گزینه‌ها (۲ تا ۶ مورد) و شماره گزینه صحیح (از ۱) باشد. نام رشته، درس، مبحث و
          گروه باید دقیقاً با موارد ثبت‌شده در بخش «مدیریت رشته‌ها»، «مدیریت دروس» و «مدیریت مباحث» یکسان باشد.
        </p>
        <p>
          درون‌ریزی به‌صورت «همه یا هیچ» انجام می‌شود: اگر حتی یک ردیف نامعتبر باشد، هیچ سؤالی ثبت نمی‌شود و خطاها
          گزارش می‌شوند. حداکثر ۵۰۰ سؤال در هر بار.
        </p>
        <pre dir="ltr" className="max-h-72 overflow-auto rounded-lg bg-navy-950 p-3 text-xs leading-6 text-slate-100">
          {SAMPLE}
        </pre>
      </Card>
      <Card>
        <ActionForm action={importQuestionsAction} submitLabel="اعتبارسنجی و درون‌ریزی" pendingLabel="در حال بررسی…">
          <FormField name="file" label="فایل JSON">
            <input type="file" name="file" accept="application/json,.json" className="block w-full text-sm file:me-3 file:rounded-lg file:border-0 file:bg-navy-50 file:px-3 file:py-2" />
          </FormField>
          <FormField name="json" label="یا متن JSON را اینجا بچسبانید">
            <Textarea name="json" dir="ltr" rows={10} className="font-mono text-xs" />
          </FormField>
        </ActionForm>
      </Card>
    </div>
  );
}
