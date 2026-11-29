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
  MAX_EVIDENCE_PER_VIOLATION,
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

export function EvidenceModal({
  editable,
  houseCode,
  onClose,
  violation,
}: EvidenceModalProps) {
  const queryClient = useQueryClient();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [pendingFiles, setPendingFiles] = useState<File[]>([]);
  const [failed, setFailed] = useState<FailedUpload[]>([]);
  const [progress, setProgress] = useState<string | null>(null);

  const evidenceQuery = useQuery({
    queryFn: () => parkingApi.listEvidence(houseCode, violation.id),
    queryKey: evidenceKeys.list(houseCode, violation.id),
    // Signed URLs last 5 minutes; refetch before they run out.
    staleTime: 4 * 60_000,
    refetchInterval: 4 * 60_000,
  });
  const items = evidenceQuery.data ?? [];
  const selected =
    items.find(({ id }) => id === selectedId) ?? items[0] ?? null;

  const upload = useMutation({
    mutationFn: (files: File[]) =>
      uploadEvidenceFiles(houseCode, violation.id, files, (done, total) =>
        setProgress(
          done < total ? `กำลังอัปโหลดรูป ${done + 1}/${total}` : null,
        ),
      ),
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
      setSelectedId(null);
      await invalidateEvidenceQueries(queryClient, houseCode, violation.id);
    },
  });

  const busy = upload.isPending || remove.isPending;
  const remaining = MAX_EVIDENCE_PER_VIOLATION - items.length;
  const label = violation.sequenceNumber
    ? `ครั้งที่ ${violation.sequenceNumber}`
    : "ที่ยกเลิกแล้ว";

  return (
    <Modal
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
        ) : items.length === 0 ? (
          <p className="evidence-empty">ยังไม่มีรูปหลักฐาน</p>
        ) : (
          <>
            {selected ? (
              <figure className="evidence-viewer">
                <img
                  alt={`รูปหลักฐานที่ ${items.indexOf(selected) + 1}`}
                  src={selected.url}
                />
                <figcaption>
                  <span>
                    {formatThaiDateTime(selected.createdAt)}
                    {selected.uploadedBy ? ` · ${selected.uploadedBy}` : ""}
                  </span>
                  <span className="row-actions">
                    <a
                      className="button button--ghost"
                      href={selected.url}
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
                    {editable && confirmingDelete ? (
                      <>
                        <Button
                          disabled={busy}
                          onClick={() => remove.mutate(selected.id)}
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
                      </>
                    ) : null}
                  </span>
                </figcaption>
              </figure>
            ) : null}
            {items.length > 1 ? (
              <ul aria-label="รูปทั้งหมด" className="evidence-thumbnails">
                {items.map((item, index) => (
                  <li key={item.id}>
                    <button
                      aria-label={`ดูรูปที่ ${index + 1}`}
                      aria-pressed={item.id === selected?.id}
                      onClick={() => {
                        setSelectedId(item.id);
                        setConfirmingDelete(false);
                      }}
                      type="button"
                    >
                      <img alt="" src={item.url} />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </>
        )}

        {remove.isError ? (
          <p className="form-error" role="alert">
            {remove.error.message}
          </p>
        ) : null}

        {editable && evidenceQuery.isSuccess ? (
          <div className="evidence-add">
            <PhotoPicker
              disabled={busy}
              files={pendingFiles}
              onChange={setPendingFiles}
              remaining={remaining}
            />
            {pendingFiles.length > 0 ? (
              <Button
                disabled={busy}
                onClick={() => upload.mutate(pendingFiles)}
                variant="primary"
              >
                {progress ?? `อัปโหลด ${pendingFiles.length} รูป`}
              </Button>
            ) : null}
          </div>
        ) : null}

        {failed.length > 0 ? (
          <div className="form-error" role="alert">
            <p>อัปโหลดไม่สำเร็จ {failed.length} รูป</p>
            <ul>
              {failed.map(({ file, message }) => (
                <li key={`${file.name}-${file.lastModified}`}>
                  {file.name}: {message}
                </li>
              ))}
            </ul>
            <Button
              disabled={busy || failed.length > remaining}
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
