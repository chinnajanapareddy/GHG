import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Gauge,
  HeartPulse,
  Info,
  ShieldAlert,
  Wind,
} from 'lucide-react';
import './AirQualityIndexCard.css';

export interface AirQualityData {
  aqi: number;
  pm25: number;
  pm10: number;
  no2: number;
  so2: number;
  co: number;
  o3: number;
  stationName?: string;
  lastUpdated?: string;
}

interface AirQualityIndexCardProps {
  initialData?: Partial<AirQualityData>;
  showTestControls?: boolean;
}

// 6 Official Thresholds requested:
// Good (0-50): Minimal health risk, with pollutant concentrations well within national standards.
// Satisfactory (51-100): Minor breathing discomfort may occur among unusually sensitive individuals.
// Moderately Polluted (101-200): Increased respiratory discomfort observed in children, elderly, and people with lung or heart conditions.
// Poor (201-300): Prolonged exposure can cause breathing difficulty and aggravate existing respiratory and cardiovascular diseases.
// Very Poor (301-400): Extended exposure significantly increases risk of respiratory illness, particularly in vulnerable populations.
// Severe (401-500): Even healthy individuals may experience serious health effects
export const AQI_THRESHOLDS = [
  {
    level: 'good',
    label: 'Good',
    min: 0,
    max: 50,
    range: '0 – 50',
    color: '#16a34a', // Emerald Green
    glow: 'rgba(22, 163, 74, 0.4)',
    border: 'rgba(22, 163, 74, 0.45)',
    pillBg: 'rgba(22, 163, 74, 0.18)',
    advisoryBg: 'rgba(22, 163, 74, 0.1)',
    advisory: 'Minimal health risk, with pollutant concentrations well within national standards.',
    icon: CheckCircle2,
  },
  {
    level: 'satisfactory',
    label: 'Satisfactory',
    min: 51,
    max: 100,
    range: '51 – 100',
    color: '#84cc16', // Light Green / Lime
    glow: 'rgba(132, 204, 22, 0.4)',
    border: 'rgba(132, 204, 22, 0.45)',
    pillBg: 'rgba(132, 204, 22, 0.18)',
    advisoryBg: 'rgba(132, 204, 22, 0.1)',
    advisory: 'Minor breathing discomfort may occur among unusually sensitive individuals.',
    icon: CheckCircle2,
  },
  {
    level: 'moderate',
    label: 'Moderately Polluted',
    min: 101,
    max: 200,
    range: '101 – 200',
    color: '#f59e0b', // Amber
    glow: 'rgba(245, 158, 11, 0.4)',
    border: 'rgba(245, 158, 11, 0.45)',
    pillBg: 'rgba(245, 158, 11, 0.18)',
    advisoryBg: 'rgba(245, 158, 11, 0.1)',
    advisory:
      'Increased respiratory discomfort observed in children, elderly, and people with lung or heart conditions.',
    icon: AlertTriangle,
  },
  {
    level: 'poor',
    label: 'Poor',
    min: 201,
    max: 300,
    range: '201 – 300',
    color: '#ea580c', // Orange-Red
    glow: 'rgba(234, 88, 12, 0.4)',
    border: 'rgba(234, 88, 12, 0.45)',
    pillBg: 'rgba(234, 88, 12, 0.18)',
    advisoryBg: 'rgba(234, 88, 12, 0.1)',
    advisory:
      'Prolonged exposure can cause breathing difficulty and aggravate existing respiratory and cardiovascular diseases.',
    icon: AlertCircle,
  },
  {
    level: 'very-poor',
    label: 'Very Poor',
    min: 301,
    max: 400,
    range: '301 – 400',
    color: '#dc2626', // Red
    glow: 'rgba(220, 38, 38, 0.4)',
    border: 'rgba(220, 38, 38, 0.45)',
    pillBg: 'rgba(220, 38, 38, 0.18)',
    advisoryBg: 'rgba(220, 38, 38, 0.1)',
    advisory:
      'Extended exposure significantly increases risk of respiratory illness, particularly in vulnerable populations.',
    icon: ShieldAlert,
  },
  {
    level: 'severe',
    label: 'Severe',
    min: 401,
    max: 500,
    range: '401 – 500',
    color: '#7f1d1d', // Dark Maroon / Deep Red
    glow: 'rgba(127, 29, 29, 0.5)',
    border: 'rgba(127, 29, 29, 0.6)',
    pillBg: 'rgba(127, 29, 29, 0.25)',
    advisoryBg: 'rgba(127, 29, 29, 0.15)',
    advisory: 'Even healthy individuals may experience serious health effects.',
    icon: ShieldAlert,
  },
];

