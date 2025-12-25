import { useEffect, useState } from 'react'
import { BREAKPOINTS } from '@/config/constants'

type Breakpoint = keyof typeof BREAKPOINTS

export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(false)

  useEffect(() => {
    const media = window.matchMedia(query)
    
    if (media.matches !== matches) {
      setMatches(media.matches)
    }

    const listener = (event: MediaQueryListEvent) => {
      setMatches(event.matches)
    }

    media.addEventListener('change', listener)
    return () => media.removeEventListener('change', listener)
  }, [matches, query])

  return matches
}

export function useBreakpoint(breakpoint: Breakpoint): boolean {
  return useMediaQuery(`(min-width: ${BREAKPOINTS[breakpoint]}px)`)
}

export function useIsMobile(): boolean {
  return !useBreakpoint('md')
}

export function useIsTablet(): boolean {
  const isAboveMd = useBreakpoint('md')
  const isBelowLg = !useBreakpoint('lg')
  return isAboveMd && isBelowLg
}

export function useIsDesktop(): boolean {
  return useBreakpoint('lg')
}

export function useResponsive() {
  const isMobile = useIsMobile()
  const isTablet = useIsTablet()
  const isDesktop = useIsDesktop()

  return {
    isMobile,
    isTablet,
    isDesktop,
    breakpoint: isMobile ? 'mobile' : isTablet ? 'tablet' : 'desktop',
  }
}

