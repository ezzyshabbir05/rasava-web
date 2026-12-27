export type UserRole =
  | 'SUPER_ADMIN'
  | 'SUPPORT_ADMIN'
  | 'TENANT_OWNER'
  | 'TENANT_MANAGER'
  | 'OUTLET_MANAGER'
  | 'CASHIER';

export type LicenseStatus =
  | 'PENDING_ACTIVATION'
  | 'ACTIVE'
  | 'GRACE_PERIOD'
  | 'EXPIRED'
  | 'SUSPENDED'
  | 'CANCELLED';

export type StationStatus = 'UNPAIRED' | 'ACTIVE' | 'REVOKED';

export interface UserProfile {
  id: string;
  tenant_id: string | null;
  tenant_name: string | null;
  email: string;
  phone: string | null;
  full_name: string;
  role: UserRole;
  must_change_password?: boolean;
  setup_completed_at?: string | null;
}

export interface CreateRestaurantCredentials {
  email: string;
  temp_password: string;
  staff_username: string;
  staff_password: string;
}

export interface CreateRestaurantResponse {
  tenant_id: string;
  outlet_id: string;
  outlet_code: string;
  business_name: string;
  trade_name: string;
  license: LicenseSummary;
  credentials: CreateRestaurantCredentials;
}

export interface AuthResponse {
  access_token: string;
  expires_in_secs: number;
  user: UserProfile;
}

export interface PlanDto {
  id: string;
  code: string;
  name: string;
  description: string;
  billing_cycle: string;
  price_minor: number;
  currency_code: string;
  is_tax_applicable: boolean;
  gst_rate_bps: number;
  paid_months: number;
  bonus_months: number;
  total_months: number;
  grace_days: number;
  is_active: boolean;
}

export interface LicenseSummary {
  id: string;
  status: LicenseStatus;
  stored_status: LicenseStatus;
  allows_pos_access: boolean;
  plan_id: string | null;
  plan_code: string | null;
  plan_name: string | null;
  price_minor: number | null;
  paid_months: number | null;
  bonus_months: number | null;
  starts_at: string | null;
  valid_until: string | null;
  grace_until: string | null;
  days_remaining: number;
  license_version: number;
  suspended_reason: string | null;
  admin_notes: string | null;
}

export interface OutletReadiness {
  license_active: boolean;
  active_staff_count: number;
  active_menu_items_count: number;
  active_tables_count: number;
  missing_requirements: string[];
  ready_for_pairing: boolean;
}

export interface OutletDto {
  id: string;
  tenant_id: string;
  outlet_code: string;
  trade_name: string;
  legal_name: string;
  gstin: string | null;
  gst_state_code: string | null;
  pan_number: string | null;
  fssai_number: string | null;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state_name: string;
  pincode: string;
  phone: string;
  email: string | null;
  timezone: string;
  financial_year_start: number;
  day_cutoff_hour: number;
  is_active: boolean;
  master_station_code: string;
  master_station_status: StationStatus;
  license: LicenseSummary;
  readiness?: OutletReadiness;
  created_at: string;
}

export interface MasterStationDto {
  id: string;
  outlet_id: string;
  station_code: string;
  display_name: string;
  status: StationStatus;
  has_previous_hardware: boolean;
  hostname: string | null;
  os_info: string | null;
  app_version: string | null;
  last_ip: string | null;
  last_seen_at: string | null;
  paired_at: string | null;
  revoked_at: string | null;
  revoked_reason: string | null;
}

export interface MasterStationEventDto extends Record<string, unknown> {
  id: string;
  event_type: string;
  hostname: string | null;
  ip_address: string | null;
  actor_role: string | null;
  reason: string | null;
  created_at: string;
}

export interface MasterStationDetailResponse {
  station: MasterStationDto;
  events: MasterStationEventDto[];
}

export interface PairingLookupResponse {
  request_id: string;
  user_code_masked: string;
  hostname: string | null;
  os_info: string | null;
  app_version: string | null;
  ip_address: string | null;
  expires_at: string;
  is_same_hardware: boolean | null;
  current_station_status: StationStatus | null;
  current_station_code: string | null;
  current_hostname: string | null;
}

export interface PairingApprovalResponse {
  request_id: string;
  outlet_id: string;
  station_code: string;
  is_same_hardware: boolean;
  replaces_active: boolean;
  expires_at: string;
}

