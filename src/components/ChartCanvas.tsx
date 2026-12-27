import React, { useEffect, useRef } from 'react';
import {
  Chart,
  registerables,
  type ChartConfiguration,
  type ChartType,
  type Plugin,
} from 'chart.js';
import ChartDataLabels from 'chartjs-plugin-datalabels';

Chart.register(...registerables);

interface ChartCanvasProps<TType extends ChartType = ChartType> {
  config: ChartConfiguration<TType>;
  useDataLabels?: boolean;
  height?: number;
  className?: string;
}

export function ChartCanvas<TType extends ChartType = ChartType>({
  config,
  useDataLabels = false,
  height = 280,
  className = '',
}: ChartCanvasProps<TType>) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const baseConfig = config as unknown as ChartConfiguration;
    const basePlugins = (baseConfig.plugins || []) as Plugin[];
    const finalConfig: ChartConfiguration = {
      ...baseConfig,
      plugins: useDataLabels
        ? [ChartDataLabels as unknown as Plugin, ...basePlugins]
        : baseConfig.plugins,
    };

    chartRef.current = new Chart(canvas, finalConfig);

    return () => {
      if (chartRef.current) {
        chartRef.current.destroy();
        chartRef.current = null;
      }
    };
  }, [config, useDataLabels]);

  return (
    <div style={{ height }} className={`relative w-full ${className}`}>
      <canvas ref={canvasRef} />
    </div>
  );
}
