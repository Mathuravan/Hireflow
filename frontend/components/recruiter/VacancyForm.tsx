"use client";
import { FormEvent, useEffect, useState } from "react";
import { EMPLOYMENT, type EmploymentType, type OrgJob } from "./employment";
import Button from "@/components/ui/Button";

export interface VacancyValues {
  title: string;
  location: string;
  description: string;
  employmentType: EmploymentType;
}
const EMPTY: VacancyValues = {
  title: "",
  location: "",
  description: "",
  employmentType: "FULL_TIME",
};

/** Create or edit form. `editing` switches the labels; the parent decides which API call to make. */
export default function VacancyForm({
  editing,
  busy,
  onSubmit,
  onCancel,
}: {
  editing: OrgJob | null;
  busy: boolean;
  onSubmit: (v: VacancyValues) => Promise<boolean>;
  onCancel: () => void;
}) {
  const [v, setV] = useState<VacancyValues>(EMPTY);
  useEffect(() => {
    setV(
      editing
        ? {
            title: editing.title,
            location: editing.location,
            description: editing.description,
            employmentType: editing.employmentType,
          }
        : EMPTY,
    );
  }, [editing]);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ok = await onSubmit(v);
    if (ok && !editing) setV(EMPTY); // a created vacancy must not leave the old values in the form
  }
  return (
    <form
      onSubmit={submit}
      className="grid gap-4 sm:grid-cols-2"
      aria-label={editing ? "Edit vacancy" : "Create vacancy"}
    >
      <div>
        <label htmlFor="v-title" className="label">
          Title
        </label>
        <input
          id="v-title"
          required
          minLength={3}
          maxLength={120}
          className="field"
          value={v.title}
          onChange={(e) => setV({ ...v, title: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor="v-loc" className="label">
          Location
        </label>
        <input
          id="v-loc"
          required
          minLength={2}
          maxLength={120}
          className="field"
          value={v.location}
          onChange={(e) => setV({ ...v, location: e.target.value })}
        />
      </div>
      <div>
        <label htmlFor="v-type" className="label">
          Employment type
        </label>
        <select
          id="v-type"
          className="field"
          value={v.employmentType}
          onChange={(e) =>
            setV({ ...v, employmentType: e.target.value as EmploymentType })
          }
        >
          {EMPLOYMENT.map((t) => (
            <option key={t.value} value={t.value}>
              {t.label}
            </option>
          ))}
        </select>
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="v-desc" className="label">
          Description
        </label>
        <textarea
          id="v-desc"
          required
          minLength={10}
          rows={5}
          className="field"
          value={v.description}
          onChange={(e) => setV({ ...v, description: e.target.value })}
        />
      </div>
      <div className="flex gap-2 sm:col-span-2">
        <Button disabled={busy}>
          {busy ? "Saving…" : editing ? "Save changes" : "Create vacancy"}
        </Button>
        {editing && (
          <Button type="button" variant="ghost" onClick={onCancel}>
            Cancel edit
          </Button>
        )}
      </div>
    </form>
  );
}
