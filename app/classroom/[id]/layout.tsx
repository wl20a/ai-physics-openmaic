import type { ReactNode } from 'react';
import { requirePhysicsAccount } from '@/lib/server/identity/host/physics-accounts';

export default async function ClassroomLayout({ children }: { children: ReactNode }) {
  await requirePhysicsAccount();
  return children;
}
