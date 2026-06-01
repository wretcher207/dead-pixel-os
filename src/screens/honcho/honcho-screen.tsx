/**
 * Honcho surface — the Dead Pixel OS memory brain.
 *
 * v0.1 is read + dialectic: browse the Honcho workspaces/peers tied to your
 * account (~/.honcho/config.json), then ask a peer's representation questions
 * in natural language and read the synthesized answer. Writing happens via
 * hooks/agents elsewhere — this surface observes and queries.
 */
import { useCallback, useEffect, useState } from 'react'

type Overview = {
  configured: boolean
  workspaces: Array<string>
  workspace: string | null
  peers: Array<string>
  error?: string
}

const QUICK_QUESTIONS = [
  'What should I know about this user? 3 sentences max.',
  'What is this user most passionate about, and what interests them less?',
  'What is this user working on right now?',
  'How does this user prefer to work?',
]

export function HonchoScreen() {
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedPeer, setSelectedPeer] = useState<string | null>(null)
  const [query, setQuery] = useState('')
  const [answer, setAnswer] = useState<string | null>(null)
  const [asking, setAsking] = useState(false)
  const [askError, setAskError] = useState<string | null>(null)

  const loadOverview = useCallback(async (workspace?: string) => {
    setLoading(true)
    try {
      const url = workspace
        ? `/api/honcho/overview?workspace=${encodeURIComponent(workspace)}`
        : '/api/honcho/overview'
      const res = await fetch(url)
      const data = (await res.json()) as Overview
      setOverview(data)
      setSelectedPeer((prev) =>
        prev && data.peers.includes(prev) ? prev : (data.peers[0] ?? null),
      )
    } catch {
      setOverview({
        configured: true,
        workspaces: [],
        workspace: null,
        peers: [],
        error: 'Could not reach the Honcho backend.',
      })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadOverview()
  }, [loadOverview])

  const ask = useCallback(
    async (question: string) => {
      const q = question.trim()
      if (!overview?.workspace || !selectedPeer || !q) return
      setAsking(true)
      setAskError(null)
      setAnswer(null)
      try {
        const res = await fetch('/api/honcho/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            workspace: overview.workspace,
            peer: selectedPeer,
            query: q,
          }),
        })
        const data = (await res.json()) as { answer?: string; error?: string }
        if (data.error) {
          setAskError(data.error)
        } else {
          setAnswer(data.answer ?? '(no answer — the reasoning may still be settling; try again)')
        }
      } catch {
        setAskError('Request failed. Is the Honcho backend reachable?')
      } finally {
        setAsking(false)
      }
    },
    [overview?.workspace, selectedPeer],
  )

  if (loading && !overview) {
    return <CenteredNote>Loading Honcho…</CenteredNote>
  }

  if (overview && !overview.configured) {
    return (
      <CenteredNote>
        <p className="text-ink">Honcho isn’t configured yet.</p>
        <p className="mt-2 max-w-md text-sm text-primary-500">
          Add your API key to{' '}
          <code className="rounded bg-primary-100 px-1 py-0.5 text-[12px]">
            ~/.honcho/config.json
          </code>{' '}
          (the same file the Honcho plugin uses), then reload this page.
        </p>
      </CenteredNote>
    )
  }

  const workspaces = overview?.workspaces ?? []
  const peers = overview?.peers ?? []

  return (
    <div className="flex h-full min-h-0 flex-col">
      <header className="border-b border-primary-200 px-4 py-3 dark:border-neutral-800">
        <div className="flex items-center gap-2">
          <h1 className="text-base font-semibold text-ink">Honcho</h1>
          <span className="rounded border border-accent-border px-1.5 py-0.5 text-[10px] uppercase tracking-wider text-accent-500">
            memory that reasons
          </span>
        </div>
        <p className="mt-1 text-xs text-primary-500">
          Browse the peers Honcho has built representations of, then query what
          it has concluded.
        </p>
      </header>

      <div className="flex min-h-0 flex-1">
        {/* Left: workspaces + peers */}
        <aside className="flex w-64 min-w-56 flex-col border-r border-primary-200 dark:border-neutral-800">
          <Section label="Workspace">
            {workspaces.length === 0 ? (
              <EmptyLine>No workspaces found.</EmptyLine>
            ) : (
              <div className="flex flex-col gap-0.5">
                {workspaces.map((ws) => (
                  <RowButton
                    key={ws}
                    active={ws === overview?.workspace}
                    onClick={() => void loadOverview(ws)}
                  >
                    {ws}
                  </RowButton>
                ))}
              </div>
            )}
          </Section>

          <Section label={`Peers${peers.length ? ` · ${peers.length}` : ''}`} grow>
            {peers.length === 0 ? (
              <EmptyLine>No peers in this workspace.</EmptyLine>
            ) : (
              <div className="flex flex-col gap-0.5 overflow-y-auto">
                {peers.map((peer) => (
                  <RowButton
                    key={peer}
                    active={peer === selectedPeer}
                    onClick={() => {
                      setSelectedPeer(peer)
                      setAnswer(null)
                      setAskError(null)
                    }}
                  >
                    {peer}
                  </RowButton>
                ))}
              </div>
            )}
          </Section>
        </aside>

        {/* Right: dialectic */}
        <main className="flex min-w-0 flex-1 flex-col p-4">
          {overview?.error ? (
            <div className="mb-3 rounded border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-700">
              {overview.error}
            </div>
          ) : null}

          {!selectedPeer ? (
            <CenteredNote>Select a peer to query its representation.</CenteredNote>
          ) : (
            <div className="flex min-h-0 flex-1 flex-col gap-3">
              <div className="text-sm text-primary-500">
                Querying{' '}
                <span className="font-medium text-ink">{selectedPeer}</span> in{' '}
                <span className="font-medium text-ink">
                  {overview?.workspace}
                </span>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={asking}
                    onClick={() => {
                      setQuery(q)
                      void ask(q)
                    }}
                    className="rounded-full border border-primary-200 px-2.5 py-1 text-xs text-primary-600 transition-colors hover:border-accent-border hover:bg-accent-subtle disabled:opacity-50 dark:border-neutral-800"
                  >
                    {q.length > 42 ? `${q.slice(0, 42)}…` : q}
                  </button>
                ))}
              </div>

              <div className="flex gap-2">
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') void ask(query)
                  }}
                  placeholder="Ask this peer's representation anything…"
                  className="min-w-0 flex-1 rounded border border-primary-200 bg-composer-bg px-3 py-2 text-sm text-ink outline-none placeholder:text-primary-400 focus:border-accent-border dark:border-neutral-800"
                />
                <button
                  type="button"
                  disabled={asking || !query.trim()}
                  onClick={() => void ask(query)}
                  className="rounded bg-accent-500 px-4 py-2 text-sm font-medium text-surface transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  {asking ? 'Reasoning…' : 'Ask'}
                </button>
              </div>

              <div className="min-h-0 flex-1 overflow-y-auto rounded border border-primary-200 bg-primary-50 p-4 dark:border-neutral-800">
                {askError ? (
                  <p className="text-sm text-red-600">{askError}</p>
                ) : asking ? (
                  <p className="text-sm text-primary-500">
                    Honcho is reasoning over {selectedPeer}'s representation…
                  </p>
                ) : answer ? (
                  <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink">
                    {answer}
                  </p>
                ) : (
                  <p className="text-sm text-primary-400">
                    Pick a quick question or type your own. Answers are
                    synthesized from everything this peer has said — not keyword
                    lookups.
                  </p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

function CenteredNote({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-full min-h-[240px] flex-col items-center justify-center px-4 text-center text-sm text-primary-500">
      {children}
    </div>
  )
}

function Section({
  label,
  grow,
  children,
}: {
  label: string
  grow?: boolean
  children: React.ReactNode
}) {
  return (
    <div className={`flex min-h-0 flex-col px-2 py-3 ${grow ? 'flex-1' : ''}`}>
      <h3 className="mb-1.5 px-1 text-[11px] font-semibold uppercase tracking-wider text-primary-500">
        {label}
      </h3>
      {children}
    </div>
  )
}

function RowButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`truncate rounded px-2 py-1.5 text-left text-sm transition-colors ${
        active
          ? 'bg-accent-subtle text-accent-500'
          : 'text-primary-600 hover:bg-primary-100'
      }`}
    >
      {children}
    </button>
  )
}

function EmptyLine({ children }: { children: React.ReactNode }) {
  return <p className="px-1 text-xs text-primary-400">{children}</p>
}
