"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ShieldCheck, Lock, User, Building2, ArrowRight, Eye, EyeOff, Loader2 } from "lucide-react";
import PublicLogo from "@/components/PublicLogo";
import LoginDashboardMockup from "@/components/LoginDashboardMockup";
import { useAuth } from "@/lib/auth-context";
import { API_BASE } from "@/lib/api";

export default function LoginPage() {
  const router = useRouter();
  const { setUser } = useAuth();
  const [schoolSlug, setSchoolSlug] = useState<string | null>(null);
  const [schoolDomain, setSchoolDomain] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [loginMessage, setLoginMessage] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setSchoolSlug(new URLSearchParams(window.location.search).get("schoolSlug"));
    const reason = new URLSearchParams(window.location.search).get("reason");
    const messages: Record<string, string> = {
      session: "Please sign in to access that portal.",
      expired: "Your session expired. Please sign in again.",
      pending: "Your school is still awaiting approval. You will receive an email once approval is complete.",
      portal: "A portal is not currently configured for your role. Please contact your school administrator.",
    };
    if (reason && messages[reason]) {
      setLoginMessage(messages[reason]);
      setFeedbackIsError(true);
    }
  }, []);

  const attemptLogin = async (emailValue: string, passwordValue: string, slugValue: string | null, domainValue: string) => {
    setIsSubmitting(true);
    setLoginMessage(null);
    setFeedbackIsError(false);

    try {
      const { authApi } = await import("@/lib/api");
      const response = await authApi.login({
        email: emailValue,
        password: passwordValue,
        ...(slugValue ? { schoolSlug: slugValue } : domainValue ? { schoolCode: domainValue } : {}),
      });
      setUser((await authApi.getMe()).data);
      const destinations: Record<string, string> = {
        SUPER_ADMIN: "/super-admin",
        SCHOOL_ADMIN: "/school-admin",
        TEACHER: "/teacher",
        FINANCE: "/finance",
        EXAM_STAFF: "/exam-staff",
        RECEPTIONIST: "/receptionist",
        PARENT: "/parent",
      };
      const scopedPortal: Record<string, string> = { PARENT: "parent", SCHOOL_ADMIN: "admin", TEACHER: "teacher", FINANCE: "finance", RECEPTIONIST: "staff", EXAM_STAFF: "exam-staff" };
      const destination = schoolSlug && scopedPortal[response.data.user.userType]
        ? `/${schoolSlug}/${scopedPortal[response.data.user.userType]}`
        : destinations[response.data.user.userType];
      const returnTo = new URLSearchParams(window.location.search).get("next");
      let paymentReturn: string | null = null;
      if (returnTo && response.data.user.userType === "SCHOOL_ADMIN") {
        try { const target = new URL(returnTo, window.location.origin); if (target.origin === window.location.origin && target.pathname === "/payment") paymentReturn = target.pathname+target.search; } catch { /* Use the normal role portal. */ }
      }
      if (paymentReturn || destination) router.replace(paymentReturn || destination);
      else {
        setFeedbackIsError(true);
        setLoginMessage("A portal is not currently configured for your role. Please contact your school administrator.");
      }
    } catch (err: any) {
      const status = Number(err?.status ?? -1);
      const rawMessage = String(err?.message || "");
      let friendly = "Something went wrong. Please try again.";
      if (status === 401) {
        friendly = "Incorrect email or password. Please check and try again.";
      } else if (status === 403 && /inactive|deactivated/i.test(rawMessage)) {
        friendly = "Your account is inactive. Please contact your school administrator.";
      } else if (status === 403 && rawMessage) {
        friendly = rawMessage;
      } else if (status === 429) {
        friendly = "Too many attempts. Please wait a few minutes and try again.";
      } else if (status === 0 || status >= 500 || /Cannot connect to the school service|Failed to fetch|NetworkError/i.test(rawMessage)) {
        const triedUrl = typeof err?.url === "string" ? err.url : `${API_BASE}/auth/login`;
        const devHint = process.env.NODE_ENV === "development" ? ` (Dev hint: tried ${triedUrl})` : "";
        friendly = `We couldn't reach the server. Please check your internet connection and try again.${devHint}`;
      }
      setFeedbackIsError(true);
      setLoginMessage(friendly);
      setPassword("");
      setTimeout(() => passwordInputRef.current?.focus(), 0);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void attemptLogin(email, password, schoolSlug, schoolDomain);
  };

  const field = "w-full rounded-lg border border-zinc-300 bg-white py-3 pl-10 pr-4 text-sm outline-none focus:border-brand-600 focus:ring-2 focus:ring-red-100";
  return <div className="m-login ac-login-page">
    <div className="m-login-grid">
      <aside className="m-login-visual">
        <div className="m-login-brand"><Link href="/" aria-label="Acadivo home"><PublicLogo className="w-40"/></Link><span><span className="ac-login-status-dot"/>Your school workspace</span></div>
        <div className="m-login-story"><p className="m-eyebrow">ONE SCHOOL. CONNECTED.</p><h2>Less administration.<br/><em>More possibility.</em></h2><p>A focused workspace for the people who keep your school moving. Pick up right where you left off.</p></div>
        <div className="ac-login-preview"><div className="ac-login-preview-label"><span>INSIDE ACADIVO</span><span>School administration</span></div><LoginDashboardMockup/></div>
        <div className="ac-login-modules"><span>Student records</span><span>Attendance</span><span>Fees & examinations</span></div>
        <div className="m-login-trust"><ShieldCheck size={18}/><p>The right access for every role.<span>Your school’s permissions determine the records you can view.</span></p></div>
      </aside>
      <div className="m-login-form"><div className="ac-login-form-heading"><span className="ac-login-lock"><Lock size={20}/></span><span>YOUR SCHOOL PORTAL</span></div><p className="m-eyebrow">WELCOME BACK</p><h1 className="text-2xl font-semibold tracking-tight">{schoolSlug ? "School portal sign in" : "Your school day starts here."}</h1><p className="mt-3 text-sm leading-6 text-zinc-600">{schoolSlug ? `Use your school account for ${schoolSlug.replace(/-/g, " ")}.` : "For school staff, teachers and parents. Use the account your school gave you."}</p>
        <form onSubmit={handleSubmit} className="mt-8 space-y-5">
          {!schoolSlug && <div><label htmlFor="school-code" className="block text-sm font-medium">School code <span className="font-normal text-zinc-500">(optional)</span></label><div className="relative mt-2"><Building2 size={17} className="absolute left-3 top-3.5 text-zinc-400"/><input id="school-code" autoComplete="organization" type="text" value={schoolDomain} onChange={event=>{setSchoolDomain(event.target.value);if(loginMessage){setLoginMessage(null);setFeedbackIsError(false);}}} placeholder="e.g. greenfield" className={field} aria-describedby="school-code-hint"/></div><p id="school-code-hint" className="mt-1.5 text-xs leading-5 text-zinc-500">Only needed if your school uses its own portal address — most people can leave this empty.</p></div>}
          <div><label htmlFor="login-email" className="block text-sm font-medium">Account email</label><div className="relative mt-2"><User size={17} className="absolute left-3 top-3.5 text-zinc-400"/><input id="login-email" type="email" autoComplete="username" required value={email} onChange={event=>{setEmail(event.target.value);if(loginMessage){setLoginMessage(null);setFeedbackIsError(false);}}} placeholder="you@school.edu" className={field} aria-invalid={!!(loginMessage && feedbackIsError)} aria-describedby={loginMessage ? "login-feedback" : undefined}/></div></div>
          <div><label htmlFor="login-password" className="block text-sm font-medium">Password</label><div className="relative mt-2"><Lock size={17} className="absolute left-3 top-3.5 text-zinc-400"/><input ref={passwordInputRef} id="login-password" type={showPassword ? "text" : "password"} autoComplete="current-password" required value={password} onChange={event=>{setPassword(event.target.value);if(loginMessage){setLoginMessage(null);setFeedbackIsError(false);}}} placeholder="Enter your password" className={field+" pr-12"} aria-invalid={!!(loginMessage && feedbackIsError)} aria-describedby={loginMessage ? "login-feedback" : undefined}/><button type="button" aria-label={showPassword ? "Hide password" : "Show password"} aria-pressed={showPassword} onClick={()=>setShowPassword(!showPassword)} className="absolute right-2 top-1.5 rounded-md p-2 text-zinc-500 hover:bg-zinc-100">{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></div></div>
          {loginMessage && <div id="login-feedback" role="alert" aria-live="assertive" className={`flex items-start gap-2.5 rounded-lg border p-3 text-sm leading-6 ${feedbackIsError ? "border-red-200 bg-red-50 text-red-800" : "border-emerald-200 bg-emerald-50 text-emerald-800"}`}>{feedbackIsError && <AlertCircle size={17} className="mt-0.5 shrink-0 text-red-600" aria-hidden="true"/>}<span>{loginMessage}</span></div>}
          <button type="submit" disabled={isSubmitting} className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-5 py-3 text-sm font-semibold text-white transition-colors hover:bg-brand-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500/30 disabled:cursor-wait disabled:opacity-60 motion-reduce:transition-none">{isSubmitting && <Loader2 size={17} className="animate-spin motion-reduce:animate-none" aria-hidden="true"/>}{isSubmitting ? "Signing in…" : "Sign in"}{!isSubmitting && <ArrowRight size={17}/>}</button>
        </form><Link href="/forgot-password" className="ac-login-forgot mt-4 inline-block text-sm text-brand-600">Forgot password?</Link><p className="mt-5 text-xs leading-6 text-zinc-500">Need help accessing your account? Contact your school administrator or <Link href="/contact" className="font-medium text-brand-600 underline">AKTech support</Link>.</p><div className="ac-login-new mt-7 border-t border-zinc-200 pt-6"><p className="text-sm text-zinc-600">New to Acadivo?</p><Link href="/free-trial" className="mt-2 inline-flex items-center gap-2 text-sm font-semibold text-brand-600">Start your 14-day free trial <ArrowRight size={15}/></Link></div>
      </div>
    </div>
  </div>;
}

