"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { LoginForm } from "@/components/auth/LoginForm";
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
  const [sessionNotice, setSessionNotice] = useState<string | null>(null);
  const [loginMessage, setLoginMessage] = useState<string | null>(null);
  const [feedbackIsError, setFeedbackIsError] = useState(false);
  const [shakeKey, setShakeKey] = useState(0);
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
      if (reason === "session" || reason === "expired") {
        setSessionNotice(messages[reason]);
      } else {
        setLoginMessage(messages[reason]);
        setFeedbackIsError(true);
      }
    }
  }, []);

  useEffect(() => {
    const onFeedback = (event: Event) => {
      const detail = (event as CustomEvent<{ type?: string; message?: string }>).detail;
      if (detail?.message && /session has ended|session expired|sign in again/i.test(detail.message)) {
        setSessionNotice(detail.message);
      }
    };
    window.addEventListener("acadivo:feedback", onFeedback);
    return () => window.removeEventListener("acadivo:feedback", onFeedback);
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
        setShakeKey((k) => k + 1);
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
      setShakeKey((k) => k + 1);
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

  const clearFeedback = () => {
    if (loginMessage) {
      setLoginMessage(null);
      setFeedbackIsError(false);
    }
  };

  return (
    <AuthLayout schoolSlug={schoolSlug}>
      <LoginForm
        schoolSlug={schoolSlug}
        schoolCode={schoolDomain}
        onSchoolCodeChange={(value) => {
          setSchoolDomain(value);
          clearFeedback();
        }}
        onClearSchoolSlug={() => setSchoolSlug(null)}
        email={email}
        onEmailChange={(value) => {
          setEmail(value);
          clearFeedback();
        }}
        password={password}
        onPasswordChange={(value) => {
          setPassword(value);
          clearFeedback();
        }}
        showPassword={showPassword}
        onToggleShowPassword={() => setShowPassword((prev) => !prev)}
        isSubmitting={isSubmitting}
        sessionNotice={sessionNotice}
        onDismissSessionNotice={() => setSessionNotice(null)}
        loginMessage={loginMessage}
        feedbackIsError={feedbackIsError}
        shakeKey={shakeKey}
        passwordInputRef={passwordInputRef}
        onSubmit={handleSubmit}
      />
    </AuthLayout>
  );
}
