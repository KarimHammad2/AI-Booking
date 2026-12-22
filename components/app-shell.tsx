'use client'

import * as React from 'react'
import Link from 'next/link'
import { ArrowUpRight, CalendarDays, Check, ChevronsUpDown, Clock3, FlaskConical, Layers, LayoutGrid, Menu, PanelLeft, Plug, Plus, Settings, UsersRound, Waypoints } from 'lucide-react'
import { DaymarkLogo, StudioMark, WillowMark } from '@/components/brand'
import { Button } from '@/components/ui/button'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { useDaymark } from '@/lib/daymark-store'

export const NAV_GROUPS = [
  { label: 'Workspace', items: [{ name: 'Overview', icon: LayoutGrid }, { name: 'Bookings', icon: CalendarDays }, { name: 'Leads', icon: UsersRound }] },
  { label: 'Setup', items: [{ name: 'Services', icon: Layers }, { name: 'Availability', icon: Clock3 }, { name: 'Booking widget', icon: PanelLeft }, { name: 'AI agents', icon: Waypoints }, { name: 'Integrations', icon: Plug }] },
]

export function AppShell({ active, onSelect, children }: { active: string; onSelect: (name: string) => void; children: React.ReactNode }) {
  const { workspace, workspaces, switchWorkspace, owner } = useDaymark()
  const [mobileOpen, setMobileOpen] = React.useState(false)
  const [switcherOpen, setSwitcherOpen] = React.useState(false)
  const [moreOpen, setMoreOpen] = React.useState(false)
  const setup = ['Services', 'Availability', 'Booking widget', 'AI agents', 'Integrations', 'Settings'].includes(active)
  const Mark = workspace.kind === 'nursery' ? WillowMark : StudioMark

  const sidebar = (
    <div className="flex h-full flex-col bg-white px-4">
      <div className="flex h-[76px] items-center pl-2"><DaymarkLogo /></div>
      <div className="relative">
        <button className="flex w-full items-center gap-2.5 rounded-[11px] border border-border px-2.5 py-2.5 text-left shadow-[0_1px_2px_#122B2208] hover:bg-muted" onClick={() => setSwitcherOpen(open => !open)} aria-expanded={switcherOpen} aria-label="Switch business">
          <Mark className="size-[33px]" />
          <span className="min-w-0 flex-1"><span className="block truncate text-[13.5px] font-medium">{workspace.name}</span><span className="text-xs text-muted-foreground">{workspace.city}</span></span>
          <ChevronsUpDown className="size-[15px] text-muted-foreground" strokeWidth={1.8} />
        </button>
        {switcherOpen && (
          <div className="absolute inset-x-0 top-[calc(100%+6px)] z-40 rounded-xl border border-border bg-white p-2 shadow-lg">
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
            <p className="mb-2 mt-7 px-3 text-[11px] font-semibold uppercase tracking-[1.04px] text-[#70817B]">{group.label}</p>
            {group.items.map(({ name, icon: Icon }) => (
              <button key={name} onClick={() => { onSelect(name); setMobileOpen(false) }} className={`mb-0.5 flex h-10 w-full items-center gap-3 rounded-lg px-3 text-left text-[14px] ${active === name ? 'bg-accent font-semibold text-primary' : 'text-[#425650] hover:bg-muted'}`}>
                <Icon className={`size-[18px] ${active === name ? 'text-primary' : 'text-muted-foreground'}`} strokeWidth={1.8} />
                {name}
              </button>
            ))}
          </div>
        ))}
      </nav>
      <button onClick={() => { onSelect('Settings'); setMobileOpen(false) }} className={`mb-2 flex h-10 items-center gap-3 rounded-lg px-3 text-left ${active === 'Settings' ? 'bg-accent font-semibold text-primary' : 'text-[#425650] hover:bg-muted'}`}>
        <Settings className="size-[18px]" strokeWidth={1.8} />Settings
      </button>
      <div className="flex items-center gap-2.5 border-t border-border px-2 py-4">
        <span className="flex size-[34px] items-center justify-center rounded-full bg-[#EEEBFC] text-xs font-bold text-[#6853B2]">NW</span>
        <div className="min-w-0 flex-1"><p className="truncate font-medium">{owner.name}</p><p className="text-xs text-muted-foreground">{owner.role}</p></div>
        <ChevronsUpDown className="size-4 text-muted-foreground" strokeWidth={1.8} />
      </div>
    </div>
  )

  return (
    <div className="min-h-screen bg-background">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[242px] border-r border-border bg-white lg:block">{sidebar}</aside>
      <div className="lg:pl-[242px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-border bg-white px-4 lg:px-8">
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="lg:hidden" aria-label="Open navigation" onClick={() => setMobileOpen(true)}><Menu strokeWidth={1.8} /></Button>
            <div className="flex items-center gap-2 lg:hidden"><DaymarkLogo compact /></div>
            <PanelLeft className="hidden size-[18px] text-muted-foreground lg:block" strokeWidth={1.8} />
            <span className="hidden h-[19px] w-px bg-border lg:block" />
            <span className="hidden text-sm text-muted-foreground lg:block">{setup ? 'Setup' : 'Workspace'}</span>
            <span className="hidden text-[#97A4A0] lg:inline">›</span>
            <span className="hidden text-sm font-medium lg:block">{active}</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full border border-[#E5EBE8] bg-[#F3F6F5] px-2.5 py-1 text-xs text-[#526862] sm:inline-flex"><FlaskConical className="size-3.5" strokeWidth={1.8} />Demo data</span>
            <span className="hidden h-[19px] w-px bg-border sm:block" />
            <Link href={`/book/${workspace.slug}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline">Preview widget <ArrowUpRight className="size-4" strokeWidth={1.8} /></Link>
            <span className="flex size-8 items-center justify-center rounded-full bg-[#EEEBFC] text-[11px] font-bold text-[#6853B2] lg:hidden">NW</span>
          </div>
        </header>
        <main className="px-4 py-6 pb-24 sm:px-6 lg:px-[38px] lg:py-[30px] lg:pb-10">{children}</main>
      </div>
      <nav className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-border bg-white lg:hidden" aria-label="Mobile navigation">
        {[{ name: 'Overview', icon: LayoutGrid }, { name: 'Bookings', icon: CalendarDays }, { name: 'Leads', icon: UsersRound }].map(({ name, icon: Icon }) => (
          <button key={name} onClick={() => onSelect(name)} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${active === name ? 'text-primary' : 'text-muted-foreground'}`}>
            <Icon className="size-5" strokeWidth={1.8} />{name}
          </button>
        ))}
        <button onClick={() => setMoreOpen(true)} className={`flex min-h-14 flex-col items-center justify-center gap-1 text-[11px] ${setup ? 'text-primary' : 'text-muted-foreground'}`}>
          <span className="text-lg leading-none">···</span>More
        </button>
      </nav>
      <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
        <SheetContent side="left" className="w-[280px] p-0">
          <SheetHeader className="sr-only"><SheetTitle>Navigation</SheetTitle></SheetHeader>
          {sidebar}
        </SheetContent>
      </Sheet>
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl">
          <SheetHeader><SheetTitle>More</SheetTitle></SheetHeader>
          <div className="grid gap-1 p-2">
            {['Services', 'Availability', 'Booking widget', 'AI agents', 'Integrations', 'Settings'].map(name => (
              <button key={name} className="min-h-11 rounded-lg px-3 text-left hover:bg-muted" onClick={() => { onSelect(name); setMoreOpen(false) }}>{name}</button>
            ))}
          </div>
        </SheetContent>
      </Sheet>
    </div>
  )
}
