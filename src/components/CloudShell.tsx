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
import { HStack, StackItem, VStack } from '@astryxdesign/core/Layout';
import { Selector } from '@astryxdesign/core/Selector';
import {
  SideNav,
  SideNavItem,
  SideNavSection,
  useSideNavCollapse,
  useSideNavRenderMode,
} from '@astryxdesign/core/SideNav';
import { StatusDot } from '@astryxdesign/core/StatusDot';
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
import { isHoRoute, isPlatformAdminRole, type WebRouteId } from '../lib/navigation.ts';
import type { OutletDto, UserProfile } from '../lib/types.ts';

const HEAD_OFFICE_VALUE = '__HEAD_OFFICE__';

interface NavEntry {
  id: WebRouteId;
  label: string;
  icon: ComponentType<{ className?: string }>;
  endContent?: ReactNode;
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
          <StackItem size="fill">
            <VStack gap={0.5}>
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
          </StackItem>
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

function OwnerTopArea({
  outlets,
  inHeadOffice,
  selectedOutletId,
  onSelectContext,
  onAddOutlet,
  onLinkStation,
  canLinkStation,
}: {
  outlets: OutletDto[];
  inHeadOffice: boolean;
  selectedOutletId?: string | null;
  onSelectContext: (value: string) => void;
  onAddOutlet: () => void;
  onLinkStation: () => void;
  canLinkStation: boolean;
}) {
  const { isCollapsed } = useSideNavCollapse();
  const hasMultipleOutlets = outlets.length >= 2;
  const activeValue = inHeadOffice
    ? HEAD_OFFICE_VALUE
    : (selectedOutletId ?? outlets[0]?.id ?? HEAD_OFFICE_VALUE);

  return (
    <VStack gap={2} width="100%">
      {hasMultipleOutlets && !isCollapsed && (
        <Selector
          label="Workspace"
          isLabelHidden
          size="sm"
          value={activeValue}
          options={[
            { value: HEAD_OFFICE_VALUE, label: 'Head Office (All Outlets)' },
            ...outlets.map((o) => ({ value: o.id, label: o.trade_name })),
          ]}
          onChange={(v) => {
            if (v) onSelectContext(v);
          }}
        />
      )}
      {hasMultipleOutlets && isCollapsed && (
        <DropdownMenu
          placement="end"
          alignment="start"
          menuWidth={240}
          renderTrigger={(triggerProps) => (
            <Button
              label="Switch workspace"
              icon={<Icon icon={inHeadOffice ? Building2 : Store} size="sm" />}
              variant="secondary"
              isIconOnly
              {...triggerProps}
            />
          )}
        >
          <DropdownMenuItem
            icon={Building2}
            label="Head Office (All Outlets)"
            onClick={() => onSelectContext(HEAD_OFFICE_VALUE)}
          />
          <DropdownMenuDivider />
          {outlets.map((o) => (
            <DropdownMenuItem
              key={o.id}
              icon={Store}
              label={o.trade_name}
              onClick={() => onSelectContext(o.id)}
            />
          ))}
        </DropdownMenu>
      )}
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
    </VStack>
  );
}

export function CloudShell({
  user,
  route,
  onSelectRoute,
  onOpenSecurity,
  onLogout,
  outlets = [],
  selectedOutletId,
  onSelectOutlet,
  onSelectHeadOffice,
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
  outlets?: OutletDto[];
  selectedOutletId?: string | null;
  onSelectOutlet?: (id: string) => void;
  onSelectHeadOffice?: () => void;
  onAddOutlet?: () => void;
  onLinkStation?: () => void;
  canLinkStation?: boolean;
  children: ReactNode;
}) {
  const isAdmin = isPlatformAdminRole(user.role);
  const inHeadOffice = !isAdmin && outlets.length >= 2 && isHoRoute(route);

  const adminPlatformNav: NavEntry[] = [
    { id: 'admin-overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'admin-outlets', label: 'Outlets & Licenses', icon: Store },
    { id: 'admin-tenants', label: 'Tenants', icon: Building2 },
  ];

  const adminSystemNav: NavEntry[] = [
    { id: 'admin-plans', label: 'Subscription Plans', icon: Tag },
    { id: 'admin-audit', label: 'Audit Logs', icon: ScrollText },
  ];

  const headOfficeNav: NavEntry[] = [
    { id: 'ho-overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'ho-outlets', label: 'All Outlets', icon: Store },
    { id: 'ho-staff', label: 'All Staff & Roles', icon: Users },
  ];

  const selectedOutlet = outlets.find((o) => o.id === selectedOutletId) ?? outlets[0] ?? null;
  const stationLive = selectedOutlet?.master_station_status === 'ACTIVE';
  const tablesRecommended = selectedOutlet?.readiness?.tables_recommended ?? true;

  const ownerOutletNav: NavEntry[] = [
    { id: 'owner-overview', label: 'Overview', icon: Store },
    { id: 'owner-reports', label: 'Reports & Analytics', icon: BarChart3 },
    { id: 'owner-license', label: 'Subscription & Billing', icon: ShieldCheck },
    {
      id: 'owner-devices',
      label: 'Master Station',
      icon: MonitorSmartphone,
      endContent: stationLive ? <StatusDot variant="success" label="Live" /> : undefined,
    },
  ];

  const ownerConfigNav: NavEntry[] = [
    { id: 'owner-menu', label: 'Outlet Menu', icon: BookOpenText },
    {
      id: 'owner-floorplan',
      label: 'Areas & Tables',
      icon: UtensilsCrossed,
      endContent: !tablesRecommended ? <Text size="xsm" color="secondary">Opt.</Text> : undefined,
    },
    { id: 'owner-staff', label: 'Staff Accounts', icon: Users },
    { id: 'owner-billing', label: 'Billing & GST Settings', icon: Receipt },
    { id: 'owner-settings', label: 'Outlet Profile', icon: Settings },
  ];

  const outletLicStatus = selectedOutlet?.license?.status;
  const showLicenseBanner =
    !isAdmin &&
    !inHeadOffice &&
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
              : inHeadOffice
                ? 'Head Office'
                : selectedOutlet
                  ? `${selectedOutlet.trade_name} (${selectedOutlet.outlet_code})`
                  : undefined
          }
          contextVariant={isAdmin || inHeadOffice ? 'info' : 'neutral'}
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
              <OwnerTopArea
                outlets={outlets}
                inHeadOffice={inHeadOffice}
                selectedOutletId={selectedOutletId}
                onSelectContext={(value) => {
                  if (value === HEAD_OFFICE_VALUE) {
                    onSelectHeadOffice?.();
                  } else {
                    onSelectOutlet?.(value);
                  }
                }}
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
          ) : inHeadOffice ? (
            <SideNavSection title="Head Office">
              {headOfficeNav.map((item) => (
                <SideNavItem
                  key={item.id}
                  label={item.label}
                  icon={item.icon}
                  isSelected={route === item.id}
                  onClick={() => onSelectRoute(item.id)}
                />
              ))}
            </SideNavSection>
          ) : (
            <>
              <SideNavSection title="Outlet & Licensing">
                {ownerOutletNav.map((item) => (
                  <SideNavItem
                    key={item.id}
                    label={item.label}
                    icon={item.icon}
                    isSelected={route === item.id}
                    endContent={item.endContent}
                    onClick={() => onSelectRoute(item.id)}
                  />
                ))}
              </SideNavSection>
              <SideNavSection title="Configuration">
                {ownerConfigNav.map((item) => (
                  <SideNavItem
                    key={item.id}
                    label={item.label}
                    icon={item.icon}
                    isSelected={route === item.id}
                    endContent={item.endContent}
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
