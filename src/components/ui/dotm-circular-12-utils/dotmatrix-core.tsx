import React from "react";

export interface DotMatrixCommonProps
  extends Omit<React.HTMLAttributes<HTMLDivElement>, "children"> {
  size?: number;
  dotSize?: number;
  gap?: number;
  speed?: number;
  pattern?: "full" | string;
  animated?: boolean;
  hoverAnimated?: boolean;
  color?: string;
}

export interface DotResolverContext {
  row: number;
  col: number;
  phase: "idle" | "active" | "hover";
}

export type DotAnimationResolver = (ctx: DotResolverContext) => {
  className?: string;
  style?: React.CSSProperties;
};

interface DotMatrixBaseProps extends DotMatrixCommonProps {
  phase: "idle" | "active" | "hover";
  reducedMotion?: boolean;
  animationResolver: DotAnimationResolver;
}

const GRID_SIZE = 5;

export function isWithinCircularMask(row: number, col: number): boolean {
  const x = col - 2;
  const y = row - 2;
  return x * x + y * y <= 5;
}

export function DotMatrixBase({
  size = 36,
  dotSize = 5,
  gap,
  speed: _speed,
  pattern: _pattern,
  animated: _animated,
  hoverAnimated: _hoverAnimated,
  phase,
  reducedMotion: _reducedMotion,
  animationResolver,
  color,
  className = "",
  style,
  ...rest
}: DotMatrixBaseProps) {
  const resolvedGap =
    typeof gap === "number"
      ? gap
      : Math.max(1, Math.round((size - GRID_SIZE * dotSize) / (GRID_SIZE - 1)));

  const cells: React.ReactNode[] = [];
  for (let row = 0; row < GRID_SIZE; row++) {
    for (let col = 0; col < GRID_SIZE; col++) {
      const resolved = animationResolver({ row, col, phase });
      const dotClass = resolved?.className ? ` ${resolved.className}` : "";
      cells.push(
        <span
          key={`${row}-${col}`}
          className={`inline-block rounded-full${dotClass}`}
          style={{
            width: dotSize,
            height: dotSize,
            backgroundColor: color || "currentColor",
            transition: "opacity 90ms linear",
            ...resolved?.style,
          }}
        />
      );
    }
  }

  return (
    <div
      role="status"
      aria-label="Loading"
      className={`inline-grid place-items-center select-none ${className}`.trim()}
      style={{
        width: size,
        height: size,
        gridTemplateColumns: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
        gridTemplateRows: `repeat(${GRID_SIZE}, minmax(0, 1fr))`,
        gap: resolvedGap,
        ...style,
      }}
      {...rest}
    >
      {cells}
    </div>
  );
}
