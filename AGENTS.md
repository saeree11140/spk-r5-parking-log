# Agent Rules

## Skills policy

- **ห้ามใช้ superpowers เด็ดขาด** (ทุก skill ในชุด `superpowers:*` เช่น brainstorming, writing-plans, executing-plans, test-driven-development, systematic-debugging, using-superpowers ฯลฯ) ไม่ว่าจะเขียน code, วางแผน, หรือ debug
- ใช้ skill `grill-me` แทนสำหรับซักถาม/ทำความเข้าใจ requirement ก่อนลงมือ
- เอกสารเดิมใน `docs/superpowers/` เก็บไว้เป็นประวัติอ้างอิงเท่านั้น ห้ามลบ และห้ามสร้างเอกสารใหม่ตาม workflow ของ superpowers

## Releases

- ทุกครั้งที่ merge เข้า `main` แล้วมีของขึ้น production ต้องออกเวอร์ชันใหม่ก่อน merge: เขียน `CHANGELOG.md` เป็นภาษาไทยสำหรับเจ้าหน้าที่ รัน `pnpm release <x.y.z>` แล้ว commit `chore(release): x.y.z` และติด tag `vx.y.z` ดู `docs/deploy/releasing.md`
- ฟีเจอร์ใหม่ขยับเลขกลาง แก้ bug ขยับเลขท้าย ถ้าไม่แน่ใจให้ถามผู้ใช้
