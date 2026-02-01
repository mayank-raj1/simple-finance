'use client';

import { useRef, useEffect, useState, useCallback } from 'react';
import * as d3 from 'd3';
import { formatMoney } from '@/lib/utils/money';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface DataPoint {
  date: string;
  value: number; // in cents
}

interface NetWorthChartProps {
  data: DataPoint[];
  currency?: string;
  height?: number;
  className?: string;
}

export function NetWorthChart({
  data,
  currency = 'USD',
  height = 256,
  className,
}: NetWorthChartProps) {
  const svgRef = useRef<SVGSVGElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);
  const [dimensions, setDimensions] = useState({ width: 0, height });

  // Responsive width handling
  useEffect(() => {
    const updateDimensions = () => {
      if (containerRef.current) {
        setDimensions({
          width: containerRef.current.clientWidth,
          height,
        });
      }
    };

    updateDimensions();
    const resizeObserver = new ResizeObserver(updateDimensions);
    if (containerRef.current) {
      resizeObserver.observe(containerRef.current);
    }

    return () => resizeObserver.disconnect();
  }, [height]);

  // D3 chart rendering
  const renderChart = useCallback(() => {
    if (!svgRef.current || !data.length || !dimensions.width) return;

    const svg = d3.select(svgRef.current);
    svg.selectAll('*').remove();

    const margin = { top: 20, right: 20, bottom: 30, left: 70 };
    const innerWidth = dimensions.width - margin.left - margin.right;
    const innerHeight = dimensions.height - margin.top - margin.bottom;

    if (innerWidth <= 0 || innerHeight <= 0) return;

    const isPositiveTrend = data[data.length - 1].value >= data[0].value;
    const trendColor = isPositiveTrend ? '#10A861' : '#EC2222';

    // Parse dates
    const parsedData = data.map((d) => ({
      date: new Date(d.date),
      value: d.value,
    }));

    // Scales
    const xScale = d3
      .scaleTime()
      .domain(d3.extent(parsedData, (d) => d.date) as [Date, Date])
      .range([0, innerWidth]);

    const yExtent = d3.extent(parsedData, (d) => d.value) as [number, number];
    const yPadding = (yExtent[1] - yExtent[0]) * 0.1 || yExtent[0] * 0.1;

    const yScale = d3
      .scaleLinear()
      .domain([yExtent[0] - yPadding, yExtent[1] + yPadding])
      .range([innerHeight, 0]);

    // Create main group
    const g = svg
      .append('g')
      .attr('transform', `translate(${margin.left},${margin.top})`);

    // Gradient definition
    const gradientId = 'netWorthGradient';
    const defs = svg.append('defs');

    const gradient = defs
      .append('linearGradient')
      .attr('id', gradientId)
      .attr('x1', '0%')
      .attr('y1', '0%')
      .attr('x2', '0%')
      .attr('y2', '100%');

    gradient
      .append('stop')
      .attr('offset', '0%')
      .attr('stop-color', trendColor)
      .attr('stop-opacity', 0.2);

    gradient
      .append('stop')
      .attr('offset', '100%')
      .attr('stop-color', trendColor)
      .attr('stop-opacity', 0);

    // Area generator
    const area = d3
      .area<{ date: Date; value: number }>()
      .x((d) => xScale(d.date))
      .y0(innerHeight)
      .y1((d) => yScale(d.value))
      .curve(d3.curveMonotoneX);

    // Line generator
    const line = d3
      .line<{ date: Date; value: number }>()
      .x((d) => xScale(d.date))
      .y((d) => yScale(d.value))
      .curve(d3.curveMonotoneX);

    // Draw area
    g.append('path')
      .datum(parsedData)
      .attr('fill', `url(#${gradientId})`)
      .attr('d', area);

    // Draw line
    g.append('path')
      .datum(parsedData)
      .attr('fill', 'none')
      .attr('stroke', trendColor)
      .attr('stroke-width', 2)
      .attr('d', line);

    // X axis
    const xAxisTicks = Math.min(5, data.length);
    g.append('g')
      .attr('transform', `translate(0,${innerHeight})`)
      .call(
        d3
          .axisBottom(xScale)
          .ticks(xAxisTicks)
          .tickFormat((d) => format(d as Date, 'MMM d'))
      )
      .call((g) => g.select('.domain').remove())
      .call((g) => g.selectAll('.tick line').remove())
      .call((g) =>
        g
          .selectAll('.tick text')
          .attr('fill', '#737373')
          .attr('font-size', '12px')
      );

    // Y axis
    g.append('g')
      .call(
        d3
          .axisLeft(yScale)
          .ticks(4)
          .tickFormat((d) =>
            formatMoney(d as number, currency, { compact: true })
          )
      )
      .call((g) => g.select('.domain').remove())
      .call((g) => g.selectAll('.tick line').remove())
      .call((g) =>
        g
          .selectAll('.tick text')
          .attr('fill', '#737373')
          .attr('font-size', '12px')
      );

    // Interactive overlay
    const bisect = d3.bisector<{ date: Date; value: number }, Date>(
      (d) => d.date
    ).left;

    // Tooltip elements
    const focusLine = g
      .append('line')
      .attr('stroke', '#CFCFCF')
      .attr('stroke-width', 1)
      .attr('stroke-dasharray', '4,4')
      .attr('y1', 0)
      .attr('y2', innerHeight)
      .style('opacity', 0);

    const focusCircle = g
      .append('circle')
      .attr('r', 6)
      .attr('fill', trendColor)
      .attr('stroke', 'white')
      .attr('stroke-width', 2)
      .style('opacity', 0);

    // Overlay for mouse events
    g.append('rect')
      .attr('width', innerWidth)
      .attr('height', innerHeight)
      .attr('fill', 'transparent')
      .on('mousemove', (event) => {
        const [mouseX] = d3.pointer(event);
        const x0 = xScale.invert(mouseX);
        const i = bisect(parsedData, x0, 1);
        const d0 = parsedData[i - 1];
        const d1 = parsedData[i];

        if (!d0 || !d1) return;

        const d =
          x0.getTime() - d0.date.getTime() > d1.date.getTime() - x0.getTime()
            ? d1
            : d0;

        const xPos = xScale(d.date);
        const yPos = yScale(d.value);

        focusLine.attr('x1', xPos).attr('x2', xPos).style('opacity', 1);

        focusCircle.attr('cx', xPos).attr('cy', yPos).style('opacity', 1);

        // Update tooltip
        if (tooltipRef.current) {
          tooltipRef.current.style.opacity = '1';
          tooltipRef.current.style.left = `${xPos + margin.left}px`;
          tooltipRef.current.style.top = `${yPos + margin.top - 40}px`;
          tooltipRef.current.innerHTML = `
            <div class="text-xs text-secondary">${format(d.date, 'MMM d, yyyy')}</div>
            <div class="text-sm font-semibold text-primary">${formatMoney(d.value, currency)}</div>
          `;
        }
      })
      .on('mouseleave', () => {
        focusLine.style('opacity', 0);
        focusCircle.style('opacity', 0);
        if (tooltipRef.current) {
          tooltipRef.current.style.opacity = '0';
        }
      });
  }, [data, currency, dimensions]);

  useEffect(() => {
    renderChart();
  }, [renderChart]);

  if (data.length === 0) {
    return (
      <div
        className={cn(
          'flex items-center justify-center text-secondary',
          className
        )}
        style={{ height }}
      >
        No data to display
      </div>
    );
  }

  return (
    <div ref={containerRef} className={cn('relative w-full', className)}>
      <svg
        ref={svgRef}
        width={dimensions.width}
        height={dimensions.height}
        className="overflow-visible"
      />
      <div
        ref={tooltipRef}
        className="absolute pointer-events-none bg-container shadow-border-sm rounded-lg px-3 py-2 transition-opacity duration-150 -translate-x-1/2"
        style={{ opacity: 0 }}
      />
    </div>
  );
}
