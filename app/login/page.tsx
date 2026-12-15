import { notFound, redirect } from 'next/navigation';
import { PhysicsAccountForm } from '@/components/physics-account/account-form';
import {
  isPhysicsFirstSetup,
  physicsAccount,
  physicsAccountsEnabled,
} from '@/lib/server/identity/host/physics-accounts';

export const dynamic = 'force-dynamic';

export default async function AccountPage() {
  if (!physicsAccountsEnabled()) notFound();
  if (await physicsAccount()) redirect('/');
  return <PhysicsAccountForm register={false} firstSetup={await isPhysicsFirstSetup()} />;
}
