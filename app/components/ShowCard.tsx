'use client'
import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { createClient } from '../../lib/supabase'

type HoverShow = {
  id: number | string
  title: string
  short_title?: string | null
  description?: string | null
  genre?: string | null
  thumbnail_url?: string | null
  hover_image_url?: string | null // optional wide picture, used when a show has one
}

type Props = {
  show: HoverShow
  href: string
  className?: string
  style?: React.CSSProperties
  children?: React.ReactNode
}

const SHOW_DELAY = 450 // ms of hovering before the card pops up
const HIDE_DELAY = 150
const POP_W = 340
const MAX_CHIPS = 3

function getGenres(show: HoverShow): string[] {
  return (show.genre || '')
    .split(',')
    .map((g) => g.trim())
    .filter(Boolean)
    .slice(0, MAX_CHIPS)
}

export default function ShowCard({ show, href, className, style, children }: Props) {
  const cardRef = useRef<HTMLAnchorElement>(null)
  const popRef = useRef<HTMLDivElement>(null)
  const showTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const [open, setOpen] = useState(false)
  const [pos, setPos] = useState({ left: 0, top: 0 })
  const [userId, setUserId] = useState<string | null>(null)
  const [userToken, setUserToken] = useState<string | null>(null)
  const [inList, setInList] = useState(false)
  const [listLoading, setListLoading] = useState(false)

  function clearTimers() {
    if (showTimer.current) clearTimeout(showTimer.current)
    if (hideTimer.current) clearTimeout(hideTimer.current)
  }

  function canHover() {
    return window.matchMedia('(hover: hover) and (min-width: 641px)').matches
  }

  function openPopup() {
    const card = cardRef.current
    if (!card) return
    // Line the popup up with the poster itself (Top 10 marks its poster)
    const target = (card.querySelector('[data-hover-anchor]') as HTMLElement) || card
    const rect = target.getBoundingClientRect()
    const left = Math.min(
      Math.max(12, rect.left + rect.width / 2 - POP_W / 2),
      window.innerWidth - POP_W - 12
    )
    setPos({ left, top: Math.max(12, rect.top - 30) })
    setOpen(true)
  }

  function onEnter() {
    if (!canHover()) return
    if (hideTimer.current) clearTimeout(hideTimer.current)
    if (open) return
    showTimer.current = setTimeout(openPopup, SHOW_DELAY)
  }

  function onLeave() {
    if (showTimer.current) clearTimeout(showTimer.current)
    hideTimer.current = setTimeout(() => setOpen(false), HIDE_DELAY)
  }

  // Keep the popup fully on screen (move it up if it would run off the bottom)
  useLayoutEffect(() => {
    if (!open || !popRef.current) return
    const h = popRef.current.offsetHeight
    const maxTop = window.innerHeight - h - 12
    if (pos.top > maxTop) {
      const nextTop = Math.max(12, maxTop)
      if (nextTop !== pos.top) setPos((p) => ({ ...p, top: nextTop }))
    }
  }, [open, pos.top])

  // Close when the page or the row scrolls
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  useEffect(() => clearTimers, [])

  // When the popup opens: find out who is signed in and whether the show is saved
  useEffect(() => {
    if (!open) return
    let cancelled = false
    async function check() {
      const supabase = createClient()
      const { data } = await supabase.auth.getSession()
      const uid = data.session?.user?.id ?? null
      const token = data.session?.access_token ?? null
      if (cancelled) return
      setUserId(uid)
      setUserToken(token)
      if (!uid || !token) {
        setInList(false)
        return
      }
      const res = await fetch(
        `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Watchlist?user_id=eq.${uid}&show_id=eq.${show.id}&select=id`,
        {
          headers: {
            apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
            Authorization: `Bearer ${token}`,
          },
        }
      )
      if (!res.ok || cancelled) return
      const rows = await res.json()
      if (!cancelled) setInList(Array.isArray(rows) && rows.length > 0)
    }
    check()
    return () => {
      cancelled = true
    }
  }, [open, show.id])

  async function toggleList() {
    if (listLoading) return
    if (!userId || !userToken) {
      window.location.href = '/signin'
      return
    }
    setListLoading(true)
    try {
      if (inList) {
        await fetch(
          `${process.env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/Watchlist?user_id=eq.${userId}&show_id=eq.${show.id}`,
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
          body: JSON.stringify({ user_id: userId, show_id: show.id }),
        })
        setInList(true)
      }
    } finally {
      setListLoading(false)
    }
  }

  const picture = show.hover_image_url || show.thumbnail_url
  const genres = getGenres(show)

  return (
    <>
      <a
        ref={cardRef}
        href={href}
        className={className}
        style={style}
        onMouseEnter={onEnter}
        onMouseLeave={onLeave}
      >
        {children}
      </a>

      {open &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={popRef}
            className="hc-pop"
            style={{ left: pos.left, top: pos.top, width: POP_W }}
            onMouseEnter={() => {
              if (hideTimer.current) clearTimeout(hideTimer.current)
            }}
            onMouseLeave={onLeave}
          >
            <style>{`
              .hc-pop { position: fixed; z-index: 1000; background: #221E29; border-radius: 12px; overflow: hidden; box-shadow: 0 14px 44px rgba(0,0,0,0.65); border: 0.5px solid rgba(255,255,255,0.08); transform-origin: center top; animation: hc-in 180ms ease-out; }
              @keyframes hc-in { from { opacity: 0; transform: scale(0.94); } to { opacity: 1; transform: scale(1); } }
              .hc-media { position: relative; width: 100%; aspect-ratio: 16 / 9; background: #17141C; }
              .hc-img-link { display: block; width: 100%; height: 100%; }
              .hc-img { width: 100%; height: 100%; object-fit: cover; object-position: center 20%; display: block; }
              .hc-shade { position: absolute; left: 0; right: 0; bottom: 0; height: 60%; background: linear-gradient(to top, rgba(34,30,41,0.85), rgba(34,30,41,0)); pointer-events: none; }
              .hc-actions { position: absolute; right: 14px; bottom: 12px; display: flex; gap: 10px; }
              .hc-play, .hc-save { width: 48px; height: 48px; border-radius: 50%; border: none; padding: 0; display: flex; align-items: center; justify-content: center; cursor: pointer; text-decoration: none; color: #000; transition: transform 0.15s ease, background 0.2s ease; }
              .hc-play { background: #FB7185; }
              .hc-play:hover { background: #FDA4AF; transform: scale(1.06); }
              .hc-save { background: #D9D6D3; }
              .hc-save:hover { background: #ECEAE8; transform: scale(1.06); }
              .hc-save:disabled { opacity: 0.6; cursor: default; }
              .hc-body { padding: 14px 16px 14px; }
              .hc-title { font-family: 'Playfair Display', Georgia, serif; font-size: 20px; font-weight: 700; color: #fff; line-height: 1.25; margin-bottom: 10px; }
              .hc-chips { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 10px; }
              .hc-chip { font-size: 12px; color: rgba(255,255,255,0.85); background: rgba(255,255,255,0.1); border-radius: 6px; padding: 3px 9px; }
              .hc-desc { font-size: 13.5px; line-height: 1.55; color: rgba(255,255,255,0.85); display: -webkit-box; -webkit-line-clamp: 4; -webkit-box-orient: vertical; overflow: hidden; margin-bottom: 10px; }
              .hc-more { display: block; text-align: right; font-size: 14px; font-weight: 600; color: #FB7185; text-decoration: none; }
              .hc-more:hover { color: #FDA4AF; }
              @media (prefers-reduced-motion: reduce) { .hc-pop { animation: none; } .hc-play, .hc-save { transition: none; } }
            `}</style>

            <div className="hc-media">
              <a href={href} className="hc-img-link" aria-label={show.title}>
                {picture ? (
                  <img className="hc-img" src={picture} alt={show.title} referrerPolicy="no-referrer" />
                ) : null}
              </a>
              <div className="hc-shade" />
              <div className="hc-actions">
                <a href={href} className="hc-play" aria-label={`Play ${show.title}`}>
                  <svg width="30" height="30" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M7 4v16l13-8z" /></svg>
                </a>
                <button
                  type="button"
                  className="hc-save"
                  onClick={toggleList}
                  disabled={listLoading}
                  aria-pressed={inList}
                  aria-label={inList ? 'Saved to My List. Click to remove' : 'Save to My List'}
                  title={inList ? 'Saved to My List' : 'Save to My List'}
                >
                  {inList ? (
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h10a1 1 0 011 1v17l-6-4.2L6 21V4a1 1 0 011-1z" /><path d="M8.8 10.5l2.2 2.2 4.2-4.4" fill="none" stroke="#D9D6D3" /></svg>
                  ) : (
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h10a1 1 0 011 1v17l-6-4.2L6 21V4a1 1 0 011-1z" /><path d="M12 7v5M9.5 9.5h5" /></svg>
                  )}
                </button>
              </div>
            </div>

            <div className="hc-body">
              <div className="hc-title">{show.title}</div>
              {genres.length > 0 && (
                <div className="hc-chips">
                  {genres.map((g) => (
                    <span key={g} className="hc-chip">{g}</span>
                  ))}
                </div>
              )}
              {show.description && <div className="hc-desc">{show.description}</div>}
              <a href={href} className="hc-more">more info &gt;</a>
            </div>
          </div>,
          document.body
        )}
    </>
  )
}
