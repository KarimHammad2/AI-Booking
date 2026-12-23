'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUpRight, BarChart3, BookOpen, CalendarDays, Check, ChevronsUpDown, Clock3, Ellipsis, FlaskConical, Layers, LayoutGrid, LogOut, Menu, PanelLeft, Plug, Plus, Settings, UsersRound, Waypoints } from 'lucide-react'
import { DaymarkLogo, DaymarkMark, StudioMark, WillowMark } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { initials } from '@/lib/format'
import { useDaymark } from '@/lib/daymark-store'

export const NAV_GROUPS = [
  { label: 'Workspace', items: [{ name: 'Overview', icon: LayoutGrid }, { name: 'Bookings', icon: CalendarDays }, { name: 'Leads', icon: UsersRound }, { name: 'Analytics', icon: BarChart3 }] },
  { label: 'Setup', items: [{ name: 'Services', icon: Layers }, { name: 'Availability', icon: Clock3 }, { name: 'Booking widget', icon: PanelLeft }, { name: 'AI bookings', icon: Waypoints }, { name: 'Integrations', icon: Plug }] },
]

const SIDEBAR_KEY = 'daymark.sidebar'

export function AppShell({ active, onSelect, children }: { active: string; onSelect: (name: string) => void; children: React.ReactNode }) {
  const { workspace, workspaces, switchWorkspace, owner, live, signOut } = useDaymark()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [switcherOpen, setSwitcherOpen] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)
  const [collapsed, setCollapsed] = React.useState(false)
  const setup = ['Services', 'Availability', 'Booking widget', 'AI bookings', 'AI agents', 'Integrations', 'Settings', 'Setup guide'].includes(active)
  const Mark = workspace.kind === 'nursery' ? WillowMark : StudioMark

  React.useEffect(() => {
    setCollapsed(window.localStorage.getItem(SIDEBAR_KEY) === 'collapsed')
  }, [])

  const toggleSidebar = () => {
    setCollapsed(current => {
      const next = !current
      window.localStorage.setItem(SIDEBAR_KEY, next ? 'collapsed' : 'expanded')
      setSwitcherOpen(false)
      return next
    })
  }

  const renderSidebar = (iconOnly: boolean) => (
    <div className={`flex h-full flex-col bg-white ${iconOnly ? 'px-2' : 'px-4'}`}>
      <div className={`flex h-[76px] items-center ${iconOnly ? 'justify-center' : 'pl-2'}`}>
        {iconOnly ? <DaymarkMark className="size-8" /> : <DaymarkLogo />}
      </div>
      <div className="relative">
        <button className={`flex w-full items-center rounded-[11px] border border-border text-left shadow-[0_1px_2px_#122B2208] hover:bg-muted ${iconOnly ? 'justify-center px-1.5 py-2' : 'gap-2.5 px-2.5 py-2.5'}`} onClick={() => setSwitcherOpen(open => !open)} aria-expanded={switcherOpen} aria-label="Switch business" title={workspace.name}>
          <Mark className="size-[33px]" />
          {!iconOnly && <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-medium">{workspace.name}</span><span className="text-xs text-muted-foreground">{workspace.city}</span></span>}
          {!iconOnly && <ChevronsUpDown className="size-[15px] text-muted-foreground" strokeWidth={1.8} />}
        </button>
        {switcherOpen && (
          <div className={`absolute top-[calc(100%+6px)] z-40 rounded-xl border border-border bg-white p-2 shadow-lg ${iconOnly ? 'left-0 w-[220px]' : 'inset-x-0'}`}>
            {workspaces.map(item => (
              <button key={item.id} className="flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-left hover:bg-muted" onClick={() => { switchWorkspace(item.id); setSwitcherOpen(false) }}>
                {item.kind === 'nursery' ? <WillowMark className="size-8" /> : <StudioMark className="size-8" />}
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.name}</span><span className="text-xs text-muted-foreground">{item.city}</span></span>
                {item.id === workspace.id && <Check className="size-4 text-primary" strokeWidth={1.8} />}
              </button>
            ))}
            <button className="mt-1 flex min-h-11 w-full items-center gap-2 rounded-lg px-2 text-sm text-primary hover:bg-accent" onClick={() => { onSelect('Settings'); setSwitcherOpen(false); setMobileOpen(false) }}><Plus className="size-4" strokeWidth={1.8} />Add business</button>
          </div>
        )}
      </div>
      <nav className="mt-2 flex-1" aria-label="Main navigation">
        {NAV_GROUPS.map(group => (
          <div key={group.label}>
            {!iconOnly && <p className="mb-2 mt-7 px-3 text-[11px] font-semibold uppercase tracking-[1.04px] text-[#70817B]">{group.label}</p>}
            {iconOnly && <div className="mt-4" />}
            {group.items.map(({ name, icon: Icon }) => (
              <button key={name} onClick={() => { onSelect(name); setMobileOpen(false) }} title={name} aria-label={name} className={`mb-0.5 flex h-10 w-full items-center rounded-lg text-left text-[14px] ${iconOnly ? 'justify-center px-0' : 'gap-3 px-3'} ${active === name ? 'bg-accent font-semibold text-primary' : 'text-[#425650] hover:bg-muted'}`}>
                <Icon className={`size-[18px] ${active === name ? 'text-primary' : 'text-muted-foreground'}`} strokeWidth={1.8} />
                {!iconOnly && name}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <button onClick={() => { onSelect('Setup guide'); setMobileOpen(false) }} title="Setup guide" aria-label="Setup guide" className={`mb-0.5 flex h-10 items-center rounded-lg text-left ${iconOnly ? 'justify-center px-0' : 'gap-3 px-3'} ${active === 'Setup guide' ? 'bg-accent font-semibold text-primary' : 'text-[#425650] hover:bg-muted'}`}>
        <BookOpen className="size-[18px]" strokeWidth={1.8} />
        {!iconOnly && 'Setup guide'}
      </button>
      <button onClick={() => { onSelect('Settings'); setMobileOpen(false) }} title="Settings" aria-label="Settings" className={`mb-2 flex h-10 items-center rounded-lg text-left ${iconOnly ? 'justify-center px-0' : 'gap-3 px-3'} ${active === 'Settings' ? 'bg-accent font-semibold text-primary' : 'text-[#425650] hover:bg-muted'}`}>
        <Settings className="size-[18px]" strokeWidth={1.8} />
        {!iconOnly && 'Settings'}
      </button>
      <div className={`border-t border-border ${iconOnly ? 'py-3' : 'py-3'}`}>
        <DropdownMenu>
          <DropdownMenuTrigger
            aria-label="Account menu"
            title={owner.name}
            className={`flex w-full items-center rounded-[11px] text-left outline-none hover:bg-muted data-popup-open:bg-muted ${iconOnly ? 'justify-center px-0 py-1.5' : 'gap-2.5 px-2 py-2'}`}
          >
            <span className="flex size-[34px] shrink-0 items-center justify-center rounded-full bg-[#EEEBFC] text-xs font-bold text-[#6853B2]">{initials(owner.name) || 'DM'}</span>
            {!iconOnly && (
              <>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13.5px] font-medium leading-5">{owner.name}</span>
                  <span className="block truncate text-xs leading-4 text-muted-foreground">{owner.role}</span>
                </span>
                <ChevronsUpDown className="size-[15px] shrink-0 text-muted-foreground" strokeWidth={1.8} />
              </>
            )}
          </DropdownMenuTrigger>
          <DropdownMenuContent side={iconOnly ? 'right' : 'top'} align={iconOnly ? 'end' : 'start'} sideOffset={8} className="w-[220px] min-w-[220px] rounded-xl p-1.5 shadow-lg">
            <div className="px-2 py-2">
              <p className="truncate text-sm font-medium">{owner.name}</p>
              <p className="truncate text-xs text-muted-foreground" title={owner.email || owner.role}>{owner.email || owner.role}</p>
            </div>
            <DropdownMenuSeparator />
            <DropdownMenuItem className="min-h-9 gap-2 rounded-lg px-2" onClick={() => { onSelect('Settings'); setMobileOpen(false) }}>
              <Settings className="size-4 text-muted-foreground" strokeWidth={1.8} />
              Settings
            </DropdownMenuItem>
            <DropdownMenuItem className="min-h-9 gap-2 rounded-lg px-2" onClick={() => void signOut()}>
              <LogOut className="size-4 text-muted-foreground" strokeWidth={1.8} />
              Sign out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      <aside className={`fixed inset-y-0 left-0 z-30 hidden border-r border-border bg-white lg:block ${collapsed ? 'w-[72px]' : 'w-[242px]'}`}>{renderSidebar(collapsed)}</aside>
      <div className={collapsed ? 'lg:pl-[72px]' : 'lg:pl-[242px]'}>
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-2 border-b border-border bg-white px-3 pt-[env(safe-area-inset-top)] sm:px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu strokeWidth={1.8} /></Button>
            <div className="flex min-w-0 items-center gap-2 lg:hidden"><DaymarkLogo compact /></div>
            <button type="button" className="hidden size-8 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted hover:text-foreground lg:inline-flex" onClick={toggleSidebar} aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'} aria-expanded={!collapsed} title={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}>
              <PanelLeft className="size-[18px]" strokeWidth={1.8} />
            </button>
            <span className="hidden h-[19px] w-px bg-border lg:block" />
            <span className="hidden text-sm text-muted-foreground lg:block">{setup ? 'Setup' : 'Workspace'}</span>
            <span className="hidden text-[#97A4A0] lg:inline">›</span>
            <span className="hidden text-sm font-medium lg:block">{active}</span>
          </div>
          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {!live && <span className="hidden items-center gap-1.5 rounded-full border border-[#E5EBE8] bg-[#F3F6F5] px-2.5 py-1 text-xs text-[#526862] sm:inline-flex"><FlaskConical className="size-3.5" strokeWidth={1.8} />Demo data</span>}
            <span className="hidden h-[19px] w-px bg-border sm:block" />
            <Link href={`/book/${workspace.slug}`} className="inline-flex min-h-11 items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline" aria-label="Preview widget">
              <span className="hidden min-[380px]:inline">Preview widget</span>
              <span className="min-[380px]:hidden">Preview</span>
              <ArrowUpRight className="size-4" strokeWidth={1.8} />
            </Link>
            <span className="flex size-8 items-center justify-center rounded-full bg-[#EEEBFC] text-[11px] font-bold text-[#6853B2] lg:hidden">{initials(owner.name) || 'DM'}</span>
          </div>
        </header>
        <main className="px-4 py-5 pb-[calc(6.5rem+env(safe-area-inset-bottom))] sm:px-6 sm:py-6 lg:px-[38px] lg:py-[30px] lg:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-border bg-white pb-[env(safe-area-inset-bottom)] lg:hidden" aria-label="Mobile navigation">
        {[{ name: 'Overview', icon: LayoutGrid }, { name: 'Bookings', icon: CalendarDays }, { name: 'Leads', icon: UsersRound }, { name: 'Analytics', icon: BarChart3 }].map(({ name, icon: Icon }) => (
          <button key={name} onClick={() => onSelect(name)} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${active === name ? 'text-primary' : 'text-muted-foreground'}`}>
            <Icon className="size-5" strokeWidth={1.8} />{name}
          </button>
        ))}
        <button onClick={() => setMoreOpen(true)} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${setup ? 'text-primary' : 'text-muted-foreground'}`} aria-label="More">
          <Ellipsis className="size-5" strokeWidth={1.8} />More
        </button>
      </nav>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] p-0">
          <SheetHeader className="sr-only"><SheetTitle>Navigation</SheetTitle></SheetHeader>
          {renderSidebar(false)}
        </SheetContent>
      </Sheet>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader><SheetTitle>More</SheetTitle></SheetHeader>
          <div className="grid gap-1 p-2">
            {['Setup guide', 'Services', 'Availability', 'Booking widget', 'AI bookings', 'Integrations', 'Settings'].map(name => (
              <button key={name} className="min-h-11 rounded-lg px-3 text-left hover:bg-muted" onClick={() => { onSelect(name); setMoreOpen(false) }}>{name}</button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
