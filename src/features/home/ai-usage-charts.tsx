import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import Svg, { Circle, Line, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { AIUsageDay } from '@/features/ai-usage/ai-usage-api';
import { useAppTheme } from '@/shared/theme/theme';
import { AppText } from '@/shared/ui/text';

const number = new Intl.NumberFormat();
const compactNumber = new Intl.NumberFormat(undefined, { notation: 'compact' });
const shortDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC' });
const formatDay = (value: string, detailed = false) => (detailed ? longDate : shortDate).format(new Date(`${value}T00:00:00Z`));
const size = 112;
const radius = 46;
const circumference = 2 * Math.PI * radius;

export function UsageDonut({ children, items }: {
  children: ReactNode; items: { color: string; portion: number }[];
}) {
  const theme = useAppTheme();
  const arcs = items.reduce<{ color: string; portion: number; offset: number }[]>((result, item) => {
    const previous = result.at(-1);
    result.push({ ...item, offset: previous ? previous.offset + previous.portion : 0 });
    return result;
  }, []);
  return (
    <View className="items-center justify-center" style={{ width: size, height: size }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }} accessible={false}>
        <Circle cx={size / 2} cy={size / 2} r={radius} stroke={theme.colors.border} strokeWidth={9} fill="none" />
        {arcs.filter(({ portion }) => portion > 0).map(({ color, portion, offset }, index) => (
          <Circle key={index} cx={size / 2} cy={size / 2} r={radius} fill="none" stroke={color} strokeWidth={9}
            strokeDasharray={[circumference * portion, circumference]} strokeDashoffset={-circumference * offset}
            transform={`rotate(-90 ${size / 2} ${size / 2})`} />
        ))}
      </Svg>
      {children}
    </View>
  );
}

function dayDetails(day: AIUsageDay) {
  const allowance = day.allowance === null ? 'unavailable' : number.format(day.allowance);
  return `${formatDay(day.date, true)} UTC · ${number.format(day.used)} credits used · Allowance ${allowance} · ${number.format(day.generations)} generations`;
}

export function UsageHistoryChart({ days }: { days: AIUsageDay[] }) {
  const theme = useAppTheme();
  const [layoutWidth, setLayoutWidth] = useState(0);
  const [selected, setSelected] = useState<string>();
  const active = days.find((day) => day.date === selected);
  const axis = 42;
  const top = 13;
  const bottom = 119;
  const width = Math.max(layoutWidth, axis + days.length * 29);
  const slot = (width - axis) / days.length;
  const max = Math.max(1, ...days.map((day) => Math.max(day.used, day.allowance ?? 0)));
  const barWidth = Math.min(36, slot * 0.58);
  const x = (index: number) => axis + (index + 0.5) * slot;
  const y = (value: number) => bottom - value * (bottom - top) / max;
  const ticks = [...new Set([0, Math.round(max / 2), max])];
  const labelGap = Math.max(1, Math.ceil(44 / slot));

  return (
    <View className="gap-2" onLayout={({ nativeEvent }) => setLayoutWidth(nativeEvent.layout.width)}>
      <ScrollView horizontal showsHorizontalScrollIndicator persistentScrollbar>
        <View style={{ width, height: 153 }}>
          <Svg width={width} height={148} accessible={false}>
            {ticks.map((value) => (
              <Line key={value} x1={axis} x2={width} y1={y(value)} y2={y(value)} stroke={theme.colors.border} />
            ))}
            {ticks.map((value) => (
              <SvgText key={value} x={axis - 5} y={y(value) + 3} textAnchor="end" fontSize={10} fill={theme.colors.text}>
                {compactNumber.format(value)}
              </SvgText>
            ))}
            {days.map((day, index) => (
              <Rect key={day.date} x={x(index) - barWidth / 2} y={y(day.used)} width={barWidth}
                height={bottom - y(day.used)} rx={2} fill="#8b5cf6" opacity={selected && selected !== day.date ? 0.55 : 1} />
            ))}
            {days.map((day, index) => {
              if (day.allowance === null) return null;
              const next = days[index + 1]?.allowance;
              const level = y(day.allowance);
              const end = next == null ? x(index) + slot * 0.3 : x(index + 1);
              const start = days[index - 1]?.allowance == null ? x(index) - slot * 0.3 : x(index);
              const path = next == null ? `M${start} ${level}H${end}`
                : `M${start} ${level}H${x(index) + slot / 2}V${y(next)}H${end}`;
              return <Path key={day.date} d={path} fill="none" stroke={theme.colors.text} strokeDasharray="4 3" strokeWidth={1.25} />;
            })}
            {days.map((day, index) => index % labelGap === 0 && (
              <SvgText key={day.date} x={x(index)} y={140} fill={theme.colors.text} fontSize={9} textAnchor="middle">
                {formatDay(day.date)}
              </SvgText>
            ))}
          </Svg>
          {days.map((day, index) => (
            <Pressable key={day.date} onPress={() => setSelected(day.date)} accessibilityRole="button"
              accessibilityLabel={dayDetails(day)} accessibilityState={{ selected: selected === day.date }}
              style={{ position: 'absolute', left: axis + index * slot, width: slot, top: 0, bottom: 3 }} />
          ))}
        </View>
      </ScrollView>
      <AppText variant="muted" accessibilityLiveRegion="polite" className="rounded-lg bg-slate-100 p-2 text-xs dark:bg-slate-800">
        {active ? dayDetails(active) : 'Tap a day for its usage, allowance, and generations.'}
      </AppText>
    </View>
  );
}
