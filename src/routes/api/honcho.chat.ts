/**
 * Honcho dialectic endpoint — runs a natural-language query against a peer's
 * representation and returns the synthesized answer. This is the paid Honcho
 * inference call (the "reasoning" layer), so the surface only calls it on
 * explicit user action, never on load.
 */
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import { dialectic } from '../../server/honcho-api'

type ReasoningLevel = 'minimal' | 'low' | 'medium' | 'high' | 'max'
const REASONING_LEVELS: Array<ReasoningLevel> = [
  'minimal',
  'low',
  'medium',
  'high',
  'max',
]

export const Route = createFileRoute('/api/honcho/chat')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ error: 'Unauthorized' }, { status: 401 })
        }

        let body: Record<string, unknown>
        try {
          body = (await request.json()) as Record<string, unknown>
        } catch {
          return json({ error: 'Invalid JSON body' }, { status: 400 })
        }

        const workspace = typeof body.workspace === 'string' ? body.workspace : ''
        const peer = typeof body.peer === 'string' ? body.peer : ''
        const query = typeof body.query === 'string' ? body.query.trim() : ''
        const reasoningLevel = REASONING_LEVELS.includes(
          body.reasoningLevel as ReasoningLevel,
        )
          ? (body.reasoningLevel as ReasoningLevel)
          : 'medium'

        if (!workspace || !peer || !query) {
          return json(
            { error: 'workspace, peer, and query are required' },
            { status: 400 },
          )
        }

        try {
          const answer = await dialectic(workspace, peer, query, reasoningLevel)
          return json({ answer })
        } catch (error) {
          return json(
            {
              error:
                error instanceof Error
                  ? error.message
                  : 'Honcho dialectic query failed',
            },
            { status: 502 },
          )
        }
      },
    },
  },
})
