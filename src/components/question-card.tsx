import Link from "next/link";
import { BookmarkButton } from "@/components/bookmark-button";
import { RichText } from "@/components/rich-text";
import { Badge, Card } from "@/components/ui";
import { DIFFICULTY_LABELS, EXAM_TYPE_LABELS, toFa } from "@/lib/fa";

export type QuestionCardData = {
  id: number;
  text: string;
  year: number | null;
  number: number | null;
  examType: string;
  difficulty: string;
  fieldName: string;
  subjectName: string;
  topicName: string | null;
  hasExplanation: boolean;
  bookmarked: boolean;
};

const tone = { easy: "green", medium: "amber", hard: "red" } as const;

export function QuestionCard({ q }: { q: QuestionCardData }) {
  return (
    <Card className="animate-fade-up">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Badge tone="blue">{q.subjectName}</Badge>
        {q.topicName && <Badge>{q.topicName}</Badge>}
        <Badge tone={tone[q.difficulty as keyof typeof tone]}>{DIFFICULTY_LABELS[q.difficulty]}</Badge>
        {q.year && <Badge>{`کنکور ${toFa(String(q.year))}${q.number ? ` — سؤال ${toFa(q.number)}` : ""}`}</Badge>}
        <Badge>{EXAM_TYPE_LABELS[q.examType]}</Badge>
        {q.hasExplanation && <Badge tone="green">دارای پاسخ تشریحی</Badge>}
      </div>
      <div className="max-h-32 overflow-hidden text-slate-800 [mask-image:linear-gradient(to_bottom,black_70%,transparent)]">
        <RichText text={q.text} />
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
        <Link href={`/questions/${q.id}`} className="text-sm font-medium text-blue-700 hover:underline">
          مشاهده سؤال و پاسخ
        </Link>
        <BookmarkButton questionId={q.id} initial={q.bookmarked} />
      </div>
    </Card>
  );
}
