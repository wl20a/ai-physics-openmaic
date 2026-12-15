'use client';

import { Info } from 'lucide-react';
import type { ReactNode } from 'react';
import { WorkbenchShellExtensionsProvider } from '@/lib/workbench/shell-extensions';

export function PhysicsAccountProvider({
  username,
  children,
}: {
  username?: string;
  children: ReactNode;
}) {
  async function signOut() {
    try {
      const response = await fetch('/api/physics-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'logout' }),
      });
      if (!response.ok) throw new Error();
      window.location.replace('/login');
    } catch {
      window.alert('暂时无法退出，请稍后重试。');
    }
  }

  return (
    <WorkbenchShellExtensionsProvider
      value={{
        identity: username ? { signedIn: true, name: username, onSignOut: signOut } : undefined,
        accountMenuItems: [
          { id: 'physics-about', label: '关于与开源许可', href: '/about', icon: Info },
        ],
      }}
    >
      {children}
    </WorkbenchShellExtensionsProvider>
  );
}
