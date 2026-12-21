import { cardCls } from "./ui";

export function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/invoice-logo.png" alt="MA Automobile Ltd" className="mx-auto mb-6 h-auto w-56" />
        <div className={cardCls}>{children}</div>
      </div>
    </main>
  );
}
