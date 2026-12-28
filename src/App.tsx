import { useCallback, useEffect, useMemo, useState } from 'react';
import { Center } from '@astryxdesign/core/Center';
import { LoginPage } from './components/LoginPage.tsx';
import { LogoLoading } from './components/LogoLoading.tsx';
import { AccountSecurityDialog } from './components/AccountSecurityDialog.tsx';
import { CloudShell } from './components/CloudShell.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AdminWorkspace } from './features/admin/AdminWorkspace.tsx';
import { AccountSecuritySetupPage } from './features/owner/AccountSecuritySetupPage.tsx';
import { AddOutletDialog } from './features/owner/AddOutletDialog.tsx';
import { HeadOfficeWorkspace } from './features/owner/HeadOfficeWorkspace.tsx';
import { LinkStationPage } from './features/owner/LinkStationPage.tsx';
import { OutletSetupWizardPage } from './features/owner/OutletSetupWizardPage.tsx';
import { OwnerWorkspace } from './features/owner/OwnerWorkspace.tsx';
import { DEFAULT_API_BASE_URL, RasavaApiClient, type OutletDto, type UserProfile } from './lib/index.ts';
import {
  isHoRoute,
  isPlatformAdminRole,
  readInitialHashRoute,
  syncHashRoute,
  type AdminRouteId,
  type HoRouteId,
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

  // Admin sidebar state (kept for AdminWorkspace callback compatibility)
  const [, setAdminCounts] = useState({ outlets: 0, tenants: 0 });

  // Owner shared outlet state
  const [outlets, setOutlets] = useState<OutletDto[]>([]);
  const [outletsLoaded, setOutletsLoaded] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
  const [setupOutletId, setSetupOutletId] = useState<string | null>(null);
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
          setOutletsLoaded(false);
          setSelectedOutletId(null);
          setSetupOutletId(null);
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
    } finally {
      setOutletsLoaded(true);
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

  const navigate = useCallback((next: WebRouteId) => {
    setRoute(next);
    syncHashRoute(next);
  }, []);

  // Keep single-outlet brands out of Head Office routes
  useEffect(() => {
    if (user && !isPlatformAdminRole(user.role) && outletsLoaded && outlets.length < 2 && isHoRoute(route)) {
      navigate('owner-overview');
    }
  }, [user, outletsLoaded, outlets.length, route, navigate]);

  async function handleLogout() {
    try {
      await api.request('/api/v1/auth/logout', { method: 'POST', body: '{}' });
    } catch {
      // ignore
    }
    api.announceLogout();
    setUser(null);
    setOutlets([]);
    setOutletsLoaded(false);
    setSelectedOutletId(null);
    setSetupOutletId(null);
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

  // 1) Mandatory account security gate (only password, full name, phone — no outlet coupling)
  if (!isAdmin && user.must_change_password) {
    return (
      <AccountSecuritySetupPage
        api={api}
        user={user}
        onCompleted={(updatedUser) => {
          setUser(updatedUser);
          void loadOwnerOutlets();
        }}
        onLogout={() => void handleLogout()}
      />
    );
  }

  // Wait briefly for outlets to load so single-outlet onboarding doesn't flash the shell
  if (!isAdmin && !outletsLoaded) {
    return (
      <Center axis="both" height="100%">
        <LogoLoading label="Loading your outlets..." />
      </Center>
    );
  }

  // 2) Deep-link pairing approval page (`#/link?code=K7M-4PX`)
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

  // 3) Per-outlet setup wizard (explicitly launched OR auto-shown for a brand's first unconfigured outlet)
  const firstOutletNeedsSetup = !isAdmin && outlets.length === 1 && !outlets[0].setup_completed_at;
  const activeSetupOutletId = setupOutletId ?? (firstOutletNeedsSetup ? outlets[0].id : null);
  const activeSetupOutlet = activeSetupOutletId
    ? outlets.find((o) => o.id === activeSetupOutletId) ?? null
    : null;

  if (!isAdmin && activeSetupOutlet) {
    return (
      <OutletSetupWizardPage
        api={api}
        outlet={activeSetupOutlet}
        otherOutlets={outlets.filter((o) => o.id !== activeSetupOutlet.id)}
        onCompleted={async (updated) => {
          setSetupOutletId(null);
          setSelectedOutletId(updated.id);
          await loadOwnerOutlets();
          navigate('owner-overview');
        }}
        onCancel={
          firstOutletNeedsSetup
            ? undefined
            : () => {
                setSetupOutletId(null);
              }
        }
      />
    );
  }

  const inHeadOffice = !isAdmin && outlets.length >= 2 && isHoRoute(route);

  return (
    <>
      <CloudShell
        user={user}
        route={route}
        onSelectRoute={navigate}
        onOpenSecurity={() => setSecurityOpen(true)}
        onLogout={() => void handleLogout()}
        outlets={outlets}
        selectedOutletId={selectedOutlet?.id ?? null}
        onSelectOutlet={(id) => {
          setSelectedOutletId(id);
          if (!route.startsWith('owner-')) navigate('owner-overview');
        }}
        onSelectHeadOffice={() => navigate('ho-overview')}
        onAddOutlet={() => setShowAddOutlet(true)}
        onLinkStation={() => {
          navigate('owner-devices');
          setShowLinkModal(true);
        }}
        canLinkStation={Boolean(selectedOutlet?.readiness?.ready_for_pairing)}
      >
        <ErrorBoundary scope="section" resetKey={route}>
        {isAdmin ? (
          <AdminWorkspace
            api={api}
            route={(route.startsWith('admin-') ? route : 'admin-overview') as AdminRouteId}
            onNavigate={navigate}
            onCountsChange={setAdminCounts}
          />
        ) : inHeadOffice ? (
          <HeadOfficeWorkspace
            api={api}
            route={route as HoRouteId}
            outlets={outlets}
            onOpenOutlet={(oid) => {
              setSelectedOutletId(oid);
              navigate('owner-overview');
            }}
            onFinishOutletSetup={(oid) => {
              setSelectedOutletId(oid);
              setSetupOutletId(oid);
            }}
            onAddOutlet={() => setShowAddOutlet(true)}
            onNavigate={(next) => navigate(next)}
          />
        ) : (
          <OwnerWorkspace
            api={api}
            route={(route.startsWith('owner-') ? route : 'owner-overview') as OwnerRouteId}
            onNavigate={(next) => navigate(next)}
            outlets={outlets}
            selectedOutlet={selectedOutlet}
            onOutletsReload={loadOwnerOutlets}
            onOpenAddOutlet={() => setShowAddOutlet(true)}
            onStartOutletSetup={(oid) => {
              setSelectedOutletId(oid);
              setSetupOutletId(oid);
            }}
            showLinkModal={showLinkModal}
            setShowLinkModal={setShowLinkModal}
          />
        )}
        </ErrorBoundary>
      </CloudShell>

      {!isAdmin && (
        <AddOutletDialog
          api={api}
          isOpen={showAddOutlet}
          onClose={() => setShowAddOutlet(false)}
          existingOutlets={outlets}
          onCreated={async (created) => {
            await loadOwnerOutlets();
            setSelectedOutletId(created.id);
            setSetupOutletId(created.id);
          }}
        />
      )}

      <AccountSecurityDialog
        api={api}
        isOpen={securityOpen}
        onOpenChange={setSecurityOpen}
        onSignedOut={() => {
          api.announceLogout();
          setUser(null);
          setOutlets([]);
          setOutletsLoaded(false);
          setSelectedOutletId(null);
          setSetupOutletId(null);
        }}
      />
    </>
  );
}
