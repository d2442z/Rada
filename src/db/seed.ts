/**
 * Idempotent bootstrap data: an optional admin account (from env) and a starter
 * academic structure with real Persian sample questions. Runs only when the
 * database has no fields yet, so it never overwrites admin-managed content.
 */
import { eq, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  examGroups,
  fields,
  questionExplanations,
  questionOptions,
  questions,
  subjects,
  topics,
  users,
} from "@/db/schema";
import { hashPassword } from "@/lib/auth/password";

type Q = {
  subject: string;
  topic: string;
  year: number;
  number: number;
  difficulty: "easy" | "medium" | "hard";
  type?: "official" | "mock";
  text: string;
  options: string[];
  correct: number;
  explanation?: string;
};

const STRUCTURE = [
  {
    field: "مهندسی کامپیوتر",
    description: "علوم و مهندسی کامپیوتر (نرم‌افزار، هوش مصنوعی، شبکه)",
    group: "گروه ۱ — فنی و مهندسی",
    subjects: {
      "ساختمان داده‌ها": ["آرایه و لیست پیوندی", "درخت‌ها", "تحلیل الگوریتم‌ها"],
      "سیستم‌عامل": ["زمان‌بندی پردازه‌ها", "مدیریت حافظه", "بن‌بست"],
      "پایگاه داده": ["جبر رابطه‌ای و کلیدها", "نرمال‌سازی", "تراکنش‌ها"],
      "ریاضیات گسسته": ["ترکیبیات", "نظریه گراف"],
    },
  },
  {
    field: "مدیریت",
    description: "مدیریت بازرگانی، دولتی و صنعتی",
    group: "گروه ۲ — علوم انسانی",
    subjects: {
      "مبانی سازمان و مدیریت": ["وظایف مدیریت", "مکاتب مدیریت"],
      "اقتصاد خرد": ["عرضه و تقاضا"],
    },
  },
  {
    field: "حسابداری",
    description: "حسابداری مالی و صنعتی",
    group: "گروه ۲ — علوم انسانی",
    subjects: {
      "حسابداری مالی": ["مفاهیم پایه", "استهلاک", "موجودی کالا"],
      "حسابداری صنعتی": ["طبقه‌بندی هزینه‌ها"],
    },
  },
];

const CS = "مهندسی کامپیوتر";
const MG = "مدیریت";
const AC = "حسابداری";

