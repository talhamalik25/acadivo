"use client";

import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Palette, Save, RotateCcw, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/lib/auth-context";
import { schoolAdminApi } from "@/lib/schoolAdminApi";
import { PORTAL_THEME_PRESETS, portalThemeVars } from "@/lib/themeColor";

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

export default function AppearanceSettingsPage() {
  const { user, refreshUser } = useAuth();
  const canUpdate = !!user?.permissions?.includes("settings.update");
  const saved = user?.school?.portalThemeColor || null;
  const [color, setColor] = useState<string>(saved || PORTAL_THEME_PRESETS[0].value);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => { if (saved) setColor(saved); }, [saved]);

  const vars = useMemo(() => portalThemeVars(color) || {
    "--acadivo-action": "#d60811",
    "--acadivo-action-hover": "#b9050e",
    "--acadivo-tint": "#fff5f5",
  }, [color]);
  const valid = HEX_RE.test(color);
  const dirty = (saved || "").toLowerCase() !== color.toLowerCase();

  async function save(next: string | null) {
    setBusy(true); setError(""); setNotice("");
    try {
      await schoolAdminApi.updateTheme(next);
      await refreshUser();
      if (next === null) setColor(PORTAL_THEME_PRESETS[0].value);
      setNotice(next === null ? "Portal theme reset to the Acadivo default." : "Portal theme updated.");
      setTimeout(() => setNotice(""), 3000);
    } catch (e: any) {
      setError(e?.message || "Could not save the theme.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6 pb-12 max-w-3xl">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-black text-zinc-950 flex items-center gap-2">
          <Palette className="h-6 w-6 text-school-primary" />
          Appearance
        </h1>
        <p className="text-xs text-zinc-500">
          Choose the accent color used across your school&rsquo;s portal — buttons, links and highlights. This applies to everyone in your school and does not change the public website or sign-in page.
        </p>
      </div>

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs font-semibold text-red-800">{error}</p>}
      {notice && <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 px-4 py-3 rounded-xl text-xs font-medium flex items-center gap-2"><CheckCircle2 className="h-4 w-4" /><span>{notice}</span></div>}

      {!canUpdate && (
        <p className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-xs font-semibold text-amber-800">
          You can view the current theme but need the settings update permission to change it.
        </p>
      )}
      <section className={`bg-white border border-zinc-200 p-6 rounded-2xl shadow-xs space-y-5 ${!canUpdate ? "opacity-60 pointer-events-none" : ""}`}>
        <h2 className="text-sm font-bold text-zinc-950">Portal color theme</h2>

        <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
          {PORTAL_THEME_PRESETS.map((preset) => (
            <button
              key={preset.value}
              type="button"
              title={preset.name}
              aria-label={preset.name}
              onClick={() => setColor(preset.value)}
              className={`h-12 rounded-xl border-2 transition ${color.toLowerCase() === preset.value ? "border-zinc-900 scale-105" : "border-zinc-200 hover:border-zinc-400"}`}
              style={{ backgroundColor: preset.value }}
            />
          ))}
        </div>

        <div className="flex flex-wrap items-end gap-4">
          <label className="text-xs font-bold text-zinc-700 uppercase">
            Custom color
            <div className="mt-1 flex items-center gap-2">
              <input
                type="color"
                value={valid ? color : "#d60811"}
                onChange={(e) => setColor(e.target.value)}
                className="h-10 w-14 cursor-pointer rounded-lg border border-zinc-300 bg-white p-1"
                aria-label="Pick a custom theme color"
              />
              <input
                type="text"
                value={color}
                onChange={(e) => setColor(e.target.value)}
                placeholder="#1e3a8a"
                maxLength={7}
                className={`w-28 rounded-lg border px-3 py-2 font-mono text-sm ${valid ? "border-zinc-300" : "border-red-400"}`}
                aria-label="Theme color hex value"
              />
            </div>
          </label>
          {!valid && <p className="text-xs text-red-600">Use a hex value like #1e3a8a.</p>}
        </div>

        <div>
          <p className="text-xs font-bold text-zinc-700 uppercase mb-2">Preview</p>
          <div
            className="rounded-xl border border-zinc-200 bg-[#f7f7f5] p-4 flex flex-wrap items-center gap-3"
            style={vars as CSSProperties}
          >
            <span
              className="rounded-lg px-4 py-2 text-sm font-semibold text-white"
              style={{ backgroundColor: vars["--acadivo-action"] }}
            >
              Primary button
            </span>
            <span className="text-sm font-medium" style={{ color: vars["--acadivo-action"] }}>
              Themed link text
            </span>
            <span className="rounded-lg px-3 py-1 text-xs font-semibold" style={{ backgroundColor: vars["--acadivo-tint"], color: vars["--acadivo-action-hover"] }}>
              Badge
            </span>
          </div>
        </div>

        <div className="flex flex-wrap justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={() => save(null)}
            disabled={busy || !saved}
            className="px-4 py-2.5 rounded-xl border border-zinc-300 text-xs font-bold text-zinc-700 hover:bg-zinc-50 disabled:opacity-50 flex items-center gap-2"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset to Acadivo default
          </button>
          <button
            type="button"
            onClick={() => save(color)}
            disabled={busy || !valid || !dirty}
            className="px-5 py-2.5 bg-school-primary hover:bg-school-primary-hover text-white font-bold rounded-xl text-xs disabled:opacity-50 flex items-center gap-2"
          >
            <Save className="w-3.5 h-3.5" />
            <span>{busy ? "Saving…" : "Save theme"}</span>
          </button>
        </div>
      </section>
    </div>
  );
}
