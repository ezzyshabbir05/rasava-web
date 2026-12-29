import type { ComponentType, SVGProps } from 'react';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
  Activity01Icon as HI_Activity01Icon,
  Alert02Icon as HI_Alert02Icon,
  AlertCircleIcon as HI_AlertCircleIcon,
  Archive01Icon as HI_Archive01Icon,
  ArrowDown01Icon as HI_ArrowDown01Icon,
  ArrowLeft01Icon as HI_ArrowLeft01Icon,
  ArrowRight01Icon as HI_ArrowRight01Icon,
  ArrowUp01Icon as HI_ArrowUp01Icon,
  ArrowUpDownIcon as HI_ArrowUpDownIcon,
  BarChartIcon as HI_BarChartIcon,
  BookOpen01Icon as HI_BookOpen01Icon,
  Building03Icon as HI_Building03Icon,
  Calendar03Icon as HI_Calendar03Icon,
  Cancel01Icon as HI_Cancel01Icon,
  CancelCircleIcon as HI_CancelCircleIcon,
  ChartGanttIcon as HI_ChartGanttIcon,
  CheckListIcon as HI_CheckListIcon,
  CheckmarkCircle02Icon as HI_CheckmarkCircle02Icon,
  CircleIcon as HI_CircleIcon,
  Clock01Icon as HI_Clock01Icon,
  ComputerIcon as HI_ComputerIcon,
  Copy01Icon as HI_Copy01Icon,
  CreditCardIcon as HI_CreditCardIcon,
  DashboardSquare01Icon as HI_DashboardSquare01Icon,
  Delete02Icon as HI_Delete02Icon,
  Download01Icon as HI_Download01Icon,
  DragDropVerticalIcon as HI_DragDropVerticalIcon,
  File02Icon as HI_File02Icon,
  FloppyDiskIcon as HI_FloppyDiskIcon,
  Folder01Icon as HI_Folder01Icon,
  FolderAddIcon as HI_FolderAddIcon,
  InboxIcon as HI_InboxIcon,
  InformationCircleIcon as HI_InformationCircleIcon,
  Invoice01Icon as HI_Invoice01Icon,
  KanbanIcon as HI_KanbanIcon,
  Key01Icon as HI_Key01Icon,
  LaptopIcon as HI_LaptopIcon,
  Link01Icon as HI_Link01Icon,
  Link02Icon as HI_Link02Icon,
  LinkBackwardIcon as HI_LinkBackwardIcon,
  Loading03Icon as HI_Loading03Icon,
  LockIcon as HI_LockIcon,
  Logout01Icon as HI_Logout01Icon,
  Mail01Icon as HI_Mail01Icon,
  MinusSignIcon as HI_MinusSignIcon,
  Moon02Icon as HI_Moon02Icon,
  MoreHorizontalIcon as HI_MoreHorizontalIcon,
  Notification01Icon as HI_Notification01Icon,
  PackageIcon as HI_PackageIcon,
  PauseCircleIcon as HI_PauseCircleIcon,
  PencilEdit02Icon as HI_PencilEdit02Icon,
  PlusSignIcon as HI_PlusSignIcon,
  PrinterIcon as HI_PrinterIcon,
  QrCodeIcon as HI_QrCodeIcon,
  RefreshIcon as HI_RefreshIcon,
  Restaurant01Icon as HI_Restaurant01Icon,
  RotateLeft01Icon as HI_RotateLeft01Icon,
  RotateRight01Icon as HI_RotateRight01Icon,
  ScrollIcon as HI_ScrollIcon,
  Search01Icon as HI_Search01Icon,
  Settings01Icon as HI_Settings01Icon,
  Share01Icon as HI_Share01Icon,
  Shield01Icon as HI_Shield01Icon,
  ShieldCheckIcon as HI_ShieldCheckIcon,
  ShoppingBag01Icon as HI_ShoppingBag01Icon,
  ShoppingCart01Icon as HI_ShoppingCart01Icon,
  SidebarLeftIcon as HI_SidebarLeftIcon,
  SmartPhone01Icon as HI_SmartPhone01Icon,
  SquareIcon as HI_SquareIcon,
  Store01Icon as HI_Store01Icon,
  Sun03Icon as HI_Sun03Icon,
  Tag01Icon as HI_Tag01Icon,
  Tick02Icon as HI_Tick02Icon,
  TickDouble02Icon as HI_TickDouble02Icon,
  TradeDownIcon as HI_TradeDownIcon,
  TradeUpIcon as HI_TradeUpIcon,
  Undo02Icon as HI_Undo02Icon,
  UnfoldMoreIcon as HI_UnfoldMoreIcon,
  UserCheck01Icon as HI_UserCheck01Icon,
  UserGroupIcon as HI_UserGroupIcon,
  UserIcon as HI_UserIcon,
  UserRemove01Icon as HI_UserRemove01Icon,
  ViewIcon as HI_ViewIcon,
  ViewOffIcon as HI_ViewOffIcon,
  Wallet01Icon as HI_Wallet01Icon,
} from '@hugeicons/core-free-icons';

