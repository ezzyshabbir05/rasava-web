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

export type OutletType =
  | 'DINE_IN'
  | 'QSR'
  | 'CAFE'
  | 'CLOUD_KITCHEN'
  | 'BAR'
  | 'BAKERY'
  | 'FOOD_COURT';

export const OUTLET_TYPE_OPTIONS: Array<{ value: OutletType; label: string; description: string; recommendsTables: boolean }> = [
  { value: 'DINE_IN', label: 'Dine-In Restaurant', description: 'Table service, sections, takeaway & delivery', recommendsTables: true },
  { value: 'QSR', label: 'Quick Service (QSR)', description: 'Fast counter billing, takeaway & delivery', recommendsTables: false },
  { value: 'CAFE', label: 'Cafe / Bistro', description: 'Counter & light table service', recommendsTables: true },
  { value: 'CLOUD_KITCHEN', label: 'Cloud Kitchen', description: 'Delivery & takeaway only (no dining tables)', recommendsTables: false },
  { value: 'BAR', label: 'Bar / Pub / Lounge', description: 'Table service with bar & kitchen stations', recommendsTables: true },
  { value: 'BAKERY', label: 'Bakery / Sweet Shop', description: 'Fast retail counter & parcel billing', recommendsTables: false },
  { value: 'FOOD_COURT', label: 'Food Court', description: 'Token / counter service with optional seating', recommendsTables: true },
];

export interface OutletReadiness {
  setup_completed: boolean;
  outlet_type: OutletType;
  tables_recommended: boolean;
  enabled_channels_count: number;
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
  outlet_type: OutletType;
  setup_completed_at: string | null;
  setup_step: number;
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
  fiscal_year_start_month: number;
  day_cutoff_hour: number;
  is_active: boolean;
  master_station_code: string;
  master_station_status: StationStatus;
  license: LicenseSummary;
  readiness?: OutletReadiness;
  created_at: string;
}

export interface HoOverviewDto {
  total_outlets: number;
  active_licenses: number;
  setup_pending_outlets: number;
  live_master_stations: number;
  total_staff: number;
  total_menu_items: number;
  outlets: OutletDto[];
}

export interface OutletChannelConfigDto {
  code: string;
  label: string;
  requires_table: boolean;
  requires_address: boolean;
  requires_phone: boolean;
  is_enabled: boolean;
  display_order: number;
}

export interface OutletPaymentMethodConfigDto {
  code: string;
  name: string;
  is_credit_account: boolean;
  requires_reference: boolean;
  requires_customer: boolean;
  is_enabled: boolean;
  display_order: number;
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
  is_complimentary: boolean;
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
  is_complimentary: boolean;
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
  created_at: string;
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
  metadata: Record<string, unknown>;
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
  rounding_mode: string;
  discount_base: string;
  invoice_number_template: string;
  kot_prefix: string;
  kot_daily_reset: boolean;
  kds_warning_minutes: number;
  kds_overdue_minutes: number;
  require_approval_for_cancel: boolean;
  require_approval_for_reprint: boolean;
  max_self_discount_bps: number;
  upi_vpa: string | null;
  upi_payee_name: string | null;
  receipt_header: string;
  receipt_footer: string;
  print_upi_qr: boolean;
  auto_print_kot: boolean;
  auto_print_bill: boolean;
  version: number;
}

export interface TaxGroupDto {
  id: string;
  name: string;
  tax_regime: string;
  is_inclusive: boolean;
  is_default: boolean;
}

export interface MenuScheduleWindow {
  days?: number[];
  start: string;
  end: string;
}

export interface MenuScheduleDto {
  windows: MenuScheduleWindow[];
}

