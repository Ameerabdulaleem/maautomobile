export const inputCls =
  "w-full rounded-xl border border-black/10 bg-white px-3 py-2 text-[15px] text-ink shadow-sm outline-none transition placeholder:text-ink/35 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20";
export const labelCls = "mb-1 block text-xs font-semibold uppercase tracking-wide text-ink/55";
export const cardCls = "rounded-2xl border border-black/5 bg-white p-4 shadow-sm sm:p-5";
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-50";
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border border-black/10 bg-white px-4 py-2.5 text-sm font-semibold text-ink transition hover:bg-black/5 disabled:cursor-not-allowed disabled:opacity-50";

export function Notice({ state }: { state: { error?: string; ok?: string } }) {
  if (state.error)
    return (
      <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
        {state.error}
      </p>
    );
  if (state.ok)
    return (
      <p role="status" className="rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">
        {state.ok}
      </p>
    );
  return null;
}
