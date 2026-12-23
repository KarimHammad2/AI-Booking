'use client'

import * as React from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { useDaymark } from '@/lib/daymark-store'

type Member = { id: string; role: string; user_id: string; profiles: { full_name: string } | { full_name: string }[] }
type Invite = { id: string; email: string; role: string; expires_at: string }

function memberName(member: Member) {
  const profile = Array.isArray(member.profiles) ? member.profiles[0] : member.profiles
  return profile?.full_name || 'Team member'
}

export function InvitePanel() {
  const { workspace, live, owner } = useDaymark()
  const [email, setEmail] = React.useState('')
  const [path, setPath] = React.useState('')
  const [members, setMembers] = React.useState<Member[]>([])
  const [invites, setInvites] = React.useState<Invite[]>([])
  const [busy, setBusy] = React.useState(false)

  const loadTeam = React.useCallback(async () => {
    if (!live) return
    const response = await fetch('/api/app/mutate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'list_members', workspaceId: workspace.id }) })
    const payload = await response.json().catch(() => null)
    if (!response.ok) return
    setMembers(payload.members ?? [])
    setInvites(payload.invites ?? [])
  }, [live, workspace.id])

  React.useEffect(() => { void loadTeam() }, [loadTeam])

  if (!live || owner.role !== 'Workspace owner') return null

  const invite = async () => {
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      toast('Enter a complete email address.')
      return
    }
    setBusy(true)
    try {
      const response = await fetch('/api/app/mutate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'invite_member', workspaceId: workspace.id, email: email.trim(), role: 'staff' }) })
      const payload = await response.json()
      if (!response.ok) { toast(payload?.error?.message ?? 'Could not create the invitation.'); return }
      setPath(payload.invitePath)
      setEmail('')
      toast('Invitation created')
      await loadTeam()
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="mt-4 rounded-xl border p-3">
      <p className="text-sm font-medium">Team</p>
      {members.length > 0 && (
        <ul className="mt-2 space-y-1.5">
          {members.map(member => (
            <li key={member.id} className="flex items-center justify-between gap-2 text-sm">
              <span>{memberName(member)}</span>
              <span className="text-muted-foreground">{member.role === 'owner' ? 'Owner' : 'Staff'}</span>
            </li>
          ))}
        </ul>
      )}
      {invites.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {invites.map(inviteItem => (
            <li key={inviteItem.id} className="flex items-center justify-between gap-2 text-sm">
              <span className="truncate">{inviteItem.email}</span>
              <Button variant="ghost" size="sm" onClick={async () => {
                const response = await fetch('/api/app/mutate', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action: 'revoke_invite', workspaceId: workspace.id, inviteId: inviteItem.id }) })
                const payload = await response.json().catch(() => null)
                if (!response.ok) { toast(payload?.error?.message ?? 'Could not revoke this invitation.'); return }
                toast('Invitation revoked')
                await loadTeam()
              }}>Revoke</Button>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-sm font-medium">Invite a team member</p>
      <div className="mt-2 flex flex-col gap-2 sm:flex-row">
        <Input value={email} onChange={event => setEmail(event.target.value)} placeholder="staff@example.com" type="email" />
        <Button variant="secondary" disabled={busy} onClick={() => { void invite() }}>Invite</Button>
      </div>
      {path && (
        <div className="mt-2 flex items-start gap-2">
          <p className="min-w-0 flex-1 break-all text-xs text-muted-foreground">{typeof window !== 'undefined' ? `${window.location.origin}${path}` : path}</p>
          <Button variant="ghost" size="sm" onClick={async () => {
            await navigator.clipboard.writeText(`${window.location.origin}${path}`)
            toast('Invite link copied')
          }}>Copy</Button>
        </div>
      )}
    </div>
  )
}
