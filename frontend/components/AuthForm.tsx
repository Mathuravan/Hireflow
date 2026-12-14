"use client";
import { FormEvent, useState } from "react";
import { api, errorMessage } from "@/lib/api";

export default function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [serverError, setServerError] = useState("");
  const [busy, setBusy] = useState(false);

  function validate() {
    const e: Record<string, string> = {};
    if (mode === "register" && !form.name.trim()) e.name = "Enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email))
      e.email = "Enter a valid email address.";
    if (form.password.length < (mode === "register" ? 10 : 1))
      e.password =
        mode === "register"
          ? "Use at least 10 characters."
          : "Enter your password.";
    return e;
  }
  async function submit(ev: FormEvent) {
    ev.preventDefault();
    setServerError("");
    const e = validate();
    setErrors(e);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await api(mode === "register" ? "/auth/register" : "/auth/login", {
        method: "POST",
        json:
          mode === "register"
            ? form
            : { email: form.email, password: form.password },
      });
      window.location.href = "/dashboard";
    } catch (err) {
      setServerError(errorMessage(err));
      setBusy(false);
    }
  }
  const err = (k: string) =>
    errors[k] ? (
      <p id={`${k}-err`} className="mt-1 text-sm text-red-700">
        {errors[k]}
      </p>
    ) : null;

  return (
    <form
      onSubmit={submit}
      noValidate
      className="mx-auto mt-6 max-w-sm space-y-4 rounded-lg border border-stone-300 bg-white p-6"
    >
      <h1 className="text-2xl font-bold">
        {mode === "register" ? "Create your candidate account" : "Log in"}
      </h1>
      {serverError && (
        <p
          role="alert"
          className="rounded-md bg-red-50 p-3 text-sm text-red-800"
        >
          {serverError}
        </p>
      )}
      {mode === "register" && (
        <div>
          <label htmlFor="name" className="label">
            Full name
          </label>
          <input
            id="name"
            className="field"
            autoComplete="name"
            value={form.name}
            aria-invalid={!!errors.name}
            aria-describedby={errors.name ? "name-err" : undefined}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
          />
          {err("name")}
        </div>
      )}
      <div>
        <label htmlFor="email" className="label">
          Email
        </label>
        <input
          id="email"
          type="email"
          className="field"
          autoComplete="email"
          value={form.email}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-err" : undefined}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        {err("email")}
      </div>
      <div>
        <label htmlFor="password" className="label">
          Password
        </label>
        <input
          id="password"
          type="password"
          className="field"
          autoComplete={
            mode === "register" ? "new-password" : "current-password"
          }
          value={form.password}
          aria-invalid={!!errors.password}
          aria-describedby={errors.password ? "password-err" : undefined}
          onChange={(e) => setForm({ ...form, password: e.target.value })}
        />
        {err("password")}
      </div>
      <button className="btn w-full justify-center" disabled={busy}>
        {busy
          ? "Please wait…"
          : mode === "register"
            ? "Create account"
            : "Log in"}
      </button>
    </form>
  );
}
