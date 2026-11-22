import type { JsonRecord, RawDataset, SpotifyData } from '../types'
import { sentenceCase, truncate } from './format'
import { isSensitiveField } from './privacy'
import { buildAnalytics } from './analytics'
import { loadRawSpotifyData } from './loader'

const DISPLAYABLE_KINDS = new Set(['account', 'sound-capsule', 'marquee', 'inferences', 'other'])

function isRecord(value: unknown): value is JsonRecord {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value)
}

function summarizeValue(value: unknown): string | undefined {
  if (value === null || value === undefined) return undefined
  if (typeof value === 'string') return value.trim() ? truncate(value, 180) : undefined
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (Array.isArray(value)) {
    if (!value.length) return 'No entries'
    if (value.every((item) => ['string', 'number', 'boolean'].includes(typeof item))) {
      return truncate(value.map(String).join(', '), 180)
    }
    return `${value.length} entries`
  }
  if (isRecord(value)) return `${Object.keys(value).length} fields`
  return undefined
}

function flattenDisplayDetails(dataset: RawDataset): SpotifyData['accountDetails'] {
  if (!DISPLAYABLE_KINDS.has(dataset.kind) || !isRecord(dataset.data)) return []
  const details: SpotifyData['accountDetails'] = []

  function visit(value: unknown, path: string[], depth: number): void {
    if (depth > 2) return
    if (isRecord(value)) {
      Object.entries(value).forEach(([key, nested]) => visit(nested, [...path, key], depth + 1))
      return
    }
    const summary = summarizeValue(value)
    if (!summary || !path.length) return
    const fieldPath = path.join('.')
    const sensitive = isSensitiveField(fieldPath, value)
    details.push({
      group: dataset.fileName.replace(/\.json$/i, ''),
      label: path.map(sentenceCase).join(' · '),
      value: sensitive ? 'Hidden in the interface' : summary,
      sensitive,
    })
  }

  visit(dataset.data, [], 0)
  return details.slice(0, 200)
}

export function createSpotifyData(files: Record<string, string>): SpotifyData {
  const raw = loadRawSpotifyData(files)
  const analytics = buildAnalytics(raw.events)
  const accountDetails = raw.datasets.flatMap(flattenDisplayDetails)
  const marqueeDataset = raw.datasets.find((dataset) => dataset.kind === 'marquee')
  const marquee = Array.isArray(marqueeDataset?.data)
    ? marqueeDataset.data.filter(isRecord).flatMap((record) => {
        const artistName = typeof record.artistName === 'string' ? record.artistName : undefined
        const segment = typeof record.segment === 'string' ? record.segment : undefined
        return artistName && segment ? [{ artistName, segment }] : []
      })
    : []
  const inferenceDataset = raw.datasets.find((dataset) => dataset.kind === 'inferences')
  const inferences = isRecord(inferenceDataset?.data) && Array.isArray(inferenceDataset.data.inferences)
    ? inferenceDataset.data.inferences.filter((value): value is string => typeof value === 'string')
    : []
  const soundCapsuleDataset = raw.datasets.find((dataset) => dataset.kind === 'sound-capsule')

  return {
    datasets: raw.datasets,
    analytics,
    playlists: raw.playlists,
    library: raw.library,
    searches: raw.searches,
    accountDetails,
    marquee,
    inferences,
    soundCapsule: isRecord(soundCapsuleDataset?.data) ? soundCapsuleDataset.data : null,
    warnings: raw.warnings,
    loadedAt: new Date(),
  }
}
