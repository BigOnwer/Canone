import type { Metadata } from "next";

export const metadata: Metadata = {
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth-root min-h-screen bg-[#f5f3ef] blueprint-grid-fine flex items-center justify-center p-4">
      {children}
    </div>
  );
}
