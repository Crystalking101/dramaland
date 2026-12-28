'use client'
import { useState, useEffect, useRef } from 'react'
import { createClient } from '../../lib/supabase'

const ROTATE_MS = 10000 // auto-rotate every 10 seconds
const SLIDE_MS = 600 // how long the picture glide takes
// The text trails behind the picture: it leaves a moment after the picture starts moving,
// then the next show's text settles in. The Play and Save buttons never move.
const TEXT_OUT_AT = 200 // text starts leaving
const TEXT_SWAP_AT = 580 // text swaps to the next show
const TEXT_END = 1100 // everything is finished
const MAX_CHIPS = 4 // genre chips shown on desktop (phones show 3)

// Title fonts you can pick in the admin (keep this list the same in the admin page)
const TITLE_FONTS: { name: string; family: string; size: number }[] = [
  { name: 'Playfair Display', family: "'Playfair Display', serif", size: 28 },
  { name: 'Cinzel', family: "'Cinzel', serif", size: 26 },
  { name: 'Cormorant Garamond', family: "'Cormorant Garamond', serif", size: 34 },
  { name: 'Great Vibes', family: "'Great Vibes', cursive", size: 42 },
  { name: 'Bebas Neue', family: "'Bebas Neue', sans-serif", size: 38 },
]
const isHex = (c: any) => typeof c === 'string' && /^#[0-9a-fA-F]{6}$/.test(c)

function getGenres(show: any): string[] {
  const raw = show?.genre
  if (!raw) return []
  const list = Array.isArray(raw) ? raw : String(raw).split(',')
  return list
    .map((g: any) => String(g).trim())
    .filter((g: string) => g.length > 0)
    .slice(0, MAX_CHIPS)
}

