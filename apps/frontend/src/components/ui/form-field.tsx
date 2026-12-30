import { useId, type ReactNode } from "react";

interface ControlProps {
  "aria-describedby": string | undefined;
  "aria-invalid": true | undefined;
  id: string;
}

/**
 * A labelled control with its error underneath. The error sits outside the
 * label, tied to the control, so it is read as a description and does not
 * become part of the field's name.
 */
export function FormField({
  children,
  className = "form-field",
  error,
  label,
}: {
  children: (control: ControlProps) => ReactNode;
  className?: "form-field" | "select-field";
  error?: string;
  label: string;
}) {
  const id = useId();
  const errorId = `${id}-error`;

  return (
    <div className={className}>
      <label htmlFor={id}>{label}</label>
      {children({
        "aria-describedby": error ? errorId : undefined,
        "aria-invalid": error ? true : undefined,
        id,
      })}
      {error ? (
        <small className="field-error" id={errorId}>
          {error}
        </small>
      ) : null}
    </div>
  );
}
