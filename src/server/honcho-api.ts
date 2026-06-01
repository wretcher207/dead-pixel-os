/**
 * Honcho memory backend wrapper for the Dead Pixel OS Honcho surface.
 *
 * Reads credentials from ~/.honcho/config.json (the standalone Honcho config,
 * same file the honcho-poc and the Claude Code plugin use), then exposes a
 * minimal read + dialectic API: list workspaces, list a workspace's peers, and
 * query a peer's representation in natural language.
 *
 * Verified SDK loop (see honcho-poc/poc.ts): new Honcho({apiKey,environment,
 * workspaceId}) -> honcho.peer(id) -> peer.chat(query,{reasoningLevel}).
 */
import fs from 'node:fs'
import path from 'node:path'
import os from 'node:os'
import { Honcho } from '@honcho-ai/sdk'

const HONCHO_CONFIG_PATH = path.join(os.homedir(), '.honcho', 'config.json')

type HonchoEnvironment = 'local' | 'production' | 'demo'

type HonchoConfigFile = {
  apiKey: string
  environment: HonchoEnvironment
  peerName?: string
}

export function readHonchoConfig(): HonchoConfigFile | null {
  try {
    const raw = fs.readFileSync(HONCHO_CONFIG_PATH, 'utf-8')
    const parsed = JSON.parse(raw) as Record<string, unknown>
    const apiKey = typeof parsed.apiKey === 'string' ? parsed.apiKey : ''
    if (!apiKey) return null
    const environment =
      parsed.environment === 'local' || parsed.environment === 'demo'
        ? parsed.environment
        : 'production'
    return {
      apiKey,
      environment,
      peerName:
        typeof parsed.peerName === 'string' ? parsed.peerName : undefined,
    }
  } catch {
    return null
  }
}

export function isHonchoConfigured(): boolean {
  return readHonchoConfig() !== null
}

function client(workspaceId?: string): Honcho | null {
  const config = readHonchoConfig()
  if (!config) return null
  return new Honcho({
    apiKey: config.apiKey,
    environment: config.environment,
    ...(workspaceId ? { workspaceId } : {}),
  })
}

export async function listWorkspaces(): Promise<Array<string>> {
  const honcho = client()
  if (!honcho) return []
  const page = await honcho.workspaces()
  return page.items
}

export async function listPeers(workspaceId: string): Promise<Array<string>> {
  const honcho = client(workspaceId)
  if (!honcho) return []
  const page = await honcho.peers()
  return page.items.map((peer) => peer.id)
}

export async function dialectic(
  workspaceId: string,
  peerId: string,
  query: string,
  reasoningLevel: 'minimal' | 'low' | 'medium' | 'high' | 'max' = 'medium',
): Promise<string | null> {
  const honcho = client(workspaceId)
  if (!honcho) return null
  const peer = await honcho.peer(peerId)
  return peer.chat(query, { reasoningLevel })
}
