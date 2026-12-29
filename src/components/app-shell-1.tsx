'use client'

import {
  ActivityIcon,
  ChartGanttIcon,
  FolderIcon,
  InboxIcon,
  KanbanIcon,
  LogOutIcon,
  PlusIcon,
  RotateCwIcon,
  SettingsIcon,
  ShareIcon,
  UserIcon,
  UsersIcon,
} from '@/components/icons'
import { type ReactNode, useId, useState } from 'react'

import {
  AppShell,
  AppShellHeader,
  AppShellPageHeader,
  AppShellSearch,
  AppShellSidebar,
  AppShellUser,
  type AppShellWorkspace,
  AppShellWorkspaces,
} from '@/components/kino/app-shell/app-shell'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/kino/avatar'
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from '@/components/kino/breadcrumb'
import { Button } from '@/components/kino/button'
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
} from '@/components/kino/command'
import {
  NotificationCenter,
  type NotificationItem,
  NotificationSettingsLink,
} from '@/components/kino/notification-center/notification-center'
import {
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSection,
  SidebarMenuSectionTrigger,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from '@/components/kino/sidebar'
import { Skeleton, SkeletonText } from '@/components/kino/skeleton'
import {
  UserMenuItem,
  UserMenuItemIcon,
  UserMenuSeparator,
  UserMenuTheme,
} from '@/components/kino/user-menu'

import { isoInstant } from '@/lib/dates'
import { pageGutterClassName } from '@/lib/gutter'
import { cn } from '@/lib/utils'

interface Page {
  id: string
  label: string
  icon?: ReactNode
  count?: number
}

const MAIN: Page[] = [
  { id: 'inbox', label: 'Inbox', icon: <InboxIcon />, count: 12 },
  { id: 'my-issues', label: 'My issues', icon: <KanbanIcon />, count: 4 },
  { id: 'activity', label: 'Activity', icon: <ActivityIcon /> },
]

const PROJECTS: Page[] = [
  { id: 'q4-launch', label: 'Q4 launch' },
  { id: 'billing-revamp', label: 'Billing revamp' },
  { id: 'mobile-app', label: 'Mobile app' },
  { id: 'design-system', label: 'Design system' },
]

const WORKSPACE: Page[] = [
  { id: 'cycles', label: 'Cycles', icon: <RotateCwIcon /> },
  { id: 'roadmap', label: 'Roadmap', icon: <ChartGanttIcon /> },
  { id: 'team', label: 'Team', icon: <UsersIcon /> },
]

const PAGES = [...MAIN, ...PROJECTS, ...WORKSPACE]

/** Each person's photo on kinoui.com. */
const photos: Record<string, string> = {
  'Maya Chen': '10',
  'Tomás Alvarez': '21',
  'Priya Raman': '23',
  'Amara Okafor': '04',
}

function Photo({ name, size = 'sm' }: { name: string; size?: 'sm' | 'default' }) {
  return (
    <Avatar size={size}>
      {photos[name] ? (
        <AvatarImage src={`https://kinoui.com/avatars/${photos[name]}.webp`} alt='' />
      ) : null}
      <AvatarFallback>
        {name
          .split(' ')
          .map((word) => word[0])
          .join('')}
      </AvatarFallback>
    </Avatar>
  )
}

/** Kino's mark, in the text colour. */
function LogoMark() {
  const id = useId()
  return (
    <svg viewBox='0 0 84.6 90' aria-hidden className='h-3.5 w-auto shrink-0'>
      <mask id={id}>
        <g fill='none' strokeWidth='18' strokeLinecap='round' strokeLinejoin='round'>
          <path
            d='M75.6 9 L39.6 45 L75.6 81'
            className='stroke-[#727272] dark:stroke-[#4d4d4d]'
          />
          <path
            d='M60.3 9 L24.3 45 L60.3 81'
            className='stroke-[#bcbcbc] dark:stroke-[#959595]'
          />
          <path d='M45 9 L9 45 L45 81' stroke='white' />
        </g>
      </mask>
      <rect width='84.6' height='90' fill='currentColor' mask={`url(#${id})`} />
    </svg>
  )
}

const WORKSPACES: AppShellWorkspace[] = [
  {
    value: 'kino',
    name: 'Kino',
    description: 'Team plan',
    logo: (
      <span className='bg-foreground text-background flex size-(--control-height-sm) items-center justify-center rounded-(--control-radius-sm)'>
        <LogoMark />
      </span>
    ),
  },
  {
    value: 'labs',
    name: 'Kino Labs',
    description: 'Free',
    logo: (
      <span className='bg-primary/15 text-primary flex size-(--control-height-sm) items-center justify-center rounded-(--control-radius-sm)'>
        <LogoMark />
      </span>
    ),
  },
]

const ago = (minutes: number) => isoInstant(Date.now() - minutes * 60_000)

function notifications(): NotificationItem[] {
  return [
    {
      id: 'assign-482',
      at: ago(4),
      read: false,
      media: <Photo name='Maya Chen' size='default' />,
      title: 'Maya Chen assigned you KN-482 Invoice totals round the tax twice',
      href: '/issues/KN-482',
    },
    {
      id: 'mention-roadmap',
      at: ago(38),
      read: false,
      media: <Photo name='Tomás Alvarez' size='default' />,
      title: 'Tomás Alvarez mentioned you in Q4 roadmap',
      href: '/projects/q4-launch',
    },
    {
      id: 'comment-475',
      at: ago(26 * 60),
      read: true,
      media: <Photo name='Priya Raman' size='default' />,
      title: 'Priya Raman commented on KN-475 Onboarding checklist forgets skipped steps',
      href: '/issues/KN-475',
    },
  ]
}

function Workspaces() {
  return (
    <AppShellWorkspaces workspaces={WORKSPACES}>
      <UserMenuItem>
        <UserMenuItemIcon>
          <PlusIcon />
        </UserMenuItemIcon>
        Create a workspace
      </UserMenuItem>
    </AppShellWorkspaces>
  )
}

function Account() {
  return (
    <AppShellUser
      name='Amara Okafor'
      email='amara@kinoui.com'
      avatar={<Photo name='Amara Okafor' />}
    >
      <UserMenuItem>
        <UserMenuItemIcon>
          <UserIcon />
        </UserMenuItemIcon>
        Profile
      </UserMenuItem>
      <UserMenuItem>
        <UserMenuItemIcon>
          <SettingsIcon />
        </UserMenuItemIcon>
        Settings
      </UserMenuItem>
      <UserMenuSeparator />
      <UserMenuTheme />
      <UserMenuSeparator />
      <UserMenuItem>
        <UserMenuItemIcon>
          <LogOutIcon />
        </UserMenuItemIcon>
        Sign out
      </UserMenuItem>
    </AppShellUser>
  )
}

function PageLink({
  page,
  current,
  onGo,
}: {
  page: Page
  current: string
  onGo: (id: string) => void
}) {
  return (
    <SidebarMenuButton
      isActive={current === page.id}
      tooltip={page.label}
      render={<a href={`#${page.id}`} onClick={() => onGo(page.id)} />}
    >
      {page.icon}
      <span>{page.label}</span>
      {page.count ? <SidebarMenuBadge>{page.count}</SidebarMenuBadge> : null}
    </SidebarMenuButton>
  )
}

function Trail({ current }: { current: string }) {
  const project = PROJECTS.some((page) => page.id === current)
  return (
    <Breadcrumb>
      <BreadcrumbList>
        {project ? (
          <>
            <BreadcrumbItem className='@max-md/app-shell-header:hidden'>
              <BreadcrumbLink href='#projects'>Projects</BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className='@max-md/app-shell-header:hidden' />
          </>
        ) : null}
        <BreadcrumbItem>
          <BreadcrumbPage>
            {PAGES.find((page) => page.id === current)?.label}
          </BreadcrumbPage>
        </BreadcrumbItem>
      </BreadcrumbList>
    </Breadcrumb>
  )
}

/** How long each row's title is, so the rows read as a list of different things. */
const TITLE_WIDTHS = ['w-3/4', 'w-1/2', 'w-2/3', 'w-2/5', 'w-3/5'] as const

/** The page's content, standing in as a list still loading. */
function PagePlaceholder({ rows = 11 }: { rows?: number }) {
  return (
    <div className='flex flex-col divide-y divide-line border-t border-line'>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          className={cn('flex items-center gap-3 py-(--control-padding)', pageGutterClassName)}
        >
          <SkeletonText className='w-12 shrink-0' />
          <div className='min-w-0 flex-1'>
            <SkeletonText className={TITLE_WIDTHS[index % TITLE_WIDTHS.length]} />
          </div>
          <Skeleton className='size-6 shrink-0 rounded-full' />
        </div>
      ))}
    </div>
  )
}

