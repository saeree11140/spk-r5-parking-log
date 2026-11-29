# ที่เก็บรูปหลักฐาน (Backblaze B2)

backend เก็บรูปหลักฐานใน bucket แบบ private บน B2 ผ่าน S3 API และเก็บแค่ object key ในตาราง `evidence` browser ดูรูปผ่านลิงก์ชั่วคราวอายุ 5 นาทีที่ backend ออกให้ เวลาลบรูป backend ลบไฟล์ใน B2 ด้วย ส่วนแถวในฐานข้อมูลเก็บไว้เป็นประวัติ key ของ backend จึงต้องมีสิทธิ์ลบไฟล์

ถ้ายังไม่ได้ตั้ง `EVIDENCE_S3_BUCKET` backend ยัง start และใช้งานส่วนอื่นได้ตามปกติ แต่การ upload และการดูรูปจะตอบ 503 พร้อมข้อความว่า "ระบบเก็บรูปยังไม่พร้อมใช้งาน" และ log ตอน start จะมีบรรทัด `EVIDENCE_S3_BUCKET is not set`

## 1. สร้าง bucket

ใช้บัญชี B2 เดียวกับ backup ฐานข้อมูล แต่ต้องสร้าง **bucket แยก**

1. Buckets > Create a Bucket: ชื่อเช่น `spk-r5-evidence-<คำสุ่ม>` (ชื่อ bucket ซ้ำกับของบัญชีอื่นทั่วโลกไม่ได้), Files in Bucket: **Private**, Default Encryption: Enable, Object Lock: Disable
2. Lifecycle Settings เลือก **"Keep only the last version of the file"** เพราะ B2 ไม่ได้ลบไฟล์ทันทีเมื่อสั่งลบผ่าน S3 API แต่จะซ่อนไฟล์ไว้ก่อน กฎนี้ทำให้ไฟล์ที่ถูกซ่อนถูกลบจริงภายในประมาณ 1 วัน ถ้าปล่อยเป็น "Keep all versions" ไฟล์ที่ลบแล้วจะยังเก็บอยู่และยังคิดพื้นที่
3. ไม่ต้องตั้ง CORS เพราะ browser โหลดรูปผ่านแท็ก `<img>` ไม่ได้เรียกด้วย `fetch`
4. จดค่า Endpoint ของ bucket เช่น `s3.us-east-005.backblazeb2.com` ส่วนที่อยู่ระหว่าง `s3.` กับ `.backblazeb2.com` คือ region

## 2. สร้าง key

สร้างด้วย `b2` CLI ให้ได้เฉพาะสิทธิ์ที่ต้องใช้ (อ่าน เขียน ลบไฟล์ ใน bucket นี้ bucket เดียว) key แบบ Read and Write ของหน้าเว็บมีสิทธิ์อื่นเกินมา เช่น `writeBucketLifecycleRules`

```bash
brew install b2-tools
b2 account authorize                 # keyID และ applicationKey ของ Master ผลมี key ห้ามแปะที่ไหน
b2 key create --bucket <bucket> spk-r5-evidence listBuckets,readFiles,writeFiles,deleteFiles
b2 account clear
```

ผลเป็นบรรทัดเดียว ค่าแรกคือ Access Key ID ค่าที่สองคือ Secret (`K005...`) ซึ่งแสดงครั้งเดียว ให้จดใน password manager ทันที

## 3. ตั้งค่าใน Dokploy

`spk-r5-backend` > Environment เพิ่ม:

| ตัวแปร | ค่า | Secret |
|---|---|---|
| `EVIDENCE_S3_ENDPOINT` | `https://s3.<region>.backblazeb2.com` | |
| `EVIDENCE_S3_REGION` | `<region>` เช่น `us-east-005` | |
| `EVIDENCE_S3_BUCKET` | ชื่อ bucket จากข้อ 1 | |
| `EVIDENCE_S3_ACCESS_KEY_ID` | Access Key ID จากข้อ 2 | ใช่ |
| `EVIDENCE_S3_SECRET_ACCESS_KEY` | Secret จากข้อ 2 | ใช่ |

ไม่ต้องตั้ง `EVIDENCE_S3_FORCE_PATH_STYLE` เพราะ B2 ใช้ URL แบบ `<bucket>.s3.<region>.backblazeb2.com` ส่วน `true` มีไว้สำหรับ SeaweedFS ตอนพัฒนาในเครื่อง

กด Deploy แล้วดู Logs บรรทัด `EVIDENCE_S3_BUCKET is not set` ต้องไม่มี ถ้าตั้ง bucket แล้วแต่ตัวแปรอื่นไม่ครบ backend จะไม่ยอม start และ log จะบอกว่าขาดตัวไหน

## 4. ทดสอบ

1. เปิดบ้านหลังที่ใช้ทดสอบ บันทึกการกระทำผิดพร้อมรูป 1 รูป
2. กดปุ่มกล้องในแถวนั้น รูปต้องขึ้นในหน้าต่าง
3. ใน B2 > Browse Files ต้องเห็นไฟล์ `violations/<id>/<uuid>.jpg` ขนาดไม่กี่ร้อย KB
4. เอา URL ของรูปมาตัด `?X-Amz-...` ทิ้งแล้วเปิดใหม่ ต้องได้ error เพราะ bucket เป็น private

ถ้ารูปไม่ขึ้นแต่ upload สำเร็จ ให้เปิด DevTools > Console ถ้ามีข้อความเรื่อง Content Security Policy แปลว่าโดเมนของ bucket ไม่ตรงกับ `img-src` ใน `apps/frontend/nginx.conf` (ตอนนี้อนุญาต `https://*.backblazeb2.com`)

## ค่าใช้จ่ายและเพดาน

B2 ให้พื้นที่ฟรี 10GB ต่อบัญชี (ใช้ร่วมกับ backup ฐานข้อมูล) ส่วนเกินคิดตามหน้าราคาของ Backblaze รูปที่ย่อแล้วมีขนาดประมาณ 200–400KB ต่อรูป ควรตั้ง Caps & Alerts ใน B2 ให้มีเพดานค่าใช้จ่ายต่อวัน ถ้าใช้ถึงเพดาน B2 จะหยุดรับไฟล์แทนที่จะเก็บเงินเพิ่ม

## พัฒนาในเครื่อง

`pnpm storage:up` เปิด SeaweedFS (S3 API) ที่ `localhost:8333` และสร้าง bucket ตาม `EVIDENCE_S3_BUCKET` ให้ ค่าใน `.env.example` ใช้ได้ทันที ส่วน e2e test ใช้ที่เก็บจำลองในหน่วยความจำ (`apps/backend/test/memory-evidence-storage.ts`) จึงไม่ต้องเปิด SeaweedFS
