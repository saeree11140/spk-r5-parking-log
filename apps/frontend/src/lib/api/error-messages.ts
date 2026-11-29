// The API's `message` is English and meant for logs; users see Thai text
// chosen by `code`. Unknown codes fall back to a generic message.
const messagesByCode: Record<string, string> = {
  AUTH_ACCOUNT_LOCKED:
    "บัญชีถูกล็อกชั่วคราว กรุณาลองใหม่ภายหลังหรือติดต่อผู้ดูแลระบบ",
  AUTH_CURRENT_PASSWORD_INVALID: "รหัสผ่านปัจจุบันไม่ถูกต้อง",
  AUTH_FORBIDDEN: "คุณไม่มีสิทธิ์ทำรายการนี้",
  AUTH_INVALID_CREDENTIALS: "ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง",
  AUTH_INVALID_REFRESH: "การเข้าสู่ระบบหมดอายุ กรุณาเข้าสู่ระบบใหม่",
  AUTH_PASSWORD_CHANGE_REQUIRED: "กรุณาเปลี่ยนรหัสผ่านก่อนใช้งาน",
  AUTH_PASSWORD_CONFIRMATION_MISMATCH: "รหัสผ่านยืนยันไม่ตรงกัน",
  AUTH_PASSWORD_POLICY:
    "รหัสผ่านต้องยาว 12–128 ตัว และมีตัวพิมพ์ใหญ่ ตัวพิมพ์เล็ก และตัวเลข",
  AUTH_PASSWORD_REUSED: "รหัสผ่านใหม่ต้องไม่ซ้ำกับรหัสผ่านปัจจุบัน",
  AUTH_REQUIRED: "กรุณาเข้าสู่ระบบ",
  BACKDATE_NOT_ALLOWED: "บันทึกย้อนหลังไปในรอบที่ปิดแล้วไม่ได้",
  CATEGORY_INACTIVE: "หมวดนี้ปิดใช้งานแล้ว บันทึกการกระทำผิดใหม่ไม่ได้",
  CATEGORY_NAME_TAKEN: "มีหมวดชื่อนี้อยู่แล้ว",
  CATEGORY_NOT_FOUND: "ไม่พบหมวดการกระทำผิด",
  CONCURRENT_MODIFICATION: "ข้อมูลมีการเปลี่ยนแปลง กรุณาลองใหม่",
  CSRF_INVALID: "การยืนยันตัวตนไม่สำเร็จ กรุณารีเฟรชหน้าแล้วลองใหม่",
  CYCLE_CLOSED: "รอบนี้ปิดแล้ว",
  EVIDENCE_FILE_REQUIRED: "กรุณาเลือกรูป",
  EVIDENCE_INVALID_IMAGE: "ไฟล์นี้ไม่ใช่รูปที่รองรับ (JPEG, PNG หรือ WebP)",
  EVIDENCE_LIMIT_REACHED:
    "การกระทำผิดนี้มีรูปแล้ว ถ้าจะเปลี่ยนรูป ให้ลบรูปเดิมก่อน",
  EVIDENCE_NOT_FOUND: "ไม่พบรูปนี้",
  EVIDENCE_STORAGE_UNAVAILABLE:
    "ระบบเก็บรูปยังไม่พร้อมใช้งาน กรุณาติดต่อผู้ดูแลระบบ",
  FINE_ALREADY_PAID: "ค่าปรับนี้ชำระแล้ว",
  FINE_NOT_FOUND: "ไม่พบค่าปรับ",
  FINE_NOT_PENDING: "ค่าปรับนี้ไม่อยู่ในสถานะรอชำระ",
  FUTURE_TIMESTAMP: "วันเวลาต้องไม่เกินเวลาปัจจุบัน",
  HOUSE_INACTIVE: "บ้านนี้ปิดใช้งานแล้ว",
  HOUSE_NOT_FOUND: "ไม่พบบ้าน",
  INTERNAL_ERROR: "เซิร์ฟเวอร์ขัดข้อง กรุณาลองใหม่",
  INVALID_PAYMENT_TIMESTAMP: "วันเวลาชำระต้องไม่ก่อนวันเวลาเกิดเหตุ",
  INVALID_TIMESTAMP: "วันเวลาไม่ถูกต้อง",
  PAID_CYCLE_IMMUTABLE: "รอบที่ชำระครบแล้วแก้ไขไม่ได้",
  USERNAME_TAKEN: "ชื่อผู้ใช้นี้มีอยู่แล้ว",
  USER_LAST_ADMIN: "ต้องมีผู้ดูแลระบบที่ใช้งานอยู่อย่างน้อย 1 คน",
  USER_NOT_FOUND: "ไม่พบผู้ใช้",
  USER_SELF_DEACTIVATE: "ปิดบัญชีของตัวเองไม่ได้",
  USER_SELF_PASSWORD_RESET:
    "รีเซ็ตรหัสผ่านของตัวเองไม่ได้ ให้ใช้เมนูเปลี่ยนรหัสผ่านแทน",
  VALIDATION_ERROR: "ข้อมูลไม่ถูกต้อง",
  VIOLATION_ALREADY_CANCELLED: "การกระทำผิดนี้ถูกยกเลิกแล้ว",
  VIOLATION_NOT_FOUND: "ไม่พบการกระทำผิด",
};

// HTTP_ERROR covers framework errors (unknown route, rate limit) that carry
// no domain code, so pick the text by status instead.
const messagesByStatus: Record<number, string> = {
  403: "คุณไม่มีสิทธิ์ทำรายการนี้",
  404: "ไม่พบข้อมูลที่ต้องการ",
  413: "ไฟล์รูปใหญ่เกินไป",
  429: "ส่งคำขอบ่อยเกินไป กรุณารอสักครู่แล้วลองใหม่",
};

export const GENERIC_ERROR_MESSAGE = "เกิดข้อผิดพลาด กรุณาลองใหม่";

export function errorMessageFor(code: string, statusCode: number): string {
  return (
    messagesByCode[code] ??
    (code === "HTTP_ERROR" ? messagesByStatus[statusCode] : undefined) ??
    GENERIC_ERROR_MESSAGE
  );
}
