import { type ComponentType, type ReactNode } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import {
  DropdownMenu,
  DropdownMenuDivider,
  DropdownMenuItem,
} from '@astryxdesign/core/DropdownMenu';
import { Icon } from '@astryxdesign/core/Icon';
import { HStack, VStack } from '@astryxdesign/core/Layout';
import {
  SideNav,
  SideNavItem,
  SideNavSection,
  useSideNavCollapse,
  useSideNavRenderMode,
} from '@astryxdesign/core/SideNav';
import { Text } from '@astryxdesign/core/Text';
import {
  BarChart3,
  BookOpenText,
  Building2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  MonitorSmartphone,
  Moon,
  Plus,
  Receipt,
  ScrollText,
  Settings,
  ShieldCheck,
  Store,
  Sun,
  Tag,
  Users,
  UtensilsCrossed,
} from 'lucide-react';
import { CloudTopBar } from './CloudTopBar.tsx';
import { useThemeMode } from '../lib/theme.tsx';
import { formatISTDate } from '../lib/format.ts';
import { isPlatformAdminRole, type WebRouteId } from '../lib/navigation.ts';
import type { OutletDto, UserProfile } from '../lib/types.ts';

interface NavEntry {
  id: WebRouteId;
  label: string;
  icon: ComponentType<{ className?: string }>;
  badge?: ReactNode;
}

function SidebarFooterUserMenu({
  user,
  onOpenSecurity,
  onLogout,
}: {
  user: UserProfile;
  onOpenSecurity: () => void;
  onLogout: () => void;
}) {
  const { mode, toggleMode } = useThemeMode();
  const renderMode = useSideNavRenderMode();
  const { isCollapsed } = useSideNavCollapse();

  const placement =
    renderMode === 'topbar' ? 'below' : renderMode === 'default' && isCollapsed ? 'end' : 'above';
  const alignment =
    renderMode === 'topbar' || (renderMode === 'default' && isCollapsed) ? 'end' : 'start';

  return (
    <DropdownMenu
      placement={placement}
      alignment={alignment}
      menuWidth={268}
      renderTrigger={(triggerProps) => (
        <Avatar name={user.full_name} size={28} shape="circle" {...triggerProps} />
      )}
      header={
        <HStack gap={3} vAlign="center" paddingInline={2} paddingBlock={1.5}>
          <Avatar name={user.full_name} size={40} shape="circle" />
          <VStack gap={0.5} style={{ minWidth: 0, flex: 1 }}>
            <HStack gap={1.5} vAlign="center">
              <Text type="body" weight="semibold" maxLines={1}>
                {user.full_name}
              </Text>
              <Badge label={user.role.replaceAll('_', ' ')} variant="info" />
            </HStack>
            <Text type="label" color="secondary" maxLines={1}>
              {user.email}
            </Text>
          </VStack>
        </HStack>
      }
    >
      <DropdownMenuDivider />
      <DropdownMenuItem icon={KeyRound} label="Account Security" onClick={onOpenSecurity} />
      <DropdownMenuItem
        icon={mode === 'dark' ? Sun : Moon}
        label={mode === 'dark' ? 'Light Mode' : 'Dark Mode'}
        onClick={toggleMode}
      />
      <DropdownMenuDivider />
      <DropdownMenuItem icon={LogOut} label="Sign Out" variant="destructive" onClick={onLogout} />
    </DropdownMenu>
  );
}

