import { Link } from "react-router";
import type {
  BadgeProps,
  BannerProps,
  ButtonLinkProps,
  ButtonProps,
  FieldProps,
  MetricProps,
  PageProps,
  SectionProps,
  SelectProps,
  TextAreaProps,
} from "../types/components";

export function Page({ title, actions, children }: PageProps) {
  return (
    <main className="stack">
      <div className="page-header">
        <h1>{title}</h1>
        {actions ? <div className="row">{actions}</div> : null}
      </div>
      {children}
    </main>
  );
}

export function Section({ title, description, actions, children }: SectionProps) {
  return (
    <section className="section">
      {title || actions ? (
        <div className="section-header">
          <div>
            {title ? <h2>{title}</h2> : null}
            {description ? <p className="section-description">{description}</p> : null}
          </div>
          {actions ? <div className="row">{actions}</div> : null}
        </div>
      ) : null}
      <div className="stack">{children}</div>
    </section>
  );
}

export function Banner({ tone, title, children, action }: BannerProps) {
  return (
    <div className={`banner tone-${tone}`} role={tone === "critical" ? "alert" : "status"}>
      <div>
        {title ? <div className="banner-title">{title}</div> : null}
        {children ? <div>{children}</div> : null}
      </div>
      {action}
    </div>
  );
}

export function Badge({ tone, children }: BadgeProps) {
  return <span className={`badge tone-${tone}`}>{children}</span>;
}

const buttonClass = (variant: string | undefined, tone: string | undefined) =>
  ["button", variant ?? "secondary", tone ?? ""].filter(Boolean).join(" ");

export function Button({ children, variant, tone, loading, disabled, type, name, value, onClick }: ButtonProps) {
  return (
    <button
      className={buttonClass(variant, tone)}
      type={type ?? "button"}
      name={name}
      value={value}
      disabled={disabled || loading}
      aria-busy={loading ? true : undefined}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export function ButtonLink({ children, to, variant, external }: ButtonLinkProps) {
  return external ? (
    <a className={buttonClass(variant, undefined)} href={to} target="_blank" rel="noreferrer">
      {children}
    </a>
  ) : (
    <Link className={buttonClass(variant, undefined)} to={to}>
      {children}
    </Link>
  );
}

export function Field({ label, name, type, placeholder, required, hint, defaultValue }: FieldProps) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <input
        id={name}
        name={name}
        type={type ?? "text"}
        placeholder={placeholder}
        required={required}
        defaultValue={defaultValue}
        autoComplete="off"
      />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function TextArea({ label, name, rows, placeholder, hint }: TextAreaProps) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <textarea id={name} name={name} rows={rows ?? 3} placeholder={placeholder} />
      {hint ? <span className="field-hint">{hint}</span> : null}
    </div>
  );
}

export function Select({ label, name, defaultValue, options, onChange }: SelectProps) {
  return (
    <div className="field">
      <label htmlFor={name}>{label}</label>
      <select
        id={name}
        name={name}
        defaultValue={defaultValue}
        onChange={onChange ? (event) => onChange(event.currentTarget.value) : undefined}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

export function Metric({ label, value }: MetricProps) {
  return (
    <div className="metric">
      <div className="muted">{label}</div>
      <div className="metric-value">{value}</div>
    </div>
  );
}
