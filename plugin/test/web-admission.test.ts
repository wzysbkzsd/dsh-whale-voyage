import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { apply } from '../src/index.js'

type Handler = (request: { url: string; headers: object }, response: ReturnType<typeof reply>, hostPeer?: object) => unknown
function reply() {
  return Object.assign(new EventEmitter(), { writeHead: vi.fn(), end: vi.fn(), write: vi.fn() })
}
function mount(connection?: object) {
  const routes = new Map<string, Handler>()
  const tapIndex = vi.fn(() => () => {})
  const remove = vi.fn()
  let dispose: (() => void) | undefined
  apply({
    on() {},
    inject(names: string[], use: (scope: unknown) => () => void) {
      expect(names).toEqual(['webServer', 'connection'])
      dispose = use({ webServer: {
        register({ path, handler }: { path: string; handler: Handler }) {
          routes.set(path, handler)
          return () => { routes.delete(path); remove() }
        },
        tapIndex,
      }, connection })
    },
  })
  return { routes, tapIndex, dispose }
}

const routes = ['/whale-voyage', '/whale-voyage/assets', '/whale-voyage/events']
describe('Whale Voyage host admission', () => {
  it('does not expose routes or inject UI without the host API', () => {
    for (const connection of [undefined, {}]) {
      const mounted = mount(connection)
      expect(mounted.routes.size).toBe(0)
      expect(mounted.tapIndex).not.toHaveBeenCalled()
    }
  })

  it.each([401, 403, 503])('honors host rejection %i on every route', (rejection) => {
    const admit = vi.fn(() => ({ rejection }))
    const mounted = mount({ admit })
    for (const route of routes) {
      const request = { url: route, headers: {} }
      const response = reply()
      mounted.routes.get(route)?.(request, response)
      expect(admit).toHaveBeenLastCalledWith(request)
      expect(response.writeHead).toHaveBeenCalledExactlyOnceWith(rejection, { 'cache-control': 'no-store' })
      expect(response.write).not.toHaveBeenCalled()
      expect(response.end).toHaveBeenCalledExactlyOnceWith()
    }
    mounted.dispose?.()
  })

  it('does not expose the shared feed to a viewer or an expired peer', () => {
    for (const peer of [
      { principal: { kind: 'share-viewer' }, signal: new AbortController().signal },
      { principal: { kind: 'owner' }, signal: AbortSignal.abort() },
    ]) {
      const mounted = mount({ admit: () => ({ peer }) })
      const response = reply()
      mounted.routes.get('/whale-voyage/events')?.({ url: '/whale-voyage/events', headers: {} }, response)
      expect(response.writeHead).toHaveBeenCalledExactlyOnceWith(403, { 'cache-control': 'no-store' })
      expect(response.write).not.toHaveBeenCalled()
      mounted.dispose?.()
    }
  })

  it('handles admission errors without serving any content', () => {
    const mounted = mount({ admit() { throw new Error('connection not ready') } })
    const response = reply()
    mounted.routes.get('/whale-voyage')?.({ url: '/whale-voyage', headers: {} }, response)
    expect(response.writeHead).toHaveBeenCalledExactlyOnceWith(503, { 'cache-control': 'no-store' })
    expect(response.end).toHaveBeenCalledExactlyOnceWith()
    mounted.dispose?.()
  })

  it('serves the owner UI and demo, and closes the feed with the owner peer', async () => {
    const lifecycle = new AbortController()
    const mounted = mount({ admit: () => ({ peer: { principal: { kind: 'owner' }, signal: lifecycle.signal } }) })
    for (const [route, url, type] of [
      ['/whale-voyage', '/whale-voyage', 'text/html; charset=utf-8'],
      ['/whale-voyage/assets', '/whale-voyage/assets/skin.css', 'text/css; charset=utf-8'],
    ]) {
      const response = reply()
      await mounted.routes.get(route)?.({ url, headers: {} }, response)
      expect(response.writeHead).toHaveBeenCalledWith(200, expect.objectContaining({ 'content-type': type }))
    }
    const response = reply()
    mounted.routes.get('/whale-voyage/events')?.({ url: '/whale-voyage/events?demo=view', headers: {} }, response)
    expect(response.writeHead).toHaveBeenCalledWith(200, expect.objectContaining({ 'content-type': 'text/event-stream' }))
    expect(response.write).toHaveBeenCalledWith(expect.stringContaining('event: state'))
    lifecycle.abort()
    expect(response.end).toHaveBeenCalledOnce()
    response.emit('close')
    mounted.dispose?.()
    expect(mounted.routes.size).toBe(0)
    expect(response.end).toHaveBeenCalledOnce()
  })

  it('uses the authenticated DSH 0.3 route peer and closes its stream on abort', () => {
    const admit = vi.fn(() => { throw new Error('legacy admission unavailable') })
    const mounted = mount({ admit })
    const lifecycle = new AbortController()
    const response = reply()
    mounted.routes.get(routes[2])!({ url: routes[2] + '?demo=view', headers: {} }, response,
      { principal: { kind: 'owner' }, signal: lifecycle.signal })
    expect(admit).not.toHaveBeenCalled()
    expect(response.write).toHaveBeenCalledWith(expect.stringContaining('event: state'))
    lifecycle.abort()
    expect(response.end).toHaveBeenCalledOnce()
    response.emit('close')
    mounted.dispose?.()
  })

  it('rejects an unsuitable route peer without falling back to a second identity', () => {
    const admit = vi.fn(() => ({ peer: { principal: { kind: 'owner' }, signal: new AbortController().signal } }))
    const mounted = mount({ admit })
    for (const peer of [
      { principal: { kind: 'share-viewer' }, signal: new AbortController().signal },
      { principal: { kind: 'owner' }, signal: AbortSignal.abort() },
      { principal: { kind: 'owner' }, signal: { aborted: false } },
      {},
    ]) {
      for (const url of routes) {
        const response = reply()
        mounted.routes.get(url)!({ url, headers: {} }, response, peer)
        expect(response.writeHead).toHaveBeenCalledExactlyOnceWith(403, { 'cache-control': 'no-store' })
        expect(response.write).not.toHaveBeenCalled()
        expect(response.end).toHaveBeenCalledExactlyOnceWith()
      }
    }
    expect(admit).not.toHaveBeenCalled()
    mounted.dispose?.()
  })
})
