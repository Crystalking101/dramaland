'use client'
import { useRef, useState, useEffect, useCallback } from 'react'

type ScrollRowProps = {
  children?: React.ReactNode
  className?: string
  style?: React.CSSProperties
  [key: string]: any
}

// Wraps a horizontally scrolling row and adds left/right arrows that
// appear in the empty side margins when you hover over them.
export default function ScrollRow({ children, className, style }: ScrollRowProps) {
  const holderRef = useRef<HTMLDivElement>(null)
  const [canLeft, setCanLeft] = useState(false)
  const [canRight, setCanRight] = useState(false)

  // Find the element that actually scrolls sideways
  const getScroller = useCallback((): HTMLElement | null => {
    const holder = holderRef.current
    if (!holder) return null
    const isScroller = (el: Element) => {
      const ox = window.getComputedStyle(el).overflowX
      return ox === 'auto' || ox === 'scroll'
    }
    if (isScroller(holder)) return holder
    const child = Array.from(holder.children).find(isScroller)
    return (child as HTMLElement) || holder
  }, [])

  const update = useCallback(() => {
    const s = getScroller()
    if (!s) return
    setCanLeft(s.scrollLeft > 1)
    setCanRight(s.scrollLeft + s.clientWidth < s.scrollWidth - 1)
  }, [getScroller])

  useEffect(() => {
    const s = getScroller()
    if (!s) return
    update()
    s.addEventListener('scroll', update, { passive: true })
    window.addEventListener('resize', update)
    window.addEventListener('load', update)

    let ro: ResizeObserver | null = null
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(update)
      ro.observe(s)
      Array.from(s.children).forEach((c) => ro!.observe(c))
    }

    return () => {
      s.removeEventListener('scroll', update)
      window.removeEventListener('resize', update)
      window.removeEventListener('load', update)
      if (ro) ro.disconnect()
    }
  }, [getScroller, update])

  function scrollByPage(direction: 1 | -1) {
    const s = getScroller()
    if (!s) return
    s.scrollBy({ left: direction * s.clientWidth * 0.8, behavior: 'smooth' })
  }

  return (
    <>
      <style>{`
        .scrollrow-holder { position: relative; }
        .scrollrow-btn { position: absolute; top: 0; bottom: 0; width: 72px; display: flex; align-items: center; justify-content: center; background: none; border: none; padding: 0; color: #fff; cursor: pointer; opacity: 0; transition: opacity 200ms ease; z-index: 2; }
        .scrollrow-btn svg { filter: drop-shadow(0 2px 6px rgba(0,0,0,0.7)); }
        .scrollrow-btn:hover, .scrollrow-btn:focus-visible { opacity: 1; }
        .scrollrow-left { left: -72px; }
        .scrollrow-right { right: -72px; }
        @media (max-width: 640px), (hover: none) {
          .scrollrow-btn { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          .scrollrow-btn { transition: none; }
        }
      `}</style>

      <div className="scrollrow-holder" ref={holderRef}>
        <div className={className} style={style}>
          {children}
        </div>

        {canLeft && (
          <button
            type="button"
            className="scrollrow-btn scrollrow-left"
            onClick={() => scrollByPage(-1)}
            aria-label="Scroll left"
          >
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7" /></svg>
          </button>
        )}
        {canRight && (
          <button
            type="button"
            className="scrollrow-btn scrollrow-right"
            onClick={() => scrollByPage(1)}
            aria-label="Scroll right"
          >
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
          </button>
        )}
      </div>
    </>
  )
}
