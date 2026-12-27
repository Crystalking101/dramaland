import { notFound } from 'next/navigation'
import Nav from '../../components/Nav'
import Footer from '../../components/Footer'
import ScrollRow from '../../components/ScrollRow'
import ShowCard from '../../components/ShowCard'

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL
const ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!

async function sb(path: string) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
    cache: 'no-store',
  })
  if (!res.ok) return []
  return res.json()
}

// Only accept real web links for social buttons
function safeUrl(u: any): string | null {
  if (typeof u !== 'string') return null
  const t = u.trim()
  return /^https?:\/\//i.test(t) ? t : null
}

async function getActor(id: string) {
  // ids are uuids / numbers; keep only safe characters before putting in the URL
  const clean = id.replace(/[^a-zA-Z0-9-]/g, '')
  if (!clean) return null
  const rows = await sb(`Actors?id=eq.${clean}&select=*&limit=1`)
  return rows[0] || null
}

async function getActorShows(actorId: string) {
  const links = await sb(`Actor_Shows?actor_id=eq.${actorId}&select=show_id`)
  const ids: string[] = links.map((l: any) => l.show_id).filter(Boolean)
  if (ids.length === 0) return []
  const shows = await sb(
    `Shows?is_published=eq.true&id=in.(${ids.join(',')})&select=*`
  )
  // Newest release year first. Shows without a year go last (newest added first).
  return shows.sort((a: any, b: any) => {
    const ya = a.release_year ?? -1
    const yb = b.release_year ?? -1
    if (ya !== yb) return yb - ya
    return String(b.created_at || '').localeCompare(String(a.created_at || ''))
  })
}

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await getActor(id)
  return { title: actor ? `${actor.name} | Drama Land` : 'Actor | Drama Land' }
}

export default async function ActorPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const actor = await getActor(id)
  if (!actor) notFound()

  const shows = await getActorShows(actor.id)

  const social = [
    { label: 'Instagram', url: safeUrl(actor.social_links?.instagram) },
    { label: 'Weibo', url: safeUrl(actor.social_links?.weibo) },
    { label: 'YouTube', url: safeUrl(actor.social_links?.youtube) },
  ].filter(s => s.url)

  // Which shows start a new year on the timeline
  const rows = shows.map((show: any, i: number) => ({
    show,
    startsYear: !!show.release_year && (i === 0 || shows[i - 1].release_year !== show.release_year),
    isLast: i === shows.length - 1,
  }))

  const initial = (actor.name || '?').trim().charAt(0).toUpperCase()

  return (
    <>
      <Nav />

      <style>{`
        .actor-top { display: flex; gap: 32px; align-items: flex-start; padding: 28px 28px 8px; }
        .actor-photo { width: 220px; height: 330px; border-radius: 18px; overflow: hidden; flex-shrink: 0; background: rgba(255,255,255,0.08); }
        .actor-info { flex: 1; min-width: 0; padding-top: 6px; }
        .actor-name { font-family: 'Playfair Display', Georgia, serif; font-size: 40px; font-weight: 700; color: #fff; line-height: 1.15; margin: 0 0 6px; }
        .actor-count { color: #FB7185; font-size: 13px; font-weight: 600; margin-bottom: 16px; }
        .actor-bio { color: rgba(240,238,232,0.78); font-size: 15px; line-height: 1.7; max-width: 640px; white-space: pre-line; }
        .actor-social { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 18px; }
        .actor-social a { color: #F0EEE8; text-decoration: none; font-size: 13px; padding: 7px 14px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.2); background: rgba(255,255,255,0.06); }
        .actor-social a:hover { border-color: #FB7185; color: #FB7185; }
        .tl-col { flex: 0 0 160px; width: 160px; }
        .tl-strip { position: relative; height: 56px; }
        .tl-line { position: absolute; top: 14px; left: 0; height: 2px; background: rgba(255,255,255,0.18); }
        .tl-dot { position: absolute; top: 8px; left: 0; width: 14px; height: 14px; border-radius: 50%; background: #9a96a3; border: 2px solid #17141C; box-sizing: border-box; }
        .tl-year { position: absolute; top: 28px; left: 0; color: rgba(240,238,232,0.85); font-size: 15px; }
        @media (max-width: 640px) {
          .actor-top { flex-direction: column; align-items: center; text-align: center; gap: 18px; padding: 20px 20px 4px; }
          .actor-photo { width: 170px; height: 255px; }
          .actor-name { font-size: 30px; }
          .actor-bio { font-size: 14px; }
          .actor-social { justify-content: center; }
        }
      `}</style>

      <div className="actor-top">
        <div className="actor-photo">
          {actor.photo_url ? (
            <img
              src={actor.photo_url}
              alt={actor.name}
              referrerPolicy="no-referrer"
              style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
            />
          ) : (
            <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '72px', color: 'rgba(255,255,255,0.35)', fontFamily: "'Playfair Display', Georgia, serif" }}>
              {initial}
            </div>
          )}
        </div>

        <div className="actor-info">
          <h1 className="actor-name">{actor.name}</h1>
          <div className="actor-count">
            {shows.length} {shows.length === 1 ? 'drama' : 'dramas'} on Drama Land
          </div>
          {actor.bio && <div className="actor-bio">{actor.bio}</div>}
          {social.length > 0 && (
            <div className="actor-social">
              {social.map(s => (
                <a key={s.label} href={s.url!} target="_blank" rel="noopener noreferrer">{s.label}</a>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="section" style={{ paddingTop: '28px' }}>
        <div className="section-header">
          <div className="section-title">Dramas</div>
        </div>

        {shows.length === 0 ? (
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '14px', padding: '10px 0 30px' }}>
            No dramas linked to this actor yet.
          </div>
        ) : (
          <ScrollRow style={{ display: 'flex', gap: '14px', overflowX: 'auto', paddingBottom: '16px' }}>
            {rows.map(({ show, startsYear, isLast }: any) => (
              <div key={show.id} className="tl-col">
                <div className="tl-strip">
                  <div className="tl-line" style={{ width: isLast ? '100%' : 'calc(100% + 14px)' }} />
                  {startsYear && <div className="tl-dot" />}
                  {startsYear && <div className="tl-year">{show.release_year}</div>}
                </div>
                <ShowCard
                  show={{
                    id: show.id,
                    title: show.title,
                    short_title: show.short_title ?? null,
                    description: show.description ?? null,
                    genre: show.genre ?? null,
                    thumbnail_url: show.thumbnail_url ?? null,
                    hover_image_url: show.hover_image_url ?? null,
                  }}
                  href={`/show/${show.id}`}
                  className="card"
                  style={{ textDecoration: 'none', display: 'block' }}
                >
                  <div className="card-poster">
                    {show.thumbnail_url ? (
                      <img
                        src={show.thumbnail_url}
                        alt={show.title}
                        referrerPolicy="no-referrer"
                        style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: '10px' }}
                      />
                    ) : (
                      <div className="card-poster-bg p1"><div className="card-overlay"></div></div>
                    )}
                  </div>
                  <div className="card-title">{show.short_title || show.title}</div>
                </ShowCard>
              </div>
            ))}
          </ScrollRow>
        )}
      </div>

      <Footer />
    </>
  )
}