export type IconProps = Omit<SVGProps<SVGSVGElement>, 'color'> & {
  size?: number | string;
  color?: string;
  absoluteStrokeWidth?: boolean;
};

export type LucideProps = IconProps;
export type LucideIcon = ComponentType<IconProps>;

function createIcon(iconData: IconSvgElement, displayName: string): ComponentType<IconProps> {
  const Icon = ({ size = 24, strokeWidth = 1.8, color = 'currentColor', absoluteStrokeWidth, ...props }: IconProps) => {
    const sw = typeof strokeWidth === 'number' ? strokeWidth : Number(strokeWidth) || 1.8;
    return (
      <HugeiconsIcon
        icon={iconData}
        size={size}
        strokeWidth={sw}
        color={color}
        absoluteStrokeWidth={absoluteStrokeWidth}
        {...props}
      />
    );
  };
  Icon.displayName = displayName;
  return Icon;
}

export const ActivityIcon = createIcon(HI_Activity01Icon, 'ActivityIcon');
export const AlertCircleIcon = createIcon(HI_AlertCircleIcon, 'AlertCircleIcon');
export const AlertTriangleIcon = createIcon(HI_Alert02Icon, 'AlertTriangleIcon');
export const ArchiveIcon = createIcon(HI_Archive01Icon, 'ArchiveIcon');
export const ArrowDownIcon = createIcon(HI_ArrowDown01Icon, 'ArrowDownIcon');
export const ArrowRightIcon = createIcon(HI_ArrowRight01Icon, 'ArrowRightIcon');
export const ArrowUpDownIcon = createIcon(HI_ArrowUpDownIcon, 'ArrowUpDownIcon');
export const ArrowUpIcon = createIcon(HI_ArrowUp01Icon, 'ArrowUpIcon');
export const BarChart3Icon = createIcon(HI_BarChartIcon, 'BarChart3Icon');
export const BellIcon = createIcon(HI_Notification01Icon, 'BellIcon');
export const BookOpenTextIcon = createIcon(HI_BookOpen01Icon, 'BookOpenTextIcon');
export const Building2Icon = createIcon(HI_Building03Icon, 'Building2Icon');
export const CalendarClockIcon = createIcon(HI_Calendar03Icon, 'CalendarClockIcon');
export const ChartGanttIcon = createIcon(HI_ChartGanttIcon, 'ChartGanttIcon');
export const Check = createIcon(HI_Tick02Icon, 'Check');
export const CheckCheckIcon = createIcon(HI_TickDouble02Icon, 'CheckCheckIcon');
export const CheckCircle2Icon = createIcon(HI_CheckmarkCircle02Icon, 'CheckCircle2Icon');
export const CheckIcon = createIcon(HI_Tick02Icon, 'CheckIcon');
export const ChevronDownIcon = createIcon(HI_ArrowDown01Icon, 'ChevronDownIcon');
export const ChevronLeftIcon = createIcon(HI_ArrowLeft01Icon, 'ChevronLeftIcon');
export const ChevronRight = createIcon(HI_ArrowRight01Icon, 'ChevronRight');
export const ChevronRightIcon = createIcon(HI_ArrowRight01Icon, 'ChevronRightIcon');
export const ChevronUpIcon = createIcon(HI_ArrowUp01Icon, 'ChevronUpIcon');
export const ChevronsUpDownIcon = createIcon(HI_UnfoldMoreIcon, 'ChevronsUpDownIcon');
export const CircleCheckIcon = createIcon(HI_CheckmarkCircle02Icon, 'CircleCheckIcon');
export const CircleIcon = createIcon(HI_CircleIcon, 'CircleIcon');
export const CirclePause = createIcon(HI_PauseCircleIcon, 'CirclePause');
export const CircleXIcon = createIcon(HI_CancelCircleIcon, 'CircleXIcon');
export const ClipboardCheckIcon = createIcon(HI_CheckListIcon, 'ClipboardCheckIcon');
export const ClockIcon = createIcon(HI_Clock01Icon, 'ClockIcon');
export const CopyIcon = createIcon(HI_Copy01Icon, 'CopyIcon');
export const CreditCardIcon = createIcon(HI_CreditCardIcon, 'CreditCardIcon');
export const DownloadIcon = createIcon(HI_Download01Icon, 'DownloadIcon');
export const Edit3Icon = createIcon(HI_PencilEdit02Icon, 'Edit3Icon');
export const EllipsisIcon = createIcon(HI_MoreHorizontalIcon, 'EllipsisIcon');
export const Eye = createIcon(HI_ViewIcon, 'Eye');
export const EyeIcon = createIcon(HI_ViewIcon, 'EyeIcon');
export const EyeOffIcon = createIcon(HI_ViewOffIcon, 'EyeOffIcon');
export const FileTextIcon = createIcon(HI_File02Icon, 'FileTextIcon');
export const FolderIcon = createIcon(HI_Folder01Icon, 'FolderIcon');
export const FolderPlusIcon = createIcon(HI_FolderAddIcon, 'FolderPlusIcon');
export const GripVerticalIcon = createIcon(HI_DragDropVerticalIcon, 'GripVerticalIcon');
export const InboxIcon = createIcon(HI_InboxIcon, 'InboxIcon');
export const InfoIcon = createIcon(HI_InformationCircleIcon, 'InfoIcon');
export const KanbanIcon = createIcon(HI_KanbanIcon, 'KanbanIcon');
export const KeyRoundIcon = createIcon(HI_Key01Icon, 'KeyRoundIcon');
export const LaptopIcon = createIcon(HI_LaptopIcon, 'LaptopIcon');
export const LayoutDashboardIcon = createIcon(HI_DashboardSquare01Icon, 'LayoutDashboardIcon');
export const Link2Icon = createIcon(HI_Link02Icon, 'Link2Icon');
export const LinkIcon = createIcon(HI_Link01Icon, 'LinkIcon');
export const Loader2Icon = createIcon(HI_Loading03Icon, 'Loader2Icon');
export const LockIcon = createIcon(HI_LockIcon, 'LockIcon');
export const LogOutIcon = createIcon(HI_Logout01Icon, 'LogOutIcon');
export const MailIcon = createIcon(HI_Mail01Icon, 'MailIcon');
export const MinusIcon = createIcon(HI_MinusSignIcon, 'MinusIcon');
export const MonitorIcon = createIcon(HI_ComputerIcon, 'MonitorIcon');
export const MonitorSmartphoneIcon = createIcon(HI_SmartPhone01Icon, 'MonitorSmartphoneIcon');
export const Moon = createIcon(HI_Moon02Icon, 'Moon');
export const MoonIcon = createIcon(HI_Moon02Icon, 'MoonIcon');
export const MoreHorizontal = createIcon(HI_MoreHorizontalIcon, 'MoreHorizontal');
export const MoreHorizontalIcon = createIcon(HI_MoreHorizontalIcon, 'MoreHorizontalIcon');
export const OctagonXIcon = createIcon(HI_CancelCircleIcon, 'OctagonXIcon');
export const PackageIcon = createIcon(HI_PackageIcon, 'PackageIcon');
export const PanelLeftIcon = createIcon(HI_SidebarLeftIcon, 'PanelLeftIcon');
export const PlusIcon = createIcon(HI_PlusSignIcon, 'PlusIcon');
export const PrinterIcon = createIcon(HI_PrinterIcon, 'PrinterIcon');
export const QrCodeIcon = createIcon(HI_QrCodeIcon, 'QrCodeIcon');
export const ReceiptIcon = createIcon(HI_Invoice01Icon, 'ReceiptIcon');
export const RefreshCwIcon = createIcon(HI_RefreshIcon, 'RefreshCwIcon');
export const RotateCcwIcon = createIcon(HI_RotateLeft01Icon, 'RotateCcwIcon');
export const RotateCwIcon = createIcon(HI_RotateRight01Icon, 'RotateCwIcon');
export const SaveIcon = createIcon(HI_FloppyDiskIcon, 'SaveIcon');
export const ScrollTextIcon = createIcon(HI_ScrollIcon, 'ScrollTextIcon');
export const SearchIcon = createIcon(HI_Search01Icon, 'SearchIcon');
export const SettingsIcon = createIcon(HI_Settings01Icon, 'SettingsIcon');
export const ShareIcon = createIcon(HI_Share01Icon, 'ShareIcon');
export const ShieldAlertIcon = createIcon(HI_Shield01Icon, 'ShieldAlertIcon');
export const ShieldCheckIcon = createIcon(HI_ShieldCheckIcon, 'ShieldCheckIcon');
export const ShoppingBagIcon = createIcon(HI_ShoppingBag01Icon, 'ShoppingBagIcon');
export const ShoppingCartIcon = createIcon(HI_ShoppingCart01Icon, 'ShoppingCartIcon');
export const SquareIcon = createIcon(HI_SquareIcon, 'SquareIcon');
export const StoreIcon = createIcon(HI_Store01Icon, 'StoreIcon');
export const Sun = createIcon(HI_Sun03Icon, 'Sun');
export const SunIcon = createIcon(HI_Sun03Icon, 'SunIcon');
export const TagIcon = createIcon(HI_Tag01Icon, 'TagIcon');
export const Trash2Icon = createIcon(HI_Delete02Icon, 'Trash2Icon');
export const TrendingDownIcon = createIcon(HI_TradeDownIcon, 'TrendingDownIcon');
export const TrendingUpIcon = createIcon(HI_TradeUpIcon, 'TrendingUpIcon');
export const TriangleAlert = createIcon(HI_Alert02Icon, 'TriangleAlert');
export const TriangleAlertIcon = createIcon(HI_Alert02Icon, 'TriangleAlertIcon');
export const Undo2Icon = createIcon(HI_Undo02Icon, 'Undo2Icon');
export const UnlinkIcon = createIcon(HI_LinkBackwardIcon, 'UnlinkIcon');
export const UserCheckIcon = createIcon(HI_UserCheck01Icon, 'UserCheckIcon');
export const UserIcon = createIcon(HI_UserIcon, 'UserIcon');
export const UserMinusIcon = createIcon(HI_UserRemove01Icon, 'UserMinusIcon');
export const UsersIcon = createIcon(HI_UserGroupIcon, 'UsersIcon');
export const UtensilsCrossedIcon = createIcon(HI_Restaurant01Icon, 'UtensilsCrossedIcon');
export const WalletIcon = createIcon(HI_Wallet01Icon, 'WalletIcon');
export const XIcon = createIcon(HI_Cancel01Icon, 'XIcon');
