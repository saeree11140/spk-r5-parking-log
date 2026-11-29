# 01: API แนบ ดู และลบรูปหลักฐาน

**What to build:** schema (`uploaded_by_id`, `deleted_at`, `deleted_by_id`, audit action `DELETE`), ที่เก็บแบบ S3 ที่ปิดได้เมื่อยังไม่ตั้ง bucket, การย่อรูปด้วย `sharp`, endpoint ทั้งสาม และ `evidenceCount` ใน `ViolationResponse` ดูรายละเอียดใน spec ที่ `docs/openspec/2026-11-29-violation-evidence/spec.md`

**Blocked by:** none

**Status:** done

- [x] unit test ของการย่อรูปและการอ่าน config
- [x] e2e ครอบการ upload, จำนวนสูงสุด, ไฟล์ผิดประเภท/ใหญ่เกิน, soft delete, การกระทำผิดที่ถูกยกเลิก, รอบที่ปิดแล้ว และบ้านไม่ตรง
- [x] `multer` เป็น 2.5.0 (แก้ advisory DoS ที่ issue 01 ของ security-hardening บันทึกไว้)
