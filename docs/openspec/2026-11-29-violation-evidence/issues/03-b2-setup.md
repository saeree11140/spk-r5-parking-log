# 03: ตั้ง bucket บน B2 และ env ใน Dokploy

**What to build:** สร้าง bucket แบบ private, key ที่ไม่มี `deleteFiles` และใส่ `EVIDENCE_S3_*` ใน Dokploy ตาม `docs/deploy/evidence-storage.md`

**Blocked by:** 01

**Status:** ready-for-human

- [ ] bucket และ key
- [ ] env ใน Dokploy และ log ไม่มี `EVIDENCE_S3_BUCKET is not set`
- [ ] ทดสอบตามข้อ 4 ของเอกสาร
- [ ] ตั้ง Caps & Alerts ใน B2
