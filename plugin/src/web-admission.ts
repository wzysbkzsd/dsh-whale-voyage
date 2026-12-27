import type { IncomingMessage, ServerResponse } from 'node:http'

export interface OwnerPeer {
  readonly principal: { readonly kind: string }
  readonly signal: AbortSignal
}

interface HostConnection {
  admit(request: IncomingMessage): { peer: OwnerPeer } | { rejection: number }
}

/** The voyage feed is host-wide, not scoped to a single shared conversation. */
export function ownerRoute(
  connection: HostConnection,
  handler: (request: IncomingMessage, response: ServerResponse, peer: OwnerPeer) => void | Promise<void>,
): (request: IncomingMessage, response: ServerResponse, hostPeer?: OwnerPeer) => void | Promise<void> {
  return (request, response, hostPeer) => {
    const reject = (status: number): void => {
      response.writeHead(status, { 'cache-control': 'no-store' })
      response.end()
    }

    let admission: ReturnType<HostConnection['admit']>
    try {
      // DSH 0.3 passes the authenticated WebRoute peer as argument 3.
      // DSH 0.2 calls the handler with two arguments. Keep its admission check.
      admission = hostPeer === undefined ? connection.admit(request) : { peer: hostPeer }
    } catch {
      reject(503)
      return
    }

    if (admission && 'rejection' in admission) {
      const { rejection } = admission
      reject(rejection === 401 || rejection === 403 || rejection === 503 ? rejection : 503)
      return
    }
    const peer = admission?.peer
    if (!peer?.signal || peer.signal.aborted !== false
      || typeof peer.signal.addEventListener !== 'function'
      || typeof peer.signal.removeEventListener !== 'function'
      || peer.principal?.kind !== 'owner') {
      reject(403)
      return
    }
    return handler(request, response, peer)
  }
}
