import { ImagePlus, X } from "lucide-react";
import { useEffect, useId, useMemo, useRef } from "react";

import { Button } from "@/components/ui/button";

interface PhotoPickerProps {
  disabled?: boolean;
  files: File[];
  label: string;
  onChange: (files: File[]) => void;
  /** How many more photos this violation can take. */
  remaining: number;
}

/** Choose photos from the camera or the gallery, with previews to remove. */
export function PhotoPicker({
  disabled = false,
  files,
  label,
  onChange,
  remaining,
}: PhotoPickerProps) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const previews = useMemo(
    () => files.map((file) => URL.createObjectURL(file)),
    [files],
  );
  useEffect(
    () => () => previews.forEach((url) => URL.revokeObjectURL(url)),
    [previews],
  );
  const slotsLeft = remaining - files.length;

  return (
    <div className="photo-picker">
      <div className="photo-picker-header">
        <label htmlFor={inputId}>{label}</label>
        {remaining > 1 ? (
          <small>เหลือได้อีก {Math.max(slotsLeft, 0)} รูป</small>
        ) : null}
      </div>
      <input
        accept="image/*"
        className="sr-only"
        disabled={disabled || slotsLeft <= 0}
        id={inputId}
        multiple={slotsLeft > 1}
        onChange={(event) => {
          const picked = Array.from(event.target.files ?? []);
          event.target.value = "";
          onChange([...files, ...picked].slice(0, remaining));
        }}
        ref={inputRef}
        type="file"
      />
      {files.length > 0 ? (
        <ul className="photo-picker-list">
          {files.map((file, index) => (
            <li key={previews[index]}>
              <img alt={`รูปที่เลือก ${index + 1}`} src={previews[index]} />
              <Button
                aria-label={`เอารูปที่ ${index + 1} ออก`}
                disabled={disabled}
                icon={X}
                onClick={() => onChange(files.filter((item) => item !== file))}
                variant="ghost"
              />
            </li>
          ))}
        </ul>
      ) : null}
      <Button
        disabled={disabled || slotsLeft <= 0}
        icon={ImagePlus}
        onClick={() => inputRef.current?.click()}
      >
        เลือกรูป
      </Button>
    </div>
  );
}
