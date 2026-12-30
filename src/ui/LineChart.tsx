import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Path } from 'react-native-svg';
import type { Point } from '../domain/analysis';
import { formatShortDate } from '../lib/dates';
import { Text } from './Text';
import { colors } from './theme';

export interface ChartSeries {
  points: Point[];
  color: string;
  dots?: boolean;
  dashed?: boolean;
}

function niceRange(min: number, max: number): [number, number] {
  if (min === max) {
    const pad = Math.max(1, Math.abs(min) * 0.05);
    return [min - pad, max + pad];
  }
  const pad = (max - min) * 0.12;
  return [min - pad, max + pad];
}

export function LineChart({
  series,
  height = 180,
  formatY = (v) => v.toFixed(0),
  formatX = formatShortDate,
}: {
  series: ChartSeries[];
  height?: number;
  formatY?: (value: number) => string;
  formatX?: (time: number) => string;
}) {
  const [width, setWidth] = useState(0);
  const all = series.flatMap((s) => s.points);
  if (all.length === 0) {
    return (
      <View style={[styles.empty, { height }]}>
        <Text style={styles.emptyText}>No data yet</Text>
      </View>
    );
  }

  const ts = all.map((p) => p.t);
  const vs = all.map((p) => p.v);
  const tMin = Math.min(...ts);
  const tMax = Math.max(...ts);
  const [yMin, yMax] = niceRange(Math.min(...vs), Math.max(...vs));
  const padLeft = 44;
  const padRight = 10;
  const padTop = 10;
  const padBottom = 22;
  const plotW = Math.max(1, width - padLeft - padRight);
  const plotH = height - padTop - padBottom;
  const x = (t: number) => padLeft + (tMax === tMin ? plotW / 2 : ((t - tMin) / (tMax - tMin)) * plotW);
  const y = (v: number) => padTop + plotH - ((v - yMin) / (yMax - yMin)) * plotH;
  const gridValues = [yMin + (yMax - yMin) * 0.1, (yMin + yMax) / 2, yMax - (yMax - yMin) * 0.1];

  return (
    <View style={{ height }} onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
      {width > 0 ? (
        <>
          <Svg width={width} height={height}>
            {gridValues.map((g) => (
              <Line key={g} x1={padLeft} x2={width - padRight} y1={y(g)} y2={y(g)} stroke={colors.border} strokeWidth={1} />
            ))}
            {series.map((s, i) => {
              const sorted = [...s.points].sort((a, b) => a.t - b.t);
              const d = sorted.map((p, j) => `${j === 0 ? 'M' : 'L'}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
              return (
                <Path
                  key={`line-${i}`}
                  d={d}
                  stroke={s.color}
                  strokeWidth={2.5}
                  fill="none"
                  strokeDasharray={s.dashed ? '6,5' : undefined}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              );
            })}
            {series.map((s, i) =>
              s.dots !== false
                ? s.points.map((p, j) => (
                    <Circle key={`dot-${i}-${j}`} cx={x(p.t)} cy={y(p.v)} r={3.5} fill={s.color} />
                  ))
                : null,
            )}
          </Svg>
          {gridValues.map((g) => (
            <Text key={`label-${g}`} style={[styles.yLabel, { top: y(g) - 9 }]}>
              {formatY(g)}
            </Text>
          ))}
          <Text style={[styles.xLabel, { left: padLeft }]}>{formatX(tMin)}</Text>
          {tMax !== tMin ? <Text style={[styles.xLabel, { right: padRight }]}>{formatX(tMax)}</Text> : null}
        </>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  empty: { alignItems: 'center', justifyContent: 'center' },
  emptyText: { color: colors.textFaint },
  yLabel: { position: 'absolute', left: 0, width: 40, textAlign: 'right', color: colors.textFaint, fontSize: 12 },
  xLabel: { position: 'absolute', bottom: 2, color: colors.textFaint, fontSize: 12 },
});
