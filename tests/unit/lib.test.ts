import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { formatClock, formatDate, normalizeDigits, toFa } from "@/lib/fa";
import { parseRichText } from "@/lib/rich-text";
import { passwordSchema, phoneSchema, registerSchema } from "@/lib/validation";

describe("password hashing", () => {
  it("verifies the right password and rejects others", async () => {
    const h = await hashPassword("Secret123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword("Secret123", h)).toBe(true);
    expect(await verifyPassword("secret123", h)).toBe(false);
  });
  it("uses a random salt", async () => {
    expect(await hashPassword("same")).not.toBe(await hashPassword("same"));
  });
});

describe("Persian formatting", () => {
  it("converts digits", () => {
    expect(toFa(1404)).toMatch(/۱[٬,]?۴۰۴/);
    expect(toFa("12:30")).toBe("۱۲:۳۰");
    expect(normalizeDigits("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
  });
  it("formats the clock in Persian digits", () => {
    expect(formatClock(75)).toBe("۰۱:۱۵");
    expect(formatClock(3725)).toBe("۱:۰۲:۰۵");
  });
  it("renders Solar Hijri dates", () => {
    // 2024-03-20 12:00 UTC is 1 Farvardin 1403
    expect(formatDate(new Date("2024-03-20T12:00:00Z"))).toBe("۱ فروردین ۱۴۰۳");
  });
});

describe("rich text tokenizer", () => {
  it("splits text, inline math, block math and code", () => {
    const segs = parseRichText("مقدار $x^2$ را بیابید\n$$\\sum_i i$$\n```js\nlet a = 1;\n```");
    expect(segs.map((s) => s.type)).toEqual(["text", "inline", "text", "block", "text", "code"]);
    expect(segs[5]).toMatchObject({ type: "code", lang: "js", value: "let a = 1;" });
  });
  it("leaves plain text alone", () => {
    expect(parseRichText("سلام")).toEqual([{ type: "text", value: "سلام" }]);
  });
});

describe("validation (Persian messages)", () => {
  it("accepts Persian digits in phone numbers", () => {
    expect(phoneSchema.parse("۰۹۱۲۳۴۵۶۷۸۹")).toBe("09123456789");
    expect(phoneSchema.safeParse("123").success).toBe(false);
  });
  it("requires strong passwords", () => {
    expect(passwordSchema.safeParse("short1").success).toBe(false);
    expect(passwordSchema.safeParse("onlyletters").success).toBe(false);
    expect(passwordSchema.safeParse("abcdefg1").success).toBe(true);
  });
  it("reports mismatched passwords in Persian", () => {
    const r = registerSchema.safeParse({
      fullName: "سارا محمدی",
      email: "sara@example.com",
      phone: "09123456789",
      password: "abcdefg1",
      confirmPassword: "abcdefg2",
    });
    expect(r.success).toBe(false);
    if (!r.success) expect(r.error.issues[0].message).toBe("رمز عبور و تکرار آن یکسان نیستند");
  });
});
