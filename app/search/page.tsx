'use client'
import { useState, useEffect, Suspense } from 'react'
import { useSearchParams } from 'next/navigation'
import Nav from '../components/Nav'
import Footer from '../components/Footer'
import ShowCard from '../components/ShowCard'

// Lowercase, remove accents, and drop spaces/dashes/dots so
// "Li Zhuo yang", "LI ZHUOYANG" and "li-zhuoyang" all become "lizhuoyang"
function clean(text: string | null | undefined) {
  return (text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
}

function SearchContent() {
  const searchParams = useSearchParams()
  const [query, setQuery] = useState(searchParams.get('q') || '')
  const [results, setResults] = useState<any[]>([])
  const [allShows, setAllShows] = useState<any[]>([])
  const [allActors, setAllActors] = useState<any[]>([])
  const [actorResults, setActorResults] = useState<any[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    async function loadShows() {
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Shows?is_published=eq.true&select=*&order=created_at.desc`,
        {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
          }
        }
      )
      const data = await res.json()
      setAllShows(data)
      setLoading(false)
    }
    loadShows()

    // Actors (for the Actors row at the top of the results)
    async function loadActors() {
      try {
        const res = await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Actors?select=id,name,photo_url&limit=1000`,
          {
            headers: {
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
              Authorization: `Bearer ${process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!}`,
            }
          }
        )
        if (!res.ok) return
        const data = await res.json()
        if (Array.isArray(data)) setAllActors(data)
      } catch {
        // if actors can't load, the dramas still work
      }
    }
    loadActors()
  }, [])

  useEffect(() => {
    const q = searchParams.get('q') || ''
    setQuery(q)
  }, [searchParams])

  useEffect(() => {
    if (!query.trim()) {
      setResults(allShows)
      return
    }
    const q = query.toLowerCase()
    const qClean = clean(query)
    const filtered = allShows.filter((show: any) => {
      // Old matching still works (genre and description keep their spaces)
      if (
        show.title?.toLowerCase().includes(q) ||
        show.genre?.toLowerCase().includes(q) ||
        show.description?.toLowerCase().includes(q) ||
        show.cast?.toLowerCase().includes(q)
      ) return true

      if (!qClean) return false

      // New matching: ignore spaces, dashes, accents in titles and cast
      if (clean(show.title).includes(qClean)) return true
      if (clean(show.short_title).includes(qClean)) return true

      // Check each actor name on its own so a search can't match across two names
      const names = (show.cast || '').split(/[,&/;、]|\band\b/i)
      return names.some((name: string) => clean(name).includes(qClean))
    })
    setResults(filtered)
  }, [query, allShows])

  // Actors whose name matches the search (ignores spaces, caps and accents)
  useEffect(() => {
    const qClean = clean(query)
    if (!query.trim() || !qClean) {
      setActorResults([])
      return
    }
    const q = query.toLowerCase()
    const matches = allActors.filter((a: any) =>
      a.name?.toLowerCase().includes(q) || clean(a.name).includes(qClean)
    )
    setActorResults(matches)
  }, [query, allActors])

  return (
    <>
      <style>{`
        .search-actors { padding: 0 28px 24px; }
        .search-actors-title { font-family: 'Playfair Display', Georgia, serif; font-size: 18px; font-weight: 700; color: #fff; margin-bottom: 14px; }
        .search-dramas-title { padding: 0 28px; }
        .search-actors-row { display: flex; gap: 16px; overflow-x: auto; padding-bottom: 8px; }
        .search-actor-card { flex: 0 0 120px; width: 120px; text-decoration: none; display: block; }
        .search-actor-photo { width: 120px; height: 240px; border-radius: 14px; overflow: hidden; background: rgba(255,255,255,0.08); margin-bottom: 8px; transition: transform 0.2s; }
        .search-actor-card:hover .search-actor-photo { transform: translateY(-4px); }
        .search-actor-name { color: #F0EEE8; font-size: 14px; font-weight: 500; text-align: center; line-height: 1.3; }
        .search-actor-card:hover .search-actor-name { color: #FB7185; }
        @media (max-width: 640px) {
          .search-actors { padding: 0 16px 20px; }
          .search-dramas-title { padding: 0 16px; }
          .search-actor-card, .search-actor-photo { width: 104px; }
          .search-actor-card { flex-basis: 104px; }
          .search-actor-photo { height: 208px; }
        }
      `}</style>
      <div className="search-results-header">
        <div className="results-query">
          {query ? (
            <>Results for <span className="pink">&quot;{query}&quot;</span></>
          ) : (
            <>All Shows</>
          )}
        </div>
        <div className="results-count">
          {loading
            ? 'Loading...'
            : `Showing ${results.length} result${results.length !== 1 ? 's' : ''}${actorResults.length > 0 ? ` and ${actorResults.length} actor${actorResults.length !== 1 ? 's' : ''}` : ''}`}
        </div>
      </div>

      {loading ? (
        <div style={{textAlign:'center', color:'#FB7185', padding:'60px', fontFamily:'Playfair Display, serif', fontSize:'22px'}}>
          Loading...
        </div>
      ) : results.length === 0 && actorResults.length === 0 ? (
        <div style={{textAlign:'center', color:'rgba(255,255,255,0.4)', padding:'60px', fontSize:'15px'}}>
          No shows found for &quot;{query}&quot; 🩷
        </div>
      ) : (
        <>
        {actorResults.length > 0 && (
          <div className="search-actors">
            <div className="search-actors-title">Actors</div>
            <div className="search-actors-row">
              {actorResults.map((actor: any) => (
                <a key={actor.id} href={`/actors/${actor.id}`} className="search-actor-card">
                  <div className="search-actor-photo">
                    {actor.photo_url ? (
                      <img
                        src={actor.photo_url}
                        alt={actor.name}
                        referrerPolicy="no-referrer"
                        style={{width:'100%', height:'100%', objectFit:'cover', objectPosition:'center top'}}
                      />
                    ) : (
                      <div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', fontSize:'44px', color:'rgba(255,255,255,0.35)', fontFamily:'Playfair Display, Georgia, serif'}}>
                        {(actor.name || '?').trim().charAt(0).toUpperCase()}
                      </div>
                    )}
                  </div>
                  <div className="search-actor-name">{actor.name}</div>
                </a>
              ))}
            </div>
          </div>
        )}
        {results.length > 0 && actorResults.length > 0 && (
          <div className="search-actors-title search-dramas-title">Dramas</div>
        )}
        <div className="search-grid">
          {results.map((show: any) => (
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
        </>
      )}
    </>
  )
}

export default function Search() {
  return (
    <>
      <Nav/>
      <Suspense fallback={<div style={{textAlign:'center', color:'#FB7185', padding:'60px'}}>Loading...</div>}>
        <SearchContent/>
      </Suspense>
      <Footer/>
    </>
  )
}
