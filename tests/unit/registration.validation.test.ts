import { describe, expect, it } from "vitest";
import { normalizeBdPhone } from "@/lib/utils";
import { registrationSchema } from "@/modules/registration/registration.validation";

const valid = {
  name: "Rahim Uddin",
  batch: "2015-16",
  department: "CSE",
  phone: "01712345678",
  email: "",
  guestCount: "2",
  website: "",
};

describe("normalizeBdPhone", () => {
  it.each([
    ["01712345678", "01712345678"],
    ["+8801712345678", "01712345678"],
    ["8801712345678", "01712345678"],
    ["017-1234 5678", "01712345678"],
  ])("accepts %s", (input, expected) => expect(normalizeBdPhone(input)).toBe(expected));

  it.each(["0171234567", "01212345678", "11712345678", "abc", ""])("rejects %s", (input) =>
    expect(normalizeBdPhone(input)).toBeNull(),
  );
});

describe("registrationSchema", () => {
  it("accepts a valid form and normalises values", () => {
    const r = registrationSchema.parse({ ...valid, phone: "+880 1712-345678", email: " A@Example.com " });
    expect(r.phone).toBe("01712345678");
    expect(r.email).toBe("a@example.com");
    expect(r.guestCount).toBe(2);
  });

  it("turns an empty email into undefined", () => {
    expect(registrationSchema.parse(valid).email).toBeUndefined();
  });

  it("rejects HTML / script in names", () => {
    expect(registrationSchema.safeParse({ ...valid, name: "<script>alert(1)</script>" }).success).toBe(false);
  });

  it("rejects a filled honeypot", () => {
    expect(registrationSchema.safeParse({ ...valid, website: "http://spam" }).success).toBe(false);
  });

  it.each(["0", "-1", "1.5", "11", "abc"])("rejects guestCount %s", (g) => {
    expect(registrationSchema.safeParse({ ...valid, guestCount: g }).success).toBe(false);
  });

  it("rejects overlong fields", () => {
    expect(registrationSchema.safeParse({ ...valid, name: "x".repeat(81) }).success).toBe(false);
  });
});
