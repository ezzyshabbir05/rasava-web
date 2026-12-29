import { KeyRoundIcon, LinkIcon, PlusIcon, StoreIcon } from '@/components/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { LogoLoading } from './components/LogoLoading.tsx';
import { AiChatWidget } from './components/ai-chat/AiChatWidget.tsx';
import AIOrbFace from './components/ui/ai-orb-face.tsx';
import { PagePlaceholder } from './components/shell/PagePlaceholder.tsx';
import { ALL_NAV_ENTRIES, RasavaAppShell } from './components/shell/RasavaAppShell.tsx';
import { FloorplanPage } from './features/owner/FloorplanPage.tsx';
import { BillingSettingsPage } from './features/owner/BillingSettingsPage.tsx';
import { MasterStationPage } from './features/owner/MasterStationPage.tsx';
import { MenuPage } from './features/owner/MenuPage.tsx';
import { OutletOverviewPage } from './features/owner/OutletOverviewPage.tsx';
import { ReportsAnalyticsPage } from './features/owner/ReportsAnalyticsPage.tsx';
import { StaffPage } from './features/owner/StaffPage.tsx';
import { SubscriptionBillingPage } from './features/owner/SubscriptionBillingPage.tsx';
import { Button } from './components/ui/button.tsx';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from './components/ui/dialog.tsx';
import { DEFAULT_API_BASE_URL, RasavaApiClient, type OutletDto, type UserProfile } from './lib/index.ts';
import {
  isPlatformAdminRole,
  readInitialHashRoute,
  routeTitle,
  syncHashRoute,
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
  const [addOutletOpen, setAddOutletOpen] = useState(false);

  const [outlets, setOutlets] = useState<OutletDto[]>([]);
  const [outletsLoaded, setOutletsLoaded] = useState(false);
  const [selectedOutletId, setSelectedOutletId] = useState<string | null>(null);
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
      // ignore until pages are rebuilt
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
  }

  if (booting) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <LogoLoading label="Loading Rasava Cloud..." />
        <div className="fixed right-5 bottom-5 z-40 print:hidden">
          <AIOrbFace state="thinking" size={64} aria-label="Loading Rasava Cloud" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <>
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
        <AiChatWidget
          statusHint="Welcome to Rasava Cloud!"
          context={{ isLogin: true }}
        />
      </>
    );
  }

  const isAdmin = isPlatformAdminRole(user.role);

  if (!isAdmin && user.must_change_password) {
    return (
      <div className="bg-sidebar flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md">
          <PagePlaceholder
            icon={KeyRoundIcon}
            title="Account security setup"
            description="This pre-shell setup screen will be rebuilt next."
            actions={
              <Button variant="outline" onClick={() => void handleLogout()}>
                Sign out
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  if (!isAdmin && !outletsLoaded) {
    return (
      <div className="flex h-full items-center justify-center p-6">
        <LogoLoading label="Loading your outlets..." />
      </div>
    );
  }

  if (!isAdmin && linkCodeFromUrl !== null) {
    return (
      <div className="bg-sidebar flex h-full items-center justify-center p-6">
        <div className="w-full max-w-md">
          <PagePlaceholder
            icon={LinkIcon}
            title="Link billing station"
            description={
              linkCodeFromUrl
                ? `Station pairing code ${linkCodeFromUrl} received. This screen will be rebuilt next.`
                : 'Station pairing flow will be rebuilt next.'
            }
            actions={
              <Button
                variant="outline"
                onClick={() => {
                  clearPendingLinkCode();
                  navigate('owner-devices');
                }}
              >
                Back to app shell
              </Button>
            }
          />
        </div>
      </div>
    );
  }

  const selectedOutlet = outlets.find((o) => o.id === selectedOutletId) ?? outlets[0] ?? null;
  const activeEntry = ALL_NAV_ENTRIES.find((e) => e.id === route);
  const PlaceholderIcon = activeEntry?.icon ?? StoreIcon;

  const outletLicenseStatus = selectedOutlet?.license?.status;
  const licenseNeedsAttention =
    !isAdmin &&
    Boolean(
      outletLicenseStatus &&
        ['GRACE_PERIOD', 'EXPIRED', 'SUSPENDED'].includes(outletLicenseStatus),
    );
  const stationNeedsPairing =
    !isAdmin &&
    route === 'owner-devices' &&
    Boolean(selectedOutlet && selectedOutlet.master_station_status !== 'ACTIVE');
  const assistantHint = licenseNeedsAttention
    ? `${selectedOutlet?.trade_name ?? 'Outlet'} license needs attention`
    : stationNeedsPairing
      ? 'Ready to pair your Master Station'
      : selectedOutlet
        ? `${selectedOutlet.trade_name} · ${routeTitle(route)}`
        : routeTitle(route);

  return (
    <>
      <RasavaAppShell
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
        onAddOutlet={!isAdmin ? () => setAddOutletOpen(true) : undefined}
      >
        <ErrorBoundary scope="section" resetKey={`${route}:${selectedOutlet?.id ?? ''}`}>
          {route === 'owner-overview' ? (
            <OutletOverviewPage
              api={api}
              outlet={selectedOutlet}
              onNavigate={navigate}
            />
          ) : route === 'owner-reports' ? (
            <ReportsAnalyticsPage
              api={api}
              outlet={selectedOutlet}
              outlets={outlets}
            />
          ) : route === 'owner-devices' ? (
            <MasterStationPage
              api={api}
              user={user}
              outlet={selectedOutlet}
              onNavigate={navigate}
              onRefreshOutlets={loadOwnerOutlets}
            />
          ) : route === 'owner-menu' ? (
            <MenuPage api={api} outlet={selectedOutlet} />
          ) : route === 'owner-floorplan' ? (
            <FloorplanPage api={api} outlet={selectedOutlet} />
          ) : route === 'owner-staff' ? (
            <StaffPage api={api} outlet={selectedOutlet} />
          ) : route === 'owner-billing' ? (
            <BillingSettingsPage
              api={api}
              outlet={selectedOutlet}
              onNavigate={navigate}
              onSettingsChanged={loadOwnerOutlets}
            />
          ) : route === 'owner-license' ? (
            <SubscriptionBillingPage api={api} outlet={selectedOutlet} />
          ) : (
            <PagePlaceholder
              icon={PlaceholderIcon}
              title={routeTitle(route)}
              description={
                !isAdmin && selectedOutlet && route.startsWith('owner-')
                  ? `Ready to build ${routeTitle(route)} for ${selectedOutlet.trade_name}.`
                  : `Ready to build ${routeTitle(route)} with Kino & shadcn/ui.`
              }
            />
          )}
        </ErrorBoundary>
      </RasavaAppShell>

      <Dialog open={securityOpen} onOpenChange={setSecurityOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Account security</DialogTitle>
            <DialogDescription>Password and active sessions will be rebuilt here.</DialogDescription>
          </DialogHeader>
          <PagePlaceholder
            icon={KeyRoundIcon}
            title="Coming next"
            description="We will rebuild account security controls from scratch."
          />
        </DialogContent>
      </Dialog>

      <Dialog open={addOutletOpen} onOpenChange={setAddOutletOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add new outlet</DialogTitle>
            <DialogDescription>Outlet creation flow will be rebuilt here.</DialogDescription>
          </DialogHeader>
          <PagePlaceholder
            icon={PlusIcon}
            title="Coming next"
            description="We will rebuild the add outlet dialog from scratch."
          />
        </DialogContent>
      </Dialog>

      <AiChatWidget
        statusHint={assistantHint}
        attention={licenseNeedsAttention}
        context={{
          route,
          outletName: selectedOutlet?.trade_name ?? null,
          licenseStatus: outletLicenseStatus ?? null,
          isAdmin,
        }}
      />
    </>
  );
}
