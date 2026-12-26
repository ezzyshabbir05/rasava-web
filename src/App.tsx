import { useCallback, useEffect, useMemo, useState } from 'react';
import { Center } from '@astryxdesign/core/Center';
import { LoginPage } from './components/LoginPage.tsx';
import { LogoLoading } from './components/LogoLoading.tsx';
import { AccountSecurityDialog } from './components/AccountSecurityDialog.tsx';
import { CloudShell } from './components/CloudShell.tsx';
import { AdminWorkspace } from './features/admin/AdminWorkspace.tsx';
import { OwnerWorkspace } from './features/owner/OwnerWorkspace.tsx';
import { DEFAULT_API_BASE_URL, RasavaApiClient, type OutletDto, type UserProfile } from './lib/index.ts';
import {
  isPlatformAdminRole,
  readInitialHashRoute,
  syncHashRoute,
  type AdminRouteId,
  type OwnerRouteId,
  type WebRouteId,
} from './lib/navigation.ts';

const API_BASE = import.meta.env.VITE_API_BASE_URL || DEFAULT_API_BASE_URL;

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [route, setRoute] = useState<WebRouteId>('owner-overview');
  const [securityOpen, setSecurityOpen] = useState(false);

  // Admin sidebar counts
  const [adminCounts, setAdminCounts] = useState({ pendingReq: 0, outlets: 0, tenants: 0 });

  // Owner shared outlet state
  const [outlets, setOutlets] = useState<OutletDto[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [activeDevicesCount, setActiveDevicesCount] = useState(0);
  const [showAddOutlet, setShowAddOutlet] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);

  const api = useMemo(
    () =>
      new RasavaApiClient({
        baseUrl: API_BASE,
        onAuthLost: () => {
          setUser(null);
          setOutlets([]);
          setSelectedOutletId(null);
        },
        onSessionSynced: (auth) => {
          setUser(auth.user);
          setRoute(readInitialHashRoute(auth.user.role));
        },
      }),
    [],
  );

  useEffect(() => () => api.dispose(), [api]);

  const loadOwnerOutlets = useCallback(async () => {
    try {
      const list = await api.request<OutletDto[]>('/api/v1/outlets');
      setOutlets(list);
      setSelectedOutletId((prev) => (prev && list.some((o) => o.id === prev) ? prev : list[0]?.id ?? null));
    } catch {
      // handled in workspace
    }
  }, [api]);

  useEffect(() => {
    let active = true;
    (async () => {
      const res = await api.refresh();
      if (active && res) {
        setUser(res.user);
        setRoute(readInitialHashRoute(res.user.role));
      }
      if (active) setBooting(false);
    })();
    return () => {
      active = false;
    };
  }, [api]);

  useEffect(() => {
    if (user && !isPlatformAdminRole(user.role)) {
      void loadOwnerOutlets();
    }
  }, [user, loadOwnerOutlets]);

  useEffect(() => {
    if (!user) return;
    const onHashChange = () => setRoute(readInitialHashRoute(user.role));
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, [user]);

  function navigate(next: WebRouteId) {
    setRoute(next);
    syncHashRoute(next);
  }

  async function handleLogout() {
    try {
      await api.request('/api/v1/auth/logout', { method: 'POST', body: '{}' });
    } catch {
      // ignore
    }
    api.announceLogout();
    setUser(null);
    setOutlets([]);
    setSelectedOutletId(null);
  }

  if (booting) {
    return (
      <Center axis="both" height="100%">
        <LogoLoading label="Loading Rasava Cloud..." />
      </Center>
    );
  }

  if (!user) {
    return (
      <LoginPage
        api={api}
        onAuthenticated={(res) => {
          api.announceLogin(res);
          setUser(res.user);
          navigate(readInitialHashRoute(res.user.role));
        }}
      />
    );
  }

  const isAdmin = isPlatformAdminRole(user.role);
  const selectedOutlet = outlets.find((o) => o.id === selectedOutletId) ?? outlets[0] ?? null;

  return (
    <>
      <CloudShell
        user={user}
        route={route}
        onSelectRoute={navigate}
        onOpenSecurity={() => setSecurityOpen(true)}
        onLogout={() => void handleLogout()}
        pendingReqCount={adminCounts.pendingReq}
        totalOutletsCount={adminCounts.outlets}
        totalTenantsCount={adminCounts.tenants}
        outlets={outlets}
        selectedOutletId={selectedOutlet?.id ?? null}
        onSelectOutlet={(id) => {
          setSelectedOutletId(id);
          if (!route.startsWith('owner-')) navigate('owner-overview');
        }}
        activeDevicesCount={activeDevicesCount}
        onAddOutlet={() => setShowAddOutlet(true)}
        onGenerateSyncCode={() => {
          navigate('owner-devices');
          setShowSyncModal(true);
        }}
        canGenerateSync={Boolean(selectedOutlet?.readiness?.ready_for_sync_code)}
      >
        {isAdmin ? (
          <AdminWorkspace
            api={api}
            route={(route.startsWith('admin-') ? route : 'admin-overview') as AdminRouteId}
            onNavigate={navigate}
            onCountsChange={setAdminCounts}
          />
        ) : (
          <OwnerWorkspace
            api={api}
            route={(route.startsWith('owner-') ? route : 'owner-overview') as OwnerRouteId}
            onNavigate={(next) => navigate(next)}
            outlets={outlets}
            selectedOutlet={selectedOutlet}
            onOutletsReload={loadOwnerOutlets}
            showAddOutlet={showAddOutlet}
            setShowAddOutlet={setShowAddOutlet}
            showSyncModal={showSyncModal}
            setShowSyncModal={setShowSyncModal}
            onActiveDevicesCount={setActiveDevicesCount}
          />
        )}
      </CloudShell>

      <AccountSecurityDialog
        api={api}
        isOpen={securityOpen}
        onOpenChange={setSecurityOpen}
        onSignedOut={() => {
          api.announceLogout();
          setUser(null);
          setOutlets([]);
          setSelectedOutletId(null);
        }}
      />
    </>
  );
}
