import {
  BarChart3Icon,
  BookOpenTextIcon,
  Building2Icon,
  KeyRoundIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MonitorSmartphoneIcon,
  PackageIcon,
  PlusIcon,
  ReceiptIcon,
  ScrollTextIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShoppingCartIcon,
  StoreIcon,
  TagIcon,
  UsersIcon,
  UtensilsCrossedIcon,
  type LucideIcon,
} from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import {
  AppShell,
  AppShellHeader,
  AppShellPageHeader,
  AppShellSearch,
  AppShellSidebar,
  AppShellUser,
  type AppShellWorkspace,
  AppShellWorkspaces,
} from '@/components/kino/app-shell/app-shell';
import { Avatar, AvatarFallback } from '@/components/kino/avatar';
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/kino/breadcrumb';
import { Button } from '@/components/kino/button';
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandItemIcon,
  CommandItemText,
  CommandList,
} from '@/components/kino/command';
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from '@/components/kino/sidebar';
import {
  UserMenuItem,
  UserMenuItemIcon,
  UserMenuSeparator,
  UserMenuTheme,
} from '@/components/kino/user-menu';
import { RasavaLogo } from '@/icons';
import { formatISTDate } from '@/lib/format';
import { pageGutterClassName } from '@/lib/gutter';
import { isPlatformAdminRole, routeTitle, type WebRouteId } from '@/lib/navigation';
import type { OutletDto, UserProfile } from '@/lib/types';

interface NavEntry {
  id: WebRouteId;
  label: string;
  section: string;
  icon: LucideIcon;
}

const ADMIN_PLATFORM_NAV: NavEntry[] = [
  { id: 'admin-overview', label: 'Overview', section: 'Platform', icon: LayoutDashboardIcon },
  { id: 'admin-outlets', label: 'Outlets & Licenses', section: 'Platform', icon: StoreIcon },
  { id: 'admin-tenants', label: 'Tenants', section: 'Platform', icon: Building2Icon },
];

const ADMIN_SYSTEM_NAV: NavEntry[] = [
  { id: 'admin-plans', label: 'Subscription Plans', section: 'Billing & Security', icon: TagIcon },
  { id: 'admin-audit', label: 'Audit Logs', section: 'Billing & Security', icon: ScrollTextIcon },
];

const OWNER_OUTLET_NAV: NavEntry[] = [
  { id: 'owner-overview', label: 'Overview', section: 'Outlet', icon: LayoutDashboardIcon },
  { id: 'owner-reports', label: 'Reports & Analytics', section: 'Outlet', icon: BarChart3Icon },
  { id: 'owner-inventory', label: 'Inventory & Recipes', section: 'Outlet', icon: PackageIcon },
  { id: 'owner-procurement', label: 'Suppliers & Purchases', section: 'Outlet', icon: ShoppingCartIcon },
  { id: 'owner-license', label: 'Subscription & Billing', section: 'Outlet', icon: ShieldCheckIcon },
  { id: 'owner-devices', label: 'Master Station', section: 'Outlet', icon: MonitorSmartphoneIcon },
];

const OWNER_CONFIG_NAV: NavEntry[] = [
  { id: 'owner-menu', label: 'Outlet Menu', section: 'Configuration', icon: BookOpenTextIcon },
  { id: 'owner-floorplan', label: 'Areas & Tables', section: 'Configuration', icon: UtensilsCrossedIcon },
  { id: 'owner-staff', label: 'Staff Accounts', section: 'Configuration', icon: UsersIcon },
  { id: 'owner-billing', label: 'Billing & GST Settings', section: 'Configuration', icon: ReceiptIcon },
  { id: 'owner-settings', label: 'Outlet Profile', section: 'Configuration', icon: SettingsIcon },
];

export const ALL_NAV_ENTRIES: NavEntry[] = [
  ...ADMIN_PLATFORM_NAV,
  ...ADMIN_SYSTEM_NAV,
  ...OWNER_OUTLET_NAV,
  ...OWNER_CONFIG_NAV,
];

function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() ?? '')
      .join('') || 'U'
  );
}

