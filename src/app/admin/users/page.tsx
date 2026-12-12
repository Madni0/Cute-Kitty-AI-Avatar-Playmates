import type { Metadata } from 'next';
import { Card, CardContent } from '@/components/ui';

export const metadata: Metadata = {
  title: 'User Management',
};

/* ------------------------------------------------------------------ */
/*  SVG Icons                                                          */
/* ------------------------------------------------------------------ */

function UsersIcon({ className }: { className?: string }) {
  return (
    <svg className={className} width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
      <circle cx="9" cy="7" r="4" />
      <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
      <path d="M16 3.13a4 4 0 0 1 0 7.75" />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/*  Example Data for Preview Table                                     */
/* ------------------------------------------------------------------ */

const exampleRows = [
  {
    name: 'Jane Doe',
    email: 'jane@example.com',
    role: 'User',
    plan: 'Premium',
    joined: '2025-01-15',
    status: 'Active',
  },
  {
    name: 'John Smith',
    email: 'john@example.com',
    role: 'Admin',
    plan: 'Ultimate',
    joined: '2025-01-10',
    status: 'Active',
  },
];

/* ------------------------------------------------------------------ */
/*  Page                                                               */
/* ------------------------------------------------------------------ */

export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-3xl font-bold text-text-primary">
          User Management
        </h1>
        <p className="mt-1 text-text-muted">
          View and manage platform users, roles, and account details.
        </p>
      </div>

      {/* Empty state */}
      <Card>
        <CardContent className="flex flex-col items-center justify-center py-14 text-center">
          <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-hover">
            <UsersIcon className="text-text-muted" />
          </div>
          <h3 className="mb-1 text-base font-semibold text-text-primary">
            No users registered yet
          </h3>
          <p className="max-w-sm text-sm text-text-muted">
            Users will appear here once registration is enabled and people begin creating accounts on the platform.
          </p>
        </CardContent>
      </Card>

      {/* Example table preview */}
      <div>
        <div className="mb-3 flex items-center gap-2">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="text-text-muted" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <p className="text-sm text-text-muted">
            Preview of the user management table layout
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-border-subtle bg-surface opacity-60">
          {/* Table header */}
          <div className="border-b border-border-subtle bg-surface-hover/50 px-6 py-3">
            <div className="grid grid-cols-[1.5fr_1.5fr_80px_90px_100px_80px] gap-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">User</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Email</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Role</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Plan</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Joined</span>
              <span className="text-xs font-semibold uppercase tracking-wider text-text-muted">Status</span>
            </div>
          </div>

          {/* Example rows */}
          <div className="divide-y divide-border-subtle">
            {exampleRows.map((row) => (
              <div key={row.email} className="px-6 py-3.5">
                <div className="grid grid-cols-[1.5fr_1.5fr_80px_90px_100px_80px] items-center gap-4">
                  <div className="flex items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-surface-hover text-xs font-semibold text-text-muted">
                      {row.name[0]}
                    </div>
                    <div>
                      <p className="text-sm text-text-secondary">{row.name}</p>
                      <p className="text-[10px] italic text-text-muted">(Example)</p>
                    </div>
                  </div>
                  <span className="truncate text-sm text-text-secondary">{row.email}</span>
                  <span className="text-sm text-text-secondary">{row.role}</span>
                  <span className="text-sm text-text-secondary">{row.plan}</span>
                  <span className="text-sm text-text-secondary">{row.joined}</span>
                  <span className="inline-flex items-center gap-1.5 text-sm text-text-secondary">
                    <span className="h-1.5 w-1.5 rounded-full bg-success/50" />
                    {row.status}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
