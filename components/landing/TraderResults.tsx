import { LineChart, Target, Users, type LucideIcon } from "lucide-react";

const RESULTS: { icon: LucideIcon; value: string; label: string }[] = [
  { icon: Users, value: "16,650+", label: "Active traders" },
  { icon: Target, value: "99%", label: "Success rate" },
  { icon: LineChart, value: "235.99M+", label: "Total volume" },
];

export function TraderResults() {
  return (
    <section id="results" className="mx-auto max-w-7xl px-3 py-12 sm:px-6 sm:py-20 lg:px-8">
      <div className="max-w-2xl">
        <p className="text-[11px] font-medium uppercase tracking-[0.18em] text-base-content/40">
          Success stories
        </p>
        <h2 className="mt-2 text-2xl font-semibold tracking-tight text-balance-tight sm:text-3xl">
          Trader results
        </h2>
        <p className="mt-3 text-sm leading-relaxed text-base-content/55">
          Active traders and volume moved through multi-chain trading automation.
        </p>
      </div>

      <div className="mt-8 overflow-hidden rounded-2xl border border-base-300 bg-base-200/50">
        <div className="grid divide-y divide-base-300 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
          {RESULTS.map(({ icon: Icon, value, label }) => (
            <div key={label} className="flex items-center gap-4 p-5 sm:p-6">
              <Icon className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.8} />
              <div>
                <div className="text-2xl font-semibold tabular-nums tracking-tight sm:text-3xl">
                  {value}
                </div>
                <div className="mt-1 text-[10px] uppercase tracking-[0.14em] text-base-content/35">
                  {label}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
