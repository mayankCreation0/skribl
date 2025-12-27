import React from 'react'
import { cn } from '@/utils/utils'

interface ContainerProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  className?: string
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl' | 'full'
}

const maxWidthClasses = {
  sm: 'max-w-screen-sm',
  md: 'max-w-screen-md',
  lg: 'max-w-screen-lg',
  xl: 'max-w-screen-xl',
  '2xl': 'max-w-screen-2xl',
  full: 'max-w-full',
}

export function Container({ 
  children, 
  className, 
  maxWidth = 'xl',
  ...props 
}: ContainerProps) {
  return (
    <div
      className={cn(
        'w-full mx-auto px-4 sm:px-6 lg:px-8',
        maxWidthClasses[maxWidth],
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

interface GridProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  cols?: 1 | 2 | 3 | 4 | 6 | 12
  gap?: 2 | 4 | 6 | 8
  className?: string
}

const gridColsClasses = {
  1: 'grid-cols-1',
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
  6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
  12: 'grid-cols-12',
}

const gridGapClasses = {
  2: 'gap-2',
  4: 'gap-4',
  6: 'gap-6',
  8: 'gap-8',
}

export function Grid({ 
  children, 
  cols = 1, 
  gap = 4, 
  className,
  ...props 
}: GridProps) {
  return (
    <div
      className={cn(
        'grid',
        gridColsClasses[cols],
        gridGapClasses[gap],
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

interface FlexProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  direction?: 'row' | 'col'
  align?: 'start' | 'center' | 'end' | 'stretch'
  justify?: 'start' | 'center' | 'end' | 'between' | 'around'
  gap?: 1 | 2 | 3 | 4 | 6 | 8
  wrap?: boolean
  className?: string
}

export function Flex({ 
  children, 
  direction = 'row',
  align = 'start',
  justify = 'start',
  gap = 2,
  wrap = false,
  className,
  ...props 
}: FlexProps) {
  return (
    <div
      className={cn(
        'flex',
        direction === 'col' ? 'flex-col' : 'flex-row',
        `items-${align}`,
        `justify-${justify}`,
        `gap-${gap}`,
        wrap && 'flex-wrap',
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

interface StackProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  gap?: 2 | 4 | 6 | 8
  className?: string
}

export function Stack({ children, gap = 4, className, ...props }: StackProps) {
  return (
    <div
      className={cn('flex flex-col', `gap-${gap}`, className)}
      {...props}
    >
      {children}
    </div>
  )
}

interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  children: React.ReactNode
  variant?: 'default' | 'glass' | 'gradient'
  className?: string
}

export function Card({ 
  children, 
  variant = 'default', 
  className,
  ...props 
}: CardProps) {
  const variantClasses = {
    default: 'bg-card border border-border',
    glass: 'glass',
    gradient: 'gradient-purple-pink text-white',
  }

  return (
    <div
      className={cn(
        'rounded-lg p-6 shadow-lg',
        variantClasses[variant],
        className
      )}
      {...props}
    >
      {children}
    </div>
  )
}

interface ResponsiveProps {
  mobile: React.ReactNode
  desktop: React.ReactNode
}

export function Responsive({ mobile, desktop }: ResponsiveProps) {
  return (
    <>
      <div className="block md:hidden">{mobile}</div>
      <div className="hidden md:block">{desktop}</div>
    </>
  )
}

interface ShowProps {
  above?: 'sm' | 'md' | 'lg' | 'xl'
  below?: 'sm' | 'md' | 'lg' | 'xl'
  children: React.ReactNode
}

export function Show({ above, below, children }: ShowProps) {
  let className = ''
  
  if (above) {
    className = above === 'sm' ? 'hidden sm:block' :
                above === 'md' ? 'hidden md:block' :
                above === 'lg' ? 'hidden lg:block' : 'hidden xl:block'
  }
  
  if (below) {
    className = below === 'sm' ? 'block sm:hidden' :
                below === 'md' ? 'block md:hidden' :
                below === 'lg' ? 'block lg:hidden' : 'block xl:hidden'
  }

  return <div className={className}>{children}</div>
}

