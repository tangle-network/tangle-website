import details from './blogSeries.json'

export interface BlogSeriesDetails {
  title: string
  description: string
  premise: string
  decision?: string
}

const blogSeriesDetails: Record<string, BlogSeriesDetails> = details

export function blogSeriesSlug(series: string) {
  return series
    .toLowerCase()
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function getBlogSeriesDetails(series: string) {
  return blogSeriesDetails[blogSeriesSlug(series)]
}

/** The posts' series, each in reading order: the introduction first, then the one with the newest post. */
export function groupBySeries<P extends { data: { series?: string; seriesOrder?: number; date: string } }>(posts: P[]) {
  const groups = new Map<string, P[]>()
  for (const post of posts) {
    const name = post.data.series?.replace(/^['"]|['"]$/g, '')
    if (name) groups.set(name, [...(groups.get(name) ?? []), post])
  }
  const newest = (group: P[]) => group.reduce((date, { data }) => (data.date > date ? data.date : date), '')
  return [...groups].map(([name, group]) => ({
    slug: blogSeriesSlug(name),
    title: getBlogSeriesDetails(name)?.title ?? name,
    details: getBlogSeriesDetails(name),
    posts: group.sort((a, b) => (a.data.seriesOrder ?? 999) - (b.data.seriesOrder ?? 999) || b.data.date.localeCompare(a.data.date)),
  })).sort((a, b) => Number(b.slug === 'introduction-to-tangle') - Number(a.slug === 'introduction-to-tangle') || newest(b.posts).localeCompare(newest(a.posts)))
}
