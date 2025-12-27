import React, { Suspense, lazy } from 'react'
import { Loader2 } from 'lucide-react'
import { cn } from '@/utils/utils'

interface LoadingFallbackProps {
  className?: string
  message?: string
}

export function LoadingFallback({ 
  className, 
  message = 'Loading...' 
}: LoadingFallbackProps) {
  return (
    <div className={cn(
      'flex flex-col items-center justify-center min-h-[400px] gap-4',
      className
    )}>
      <Loader2 className="h-12 w-12 animate-spin text-primary" />
      <p className="text-muted-foreground font-medium">{message}</p>
    </div>
  )
}

// Full page loading
export function PageLoading() {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center gap-6 bg-background">
      <div className="relative">
        <div className="h-24 w-24 rounded-full border-4 border-primary/20" />
        <Loader2 className="h-24 w-24 absolute inset-0 animate-spin text-primary" />
      </div>
      <div className="text-center space-y-2">
        <h2 className="text-2xl font-heading font-bold">Loading Game...</h2>
        <p className="text-muted-foreground">Please wait</p>
      </div>
    </div>
  )
}

// Skeleton loading components
export function SkeletonCard() {
  return (
    <div className="animate-pulse space-y-4 p-6 rounded-lg border bg-card">
      <div className="h-4 bg-muted rounded w-3/4" />
      <div className="space-y-2">
        <div className="h-3 bg-muted rounded" />
        <div className="h-3 bg-muted rounded w-5/6" />
      </div>
    </div>
  )
}

export function SkeletonList({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-3">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  )
}

// Lazy load helper with loading fallback
interface LazyLoadProps {
  children: React.ReactNode
  fallback?: React.ReactNode
}

export function LazyLoad({ children, fallback }: LazyLoadProps) {
  return (
    <Suspense fallback={fallback || <LoadingFallback />}>
      {children}
    </Suspense>
  )
}

// Helper to create lazy loaded components with custom fallback
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function createLazyComponent<T extends React.ComponentType<any>>(
  importFunc: () => Promise<{ default: T }>,
  fallback?: React.ReactNode
) {
  const LazyComponent = lazy(importFunc)
  
  return function LazyLoadedComponent(props: React.ComponentProps<T>) {
    return (
      <Suspense fallback={fallback || <LoadingFallback />}>
        <LazyComponent {...props} />
      </Suspense>
    )
  }
}