export function RasavaAppShell({
  user,
  route,
  onSelectRoute,
  onOpenSecurity,
  onLogout,
  outlets = [],
  selectedOutletId,
  onSelectOutlet,
  onAddOutlet,
  children,
}: {
  user: UserProfile;
  route: WebRouteId;
  onSelectRoute: (r: WebRouteId) => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
  outlets?: OutletDto[];
  selectedOutletId?: string | null;
  onSelectOutlet?: (id: string) => void;
  onAddOutlet?: () => void;
  children: ReactNode;
}) {
  const [searchOpen, setSearchOpen] = useState(false);

  const isAdmin = isPlatformAdminRole(user.role);
  const selectedOutlet = outlets.find((o) => o.id === selectedOutletId) ?? outlets[0] ?? null;

  const navGroups = useMemo(() => {
    if (isAdmin) {
      return [
        { label: 'Platform', items: ADMIN_PLATFORM_NAV },
        { label: 'Billing & Security', items: ADMIN_SYSTEM_NAV },
      ];
    }
    return [
      { label: 'Outlet', items: OWNER_OUTLET_NAV },
      { label: 'Configuration', items: OWNER_CONFIG_NAV },
    ];
  }, [isAdmin]);

  const searchablePages = useMemo(() => navGroups.flatMap((g) => g.items), [navGroups]);
  const activeEntry = ALL_NAV_ENTRIES.find((entry) => entry.id === route);

  const workspaces = useMemo<AppShellWorkspace[]>(() => {
    if (isAdmin) {
      return [
        {
          value: 'admin',
          name: 'Rasava Admin',
          description: user.role.replaceAll('_', ' '),
          logo: (
            <span className="bg-foreground text-background flex size-(--control-height-sm) items-center justify-center rounded-(--control-radius-sm)">
              <RasavaLogo className="size-4" />
            </span>
          ),
        },
      ];
    }
    const list: AppShellWorkspace[] = [];
    for (const o of outlets) {
      list.push({
        value: o.id,
        name: o.trade_name,
        description: o.outlet_code,
        logo: (
          <span className="bg-muted text-foreground flex size-(--control-height-sm) items-center justify-center rounded-(--control-radius-sm)">
            <StoreIcon className="size-4" />
          </span>
        ),
      });
    }
    if (list.length === 0) {
      list.push({
        value: 'rasava',
        name: 'Rasava Cloud',
        description: 'No outlets yet',
        logo: (
          <span className="bg-foreground text-background flex size-(--control-height-sm) items-center justify-center rounded-(--control-radius-sm)">
            <RasavaLogo className="size-4" />
          </span>
        ),
      });
    }
    return list;
  }, [isAdmin, outlets, user.role]);

  const activeWorkspaceValue = isAdmin
    ? 'admin'
    : (selectedOutlet?.id ?? 'rasava');

  const outletLicStatus = selectedOutlet?.license?.status;
  const showLicenseBanner =
    !isAdmin &&
    Boolean(outletLicStatus && ['GRACE_PERIOD', 'EXPIRED', 'SUSPENDED'].includes(outletLicStatus));

  function handleGo(id: WebRouteId) {
    onSelectRoute(id);
    setSearchOpen(false);
  }

  const sidebar = (
    <AppShellSidebar aria-label="Rasava Cloud navigation">
      <SidebarHeader>
        <AppShellWorkspaces
          workspaces={workspaces}
          value={activeWorkspaceValue}
          label={isAdmin ? 'Portal' : 'Outlets'}
          onValueChange={(value) => {
            if (isAdmin) return;
            if (value !== 'rasava') {
              onSelectOutlet?.(value);
            }
          }}
        >
          {!isAdmin && onAddOutlet ? (
            <UserMenuItem onSelect={onAddOutlet}>
              <UserMenuItemIcon>
                <PlusIcon />
              </UserMenuItemIcon>
              Add new outlet
            </UserMenuItem>
          ) : null}
        </AppShellWorkspaces>
      </SidebarHeader>

      <SidebarContent>
        {navGroups.map((group) => (
          <SidebarGroup key={group.label}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => {
                const Icon = item.icon;
                return (
                  <SidebarMenuItem key={item.id}>
                    <SidebarMenuButton
                      isActive={route === item.id}
                      tooltip={item.label}
                      render={
                        <a
                          href={`#/${item.id.replace('-', '/')}`}
                          onClick={(e) => {
                            e.preventDefault();
                            handleGo(item.id);
                          }}
                        />
                      }
                    >
                      <Icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                );
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        <AppShellUser
          name={user.full_name}
          email={user.email}
          avatar={
            <Avatar size="sm">
              <AvatarFallback>{initials(user.full_name)}</AvatarFallback>
            </Avatar>
          }
        >
          <UserMenuItem onSelect={onOpenSecurity}>
            <UserMenuItemIcon>
              <KeyRoundIcon />
            </UserMenuItemIcon>
            Account security
          </UserMenuItem>
          <UserMenuSeparator />
          <UserMenuTheme />
          <UserMenuSeparator />
          <UserMenuItem onSelect={onLogout}>
            <UserMenuItemIcon>
              <LogOutIcon />
            </UserMenuItemIcon>
            Sign out
          </UserMenuItem>
        </AppShellUser>
      </SidebarFooter>
    </AppShellSidebar>
  );

  const header = (
    <AppShellHeader
      actions={
        <AppShellSearch
          title="Jump to page"
          open={searchOpen}
          onOpenChange={setSearchOpen}
        >
          <Command>
            <CommandInput placeholder="Go to a page…" aria-label="Search pages" />
            <CommandEmpty>No matching page</CommandEmpty>
            <CommandList aria-label="Pages">
              <CommandGroup>
                <CommandGroupLabel>Pages</CommandGroupLabel>
                {searchablePages.map((page) => {
                  const Icon = page.icon;
                  return (
                    <CommandItem
                      key={page.id}
                      value={page.id}
                      label={page.label}
                      onSelect={() => handleGo(page.id)}
                    >
                      <CommandItemIcon>
                        <Icon />
                      </CommandItemIcon>
                      <CommandItemText>{page.label}</CommandItemText>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </AppShellSearch>
      }
    >
      <Breadcrumb>
        <BreadcrumbList>
          {activeEntry ? (
            <>
              <BreadcrumbItem className="@max-md/app-shell-header:hidden">
                <BreadcrumbLink
                  href={`#/${route.replace('-', '/')}`}
                  onClick={(e) => e.preventDefault()}
                >
                  {activeEntry.section}
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator className="@max-md/app-shell-header:hidden" />
            </>
          ) : null}
          <BreadcrumbItem>
            <BreadcrumbPage>{routeTitle(route)}</BreadcrumbPage>
          </BreadcrumbItem>
        </BreadcrumbList>
      </Breadcrumb>
    </AppShellHeader>
  );

  return (
    <AppShell sidebar={sidebar} header={header}>
      {showLicenseBanner && selectedOutlet ? (
        <div className={`border-b border-line bg-muted/40 py-2.5 ${pageGutterClassName}`}>
          <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
            <span className="text-foreground">
              {outletLicStatus === 'GRACE_PERIOD'
                ? `${selectedOutlet.trade_name} subscription expired on ${formatISTDate(selectedOutlet.license.valid_until)}. Grace period ends ${formatISTDate(selectedOutlet.license.grace_until)}.`
                : selectedOutlet.license.suspended_reason ||
                  `${selectedOutlet.trade_name} subscription requires renewal.`}
            </span>
            <Button variant="outline" size="sm" onClick={() => onSelectRoute('owner-license')}>
              View billing
            </Button>
          </div>
        </div>
      ) : null}

      <AppShellPageHeader
        title={routeTitle(route)}
        description={
          !isAdmin && selectedOutlet
            ? `${selectedOutlet.trade_name} (${selectedOutlet.outlet_code})`
            : isAdmin
              ? 'Platform administration'
              : undefined
        }
      />

      <div className={`flex flex-1 flex-col pb-8 ${pageGutterClassName}`}>
        {children}
      </div>
    </AppShell>
  );
}
