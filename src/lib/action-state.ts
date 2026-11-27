export type ActionState = {
  ok?: boolean;
  message?: string;
  error?: string;
  fieldErrors?: Record<string, string>;
  /** Optional payload for follow-up UI (e.g. dev reset link). */
  data?: Record<string, string>;
};

export const initialState: ActionState = {};

export const MSG = {
  success: "عملیات با موفقیت انجام شد",
  invalid: "اطلاعات واردشده معتبر نیست",
  forbidden: "شما اجازه دسترسی به این بخش را ندارید",
  notFound: "موردی برای نمایش وجود ندارد",
  server: "خطایی رخ داد. لطفاً دوباره تلاش کنید.",
} as const;
