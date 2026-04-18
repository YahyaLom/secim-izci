import { Input } from "@/components/ui/input";
import { ComponentProps, useState, useEffect } from "react";

type Props = Omit<ComponentProps<typeof Input>, "value" | "onChange" | "type"> & {
  value: number;
  onChange: (v: number) => void;
};

/**
 * Number input that:
 * - Shows empty string when value === 0 (so users don't have to delete the 0)
 * - Selects content on focus as a fallback
 * - Allows clean typing without leading-zero pain
 */
export const NumberInput = ({ value, onChange, ...rest }: Props) => {
  const [text, setText] = useState<string>(value === 0 ? "" : String(value));

  useEffect(() => {
    // Sync external changes (e.g. form reset) without clobbering active typing
    setText(value === 0 ? "" : String(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <Input
      {...rest}
      type="number"
      inputMode="numeric"
      value={text}
      onFocus={(e) => {
        e.currentTarget.select();
        rest.onFocus?.(e);
      }}
      onChange={(e) => {
        const v = e.target.value;
        setText(v);
        const n = v === "" ? 0 : parseInt(v, 10);
        onChange(Number.isNaN(n) ? 0 : n);
      }}
      onBlur={(e) => {
        if (text === "") setText("");
        rest.onBlur?.(e);
      }}
    />
  );
};
