import { useId } from "react";
import { cn } from "@/lib/utils";

/** Champs des formulaires de l'administration (miels, marchés). */

const inputClass =
    "w-full rounded-lg border bg-white px-3 text-sm focus:border-primary focus:outline-none focus:ring-1 focus:ring-primary";

interface FieldProps {
    name: string;
    label: string;
    errors: Partial<Record<string, string>>;
    hint?: string;
    className?: string;
    children: (props: { id: string; "aria-invalid"?: true; "aria-describedby"?: string; className: string }) => React.ReactNode;
}

export function Field({ name, label, errors, hint, className, children }: FieldProps) {
    const id = useId();
    const error = errors[name];
    const describedBy = [hint ? `${id}-aide` : "", error ? `${id}-erreur` : ""].filter(Boolean).join(" ");
    return (
        <div className={cn("flex flex-col gap-1", className)}>
            <label htmlFor={id} className="text-sm font-semibold">
                {label}
            </label>
            {children({
                id,
                "aria-invalid": error ? true : undefined,
                "aria-describedby": describedBy || undefined,
                className: cn(inputClass, error ? "border-red-500" : "border-border-light"),
            })}
            {hint ? (
                <p id={`${id}-aide`} className="text-xs text-text-muted">
                    {hint}
                </p>
            ) : null}
            {error ? (
                <p id={`${id}-erreur`} className="text-sm text-red-800">
                    {error}
                </p>
            ) : null}
        </div>
    );
}

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
        <fieldset className="rounded-xl border border-border-light bg-white p-5">
            <legend className="px-1 text-lg font-bold">{title}</legend>
            <div className="mt-2 grid gap-4 sm:grid-cols-2">{children}</div>
        </fieldset>
    );
}
