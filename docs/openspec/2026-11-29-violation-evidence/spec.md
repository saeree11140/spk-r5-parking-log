# Spec: แนบรูปหลักฐานกับการกระทำผิด

Status: in-progress
Started: 2026-11-29

## Problem Statement

`docs/business-rules.md` กำหนดว่าการกระทำผิดต้องแนบรูปหลักฐานได้ และมีตาราง `evidence` อยู่ใน schema แล้ว แต่ยังไม่มี API หรือหน้าจอให้ใช้ VPS เหลือพื้นที่ราว 7.6GB จึงไม่ควรเก็บรูปบนดิสก์ VPS และรูปที่เก็บบน VPS ก็จะไม่อยู่ใน backup ฐานข้อมูล

## Decisions

1. ที่เก็บ: bucket แบบ private บน Backblaze B2 แยกจาก bucket backup ดูรูปผ่าน signed URL อายุ 5 นาที
2. ตอนบันทึกการกระทำผิดแนบได้ 1 รูป ส่วนรูปที่เหลือเพิ่มทีหลังจากปุ่มกล้องในตารางประวัติรอบ (เปลี่ยนจากหลายรูปตามที่ผู้ใช้ขอ 2026-11-29)
3. ไม่บังคับแนบ ได้ไม่เกิน 1 รูปต่อการกระทำผิด (นับเฉพาะรูปที่ยังไม่ถูกลบ) เดิมเป็น 5 รูป เปลี่ยนใน 1.1.1 ตามที่ผู้ใช้ขอ หน้าต่างรูปแสดงตัวเลือกรูปเฉพาะตอนที่ยังไม่มีรูป
4. browser ย่อรูปให้ด้านยาวไม่เกิน 1600px เป็น JPEG ส่วน backend ใช้ `sharp` บันทึกใหม่ซ้ำอีกรอบ ลบ metadata ทั้งหมดรวม GPS ไม่รับไฟล์ที่ใหญ่กว่า 2MB หรือไม่ใช่ JPEG/PNG/WebP
5. สิทธิ์: ADMIN และ STAFF แนบ ดู และลบรูปได้
6. แนบหรือลบได้เฉพาะตอนที่รอบยังเปิดอยู่และการกระทำผิดยังไม่ถูกยกเลิก
7. ลบรูปแล้วลบไฟล์บน B2 ด้วย (เปลี่ยนใน 1.1.1 ตามที่ผู้ใช้ขอ เดิมเก็บไฟล์ไว้) แถวในตาราง `evidence` ยังเก็บไว้แบบ soft delete (`deleted_at`, `deleted_by_id`) เป็นประวัติ key ของ backend จึงต้องมี `deleteFiles` และ bucket ตั้ง lifecycle ให้เก็บแค่เวอร์ชันล่าสุด
8. รูปที่ไม่ได้ถูกลบเก็บไว้ตลอด ค่อยทบทวนใหม่ถ้าพื้นที่ใกล้ 10GB
9. ไฟล์ส่งผ่าน backend (browser → backend → B2) ไม่ upload ตรงจาก browser
10. ถ้า upload รูปไม่สำเร็จตอนบันทึก การกระทำผิดยังบันทึกอยู่ ระบบแจ้งว่ารูปไหนไม่ขึ้น และเพิ่มทีหลังได้
11. audit log บันทึกทั้งการแนบ (`CREATE`) และการลบ (`DELETE`) โดย `entityType` เป็น `Evidence`
12. dev ใช้ SeaweedFS ใน `compose.yaml` (image ของ MinIO ไม่มีให้ดึงแล้ว) ส่วน e2e ใช้ที่เก็บจำลองในหน่วยความจำ

## API

- `GET /api/houses/:houseCode/violations/:violationId/evidence`: รายการรูปที่ยังไม่ถูกลบพร้อม signed URL ใช้ได้กับทุกรอบ
- `POST .../evidence`: multipart field `file` หนึ่งไฟล์ ได้ 201 พร้อม `EvidenceResponse`
- `DELETE .../evidence/:evidenceId`: 204
- `ViolationResponse.evidenceCount`: จำนวนรูปที่ยังไม่ถูกลบ

Error code ใหม่: `EVIDENCE_FILE_REQUIRED`, `EVIDENCE_INVALID_IMAGE`, `EVIDENCE_LIMIT_REACHED`, `EVIDENCE_NOT_FOUND`, `EVIDENCE_STORAGE_UNAVAILABLE` (503 เมื่อยังไม่ได้ตั้ง bucket) ไฟล์ใหญ่เกินได้ 413

## Out of scope

- คำบรรยายใต้รูป
- thumbnail แยกขนาด