const QUESTIONS: { field: string; q: Q }[] = [
  // ---- Data structures
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "آرایه و لیست پیوندی", year: 1402, number: 3, difficulty: "easy", text: "زمان دسترسی به عنصر $i$ام یک آرایه (با داشتن اندیس) در بدترین حالت از چه مرتبه‌ای است؟", options: ["$O(1)$", "$O(n)$", "$O(\\log n)$", "$O(n\\log n)$"], correct: 1, explanation: "عناصر آرایه در حافظه پیوسته قرار دارند؛ آدرس عنصر $i$ام با محاسبه‌ی مستقیم $base + i\\times size$ به دست می‌آید، بنابراین دسترسی در زمان ثابت است." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "آرایه و لیست پیوندی", year: 1401, number: 7, difficulty: "easy", text: "درج یک گره در ابتدای یک لیست پیوندی یک‌طرفه (با داشتن اشاره‌گر به سر لیست) چه مرتبه‌ای دارد؟", options: ["$O(1)$", "$O(n)$", "$O(n^2)$", "$O(\\log n)$"], correct: 1, explanation: "فقط کافی است اشاره‌گر گره جدید به سر قبلی و سرِ لیست به گره جدید تنظیم شود." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "آرایه و لیست پیوندی", year: 1403, number: 9, difficulty: "medium", type: "mock", text: "کدام ساختمان داده برای پیاده‌سازی «صف اولویت» با زمان درج و حذف کمینه $O(\\log n)$ مناسب‌تر است؟", options: ["پشته", "هرم دودویی (Heap)", "لیست پیوندی ساده", "آرایه مرتب"], correct: 2, explanation: "در هرم دودویی هم درج و هم حذف کمینه/بیشینه در $O(\\log n)$ انجام می‌شود." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "درخت‌ها", year: 1402, number: 12, difficulty: "medium", text: "ارتفاع یک درخت دودویی کامل با $n$ گره از چه مرتبه‌ای است؟", options: ["$\\log_2 n$", "$n$", "$n^2$", "$\\sqrt{n}$"], correct: 1, explanation: "در درخت دودویی کامل، هر سطح تقریباً دو برابر سطح قبل گره دارد؛ پس ارتفاع برابر $\\lfloor \\log_2 n \\rfloor$ است." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "درخت‌ها", year: 1401, number: 14, difficulty: "easy", text: "پیمایش میان‌ترتیب (Inorder) یک درخت جستجوی دودویی، کلیدها را به چه ترتیبی تولید می‌کند؟", options: ["نزولی", "صعودی", "تصادفی", "به ترتیب درج"], correct: 2 } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "درخت‌ها", year: 1403, number: 15, difficulty: "medium", text: "حداکثر تعداد گره‌ها در یک درخت دودویی به ارتفاع $h$ (ارتفاع ریشه صفر) چقدر است؟", options: ["$2^h$", "$2^{h+1}-1$", "$2h+1$", "$h^2$"], correct: 2, explanation: "تعداد گره‌های سطح $i$ حداکثر $2^i$ است؛ جمع سطح‌های ۰ تا $h$ برابر $\\sum_{i=0}^{h}2^i = 2^{h+1}-1$ می‌شود." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "تحلیل الگوریتم‌ها", year: 1402, number: 20, difficulty: "easy", text: "مرتبه‌ی زمانی قطعه‌کد زیر کدام است؟\n```python\nfor i in range(n):\n    for j in range(n):\n        x += 1\n```", options: ["$O(n)$", "$O(n^2)$", "$O(\\log n)$", "$O(n^3)$"], correct: 2, explanation: "حلقه‌ی داخلی $n$ بار و حلقه‌ی بیرونی نیز $n$ بار اجرا می‌شود؛ مجموع $n\\times n=n^2$ بار." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "تحلیل الگوریتم‌ها", year: 1401, number: 22, difficulty: "medium", text: "جواب رابطه‌ی بازگشتی $T(n)=2T(n/2)+n$ کدام است؟", options: ["$\\Theta(n)$", "$\\Theta(n\\log n)$", "$\\Theta(n^2)$", "$\\Theta(\\log n)$"], correct: 2, explanation: "طبق قضیه‌ی اصلی ($a=2,\\ b=2,\\ f(n)=n=n^{\\log_b a}$) حالت دوم برقرار است و جواب $\\Theta(n\\log n)$ می‌شود." } },
  { field: CS, q: { subject: "ساختمان داده‌ها", topic: "تحلیل الگوریتم‌ها", year: 1403, number: 24, difficulty: "easy", text: "بدترین زمان جستجوی دودویی در یک آرایه‌ی مرتب با $n$ عنصر چقدر است؟", options: ["$O(n)$", "$O(\\log n)$", "$O(1)$", "$O(n\\log n)$"], correct: 2 } },
  // ---- OS
  { field: CS, q: { subject: "سیستم‌عامل", topic: "زمان‌بندی پردازه‌ها", year: 1402, number: 30, difficulty: "easy", text: "«اثر کاروانی» (Convoy Effect) در کدام الگوریتم زمان‌بندی دیده می‌شود؟", options: ["Round Robin", "FCFS", "SRTF", "Priority با پیش‌دستی"], correct: 2, explanation: "در FCFS اگر پردازه‌ی طولانی ابتدا برسد، پردازه‌های کوتاه پشت آن منتظر می‌مانند." } },
  { field: CS, q: { subject: "سیستم‌عامل", topic: "زمان‌بندی پردازه‌ها", year: 1401, number: 31, difficulty: "medium", text: "در الگوریتم Round Robin اگر کوانتوم زمانی بسیار بزرگ باشد، رفتار الگوریتم به کدام الگوریتم نزدیک می‌شود؟", options: ["SJF", "FCFS", "LIFO", "SRTF"], correct: 2 } },
  { field: CS, q: { subject: "سیستم‌عامل", topic: "مدیریت حافظه", year: 1403, number: 33, difficulty: "medium", text: "ناهنجاری بلادی (Belady's Anomaly) در کدام الگوریتم جایگزینی صفحه ممکن است رخ دهد؟", options: ["LRU", "FIFO", "Optimal", "هیچ‌کدام"], correct: 2, explanation: "الگوریتم‌های پشته‌ای مانند LRU و Optimal دچار این ناهنجاری نمی‌شوند؛ اما در FIFO ممکن است با افزایش قاب‌ها، خطای صفحه بیشتر شود." } },
  { field: CS, q: { subject: "سیستم‌عامل", topic: "مدیریت حافظه", year: 1402, number: 34, difficulty: "easy", text: "«خطای صفحه» (Page Fault) چه زمانی رخ می‌دهد؟", options: ["صفحه‌ی مورد نیاز در حافظه‌ی اصلی نباشد", "حافظه‌ی نهان پر شود", "پردازه پایان یابد", "دیسک خراب شود"], correct: 1 } },
  { field: CS, q: { subject: "سیستم‌عامل", topic: "بن‌بست", year: 1401, number: 36, difficulty: "medium", text: "کدام گزینه جزو شرایط لازم برای وقوع بن‌بست «نیست»؟", options: ["انحصار متقابل", "نگه‌داشتن و انتظار", "عدم پس‌گرفتن منابع (No Preemption)", "اشتراک‌گذاری آزاد منابع"], correct: 4, explanation: "چهار شرط لازم: انحصار متقابل، نگه‌داشتن و انتظار، عدم پس‌گرفتن و انتظار حلقوی." } },
  // ---- DB
  { field: CS, q: { subject: "پایگاه داده", topic: "جبر رابطه‌ای و کلیدها", year: 1402, number: 40, difficulty: "easy", text: "کدام ویژگی درباره‌ی کلید اصلی (Primary Key) صحیح است؟", options: ["می‌تواند مقدار NULL داشته باشد", "یکتا است و نمی‌تواند NULL باشد", "فقط یک ستون می‌تواند باشد", "تکراری بودن مقدار آن مجاز است"], correct: 2 } },
  { field: CS, q: { subject: "پایگاه داده", topic: "جبر رابطه‌ای و کلیدها", year: 1403, number: 41, difficulty: "easy", text: "در جبر رابطه‌ای، عملگر $\\sigma$ کدام عمل را انجام می‌دهد؟", options: ["پرتو (Projection)", "گزینش (Selection)", "ضرب دکارتی", "اجتماع"], correct: 2 } },
  { field: CS, q: { subject: "پایگاه داده", topic: "نرمال‌سازی", year: 1401, number: 43, difficulty: "hard", text: "کدام عبارت درباره‌ی ارتباط BCNF و 3NF صحیح است؟", options: ["هر رابطه در 3NF حتماً در BCNF است", "هر رابطه در BCNF حتماً در 3NF است", "این دو معادل‌اند", "هیچ ارتباطی ندارند"], correct: 2, explanation: "BCNF شرط سخت‌گیرانه‌تری از 3NF است؛ بنابراین هر رابطه‌ی BCNF در 3NF نیز هست، ولی عکس آن همواره درست نیست." } },
  { field: CS, q: { subject: "پایگاه داده", topic: "تراکنش‌ها", year: 1402, number: 45, difficulty: "medium", text: "کدام ویژگی ACID تضمین می‌کند که اجرای همروند تراکنش‌ها معادل یک اجرای سریالی باشد؟", options: ["اتمیک بودن", "ثبات (Consistency)", "ایزولاسیون (Isolation)", "پایایی (Durability)"], correct: 3 } },
  // ---- Discrete
  { field: CS, q: { subject: "ریاضیات گسسته", topic: "ترکیبیات", year: 1403, number: 50, difficulty: "easy", text: "یک مجموعه‌ی $n$ عضوی چند زیرمجموعه دارد؟", options: ["$n^2$", "$2^n$", "$n!$", "$2n$"], correct: 2, explanation: "هر عضو یا در زیرمجموعه هست یا نیست؛ پس $2\\times 2\\times\\cdots\\times 2 = 2^n$." } },
  { field: CS, q: { subject: "ریاضیات گسسته", topic: "ترکیبیات", year: 1401, number: 51, difficulty: "easy", text: "تعداد جایگشت‌های ۵ شیء متمایز چقدر است؟", options: ["۲۴", "۶۰", "۱۲۰", "۲۵"], correct: 3, explanation: "$5! = 5\\times4\\times3\\times2\\times1 = 120$" } },
  { field: CS, q: { subject: "ریاضیات گسسته", topic: "نظریه گراف", year: 1402, number: 53, difficulty: "medium", text: "تعداد یال‌های گراف کامل $K_n$ چقدر است؟", options: ["$n^2$", "$\\frac{n(n-1)}{2}$", "$n-1$", "$2^n$"], correct: 2, explanation: "هر دو رأس با یک یال به هم وصل‌اند؛ پس تعداد یال‌ها $\\binom{n}{2}=\\frac{n(n-1)}{2}$ است." } },
  { field: CS, q: { subject: "ریاضیات گسسته", topic: "نظریه گراف", year: 1403, number: 54, difficulty: "medium", type: "mock", text: "اگر یک گراف ساده ۱۰ یال داشته باشد، مجموع درجه‌ی رأس‌های آن چند است؟", options: ["۱۰", "۲۰", "۵", "۱۰۰"], correct: 2, explanation: "طبق لم دست‌دهی، مجموع درجات برابر $2|E| = 20$ است." } },
  // ---- Management
  { field: MG, q: { subject: "مبانی سازمان و مدیریت", topic: "وظایف مدیریت", year: 1402, number: 5, difficulty: "easy", text: "کدام وظیفه‌ی مدیریت به تعیین اهداف و روش‌های رسیدن به آن‌ها مربوط می‌شود؟", options: ["کنترل", "برنامه‌ریزی", "سازمان‌دهی", "هدایت"], correct: 2, explanation: "برنامه‌ریزی نخستین وظیفه‌ی مدیریت است و تعیین هدف و ترسیم مسیر دستیابی به آن را شامل می‌شود." } },
  { field: MG, q: { subject: "مبانی سازمان و مدیریت", topic: "وظایف مدیریت", year: 1401, number: 6, difficulty: "medium", text: "اصل «وحدت فرماندهی» از اصول چهارده‌گانه‌ی کدام نظریه‌پرداز است و چه مفهومی دارد؟", options: ["تیلور — هر کارگر یک ابزار", "فایول — هر کارمند فقط از یک مافوق دستور بگیرد", "وبر — سلسله‌مراتب اداری", "مزلو — نیازهای پنج‌گانه"], correct: 2 } },
  { field: MG, q: { subject: "مبانی سازمان و مدیریت", topic: "مکاتب مدیریت", year: 1403, number: 8, difficulty: "easy", text: "مطالعات هاثورن (Hawthorne) به کدام مکتب مدیریت منجر شد؟", options: ["مدیریت علمی", "روابط انسانی", "بوروکراسی", "نظریه سیستم‌ها"], correct: 2 } },
  { field: MG, q: { subject: "اقتصاد خرد", topic: "عرضه و تقاضا", year: 1402, number: 10, difficulty: "easy", text: "بر اساس قانون تقاضا، با فرض ثبات سایر شرایط، افزایش قیمت کالا چه تأثیری بر مقدار تقاضا دارد؟", options: ["افزایش", "کاهش", "بی‌تأثیر", "ابتدا افزایش سپس کاهش"], correct: 2 } },
  { field: MG, q: { subject: "اقتصاد خرد", topic: "عرضه و تقاضا", year: 1401, number: 11, difficulty: "medium", text: "اگر کشش قیمتی تقاضای کالایی بزرگ‌تر از یک باشد، افزایش قیمت چه اثری بر درآمد کل فروشنده دارد؟", options: ["درآمد افزایش می‌یابد", "درآمد کاهش می‌یابد", "درآمد ثابت می‌ماند", "قابل تعیین نیست"], correct: 2, explanation: "در تقاضای کشش‌پذیر ($|E_d|>1$)، درصد کاهش مقدار تقاضا از درصد افزایش قیمت بیشتر است؛ لذا درآمد کل کم می‌شود." } },
  // ---- Accounting
  { field: AC, q: { subject: "حسابداری مالی", topic: "مفاهیم پایه", year: 1402, number: 4, difficulty: "easy", text: "معادله‌ی بنیادی حسابداری کدام است؟", options: ["دارایی = بدهی − حقوق صاحبان سرمایه", "دارایی = بدهی + حقوق صاحبان سرمایه", "بدهی = دارایی + درآمد", "سرمایه = دارایی + بدهی"], correct: 2 } },
  { field: AC, q: { subject: "حسابداری مالی", topic: "استهلاک", year: 1403, number: 6, difficulty: "medium", text: "بهای تمام‌شده‌ی یک دارایی ۱۰۰ میلیون تومان، ارزش اسقاط ۱۰ میلیون تومان و عمر مفید آن ۵ سال است. هزینه‌ی استهلاک سالانه به روش خط مستقیم چند میلیون تومان است؟", options: ["۲۰", "۱۸", "۱۰", "۹"], correct: 2, explanation: "$\\frac{100-10}{5} = 18$ میلیون تومان در سال." } },
  { field: AC, q: { subject: "حسابداری مالی", topic: "موجودی کالا", year: 1401, number: 8, difficulty: "medium", text: "در شرایط تورمی (افزایش قیمت‌ها)، روش FIFO در مقایسه با روش میانگین موزون چه سودی گزارش می‌کند؟", options: ["سود کمتر", "سود بیشتر", "سود برابر", "زیان"], correct: 2, explanation: "در FIFO قدیمی‌ترین (ارزان‌ترین) اقلام به بهای تمام‌شده‌ی کالای فروش‌رفته منتقل می‌شوند؛ بنابراین سود بیشتری نمایان می‌شود." } },
  { field: AC, q: { subject: "حسابداری صنعتی", topic: "طبقه‌بندی هزینه‌ها", year: 1402, number: 9, difficulty: "easy", text: "کدام یک جزو «هزینه‌های اولیه» (Prime Costs) نیست؟", options: ["مواد مستقیم", "دستمزد مستقیم", "سربار ساخت", "هیچ‌کدام"], correct: 3, explanation: "هزینه‌های اولیه = مواد مستقیم + دستمزد مستقیم. سربار ساخت در هزینه‌های تبدیل قرار می‌گیرد." } },
];

