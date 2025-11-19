import Link from "next/link";
import { useRouter } from "next/router";
import { UserButton, useClerk } from "@clerk/nextjs";
import {
  LayoutDashboard,
  FilePlus2,
  History,
  UserCog,
  LogOut,
} from "lucide-react";

export default function Sidebar() {
  const router = useRouter();
  const { openUserProfile, signOut } = useClerk();
  const path = router.pathname;

  const isActive = (route: string) =>
    path === route ? "bg-blue-600 text-white shadow-lg" : "text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700";

  return (
    <div className="h-screen w-64 fixed left-0 top-0 bg-white dark:bg-gray-900 border-r border-gray-200 dark:border-gray-700 px-6 py-8 flex flex-col">

      {/* App Name */}
      <h1 className="text-3xl font-bold text-gray-900 dark:text-gray-100 mb-10">
        MediNotes <span className="text-blue-600">Pro</span>
      </h1>

      {/* Navigation */}
      <nav className="flex flex-col gap-3 flex-1">

        <Link href="/" className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${isActive("/")}`}>
          <LayoutDashboard size={20} />
          Dashboard
        </Link>

        <Link href="/product" className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${isActive("/product")}`}>
          <FilePlus2 size={20} />
          New Summary
        </Link>

        <Link href="/visits" className={`flex items-center gap-3 px-4 py-3 rounded-xl font-medium transition ${isActive("/visits")}`}>
          <History size={20} />
          Visit History
        </Link>

        <button
          onClick={() => openUserProfile()}
          className="flex items-center gap-3 px-4 py-3 rounded-xl font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-200 dark:hover:bg-gray-700 transition"
        >
          <UserCog size={20} />
          Account
        </button>
      </nav>

      {/* Bottom Section */}
      <div className="flex flex-col gap-4 mt-auto">

        {/* User avatar */}
        <div className="flex items-center justify-between px-3">
          <span className="text-gray-600 dark:text-gray-300 text-sm">Profile</span>
          <UserButton afterSignOutUrl="/" />
        </div>

        {/* Logout */}
        <button
          onClick={() => signOut(() => router.push("/"))}
          className="flex items-center gap-3 px-4 py-2 text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-xl font-medium transition"
        >
          <LogOut size={18} />
          Logout
        </button>
      </div>
    </div>
  );
}
