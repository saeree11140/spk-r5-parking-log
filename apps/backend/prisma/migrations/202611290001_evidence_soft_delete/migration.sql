-- AlterEnum
ALTER TYPE "audit_action" ADD VALUE IF NOT EXISTS 'DELETE';

-- AlterTable
ALTER TABLE "evidence"
  ADD COLUMN "uploaded_by_id" UUID,
  ADD COLUMN "deleted_at" TIMESTAMPTZ(3),
  ADD COLUMN "deleted_by_id" UUID;

-- AddForeignKey
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_uploaded_by_id_fkey" FOREIGN KEY ("uploaded_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "evidence" ADD CONSTRAINT "evidence_deleted_by_id_fkey" FOREIGN KEY ("deleted_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- A deleted row must say who deleted it, and only a deleted row may.
ALTER TABLE "evidence"
  ADD CONSTRAINT "evidence_deletion_complete" CHECK (("deleted_at" IS NULL) = ("deleted_by_id" IS NULL));
