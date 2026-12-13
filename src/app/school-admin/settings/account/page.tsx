"use client";

import AccountSecurity from "@/components/AccountSecurity";

export default function AccountSettingsPage() {
  return (
    <div className="space-y-6 pb-12 max-w-5xl">
      <div className="border-b border-zinc-200 pb-4">
        <h1 className="text-2xl font-black text-zinc-950">My account</h1>
        <p className="text-xs text-zinc-500">Manage your own password and sign-in email. These settings apply only to your account.</p>
      </div>
      <AccountSecurity />
    </div>
  );
}
