import { type ComponentType, type ReactNode } from 'react';
import { AppShell } from '@astryxdesign/core/AppShell';
import { Avatar } from '@astryxdesign/core/Avatar';
import { Badge } from '@astryxdesign/core/Badge';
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
  BookOpenText,
  Building2,
  CheckCircle2,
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
import { useThemeMode } from '../lib/theme.tsx';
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
  onGenerateSyncCode,
  canGenerateSync,
}: {
  onAddOutlet: () => void;
  onGenerateSyncCode: () => void;
  canGenerateSync: boolean;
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
        label="Generate Sync Code"
        isDisabled={!canGenerateSync}
        onClick={onGenerateSyncCode}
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
  pendingReqCount = 0,
  totalOutletsCount = 0,
  totalTenantsCount = 0,
  outlets = [],
  selectedOutletId,
  onSelectOutlet,
  activeDevicesCount = 0,
  onAddOutlet,
  onGenerateSyncCode,
  canGenerateSync = false,
  children,
}: {
  user: UserProfile;
  route: WebRouteId;
  onSelectRoute: (r: WebRouteId) => void;
  onOpenSecurity: () => void;
  onLogout: () => void;
  pendingReqCount?: number;
  totalOutletsCount?: number;
  totalTenantsCount?: number;
  outlets?: OutletDto[];
  selectedOutletId?: string | null;
  onSelectOutlet?: (id: string) => void;
  activeDevicesCount?: number;
  onAddOutlet?: () => void;
  onGenerateSyncCode?: () => void;
  canGenerateSync?: boolean;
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
      id: 'admin-requests',
      label: 'Payment Requests',
      icon: CheckCircle2,
      badge: pendingReqCount > 0 ? <Badge label={String(pendingReqCount)} variant="error" /> : undefined,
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

  const ownerOutletNav: NavEntry[] = [
    { id: 'owner-overview', label: 'Overview', icon: Store },
    { id: 'owner-license', label: 'License & Receipts', icon: ShieldCheck },
    {
      id: 'owner-devices',
      label: 'Master Station & Sync',
      icon: MonitorSmartphone,
      badge: activeDevicesCount > 0 ? <Badge label={String(activeDevicesCount)} variant="neutral" /> : undefined,
    },
  ];

  const ownerConfigNav: NavEntry[] = [
    { id: 'owner-menu', label: 'Menu Catalog', icon: BookOpenText },
    { id: 'owner-floorplan', label: 'Areas & Tables', icon: UtensilsCrossed },
    { id: 'owner-staff', label: 'Staff & Quick PINs', icon: Users },
    { id: 'owner-billing', label: 'Billing & GST Rules', icon: Receipt },
    { id: 'owner-settings', label: 'Outlet Profile', icon: Settings },
  ];

  return (
    <AppShell
      variant="elevated"
      contentPadding={0}
      height="fill"
      sideNav={
        <SideNav
          collapsible={{ defaultIsCollapsed: false }}
          topContent={
            !isAdmin && onAddOutlet && onGenerateSyncCode ? (
              <OwnerTopAction
                onAddOutlet={onAddOutlet}
                onGenerateSyncCode={onGenerateSyncCode}
                canGenerateSync={canGenerateSync}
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
