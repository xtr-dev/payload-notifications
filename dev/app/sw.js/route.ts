import { serviceWorkerCode } from '@xtr-dev/payload-notifications/client'

// Serves the push service worker at /sw.js from the same `serviceWorkerCode` string the
// package publishes as `@xtr-dev/payload-notifications/sw.js`, so the dev app always runs
// the worker that hosts receive instead of a hand-maintained copy.
export const dynamic = 'force-static'

export function GET(): Response {
  return new Response(serviceWorkerCode, {
    headers: {
      'Cache-Control': 'no-cache',
      'Content-Type': 'text/javascript; charset=utf-8',
      'Service-Worker-Allowed': '/',
    },
  })
}
