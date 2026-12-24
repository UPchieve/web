// Loaded into the e2e backend with NODE_OPTIONS=--require. The backend reads NTHS
// renewal dates and checklist from Google Sheets, which e2e has no credentials for,
// so this answers Google's hosts and leaves the reading and parsing to the backend.
import crypto from 'node:crypto'
import http from 'node:http'
import https from 'node:https'

const GOOGLE_HOSTS = [
  'sheets.googleapis.com',
  'oauth2.googleapis.com',
  'www.googleapis.com',
]

const SPREADSHEETS = {
  'e2e-nths-renewal': {
    // Steps open at 12:00 UTC, in order, within one calendar year. These dates
    // let a chapter renew at any time except the 24 hours from 12:00 UTC on
    // January 1, which no dates can cover.
    dates: [
      ['step', 'month', 'day'],
      ['nominations_open', '1', '1'],
      ['successor_confirmation', '1', '2'],
      ['member_stage', '12', '30'],
      ['close_date', '12', '31'],
    ],
    // Chapter HQ's Home reads its tips and links from the same spreadsheet.
    tips: [['tip', 'live']],
    links: [['title', 'body', 'link', 'members', 'live']],
    resources: [['group', 'title', 'body', 'link', 'icon', 'members', 'live']],
    resource_groups: [['group', 'subtitle', 'icon']],
  },
  'e2e-nths-checklist': {
    'Recruit your members': [
      ['item_key', 'title', 'checkable', 'skippable', 'active'],
      [
        'three-members-tutoring',
        'Get three members tutoring',
        'TRUE',
        'TRUE',
        'TRUE',
      ],
    ],
  },
}

const { privateKey } = crypto.generateKeyPairSync('rsa', {
  modulusLength: 2048,
  privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' },
})
Object.assign(process.env, {
  NTHS_RENEWAL_SPREADSHEET_ID: 'e2e-nths-renewal',
  NTHS_CHECKLIST_SPREADSHEET_ID: 'e2e-nths-checklist',
  NTHS_CHECKLIST_GOOGLE_SERVICE_ACCOUNT_EMAIL: 'e2e@example.org',
  NTHS_CHECKLIST_GOOGLE_PRIVATE_KEY: privateKey,
})

function valuesIn(worksheets, range) {
  const [, title, first, last] =
    range.match(/^'?(.+?)'?![A-Z]+(\d+):[A-Z]+(\d+)$/) ?? []
  const rows = worksheets[title]
  return rows && { values: rows.slice(Number(first) - 1, Number(last)) }
}

function answer(path, ranges) {
  if (path.endsWith('/token'))
    return { access_token: 'e2e', token_type: 'Bearer', expires_in: 3600 }

  const [, id, range] =
    path.match(/^\/v4\/spreadsheets\/([^/]+)(?:\/values\/(.+))?/) ?? []
  const worksheets = SPREADSHEETS[id]
  if (!worksheets) return

  if (path.endsWith('/values:batchGet'))
    return { valueRanges: ranges.map((each) => valuesIn(worksheets, each)) }

  if (!range)
    return {
      spreadsheetId: id,
      properties: { title: id },
      sheets: Object.entries(worksheets).map(([title, rows], index) => ({
        properties: {
          sheetId: index,
          title,
          index,
          sheetType: 'GRID',
          gridProperties: { rowCount: rows.length, columnCount: 26 },
        },
      })),
    }

  return valuesIn(worksheets, range)
}

const fakeGoogle = http.createServer((req, res) => {
  const { pathname, searchParams } = new URL(req.url, 'http://localhost')
  const body = answer(
    decodeURIComponent(pathname),
    searchParams.getAll('ranges')
  )
  res.writeHead(body ? 200 : 404, { 'content-type': 'application/json' })
  res.end(JSON.stringify(body ?? { error: { code: 404, message: req.url } }))
})
fakeGoogle.listen(0, '127.0.0.1')
// pnpm loads this file too, and an open server would keep it from exiting.
fakeGoogle.unref()

const realRequest = https.request
https.request = function (...args) {
  const [options] = args
  if (!GOOGLE_HOSTS.includes(options.hostname))
    return realRequest.apply(this, args)

  const { method, path, headers } = options
  return http.request(
    {
      method,
      path,
      headers,
      hostname: '127.0.0.1',
      port: fakeGoogle.address().port,
    },
    args.find((arg) => typeof arg === 'function')
  )
}
