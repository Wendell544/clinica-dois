import { useEffect } from 'react'
import { IS_DEMO } from '@/lib/env'
import { SEO_ROUTES, type SeoEntry, type SeoPath } from '@/seo/routes'

function upsertMeta(attr: 'name' | 'property', key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

function upsertCanonical(href: string) {
  let el = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]')
  if (!el) {
    el = document.createElement('link')
    el.rel = 'canonical'
    document.head.appendChild(el)
  }
  el.href = href
}

/** Atualiza título, descrição, Open Graph e canonical da página atual. Na demonstração: noindex. */
export function useSeo(entryOrPath: SeoPath | SeoEntry, path?: string) {
  const entry: SeoEntry = typeof entryOrPath === 'string' ? SEO_ROUTES[entryOrPath] : entryOrPath
  const routePath = typeof entryOrPath === 'string' ? entryOrPath : path

  useEffect(() => {
    document.title = entry.title
    upsertMeta('name', 'description', entry.description)
    upsertMeta('property', 'og:title', entry.title)
    upsertMeta('property', 'og:description', entry.description)
    upsertMeta('name', 'twitter:title', entry.title)
    upsertMeta('name', 'twitter:description', entry.description)
    upsertMeta('name', 'robots', entry.noindex || IS_DEMO ? 'noindex, nofollow' : 'index, follow, max-image-preview:large')

    const siteUrl = document.head.querySelector<HTMLMetaElement>('meta[name="site-url"]')?.content
    if (siteUrl && routePath) {
      const url = `${siteUrl.replace(/\/$/, '')}${routePath === '/' ? '/' : routePath}`
      upsertCanonical(url)
      upsertMeta('property', 'og:url', url)
    }
  }, [entry.title, entry.description, entry.noindex, routePath])
}