export function getAqiCategory(val: number) {
  if (val <= 50) return AQI_THRESHOLDS[0];
  if (val <= 100) return AQI_THRESHOLDS[1];
  if (val <= 200) return AQI_THRESHOLDS[2];
  if (val <= 300) return AQI_THRESHOLDS[3];
  if (val <= 400) return AQI_THRESHOLDS[4];
  return AQI_THRESHOLDS[5];
}

export default function AirQualityIndexCard({
  initialData,
  showTestControls = true,
}: AirQualityIndexCardProps) {
  // Constant baseline value for synchronous cross-page consistency
  const constantCampusAqi = initialData?.aqi ?? 72;

  const [selectedMode, setSelectedMode] = useState<string>('constant');

  const currentAqi = useMemo(() => {
    switch (selectedMode) {
      case 'good':
        return 35;
      case 'satisfactory':
        return 72;
      case 'moderate':
        return 145;
      case 'poor':
        return 240;
      case 'very-poor':
        return 340;
      case 'severe':
        return 450;
      case 'constant':
      default:
        return constantCampusAqi;
    }
  }, [selectedMode, constantCampusAqi]);

  const tier = useMemo(() => getAqiCategory(currentAqi), [currentAqi]);

  // Pointer position on 0-500 scale
  const pointerPercent = useMemo(() => {
    const clamped = Math.min(Math.max(currentAqi, 0), 500);
    return ((clamped / 500) * 100).toFixed(1);
  }, [currentAqi]);

  const TierIcon = tier.icon;

  const pm25 = initialData?.pm25 ?? 34.2;
  const pm10 = initialData?.pm10 ?? 62.5;
  const no2 = initialData?.no2 ?? 18.4;
  const so2 = initialData?.so2 ?? 9.8;
  const co = initialData?.co ?? 0.55;
  const o3 = initialData?.o3 ?? 38.0;

  return (
    <div
      className="aqi-card-container"
      style={
        {
          ['--aqi-current-color' as any]: tier.color,
          ['--aqi-current-glow' as any]: tier.glow,
          ['--aqi-current-border' as any]: tier.border,
          ['--aqi-pill-bg' as any]: tier.pillBg,
          ['--aqi-advisory-bg' as any]: tier.advisoryBg,
        } as React.CSSProperties
      }
    >
      {/* HEADER: Clean & professional, without redundant logos */}
      <div className="aqi-header">
        <div className="aqi-header-left">
          <div className="aqi-icon-badge" style={{ background: tier.pillBg, color: tier.color }}>
            <Wind size={22} />
          </div>
          <div className="aqi-header-text">
            <h3>Air Quality Index (AQI) · National Standards</h3>
            <p>
              Continuous ambient monitoring · Aditya University Environmental Station (Surampalem)
            </p>
          </div>
        </div>

        {/* VERIFICATION / THRESHOLD TEST BUTTONS */}
        {showTestControls && (
          <div className="aqi-header-controls">
            <span className="aqi-controls-label">Test Thresholds:</span>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'constant' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('constant')}
            >
              Current Live ({constantCampusAqi})
            </button>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'good' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('good')}
            >
              Good (0–50)
            </button>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'satisfactory' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('satisfactory')}
            >
              Satisfactory (51–100)
            </button>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'moderate' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('moderate')}
            >
              Moderately Polluted (101–200)
            </button>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'poor' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('poor')}
            >
              Poor (201–300)
            </button>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'very-poor' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('very-poor')}
            >
              Very Poor (301–400)
            </button>
            <button
              type="button"
              className={`aqi-test-btn ${selectedMode === 'severe' ? 'active-test' : ''}`}
              onClick={() => setSelectedMode('severe')}
            >
              Severe (401–500)
            </button>
          </div>
        )}
      </div>

      {/* MAIN ROW: NUMERIC INDICATOR + 6-SEGMENT SCALE */}
      <div className="aqi-main-row">
        {/* BIG VALUE DISPLAY */}
        <div className="aqi-value-box">
          <span className="aqi-value-box-top">Air Quality Index</span>
          <div className="aqi-big-number">{currentAqi}</div>
          <div className="aqi-status-pill">
            <TierIcon size={16} />
            <span>{tier.label}</span>
          </div>
          <p className="aqi-band-text">
            Band Range: <b>{tier.range}</b>
          </p>
        </div>

        {/* 6-SEGMENT GAUGE SCALE */}
        <div className="aqi-scale-section">
          <div className="aqi-scale-title-row">
            <span>National AQI Standard Scale (0 – 500 Spectrum)</span>
            <span style={{ color: tier.color, fontWeight: 700 }}>
              Status: {tier.label} ({currentAqi})
            </span>
          </div>

          <div className="aqi-bar-wrapper">
            {/* DYNAMIC MOVING POINTER */}
            <div className="aqi-pointer" style={{ left: `${pointerPercent}%` }}>
              <span className="aqi-pointer-badge">AQI {currentAqi}</span>
              <div className="aqi-pointer-needle" />
            </div>

            {/* 6-SEGMENT COLOR BAR */}
            <div className="aqi-segmented-bar">
              <div className="aqi-seg aqi-seg-1" title="0–50: Good">0–50</div>
              <div className="aqi-seg aqi-seg-2" title="51–100: Satisfactory">51–100</div>
              <div className="aqi-seg aqi-seg-3" title="101–200: Moderately Polluted">101–200</div>
              <div className="aqi-seg aqi-seg-4" title="201–300: Poor">201–300</div>
              <div className="aqi-seg aqi-seg-5" title="301–400: Very Poor">301–400</div>
              <div className="aqi-seg aqi-seg-6" title="401–500: Severe">401–500</div>
            </div>
          </div>

          {/* 6 THRESHOLD CARDS WITH SPECIFIED TEXT */}
          <div className="aqi-thresholds-grid">
            {AQI_THRESHOLDS.map((item) => {
              const isCurrent = tier.level === item.level;
              return (
                <div
                  key={item.level}
                  className={`aqi-threshold-card ${isCurrent ? 'active-threshold' : ''}`}
                  style={{ ['--item-color' as any]: item.color }}
                >
                  <div className="aqi-threshold-header">
                    <span className="aqi-threshold-dot" style={{ background: item.color }} />
                    <strong style={{ color: item.color }}>{item.label}</strong>
                    <span className="aqi-threshold-range">({item.range})</span>
                  </div>
                  <p className="aqi-threshold-desc">{item.advisory}</p>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* HEALTH ADVISORY GUIDANCE */}
      <div className="aqi-advisory-box">
        <HeartPulse size={22} color={tier.color} style={{ flexShrink: 0, marginTop: 2 }} />
        <div>
          <strong style={{ color: tier.color }}>
            Health Impact & Campus Guidance: {tier.label} ({tier.range})
          </strong>
          <span>{tier.advisory}</span>
        </div>
      </div>

      {/* SUB-POLLUTANTS BREAKDOWN GRID */}
      <div className="aqi-pollutants-grid">
        <div className="aqi-pollutant-card">
          <span className="aqi-pollutant-param">PM2.5</span>
          <div className="aqi-pollutant-val">{pm25}</div>
          <small className="aqi-pollutant-unit">µg/m³ (Fine Particulate)</small>
        </div>

        <div className="aqi-pollutant-card">
          <span className="aqi-pollutant-param">PM10</span>
          <div className="aqi-pollutant-val">{pm10}</div>
          <small className="aqi-pollutant-unit">µg/m³ (Coarse Particulate)</small>
        </div>

        <div className="aqi-pollutant-card">
          <span className="aqi-pollutant-param">NO₂</span>
          <div className="aqi-pollutant-val">{no2}</div>
          <small className="aqi-pollutant-unit">µg/m³ (Nitrogen Dioxide)</small>
        </div>

        <div className="aqi-pollutant-card">
          <span className="aqi-pollutant-param">SO₂</span>
          <div className="aqi-pollutant-val">{so2}</div>
          <small className="aqi-pollutant-unit">µg/m³ (Sulfur Dioxide)</small>
        </div>

        <div className="aqi-pollutant-card">
          <span className="aqi-pollutant-param">CO</span>
          <div className="aqi-pollutant-val">{co}</div>
          <small className="aqi-pollutant-unit">mg/m³ (Carbon Monoxide)</small>
        </div>

        <div className="aqi-pollutant-card">
          <span className="aqi-pollutant-param">O₃</span>
          <div className="aqi-pollutant-val">{o3}</div>
          <small className="aqi-pollutant-unit">µg/m³ (Ozone)</small>
        </div>
      </div>
    </div>
  );
}