export async function seedIfEmpty() {
  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  if (adminEmail && adminPassword) {
    const [exists] = await db.select({ id: users.id }).from(users).where(eq(users.email, adminEmail));
    if (!exists) {
      await db.insert(users).values({
        fullName: "مدیر سامانه",
        email: adminEmail,
        phone: "09120000000",
        passwordHash: await hashPassword(adminPassword),
        role: "admin",
      });
      console.info(`[seed] admin account created: ${adminEmail}`);
    }
  }

  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(fields);
  if (n > 0) return;

  await db.transaction(async (tx) => {
    const fieldIds = new Map<string, number>();
    const groupIds = new Map<string, number>();
    const subjectIds = new Map<string, number>(); // `${field}|${subject}`
    const topicIds = new Map<string, number>(); // `${field}|${subject}|${topic}`

    for (const s of STRUCTURE) {
      const [f] = await tx.insert(fields).values({ name: s.field, description: s.description }).returning({ id: fields.id });
      fieldIds.set(s.field, f.id);
      const [g] = await tx.insert(examGroups).values({ fieldId: f.id, name: s.group }).returning({ id: examGroups.id });
      groupIds.set(s.field, g.id);
      for (const [subject, tps] of Object.entries(s.subjects)) {
        const [sub] = await tx.insert(subjects).values({ fieldId: f.id, name: subject }).returning({ id: subjects.id });
        subjectIds.set(`${s.field}|${subject}`, sub.id);
        for (const t of tps) {
          const [tp] = await tx.insert(topics).values({ subjectId: sub.id, name: t }).returning({ id: topics.id });
          topicIds.set(`${s.field}|${subject}|${t}`, tp.id);
        }
      }
    }

    for (const { field, q } of QUESTIONS) {
      const [row] = await tx
        .insert(questions)
        .values({
          fieldId: fieldIds.get(field)!,
          examGroupId: groupIds.get(field)!,
          subjectId: subjectIds.get(`${field}|${q.subject}`)!,
          topicId: topicIds.get(`${field}|${q.subject}|${q.topic}`)!,
          year: q.year,
          number: q.number,
          examType: q.type ?? "official",
          difficulty: q.difficulty,
          text: q.text,
          source: `کنکور کارشناسی ارشد ${q.year.toLocaleString("fa-IR", { useGrouping: false })}`,
          status: "published",
        })
        .returning({ id: questions.id });
      await tx.insert(questionOptions).values(
        q.options.map((text, i) => ({ questionId: row.id, position: i + 1, text, isCorrect: i + 1 === q.correct })),
      );
      if (q.explanation) await tx.insert(questionExplanations).values({ questionId: row.id, body: q.explanation });
    }
  });
  console.info(`[seed] starter structure and ${QUESTIONS.length} questions created`);
}
