import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode } from "react";

/**
 * Lobi arayüzünde tekrar eden küçük parçalar.
 * Mobil öncelikli: dokunma hedefleri en az 44px, giriş alanları 16px yazı
 * boyutunda (iOS'un otomatik yakınlaştırmasını engellemek için).
 */

type ButtonVariant = "primary" | "secondary" | "ghost";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-emerald-500 text-white hover:bg-emerald-400 active:bg-emerald-600 disabled:bg-zinc-700 disabled:text-zinc-500",
  secondary:
    "border border-zinc-700 bg-zinc-900 text-zinc-100 hover:border-zinc-500 active:bg-zinc-800 disabled:border-zinc-800 disabled:text-zinc-600",
  ghost:
    "bg-transparent text-zinc-400 hover:bg-zinc-800 hover:text-zinc-100 active:bg-zinc-900",
};

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
}

export function Button({
  variant = "primary",
  className = "",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`min-h-12 w-full rounded-xl px-4 text-base font-semibold transition-colors select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 disabled:cursor-not-allowed ${BUTTON_VARIANTS[variant]} ${className}`}
      {...props}
    />
  );
}

interface PanelProps {
  title?: string;
  description?: string;
  /** Başlık satırının sağına yerleşen içerik (ör. oda kodu). */
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}

/** Mobilde tam genişlik, geniş ekranda ortaya yaklaşan kart. */
export function Panel({ title, description, aside, children, className = "" }: PanelProps) {
  return (
    <section
      className={`w-full rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5 ${className}`}
    >
      {(title || description || aside) && (
        <header className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="text-base font-semibold text-zinc-100">{title}</h2>
            )}
            {description && (
              <p className="mt-0.5 text-sm text-zinc-400">{description}</p>
            )}
          </div>
          {aside && <div className="shrink-0">{aside}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
  error?: string | null;
}

export function TextField({ label, hint, error, id, className = "", ...props }: TextFieldProps) {
  const inputId = id ?? `field-${label.toLowerCase().replace(/\s+/g, "-")}`;
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={inputId} className="text-sm font-medium text-zinc-300">
        {label}
      </label>
      <input
        id={inputId}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${inputId}-error` : undefined}
        className={`min-h-12 w-full rounded-xl border bg-zinc-950 px-4 text-base text-zinc-100 placeholder:text-zinc-600 focus:outline-2 focus:outline-offset-1 ${
          error
            ? "border-red-500 focus:outline-red-400"
            : "border-zinc-700 focus:outline-emerald-400"
        } ${className}`}
        {...props}
      />
      {error ? (
        <p id={`${inputId}-error`} className="text-sm text-red-400">
          {error}
        </p>
      ) : (
        hint && <p className="text-sm text-zinc-500">{hint}</p>
      )}
    </div>
  );
}

interface OptionChipsProps<T extends string | number> {
  label: string;
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  name: string;
}

/**
 * mobilde alt alta dokunması kolay, geniş ekranda yan yana gelen seçim listesi.
 * Radyo yerine gerçek `input type="radio"` kullanılıyor ki klavye ile de seçilebilsin.
 */
export function OptionChips<T extends string | number>({
  label,
  options,
  value,
  onChange,
  name,
}: OptionChipsProps<T>) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-1.5 text-sm font-medium text-zinc-300">{label}</legend>
      <div className="grid grid-cols-3 gap-2">
        {options.map((option) => {
          const checked = option.value === value;
          return (
            <label
              key={String(option.value)}
              className={`flex min-h-12 cursor-pointer items-center justify-center rounded-xl border px-2 py-2.5 text-center text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-emerald-400 ${
                checked
                  ? "border-emerald-400 bg-emerald-500/15 text-emerald-300"
                  : "border-zinc-700 bg-zinc-950 text-zinc-300"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={String(option.value)}
                checked={checked}
                onChange={() => onChange(option.value)}
                className="sr-only"
              />
              {option.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
