/**
 * Honcho overview endpoint — reports whether Honcho is configured, lists the
 * accessible workspaces, and lists the peers in the selected (or first)
 * workspace. Powers the Dead Pixel OS Honcho surface.
 */
import { createFileRoute } from '@tanstack/react-router'
import { json } from '@tanstack/react-start'
import { isAuthenticated } from '../../server/auth-middleware'
import {
  isHonchoConfigured,
  listPeers,
  listWorkspaces,
} from '../../server/honcho-api'

export const Route = createFileRoute('/api/honcho/overview')({
  server: {
    handlers: {
      GET: async ({ request }) => {
        if (!isAuthenticated(request)) {
          return json({ error: 'Unauthorized' }, { status: 401 })
        }

        if (!isHonchoConfigured()) {
          return json({
            configured: false,
            workspaces: [],
            workspace: null,
            peers: [],
          })
        }

        try {
          const workspaces = await listWorkspaces()
          const requested = new URL(request.url).searchParams.get('workspace')
          const workspace =
            requested && workspaces.includes(requested)
              ? requested
              : (workspaces[0] ?? null)
          const peers = workspace ? await listPeers(workspace) : []

          return json({ configured: true, workspaces, workspace, peers })
        } catch (error) {
          return json({
            configured: true,
            workspaces: [],
            workspace: null,
            peers: [],
            error:
              error instanceof Error ? error.message : 'Failed to reach Honcho',
          })
        }
      },
    },
  },
})
