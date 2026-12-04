import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Sidebar } from "@/components/layout/Sidebar";
import { ProtectedRoute } from "@/components/auth/ProtectedRoute";
import { GamesHub } from "@/components/games/GamesHub";
import { getCurrentUser } from "@/lib/server-auth";

export const metadata: Metadata = {
  title: "Games",
  description: "Chess and Crosscut — the community arcade.",
};

export default async function GamesPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/auth/login");

  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-black text-white">
        <div className="mx-auto flex max-w-[1500px]">
          <Sidebar />

          <main className="ml-20 min-h-screen flex-1 border-x border-border xl:ml-64">
            <GamesHub />
          </main>
        </div>
      </div>
    </ProtectedRoute>
  );
}