function OwnerTopAction({
  onAddOutlet,
  onLinkStation,
  canLinkStation,
}: {
  onAddOutlet: () => void;
  onLinkStation: () => void;
  canLinkStation: boolean;
}) {
  const { isCollapsed } = useSideNavCollapse();
  return (
    <DropdownMenu
      placement={isCollapsed ? 'end' : 'below'}
      alignment="start"
      menuWidth={210}
      renderTrigger={(triggerProps) => (
        <Button
          label="Quick Action"
          icon={<Icon icon={Plus} size="sm" />}
          variant="primary"
          isIconOnly={isCollapsed}
          width={isCollapsed ? undefined : '100%'}
          {...triggerProps}
        />
      )}
    >
      <DropdownMenuItem icon={Store} label="Add New Outlet" onClick={onAddOutlet} />
      <DropdownMenuDivider />
      <DropdownMenuItem
        icon={MonitorSmartphone}
        label="Link Billing PC"
        isDisabled={!canLinkStation}
        onClick={onLinkStation}
      />
    </DropdownMenu>
  );
}

export function CloudShell({
  user,
  route,
  onSelectRoute,
  onOpenSecurity,
  onLogout,
  totalOutletsCount = 0,
  totalTenantsCount = 0,
  outlets = [],
  selectedOutletId,
  onSelectOutlet,
  onAddOutlet,
  onLinkStation,
  canLinkStation = false,
  children,
}: {
  user: UserProfile;
  route: WebRouteId;
  onSelectRoute: (r: WebRouteId) => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
  totalOutletsCount?: number;
  totalTenantsCount?: number;
  outlets?: OutletDto[];
  selectedOutletId?: string | null;
  onSelectOutlet?: (id: string) => void;
  onAddOutlet?: () => void;
  onLinkStation?: () => void;
  canLinkStation?: boolean;
  children: ReactNode;
}) {
  const isAdmin = isPlatformAdminRole(user.role);

  const adminPlatformNav: NavEntry[] = [
    { id: 'admin-overview', label: 'Overview', icon: LayoutDashboard },
    {
      id: 'admin-outlets',
      label: 'Outlets & Licenses',
      icon: Store,
      badge: totalOutletsCount > 0 ? <Badge label={String(totalOutletsCount)} variant="neutral" /> : undefined,
    },
    {
      id: 'admin-tenants',
      label: 'Tenants',
      icon: Building2,
      badge: totalTenantsCount > 0 ? <Badge label={String(totalTenantsCount)} variant="neutral" /> : undefined,
    },
  ];

  const adminSystemNav: NavEntry[] = [
    { id: 'admin-plans', label: 'Subscription Plans', icon: Tag },
    { id: 'admin-audit', label: 'Audit Logs', icon: ScrollText },
  ];

  const selectedOutlet = outlets.find((o) => o.id === selectedOutletId) ?? outlets[0] ?? null;
  const stationLive = selectedOutlet?.master_station_status === 'ACTIVE';

  const ownerOutletNav: NavEntry[] = [
    { id: 'owner-overview', label: 'Overview', icon: Store },
    { id: 'owner-reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'owner-license', label: 'Subscription & Billing', icon: ShieldCheck },
    {
      id: 'owner-devices',
      label: 'Master Station',
      icon: MonitorSmartphone,
      badge: stationLive ? <Badge label="Live" variant="success" /> : undefined,
    },
  ];

  const ownerConfigNav: NavEntry[] = [
    { id: 'owner-menu', label: 'Menu Catalog', icon: BookOpenText },
    { id: 'owner-floorplan', label: 'Areas & Tables', icon: UtensilsCrossed },
    { id: 'owner-staff', label: 'Staff Accounts', icon: Users },
    { id: 'owner-billing', label: 'Billing & GST Settings', icon: Receipt },
    { id: 'owner-settings', label: 'Outlet Profile', icon: Settings },
  ];

  const outletLicStatus = selectedOutlet?.license?.status;
  const showLicenseBanner =
    !isAdmin &&
    Boolean(outletLicStatus && ['GRACE_PERIOD', 'EXPIRED', 'SUSPENDED'].includes(outletLicStatus));

  return (
    <AppShell
      variant="elevated"
      contentPadding={0}
      height="fill"
      topNav={
        <CloudTopBar
          subtitle={isAdmin ? 'Admin' : 'Cloud'}
          contextLabel={
            isAdmin
              ? user.role.replaceAll('_', ' ')
              : selectedOutlet
                ? `${selectedOutlet.trade_name} (${selectedOutlet.outlet_code})`
                : undefined
          }
          contextVariant={isAdmin ? 'info' : 'neutral'}
        />
      }
      banner={
        showLicenseBanner && selectedOutlet ? (
          <Banner
            status={outletLicStatus === 'GRACE_PERIOD' ? 'warning' : 'error'}
            container="section"
            title={
              outletLicStatus === 'GRACE_PERIOD'
                ? `${selectedOutlet.trade_name} — Subscription in Grace Period`
                : outletLicStatus === 'SUSPENDED'
                  ? `${selectedOutlet.trade_name} — Subscription Suspended`
                  : `${selectedOutlet.trade_name} — Subscription Expired`
            }
            description={
              outletLicStatus === 'GRACE_PERIOD'
                ? `Expired on ${formatISTDate(selectedOutlet.license.valid_until)}. Grace ends ${formatISTDate(selectedOutlet.license.grace_until)}. Contact Rasava Admin to renew.`
                : selectedOutlet.license.suspended_reason ||
                  'Contact Rasava Admin to renew or reactivate this outlet.'
            }
            endContent={
              <Button
                label="View Billing"
                size="sm"
                variant="secondary"
                onClick={() => onSelectRoute('owner-license')}
              />
            }
          />
        ) : undefined
      }
      sideNav={
        <SideNav
          collapsible={{ defaultIsCollapsed: false }}
          topContent={
            !isAdmin && onAddOutlet && onLinkStation ? (
              <OwnerTopAction
                onAddOutlet={onAddOutlet}
                onLinkStation={onLinkStation}
                canLinkStation={canLinkStation}
              />
            ) : undefined
          }
          footerIcons={
            <SidebarFooterUserMenu
              user={user}
              onOpenSecurity={onOpenSecurity}
              onLogout={onLogout}
            />
          }
        >
          {isAdmin ? (
            <>
              <SideNavSection title="Platform Control">
                {adminPlatformNav.map((item) => (
                  <SideNavItem
                    key={item.id}
                    label={item.label}
                    icon={item.icon}
                    isSelected={route === item.id}
                    endContent={item.badge}
                    onClick={() => onSelectRoute(item.id)}
                  />
                ))}
              </SideNavSection>
              <SideNavSection title="Billing & Security">
                {adminSystemNav.map((item) => (
                  <SideNavItem
                    key={item.id}
                    label={item.label}
                    icon={item.icon}
                    isSelected={route === item.id}
                    onClick={() => onSelectRoute(item.id)}
                  />
                ))}
              </SideNavSection>
            </>
          ) : (
            <>
              {outlets.length > 0 && (
                <SideNavSection title="Outlets">
                  {outlets.map((o) => (
                    <SideNavItem
                      key={o.id}
                      label={o.trade_name}
                      icon={Store}
                      isSelected={selectedOutletId === o.id}
                      onClick={() => onSelectOutlet?.(o.id)}
                    />
                  ))}
                </SideNavSection>
              )}
              <SideNavSection title="Outlet & Licensing">
                {ownerOutletNav.map((item) => (
                  <SideNavItem
                    key={item.id}
                    label={item.label}
                    icon={item.icon}
                    isSelected={route === item.id}
                    endContent={item.badge}
                    onClick={() => onSelectRoute(item.id)}
                  />
                ))}
              </SideNavSection>
              <SideNavSection title="Web Configuration">
                {ownerConfigNav.map((item) => (
                  <SideNavItem
                    key={item.id}
                    label={item.label}
                    icon={item.icon}
                    isSelected={route === item.id}
                    onClick={() => onSelectRoute(item.id)}
                  />
                ))}
              </SideNavSection>
            </>
          )}
        </SideNav>
      }
    >
      {children}
    </AppShell>
  );
}
