"use client";

export function PrintTriggerButton() {
  return (
    <button
      type="button"
      lang="en"
      onClick={() => window.print()}
      className="min-h-[38px] rounded-md bg-slate-900 px-4 py-1.5 text-helper font-semibold text-white hover:bg-slate-800"
    >
      Print Paper
    </button>
  );
}

