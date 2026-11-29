import { describe, expect, it } from "vitest";

import { errorMessageFor, GENERIC_ERROR_MESSAGE } from "./error-messages";

describe("errorMessageFor", () => {
  it("translates a known domain code", () => {
    expect(errorMessageFor("USERNAME_TAKEN", 409)).toBe(
      "ชื่อผู้ใช้นี้มีอยู่แล้ว",
    );
  });

  it("picks framework errors by HTTP status", () => {
    expect(errorMessageFor("HTTP_ERROR", 429)).toBe(
      "ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
    );
  });

  it("falls back to a generic message for anything unknown", () => {
    expect(errorMessageFor("SOMETHING_NEW", 409)).toBe(GENERIC_ERROR_MESSAGE);
    expect(errorMessageFor("HTTP_ERROR", 418)).toBe(GENERIC_ERROR_MESSAGE);
  });
});
