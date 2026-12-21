"use client";

import { useActionState } from "react";
import {
  addUserAction,
  changeOwnPasswordAction,
  type FormState,
  loginAction,
  resetPasswordAction,
  setupAction,
} from "@/app/invoice/actions";
import { btnPrimary, inputCls, labelCls, Notice } from "./ui";

const MIN = 10;

function Field(props: {
  name: string;
  label: string;
  type?: string;
  autoComplete: string;
  required?: boolean;
  minLength?: number;
  hint?: string;
}) {
  const id = `f-${props.name}-${props.label.replace(/\W+/g, "")}`;
  return (
    <div>
      <label htmlFor={id} className={labelCls}>
        {props.label}
      </label>
      <input
        id={id}
        name={props.name}
        type={props.type ?? "text"}
        autoComplete={props.autoComplete}
        required={props.required ?? true}
        minLength={props.minLength}
        maxLength={200}
        autoCapitalize="none"
        spellCheck={false}
        className={inputCls}
      />
      {props.hint ? <p className="mt-1 text-xs text-ink/50">{props.hint}</p> : null}
    </div>
  );
}

const initial: FormState = {};

export function LoginForm() {
  const [state, action, pending] = useActionState(loginAction, initial);
  return (
    <form action={action} className="space-y-4">
      <Field name="username" label="Username or email" autoComplete="username" />
      <Field name="password" label="Password" type="password" autoComplete="current-password" />
      <Notice state={state} />
      <button className={`${btnPrimary} w-full`} disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

export function SetupForm() {
  const [state, action, pending] = useActionState(setupAction, initial);
  return (
    <form action={action} className="space-y-4">
      <Field name="name" label="Your name" autoComplete="name" required={false} />
      <Field name="username" label="Login (your email)" type="email" autoComplete="username" />
      <Field
        name="password"
        label="Choose a password"
        type="password"
        autoComplete="new-password"
        minLength={MIN}
        hint={`At least ${MIN} characters. A short sentence is easy to remember and hard to guess.`}
      />
      <Field name="confirm" label="Type it again" type="password" autoComplete="new-password" minLength={MIN} />
      <Notice state={state} />
      <button className={`${btnPrimary} w-full`} disabled={pending}>
        {pending ? "Setting up…" : "Create my admin login"}
      </button>
    </form>
  );
}

export function ChangePasswordForm() {
  const [state, action, pending] = useActionState(changeOwnPasswordAction, initial);
  return (
    <form action={action} className="space-y-4">
      <Field name="current" label="Current password" type="password" autoComplete="current-password" />
      <Field name="password" label="New password" type="password" autoComplete="new-password" minLength={MIN} hint={`At least ${MIN} characters.`} />
      <Field name="confirm" label="New password again" type="password" autoComplete="new-password" minLength={MIN} />
      <Notice state={state} />
      <button className={btnPrimary} disabled={pending}>
        {pending ? "Saving…" : "Change my password"}
      </button>
    </form>
  );
}

export function AddUserForm() {
  const [state, action, pending] = useActionState(addUserAction, initial);
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <Field name="name" label="Name" autoComplete="off" required={false} />
      <Field name="username" label="Username" autoComplete="off" hint="Letters, numbers or an email. No spaces." />
      <Field name="password" label="Password" type="password" autoComplete="new-password" minLength={MIN} hint={`At least ${MIN} characters.`} />
      <Field name="confirm" label="Password again" type="password" autoComplete="new-password" minLength={MIN} />
      <div>
        <label htmlFor="f-role" className={labelCls}>
          Access
        </label>
        <select id="f-role" name="role" className={inputCls} defaultValue="user">
          <option value="user">Can make invoices</option>
          <option value="admin">Admin (can also manage users and defaults)</option>
        </select>
      </div>
      <div className="flex items-end">
        <button className={`${btnPrimary} w-full`} disabled={pending}>
          {pending ? "Adding…" : "Add user"}
        </button>
      </div>
      <div className="sm:col-span-2">
        <Notice state={state} />
      </div>
    </form>
  );
}

export function ResetPasswordForm({ userId, username }: { userId: string; username: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, initial);
  return (
    <form action={action} className="mt-3 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
      <input type="hidden" name="userId" value={userId} />
      <input type="text" name="username" value={username} autoComplete="username" readOnly hidden />
      <Field name="password" label="New password" type="password" autoComplete="new-password" minLength={MIN} />
      <Field name="confirm" label="Again" type="password" autoComplete="new-password" minLength={MIN} />
      <div className="flex items-end">
        <button className={`${btnPrimary} w-full`} disabled={pending}>
          {pending ? "Saving…" : "Set password"}
        </button>
      </div>
      <div className="sm:col-span-3">
        <Notice state={state} />
      </div>
    </form>
  );
}
