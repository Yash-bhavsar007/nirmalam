import React, { useState, useEffect } from 'react';
import { User } from 'lucide-react';
import { getImageUrl } from '../utils/imageUtils';

const UserAvatar = ({ user, src, name, size = 'md', className = '' }) => {
  const [imgError, setImgError] = useState(false);
  const rawAvatarUrl = src || user?.avatar || user?.profile_image;
  const avatarUrl = getImageUrl(rawAvatarUrl);
  const displayName = name || user?.name || 'User';

  useEffect(() => {
    setImgError(false);
  }, [avatarUrl]);

  const getInitials = (str) => {
    if (!str) return 'U';
    const parts = str.trim().split(' ');
    if (parts.length >= 2) {
      return (parts[0][0] + parts[1][0]).toUpperCase();
    }
    return str.slice(0, 2).toUpperCase();
  };

  const sizeClasses = {
    xs: 'w-7 h-7 text-[10px]',
    sm: 'w-8 h-8 text-xs',
    md: 'w-10 h-10 text-sm font-semibold',
    lg: 'w-16 h-16 text-lg font-bold',
    xl: 'w-20 h-20 text-xl font-extrabold'
  };

  const iconSizes = {
    xs: 'w-3.5 h-3.5',
    sm: 'w-4 h-4',
    md: 'w-5 h-5',
    lg: 'w-8 h-8',
    xl: 'w-10 h-10'
  };

  const currentSize = sizeClasses[size] || sizeClasses.md;
  const currentIconSize = iconSizes[size] || iconSizes.md;

  if (avatarUrl && typeof avatarUrl === 'string' && avatarUrl.trim() !== '' && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={displayName}
        className={`${currentSize} rounded-full object-cover border border-slate-200 shadow-2xs ${className}`}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div
      className={`${currentSize} rounded-full bg-emerald-100 text-[#168A45] border border-emerald-300 flex items-center justify-center font-bold select-none shrink-0 shadow-2xs ${className}`}
      title={displayName}
    >
      {displayName ? getInitials(displayName) : <User className={currentIconSize} />}
    </div>
  );
};

export default UserAvatar;
