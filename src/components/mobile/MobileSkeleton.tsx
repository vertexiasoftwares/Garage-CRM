import React from 'react';

export const SkeletonBox: React.FC<{
  width?: string | number;
  height?: string | number;
  borderRadius?: string | number;
  className?: string;
  style?: React.CSSProperties;
}> = ({ width = '100%', height = '16px', borderRadius = '8px', className = '', style = {} }) => {
  return (
    <div
      className={`mobile-skeleton ${className}`}
      style={{
        width,
        height,
        borderRadius,
        ...style,
      }}
    />
  );
};

export const SkeletonDashboard: React.FC = () => {
  return (
    <div className="mobile-skeleton-container" style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
      {/* Header Skeleton */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
          <SkeletonBox width="140px" height="20px" borderRadius="6px" />
          <SkeletonBox width="90px" height="13px" borderRadius="4px" />
        </div>
        <div style={{ display: 'flex', gap: '10px' }}>
          <SkeletonBox width="36px" height="36px" borderRadius="50%" />
          <SkeletonBox width="36px" height="36px" borderRadius="50%" />
        </div>
      </div>

      {/* Revenue Card (Top & Bigger) */}
      <SkeletonBox height="125px" borderRadius="14px" />

      {/* 3 Stats Pills (Below Revenue) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '8px' }}>
        <SkeletonBox height="58px" borderRadius="10px" />
        <SkeletonBox height="58px" borderRadius="10px" />
        <SkeletonBox height="58px" borderRadius="10px" />
      </div>

      {/* Quick Actions Grid */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        <SkeletonBox width="110px" height="16px" borderRadius="4px" />
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '12px' }}>
          {[...Array(6)].map((_, i) => (
            <SkeletonBox key={i} height="88px" borderRadius="14px" />
          ))}
        </div>
      </div>

      {/* Recent Jobs */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '6px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between' }}>
          <SkeletonBox width="100px" height="16px" borderRadius="4px" />
          <SkeletonBox width="60px" height="14px" borderRadius="4px" />
        </div>
        <SkeletonBox height="72px" borderRadius="14px" />
        <SkeletonBox height="72px" borderRadius="14px" />
        <SkeletonBox height="72px" borderRadius="14px" />
      </div>
    </div>
  );
};

export const SkeletonList: React.FC<{ count?: number }> = ({ count = 5 }) => {
  return (
    <div style={{ padding: '16px', display: 'flex', flexDirection: 'column', gap: '12px' }}>
      <SkeletonBox height="44px" borderRadius="12px" style={{ marginBottom: '8px' }} />
      <div style={{ display: 'flex', gap: '8px', marginBottom: '8px' }}>
        <SkeletonBox width="70px" height="32px" borderRadius="20px" />
        <SkeletonBox width="90px" height="32px" borderRadius="20px" />
        <SkeletonBox width="90px" height="32px" borderRadius="20px" />
      </div>
      {[...Array(count)].map((_, i) => (
        <SkeletonBox key={i} height="76px" borderRadius="14px" />
      ))}
    </div>
  );
};

