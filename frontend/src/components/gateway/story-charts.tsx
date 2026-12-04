'use client';

import { useSyncExternalStore } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Pie,
  PieChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { vi } from '@/i18n/vi';
import { costChartData, latencyChartData } from './story-data';

const copy = vi.landing.redesign;
const emptySubscribe = () => () => {};

function useCanRenderCharts() {
  return useSyncExternalStore(
    emptySubscribe,
    () => typeof ResizeObserver !== 'undefined',
    () => false,
  );
}

export function LatencyComparisonChart() {
  const canRender = useCanRenderCharts();
  return (
    <div className="story-chart-card">
      <div className="story-chart-head">
        <div className="story-chart-title-row">
          <h3>{copy.latencyChartTitle}</h3>
          <span className="story-pill-success">{copy.latencyChartBadge}</span>
        </div>
        <p className="story-caption">{copy.latencyChartCaption}</p>
      </div>
      <div
        className="story-chart-frame"
        role="img"
        aria-label={copy.latencyChartAria}
      >
        {canRender ? (
          <ResponsiveContainer width="100%" height={225}>
            <BarChart
              data={[...latencyChartData]}
              layout="vertical"
              margin={{ top: 20, right: 56, left: 4, bottom: 8 }}
              barCategoryGap="24%"
            >
              <CartesianGrid
                strokeDasharray="3 3"
                horizontal={false}
                stroke="#d3e3e9"
              />
              <XAxis
                type="number"
                domain={[0, 3.2]}
                ticks={[0, 0.5, 1, 1.5, 2, 2.5, 3]}
                tickFormatter={(v: number) => `${String(v).replace('.', ',')}s`}
                tick={{ fontSize: 11, fill: '#405e73' }}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                type="category"
                dataKey="stage"
                width={94}
                tick={{ fontSize: 12, fontWeight: 600, fill: '#062333' }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                cursor={{ fill: 'rgba(0, 127, 137, 0.06)' }}
                contentStyle={{
                  backgroundColor: '#062333',
                  border: 'none',
                  borderRadius: '0.5rem',
                  color: '#ffffff',
                  fontSize: '0.8125rem',
                }}
                itemStyle={{ color: '#5eead4' }}
                formatter={(value) => [
                  `${Number(value).toFixed(2).replace('.', ',')} s`,
                  'Thời gian',
                ]}
              />
              <ReferenceLine
                x={3.0}
                stroke="#b91c1c"
                strokeDasharray="4 4"
                strokeWidth={1.75}
                label={{
                  value: 'Mục tiêu 3,0 s',
                  position: 'top',
                  fill: '#b91c1c',
                  fontSize: 11,
                  fontWeight: 700,
                }}
              />
              <Bar
                dataKey="seconds"
                radius={[0, 8, 8, 0]}
                maxBarSize={26}
                isAnimationActive={false}
              >
                {latencyChartData.map((entry) => (
                  <Cell key={entry.stage} fill={entry.fill} />
                ))}
                <LabelList
                  dataKey="seconds"
                  position="right"
                  formatter={(v) =>
                    `${Number(v).toFixed(2).replace('.', ',')} s`
                  }
                  style={{
                    fill: '#062333',
                    fontWeight: 700,
                    fontSize: 12,
                  }}
                />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <ul className="story-chart-fallback">
            {latencyChartData.map((item) => (
              <li key={item.stage}>
                <span>{item.fullName}</span>
                <strong>{`${item.seconds.toFixed(2).replace('.', ',')}${copy.secondsUnit}`}</strong>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div className="benchmark-mini-pills">
        <span>
          <strong>{copy.latencyPill1Num}</strong>
          {copy.latencyPill1Text}
        </span>
        <span>
          <strong>{copy.latencyPill2Num}</strong>
          {copy.latencyPill2Text}
        </span>
        <span>
          <strong>{copy.latencyPill3Num}</strong>
          {copy.latencyPill3Text}
        </span>
      </div>
    </div>
  );
}

export function CostStructureChart() {
  const canRender = useCanRenderCharts();
  return (
    <div className="story-chart-card">
      <div className="story-chart-head">
        <div className="story-chart-title-row">
          <h3>{copy.costChartTitle}</h3>
          <span className="story-pill-teal">{copy.costChartBadge}</span>
        </div>
        <p className="story-caption">{copy.costChartCaption}</p>
      </div>
      <div className="cost-chart-layout">
        <div
          className="cost-donut-wrap"
          role="img"
          aria-label={copy.costChartAria}
        >
          {canRender ? (
            <ResponsiveContainer width="100%" height={176}>
              <PieChart>
                <Pie
                  data={[...costChartData]}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={50}
                  outerRadius={74}
                  paddingAngle={3}
                  strokeWidth={0}
                >
                  {costChartData.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#062333',
                    border: 'none',
                    borderRadius: '0.5rem',
                    color: '#ffffff',
                    fontSize: '0.8125rem',
                  }}
                  itemStyle={{ color: '#5eead4' }}
                  formatter={(value) => [
                    `${Number(value).toFixed(1).replace('.', ',')}%`,
                    'Tỷ trọng',
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <div className="cost-donut-fallback">{copy.costFallback}</div>
          )}
          <div className="cost-donut-center" aria-hidden="true">
            <strong>{copy.costCenterVal}</strong>
            <span>{copy.costCenterLabel}</span>
          </div>
        </div>
        <div className="cost-legend-list">
          {costChartData.map((item) => (
            <div key={item.name} className="cost-legend-item">
              <div className="cost-legend-top">
                <span
                  className="legend-dot"
                  style={{ backgroundColor: item.fill }}
                  aria-hidden="true"
                />
                <strong>{`${item.value.toFixed(1).replace('.', ',')}${copy.percentSign}`}</strong>
                <span className="cost-usd">{`${copy.dollarPrefix}${item.usd.toFixed(4).replace('.', ',')}`}</span>
              </div>
              <p>{item.name}</p>
            </div>
          ))}
        </div>
      </div>
      <details className="cost-assumptions">
        <summary>{copy.costSummary}</summary>
        <p>{copy.costAssumptionsBody}</p>
      </details>
    </div>
  );
}
