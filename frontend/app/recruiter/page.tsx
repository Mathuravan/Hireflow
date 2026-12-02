"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api, errorMessage } from "@/lib/api";
import { useMe } from "@/lib/useMe";
import {
  NEXT_STAGES,
  STAGES,
  type Metrics,
  type OrgApplication,
  type OrgJob,
  type Page,
  type Stage,
} from "@/lib/types";

export default function RecruiterPage() {
  const router = useRouter();
  const { me, loading: meLoading } = useMe();

  const [orgId, setOrgId] = useState("");
  const [metrics, setMetrics] = useState<Metrics | null>(null);
  const [jobs, setJobs] = useState<OrgJob[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [apps, setApps] = useState<OrgApplication[]>([]);
  const [error, setError] = useState("");
  const [msg, setMsg] = useState("");
  const [job, setJob] = useState({
    title: "",
    location: "",
    description: "",
  });

  // Tracks the newest API request.
  const loadSeq = useRef(0);

  // Select an organization automatically only when there is exactly one.
  useEffect(() => {
    if (meLoading) return;

    if (!me) {
      router.push("/login");
      return;
    }

    const ids = me.memberships.map((m) => m.organizationId);

    if (orgId && !ids.includes(orgId)) {
      setOrgId("");
    } else if (!orgId && ids.length === 1) {
      setOrgId(ids[0]);
    }
  }, [me, meLoading, orgId, router]);

  // Clear previous organization data and invalidate old requests.
  useEffect(() => {
    loadSeq.current += 1;

    setMetrics(null);
    setJobs([]);
    setApps([]);
    setMsg("");
    setError("");
    setEditingId(null);
    setJob({
      title: "",
      location: "",
      description: "",
    });

    return () => {
      loadSeq.current += 1;
    };
  }, [orgId]);

  const load = useCallback(async () => {
    if (!orgId) return;

    const seq = ++loadSeq.current;

    setError("");

    try {
      const [m, j, a] = await Promise.all([
        api<Metrics>(`/orgs/${orgId}/metrics`),
        api<OrgJob[]>(`/orgs/${orgId}/jobs`),
        api<Page<OrgApplication>>(`/orgs/${orgId}/applications?pageSize=50`),
      ]);

      // Ignore results from an older organization/request.
      if (seq !== loadSeq.current) return;

      setMetrics(m);
      setJobs(j);
      setApps(a.items);
    } catch (e) {
      if (seq === loadSeq.current) {
        setError(errorMessage(e));
      }
    }
  }, [orgId]);

  useEffect(() => {
    void load();
  }, [load]);

  async function act(fn: () => Promise<unknown>, ok: string) {
    setMsg("");
    setError("");

    try {
      await fn();
      setMsg(ok);
    } catch (e) {
      setError(errorMessage(e));
    }

    // Always re-sync, including after a 409 conflict.
    await load();
  }

  const saveJob = (e: FormEvent) => {
    e.preventDefault();

    void act(
      async () => {
        if (editingId) {
          await api(`/orgs/${orgId}/jobs/${editingId}`, {
            method: "PATCH",
            json: job,
          });
        } else {
          await api(`/orgs/${orgId}/jobs`, {
            method: "POST",
            json: job,
          });
        }

        setJob({
          title: "",
          location: "",
          description: "",
        });

        setEditingId(null);
      },
      editingId ? "Job updated." : "Job created as draft.",
    );
  };

  const moveStage = (a: OrgApplication, to: Stage) =>
    void act(
      () =>
        api(`/orgs/${orgId}/applications/${a.id}/stage`, {
          method: "PATCH",
          json: {
            toStage: to,
            expectedVersion: a.version,
          },
        }),
      `Moved to ${to.toLowerCase()}.`,
    );

  if (meLoading || !me) {
    return <p>Loading…</p>;
  }

  if (me.memberships.length === 0) {
    return <p>Your account is not a member of any organization.</p>;
  }

  return (
    <>
      <h1 className="text-3xl font-bold">Recruiter workspace</h1>

      <label htmlFor="org" className="label mt-4">
        Organization
      </label>

      <select
        id="org"
        className="field max-w-xs"
        value={orgId}
        onChange={(e) => setOrgId(e.target.value)}
      >
        {!orgId && <option value="">Select an organization…</option>}

        {me.memberships.map((m) => (
          <option key={m.organizationId} value={m.organizationId}>
            {m.organization.name} ({m.role.toLowerCase()})
          </option>
        ))}
      </select>

      <div aria-live="polite">
        {msg && (
          <p
            role="status"
            className="mt-3 rounded-md bg-brand-soft px-3 py-2 text-sm text-brand-dark"
          >
            {msg}
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="mt-3 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            {error}
          </p>
        )}
      </div>

      {!orgId && <p className="mt-3">Choose an organization to continue.</p>}

      {orgId && (
        <>
          {metrics && (
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-md bg-white p-3 border border-stone-300">
                <dt className="text-sm text-stone-600">Active jobs</dt>
                <dd className="text-2xl font-bold">{metrics.activeJobs}</dd>
              </div>

              <div className="rounded-md bg-white p-3 border border-stone-300">
                <dt className="text-sm text-stone-600">Applicants</dt>
                <dd className="text-2xl font-bold">
                  {metrics.totalApplications}
                </dd>
              </div>

              {STAGES.filter((s) => s === "INTERVIEW" || s === "OFFER").map(
                (s) => (
                  <div
                    key={s}
                    className="rounded-md bg-white p-3 border border-stone-300"
                  >
                    <dt className="text-sm text-stone-600">
                      {s.toLowerCase()}
                    </dt>
                    <dd className="text-2xl font-bold">
                      {metrics.applicationsByStage[s]}
                    </dd>
                  </div>
                ),
              )}
            </dl>
          )}

          <h2 className="mt-8 text-xl font-semibold">Vacancies</h2>

          <form
            onSubmit={saveJob}
            className="mt-2 grid gap-3 rounded-lg border border-stone-300 bg-white p-4 sm:grid-cols-2"
          >
            <div>
              <label htmlFor="jt" className="label">
                Title
              </label>
              <input
                id="jt"
                required
                minLength={3}
                className="field"
                value={job.title}
                onChange={(e) => setJob({ ...job, title: e.target.value })}
              />
            </div>

            <div>
              <label htmlFor="jl" className="label">
                Location
              </label>
              <input
                id="jl"
                required
                minLength={2}
                className="field"
                value={job.location}
                onChange={(e) => setJob({ ...job, location: e.target.value })}
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="jd" className="label">
                Description
              </label>
              <textarea
                id="jd"
                required
                minLength={10}
                rows={3}
                className="field"
                value={job.description}
                onChange={(e) =>
                  setJob({ ...job, description: e.target.value })
                }
              />
            </div>

            <div className="flex gap-2">
              <button className="btn">
                {editingId ? "Save changes" : "Create vacancy"}
              </button>

              {editingId && (
                <button
                  type="button"
                  className="btn-ghost"
                  onClick={() => {
                    setEditingId(null);
                    setJob({
                      title: "",
                      location: "",
                      description: "",
                    });
                  }}
                >
                  Cancel edit
                </button>
              )}
            </div>
          </form>

          <ul className="mt-3 grid gap-2">
            {jobs.map((j) => (
              <li
                key={j.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-stone-300 bg-white p-3"
              >
                <span className="mr-auto font-medium">
                  {j.title}{" "}
                  <span className="text-sm text-stone-600">
                    ({j.status.toLowerCase()})
                  </span>
                </span>

                {j.status !== "CLOSED" && (
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      setEditingId(j.id);
                      setJob({
                        title: j.title,
                        location: j.location,
                        description: j.description,
                      });
                    }}
                  >
                    Edit
                  </button>
                )}

                {j.status === "DRAFT" && (
                  <button
                    className="btn-ghost"
                    onClick={() =>
                      void act(
                        () =>
                          api(`/orgs/${orgId}/jobs/${j.id}`, {
                            method: "PATCH",
                            json: { status: "PUBLISHED" },
                          }),
                        "Published.",
                      )
                    }
                  >
                    Publish
                  </button>
                )}

                {j.status === "PUBLISHED" && (
                  <button
                    className="btn-ghost"
                    onClick={() =>
                      void act(
                        () =>
                          api(`/orgs/${orgId}/jobs/${j.id}`, {
                            method: "PATCH",
                            json: { status: "DRAFT" },
                          }),
                        "Unpublished.",
                      )
                    }
                  >
                    Unpublish
                  </button>
                )}

                {j.status !== "CLOSED" && (
                  <button
                    className="btn-ghost"
                    onClick={() =>
                      void act(
                        () =>
                          api(`/orgs/${orgId}/jobs/${j.id}`, {
                            method: "DELETE",
                          }),
                        "Closed.",
                      )
                    }
                  >
                    Close
                  </button>
                )}
              </li>
            ))}
          </ul>

          <h2 className="mt-8 text-xl font-semibold">Applicant pipeline</h2>

          {apps.length === 0 && <p className="mt-2">No applications yet.</p>}

          <ul className="mt-2 grid gap-2">
            {apps.map((a) => (
              <li
                key={a.id}
                className="flex flex-wrap items-center gap-2 rounded-md border border-stone-300 bg-white p-3"
              >
                <span className="mr-auto">
                  <strong>{a.candidate.name}</strong> for {a.job.title} —{" "}
                  <em>{a.stage.toLowerCase()}</em>
                </span>

                {NEXT_STAGES[a.stage].map((s) => (
                  <button
                    key={s}
                    className="btn-ghost"
                    onClick={() => moveStage(a, s)}
                  >
                    Move to {s.toLowerCase()}
                  </button>
                ))}
              </li>
            ))}
          </ul>
        </>
      )}
    </>
  );
}
