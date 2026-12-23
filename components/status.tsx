'use client'

import { Globe, UserRound, Waypoints } from 'lucide-react'
import { useDaymark } from '@/lib/daymark-store'
import type { BookingSource, BookingStatus, LeadStage } from '@/lib/daymark-types'
import { avatarTone, initials } from '@/lib/format'

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  return <span className={`inline-flex shrink-0 items-center justify-center rounded-full text-[12px] font-bold ${avatarTone(name)}`} style={{ width: size, height: size }}>{initials(name)}</span>
}

export function StatusBadge({ status }: { status: BookingStatus | LeadStage | 'Retry needed' | 'Synced' | 'Slot taken' | 'Cancelled' | 'Confirmed' | 'Active' | 'Inactive' | 'Connected' | 'Needs connection' | 'Pending' | 'Completed' | 'No-show' | 'Not required' }) {
  const styles: Record<string, string> = {
    Confirmed: 'bg-[#E6F5EB] text-[#176449]',
    Completed: 'bg-[#E6F5EB] text-[#176449]',
    Pending: 'bg-[#FFF3DB] text-[#8D560C]',
    'No-show': 'bg-[#FDEDE9] text-[#A53222]',
    'Not required': 'bg-[#F0F3F2] text-[#566C63]',
    Booked: 'bg-[#E6F5EB] text-[#176449]',
    Synced: 'bg-[#E6F5EB] text-[#176449]',
    Active: 'bg-[#E6F5EB] text-[#176449]',
    Connected: 'bg-[#E6F5EB] text-[#176449]',
    New: 'bg-[#EAF3FF] text-[#245998]',
    'Follow-up': 'bg-[#FFF3DB] text-[#8D560C]',
    Contacted: 'bg-[#F0EDFD] text-[#634DA7]',
    Cancelled: 'bg-[#F0F3F2] text-[#566C63]',
    Inactive: 'bg-[#F0F3F2] text-[#566C63]',
    'Needs connection': 'bg-[#FFF3DB] text-[#8D560C]',
    'Retry needed': 'bg-[#FDEDE9] text-[#A53222]',
    'Slot taken': 'bg-[#FFF3DB] text-[#8D560C]',
  }
  return <span className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[12px] font-medium ${styles[status] ?? styles.New}`}><i className="size-1.5 rounded-full bg-current" />{status}</span>
}

export function SourceLabel({ source }: { source: BookingSource }) {
  const Icon = source === 'AI agent' ? Waypoints : source === 'Website' ? Globe : UserRound
  void source
  return <span className={`inline-flex items-center gap-2 ${source === 'AI agent' ? 'text-[#5F4FA2]' : 'text-[#40534D]'}`}><Icon className="size-4" strokeWidth={1.8} />{source}</span>
}

export function ServiceDot({ service }: { service: string }) {
  const { serviceList } = useDaymark()
  const colour = serviceList.find(item => item.name === service)?.colour ?? (service === 'Parent call' ? '#9781DB' : service === 'Settling-in visit' ? '#E09B51' : '#279271')
  return <span className="inline-flex items-center gap-2"><i className="size-2 rounded-full" style={{ background: colour }} />{service}</span>
}
