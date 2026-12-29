import {
  ArchiveIcon,
  BellIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  CircleXIcon,
  EllipsisIcon,
  InboxIcon,
  MailIcon,
  MonitorIcon,
  MoonIcon,
  PanelLeftIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
  Undo2Icon,
  type LucideProps,
} from '@/components/icons';
import type { ComponentType } from 'react';

const LUCIDE_MAP: Record<string, ComponentType<LucideProps>> = {
  ArchiveIcon,
  BellIcon,
  CheckCheckIcon,
  CheckIcon,
  ChevronDownIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsUpDownIcon,
  CircleXIcon,
  EllipsisIcon,
  InboxIcon,
  MailIcon,
  MonitorIcon,
  MoonIcon,
  PanelLeftIcon,
  SearchIcon,
  SettingsIcon,
  SunIcon,
  Undo2Icon,
};

export interface IconPlaceholderProps extends LucideProps {
  lucide: string;
  tabler?: string;
  hugeicons?: string;
  phosphor?: string;
  remixicon?: string;
}

export function IconPlaceholder({
  lucide,
  tabler: _tabler,
  hugeicons: _hugeicons,
  phosphor: _phosphor,
  remixicon: _remixicon,
  ...props
}: IconPlaceholderProps) {
  const Icon = LUCIDE_MAP[lucide] ?? EllipsisIcon;
  return <Icon {...props} />;
}
