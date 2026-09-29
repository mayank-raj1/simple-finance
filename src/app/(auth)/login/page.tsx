"use client";

import { useEffect } from "react";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { isBenignPopupAuthError } from "@/lib/firebase/auth";
import { isDemoMode } from "@/lib/demo/config";
import { DemoWelcome } from "@/components/demo/DemoWelcome";

export default function LoginPage() {
  const { user, userProfile, loading, signIn } = useAuth();
  const router = useRouter();
  const [signingIn, setSigningIn] = useState(false);

  useEffect(() => {
    console.log("LoginPage: Checking auth", { loading, user: !!user });
    if (!loading && user && userProfile) {
      const destination = userProfile?.onboardedAt ? "/" : "/onboarding";
      console.log("LoginPage: Redirecting to", destination);
      router.push(destination);
    }
  }, [user, userProfile, loading, router]);

  const handleSignIn = async () => {
    if (signingIn) {
      return;
    }

    setSigningIn(true);
    try {
      await signIn();
    } catch (error) {
      if (!isBenignPopupAuthError(error)) {
        console.error("Failed to sign in:", error);
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (user && !userProfile) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-surface">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  if (user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-surface">
        <h1 className="text-2xl font-bold text-success">Already Logged In (Debug)</h1>
        <p>You are authenticated as {user.email}.</p>
        <Button onClick={() => router.push('/')}>
          Go to Dashboard
        </Button>
      </div>
    );
  }

  if (isDemoMode) {
    return <DemoWelcome onStart={signIn} />;
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-surface p-4">
      <Card className="w-full max-w-md">
        <CardHeader className="text-center">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.04] text-[color:var(--dashboard-accent)]">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-6 w-6 text-primary"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
              <path d="M12 18V6" />
            </svg>
          </div>
          <CardTitle className="dashboard-display text-4xl font-normal">Simple Finance</CardTitle>
          <CardDescription>
            Track your finances with ease. Sign in to get started.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Button
            onClick={handleSignIn}
            className="w-full"
            disabled={signingIn}
            size="lg"
          >
            <svg
              className="mr-2 h-5 w-5"
              viewBox="0 0 24 24"
              fill="currentColor"
            >
              <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
              <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
            </svg>
            {signingIn ? "Opening Google..." : "Continue with Google"}
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
