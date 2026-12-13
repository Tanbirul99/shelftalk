import type { Metadata } from "next";
import Link from "next/link";
import { isDemoMode } from "@/server/demo-mode";
import { DemoEntry } from "./demo-entry";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Log in" };

export default function LoginPage() {
  const demo = isDemoMode();
  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {demo ? "See it as the store owner" : "Welcome back"}
        </h1>
        <p className="text-sm text-muted-foreground">
          {demo
            ? "Explore the dashboard of a fictional grocery store."
            : "Log in to manage your store assistant."}
        </p>
      </div>
      {demo ? (
        <DemoEntry />
      ) : (
        <>
          <LoginForm />
          <p className="text-center text-sm text-muted-foreground">
            New here?{" "}
            <Link
              href="/register"
              className="font-medium text-link underline-offset-4 hover:underline"
            >
              Create an account
            </Link>
          </p>
        </>
      )}
    </div>
  );
}
