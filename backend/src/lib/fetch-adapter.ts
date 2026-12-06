/**
 * Bridges an Express request listener to the web-standard `fetch(request)`
 * handler expected by Neon Functions. Express deals in Node streams; Neon hands
 * the app a Request and expects a Response.
 *
 * The fake IncomingMessage/ServerResponse only implement what Express needs to
 * route a request and build a response — no real socket is opened.
 */
import http from 'node:http'
import type { Socket } from 'node:net'

type NodeHandler = (req: http.IncomingMessage, res: http.ServerResponse) => void

export function toFetchHandler(app: NodeHandler) {
  return async function fetch(request: Request): Promise<Response> {
    const url = new URL(request.url)
    const forwarded = request.headers.get('x-forwarded-for')
    const socket = {
      remoteAddress: forwarded?.split(',')[0]?.trim() || '127.0.0.1',
      encrypted: true
    } as unknown as Socket

    const req = new http.IncomingMessage(socket)
    req.url = url.pathname + url.search
    req.method = request.method
    req.httpVersion = '1.1'
    req.httpVersionMajor = 1
    req.httpVersionMinor = 1
    const headers: Record<string, string> = {}
    request.headers.forEach((value, key) => {
      headers[key] = value
    })
    req.headers = headers as http.IncomingHttpHeaders

    const res = new http.ServerResponse(req)
    const chunks: Buffer[] = []
    let finish!: () => void
    const done = new Promise<void>((resolve) => {
      finish = resolve
    })

    const collect = (chunk?: unknown, encoding?: BufferEncoding) => {
      if (chunk === null || chunk === undefined) return
      chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), encoding))
    }

    // Capture writes instead of sending them to a socket — the Response body
    // is assembled from these chunks after Express finishes.
    ;(res as unknown as { write: unknown }).write = (
      chunk?: unknown,
      encoding?: BufferEncoding | (() => void),
      callback?: () => void
    ) => {
      const cb = typeof encoding === 'function' ? encoding : callback
      collect(chunk, typeof encoding === 'string' ? encoding : undefined)
      cb?.()
      return true
    }
    ;(res as unknown as { end: unknown }).end = (
      chunk?: unknown | (() => void),
      encoding?: BufferEncoding | (() => void),
      callback?: () => void
    ) => {
      const cb = typeof chunk === 'function' ? chunk : typeof encoding === 'function' ? encoding : callback
      collect(typeof chunk === 'function' ? undefined : chunk, typeof encoding === 'string' ? encoding : undefined)
      res.emit('finish')
      finish()
      cb?.()
      return res
    }

    app(req, res)

    if (request.body) {
      const reader = request.body.getReader()
      void (async () => {
        try {
          for (;;) {
            const { done: end, value } = await reader.read()
            if (end) break
            req.push(Buffer.from(value))
          }
        } catch {
          // A client disconnect must not tear down the isolate.
        }
        req.push(null)
      })()
    } else {
      req.push(null)
    }

    await done

    const responseHeaders = new Headers()
    for (const [name, value] of Object.entries(res.getHeaders())) {
      if (value === undefined) continue
      responseHeaders.set(name, Array.isArray(value) ? value.join(', ') : String(value))
    }

    return new Response(Buffer.concat(chunks), {
      status: res.statusCode,
      headers: responseHeaders
    })
  }
}