export interface LicenseTransactionDto {
  id: string;
  outlet_id: string;
  plan_code: string | null;
  plan_name: string | null;
  action: string;
  paid_months: number;
  bonus_months: number;
  extra_days: number;
  base_amount_minor: number;
  discount_minor: number;
  gst_amount_minor: number;
  total_amount_minor: number;
  is_comp: boolean;
  payment_mode: string | null;
  payment_reference: string | null;
  receipt_number: string | null;
  prev_valid_until: string | null;
  new_valid_until: string | null;
  notes: string | null;
  is_voided: boolean;
  void_reason: string | null;
  created_at: string;
}

export interface ReceiptDto {
  id: string;
  receipt_number: string;
  action: string;
  trade_name: string;
  legal_name: string;
  outlet_code: string;
  gstin: string | null;
  address_line1: string;
  city: string;
  state_name: string;
  pincode: string;
  phone: string;
  plan_name: string | null;
  paid_months: number;
  bonus_months: number;
  base_amount_minor: number;
  discount_minor: number;
  gst_amount_minor: number;
  total_amount_minor: number;
  is_comp: boolean;
  is_voided: boolean;
  void_reason: string | null;
  payment_mode: string | null;
  payment_reference: string | null;
  prev_valid_until: string | null;
  new_valid_until: string | null;
  notes: string | null;
  created_at: string;
}

export interface PairingAttemptDto {
  id: string;
  action: string;
  ip_address: string;
  code_prefix: string | null;
  outcome: string;
  attempted_at: string;
}

export interface AdminOverviewResponse {
  total_tenants: number;
  total_outlets: number;
  active_outlets: number;
  pending_activation_outlets: number;
  grace_period_outlets: number;
  expired_outlets: number;
  suspended_outlets: number;
  expiring_in_7_days: number;
  active_master_stations: number;
  mrr_minor: number;
  arr_minor: number;
}

export interface AdminTenantItem {
  id: string;
  code: string;
  legal_name: string;
  display_name: string;
  primary_email: string;
  primary_phone: string;
  outlets_count: number;
  active_outlets_count: number;
  is_active: boolean;
  created_at: string;
}

export interface AdminOutletListItem {
  id: string;
  tenant_id: string;
  tenant_name: string;
  outlet_code: string;
  trade_name: string;
  city: string;
  state_name: string;
  gstin: string | null;
  phone: string;
  master_station_code: string;
  master_station_status: StationStatus;
  license: LicenseSummary;
  readiness?: OutletReadiness;
  created_at: string;
}

export interface AdminOutletDetailResponse {
  outlet: {
    id: string;
    tenant_id: string;
    tenant_name: string;
    outlet_code: string;
    trade_name: string;
    legal_name: string;
    gstin: string | null;
    gst_state_code: string | null;
    pan_number: string | null;
    fssai_number: string | null;
    address_line1: string;
    city: string;
    state_name: string;
    pincode: string;
    phone: string;
    email: string | null;
    created_at: string;
  };
  license: LicenseSummary;
  history: LicenseTransactionDto[];
  master_station: MasterStationDto;
  station_events: MasterStationEventDto[];
}

export interface AuditLogDto {
  id: string;
  tenant_id: string | null;
  outlet_id: string | null;
  actor_user_id: string | null;
  actor_role: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  metadata_json: Record<string, unknown>;
  ip_address: string | null;
  created_at: string;
}

export interface RoleDto {
  id: string;
  name: string;
  description: string;
  is_super_role: boolean;
}

export interface StaffDto extends Record<string, unknown> {
  id: string;
  username: string;
  full_name: string;
  phone: string | null;
  role_id: string;
  role_name: string;
  outlet_ids: string[];
  is_active: boolean;
}

export interface OutletSettingsDto {
  outlet_id: string;
  gst_registration_type: string;
  tax_pricing_mode: string;
  round_off_mode: string;
  discount_base: string;
  invoice_number_template: string;
  kot_prefix: string;
  kot_daily_reset: boolean;
  kds_warning_min: number;
  kds_overdue_min: number;
  require_manager_approval_for_cancel: boolean;
  require_manager_approval_for_reprint: boolean;
  require_manager_approval_for_discount_bps: number;
  version: number;
}

