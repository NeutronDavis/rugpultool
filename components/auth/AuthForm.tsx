"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { AlertCircle, Loader2, Send } from "lucide-react";

const TELEGRAM_URL =
  "https://t.me/Rugpulltooldev?text=i%20want%20to%20get%20access%20to%20use%20your%20tool";

export function AuthForm({ plan }: { plan?: string | null }) {
  const router = useRouter();
  const [mode, setMode] = useState<"signin" | "access">("signin");
  const [username, setUsername] = useState("");
  const [licenseKey, setLicenseKey] = useState("");
  const [referrer, setReferrer] = useState("");
  const [discoverySource, setDiscoverySource] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requested, setRequested] = useState(false);

  // Preserve a plan chosen on the pricing section through sign-in.
  const callbackUrl = plan ? `/checkout?plan=${plan.toLowerCase()}` : "/launch";

  // Clear stale errors when switching between the two forms.
  useEffect(() => {
    setError(null);
    setRequested(false);
  }, [mode]);

  const canSubmit = useMemo(() => {
    if (mode === "signin") {
      return username.trim().length > 0 && licenseKey.trim().length > 0;
    }
    return referrer.trim().length > 0 || discoverySource.trim().length > 0;
  }, [mode, username, licenseKey, referrer, discoverySource]);

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    setLoading(true);

    try {
      if (mode === "access") {
        const res = await fetch("/api/auth/referral", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            referrer: referrer.trim() || undefined,
            discoverySource: discoverySource.trim() || undefined,
          }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error ?? "Could not save your request.");

        setRequested(true);
        // Works on both mobile and desktop: Telegram opens the app or web chat.
        window.location.href = TELEGRAM_URL;
        return;
      }

      const result = await signIn("credentials", {
        username: username.trim().toLowerCase(),
        licenseKey,
        redirect: false,
        callbackUrl,
      });

      if (!result || result.error) {
        throw new Error("Incorrect username or license key.");
      }

      router.push(callbackUrl);
      router.refresh();
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card card-border bg-base-200/50 p-5 sm:p-6 w-full max-w-md mx-auto">
      <div className="tabs tabs-box mb-6 grid grid-cols-2">
        <button
          type="button"
          onClick={() => setMode("signin")}
          className={`tab ${mode === "signin" ? "tab-active" : ""}`}
        >
          Sign in
        </button>
        <button
          type="button"
          onClick={() => setMode("access")}
          className={`tab ${mode === "access" ? "tab-active" : ""}`}
        >
          Request access
        </button>
      </div>

      {mode === "signin" ? (
        <form onSubmit={onSubmit} className="space-y-4">
          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-base-content/60">
              Username
            </span>
            <input
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="your-username"
              autoComplete="username"
              className="input input-bordered w-full bg-base-100 border-base-300 text-sm"
            />
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-base-content/60">
              License key
            </span>
            <input
              type="password"
              required
              value={licenseKey}
              onChange={(e) => setLicenseKey(e.target.value)}
              placeholder="RPT-…"
              autoComplete="current-password"
              className="input input-bordered w-full bg-base-100 border-base-300 text-sm"
            />
          </label>

          {error && (
            <div className="alert alert-error alert-soft py-2 text-xs">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !canSubmit}
            className="btn btn-primary btn-block"
          >
            {loading && <Loader2 className="h-4 w-4 animate-spin" />}
            Sign in
          </button>
        </form>
      ) : (
        <form onSubmit={onSubmit} className="space-y-4">
          <div>
            <h2 className="text-sm font-semibold">Request access</h2>
            <p className="mt-1 text-[12px] leading-relaxed text-base-content/45">
              Accounts are provisioned manually. Tell us how you found the tool, then message us
              on Telegram and we will send your username and license key.
            </p>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-base-content/60">
              Who referred you?
            </span>
            <input
              value={referrer}
              onChange={(e) => setReferrer(e.target.value)}
              placeholder="Referrer name or handle"
              className="input input-bordered w-full bg-base-100 border-base-300 text-sm"
            />
          </label>

          <div className="flex items-center gap-3 text-[10px] uppercase tracking-[0.14em] text-base-content/30">
            <span className="h-px flex-1 bg-base-300" />
            or
            <span className="h-px flex-1 bg-base-300" />
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-medium text-base-content/60">
              Where did you discover Rugpulltool?
            </span>
            <input
              value={discoverySource}
              onChange={(e) => setDiscoverySource(e.target.value)}
              placeholder="Telegram, X, a friend…"
              className="input input-bordered w-full bg-base-100 border-base-300 text-sm"
            />
          </label>

          {error && (
            <div className="alert alert-error alert-soft py-2 text-xs">
              <AlertCircle className="h-3.5 w-3.5" />
              <span>{error}</span>
            </div>
          )}

          {requested && (
            <div className="alert alert-success alert-soft py-2 text-xs">
              <Send className="h-3.5 w-3.5" />
              <span>
                Request saved. If Telegram did not open,{" "}
                <a href={TELEGRAM_URL} className="link link-hover font-medium">
                  message us here
                </a>
                .
              </span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading || !canSubmit}
            className="btn btn-primary btn-block"
          >
            {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            Continue to Telegram
          </button>
        </form>
      )}

      <p className="mt-5 text-center text-[11px] leading-relaxed text-base-content/35">
        By continuing you agree that launching a token is your own responsibility and that
        memecoins can lose all of their value.
      </p>
    </div>
  );
}
