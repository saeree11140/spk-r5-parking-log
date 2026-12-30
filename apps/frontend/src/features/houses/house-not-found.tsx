import { NotFoundMessage } from "@/components/layout/not-found-message";

export function HouseNotFound() {
  return (
    <NotFoundMessage
      description="รหัสบ้านต้องอยู่ระหว่าง R5-001 ถึง R5-164"
      linkLabel="กลับหน้าภาพรวม"
      title="ไม่พบบ้าน"
      to="/"
    />
  );
}