export interface TaxGroupDto {
  id: string;
  name: string;
  tax_regime: string;
  is_inclusive: boolean;
  is_default: boolean;
}

export interface ModifierOptionDto {
  name: string;
  price_delta_minor: number;
  is_default?: boolean;
}

export interface ModifierGroupDto {
  name: string;
  min_select: number;
  max_select: number;
  options: ModifierOptionDto[];
}

export interface MenuCategoryDto {
  id: string;
  parent_id: string | null;
  name: string;
  description: string;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface OutletMergedMenuItemDto extends Record<string, unknown> {
  id: string;
  category_id: string;
  category_name: string;
  name: string;
  short_code: string | null;
  description: string;
  dietary_type: 'VEG' | 'NON_VEG' | 'EGG';
  base_price_minor: number;
  effective_price_minor: number;
  container_charge_minor: number;
  tax_group_id: string | null;
  hsn_sac_code: string | null;
  kitchen_station: string;
  modifiers_json: ModifierGroupDto[];
  is_available: boolean;
  is_active: boolean;
  has_override: boolean;
  version: number;
}

export interface ItemPriceOverrideDto {
  id: string;
  outlet_id: string;
  item_id: string;
  section_id: string | null;
  channel_code: string | null;
  price_minor: number;
}

export interface CatalogBundleDto {
  categories: MenuCategoryDto[];
  items: OutletMergedMenuItemDto[];
  price_overrides: ItemPriceOverrideDto[];
}

export interface FloorSectionDto {
  id: string;
  outlet_id: string;
  name: string;
  service_charge_enabled: boolean;
  service_charge_bps: number;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface DiningTableDto extends Record<string, unknown> {
  id: string;
  outlet_id: string;
  section_id: string;
  table_code: string;
  capacity: number;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface TablesBundleDto {
  sections: FloorSectionDto[];
  tables: DiningTableDto[];
}

export interface DailySalesPoint {
  date: string;
  bill_count: number;
  gross_sales_minor: number;
  tax_minor: number;
}

export interface ChannelBreakdownRow extends Record<string, unknown> {
  channel_code: string;
  order_count: number;
  gross_sales_minor: number;
}

export interface SalesSummaryResponse {
  from_date: string;
  to_date: string;
  bill_count: number;
  cancelled_count: number;
  gross_sales_minor: number;
  net_sales_minor: number;
  tax_total_minor: number;
  discount_total_minor: number;
  charges_total_minor: number;
  avg_bill_minor: number;
  total_variance_minor: number;
  channels: ChannelBreakdownRow[];
  daily: DailySalesPoint[];
}

export interface ItemMixRow extends Record<string, unknown> {
  item_name: string;
  category_name: string;
  dietary_type: string;
  qty_thousandths: number;
  gross_minor: number;
  void_count: number;
}

export interface TaxSlabRow extends Record<string, unknown> {
  label: string;
  rate_bps: number;
  taxable_minor: number;
  tax_minor: number;
}

export interface TaxReportResponse {
  from_date: string;
  to_date: string;
  b2c_bill_count: number;
  b2c_total_minor: number;
  b2b_bill_count: number;
  b2b_total_minor: number;
  total_tax_minor: number;
  slabs: TaxSlabRow[];
}

export interface TenderBreakdownRow extends Record<string, unknown> {
  tender_type: string;
  payment_type: string;
  tx_count: number;
  amount_minor: number;
  tip_minor: number;
}

export interface CashShiftReportRow extends Record<string, unknown> {
  id: string;
  opened_by_name: string;
  closed_by_name: string | null;
  status: string;
  opening_cash_minor: number;
  expected_cash_minor: number | null;
  counted_cash_minor: number | null;
  variance_minor: number | null;
  opened_at: string;
  closed_at: string | null;
}

export interface ZReportRow extends Record<string, unknown> {
  id: string;
  business_date: string;
  bill_count: number;
  bill_seq_min: string | null;
  bill_seq_max: string | null;
  grand_total_sum_minor: number;
  tax_total_minor: number;
  discount_total_minor: number;
  expected_cash_minor: number;
  counted_cash_minor: number;
  variance_minor: number;
  tender_breakdown_json: Record<string, number>;
  closed_by_name: string;
  created_at: string;
}
