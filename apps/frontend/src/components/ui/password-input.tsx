import { Eye, EyeOff } from "lucide-react";
import { forwardRef, useState, type InputHTMLAttributes } from "react";

import { Button } from "./button";

export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "type">
>(function PasswordInput(props, ref) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="password-input">
      <input ref={ref} {...props} type={visible ? "text" : "password"} />
      <Button
        aria-label={visible ? "ซ่อนรหัสผ่าน" : "แสดงรหัสผ่าน"}
        icon={visible ? EyeOff : Eye}
        onClick={() => setVisible((current) => !current)}
        variant="ghost"
      />
    </div>
  );
});
