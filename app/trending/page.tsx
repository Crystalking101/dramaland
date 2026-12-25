import Nav from '../components/Nav'
import Footer from '../components/Footer'
import ShowCard from '../components/ShowCard'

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

export default async function Trending() {
  const allShows = await getShows()

  // Order: Hot Picks, then Fan Favorites, then the rotating trending picks, then everything else (newest first)
  const seen = new Set<string>()
  const shows: any[] = []
  const add = (list: any[]) => {
    list.forEach((s: any) => {
      if (!seen.has(s.id)) {
        seen.add(s.id)
        shows.push(s)
      }
    })
  }
  add(allShows.filter((s: any) => s.is_hot_pick))
  add(allShows.filter((s: any) => s.is_fan_favorite))
  add(allShows.slice(10, 30))
  add(allShows)

  return (
    <>
      <Nav/>
      <div className="section">
        <div className="section-header">
          <div className="section-title">Trending Now</div>
        </div>
        <div className="search-grid">
          {shows.map((show: any) => (
            <ShowCard
              key={show.id}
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
              style={{textDecoration:'none'}}
            >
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
        </div>
      </div>
      <Footer/>
    </>
  )
}
