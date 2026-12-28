export type AdminRouteId =
  | 'admin-overview'
  | 'admin-outlets'
  | 'admin-tenants'
  | 'admin-plans'
  | 'admin-audit';

export type HoRouteId =
  | 'ho-overview'
  | 'ho-reports'
  | 'ho-outlets'
  | 'ho-staff';

export type OwnerRouteId =
  | 'owner-overview'
  | 'owner-reports'
  | 'owner-inventory'
  | 'owner-procurement'
  | 'owner-license'
  | 'owner-devices'
  | 'owner-menu'
  | 'owner-floorplan'
  | 'owner-staff'
  | 'owner-billing'
  | 'owner-settings';

export type WebRouteId = AdminRouteId | HoRouteId | OwnerRouteId;

export function isPlatformAdminRole(role: string): boolean {
  return role === 'SUPER_ADMIN' || role === 'SUPPORT_ADMIN';
}

export function isHoRoute(route: WebRouteId): route is HoRouteId {
  return route.startsWith('ho-');
}

export function defaultRouteForRole(role: string): WebRouteId {
  return isPlatformAdminRole(role) ? 'admin-overview' : 'owner-overview';
}

export function routeTitle(route: WebRouteId): string {
  switch (route) {
    case 'admin-overview':
      return 'Platform Overview';
    case 'admin-outlets':
      return 'Outlets & Licenses';
    case 'admin-tenants':
      return 'Restaurant Tenants';
    case 'admin-plans':
      return 'Subscription Plans';
    case 'admin-audit':
      return 'Security & Audit Log';
    case 'ho-overview':
      return 'Head Office Overview';
    case 'ho-reports':
      return 'Brand Analytics';
    case 'ho-outlets':
      return 'All Outlets';
    case 'ho-staff':
      return 'All Staff & Roles';
    case 'owner-overview':
      return 'Outlet Overview';
    case 'owner-reports':
      return 'Reports & Analytics';
    case 'owner-inventory':
      return 'Inventory & Recipes';
    case 'owner-procurement':
      return 'Suppliers & Purchases';
    case 'owner-license':
      return 'Subscription & Billing';
    case 'owner-devices':
      return 'Master Station';
    case 'owner-menu':
      return 'Outlet Menu';
    case 'owner-floorplan':
      return 'Areas & Tables';
    case 'owner-staff':
      return 'Staff Accounts';
    case 'owner-billing':
      return 'Billing & GST Settings';
    case 'owner-settings':
      return 'Outlet Profile';
  }
}

export function syncHashRoute(route: WebRouteId) {
  if (typeof window === 'undefined') return;
  const target = `#/${route.replace('-', '/')}`;
  if (window.location.hash !== target) {
    window.history.replaceState(null, '', target);
  }
}

export function readInitialHashRoute(role: string): WebRouteId {
  const fallback = defaultRouteForRole(role);
  if (typeof window === 'undefined') return fallback;
  const normalized = window.location.hash.replace(/^#\/?/, '').replace('/', '-');
  const adminRoutes: WebRouteId[] = [
    'admin-overview',
    'admin-outlets',
    'admin-tenants',
    'admin-plans',
    'admin-audit',
  ];
  const ownerRoutes: WebRouteId[] = [
    'ho-overview',
    'ho-reports',
    'ho-outlets',
    'ho-staff',
    'owner-overview',
    'owner-reports',
    'owner-inventory',
    'owner-procurement',
    'owner-license',
    'owner-devices',
    'owner-menu',
    'owner-floorplan',
    'owner-staff',
    'owner-billing',
    'owner-settings',
  ];
  const allowed = isPlatformAdminRole(role) ? adminRoutes : ownerRoutes;
  return allowed.includes(normalized as WebRouteId) ? (normalized as WebRouteId) : fallback;
}
