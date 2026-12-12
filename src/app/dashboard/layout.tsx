import { redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth';
import { isEmailVerificationEnforced } from '@/services/email';
import DashboardShell from './DashboardShell';

export const dynamic = 'force-dynamic';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // Authoritative check: the middleware only verifies the JWT, this verifies the session row.
  const user = await getCurrentUser();
  if (!user) redirect('/login?redirect=/dashboard');
  return (
    <DashboardShell
      user={{
        displayName: user.displayName,
        email: user.email,
        avatarUrl: user.avatarUrl,
        needsEmailVerification: isEmailVerificationEnforced() && !user.emailVerified,
      }}
    >
      {children}
    </DashboardShell>
  );
}
