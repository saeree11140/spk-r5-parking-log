# Spec: แปลข้อความภาษาอังกฤษบนหน้าจอเป็นภาษาไทย

Status: done
Started: 2026-11-28
Done: 2026-11-29

## Problem Statement

หน้าจอใช้ภาษาไทยปนอังกฤษ เช่น "Cycle ปัจจุบัน", "จำนวน Violation", "Fine รอชำระ" และตัวพิมพ์ใหญ่ตกแต่งอย่าง `STAFF ACCESS` ส่วน error จาก backend แสดงเป็นภาษาอังกฤษตรงๆ เช่น `House not found`

## Decisions

1. คำศัพท์หลักตาม `docs/business-rules.md`: Violation → การกระทำผิด, Fine → ค่าปรับ, Cycle → รอบ
2. คงชื่อระบบ "SPK R5 Parking Log" ไว้เป็นภาษาอังกฤษ
3. แปล eyebrow ตัวพิมพ์ใหญ่ทั้งหมด เช่น `STAFF ACCESS` → สำหรับเจ้าหน้าที่
4. role แสดงเป็น ผู้ดูแลระบบ / เจ้าหน้าที่ (`src/lib/role-labels.ts`) ค่าที่ส่ง API ยังเป็น `ADMIN` / `STAFF`
5. error จาก backend แปลที่ frontend จาก `code` (`src/lib/api/error-messages.ts`) ไม่แก้ backend: `message` ของ API ยังเป็นอังกฤษไว้ใช้ใน log, `HTTP_ERROR` เลือกข้อความตาม status, code ที่ไม่รู้จักแสดง "เกิดข้อผิดพลาด กรุณาลองใหม่", `VALIDATION_ERROR` แสดง "ข้อมูลไม่ถูกต้อง"
6. คำเทคนิค: Dashboard → ภาพรวม, KPI → ตัวเลขสรุป, Backend → เซิร์ฟเวอร์, Session → การเข้าสู่ระบบ, Reset Password → รีเซ็ตรหัสผ่าน

## Maintenance

เมื่อ backend เพิ่ม `DomainError` code ใหม่ ให้เพิ่มข้อความไทยใน `apps/frontend/src/lib/api/error-messages.ts` ด้วย ไม่อย่างนั้นผู้ใช้จะเห็นข้อความกลาง