export function AppShell1() {
  const [current, setCurrent] = useState('billing-revamp')
  const [searching, setSearching] = useState(false)
  const [items, setItems] = useState(notifications)
  const go = (id: string) => {
    setCurrent(id)
    setSearching(false)
  }

  const sidebar = (
    <AppShellSidebar aria-label='Kino'>
      <SidebarHeader>
        <Workspaces />
      </SidebarHeader>
      <SidebarContent>
        <SidebarMenu>
          {MAIN.map((page) => (
            <SidebarMenuItem key={page.id}>
              <PageLink page={page} current={current} onGo={go} />
            </SidebarMenuItem>
          ))}
        </SidebarMenu>
        <SidebarGroup>
          <SidebarGroupLabel>Workspace</SidebarGroupLabel>
          <SidebarMenu>
            <SidebarMenuSection defaultOpen>
              <SidebarMenuSectionTrigger tooltip='Projects'>
                <FolderIcon />
                <span>Projects</span>
              </SidebarMenuSectionTrigger>
              <SidebarMenuSub>
                {PROJECTS.map((page) => (
                  <SidebarMenuSubItem key={page.id}>
                    <SidebarMenuSubButton
                      href={`#${page.id}`}
                      isActive={current === page.id}
                      tooltip={page.label}
                      onClick={() => go(page.id)}
                    >
                      <span>{page.label}</span>
                    </SidebarMenuSubButton>
                  </SidebarMenuSubItem>
                ))}
              </SidebarMenuSub>
            </SidebarMenuSection>
            {WORKSPACE.map((page) => (
              <SidebarMenuItem key={page.id}>
                <PageLink page={page} current={current} onGo={go} />
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter>
        <Account />
      </SidebarFooter>
    </AppShellSidebar>
  )

  const header = (
    <AppShellHeader
      actions={
        <>
          <AppShellSearch
            title='Search Kino'
            open={searching}
            onOpenChange={setSearching}
          >
            <Command>
              <CommandInput placeholder='Go to a page…' aria-label='Search Kino' />
              <CommandEmpty>No page matches</CommandEmpty>
              <CommandList aria-label='Pages'>
                <CommandGroup>
                  <CommandGroupLabel>Go to</CommandGroupLabel>
                  {PAGES.map((page) => (
                    <CommandItem
                      key={page.id}
                      value={page.id}
                      label={page.label}
                      onSelect={() => go(page.id)}
                    >
                      <CommandItemIcon>{page.icon ?? <FolderIcon />}</CommandItemIcon>
                      <CommandItemText>{page.label}</CommandItemText>
                    </CommandItem>
                  ))}
                </CommandGroup>
              </CommandList>
            </Command>
          </AppShellSearch>
          <NotificationCenter
            notifications={items}
            onNotificationsChange={setItems}
            footer={<NotificationSettingsLink href='/settings/notifications' />}
          />
        </>
      }
    >
      <Trail current={current} />
    </AppShellHeader>
  )

  return (
    <AppShell sidebar={sidebar} header={header}>
      <AppShellPageHeader
        title={PAGES.find((page) => page.id === current)?.label}
        description={
          current === 'billing-revamp'
            ? 'New invoices and tax rules, due 12 Dec'
            : undefined
        }
        actions={
          <>
            <Button variant='outline'>
              <ShareIcon data-icon='inline-start' />
              Share
            </Button>
            <Button>
              <PlusIcon data-icon='inline-start' />
              New issue
            </Button>
          </>
        }
      />
      <PagePlaceholder />
    </AppShell>
  )
}