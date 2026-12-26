import Nav from './components/Nav'
import Footer from './components/Footer'
import HeroBanner from './components/HeroBanner'
import ScrollRow from './components/ScrollRow'
import ShowCard from './components/ShowCard'

async function getShows() {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Shows?is_published=eq.true&select=*&order=created_at.desc`,
    {
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
      },
      cache: 'no-store'
    }
  )
  if (!res.ok) return []
  return res.json()
}

async function getTrendingActors() {
  const res = await fetch(
    `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Actors?is_trending=eq.true&select=*&order=sort_order.asc&limit=4`,
    {
      headers: {
        apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
      },
      cache: 'no-store'
    }
  )
  if (!res.ok) return []
  return res.json()
}

// Only the fields the hover card needs (keeps the page light)
function hoverData(show: any) {
  return {
    id: show.id,
    title: show.title,
    short_title: show.short_title ?? null,
    description: show.description ?? null,
    genre: show.genre ?? null,
    thumbnail_url: show.thumbnail_url ?? null,
    hover_image_url: show.hover_image_url ?? null,
  }
}

function ShowRow({ title, shows, seeAllHref }: { title: string, shows: any[], seeAllHref?: string }) {
  if (shows.length === 0) return null
  return (
    <div className="section">
      <div className="section-header">
        <div className="section-title">{title}</div>
        {seeAllHref && (
          <a href={seeAllHref} className="see-all" style={{textDecoration:'none', color:'inherit'}}>See All →</a>
        )}
      </div>
      <ScrollRow className="cards-row">
        {shows.map((show: any) => (
          <ShowCard key={show.id} show={hoverData(show)} href={`/show/${show.id}`} className="card" style={{textDecoration:'none'}}>
            <div className="card-poster">
              {show.thumbnail_url ? (
                <img
                  src={show.thumbnail_url}
                  alt={show.title}
                  referrerPolicy="no-referrer"
                  style={{width:'100%', height:'100%', objectFit:'cover', borderRadius:'10px'}}
                />
              ) : (
                <div className="card-poster-bg p1"><div className="card-overlay"></div></div>
              )}
            </div>
            <div className="card-title">{show.short_title || show.title}</div>
          </ShowCard>
        ))}
      </ScrollRow>
    </div>
  )
}

function Top10Row({ shows }: { shows: any[] }) {
  if (shows.length === 0) return null
  const top10 = shows.slice(0, 10)
  return (
    <div className="section">
      <div className="section-header">
        <div className="section-title">Top 10 on Drama Land Today</div>
      </div>
      <ScrollRow style={{
        display: 'flex',
        gap: '0px',
        overflowX: 'auto',
        paddingBottom: '16px',
        paddingLeft: '4px',
        paddingTop: '8px',
      }}>
        {top10.map((show: any, index: number) => (
          <ShowCard
            show={hoverData(show)}
            href={`/show/${show.id}`}
            key={show.id}
            style={{
              textDecoration: 'none',
              position: 'relative',
              display: 'flex',
              alignItems: 'flex-end',
              flexShrink: 0,
              marginRight: '8px',
            }}
          >
            {/* Big number */}
            <div style={{
              fontSize: '160px',
              fontWeight: '900',
              lineHeight: 1,
              fontFamily: 'Arial Black, Impact, sans-serif',
              color: 'transparent',
              WebkitTextStroke: '3px rgba(255,255,255,0.6)',
              position: 'relative',
              zIndex: 0,
              userSelect: 'none',
              marginRight: '-30px',
              paddingBottom: '10px',
              flexShrink: 0,
            }}>
              {index + 1}
            </div>
            {/* Card */}
            <div data-hover-anchor style={{
              position: 'relative',
              zIndex: 1,
              width: '115px',
              height: '170px',
              flexShrink: 0,
              borderRadius: '10px',
              overflow: 'hidden',
              boxShadow: '4px 4px 20px rgba(0,0,0,0.8)',
            }}>
              {show.thumbnail_url ? (
                <img
                  src={show.thumbnail_url}
                  alt={show.title}
                  referrerPolicy="no-referrer"
                  style={{width:'100%', height:'100%', objectFit:'cover'}}
                />
              ) : (
                <div className="card-poster-bg p1" style={{width:'100%', height:'100%'}}/>
              )}
            </div>
          </ShowCard>
        ))}
      </ScrollRow>
    </div>
  )
}

function FanFavoriteActorsRow({ actors }: { actors: any[] }) {
  if (actors.length === 0) return null
  return (
    <div className="section">
      <div className="section-header">
        <div className="section-title">Fan Favorites ⭐</div>
      </div>
      <ScrollRow style={{display: 'flex', gap: '12px', overflowX: 'auto', paddingBottom: '16px'}}>
        {actors.map((actor: any) => (
          <a
            href={`/actors/${actor.id}`}
            key={actor.id}
            style={{
              textDecoration: 'none',
              flex: '0 0 140px',
              height: '280px',
              borderRadius: '18px',
              position: 'relative',
              overflow: 'hidden',
              flexShrink: 0,
            }}
          >
            {actor.photo_url ? (
              <img
                src={actor.photo_url}
                alt={actor.name}
                referrerPolicy="no-referrer"
                style={{width: '100%', height: '100%', objectFit: 'cover'}}
              />
            ) : (
              <div style={{width: '100%', height: '100%', background: 'rgba(255,255,255,0.08)'}}/>
            )}
            <div style={{
              position: 'absolute', top: 0, left: 0, right: 0,
              padding: '14px 12px 30px',
              background: 'linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0) 100%)',
              color: '#fff', fontSize: '13px', fontWeight: 500,
            }}>
              {actor.name}
            </div>
          </a>
        ))}
      </ScrollRow>
    </div>
  )
}

// Shuffles a list the same way for everyone during a given seed (we use the week number)
function seededShuffle<T>(list: T[], seed: number): T[] {
  const arr = list.slice()
  let t = seed + 0x6d2b79f5
  const rand = () => {
    t += 0x6d2b79f5
    let r = Math.imul(t ^ (t >>> 15), 1 | t)
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r)
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296
  }
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}

export default async function Home() {
  const shows = await getShows()
  const trendingActors = await getTrendingActors()

  const featured = shows.filter((s: any) => s.is_featured && s.backdrop_url)
  const hotPicks = shows.filter((s: any) => s.is_hot_pick)

  // Trending — shows from the middle of the list (not newest, not oldest)
  const trending = shows.slice(10, 30)

  // Fan Favorites: hand-picked shows first, then a mix that changes every week (up to 20).
  // The weekly mix skips shows already in Top 10 and Trending so rows don't repeat.
  const pinnedFavs = shows.filter((s: any) => s.is_fan_favorite)
  const skipIds = new Set([...pinnedFavs, ...hotPicks, ...trending].map((s: any) => s.id))
  const weekNumber = Math.floor(Date.now() / (7 * 24 * 60 * 60 * 1000))
  const autoFavs = seededShuffle(shows.filter((s: any) => !skipIds.has(s.id)), weekNumber)
  const fanFavorites = [...pinnedFavs, ...autoFavs].slice(0, Math.max(20, pinnedFavs.length))

  // Recently Added — always the newest shows (first 20 since sorted by created_at.desc)
  const recentlyAdded = shows.slice(0, 20)

  const spicy = shows.filter((s: any) => s.is_spicy)

  return (
    <>
      <Nav/>
      <HeroBanner shows={featured} />
      <Top10Row shows={hotPicks} />
      <ShowRow title="Trending" shows={trending} seeAllHref="/trending" />
      <ShowRow title="Fan Favorites ⭐" shows={fanFavorites} />
      <FanFavoriteActorsRow actors={trendingActors} />
      <ShowRow title="Recently Added" shows={recentlyAdded} seeAllHref="/recent" />
      <ShowRow title="Spicy & Steamy Dramas 🌶️" shows={spicy} />
      <Footer/>
    </>
  )
}
