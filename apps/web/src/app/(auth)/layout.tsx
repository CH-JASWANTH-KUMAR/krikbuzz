import type { ReactNode } from "react";
import Link from "next/link";
import { KrikbuzzBrand } from "@/components/navigation/krikbuzz-brand";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-background px-4 py-10">
      <Link
        href="/"
        className="mb-7 flex items-center rounded-sm focus-visible:ring-2 focus-visible:ring-ring"
      >
        <KrikbuzzBrand size="md" />
      </Link>
      {children}
    </main>
  );
}
