'use client';

import { ReactNode, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { LogOut, LayoutDashboard, Users, Briefcase, FileText, Settings } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { Button } from '../../components/ui/Button';

export default function DashboardLayout({ children }: { children: ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading && !user) {
      const next = encodeURIComponent(pathname || '/');
      router.replace(`/login?next=${next}`);
    }
  }, [loading, user, router, pathname]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-slate-500">
        Loading…
      </div>
    );
  }
  if (!user) return null;

  async function handleLogout() {
    await logout();
    router.replace('/login');
  }

  const nav = [
    { href: '/', label: 'Dashboard', icon: LayoutDashboard, admin: false },
    { href: '/clients', label: 'Clients', icon: Briefcase, admin: false },
    { href: '/invoices', label: 'Invoices', icon: FileText, admin: false },
    { href: '/users', label: 'Users', icon: Users, admin: true },
    { href: '/settings', label: 'Settings', icon: Settings, admin: true },
  ];

  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 shrink-0 flex-col border-r border-slate-200 bg-white">
        <div className="flex h-14 items-center border-b border-slate-200 px-4 text-sm font-semibold">
          Client Ops
        </div>
        <nav className="flex-1 space-y-0.5 p-2 text-sm">
          {nav
            .filter((n) => !n.admin || user!.role === 'ADMIN')
            .map((n) => {
              const active = pathname === n.href || (n.href !== '/' && pathname?.startsWith(n.href));
              const Icon = n.icon;
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  className={`flex items-center gap-2 rounded-md px-3 py-2 transition ${
                    active ? 'bg-slate-100 text-slate-900' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {n.label}
                </Link>
              );
            })}
        </nav>
        <div className="border-t border-slate-200 p-3">
          <div className="mb-2 px-1 text-xs text-slate-500">
            <div className="truncate font-medium text-slate-700">{user.name}</div>
            <div className="truncate">{user.email}</div>
            <div className="mt-0.5 inline-block rounded bg-slate-100 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-600">
              {user.role}
            </div>
          </div>
          <Button variant="secondary" fullWidth onClick={handleLogout}>
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </Button>
        </div>
      </aside>
      <main className="flex-1 overflow-x-auto p-8">{children}</main>
    </div>
  );
}
