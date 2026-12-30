import type { ViolationResponse } from "@spk-r5-parking-log/shared-types";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ExternalLink, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { parkingApi } from "@/lib/api/parking-api";
import { formatThaiDateTime } from "@/lib/date-time";

import { PhotoPicker } from "./photo-picker";
import {
  evidenceKeys,
  invalidateEvidenceQueries,
  uploadEvidenceFiles,
  type FailedUpload,
} from "./upload-evidence";

interface EvidenceModalProps {
  /** Adding and deleting is allowed: open cycle, violation not cancelled. */
  editable: boolean;
  houseCode: string;
  onClose: () => void;
  violation: ViolationResponse;
}

/**
 * A violation has at most one photo. With a photo: view it and, if
 * editable, delete it. Without one: pick one (e.g. it failed while saving,
 * or the old one was deleted to be replaced).
 */
export function EvidenceModal({
  editable,
  houseCode,
  onClose,
  violation,
}: EvidenceModalProps) {
  const queryClient = useQueryClient();
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [failed, setFailed] = useState<FailedUpload[]>([]);

  const evidenceQuery = useQuery({
    queryFn: () => parkingApi.listEvidence(houseCode, violation.id),
    queryKey: evidenceKeys.list(houseCode, violation.id),
    // Signed URLs last 5 minutes; refetch before they run out.
    staleTime: 4 * 60_000,
    refetchInterval: 4 * 60_000,
  });
  const photo = evidenceQuery.data?.[0] ?? null;

  const upload = useMutation({
    mutationFn: (files: File[]) =>
      uploadEvidenceFiles(houseCode, violation.id, files),
    onSuccess: async (failures) => {
      setPendingFiles([]);
      setFailed(failures);
      await invalidateEvidenceQueries(queryClient, houseCode, violation.id);
    },
  });

  const remove = useMutation({
    mutationFn: (evidenceId: string) =>
      parkingApi.deleteEvidence(houseCode, violation.id, evidenceId),
    onSuccess: async () => {
      setConfirmingDelete(false);
      await invalidateEvidenceQueries(queryClient, houseCode, violation.id);
    },
  });

  const busy = upload.isPending || remove.isPending;
  const label = violation.sequenceNumber
    ? `ครั้งที่ ${violation.sequenceNumber}`
    : "ที่ยกเลิกแล้ว";

  return (
    <Modal
      dirty={pendingFiles.length > 0}
      footer={
        <Button disabled={busy} onClick={onClose}>
          ปิด
        </Button>
      }
      onClose={onClose}
      open
      pending={busy}
      title={`รูปหลักฐาน การกระทำผิด${label}`}
    >
      <div className="evidence-gallery">
        {evidenceQuery.isPending ? (
          <p role="status">กำลังโหลดรูป...</p>
        ) : evidenceQuery.isError ? (
          <div className="form-error" role="alert">
            <span>{evidenceQuery.error.message}</span>
            <Button
              disabled={evidenceQuery.isFetching}
              onClick={() => void evidenceQuery.refetch()}
              variant="ghost"
            >
              ลองใหม่
            </Button>
          </div>
        ) : photo ? (
          <figure className="evidence-viewer">
            <img alt="รูปหลักฐาน" src={photo.url} />
            <figcaption>
              <span>
                {formatThaiDateTime(photo.createdAt)}
                {photo.uploadedBy ? ` · ${photo.uploadedBy}` : ""}
              </span>
              <span className="row-actions">
                <a
                  className="button button--ghost"
                  href={photo.url}
                  rel="noopener noreferrer"
                  target="_blank"
                >
                  <ExternalLink aria-hidden="true" size={16} />
                  เปิดรูปขนาดเต็ม
                </a>
                {editable && !confirmingDelete ? (
                  <Button
                    disabled={busy}
                    icon={Trash2}
                    onClick={() => setConfirmingDelete(true)}
                    variant="ghost"
                  >
                    ลบรูปนี้
                  </Button>
                ) : null}
              </span>
            </figcaption>
            {editable && confirmingDelete ? (
              <div className="evidence-confirm" role="group">
                <span>
                  ลบแล้วกู้คืนไม่ได้ ถ้าจะเปลี่ยนรูป ให้เลือกรูปใหม่หลังลบ
                </span>
                <span className="row-actions">
                  <Button
                    disabled={busy}
                    onClick={() => remove.mutate(photo.id)}
                    variant="danger"
                  >
                    {remove.isPending ? "กำลังลบ..." : "ยืนยันลบ"}
                  </Button>
                  <Button
                    disabled={busy}
                    onClick={() => setConfirmingDelete(false)}
                    variant="ghost"
                  >
                    ไม่ลบ
                  </Button>
                </span>
              </div>
            ) : null}
          </figure>
        ) : (
          <p className="evidence-empty">ยังไม่มีรูปหลักฐาน</p>
        )}

        {remove.isError ? (
          <p className="form-error" role="alert">
            {remove.error.message}
          </p>
        ) : null}

        {editable && evidenceQuery.isSuccess && !photo ? (
          <div className="evidence-add">
            <PhotoPicker
              label="เพิ่มรูปหลักฐาน"
              disabled={busy}
              files={pendingFiles}
              onChange={setPendingFiles}
              remaining={1}
            />
            {pendingFiles.length > 0 ? (
              <Button
                disabled={busy}
                onClick={() => upload.mutate(pendingFiles)}
                variant="primary"
              >
                {upload.isPending ? "กำลังอัปโหลด..." : "อัปโหลดรูป"}
              </Button>
            ) : null}
          </div>
        ) : null}

        {failed.length > 0 ? (
          <div className="form-error" role="alert">
            <p>อัปโหลดรูปไม่สำเร็จ: {failed[0]!.message}</p>
            <Button
              disabled={busy || Boolean(photo)}
              onClick={() => upload.mutate(failed.map(({ file }) => file))}
              variant="ghost"
            >
              ลองใหม่
            </Button>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
