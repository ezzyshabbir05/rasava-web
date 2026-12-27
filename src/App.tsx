import { useCallback, useEffect, useMemo, useState } from 'react';
import { Center } from '@astryxdesign/core/Center';
import { LoginPage } from './components/LoginPage.tsx';
import { LogoLoading } from './components/LogoLoading.tsx';
import { AccountSecurityDialog } from './components/AccountSecurityDialog.tsx';
import { CloudShell } from './components/CloudShell.tsx';
import { AdminWorkspace } from './features/admin/AdminWorkspace.tsx';
import { LinkStationPage } from './features/owner/LinkStationPage.tsx';
import { OwnerWorkspace } from './features/owner/OwnerWorkspace.tsx';
import { SetupWizardPage } from './features/owner/SetupWizardPage.tsx';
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
const PENDING_LINK_CODE_KEY = 'rasava_pending_link_code';

function parseLinkCodeFromHash(hash: string): string | null {
  const m = hash.match(/^#\/link(?:\?code=([A-Za-z0-9-]+))?/);
  return m ? (m[1] ?? '') : null;
}

export default function App() {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [route, setRoute] = useState<WebRouteId>('owner-overview');
  const [securityOpen, setSecurityOpen] = useState(false);

  // Admin sidebar counts
  const [adminCounts, setAdminCounts] = useState({ outlets: 0, tenants: 0 });

  // Owner shared outlet state
  const [outlets, setOutlets] = useState<OutletDto[]>([]);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [showAddOutlet, setShowAddOutlet] = useState(false);
  const [showLinkModal, setShowLinkModal] = useState(false);
  const [linkCodeFromUrl, setLinkCodeFromUrl] = useState<string | null>(() => {
    const fromHash = parseLinkCodeFromHash(window.location.hash);
    if (fromHash !== null) {
      try {
        sessionStorage.setItem(PENDING_LINK_CODE_KEY, fromHash);
      } catch {
        // ignore storage errors
      }
      return fromHash;
    }
    try {
      return sessionStorage.getItem(PENDING_LINK_CODE_KEY);
    } catch {
      return null;
    }
  });

  function clearPendingLinkCode() {
    setLinkCodeFromUrl(null);
    try {
      sessionStorage.removeItem(PENDING_LINK_CODE_KEY);
    } catch {
      // ignore storage errors
    }
  }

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
    const onHashChange = () => {
      const fromHash = parseLinkCodeFromHash(window.location.hash);
      if (fromHash !== null) {
        if (!user) {
          try {
            sessionStorage.setItem(PENDING_LINK_CODE_KEY, fromHash);
          } catch {
            // ignore storage errors
          }
          setLinkCodeFromUrl(fromHash);
        } else if (!isPlatformAdminRole(user.role)) {
          setLinkCodeFromUrl(fromHash);
        } else {
          clearPendingLinkCode();
          setRoute(readInitialHashRoute(user.role));
        }
      } else if (user) {
        clearPendingLinkCode();
        setRoute(readInitialHashRoute(user.role));
      }
    };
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
          if (isPlatformAdminRole(res.user.role)) {
            clearPendingLinkCode();
            navigate(readInitialHashRoute(res.user.role));
          } else {
            let pending: string | null = linkCodeFromUrl;
            if (pending === null) {
              try {
                pending = sessionStorage.getItem(PENDING_LINK_CODE_KEY);
              } catch {
                pending = null;
              }
            }
            if (pending !== null) {
              setLinkCodeFromUrl(pending);
              window.location.hash = pending ? `#/link?code=${encodeURIComponent(pending)}` : '#/link';
            } else {
              navigate(readInitialHashRoute(res.user.role));
            }
          }
        }}
      />
    );
  }

  const isAdmin = isPlatformAdminRole(user.role);
  const selectedOutlet = outlets.find((o) => o.id === selectedOutletId) ?? outlets[0] ?? null;

  // First-login restaurant setup wizard (Astryx form-wizard-vertical template).
  // Shown full-screen instead of CloudShell until the owner changes their temporary password
  // and completes initial outlet, billing, and POS staff PIN setup.
  const needsSetup = !isAdmin && (Boolean(user.must_change_password) || user.setup_completed_at === null);
  if (needsSetup) {
    if (!selectedOutlet) {
      return (
        <Center axis="both" height="100%">
          <LogoLoading label="Preparing your restaurant setup..." />
        </Center>
      );
    }
    return (
      <SetupWizardPage
        api={api}
        user={user}
        outlet={selectedOutlet}
        onCompleted={async (updatedUser) => {
          setUser(updatedUser);
          await loadOwnerOutlets();
          navigate('owner-overview');
        }}
        onLogout={() => void handleLogout()}
      />
    );
  }

  // Mobile QR deep-link approval page (`#/link?code=K7M-4PX`)
  if (!isAdmin && linkCodeFromUrl !== null) {
    return (
      <LinkStationPage
        api={api}
        outlets={outlets}
        initialCode={linkCodeFromUrl}
        onApproved={async (oid) => {
          clearPendingLinkCode();
          setSelectedOutletId(oid);
          await loadOwnerOutlets();
          navigate('owner-devices');
        }}
        onCancel={() => {
          clearPendingLinkCode();
          navigate('owner-devices');
        }}
      />
    );
  }

  return (
    <>
      <CloudShell
        user={user}
        route={route}
        onSelectRoute={navigate}
        onOpenSecurity={() => setSecurityOpen(true)}
        onLogout={() => void handleLogout()}
        totalOutletsCount={adminCounts.outlets}
        totalTenantsCount={adminCounts.tenants}
        outlets={outlets}
        selectedOutletId={selectedOutlet?.id ?? null}
        onSelectOutlet={(id) => {
          setSelectedOutletId(id);
          if (!route.startsWith('owner-')) navigate('owner-overview');
        }}
        onAddOutlet={() => setShowAddOutlet(true)}
        onLinkStation={() => {
          navigate('owner-devices');
          setShowLinkModal(true);
        }}
        canLinkStation={Boolean(selectedOutlet?.readiness?.ready_for_pairing)}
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
            showLinkModal={showLinkModal}
            setShowLinkModal={setShowLinkModal}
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
