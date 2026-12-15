import type { IslandSummaryT } from '../../api/elsewhereApi'

type StepT = { unit: Intl.RelativeTimeFormatUnit; seconds: number }

const steps: StepT[] = [
  { unit: 'year', seconds: 31_536_000 },
  { unit: 'month', seconds: 2_592_000 },
  { unit: 'week', seconds: 604_800 },
  { unit: 'day', seconds: 86_400 },
  { unit: 'hour', seconds: 3_600 },
  { unit: 'minute', seconds: 60 }
]

const formatter = new Intl.RelativeTimeFormat('en', { numeric: 'auto', style: 'short' })

const formatSince = (isoDate: string): string => {
  const elapsed = (Date.now() - new Date(isoDate).getTime()) / 1000
  const step = steps.find(item => elapsed >= item.seconds)
  if (!step) return 'just now'
  return formatter.format(-Math.floor(elapsed / step.seconds), step.unit)
}

// `updatedAt` moves only when the island is saved, so it marks the last time it was played.
export const describeVisit = (island: IslandSummaryT, hasPreview: boolean): string => {
  if (island.hasSave) return `Last played ${formatSince(island.updatedAt)}`
  if (hasPreview) return 'Visited · no changes yet'
  return 'Not visited yet'
}
