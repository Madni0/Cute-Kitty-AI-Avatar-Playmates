import { redirect } from 'next/navigation';

// Settings were split into Profile, Personalization, Notifications and Privacy (Phase 09).
export default function SettingsPage() {
  redirect('/dashboard/profile');
}