export interface MenuCategoryDto {
  id: string;
  outlet_id: string;
  name: string;
  description: string;
  image_url: string | null;
  availability_schedule: MenuScheduleDto | null;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface KitchenStationDto {
  id: string;
  outlet_id: string;
  code: string;
  name: string;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface AddonGroupDto {
  id: string;
  outlet_id: string;
  menu_item_id: string;
  menu_item_variation_id: string | null;
  name: string;
  min_select: number;
  max_select: number;
  allow_multiple_per_option: boolean;
  max_quantity_per_option: number;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface AddonItemDto {
  id: string;
  outlet_id: string;
  addon_group_id: string;
  name: string;
  dietary_type: 'VEG' | 'NON_VEG' | 'EGG';
  price_minor: number;
  is_default: boolean;
  is_available: boolean;
  auto_turn_on_at: string | null;
  is_active: boolean;
  display_order: number;
  version: number;
}

export interface MenuItemDto extends Record<string, unknown> {
  id: string;
  outlet_id: string;
  category_id: string;
  category_name: string;
  name: string;
  short_code: string | null;
  description: string;
  image_url: string | null;
  item_type: 'SINGLE' | 'COMBO';
  item_kind: 'PREPARED' | 'PACKAGED';
  dietary_type: 'VEG' | 'NON_VEG' | 'EGG';
  tags: string[];
  order_types: string[];
  prep_time_minutes: number | null;
  allow_decimals: boolean;
  unit_label: string;
  base_price_minor: number;
  packing_charge_minor: number;
  packing_charge_mode: 'PER_ITEM' | 'FLAT';
  tax_group_id: string | null;
  is_tax_inclusive: boolean | null;
  hsn_sac_code: string | null;
  kitchen_station: string;
  availability_schedule: MenuScheduleDto | null;
  external_code: string | null;
  has_variations: boolean;
  has_variation_addons: boolean;
  is_favorite: boolean;
  is_discountable: boolean;
  is_open_price: boolean;
  is_available: boolean;
  auto_turn_on_at: string | null;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface ItemVariationDto {
  id: string;
  outlet_id: string;
  menu_item_id: string;
  name: string;
  short_code: string | null;
  sku: string | null;
  price_minor: number;
  packing_charge_minor: number | null;
  tax_group_id: string | null;
  kitchen_station: string | null;
  is_default: boolean;
  is_available: boolean;
  auto_turn_on_at: string | null;
  is_active: boolean;
  display_order: number;
  version: number;
}

export interface ComboGroupDto {
  id: string;
  combo_menu_item_id: string;
  name: string;
  min_select: number;
  max_select: number;
  display_order: number;
}

export interface ComboGroupItemDto {
  id: string;
  combo_group_id: string;
  menu_item_id: string;
  menu_item_variation_id: string | null;
  price_delta_minor: number;
  is_default: boolean;
  display_order: number;
}

export interface ItemPriceOverrideDto {
  id: string;
  outlet_id: string;
  menu_item_id: string;
  menu_item_variation_id: string | null;
  section_id: string | null;
  channel_code: string | null;
  price_minor: number;
}

export interface CatalogBundleDto {
  categories: MenuCategoryDto[];
  addon_groups: AddonGroupDto[];
  addon_items: AddonItemDto[];
  items: MenuItemDto[];
  menu_item_variations: ItemVariationDto[];
  menu_item_combo_groups: ComboGroupDto[];
  menu_item_combo_options: ComboGroupItemDto[];
  price_overrides: ItemPriceOverrideDto[];
}

export const DIETARY_OPTIONS = [
  { value: 'VEG', label: 'Vegetarian (VEG)' },
  { value: 'NON_VEG', label: 'Non-Vegetarian (NON-VEG)' },
  { value: 'EGG', label: 'Egg (EGG)' },
];

export const MENU_TAG_OPTIONS = [
  { value: 'JAIN', label: 'Jain' },
  { value: 'VEGAN', label: 'Vegan' },
  { value: 'SPICY', label: 'Spicy' },
  { value: 'MILD', label: 'Mild' },
  { value: 'GLUTEN_FREE', label: 'Gluten Free' },
  { value: 'BESTSELLER', label: 'Bestseller' },
  { value: 'CHEF_SPECIAL', label: 'Chef Special' },
  { value: 'NEW', label: 'New' },
  { value: 'CONTAINS_NUTS', label: 'Contains Nuts' },
  { value: 'DAIRY', label: 'Dairy' },
];

export const ORDER_TYPE_OPTIONS = [
  { value: 'DINE_IN', label: 'Dine-In' },
  { value: 'TAKEAWAY', label: 'Takeaway' },
  { value: 'DELIVERY', label: 'Delivery' },
];

export const UNIT_LABEL_OPTIONS = [
  { value: 'pcs', label: 'Pieces (pcs)' },
  { value: 'plate', label: 'Plate' },
  { value: 'portion', label: 'Portion' },
  { value: 'box', label: 'Box' },
  { value: 'kg', label: 'Kilogram (kg)' },
  { value: 'g', label: 'Gram (g)' },
  { value: 'l', label: 'Litre (l)' },
  { value: 'ml', label: 'Millilitre (ml)' },
];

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
  seat_capacity: number;
  display_order: number;
  is_active: boolean;
  version: number;
}

export interface FloorplanSummaryDto {
  total_sections: number;
  active_sections: number;
  total_tables: number;
  active_tables: number;
  total_seats: number;
  active_seats: number;
  service_charge_sections: number;
  tables_with_active_orders: number;
}

export interface FloorSectionStatsDto {
  table_count: number;
  active_table_count: number;
  total_seats: number;
  active_seats: number;
  price_override_count: number;
  active_order_count: number;
}

export interface TablesBundleDto {
  sections: FloorSectionDto[];
  tables: DiningTableDto[];
  summary?: FloorplanSummaryDto;
  section_stats?: Record<string, FloorSectionStatsDto>;
  table_active_orders?: Record<string, number>;
}

export interface BulkCreateTablesResponse {
  created: number;
  skipped: number;
  skipped_codes: string[];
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
  quantity_thousandths: number;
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
  tender_breakdown: Record<string, number>;
  closed_by_name: string;
  created_at: string;
}

export interface Gstr1B2bRow {
  invoice_number: string;
  invoice_date: string;
  buyer_gstin: string;
  place_of_supply: string;
  rate_pct: number;
  taxable_minor: number;
  tax_minor: number;
  invoice_value_minor: number;
}

export interface Gstr1B2csRow {
  place_of_supply: string;
  rate_pct: number;
  taxable_minor: number;
  tax_minor: number;
  cgst_minor: number;
  sgst_minor: number;
}

export interface Gstr1CdnRow {
  note_number: string;
  note_date: string;
  original_invoice_number: string | null;
  buyer_gstin: string | null;
  taxable_minor: number;
  tax_minor: number;
  note_value_minor: number;
}

export interface Gstr1HsnRow {
  hsn_sac: string;
  rate_pct: number;
  quantity_thousandths: number;
  taxable_minor: number;
  tax_minor: number;
  total_value_minor: number;
}

export interface MissingHsnItem {
  item_name: string;
  status: string;
  applied_code: string;
}

export interface Gstr1ReportResponse {
  from_date: string;
  to_date: string;
  place_of_supply: string;
  b2b: Gstr1B2bRow[];
  b2cs: Gstr1B2csRow[];
  cdnr: Gstr1CdnRow[];
  cdnur: Gstr1CdnRow[];
  hsn: Gstr1HsnRow[];
  missing_hsn_items: MissingHsnItem[];
  docs: {
    invoice_from: string | null;
    invoice_to: string | null;
    total_issued: number;
    cancelled: number;
    credit_notes_issued: number;
  };
}

export interface LeakageActorRow {
  actor_name: string;
  action: string;
  event_count: number;
}

export interface LeakageReportResponse {
  from_date: string;
  to_date: string;
  discount_total_minor: number;
  cancelled_bills_minor: number;
  refund_credit_notes_minor: number;
  total_reprints: number;
  voided_items_count: number;
  complimentary_value_minor: number;
  by_actor: LeakageActorRow[];
}

export interface PeakHourCell {
  day_of_week: number;
  hour_ist: number;
  bill_count: number;
  gross_sales_minor: number;
}

export interface PeakHoursResponse {
  from_date: string;
  to_date: string;
  max_gross_sales_minor: number;
  cells: PeakHourCell[];
}

export interface AccountingJournalRow {
  date: string;
  voucher_type: string;
  ledger_name: string;
  subtotal_minor: number;
  discount_minor: number;
  charges_minor: number;
  cgst_minor: number;
  sgst_minor: number;
  round_off_minor: number;
  total_minor: number;
}

export interface AccountingExportResponse {
  from_date: string;
  to_date: string;
  rows: AccountingJournalRow[];
}

export interface StockValuationCategoryRow {
  category: string;
  material_count: number;
  low_stock_count: number;
  valuation_minor: number;
}

export interface StockValuationResponse {
  total_valuation_minor: number;
  low_stock_count: number;
  by_category: StockValuationCategoryRow[];
}

export interface PurchaseOrderSummaryDto {
  id: string;
  po_number: string;
  supplier_name?: string;
  status: string;
  expected_date?: string | null;
  total_minor?: number;
  created_at?: string;
}

export interface HoOutletRankingRow {
  outlet_id: string;
  outlet_code: string;
  trade_name: string;
  city: string;
  bill_count: number;
  gross_sales_minor: number;
  net_sales_minor: number;
  tax_minor: number;
  discount_minor: number;
  refund_minor: number;
  cancelled_count: number;
  avg_bill_minor: number;
  cogs_minor: number;
  food_cost_pct: number;
}

export interface HoReportsSummaryResponse {
  from_date: string;
  to_date: string;
  bill_count: number;
  gross_sales_minor: number;
  net_sales_minor: number;
  tax_total_minor: number;
  discount_total_minor: number;
  refund_total_minor: number;
  cancelled_count: number;
  avg_bill_minor: number;
  cogs_minor: number;
  food_cost_pct: number;
  outlets: HoOutletRankingRow[];
  daily: Array<{
    date: string;
    bill_count: number;
    gross_sales_minor: number;
  }>;
}
