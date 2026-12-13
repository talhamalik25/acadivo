/**
 * Neutral product illustration for the sign-in page. Pure Tailwind shapes —
 * intentionally contains no real school names, numbers or branding data.
 * Swap for a real screenshot later by replacing this component's usage.
 */
export default function LoginDashboardMockup() {
  return (
    <div className="flex min-h-[280px] flex-col overflow-hidden rounded bg-[#f4f5f7]" aria-hidden="true">
      <div className="flex items-center gap-3.5 border-b border-[#dfe3e8] bg-[#eceef1] px-3.5 py-2.5">
        <span className="flex gap-[5px]">
          <i className="h-[7px] w-[7px] rounded-full bg-[#c6ccd4]" />
          <i className="h-[7px] w-[7px] rounded-full bg-[#c6ccd4]" />
          <i className="h-[7px] w-[7px] rounded-full bg-[#e0000b]" />
        </span>
        <span className="text-[10px] tracking-[0.02em] text-[#8a919c]">portal.acadivo.app</span>
      </div>
      <div className="flex min-h-0 flex-1">
        <div className="flex w-[52px] flex-col items-center gap-3 border-r border-[#d5d9df] bg-[#e4e7eb] px-0 py-3.5">
          <span className="mb-1.5 h-[22px] w-[22px] rounded-md bg-[#e0000b]" />
          {[0, 1, 2, 3, 4].map((i) => (
            <span
              key={i}
              className={`h-2 rounded ${i === 0 ? "w-[26px] bg-[#e0000b]" : "w-[22px] bg-[#c3c9d1]"}`}
            />
          ))}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-3 p-3.5">
          <div className="grid grid-cols-3 gap-2.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="flex min-w-0 flex-col gap-2 rounded-lg border border-[#e1e4e9] bg-white px-3 py-2.5"
              >
                <span className="h-1.5 w-[70%] rounded bg-[#dfe3e8]" />
                <span
                  className={`h-3 w-[55%] rounded ${i === 0 ? "bg-[#e0000b]" : "bg-[#cfd5dc]"}`}
                />
              </div>
            ))}
          </div>
          <div className="flex flex-1 flex-col gap-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center gap-2.5 rounded-lg border border-[#e1e4e9] bg-white px-3 py-2"
              >
                <span className="h-[26px] w-[26px] shrink-0 rounded-full bg-[#dfe3e8]" />
                <span className="h-1.5 max-w-[110px] flex-1 rounded bg-[#cfd5dc]" />
                <span className="hidden h-1.5 max-w-[90px] flex-1 rounded bg-[#e3e6ea] sm:block" />
                <span className="h-3.5 w-11 shrink-0 rounded-full bg-[#fdeaea]" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
