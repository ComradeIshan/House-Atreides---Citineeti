"use client";
import { memo, useState } from "react";
import { ChevronDown, ChevronRight, TrendingDown, TrendingUp, Minus } from "lucide-react";
import type { MetricCard as MetricCardData } from "@/lib/indore/constructionTypes";

export interface MetricCardProps extends MetricCardData {
  className?: string;
  defaultExpanded?: boolean;
  subtitle?: string;
}

const TREND_COLORS = {
  up: "#b64427",
  down: "#147765",
  neutral: "#5a7069",
} as const;

export const MetricCard = memo(function MetricCard({
  label,
  value,
  unit,
  color = "#205942",
  trend,
  collapsible = false,
  details,
  defaultExpanded = false,
  subtitle,
  className = "",
}: MetricCardProps) {
  const [expanded, setExpanded] = useState(defaultExpanded);
  const hasDetails = Boolean(details && details.length > 0);
  const showToggle = collapsible && hasDetails;

  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <div
      className={className}
      style={{
        background: "#f8fbf9",
        border: "1px solid #dce6e0",
        borderLeft: `3px solid ${color}`,
        borderRadius: 8,
        padding: "10px 12px",
        display: "flex",
        flexDirection: "column",
        gap: 4,
      }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 6,
        }}
      >
        <span
          style={{
            fontSize: 10.5,
            fontWeight: 700,
            letterSpacing: "0.06em",
            textTransform: "uppercase",
            color: "#4a645b",
          }}
        >
          {label}
        </span>
        <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
          {trend && (
            <TrendIcon
              size={13}
              aria-label={`trend ${trend}`}
              style={{ color: TREND_COLORS[trend] }}
            />
          )}
          {showToggle && (
            <button
              type="button"
              aria-expanded={expanded}
              aria-label={`Toggle ${label} details`}
              onClick={() => setExpanded((prev) => !prev)}
              style={{
                padding: "2px 4px",
                border: "none",
                background: "transparent",
                color: "#4a645b",
                cursor: "pointer",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              {expanded ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
            </button>
          )}
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
        <strong
          style={{
            fontSize: 18,
            fontWeight: 700,
            color: "#1a352f",
            fontVariantNumeric: "tabular-nums",
            lineHeight: 1.2,
          }}
        >
          {value}
        </strong>
        {unit && (
          <span style={{ fontSize: 11, color: "#566e66", fontWeight: 500 }}>
            {unit}
          </span>
        )}
      </div>

      {subtitle && (
        <span style={{ fontSize: 11, color: "#566e66", lineHeight: 1.35 }}>
          {subtitle}
        </span>
      )}

      {hasDetails && (!collapsible || expanded) && (
        <div
          style={{
            marginTop: 6,
            paddingTop: 6,
            borderTop: "1px solid #e1eae4",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          {details!.map((detail) => (
            <div
              key={detail.label}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "baseline",
                gap: 8,
                fontSize: 11.5,
              }}
            >
              <span style={{ color: "#556d64" }}>{detail.label}</span>
              <span
                style={{
                  fontWeight: 600,
                  color: detail.color ?? "#1f3c34",
                  fontVariantNumeric: "tabular-nums",
                  textAlign: "right",
                }}
              >
                {detail.value}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
});

export default MetricCard;
