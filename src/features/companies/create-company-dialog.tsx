"use client";

import { useState } from "react";
import { Check, Loader2 } from "lucide-react";
import { Dialog, DialogHeader } from "@/components/ui/dialog";
import { Initials } from "@/components/ui/initials";
import { Notice } from "@/components/ui/notice";
import { errorText } from "@/lib/api-client";
import { DEPARTMENT_ICON, DEPARTMENT_NAME, DEPARTMENT_ORDER } from "@/lib/constants";
import { cx } from "@/lib/utils";
import type { Company } from "@/types/domain";

const COLOR_PRESETS = [
  { brand: "#4f46e5", accent: "#0891b2", label: "Indigo" },
  { brand: "#0f766e", accent: "#65a30d", label: "Teal" },
  { brand: "#c2410c", accent: "#ca8a04", label: "Ember" },
  { brand: "#be185d", accent: "#7c3aed", label: "Rose" },
  { brand: "#334155", accent: "#0284c7", label: "Slate" },
];

const EMPTY = {
  name: "",
  tagline: "",
  industry: "",
  mission: "",
  targetAudience: "",
  brandVoice: "Clear, confident, evidence led, no fluff",
  productsText: "",
  brandColor: COLOR_PRESETS[0].brand,
  accentColor: COLOR_PRESETS[0].accent,
};

export function CreateCompanyDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (company: Company) => Promise<void>;
}) {
  const [form, setForm] = useState(EMPTY);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const set = (key: keyof typeof EMPTY) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const { productsText, ...rest } = form;
      const res = await fetch("/api/companies", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...rest,
          products: productsText
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "The company could not be created.");
      await onCreated(data.company);
      setForm(EMPTY);
      onClose();
    } catch (err) {
      setError(errorText(err));
    } finally {
      setSubmitting(false);
    }
  }

  const field = (
    key: keyof typeof EMPTY,
    label: string,
    placeholder: string,
    props: React.InputHTMLAttributes<HTMLInputElement> = {}
  ) => (
    <label className="block">
      <span className="label">{label}</span>
      <input className="field" value={form[key]} onChange={set(key)} placeholder={placeholder} {...props} />
    </label>
  );

  return (
    <Dialog label="New company" width={920} onClose={onClose}>
      <DialogHeader title="New company" sub="It gets its own brand brain, six departments and five channels" onClose={onClose} />
      <form onSubmit={handleSubmit} className="grid md:grid-cols-[1fr_320px]">
        <div className="space-y-5 p-6">
          {error && <Notice tone="err">{error}</Notice>}
          <div className="grid gap-4 sm:grid-cols-2">
            {field("name", "Company name", "OrbitHealth AI", { required: true, minLength: 2, maxLength: 80 })}
            {field("industry", "Industry", "Digital health", { required: true, minLength: 2, maxLength: 80 })}
          </div>
          {field("tagline", "Tagline", "Automated clinic triage for modern practices", {
            required: true,
            minLength: 2,
            maxLength: 160,
          })}
          <label className="block">
            <span className="label">Mission</span>
            <textarea
              required
              minLength={5}
              maxLength={500}
              rows={2}
              className="field"
              value={form.mission}
              onChange={set("mission")}
              placeholder="What problem does it solve, and why does that matter?"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            {field("targetAudience", "Audience", "Clinic founders and ops managers", {
              required: true,
              minLength: 3,
              maxLength: 300,
            })}
            {field("productsText", "Products, separated by commas", "Triage AI, Patient Sync")}
          </div>
          {field("brandVoice", "Brand voice", "", { required: true, minLength: 3, maxLength: 300 })}
          <fieldset>
            <legend className="label">Brand colour</legend>
            <div className="flex flex-wrap gap-2">
              {COLOR_PRESETS.map((p) => {
                const active = form.brandColor === p.brand;
                return (
                  <button
                    type="button"
                    key={p.label}
                    aria-pressed={active}
                    onClick={() => setForm((f) => ({ ...f, brandColor: p.brand, accentColor: p.accent }))}
                    className="toggle"
                  >
                    <span className="flex h-4 w-4 items-center justify-center rounded-[4px]" style={{ background: p.brand }}>
                      {active && <Check className="!h-3 !w-3 text-white" strokeWidth={2.5} />}
                    </span>
                    {p.label}
                  </button>
                );
              })}
            </div>
          </fieldset>
        </div>

        {/* Live preview of the company and the team it gets */}
        <div
          className="tenant flex flex-col gap-5 border-t border-line bg-page p-6 md:border-l md:border-t-0"
          style={{ "--co": form.brandColor } as React.CSSProperties}
        >
          <div className="flex items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[13px] font-semibold text-white transition-colors"
              style={{ background: `color-mix(in oklab, ${form.brandColor} 80%, #000)` }}
            >
              {(form.name || "Co").replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "CO"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-medium">{form.name || "Your company"}</p>
              <p className="truncate text-[12px] text-ink-3">{form.tagline || "Tagline"}</p>
            </div>
          </div>
          <div className="card">
            <p className="border-b border-line px-4 py-2.5 text-[13px] font-medium">Your team, ready on day one</p>
            <ul className="grid grid-cols-2 gap-x-3 px-4 py-2">
              {DEPARTMENT_ORDER.map((d) => {
                const Icon = DEPARTMENT_ICON[d];
                return (
                  <li key={d} className="flex items-center gap-2 py-1.5 text-[13px]">
                    <Icon className={form.name.trim().length > 1 ? "h-4 w-4 text-co-ink" : "h-4 w-4 text-ink-3"} />
                    <span className="truncate">{DEPARTMENT_NAME[d]}</span>
                  </li>
                );
              })}
            </ul>
          </div>
          <button type="submit" disabled={submitting} className="btn btn-primary btn-lg mt-auto w-full">
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {submitting ? `Hiring your team of ${DEPARTMENT_ORDER.length}` : "Create company"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
