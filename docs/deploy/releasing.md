# ออกเวอร์ชันใหม่

ทุกครั้งที่ merge เข้า `main` แล้วมีของขึ้น production ต้องออกเวอร์ชันใหม่ เลขเวอร์ชันอยู่ใน `package.json` (root, `apps/backend`, `apps/frontend` ต้องตรงกัน) ส่วนรายการเปลี่ยนแปลงอยู่ใน `CHANGELOG.md` ซึ่งหน้า "มีอะไรใหม่" ในเว็บแสดงจากไฟล์นี้

## เลือกเลข

| เปลี่ยนอะไร | ตัวอย่าง |
|---|---|
| มีฟีเจอร์ใหม่ | 1.1.0 → 1.2.0 |
| แก้ bug อย่างเดียว | 1.1.0 → 1.1.1 |
| เปลี่ยนแบบที่เข้ากับของเดิมไม่ได้ | 1.1.1 → 2.0.0 |
| ไม่มีอะไรขึ้น production (แก้ `docs/` หรือ CI อย่างเดียว) | ไม่ต้องออกเวอร์ชัน |

## ขั้นตอน

ทำบน branch ที่จะ merge ก่อน merge เข้า `develop` และ `main`

1. เพิ่มหัวข้อบนสุดของ `CHANGELOG.md` เป็นภาษาไทยที่เจ้าหน้าที่อ่านเข้าใจ เขียนว่าผู้ใช้จะเห็นอะไรเปลี่ยน ไม่ต้องลงรายละเอียดทางเทคนิค:

   ```markdown
   ## 1.2.0 - 2026-12-05

   ### เพิ่ม

   - ...

   ### แก้ไข

   - ...
   ```

   หัวข้อย่อยที่ใช้: `เพิ่ม`, `เปลี่ยน`, `แก้ไข`, `ความปลอดภัย`

2. รัน `pnpm release 1.2.0` script จะเปลี่ยนเลขใน `package.json` ทั้งสามไฟล์ และไม่ยอมทำงานถ้าเลขไม่สูงกว่าเดิม หรือถ้า `CHANGELOG.md` ยังไม่มีหัวข้อของเลขนี้อยู่บนสุด
3. commit และติด tag ตามที่ script บอก:

   ```bash
   git add CHANGELOG.md package.json apps/backend/package.json apps/frontend/package.json
   git commit -m "chore(release): 1.2.0"
   git tag -a v1.2.0 -m "v1.2.0"
   ```

4. merge เข้า `develop` และ `main` แล้ว push ทั้ง branch และ tag: `git push origin develop main v1.2.0`

test ใน `apps/frontend/src/lib/changelog.spec.ts` ตรวจว่า `package.json` ทุกไฟล์เป็นเลขเดียวกัน และ `CHANGELOG.md` มีหัวข้อของเลขนั้นอยู่บนสุด ถ้าลืมขั้นไหน CI จะแดงก่อน deploy

## สิ่งที่ควรรู้

- commit release แก้ `package.json` ที่ root ซึ่ง CI ถือว่าเป็นไฟล์ที่ทั้งสองฝั่งใช้ร่วมกัน ทุก release จึง deploy ทั้ง backend และ frontend แม้จะแก้แค่ฝั่งเดียว (ใช้เวลาเพิ่มราว 1 นาที) ข้อดีคือสองฝั่งเป็นเวอร์ชันเดียวกันเสมอ
- footer แสดง `เวอร์ชัน 1.2.0` และจะแสดงเลขของ API ต่อท้ายเฉพาะตอนที่ไม่ตรงกับเว็บ ซึ่งเกิดได้ตอนที่ deploy ฝั่งใดฝั่งหนึ่งไม่สำเร็จ
- CI ยังใช้ commit SHA (`version` ใน `/api/health` และ `/version.txt`) ตัดสินว่าต้อง deploy ฝั่งไหน เลข release (`release` ใน `/api/health`) มีไว้ให้คนอ่านเท่านั้น
