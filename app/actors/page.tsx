import Nav from '../components/Nav'
import Footer from '../components/Footer'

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

export const metadata = { title: 'Star Land Celebrities | Drama Land' }

export default async function ActorsDirectory() {
  // Everyone in the Actors table, plus which published dramas each one is linked to
  const [actors, links, shows] = await Promise.all([
    sb('Actors?select=id,name,photo_url&limit=1000'),
    sb('Actor_Shows?select=actor_id,show_id&limit=10000'),
    sb('Shows?is_published=eq.true&select=id&limit=10000'),
  ])

  const publishedIds = new Set(shows.map((s: any) => s.id))
  const counts: Record<string, number> = {}
  for (const l of links) {
    if (publishedIds.has(l.show_id)) {
      counts[l.actor_id] = (counts[l.actor_id] || 0) + 1
    }
  }

  // Most dramas first, then A to Z for ties
  const sorted = [...actors].sort((a: any, b: any) => {
    const diff = (counts[b.id] || 0) - (counts[a.id] || 0)
    if (diff !== 0) return diff
    return String(a.name || '').localeCompare(String(b.name || ''))
  })

  return (
    <>
      <Nav />

      <style>{`
        .actors-grid { display: grid; grid-template-columns: repeat(auto-fill, 140px); gap: 28px 18px; justify-content: start; padding-bottom: 24px; }
        .actor-card { display: block; width: 140px; text-decoration: none; }
        .actor-card-photo { width: 140px; aspect-ratio: 1 / 2; border-radius: 14px; overflow: hidden; background: rgba(255,255,255,0.08); margin-bottom: 8px; transition: transform 0.2s; }
        .actor-card:hover .actor-card-photo { transform: translateY(-4px); }
        .actor-card-name { color: #F0EEE8; font-size: 14px; font-weight: 500; text-align: center; line-height: 1.3; }
        .actor-card:hover .actor-card-name { color: #FB7185; }
        @media (max-width: 640px) {
          .actors-grid { grid-template-columns: repeat(3, 1fr); gap: 22px 12px; }
          .actor-card, .actor-card-photo { width: 100%; }
          .actor-card-name { font-size: 13px; }
        }
      `}</style>

      <div className="section" style={{ paddingTop: '28px' }}>
        <div className="section-header">
          <div className="section-title">Star Land Celebrities ⭐</div>
        </div>

        {sorted.length === 0 ? (
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: '14px', padding: '10px 0 30px' }}>
            No actors yet.
          </div>
        ) : (
          <div className="actors-grid">
            {sorted.map((actor: any) => (
              <a key={actor.id} href={`/actors/${actor.id}`} className="actor-card">
                <div className="actor-card-photo">
                  {actor.photo_url ? (
                    <img
                      src={actor.photo_url}
                      alt={actor.name}
                      referrerPolicy="no-referrer"
                      style={{ width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center top' }}
                    />
                  ) : (
                    <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '48px', color: 'rgba(255,255,255,0.35)', fontFamily: "'Playfair Display', Georgia, serif" }}>
                      {(actor.name || '?').trim().charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="actor-card-name">{actor.name}</div>
              </a>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </>
  )
}
