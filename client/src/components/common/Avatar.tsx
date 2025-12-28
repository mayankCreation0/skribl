/**
 * Avatar component for displaying player avatars
 */

import React from 'react';
import avatar1 from '../../assets/avatars/avatar-1.svg';

interface AvatarProps {
  src: string;
  alt?: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const sizeClasses = {
  sm: 'w-8 h-8',
  md: 'w-12 h-12',
  lg: 'w-16 h-16',
  xl: 'w-24 h-24',
};

export const Avatar: React.FC<AvatarProps> = ({
  src,
  alt = 'Player avatar',
  size = 'md',
  className = '',
}) => {
  return (
    <div
      className={`${sizeClasses[size]} rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 flex items-center justify-center ${className}`}
    >
      <img
        src={src}
        alt={alt}
        className="w-full h-full object-cover"
        onError={(e) => {
          // Fallback to a default avatar if image fails to load
          e.currentTarget.src = avatar1;
        }}
      />
    </div>
  );
};

export default Avatar;