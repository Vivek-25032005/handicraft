import { useEffect, useState } from "react";
import { useTheme } from "../context/ThemeContext";

/**
 * Returns Chart.js scales and plugin options customized for the active theme.
 */
export function getChartThemeTokens(resolvedTheme = "light") {
  const isDark = resolvedTheme === "dark";

  return {
    isDark,
    textColor: isDark ? "#CBD5E1" : "#475569",
    headingColor: isDark ? "#F8FAFC" : "#0F172A",
    gridColor: isDark ? "rgba(255, 255, 255, 0.08)" : "rgba(0, 0, 0, 0.06)",
    tooltipBg: isDark ? "#172033" : "#FFFFFF",
    tooltipTitle: isDark ? "#F8FAFC" : "#0F172A",
    tooltipBody: isDark ? "#CBD5E1" : "#475569",
    tooltipBorder: isDark ? "#475569" : "#CBD5E1",
    // Primary and secondary line/bar colors
    primaryLine: isDark ? "#60A5FA" : "#2563EB",
    primaryBg: isDark ? "rgba(96, 165, 250, 0.15)" : "rgba(37, 99, 235, 0.10)",
    accentLine: isDark ? "#F59E0B" : "#D97706",
    accentBg: isDark ? "rgba(245, 158, 11, 0.15)" : "rgba(217, 119, 6, 0.10)",
    successLine: isDark ? "#4ADE80" : "#15803D",
    successBg: isDark ? "rgba(74, 222, 128, 0.15)" : "rgba(21, 128, 61, 0.10)",
  };
}

/**
 * Merges theme colors into existing Chart.js options
 */
export function applyChartTheme(baseOptions = {}, resolvedTheme = "light") {
  const tokens = getChartThemeTokens(resolvedTheme);

  return {
    ...baseOptions,
    plugins: {
      ...baseOptions.plugins,
      legend: {
        ...baseOptions.plugins?.legend,
        labels: {
          ...baseOptions.plugins?.legend?.labels,
          color: tokens.textColor,
          font: {
            family: "'Inter', system-ui, sans-serif",
            size: 11,
            weight: "600",
            ...baseOptions.plugins?.legend?.labels?.font
          }
        }
      },
      tooltip: {
        ...baseOptions.plugins?.tooltip,
        backgroundColor: tokens.tooltipBg,
        titleColor: tokens.tooltipTitle,
        bodyColor: tokens.tooltipBody,
        borderColor: tokens.tooltipBorder,
        borderWidth: 1,
        padding: 10,
        boxPadding: 4,
        usePointStyle: true,
        titleFont: { weight: "bold", size: 12 },
        bodyFont: { size: 11 }
      }
    },
    scales: baseOptions.scales ? {
      ...baseOptions.scales,
      x: baseOptions.scales.x ? {
        ...baseOptions.scales.x,
        ticks: {
          ...baseOptions.scales.x.ticks,
          color: tokens.textColor,
          font: { family: "'Inter', sans-serif", size: 10 }
        },
        grid: {
          ...baseOptions.scales.x.grid,
          color: tokens.gridColor
        }
      } : undefined,
      y: baseOptions.scales.y ? {
        ...baseOptions.scales.y,
        ticks: {
          ...baseOptions.scales.y.ticks,
          color: tokens.textColor,
          font: { family: "'Inter', sans-serif", size: 10 }
        },
        grid: {
          ...baseOptions.scales.y.grid,
          color: tokens.gridColor
        }
      } : undefined
    } : undefined
  };
}

/**
 * Custom hook for React Chart.js components
 */
export function useChartTheme() {
  const { resolvedTheme } = useTheme();
  const [tokens, setTokens] = useState(() => getChartThemeTokens(resolvedTheme));

  useEffect(() => {
    setTokens(getChartThemeTokens(resolvedTheme));
  }, [resolvedTheme]);

  return { resolvedTheme, tokens, getThemedOptions: (opts) => applyChartTheme(opts, resolvedTheme) };
}