export default function HeroBanner({ shows }: { shows: any[] }) {
  const [current, setCurrent] = useState(0) // slide that is showing (or sliding in)
  const [prev, setPrev] = useState<number | null>(null) // slide that is sliding out
  const [dir, setDir] = useState<'fwd' | 'back'>('fwd')
  const [textIdx, setTextIdx] = useState(0) // which show the text and buttons belong to
  const [textPhase, setTextPhase] = useState<'idle' | 'out' | 'in'>('idle')

  // My List (Save button)
  const [userId, setUserId] = useState<string | null>(null)
  const [userToken, setUserToken] = useState<string | null>(null)
  const [inList, setInList] = useState(false)
  const [listLoading, setListLoading] = useState(false)

  const animating = useRef(false)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const touchStart = useRef<{ x: number; y: number } | null>(null)

  const n = shows ? shows.length : 0
  const textShow = shows && shows.length > 0 ? (shows[textIdx] || shows[0]) : null
  const textShowId = textShow ? textShow.id : null

  // Clear any running timers when the component goes away
  useEffect(() => {
    return () => {
      timers.current.forEach(clearTimeout)
    }
  }, [])

  // Load all the hero pictures early so the slide never shows a blank
  useEffect(() => {
    if (!shows) return
    shows.forEach((s: any) => {
      const src = s.backdrop_url || s.thumbnail_url
      if (!src) return
      const img = new Image()
      img.referrerPolicy = 'no-referrer'
      img.src = src
    })
  }, [shows])

  // Find out who is signed in
  useEffect(() => {
    const supabase = createClient()
    supabase.auth.getSession().then(({ data }) => {
      setUserId(data.session?.user?.id ?? null)
      setUserToken(data.session?.access_token ?? null)
    })
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserId(session?.user?.id ?? null)
      setUserToken(session?.access_token ?? null)
    })
    return () => listener.subscription.unsubscribe()
  }, [])

  // Check whether the show on screen is already in My List
  useEffect(() => {
    let cancelled = false
    setInList(false)
    async function checkList() {
      if (!userId || !userToken || textShowId === null) return
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Watchlist?user_id=eq.${userId}&show_id=eq.${textShowId}&select=id`,
        {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            Authorization: `Bearer ${userToken}`,
          },
        }
      )
      if (!res.ok || cancelled) return
      const data = await res.json()
      if (!cancelled) setInList(Array.isArray(data) && data.length > 0)
    }
    checkList()
    return () => {
      cancelled = true
    }
  }, [userId, userToken, textShowId])

  async function toggleList() {
    if (textShowId === null || listLoading) return
    if (!userId || !userToken) {
      window.location.href = '/signin'
      return
    }
    setListLoading(true)
    try {
      if (inList) {
        await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Watchlist?user_id=eq.${userId}&show_id=eq.${textShowId}`,
          {
            method: 'DELETE',
            headers: {
              apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
              Authorization: `Bearer ${userToken}`,
            },
          }
        )
        setInList(false)
      } else {
        await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Watchlist`, {
          method: 'POST',
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            Authorization: `Bearer ${userToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ user_id: userId, show_id: textShowId }),
        })
        setInList(true)
      }
    } finally {
      setListLoading(false)
    }
  }

  function go(next: number, direction: 'fwd' | 'back') {
    if (animating.current || next === current || n <= 1) return

    const reduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced) {
      setCurrent(next)
      setTextIdx(next)
      return
    }

    animating.current = true
    setDir(direction)
    setPrev(current)
    setCurrent(next)

    // 1) The picture starts gliding right away.
    // 2) A moment later the title, chips and description slide away (buttons stay put).
    timers.current.push(setTimeout(() => setTextPhase('out'), TEXT_OUT_AT))
    // 3) Swap to the next show's text and slide it in
    timers.current.push(
      setTimeout(() => {
        setTextIdx(next)
        setTextPhase('in')
      }, TEXT_SWAP_AT)
    )
    // The picture is done: drop the old slide
    timers.current.push(
      setTimeout(() => {
        setPrev(null)
      }, SLIDE_MS + 50)
    )
    // Everything is finished: unlock
    timers.current.push(
      setTimeout(() => {
        setTextPhase('idle')
        animating.current = false
      }, TEXT_END)
    )
  }

  function goNext() {
    go((current + 1) % n, 'fwd')
  }

  function goPrev() {
    go((current - 1 + n) % n, 'back')
  }

  // Auto-rotate. The timer restarts every time the slide changes,
  // so clicking an arrow or dot gives a fresh 10 seconds.
  useEffect(() => {
    if (n <= 1) return
    const t = setTimeout(() => {
      go((current + 1) % n, 'fwd')
    }, ROTATE_MS)
    return () => clearTimeout(t)
  }, [current, n])

  if (!shows || shows.length === 0 || !textShow) return null

  const genres = getGenres(textShow)
  // animation class for the text (title, chips, description) while the slide changes
  const tcls = textPhase === 'out' ? `t-out-${dir}` : textPhase === 'in' ? `t-in-${dir}` : ''

  // Title: logo image first, then styled text, then the plain default
  const titleLogo: string | null = textShow.title_logo_url ? String(textShow.title_logo_url).trim() || null : null
  const titleFont = TITLE_FONTS.find((f) => f.name === textShow.title_font) || null
  const titleStyle: React.CSSProperties = {}
  if (titleFont) {
    titleStyle.fontFamily = titleFont.family
    titleStyle.fontSize = titleFont.size
  }
  if (isHex(textShow.title_color)) titleStyle.color = textShow.title_color

  function onTouchStart(e: React.TouchEvent) {
    const t = e.touches[0]
    touchStart.current = { x: t.clientX, y: t.clientY }
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (!touchStart.current) return
    const t = e.changedTouches[0]
    const dx = t.clientX - touchStart.current.x
    const dy = t.clientY - touchStart.current.y
    touchStart.current = null
    // only count clear sideways swipes, not scrolling up and down
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
      if (dx < 0) goNext()
      else goPrev()
    }
  }

  function slideImage(index: number) {
    const s = shows[index]
    return (
      <img
        src={s.backdrop_url || s.thumbnail_url}
        alt={s.title}
        referrerPolicy="no-referrer"
        style={{width: '100%', height: '100%', objectFit: 'cover', objectPosition: 'center center'}}
      />
    )
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cinzel:wght@700&family=Cormorant+Garamond:wght@700&family=Great+Vibes&family=Bebas+Neue&display=swap');
        .hero-inner { position: relative; width: 100%; height: 680px; margin-bottom: -100px; overflow: hidden; background: #17141C; }
        .section { position: relative; z-index: 1; }
        .hero-slide { position: absolute; inset: 0; }
        .hero-slide.in-fwd { animation: heroInFwd ${SLIDE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1) both; }
        .hero-slide.out-fwd { animation: heroOutFwd ${SLIDE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1) both; }
        .hero-slide.in-back { animation: heroInBack ${SLIDE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1) both; }
        .hero-slide.out-back { animation: heroOutBack ${SLIDE_MS}ms cubic-bezier(0.22, 0.61, 0.36, 1) both; }
        @keyframes heroInFwd { from { transform: translateX(100%); } to { transform: translateX(0); } }
        @keyframes heroOutFwd { from { transform: translateX(0); } to { transform: translateX(-100%); } }
        @keyframes heroInBack { from { transform: translateX(-100%); } to { transform: translateX(0); } }
        @keyframes heroOutBack { from { transform: translateX(0); } to { transform: translateX(100%); } }
        .hero-fade-bottom { position: absolute; left: 0; right: 0; bottom: 0; height: 340px; background: linear-gradient(to top, #17141C 0%, rgba(23,20,28,0.98) 8%, rgba(23,20,28,0.92) 18%, rgba(23,20,28,0.8) 30%, rgba(23,20,28,0.62) 44%, rgba(23,20,28,0.42) 58%, rgba(23,20,28,0.24) 72%, rgba(23,20,28,0.1) 86%, rgba(23,20,28,0) 100%); pointer-events: none; }
        .hero-fade-top { position: absolute; left: 0; right: 0; top: 0; height: 90px; background: linear-gradient(to bottom, rgba(23,20,28,0.35) 0%, rgba(23,20,28,0) 100%); pointer-events: none; }
        .hero-fade-left { position: absolute; left: 0; top: 0; bottom: 0; width: 55%; background: linear-gradient(to right, rgba(23,20,28,0.85) 0%, rgba(23,20,28,0.4) 50%, rgba(23,20,28,0) 100%); pointer-events: none; }
        .hero-content { position: absolute; bottom: 130px; left: 72px; max-width: 440px; }
        .t-out-fwd { animation: txtOutFwd 260ms ease-in both; }
        .t-out-back { animation: txtOutBack 260ms ease-in both; }
        .t-in-fwd { animation: txtInFwd 380ms cubic-bezier(0.22, 0.61, 0.36, 1) both; }
        .t-in-back { animation: txtInBack 380ms cubic-bezier(0.22, 0.61, 0.36, 1) both; }
        .hero-chips.t-out-fwd, .hero-chips.t-out-back { animation-delay: 50ms; }
        .hero-desc.t-out-fwd, .hero-desc.t-out-back { animation-delay: 100ms; }
        .hero-chips.t-in-fwd, .hero-chips.t-in-back { animation-delay: 60ms; }
        .hero-desc.t-in-fwd, .hero-desc.t-in-back { animation-delay: 120ms; }
        @keyframes txtOutFwd { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(-48px); } }
        @keyframes txtOutBack { from { opacity: 1; transform: translateX(0); } to { opacity: 0; transform: translateX(48px); } }
        @keyframes txtInFwd { from { opacity: 0; transform: translateX(48px); } to { opacity: 1; transform: translateX(0); } }
        @keyframes txtInBack { from { opacity: 0; transform: translateX(-48px); } to { opacity: 1; transform: translateX(0); } }
        @media (min-width: 641px) {
          div.section { padding-left: 72px; padding-right: 72px; }
        }
        .hero-title-logo { display: block; max-width: 100%; max-height: 175px; width: auto; height: auto; filter: drop-shadow(0 4px 12px rgba(0,0,0,0.6)); }
        .hero-title { font-family: 'Playfair Display', serif; font-size: 28px; font-weight: 700; color: #fff; line-height: 1.15; margin-bottom: 40px; text-shadow: 0 4px 12px rgba(0,0,0,0.9); }
        .hero-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 12px; }
        .hero-chip { padding: 5px 12px; border-radius: 6px; background: rgba(255,255,255,0.16); color: #F0EEE8; font-size: 13px; line-height: 1.3; }
        .hero-actions { display: flex; gap: 14px; align-items: center; }
        .hero-play, .hero-save { width: 64px; height: 64px; border-radius: 50%; border: none; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; text-decoration: none; color: #000; transition: transform 0.15s ease, background 0.2s ease; }
        .hero-play { background: #FB7185; }
        .hero-play-icon { width: 40px; height: 40px; }
        .hero-play:hover { background: #FDA4AF; transform: scale(1.05); }
        .hero-save { background: #D9D6D3; }
        .hero-save:hover { background: #ECEAE8; transform: scale(1.05); }
        .hero-save:disabled { opacity: 0.6; cursor: default; }
        .hero-dots { position: absolute; bottom: 118px; right: 72px; display: flex; gap: 6px; }
        .hero-arrow { position: absolute; top: 50%; transform: translateY(-50%); width: 56px; height: 72px; background: none; border: none; color: #fff; display: flex; align-items: center; justify-content: center; cursor: pointer; padding: 0; filter: drop-shadow(0 2px 6px rgba(0,0,0,0.7)); opacity: 0.85; transition: opacity 0.2s ease; }
        .hero-arrow:hover { opacity: 1; }
        .hero-arrow-left { left: 8px; }
        .hero-arrow-right { right: 8px; }
        @media (max-width: 640px) {
          .hero-inner { height: 80vh; height: 80svh; min-height: 520px; max-height: 760px; margin-bottom: -70px; }
          .hero-fade-bottom { height: 280px; }
          .hero-title { margin-bottom: 0; padding-right: 126px; }
          .hero-chips { display: none; }
          .hero-desc { display: none !important; }
          .hero-actions { position: absolute; right: 0; bottom: 0; gap: 10px; }
          .hero-title-logo { max-height: 110px; }
          .hero-fade-left { width: 100%; background: linear-gradient(to right, rgba(23,20,28,0.6) 0%, rgba(23,20,28,0) 100%); }
          .hero-content { bottom: 100px; left: 28px; right: 28px; max-width: none; display: flex; align-items: center; min-height: 52px; }
          .hero-chip:nth-child(n+4) { display: none; }
          .hero-play, .hero-save { width: 52px; height: 52px; }
          .hero-actions .hero-save { order: 1; }
          .hero-actions .hero-play { order: 2; }
          .hero-play-icon { width: 32px; height: 32px; }
          .hero-dots { bottom: 74px; left: 28px; right: auto; }
          .hero-arrow { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .hero-slide.in-fwd, .hero-slide.out-fwd, .hero-slide.in-back, .hero-slide.out-back { animation-duration: 0.01ms; }
          .t-out-fwd, .t-out-back, .t-in-fwd, .t-in-back { animation-duration: 0.01ms; animation-delay: 0ms !important; }
          .hero-play, .hero-save { transition: none; }
        }
      `}</style>

      <div className="hero-inner" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>

        {/* Backdrop images: the old one glides out while the new one glides in */}
        {prev !== null && (
          <div key={`prev-${prev}`} className={`hero-slide out-${dir}`}>
            {slideImage(prev)}
          </div>
        )}
        <div key={`cur-${current}`} className={`hero-slide${prev !== null ? ` in-${dir}` : ''}`}>
          {slideImage(current)}
        </div>

        {/* Fades into the page */}
        <div className="hero-fade-left" />
        <div className="hero-fade-top" />
        <div className="hero-fade-bottom" />

        {/* Content */}
        <div className="hero-content">
          <div className={`hero-title ${tcls}`} style={titleLogo ? undefined : titleStyle}>
            {titleLogo ? (
              <img className="hero-title-logo" src={titleLogo} alt={textShow.title} referrerPolicy="no-referrer" />
            ) : (
              textShow.title
            )}
          </div>

          {/* Genre chips */}
          {genres.length > 0 && (
            <div className={`hero-chips ${tcls}`}>
              {genres.map((g: string, i: number) => (
                <span key={`${g}-${i}`} className="hero-chip">{g}</span>
              ))}
            </div>
          )}

          <div className={`hero-desc ${tcls}`} style={{fontSize: '13px', color: 'rgba(255,255,255,0.88)', lineHeight: 1.6, marginBottom: '16px', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden', textShadow: '0 2px 6px rgba(0,0,0,0.8)'}}>
            {textShow.description}
          </div>

          {/* Play and Save */}
          <div className="hero-actions">
            <a
              href={`/show/${textShow.id}`}
              className="hero-play"
              aria-label={`Play ${textShow.title}`}
              title="Play"
            >
              <svg className="hero-play-icon" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
            </a>
            <button
              className="hero-save"
              onClick={toggleList}
              disabled={listLoading}
              aria-pressed={inList}
              aria-label={inList ? 'Saved to My List. Click to remove' : 'Save to My List'}
              title={inList ? 'Saved to My List' : 'Save to My List'}
            >
              {inList ? (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h10a1 1 0 011 1v17l-6-4.2L6 21V4a1 1 0 011-1z" /><path d="M8.8 10.5l2.2 2.2 4.2-4.4" fill="none" stroke="#D9D6D3" /></svg>
              ) : (
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h10a1 1 0 011 1v17l-6-4.2L6 21V4a1 1 0 011-1z" /><path d="M12 7v5M9.5 9.5h5" /></svg>
              )}
            </button>
          </div>
        </div>

        {/* Arrows (no circle, just the chevron) */}
        {shows.length > 1 && (
          <>
            <button className="hero-arrow hero-arrow-left" onClick={goPrev} aria-label="Previous show">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
            </button>
            <button className="hero-arrow hero-arrow-right" onClick={goNext} aria-label="Next show">
              <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </button>
          </>
        )}

        {/* Dot indicators */}
        {shows.length > 1 && (
          <div className="hero-dots">
            {shows.map((_: any, i: number) => (
              <button
                key={i}
                onClick={() => go(i, i > current ? 'fwd' : 'back')}
                aria-label={`Show ${i + 1}`}
                style={{width: i === current ? '20px' : '6px', height: '6px', borderRadius: '3px', background: i === current ? '#FB7185' : 'rgba(255,255,255,0.4)', border: 'none', cursor: 'pointer', padding: 0, transition: 'all 0.3s ease'}}
              />
            ))}
          </div>
        )}
      </div>
    </>
  )
}
