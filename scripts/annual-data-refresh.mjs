/**
 * Annual authoritative-source refresh script.
 *
 * 1. Fetches PA's official Severance Pay Deductions FAQ page to detect whether
 *    Pennsylvania has published a new calendar year's severance threshold (40% of
 *    PA's average annual wage) and inserts it into src/rules/states/PA.ts.
 * 2. Verifies that official .gov / statute URLs referenced in the state rulepacks
 *    still respond cleanly (writes a markdown summary to annual-refresh-report.md).
 */

import fs from 'node:fs'
import path from 'node:path'

const ROOT = process.cwd()
const PA_FILE = path.join(ROOT, 'src', 'rules', 'states', 'PA.ts')
const REGISTRY_FILE = path.join(ROOT, 'src', 'rules', 'states', 'registry.ts')
const REPORT_FILE = path.join(ROOT, 'annual-refresh-report.md')

const PA_SEVERANCE_URL =
  'https://www.pa.gov/agencies/dli/resources/for-claimants-workers/benefits-information/using-the-uc-system/claimant-faqs/severance-pension-pay-deductions-faqs.html'

const CURRENT_YEAR = new Date().getFullYear()
const YEAR_MONTH = `${CURRENT_YEAR}-${String(new Date().getMonth() + 1).padStart(2, '0')}`

/** First Sunday of January for a given year (when PA benefit-year thresholds start). */
function firstSundayOfJanuary(year) {
  const jan1 = new Date(year, 0, 1)
  const offset = (7 - jan1.getDay()) % 7
  return 1 + offset
}

function extractUrls(fileText) {
  const matches = fileText.match(/https:\/\/[^\s'"`)\]]+/g) ?? []
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;]+$/, ''))))
}

async function checkUrl(url) {
  try {
    const res = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      headers: { 'User-Agent': 'ClaimPath-Annual-Source-Check/1.0' },
      signal: AbortSignal.timeout(15000),
    })
    return { url, status: res.status, ok: res.ok }
  } catch (err) {
    return { url, status: 0, ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

async function checkPaSeveranceUpdate(paSource) {
  const res = await fetch(PA_SEVERANCE_URL, {
    redirect: 'follow',
    headers: { 'User-Agent': 'ClaimPath-Annual-Source-Check/1.0' },
    signal: AbortSignal.timeout(20000),
  })
  if (!res.ok) {
    return { updated: false, note: `Could not fetch PA severance FAQ (HTTP ${res.status}).` }
  }
  const html = await res.text()
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')

  const yearsToCheck = [CURRENT_YEAR, CURRENT_YEAR + 1]
  const added = []
  let nextSource = paSource

  for (const yr of yearsToCheck) {
    if (nextSource.includes(`new Date(${yr},`)) continue
    // Look for "<year> ... $XX,XXX.XX" or "$XX,XXX.XX ... <year>" within 120 chars
    const forward = new RegExp(`\\b${yr}\\b[^$]{0,120}\\$([0-9]{2},[0-9]{3}\\.[0-9]{2})`)
    const backward = new RegExp(`\\$([0-9]{2},[0-9]{3}\\.[0-9]{2})[^0-9]{0,120}\\b${yr}\\b`)
    const m = text.match(forward) ?? text.match(backward)
    if (!m) continue

    const amount = Number(m[1].replace(/,/g, ''))
    if (!Number.isFinite(amount) || amount < 20000 || amount > 80000) continue

    const day = firstSundayOfJanuary(yr)
    const entry = `  { from: new Date(${yr}, 0, ${day}), amount: ${amount.toFixed(2)} },`
    const anchor = /(const SEVERANCE_THRESHOLDS = \[[\s\S]*?)(\n\])/
    if (anchor.test(nextSource)) {
      nextSource = nextSource.replace(anchor, `$1\n${entry}$2`)
      added.push({ year: yr, amount: amount.toFixed(2), day })
    }
  }

  if (added.length > 0) {
    nextSource = nextSource.replace(
      /lastVerifiedDate:\s*'\d{4}-\d{2}'/,
      `lastVerifiedDate: '${YEAR_MONTH}'`,
    )
    fs.writeFileSync(PA_FILE, nextSource, 'utf8')
    return {
      updated: true,
      added,
      note: `Auto-added PA severance threshold(s): ${added.map((a) => `${a.year}: $${a.amount}`).join(', ')}.`,
    }
  }

  const hasCurrentYear = paSource.includes(`new Date(${CURRENT_YEAR},`)
  return {
    updated: false,
    needsManualCheck: !hasCurrentYear,
    note: hasCurrentYear
      ? `PA severance threshold for ${CURRENT_YEAR} is already present.`
      : `PA severance threshold for ${CURRENT_YEAR} was not auto-detected on the FAQ page — please check ${PA_SEVERANCE_URL} manually.`,
  }
}

async function main() {
  const paText = fs.readFileSync(PA_FILE, 'utf8')
  const registryText = fs.readFileSync(REGISTRY_FILE, 'utf8')

  const sevResult = await checkPaSeveranceUpdate(paText)
  const urls = Array.from(new Set([...extractUrls(paText), ...extractUrls(registryText)]))
  const urlChecks = []
  for (const url of urls) {
    urlChecks.push(await checkUrl(url))
  }
  const broken = urlChecks.filter((r) => !r.ok)

  const lines = [
    `# Annual Authoritative Data Check (${YEAR_MONTH})`,
    '',
    `## PA Severance Threshold`,
    `- ${sevResult.note}`,
    '',
    `## Official Source URL Health (${urlChecks.length - broken.length}/${urlChecks.length} reachable)`,
  ]

  if (broken.length === 0) {
    lines.push('- All official `.gov` / statute URLs returned HTTP 2xx.')
  } else {
    for (const item of broken) {
      lines.push(`- **Check needed:** ${item.url} (status: ${item.status}${item.error ? `, ${item.error}` : ''})`)
    }
  }

  lines.push(
    '',
    '## Annual Checklist',
    `- [ ] Confirm PA severance threshold for ${CURRENT_YEAR} ([PA Severance FAQs](${PA_SEVERANCE_URL}))`,
    '- [ ] Confirm PA credit week minimum ($116) and weekly certification schedule',
    '- [ ] Confirm PA helpline & PAT phone numbers remain unchanged',
  )

  fs.writeFileSync(REPORT_FILE, `${lines.join('\n')}\n`, 'utf8')
  console.log(lines.join('\n'))
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
