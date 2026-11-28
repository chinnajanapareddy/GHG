import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Bike,
  Building2,
  BusFront,
  Car,
  CheckCircle2,
  ClipboardList,
  Clock,
  Cpu,
  Download,
  ExternalLink,
  FileDown,
  FileSpreadsheet,
  Flame,
  FlaskConical,
  Fuel,
  Globe,
  LayoutDashboard,
  Leaf,
  Menu,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  Wind,
  Zap,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  LabelList,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';

import defaultBuses from './data/buses.json';
import defaultFacultyVehicles from './data/faculty_vehicles.json';
import defaultGenerators from './data/generators.json';
import { Bus, FacultyVehicle, Generator } from './types';
import GHGLiveWidgets from './components/GHGLiveWidgets';
import EcoBot from './components/EcoBot';



const API = import.meta.env.DEV ? (import.meta.env.VITE_API_URL?.replace(/\/$/, '') ?? '') : '';

const PALETTE = ['#1f7a48', '#2ec4b6', '#1f7acb', '#f39c12', '#e74c3c', '#9b59b6', '#34495e', '#16a085'];
const GEN_COLORS = ['#1f7acb', '#f39c12', '#27ae60'];
const BUS_TYPE_COLORS = [
  '#2878b5', '#ff8615', '#2fa43c', '#e2292f', '#8957b2', '#915b4d',
  '#db70c4', '#858585', '#b6bd20', '#24b5c5', '#258d8c', '#e7a12d',
  '#6c9e45', '#d5529d', '#5678a8', '#b87333', '#7b6aa8',
];
const renderBarCells = <T,>(
  data: readonly T[],
  keyPrefix: string,
  getColor?: (entry: T, index: number) => string
) =>
  data.map((entry, index) => (
    <Cell
      key={`${keyPrefix}-${index}`}
      fill={getColor?.(entry, index) ?? PALETTE[index % PALETTE.length]}
    />
  ));

function App() {
  // Navigation & UI state
  const [page, setPage] = useState<string>('Overview');
  const [overviewActiveSector, setOverviewActiveSector] = useState<'all' | 'buses' | 'faculty' | 'generators'>('all');
  const [loading, setLoading] = useState<boolean>(false);
  const [notice, setNotice] = useState<string>('');
  const [error, setError] = useState<string>('');

  // Datasets
  const [buses, setBuses] = useState<Bus[]>(defaultBuses as Bus[]);
  const [facultyVehicles, setFacultyVehicles] = useState<FacultyVehicle[]>(defaultFacultyVehicles as FacultyVehicle[]);
  const [generators, setGenerators] = useState<Generator[]>(defaultGenerators as Generator[]);

  // Bus Page States
  const [busQuery, setBusQuery] = useState('');
  const [showBusModal, setShowBusModal] = useState(false);
  const [editingBus, setEditingBus] = useState<Bus | null>(null);
  const [busForm, setBusForm] = useState<Bus>({
    id: '',
    vehicle_number: '',
    vehicle_type: '',
    engine_model: '',
    vehicle_age: null,
    fuel_consumption: null,
    co2_emission: null,
    data_status: 'reported/calculated',
  });

  // Faculty Page States
  const [facultyQuery, setFacultyQuery] = useState('');
  const [facultyCategoryFilter, setFacultyCategoryFilter] = useState<'All' | '4-Wheeler' | '2-Wheeler'>('All');
  const [facultyCompanyFilter, setFacultyCompanyFilter] = useState<string>('All');
  const [facultyFuelFilter, setFacultyFuelFilter] = useState<string>('All');
  const [facultyPageNum, setFacultyPageNum] = useState(1);
  const facultyItemsPerPage = 15;
  const [showFacultyModal, setShowFacultyModal] = useState(false);
  const [showRawCsvModal, setShowRawCsvModal] = useState(false);
  const [rawCsvType, setRawCsvType] = useState<'faculty' | 'generators' | 'buses'>('faculty');

  // CSV Vehicle Input & Import States
  const [showImportCsvModal, setShowImportCsvModal] = useState<boolean>(false);
  const [importCsvSector, setImportCsvSector] = useState<'faculty' | 'buses'>('faculty');
  const [importCsvText, setImportCsvText] = useState<string>('');
  const [importCsvMode, setImportCsvMode] = useState<'append' | 'replace'>('append');
  const [importParsedCount, setImportParsedCount] = useState<number>(0);
  const [importPreviewList, setImportPreviewList] = useState<any[]>([]);
  const [importErrorMessage, setImportErrorMessage] = useState<string>('');
  const [importInputMethod, setImportInputMethod] = useState<'file' | 'paste'>('file');

  const [editingFaculty, setEditingFaculty] = useState<FacultyVehicle | null>(null);
  const [facultyForm, setFacultyForm] = useState<FacultyVehicle>({
    id: '',
    s_no: 0,
    vehicle_number: '',
    faculty_name: '',
    designation: 'Assistant Professor',
    department: 'AI & ML',
    vehicle_category: '4-Wheeler',
    sub_category: 'Car',
    company: 'Maruti Suzuki',
    model: 'Swift',
    engine_model: '1.2L DualJet BS-VI',
    fuel_type: 'Petrol',
    vehicle_age: 3,
    daily_commute_km: 24,
    mileage_kmpl: 16.5,
    fuel_consumption_daily_l: 1.45,
    co2_emission_per_km: 0.125,
    co2_emission_daily_kg: 3.0,
    co2_emission_annual_kg: 720.0,
    data_status: 'verified / campus registered',
  });

  // Generator Page States
  const [genSimHours, setGenSimHours] = useState<number>(180);
  const [showGenReferenceSlides, setShowGenReferenceSlides] = useState<boolean>(false);

  // Analytics Page States
  const [analyticsSection, setAnalyticsSection] = useState<'faculty' | 'generators' | 'buses' | 'combined'>('faculty');
  const [busChartId, setBusChartId] = useState<string>('combined');

  // Load from backend if available
  const loadAllData = async () => {
    try {
      setLoading(true);
      setError('');
      // Try to load buses
      const busRes = await fetch(`${API}/api/buses`).catch(() => null);
      if (busRes && busRes.ok) {
        const data = await busRes.json();
        if (Array.isArray(data) && data.length > 0) setBuses(data);
      }
      // Try to load faculty
      const facRes = await fetch(`${API}/api/faculty-vehicles`).catch(() => null);
      if (facRes && facRes.ok) {
        const data = await facRes.json();
        if (Array.isArray(data) && data.length > 0) setFacultyVehicles(data);
      }
      // Try to load generators
      const genRes = await fetch(`${API}/api/generators`).catch(() => null);
      if (genRes && genRes.ok) {
        const data = await genRes.json();
        if (Array.isArray(data) && data.length > 0) setGenerators(data);
      }
    } catch {
      // Offline fallback already loaded via imports
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAllData();
  }, []);

  // ================= BUS METRICS =================
  const filteredBuses = useMemo(() => {
    const term = busQuery.trim().toLowerCase();
    if (!term) return buses;
    return buses.filter((bus) => {
      const vals = [bus.vehicle_number, bus.vehicle_type, bus.engine_model, bus.data_status, bus.id]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return vals.includes(term);
    });
  }, [buses, busQuery]);

  const totalBusCO2 = useMemo(
    () => buses.reduce((sum, b) => sum + (Number(b.co2_emission) || 0), 0),
    [buses]
  );

  const avgBusAge = useMemo(() => {
    const valid = buses.filter((b) => b.vehicle_age != null && Number(b.vehicle_age) >= 0);
    return valid.length ? valid.reduce((sum, b) => sum + Number(b.vehicle_age), 0) / valid.length : 0;
  }, [buses]);

  const busTypeData = useMemo(() => {
    const map = new Map<string, number>();
    buses.forEach((b) => {
      const label = b.vehicle_type || 'Unknown';
      map.set(label, (map.get(label) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [buses]);

  const busAgeData = useMemo(() => {
    const bins = [
      { name: '0-5', value: 0 },
      { name: '6-10', value: 0 },
      { name: '11-15', value: 0 },
      { name: '16-20', value: 0 },
      { name: '21+', value: 0 },
    ];
    buses.forEach((b) => {
      const age = Number(b.vehicle_age);
      if (!Number.isFinite(age)) return;
      if (age <= 5) bins[0].value++;
      else if (age <= 10) bins[1].value++;
      else if (age <= 15) bins[2].value++;
      else if (age <= 20) bins[3].value++;
      else bins[4].value++;
    });
    return bins;
  }, [buses]);

  const busVehicleAgeData = useMemo(() => {
    const ageCounts = new Map<number, number>();
    let maxAge = -1;
    buses.forEach((bus) => {
      if (bus.vehicle_age == null) return;
      const age = Math.floor(Number(bus.vehicle_age));
      if (!Number.isFinite(age) || age < 0) return;
      ageCounts.set(age, (ageCounts.get(age) || 0) + 1);
      maxAge = Math.max(maxAge, age);
    });

    return Array.from({ length: maxAge + 1 }, (_, age) => ({
      name: String(age),
      age,
      value: ageCounts.get(age) || 0,
    }));
  }, [buses]);

  const busVehicleAgePieData = useMemo(
    () => busVehicleAgeData.filter((entry) => entry.value > 0),
    [busVehicleAgeData]
  );

  const busEngineSummary = useMemo(() => {
    const map = new Map<string, { count: number; totalCo2: number }>();
    buses.forEach((b) => {
      const eng = b.engine_model?.trim() || 'Unknown';
      const cur = map.get(eng) || { count: 0, totalCo2: 0 };
      cur.count++;
      if (b.co2_emission != null) cur.totalCo2 += Number(b.co2_emission);
      map.set(eng, cur);
    });
    return Array.from(map.entries())
      .map(([name, m]) => ({ name, value: m.count, avgCo2: m.count ? m.totalCo2 / m.count : 0 }))
      .sort((a, b) => b.value - a.value);
  }, [buses]);

  const busVehicleTypeMetrics = useMemo(() => {
    const map = new Map<string, { count: number; ageSum: number; ageCount: number; co2Sum: number; co2Count: number }>();
    buses.forEach((b) => {
      const type = b.vehicle_type?.trim() || 'Unknown';
      const cur = map.get(type) || { count: 0, ageSum: 0, ageCount: 0, co2Sum: 0, co2Count: 0 };
      cur.count++;
      if (b.vehicle_age != null) {
        cur.ageSum += Number(b.vehicle_age);
        cur.ageCount++;
      }
      if (b.co2_emission != null) {
        cur.co2Sum += Number(b.co2_emission);
        cur.co2Count++;
      }
      map.set(type, cur);
    });
    return Array.from(map.entries())
      .map(([name, m]) => ({
        name,
        count: m.count,
        avgAge: m.ageCount ? m.ageSum / m.ageCount : 0,
        co2Emission: m.co2Count ? m.co2Sum / m.co2Count : 0,
      }))
      .sort((a, b) => b.count - a.count);
  }, [buses]);

  const busModelCo2Data = useMemo(() => {
    const models = new Map<string, { count: number; co2Sum: number; co2Count: number }>();
    buses.forEach((bus) => {
      const name = bus.vehicle_type?.trim() || 'Unknown';
      const model = models.get(name) || { count: 0, co2Sum: 0, co2Count: 0 };
      model.count++;
      if (bus.co2_emission != null) {
        model.co2Sum += Number(bus.co2_emission);
        model.co2Count++;
      }
      models.set(name, model);
    });

    const rankedModels = Array.from(models, ([name, model]) => ({ name, ...model }))
      .sort((a, b) => b.count - a.count);
    const topModels = rankedModels.slice(0, 9).map(({ name, count, co2Sum, co2Count }) => ({
      name,
      count,
      co2Emission: co2Count ? co2Sum / co2Count : 0,
    }));
    const otherModels = rankedModels.slice(9).reduce(
      (total, model) => ({
        count: total.count + model.count,
        co2Sum: total.co2Sum + model.co2Sum,
        co2Count: total.co2Count + model.co2Count,
      }),
      { count: 0, co2Sum: 0, co2Count: 0 }
    );

    if (otherModels.count > 0) {
      topModels.push({
        name: 'Remaining Models',
        count: otherModels.count,
        co2Emission: otherModels.co2Count ? otherModels.co2Sum / otherModels.co2Count : 0,
      });
    }

    return topModels;
  }, [buses]);

  // ================= FACULTY VEHICLES METRICS =================
  const faculty4W = useMemo(() => facultyVehicles.filter((v) => v.vehicle_category === '4-Wheeler'), [facultyVehicles]);
  const faculty2W = useMemo(() => facultyVehicles.filter((v) => v.vehicle_category === '2-Wheeler'), [facultyVehicles]);

  const totalFacultyDailyCO2 = useMemo(
    () => facultyVehicles.reduce((sum, v) => sum + (Number(v.co2_emission_daily_kg) || 0), 0),
    [facultyVehicles]
  );

  const totalFacultyAnnualCO2Tonnes = useMemo(
    () => facultyVehicles.reduce((sum, v) => sum + (Number(v.co2_emission_annual_kg) || 0), 0) / 1000,
    [facultyVehicles]
  );

  const avgFacultyAge = useMemo(() => {
    return facultyVehicles.length
      ? facultyVehicles.reduce((sum, v) => sum + (Number(v.vehicle_age) || 0), 0) / facultyVehicles.length
      : 0;
  }, [facultyVehicles]);

  const avgFacultyDailyKm = useMemo(() => {
    return facultyVehicles.length
      ? facultyVehicles.reduce((sum, v) => sum + (Number(v.daily_commute_km) || 0), 0) / facultyVehicles.length
      : 0;
  }, [facultyVehicles]);

  // Filtered faculty vehicles
  const filteredFaculty = useMemo(() => {
    return facultyVehicles.filter((item) => {
      if (facultyCategoryFilter !== 'All' && item.vehicle_category !== facultyCategoryFilter) return false;
      if (facultyCompanyFilter !== 'All' && item.company !== facultyCompanyFilter) return false;
      if (facultyFuelFilter !== 'All' && item.fuel_type !== facultyFuelFilter) return false;
      if (facultyQuery.trim()) {
        const q = facultyQuery.toLowerCase();
        const searchable = [
          item.vehicle_number,
          item.faculty_name,
          item.company,
          item.model,
          item.department,
          item.engine_model,
          item.designation,
          item.sub_category,
        ]
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }
      return true;
    });
  }, [facultyVehicles, facultyCategoryFilter, facultyCompanyFilter, facultyFuelFilter, facultyQuery]);

  const paginatedFaculty = useMemo(() => {
    const start = (facultyPageNum - 1) * facultyItemsPerPage;
    return filteredFaculty.slice(start, start + facultyItemsPerPage);
  }, [filteredFaculty, facultyPageNum]);

  const totalFacultyPages = Math.ceil(filteredFaculty.length / facultyItemsPerPage) || 1;

  // Distinct company list
  const distinctCompanies = useMemo(() => {
    const set = new Set<string>();
    facultyVehicles.forEach((v) => set.add(v.company));
    return Array.from(set).sort();
  }, [facultyVehicles]);

  // Company Distribution
  const facultyCompanyData = useMemo(() => {
    const map = new Map<string, { count: number; totalAge: number; totalCo2PerKm: number; totalDailyCo2: number }>();
    facultyVehicles.forEach((v) => {
      const comp = v.company || 'Unknown';
      const cur = map.get(comp) || { count: 0, totalAge: 0, totalCo2PerKm: 0, totalDailyCo2: 0 };
      cur.count++;
      cur.totalAge += v.vehicle_age || 0;
      cur.totalCo2PerKm += v.co2_emission_per_km || 0;
      cur.totalDailyCo2 += v.co2_emission_daily_kg || 0;
      map.set(comp, cur);
    });
    return Array.from(map.entries())
      .map(([name, m]) => ({
        name,
        count: m.count,
        avgAge: Number((m.totalAge / m.count).toFixed(1)),
        avgCo2PerKm: Number((m.totalCo2PerKm / m.count).toFixed(3)),
        totalDailyCo2: Number(m.totalDailyCo2.toFixed(1)),
      }))
      .sort((a, b) => b.count - a.count);
  }, [facultyVehicles]);

  // 2W vs 4W Split
  const facultyCategorySplit = useMemo(() => {
    return [
      { name: '2-Wheelers (Bikes & Scooters)', value: faculty2W.length, color: '#1f7a48' },
      { name: '4-Wheelers (Cars)', value: faculty4W.length, color: '#1f7acb' },
    ];
  }, [faculty2W, faculty4W]);

  // Faculty Age Distribution
  const facultyAgeDistribution = useMemo(() => {
    const bins = [
      { name: '1-3 Yrs', value: 0 },
      { name: '4-6 Yrs', value: 0 },
      { name: '7-9 Yrs', value: 0 },
      { name: '10-12 Yrs', value: 0 },
      { name: '13+ Yrs', value: 0 },
    ];
    facultyVehicles.forEach((v) => {
      const a = v.vehicle_age;
      if (a <= 3) bins[0].value++;
      else if (a <= 6) bins[1].value++;
      else if (a <= 9) bins[2].value++;
      else if (a <= 12) bins[3].value++;
      else bins[4].value++;
    });
    return bins;
  }, [facultyVehicles]);

  // Faculty Fuel Distribution
  const facultyFuelDistribution = useMemo(() => {
    const map = new Map<string, number>();
    facultyVehicles.forEach((v) => {
      const fuel = v.fuel_type || 'Petrol';
      map.set(fuel, (map.get(fuel) || 0) + 1);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [facultyVehicles]);

  // Category Emissions Comparison
  const categoryEmissionsComparison = useMemo(() => {
    const daily4W = faculty4W.reduce((sum, v) => sum + (v.co2_emission_daily_kg || 0), 0);
    const daily2W = faculty2W.reduce((sum, v) => sum + (v.co2_emission_daily_kg || 0), 0);
    const avgKm4W = faculty4W.length
      ? faculty4W.reduce((sum, v) => sum + (v.co2_emission_per_km || 0), 0) / faculty4W.length
      : 0;
    const avgKm2W = faculty2W.length
      ? faculty2W.reduce((sum, v) => sum + (v.co2_emission_per_km || 0), 0) / faculty2W.length
      : 0;

    return [
      {
        name: '4-Wheelers (Cars)',
        count: faculty4W.length,
        dailyCo2Kg: Number(daily4W.toFixed(1)),
        annualCo2Tonnes: Number(((daily4W * 240) / 1000).toFixed(1)),
        avgCo2PerKm: Number(avgKm4W.toFixed(3)),
      },
      {
        name: '2-Wheelers (Bikes/Scooters)',
        count: faculty2W.length,
        dailyCo2Kg: Number(daily2W.toFixed(1)),
        annualCo2Tonnes: Number(((daily2W * 240) / 1000).toFixed(1)),
        avgCo2PerKm: Number(avgKm2W.toFixed(3)),
      },
    ];
  }, [faculty4W, faculty2W]);

  // ================= GENERATORS METRICS =================
  const totalGenMidpointLh = useMemo(
    () => generators.reduce((sum, g) => sum + (g.midpoint_lh || 0), 0),
    [generators]
  );

  const totalGenHourlyCO2 = useMemo(
    () => generators.reduce((sum, g) => sum + (g.co2_emission_midpoint_kg_per_h || 0), 0),
    [generators]
  );

  const genBarData = useMemo(() => {
    return generators.map((g, idx) => ({
      name: `${g.capacity_kva} kVA`,
      capacity: g.capacity_kva,
      consumption: g.midpoint_lh,
      min: g.consumption_min_lh,
      max: g.consumption_max_lh,
      co2Hourly: g.co2_emission_midpoint_kg_per_h,
      share: g.consumption_share_percent,
      fill: GEN_COLORS[idx % GEN_COLORS.length],
    }));
  }, [generators]);

  const genPieData = useMemo(() => {
    return generators.map((g, idx) => ({
      name: `${g.capacity_kva} kVA (${g.midpoint_lh} L/h)`,
      value: g.consumption_share_percent,
      litres: g.midpoint_lh,
      color: GEN_COLORS[idx % GEN_COLORS.length],
    }));
  }, [generators]);

  // ================= COMBINED CAMPUS SECTORS =================
  const campusSectorComparison = useMemo(() => {
    return [
      {
        name: 'College Buses',
        units: buses.length,
        category: 'Transport Fleet',
        dailyCo2Est: 1150.0,
        annualCo2EstTonnes: 276.0,
      },
      {
        name: 'Faculty 4-Wheelers (Cars)',
        units: faculty4W.length,
        category: 'Personal Mobility',
        dailyCo2Est: Number(faculty4W.reduce((sum, v) => sum + (v.co2_emission_daily_kg || 0), 0).toFixed(1)),
        annualCo2EstTonnes: Number(
          ((faculty4W.reduce((sum, v) => sum + (v.co2_emission_daily_kg || 0), 0) * 240) / 1000).toFixed(1)
        ),
      },
      {
        name: 'Faculty 2-Wheelers (Bikes)',
        units: faculty2W.length,
        category: 'Personal Mobility',
        dailyCo2Est: Number(faculty2W.reduce((sum, v) => sum + (v.co2_emission_daily_kg || 0), 0).toFixed(1)),
        annualCo2EstTonnes: Number(
          ((faculty2W.reduce((sum, v) => sum + (v.co2_emission_daily_kg || 0), 0) * 240) / 1000).toFixed(1)
        ),
      },
      {
        name: 'Diesel Generators (3 Units)',
        units: 3,
        category: 'Backup Power',
        dailyCo2Est: Number((totalGenHourlyCO2 * 2.5).toFixed(1)), // 2.5 hrs daily avg backup
        annualCo2EstTonnes: Number(((totalGenHourlyCO2 * 180) / 1000).toFixed(1)), // 180 hrs annual
      },
    ];
  }, [buses, faculty4W, faculty2W, totalGenHourlyCO2]);

  // ================= EXPORT & CSV HANDLERS =================
  const downloadCsvFile = (type: 'faculty' | 'generators' | 'buses') => {
    let filename = '';
    let content = '';

    if (type === 'faculty') {
      filename = 'aditya-university-faculty-vehicles.csv';
      const cols = [
        's_no',
        'vehicle_number',
        'faculty_name',
        'designation',
        'department',
        'vehicle_category',
        'sub_category',
        'company',
        'model',
        'engine_model',
        'fuel_type',
        'vehicle_age',
        'daily_commute_km',
        'mileage_kmpl',
        'co2_emission_per_km',
        'co2_emission_daily_kg',
        'co2_emission_annual_kg',
        'data_status',
      ];
      const rows = [cols.join(',')];
      facultyVehicles.forEach((item) => {
        rows.push(
          cols
            .map((c) => JSON.stringify((item as any)[c] ?? ''))
            .join(',')
        );
      });
      content = rows.join('\n');
    } else if (type === 'generators') {
      filename = 'aditya-university-generators.csv';
      const cols = [
        'id',
        'name',
        'location',
        'capacity_kva',
        'fuel_type',
        'consumption_min_lh',
        'consumption_max_lh',
        'midpoint_lh',
        'consumption_share_percent',
        'co2_factor_kg_per_l',
        'co2_emission_midpoint_kg_per_h',
        'estimated_annual_hours',
        'estimated_annual_diesel_litres',
        'estimated_annual_co2_tonnes',
        'status',
        'make',
      ];
      const rows = [cols.join(',')];
      generators.forEach((g) => {
        rows.push(cols.map((c) => JSON.stringify((g as any)[c] ?? '')).join(','));
      });
      content = rows.join('\n');
    } else {
      filename = 'aditya-university-buses.csv';
      const cols = [
        'serial_number',
        'vehicle_number',
        'vehicle_type',
        'engine_model',
        'vehicle_age',
        'fuel_consumption',
        'co2_emission',
        'data_status',
      ];
      const rows = [cols.join(',')];
      buses.forEach((b) => {
        rows.push(cols.map((c) => JSON.stringify((b as any)[c] ?? '')).join(','));
      });
      content = rows.join('\n');
    }

    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${filename} successfully.`);
  };

  const handleOpenImportCsv = (sector: 'faculty' | 'buses') => {
    setImportCsvSector(sector);
    setImportCsvText('');
    setImportPreviewList([]);
    setImportParsedCount(0);
    setImportErrorMessage('');
    setShowImportCsvModal(true);
  };

  const handleDownloadSampleCsv = (sector: 'faculty' | 'buses') => {
    let content = '';
    let filename = '';
    if (sector === 'faculty') {
      content =
        `vehicle_number,faculty_name,department,vehicle_category,company,model,engine_model,fuel_type,vehicle_age,daily_commute_km,mileage_kmpl\n` +
        `AP31AK1410,Dr. K. Srinivas Rao,AI & ML,4-Wheeler,Maruti Suzuki,Swift,1.2L DualJet BS-VI,Petrol,3,24,16.5\n` +
        `AP39TC1290,Dr. N. Rajesh,Civil Engg,2-Wheeler,Hero,Splendor Plus,97.2cc BS-VI,Petrol,2,18,55.0\n` +
        `AP05BN4891,Mrs. M. Vani,Computer Science,4-Wheeler,Hyundai,i20,1.2L Kappa,Petrol,4,30,15.2\n`;
      filename = 'sample_faculty_vehicles_template.csv';
    } else {
      content =
        `vehicle_number,vehicle_type,engine_model,vehicle_age,fuel_consumption,co2_emission\n` +
        `AP05TA9523,TATA ULTRA,BS-IV,4,0.5,1.32\n` +
        `AP05TA9520,ASHOK LEYLAND,BS-VI,2,0.48,1.25\n` +
        `AP05TA9535,EICHER STARLINE,BS-IV,5,0.52,1.38\n`;
      filename = 'sample_buses_fleet_template.csv';
    }
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    setNotice(`Downloaded template ${filename}`);
  };

  const parseCsvVehicleText = (rawText: string, sector: 'faculty' | 'buses') => {
    setImportCsvText(rawText);
    setImportErrorMessage('');
    if (!rawText.trim()) {
      setImportPreviewList([]);
      setImportParsedCount(0);
      return;
    }

    try {
      const lines = rawText.trim().split(/\r?\n/).filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        setImportErrorMessage('CSV file must contain a header row and at least one vehicle record row.');
        setImportPreviewList([]);
        setImportParsedCount(0);
        return;
      }

      const parseLine = (line: string): string[] => {
        const result: string[] = [];
        let cur = '';
        let inQuotes = false;
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"' || char === "'") {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            result.push(cur.trim());
            cur = '';
          } else {
            cur += char;
          }
        }
        result.push(cur.trim());
        return result;
      };

      const headers = parseLine(lines[0]).map((h) => h.toLowerCase().replace(/[\s\.\-_]/g, ''));
      const parsedRecords: any[] = [];

      for (let i = 1; i < lines.length; i++) {
        const values = parseLine(lines[i]);
        if (!values || values.length === 0 || !values.some((v) => v.length > 0)) continue;

        const rowMap: Record<string, string> = {};
        headers.forEach((h, idx) => {
          rowMap[h] = values[idx] || '';
        });

        if (sector === 'faculty') {
          const vNum =
            rowMap['vehiclenumber'] || rowMap['vehicleno'] || rowMap['regno'] || rowMap['number'] || `FAC-V${i}`;
          const catRaw =
            rowMap['vehiclecategory'] || rowMap['category'] || rowMap['vehicletype'] || rowMap['type'] || '';
          const is4W = /4|car|four/i.test(catRaw);
          const category = is4W ? '4-Wheeler' : '2-Wheeler';
          const subCat = is4W ? 'Car' : /scoot/i.test(catRaw) ? 'Scooter' : 'Bike';
          const company =
            rowMap['company'] || rowMap['brand'] || rowMap['make'] || (is4W ? 'Maruti Suzuki' : 'Hero');
          const model = rowMap['model'] || (is4W ? 'Swift' : 'Splendor Plus');
          const engine = rowMap['enginemodel'] || rowMap['engine'] || 'BS-VI';
          const fuel = rowMap['fueltype'] || rowMap['fuel'] || 'Petrol';
          const age = parseFloat(rowMap['vehicleage'] || rowMap['age'] || '3') || 3;
          const commute =
            parseFloat(rowMap['dailycommutekm'] || rowMap['commute'] || rowMap['distance'] || (is4W ? '24' : '18')) ||
            20;
          const mileage =
            parseFloat(rowMap['mileagekmpl'] || rowMap['mileage'] || (is4W ? '16.5' : '52')) || 25;
          const fuelDaily = +(commute / mileage).toFixed(2);
          const factor = fuel.toLowerCase().includes('diesel')
            ? 2.68
            : fuel.toLowerCase().includes('cng')
            ? 1.95
            : 2.31;
          const co2Daily = +(fuelDaily * factor).toFixed(2);
          const co2Annual = +(co2Daily * 240).toFixed(1);

          parsedRecords.push({
            id: `FAC-${vNum}`,
            s_no: i,
            vehicle_number: vNum,
            faculty_name: rowMap['facultyname'] || rowMap['name'] || rowMap['owner'] || `Faculty Member ${i}`,
            designation: rowMap['designation'] || 'Faculty',
            department: rowMap['department'] || rowMap['dept'] || 'Engineering',
            vehicle_category: category,
            sub_category: subCat,
            company,
            model,
            engine_model: engine,
            fuel_type: fuel,
            vehicle_age: age,
            daily_commute_km: commute,
            mileage_kmpl: mileage,
            fuel_consumption_daily_l: fuelDaily,
            co2_emission_per_km: +(co2Daily / commute).toFixed(3),
            co2_emission_daily_kg: co2Daily,
            co2_emission_annual_kg: co2Annual,
            data_status: 'imported / verified CSV',
          });
        } else {
          // Buses
          const vNum =
            rowMap['vehiclenumber'] || rowMap['busnumber'] || rowMap['regno'] || `AP05TA${9500 + i}`;
          const type = rowMap['vehicletype'] || rowMap['type'] || rowMap['model'] || 'TATA ULTRA';
          const engine = rowMap['enginemodel'] || rowMap['engine'] || 'BS-IV';
          const age = parseFloat(rowMap['vehicleage'] || rowMap['age'] || '4') || 4;
          const fuel = parseFloat(rowMap['fuelconsumption'] || rowMap['fuel'] || '0.5') || 0.5;
          const co2 = parseFloat(rowMap['co2emission'] || rowMap['co2'] || '1.32') || 1.32;

          parsedRecords.push({
            id: vNum,
            serial_number: i,
            vehicle_number: vNum,
            vehicle_type: type,
            engine_model: engine,
            vehicle_age: age,
            fuel_consumption: fuel,
            co2_emission: co2,
            data_status: 'imported / verified CSV',
          });
        }
      }

      setImportParsedCount(parsedRecords.length);
      setImportPreviewList(parsedRecords);
    } catch (err: any) {
      setImportErrorMessage(err?.message || 'Error parsing CSV file format.');
      setImportPreviewList([]);
      setImportParsedCount(0);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      parseCsvVehicleText(text, importCsvSector);
    };
    reader.readAsText(file);
  };

  const handleApplyCsvImport = async () => {
    if (importPreviewList.length === 0) return;

    if (importCsvSector === 'faculty') {
      if (importCsvMode === 'replace') {
        setFacultyVehicles(importPreviewList as FacultyVehicle[]);
      } else {
        const existingIds = new Set(facultyVehicles.map((v) => v.vehicle_number));
        const filteredNew = importPreviewList.filter((v) => !existingIds.has(v.vehicle_number));
        setFacultyVehicles([...facultyVehicles, ...filteredNew] as FacultyVehicle[]);
      }
      setNotice(`Successfully imported ${importPreviewList.length} faculty vehicle records from CSV!`);
    } else {
      if (importCsvMode === 'replace') {
        setBuses(importPreviewList as Bus[]);
      } else {
        const existingIds = new Set(buses.map((b) => b.vehicle_number));
        const filteredNew = importPreviewList.filter((b) => !existingIds.has(b.vehicle_number));
        setBuses([...buses, ...filteredNew] as Bus[]);
      }
      setNotice(`Successfully imported ${importPreviewList.length} bus records from CSV!`);
    }

    setShowImportCsvModal(false);
  };


  const getRawCsvText = (type: 'faculty' | 'generators' | 'buses') => {
    if (type === 'faculty') {
      const cols = [
        's_no',
        'vehicle_number',
        'faculty_name',
        'department',
        'vehicle_category',
        'company',
        'model',
        'engine_model',
        'fuel_type',
        'vehicle_age',
        'daily_commute_km',
        'co2_emission_daily_kg',
      ];
      const rows = [cols.join(',')];
      facultyVehicles.slice(0, 50).forEach((item) => {
        rows.push(
          cols
            .map((c) => JSON.stringify((item as any)[c] ?? ''))
            .join(',')
        );
      });
      if (facultyVehicles.length > 50) {
        rows.push(`... and ${facultyVehicles.length - 50} more records (Download CSV for complete file)`);
      }
      return rows.join('\n');
    } else if (type === 'generators') {
      const cols = ['id', 'name', 'capacity_kva', 'midpoint_lh', 'consumption_share_percent', 'co2_emission_midpoint_kg_per_h', 'location'];
      const rows = [cols.join(',')];
      generators.forEach((g) => {
        rows.push(cols.map((c) => JSON.stringify((g as any)[c] ?? '')).join(','));
      });
      return rows.join('\n');
    } else {
      const cols = ['vehicle_number', 'vehicle_type', 'engine_model', 'vehicle_age', 'fuel_consumption', 'co2_emission'];
      const rows = [cols.join(',')];
      buses.slice(0, 40).forEach((b) => {
        rows.push(cols.map((c) => JSON.stringify((b as any)[c] ?? '')).join(','));
      });
      return rows.join('\n');
    }
  };

  // ================= CRUD FOR FACULTY =================
  const handleOpenAddFaculty = () => {
    setEditingFaculty(null);
    setFacultyForm({
      id: `FAC-AP05${Math.floor(1000 + Math.random() * 9000)}`,
      s_no: facultyVehicles.length + 1,
      vehicle_number: `AP05BK${Math.floor(1000 + Math.random() * 9000)}`,
      faculty_name: 'Dr. New Faculty',
      designation: 'Assistant Professor',
      department: 'AI & ML',
      vehicle_category: '4-Wheeler',
      sub_category: 'Car',
      company: 'Maruti Suzuki',
      model: 'Swift',
      engine_model: '1.2L DualJet BS-VI',
      fuel_type: 'Petrol',
      vehicle_age: 3,
      daily_commute_km: 24,
      mileage_kmpl: 16.5,
      fuel_consumption_daily_l: 1.45,
      co2_emission_per_km: 0.125,
      co2_emission_daily_kg: 3.0,
      co2_emission_annual_kg: 720.0,
      data_status: 'verified / campus registered',
    });
    setShowFacultyModal(true);
  };

  const handleOpenEditFaculty = (item: FacultyVehicle) => {
    setEditingFaculty(item);
    setFacultyForm({ ...item });
    setShowFacultyModal(true);
  };

  const handleSaveFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = [...facultyVehicles];
    if (editingFaculty) {
      const idx = updated.findIndex((v) => v.id === editingFaculty.id);
      if (idx !== -1) updated[idx] = facultyForm;
      setNotice(`Updated record for ${facultyForm.vehicle_number}`);
    } else {
      updated.unshift({ ...facultyForm, id: facultyForm.id || `FAC-${facultyForm.vehicle_number}` });
      setNotice(`Added new record for ${facultyForm.vehicle_number}`);
    }
    setFacultyVehicles(updated);
    setShowFacultyModal(false);

    // Save to backend if connected
    try {
      const url = editingFaculty ? `${API}/api/faculty-vehicles/${editingFaculty.id}` : `${API}/api/faculty-vehicles`;
      await fetch(url, {
        method: editingFaculty ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(facultyForm),
      });
    } catch {
      // Offline fallback already updated in state
    }
  };

  const handleDeleteFaculty = (item: FacultyVehicle) => {
    if (!window.confirm(`Delete record for ${item.vehicle_number} (${item.faculty_name})?`)) return;
    setFacultyVehicles(facultyVehicles.filter((v) => v.id !== item.id));
    setNotice(`Deleted record ${item.vehicle_number}.`);

    fetch(`${API}/api/faculty-vehicles/${encodeURIComponent(item.id)}`, { method: 'DELETE' }).catch(() => null);
  };

  // ================= CRUD FOR BUSES =================
  const handleOpenAddBus = () => {
    setEditingBus(null);
    setBusForm({
      id: `bus-${Date.now()}`,
      vehicle_number: `AP05TA${Math.floor(1000 + Math.random() * 9000)}`,
      vehicle_type: 'TATA ULTRA',
      engine_model: 'BS- IV',
      vehicle_age: 10,
      fuel_consumption: 0.5,
      co2_emission: 1.32,
      data_status: 'reported/calculated',
    });
    setShowBusModal(true);
  };

  const handleOpenEditBus = (bus: Bus) => {
    setEditingBus(bus);
    setBusForm({ ...bus });
    setShowBusModal(true);
  };

  const handleSaveBus = async (e: React.FormEvent) => {
    e.preventDefault();
    const updated = [...buses];
    if (editingBus) {
      const idx = updated.findIndex((b) => b.id === editingBus.id);
      if (idx !== -1) updated[idx] = busForm;
      setNotice(`Updated bus ${busForm.vehicle_number}`);
    } else {
      updated.unshift({ ...busForm, id: busForm.id || busForm.vehicle_number || `bus-${Date.now()}` });
      setNotice(`Added new bus ${busForm.vehicle_number}`);
    }
    setBuses(updated);
    setShowBusModal(false);

    try {
      const url = editingBus ? `${API}/api/buses/${editingBus.id}` : `${API}/api/buses`;
      await fetch(url, {
        method: editingBus ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(busForm),
      });
    } catch {
      // Local state updated
    }
  };

  const handleDeleteBus = (bus: Bus) => {
    if (!window.confirm(`Delete bus ${bus.vehicle_number || bus.id}?`)) return;
    setBuses(buses.filter((b) => b.id !== bus.id));
    setNotice(`Deleted bus record.`);
    fetch(`${API}/api/buses/${encodeURIComponent(bus.id)}`, { method: 'DELETE' }).catch(() => null);
  };

  // Nav configuration
  const navItems = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Faculty Vehicles', icon: Car, count: facultyVehicles.length },
    { label: 'Bus Data', icon: BusFront, count: buses.length },
    { label: 'Generators', icon: Zap, count: generators.length },
    { label: 'Analytics', icon: BarChart3 },
    { label: 'Project Stages', icon: ClipboardList, badge: '3/4 Done' },
    { label: 'Gas Measurements', icon: FlaskConical },
    { label: 'Reports', icon: FileDown },
  ];

  return (
    <div className="app-shell">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="brand">
          <div className="aditya-brand-card">
            <img
              src="/aditya-logo-horizontal.png"
              alt="Aditya University"
              className="aditya-brand-logo-img"
            />
          </div>
        </div>

        <div className="nav-label">SECTORS & WORKSPACE</div>
        <div className="nav-list">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = page === item.label;
            return (
              <button
                key={item.label}
                className={`nav-item ${isActive ? 'active' : ''}`}
                onClick={() => setPage(item.label)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {item.count != null && <span className="nav-badge">{item.count}</span>}
                {item.badge && <span className="nav-badge complete-badge">{item.badge}</span>}
              </button>
            );
          })}
        </div>

        <div className="sidebar-bottom">
          <div className="sdg-mini">
            <span>13</span>
            <div>
              <b>CLIMATE ACTION</b>
              <small>Aditya University · Green Audit</small>
            </div>
          </div>
          <small className="side-foot">
            Aditya University Campus<br />
            Department of AI & ML<br />
            Scope 1 & 2 Emissions Audit
          </small>
        </div>
      </aside>

      {/* MAIN CONTAINER */}
      <main className="main">
        {/* TOPBAR */}
        <header className="topbar">
          <button className="mobile-menu icon-button" onClick={() => setPage('Overview')}>
            <Menu size={18} />
          </button>
          <div className="crumb">
            CAMPUS GHG MONITOR <span>/</span> {page.toUpperCase()}
          </div>

          <div className="top-actions">
            <div className="campus-status-pill">
              <span className="live-dot" />
              <span>Campus Monitoring Active</span>
            </div>
            <button className="icon-button" onClick={() => void loadAllData()} title="Sync / Refresh Data">
              <RefreshCw size={16} />
            </button>
          </div>
        </header>

        {/* SDG BANNER */}
        <section className="sdg-banner">
          <img
            className="climate-banner-image"
            src="/climate-action-banner.svg"
            width={1744}
            height={294}
            alt="Goal 13 Climate Action - Aditya University"
          />
        </section>

        {/* PAGE HEADER */}
        <div className="page-head">
          <div>
            <p className="eyebrow">ADITYA UNIVERSITY · DEPARTMENT OF AI & ML</p>
            <h2>{page === 'Overview' ? 'Campus Emissions Overview' : page}</h2>
            <p className="muted">
              {page === 'Overview' && 'Holistic multi-sector assessment of campus transportation and diesel power generation.'}
              {page === 'Faculty Vehicles' && 'Survey register of 215 faculty vehicles (60 4-wheelers & 155 2-wheelers) across departments.'}
              {page === 'Bus Data' && 'Official institutional transport fleet comprising 240 passenger buses and transit routes.'}
              {page === 'Generators' && 'Industrial backup power diesel generators (400 kVA, 500 kVA, 750 kVA) specifications & emissions.'}
              {page === 'Analytics' && 'Deep-dive comparative charts, vehicle company breakdowns, and emissions distribution profiles.'}
              {page === 'Project Stages' && 'Four project execution stages: 3 Completed (Buses, Faculty Vehicles, Generators) & 1 Pending.'}
              {page === 'Gas Measurements' && 'Validation of theoretical greenhouse emission factors vs continuous direct flue-gas sensing.'}
              {page === 'Reports' && 'Download exportable audit CSV datasets and high-level GHG emissions summaries.'}
            </p>
          </div>

          {/* Top-Right Corner Live AQI Badge on Overview Page */}
          {page === 'Overview' && (
            <div
              className="overview-top-corner-aqi"
              onClick={() => setPage('Gas Measurements')}
              title="Click to view full environmental telemetry center"
            >
              <div className="top-corner-aqi-header">
                <span className="live-dot" style={{ width: 7, height: 7 }} />
                <span>CURRENT CAMPUS AQI</span>
              </div>
              <div className="top-corner-aqi-body">
                <div className="top-corner-aqi-number">72</div>
                <div className="top-corner-aqi-info">
                  <span className="top-corner-aqi-badge">Satisfactory</span>
                  <small>51–100 Band · Surampalem</small>
                </div>
              </div>
            </div>
          )}

          {/* Action buttons per page */}
          {page === 'Faculty Vehicles' && (
            <div className="head-actions">
              <button
                className="btn btn-light"
                onClick={() => {
                  setRawCsvType('faculty');
                  setShowRawCsvModal(true);
                }}
              >
                <FileSpreadsheet size={16} /> View Raw CSV
              </button>
              <button
                className="btn btn-light"
                onClick={() => handleOpenImportCsv('faculty')}
                title="Input & upload vehicle records from CSV file"
              >
                <Upload size={16} /> Import Vehicle CSV
              </button>
              <button className="btn btn-light" onClick={() => downloadCsvFile('faculty')}>
                <Download size={16} /> Export CSV
              </button>
              <button className="btn btn-primary" onClick={handleOpenAddFaculty}>
                <Plus size={16} /> Add Vehicle Record
              </button>
            </div>
          )}

          {page === 'Bus Data' && (
            <div className="head-actions">
              <button
                className="btn btn-light"
                onClick={() => {
                  setRawCsvType('buses');
                  setShowRawCsvModal(true);
                }}
              >
                <FileSpreadsheet size={16} /> View Raw CSV
              </button>
              <button
                className="btn btn-light"
                onClick={() => handleOpenImportCsv('buses')}
                title="Input & upload buses fleet records from CSV file"
              >
                <Upload size={16} /> Import Buses CSV
              </button>
              <button className="btn btn-light" onClick={() => downloadCsvFile('buses')}>
                <Download size={16} /> Export CSV
              </button>
              <button className="btn btn-primary" onClick={handleOpenAddBus}>
                <Plus size={16} /> Add Bus Record
              </button>
            </div>
          )}

          {page === 'Generators' && (
            <div className="head-actions">
              <button
                className="btn btn-light"
                onClick={() => setShowGenReferenceSlides(!showGenReferenceSlides)}
              >
                <FileSpreadsheet size={16} /> {showGenReferenceSlides ? 'Hide Reference Slides' : 'View Presentation Slides'}
              </button>
              <button className="btn btn-primary" onClick={() => downloadCsvFile('generators')}>
                <Download size={16} /> Export Generator CSV
              </button>
            </div>
          )}
        </div>

        {/* NOTICES */}
        {notice && (
          <div className="notice" onClick={() => setNotice('')}>
            <span>{notice}</span>
            <button>×</button>
          </div>
        )}

        {error && (
          <div className="error-banner">
            <AlertTriangle size={18} />
            <span>{error}</span>
          </div>
        )}

        {/* ============================================================== */}
        {/* 1. OVERVIEW PAGE                                              */}
        {/* ============================================================== */}
        {page === 'Overview' && (
          <>
            {/* KPI GRID */}
            <div className="kpi-grid six-col">
              <div className="kpi green">
                <div className="kpi-top">
                  <div className="kpi-icon"><BusFront size={16} /></div>
                  <span className="kpi-label">Stage 1 Buses</span>
                </div>
                <strong>{buses.length}</strong>
                <p>Campus fleet vehicles</p>
              </div>

              <div className="kpi blue">
                <div className="kpi-top">
                  <div className="kpi-icon"><Car size={16} /></div>
                  <span className="kpi-label">Faculty 4-Wheelers</span>
                </div>
                <strong>{faculty4W.length}</strong>
                <p>Cars across 8+ makes</p>
              </div>

              <div className="kpi mint">
                <div className="kpi-top">
                  <div className="kpi-icon"><Bike size={16} /></div>
                  <span className="kpi-label">Faculty 2-Wheelers</span>
                </div>
                <strong>{faculty2W.length}</strong>
                <p>Bikes & scooters</p>
              </div>

              <div className="kpi amber">
                <div className="kpi-top">
                  <div className="kpi-icon"><Zap size={16} /></div>
                  <span className="kpi-label">Stage 3 Generators</span>
                </div>
                <strong>3 Units</strong>
                <p>400, 500, 750 kVA</p>
              </div>

              <div className="kpi lime">
                <div className="kpi-top">
                  <div className="kpi-icon"><Leaf size={16} /></div>
                  <span className="kpi-label">Faculty Daily CO₂</span>
                </div>
                <strong>{totalFacultyDailyCO2.toFixed(1)} kg</strong>
                <p>~{(totalFacultyAnnualCO2Tonnes).toFixed(1)} t/yr (240 days)</p>
              </div>

              <div className="kpi purple">
                <div className="kpi-top">
                  <div className="kpi-icon"><Fuel size={16} /></div>
                  <span className="kpi-label">Generator Midpoint</span>
                </div>
                <strong>{totalGenMidpointLh} L/h</strong>
                <p>{totalGenHourlyCO2.toFixed(1)} kg CO₂/hr</p>
              </div>
            </div>

            {/* ============================================================== */}
            {/* LIVE GHG & ENVIRONMENTAL TELEMETRY PULSE CARD                  */}
            {/* ============================================================== */}
            <div className="ghg-overview-pulse-card">
              <div className="ghg-pulse-header">
                <div className="ghg-pulse-title-wrap">
                  <div className="ghg-pulse-icon-box">
                    <FlaskConical size={24} />
                  </div>
                  <div>
                    <h4>Aditya University · Live Atmospheric Telemetry & GHG Pulse</h4>
                    <p>Real-time ambient optical sensors & regional monitoring stations (Surampalem, AP)</p>
                  </div>
                </div>

                <button
                  type="button"
                  className="ghg-pulse-action-btn"
                  onClick={() => setPage('Gas Measurements')}
                >
                  <span>Open Full Gas Measurements Intelligence Center</span>
                  <ExternalLink size={15} />
                </button>
              </div>

              <div className="ghg-pulse-metrics">
                <div className="ghg-pulse-metric">
                  <div className="ghg-pulse-metric-label">
                    <span>CO₂ (Carbon Dioxide)</span>
                    <span className="status-dot" style={{ width: 7, height: 7 }} />
                  </div>
                  <div className="ghg-pulse-metric-value">
                    418.5 <small>ppm</small>
                  </div>
                  <div className="ghg-pulse-metric-sub">Ambient Baseline: Normal</div>
                </div>

                <div className="ghg-pulse-metric">
                  <div className="ghg-pulse-metric-label">
                    <span>CH₄ (Methane)</span>
                    <span className="status-dot" style={{ width: 7, height: 7, background: '#eab308', boxShadow: '0 0 8px #eab308' }} />
                  </div>
                  <div className="ghg-pulse-metric-value">
                    1,912 <small>ppb</small>
                  </div>
                  <div className="ghg-pulse-metric-sub">Aditya Campus Sensor Grid</div>
                </div>

                <div className="ghg-pulse-metric">
                  <div className="ghg-pulse-metric-label">
                    <span>Air Quality (AQI)</span>
                    <span
                      className="status-dot"
                      style={{
                        width: 7,
                        height: 7,
                        background: '#84cc16',
                        boxShadow: '0 0 8px #84cc16',
                      }}
                    />
                  </div>
                  <div className="ghg-pulse-metric-value" style={{ color: '#84cc16' }}>
                    72 <small style={{ color: '#bef264' }}>Satisfactory</small>
                  </div>
                  <div className="ghg-pulse-metric-sub">
                    <span style={{ color: '#84cc16', fontWeight: 700 }}>● 51–100 Satisfactory</span> · Minor Impact
                  </div>
                </div>

                <div className="ghg-pulse-metric">
                  <div className="ghg-pulse-metric-label">
                    <span>Telemetry Status</span>
                    <span className="status-dot" style={{ width: 7, height: 7 }} />
                  </div>
                  <div className="ghg-pulse-metric-value" style={{ fontSize: '16px', marginTop: '8px' }}>
                    3 Stations Live
                  </div>
                  <div className="ghg-pulse-metric-sub">OpenAQ v3 / APPCB Synchronized</div>
                </div>
              </div>
            </div>

            {/* ============================================================== */}
            {/* OVERVIEW INTERACTIVE SECTOR SWITCHER BUTTONS                  */}
            {/* ============================================================== */}
            <div className="overview-sector-selector">
              <button
                type="button"
                className={`sector-nav-btn btn-buses ${overviewActiveSector === 'buses' ? 'active' : ''}`}
                onClick={() => setOverviewActiveSector('buses')}
              >
                <div className="sector-nav-btn-icon">
                  <BusFront size={22} />
                </div>
                <div className="sector-nav-btn-text">
                  <b>Stage 1: Buses Fleet</b>
                  <small>240 Passenger Buses · Full-Width Graphs</small>
                </div>
                {overviewActiveSector === 'buses' && <span className="sector-nav-active-pill">Active View</span>}
              </button>

              <button
                type="button"
                className={`sector-nav-btn btn-faculty ${overviewActiveSector === 'faculty' ? 'active' : ''}`}
                onClick={() => setOverviewActiveSector('faculty')}
              >
                <div className="sector-nav-btn-icon">
                  <Car size={22} />
                </div>
                <div className="sector-nav-btn-text">
                  <b>Stage 2: Faculty Vehicles</b>
                  <small>215 Personal Vehicles (60 Cars & 155 Bikes)</small>
                </div>
                {overviewActiveSector === 'faculty' && <span className="sector-nav-active-pill">Active View</span>}
              </button>

              <button
                type="button"
                className={`sector-nav-btn btn-generators ${overviewActiveSector === 'generators' ? 'active' : ''}`}
                onClick={() => setOverviewActiveSector('generators')}
              >
                <div className="sector-nav-btn-icon">
                  <Zap size={22} />
                </div>
                <div className="sector-nav-btn-text">
                  <b>Stage 3: Power Generators</b>
                  <small>3 Industrial Units · 1,650 kVA</small>
                </div>
                {overviewActiveSector === 'generators' && <span className="sector-nav-active-pill">Active View</span>}
              </button>

              <button
                type="button"
                className={`sector-nav-btn btn-all ${overviewActiveSector === 'all' ? 'active' : ''}`}
                onClick={() => setOverviewActiveSector('all')}
              >
                <div className="sector-nav-btn-icon">
                  <LayoutDashboard size={22} />
                </div>
                <div className="sector-nav-btn-text">
                  <b>All 3 Sectors View</b>
                  <small>Sequential Full-Width Layout</small>
                </div>
                {overviewActiveSector === 'all' && <span className="sector-nav-active-pill">Active View</span>}
              </button>
            </div>

            {/* ============================================================== */}
            {/* SECTOR 1: DETAILED GRAPH OF BUSES (STAGE 1)                    */}
            {/* ============================================================== */}
            {(overviewActiveSector === 'buses' || overviewActiveSector === 'all') && (
              <div className="overview-sector-block">
                <div className="overview-sector-header">
                  <div className="sector-header-left">
                    <div className="sector-icon-badge buses">
                      <BusFront size={22} />
                    </div>
                    <div className="sector-header-titles">
                      <h3>
                        Stage 1: College Buses & Institutional Transport Fleet
                        <span className="sector-stage-tag">
                          <CheckCircle2 size={13} /> Completed
                        </span>
                      </h3>
                      <p>Detailed analysis of 240 registered campus transit buses, vehicle categories, age profile & CO₂ emissions</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="sector-summary-pill">240 Active Buses</span>
                    <button className="btn btn-outline-green" onClick={() => setPage('Bus Data')}>
                      Explore Bus Data Register →
                    </button>
                  </div>
                </div>

                {/* Graph 1 (Full Width, One After The Other): Bus Fleet Profile */}
                <div className="full-width-chart-panel">
                  <div className="panel-title">
                    <div>
                      <h3>Bus Fleet Profile: Vehicle Count, Average Age & CO₂ Emission by Bus Model</h3>
                      <p>Multi-metric overview across bus models (Tata Ultra, Ashok Leyland, Eicher, etc.) — spacious full-width view</p>
                    </div>
                  </div>
                  <div className="chart-area full-expansive">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={busVehicleTypeMetrics.slice(0, 10)} margin={{ top: 20, right: 35, left: 10, bottom: 45 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={11} angle={-25} textAnchor="end" height={60} label={{ value: 'Vehicle Type', position: 'insideBottom', offset: -38, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis yAxisId="left" stroke="#1f7acb" fontSize={12} label={{ value: 'Bus Count', angle: -90, position: 'insideLeft', fill: '#1f7acb', fontSize: 12 }} />
                        <YAxis yAxisId="right" orientation="right" stroke="#e67e22" fontSize={12} label={{ value: 'Age (yrs) / CO₂ Index', angle: 90, position: 'insideRight', fill: '#e67e22', fontSize: 12 }} />
                        <Tooltip
                          formatter={(val: any, name: any) => {
                            if (name === 'Average Age') return [`${Number(val).toFixed(1)} years`, name];
                            if (name === 'CO₂ Emission') return [`${Number(val).toFixed(2)} index`, name];
                            return [`${val} buses`, name];
                          }}
                        />
                        <Legend />
                        <Bar yAxisId="left" dataKey="count" radius={[6, 6, 0, 0]} name="Bus Count">
                          {renderBarCells(busVehicleTypeMetrics.slice(0, 10), 'bus-profile')}
                        </Bar>
                        <Line yAxisId="right" type="monotone" dataKey="avgAge" stroke="#f39c12" strokeWidth={3} dot={{ r: 4 }} name="Average Age" />
                        <Line yAxisId="right" type="monotone" dataKey="co2Emission" stroke="#27ae60" strokeWidth={3} strokeDasharray="4 4" dot={{ r: 4 }} name="CO₂ Emission" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 2 (Full Width, One After The Other): Bus Engine Models Distribution */}
                <div className="full-width-chart-panel">
                  <div className="panel-title">
                    <div>
                      <h3>Top Bus Engine Models Distribution & Emissions Profile</h3>
                      <p>Vehicle count and emission compliance breakdown across engine platforms (BS-IV, BS-VI, Tata Ultra, etc.)</p>
                    </div>
                  </div>
                  <div className="chart-area full-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={busEngineSummary.slice(0, 8)} margin={{ top: 15, right: 30, left: 10, bottom: 45 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} tickMargin={8} interval={0} label={{ value: 'Engine Model', position: 'insideBottom', offset: -25, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" fontSize={12} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Number of Buses', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                        <Tooltip formatter={(val: any) => [`${val} buses`, 'Fleet Count']} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {renderBarCells(busEngineSummary.slice(0, 8), 'bus-engine-overview')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 3 (Full Width, One After The Other): Bus Fleet Age Profile */}
                <div className="full-width-chart-panel" style={{ marginBottom: 0 }}>
                  <div className="panel-title">
                    <div>
                      <h3>Bus Fleet Vintage & Age Bracket Distribution</h3>
                      <p>Vehicle age spread across fleet (0-5, 6-10, 11-15, 16-20, 21+ years)</p>
                    </div>
                  </div>
                  <div className="chart-area full-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={busAgeData} margin={{ top: 15, right: 30, left: 10, bottom: 55 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} height={35} tickMargin={8} interval={0} label={{ value: 'Vehicle Age Bracket (years)', position: 'insideBottom', offset: -30, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" fontSize={12} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Vehicles Count', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                        <Tooltip formatter={(val: any) => [`${val} buses`, 'Vehicles in Bracket']} />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} name="Buses in Age Bracket">
                          {renderBarCells(busAgeData, 'bus-age-overview')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '18px', fontSize: '11.5px', color: '#526e5e' }}>
                  <span className="sector-summary-pill">Total Fleet: 240 Buses</span>
                  <span className="sector-summary-pill">Average Age: {avgBusAge.toFixed(1)} Years</span>
                  <span className="sector-summary-pill">Total Source CO₂ Index: {totalBusCO2.toFixed(1)}</span>
                  <span className="sector-summary-pill">Dominant Platform: Tata Ultra & BS-IV</span>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* SECTOR 2: DETAILED GRAPH OF FACULTY VEHICLES (STAGE 2)         */}
            {/* ============================================================== */}
            {(overviewActiveSector === 'faculty' || overviewActiveSector === 'all') && (
              <div className="overview-sector-block">
                <div className="overview-sector-header">
                  <div className="sector-header-left">
                    <div className="sector-icon-badge faculty">
                      <Car size={22} />
                    </div>
                    <div className="sector-header-titles">
                      <h3>
                        Stage 2: Faculty Personal Vehicles (4-Wheelers & 2-Wheelers)
                        <span className="sector-stage-tag">
                          <CheckCircle2 size={13} /> Completed
                        </span>
                      </h3>
                      <p>Detailed survey of 215 faculty personal vehicles across 12 university departments (60 Cars & 155 Bikes)</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="sector-summary-pill">215 Faculty Vehicles</span>
                    <button className="btn btn-outline-green" onClick={() => setPage('Faculty Vehicles')}>
                      Explore Faculty Vehicles Table →
                    </button>
                  </div>
                </div>

                {/* Graph 1 (Full Width, One After The Other): Faculty Vehicles Profile */}
                <div className="full-width-chart-panel">
                  <div className="panel-title">
                    <div>
                      <h3>Faculty Vehicles Profile: Vehicle Count, Average Age & Specific CO₂ per km by Company/Brand</h3>
                      <p>Top manufacturer brands (Hero, Honda, TVS, Maruti Suzuki, Bajaj, Hyundai, Tata, etc.) — spacious full-width view</p>
                    </div>
                  </div>
                  <div className="chart-area full-expansive">
                    <ResponsiveContainer width="100%" height="100%">
                      <ComposedChart data={facultyCompanyData.slice(0, 10)} margin={{ top: 20, right: 35, left: 10, bottom: 45 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={11} angle={-25} textAnchor="end" height={60} label={{ value: 'Company / Brand', position: 'insideBottom', offset: -38, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis yAxisId="left" stroke="#1f7a48" fontSize={12} label={{ value: 'Vehicles Count', angle: -90, position: 'insideLeft', fill: '#1f7a48', fontSize: 12 }} />
                        <YAxis yAxisId="right" orientation="right" stroke="#e67e22" fontSize={12} label={{ value: 'Age (years) / CO₂ (kg/km)', angle: 90, position: 'insideRight', fill: '#e67e22', fontSize: 12 }} />
                        <Tooltip
                          formatter={(val: any, name: any) => {
                            if (name === 'Average Age') return [`${val} years`, name];
                            if (name === 'Average CO₂/km') return [`${val} kg CO₂/km`, name];
                            return [`${val} vehicles`, name];
                          }}
                        />
                        <Legend />
                        <Bar yAxisId="left" dataKey="count" radius={[6, 6, 0, 0]} name="Vehicles Count">
                          {renderBarCells(facultyCompanyData.slice(0, 10), 'faculty-profile')}
                        </Bar>
                        <Line yAxisId="right" type="monotone" dataKey="avgAge" stroke="#f39c12" strokeWidth={3} dot={{ r: 4 }} name="Average Age" />
                        <Line yAxisId="right" type="monotone" dataKey="avgCo2PerKm" stroke="#2ec4b6" strokeWidth={3} strokeDasharray="4 4" dot={{ r: 4 }} name="Average CO₂/km" />
                      </ComposedChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* Graph 2 (Full Width, One After The Other): 2W vs 4W Comparison */}
                <div className="full-width-chart-panel">
                  <div className="panel-title">
                    <div>
                      <h3>2-Wheelers vs 4-Wheelers Category Comparison</h3>
                      <p>Breakdown between 60 Faculty Cars (27.9%) and 155 Faculty Two-Wheelers (72.1%)</p>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '20px', alignItems: 'center' }}>
                    <div className="donut-area" style={{ height: '260px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <PieChart>
                          <Pie data={facultyCategorySplit} dataKey="value" innerRadius={55} outerRadius={88} paddingAngle={4}>
                            {facultyCategorySplit.map((entry, index) => (
                              <Cell key={`fcat-mix-${index}`} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>
                      <div className="donut-center">
                        <b>{facultyVehicles.length}</b>
                        <small>Vehicles</small>
                      </div>
                    </div>

                    <div className="chart-area" style={{ height: '260px' }}>
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={categoryEmissionsComparison} layout="vertical" margin={{ left: 20, right: 30, top: 10, bottom: 10 }}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                          <XAxis type="number" stroke="#5c6b63" fontSize={11} label={{ value: 'Daily CO₂ (kg/day)', position: 'insideBottom', offset: -4, fill: '#5c6b63', fontSize: 11 }} />
                          <YAxis dataKey="name" type="category" width={140} stroke="#5c6b63" fontSize={11} label={{ value: 'Vehicle Category', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                          <Tooltip formatter={(val: any) => [`${val} kg/day`, 'Estimated Daily CO₂']} />
                          <Bar dataKey="dailyCo2Kg" radius={[0, 6, 6, 0]} name="Daily CO₂ Output (kg/day)">
                            {renderBarCells(categoryEmissionsComparison, 'faculty-category-co2')}
                          </Bar>
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </div>

                {/* Graph 3 (Full Width, One After The Other): Daily CO2 Emissions by Company */}
                <div className="full-width-chart-panel" style={{ marginBottom: 0 }}>
                  <div className="panel-title">
                    <div>
                      <h3>Daily Carbon Emissions by Faculty Vehicle Brand (kg CO₂/day)</h3>
                      <p>Aggregate greenhouse gas impact generated from daily faculty campus commuting</p>
                    </div>
                  </div>
                  <div className="chart-area full-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={facultyCompanyData.slice(0, 10)} margin={{ top: 15, right: 30, left: 10, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={11} angle={-20} textAnchor="end" height={45} label={{ value: 'Company / Brand', position: 'insideBottom', offset: -28, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" fontSize={12} label={{ value: 'Daily CO₂ (kg/day)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                        <Tooltip formatter={(val: any) => [`${val} kg/day`, 'Total Daily CO₂']} />
                        <Bar dataKey="totalDailyCo2" radius={[6, 6, 0, 0]} name="Daily CO₂ (kg)">
                          {renderBarCells(facultyCompanyData.slice(0, 10), 'faculty-co2')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '18px', fontSize: '11.5px', color: '#526e5e' }}>
                  <span className="sector-summary-pill">Total Faculty: 215</span>
                  <span className="sector-summary-pill">Cars (4W): 60</span>
                  <span className="sector-summary-pill">Bikes/Scooters (2W): 155</span>
                  <span className="sector-summary-pill">Daily Footprint: {totalFacultyDailyCO2.toFixed(1)} kg CO₂/day</span>
                  <span className="sector-summary-pill">Annual Footprint: {totalFacultyAnnualCO2Tonnes.toFixed(1)} Tonnes</span>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* SECTOR 3: DETAILED GRAPH OF GENERATORS (STAGE 3)               */}
            {/* ============================================================== */}
            {(overviewActiveSector === 'generators' || overviewActiveSector === 'all') && (
              <div className="overview-sector-block">
                <div className="overview-sector-header">
                  <div className="sector-header-left">
                    <div className="sector-icon-badge generators">
                      <Zap size={22} />
                    </div>
                    <div className="sector-header-titles">
                      <h3>
                        Stage 3: Campus Power Generators (Diesel Backup Systems)
                        <span className="sector-stage-tag">
                          <CheckCircle2 size={13} /> Completed
                        </span>
                      </h3>
                      <p>Benchmark analysis of Aditya University's 3 industrial diesel generators (400, 500, 750 kVA) from institutional slides</p>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <span className="sector-summary-pill">3 Units · 1,650 kVA</span>
                    <button className="btn btn-outline-green" onClick={() => setPage('Generators')}>
                      Explore Generators Module →
                    </button>
                  </div>
                </div>

                {/* Graph 1 (Full Width, One After The Other): Diesel Consumption vs Generator Capacity */}
                <div className="full-width-chart-panel">
                  <div className="panel-title">
                    <div>
                      <h3>Approximate Diesel Consumption vs Generator Capacity (Midpoint Estimates)</h3>
                      <p>400 kVA: 70 L/h (Blue), 500 kVA: 90 L/h (Orange), 750 kVA: 110 L/h (Green) — spacious full-width view</p>
                    </div>
                  </div>
                  <div className="chart-area full-expansive">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={genBarData} margin={{ top: 25, right: 35, left: 15, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={13} label={{ value: 'Generator Capacity', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" domain={[0, 140]} label={{ value: 'Diesel Consumption (litres/hour)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 12 }} />
                        <Tooltip formatter={(val: any) => [`${val} litres/hour`, 'Midpoint Diesel Rate']} />
                        <Bar dataKey="consumption" radius={[8, 8, 0, 0]} barSize={65}>
                          {genBarData.map((entry, index) => (
                            <Cell key={`genbar-ov-${index}`} fill={entry.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div style={{ textAlign: 'center', fontSize: '11.5px', color: '#688070', marginTop: '10px' }}>
                    <b>Note:</b> Actual diesel consumption varies with electrical load and operating conditions.
                  </div>
                </div>

                {/* Graph 2 (Full Width, One After The Other): Share of Total Estimated Diesel Consumption */}
                <div className="full-width-chart-panel">
                  <div className="panel-title">
                    <div>
                      <h3>Share of Total Estimated Diesel Consumption (Based on Midpoint Estimates)</h3>
                      <p>Proportions: 400 kVA (25.9%), 500 kVA (33.3%), 750 kVA (40.7%) · Total Midpoint = 270 L/h</p>
                    </div>
                  </div>
                  <div className="donut-area" style={{ height: '320px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={genPieData}
                          dataKey="value"
                          innerRadius={60}
                          outerRadius={120}
                          paddingAngle={4}
                          label={({ name, percent }) => name ? `${String(name).split(' ')[0]} kVA: ${((percent || 0) * 100).toFixed(1)}%` : ''}
                        >
                          {genPieData.map((entry, index) => (
                            <Cell key={`genpie-ov-${index}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: any) => [`${val}%`, 'Consumption Share']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>

                  <div className="legend-list" style={{ justifyContent: 'center', marginTop: '16px' }}>
                    {genPieData.map((entry) => (
                      <span key={entry.name} style={{ fontSize: '12px' }}>
                        <i style={{ background: entry.color, width: '11px', height: '11px' }} /> {entry.name}: <b>{entry.value}%</b>
                      </span>
                    ))}
                  </div>
                </div>

                {/* Graph 3 (Full Width, One After The Other): Hourly CO2 Output */}
                <div className="full-width-chart-panel" style={{ marginBottom: 0 }}>
                  <div className="panel-title">
                    <div>
                      <h3>Hourly Greenhouse Gas Emissions by Generator Unit (kg CO₂/hour)</h3>
                      <p>Calibrated using standard IPCC diesel combustion factor: 2.68 kg CO₂ per litre</p>
                    </div>
                  </div>
                  <div className="chart-area full-medium">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={genBarData} margin={{ top: 20, right: 35, left: 15, bottom: 25 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={13} label={{ value: 'Generator Capacity', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" label={{ value: 'Hourly CO₂ (kg/hour)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                        <Tooltip formatter={(val: any) => [`${val} kg CO₂ / hour`, 'Hourly Carbon Output']} />
                        <Bar dataKey="co2Hourly" radius={[8, 8, 0, 0]} barSize={60} name="Hourly CO₂ (kg/h)">
                          {renderBarCells(genBarData, 'generator-overview-co2', (entry) => entry.fill)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', marginTop: '18px', fontSize: '11.5px', color: '#526e5e' }}>
                  <span className="sector-summary-pill">Total Generators: 3 Industrial Units</span>
                  <span className="sector-summary-pill">Total Capacity: 1,650 kVA</span>
                  <span className="sector-summary-pill">Combined Midpoint: 270 Litres / Hour</span>
                  <span className="sector-summary-pill">Peak Hourly CO₂: 723.6 kg CO₂ / hr</span>
                  <span className="sector-summary-pill">Fuel: High Speed Diesel</span>
                </div>
              </div>
            )}

            {/* ============================================================== */}
            {/* INTEGRATED CROSS-SECTOR CAMPUS EMISSIONS                      */}
            {/* ============================================================== */}
            <div className="full-width-chart-panel">
              <div className="panel-title">
                <div>
                  <h3>Consolidated Campus Carbon Profile Across All 3 Monitored Sectors</h3>
                  <p>Estimated annual metric tonnes of CO₂ equivalent across Stage 1 Institutional Buses, Stage 2 Faculty Vehicles, and Stage 3 Generators</p>
                </div>
              </div>
              <div className="chart-area full-medium">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={campusSectorComparison} margin={{ top: 15, right: 30, left: 15, bottom: 25 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                    <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} label={{ value: 'Campus Sector', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 11 }} />
                    <YAxis stroke="#5c6b63" fontSize={12} label={{ value: 'Tonnes CO₂e / Year', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                    <Tooltip formatter={(val: any) => [`${val} Tonnes CO₂e / Year`, 'Annual Carbon Footprint']} />
                    <Bar dataKey="annualCo2EstTonnes" radius={[6, 6, 0, 0]} barSize={55}>
                      {renderBarCells(campusSectorComparison, 'campus-sector')}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </>
        )}

        {/* ============================================================== */}
        {/* 2. FACULTY VEHICLES DATA BLOCK                                 */}
        {/* ============================================================== */}
        {page === 'Faculty Vehicles' && (
          <div>
            {/* KPI STAT TILES */}
            <div className="kpi-grid five-col">
              <div className="kpi blue">
                <div className="kpi-top">
                  <div className="kpi-icon"><Car size={16} /></div>
                  <span className="kpi-label">4-Wheelers (Cars)</span>
                </div>
                <strong>60</strong>
                <p>27.9% of faculty fleet</p>
              </div>

              <div className="kpi green">
                <div className="kpi-top">
                  <div className="kpi-icon"><Bike size={16} /></div>
                  <span className="kpi-label">2-Wheelers (Bikes)</span>
                </div>
                <strong>155</strong>
                <p>72.1% of faculty fleet</p>
              </div>

              <div className="kpi mint">
                <div className="kpi-top">
                  <div className="kpi-icon"><Building2 size={16} /></div>
                  <span className="kpi-label">Total Surveyed</span>
                </div>
                <strong>{facultyVehicles.length}</strong>
                <p>Verified campus vehicles</p>
              </div>

              <div className="kpi lime">
                <div className="kpi-top">
                  <div className="kpi-icon"><Clock size={16} /></div>
                  <span className="kpi-label">Average Vehicle Age</span>
                </div>
                <strong>{avgFacultyAge.toFixed(1)} yrs</strong>
                <p>Avg daily run: {avgFacultyDailyKm.toFixed(0)} km</p>
              </div>

              <div className="kpi amber">
                <div className="kpi-top">
                  <div className="kpi-icon"><Flame size={16} /></div>
                  <span className="kpi-label">Est. Daily Faculty CO₂</span>
                </div>
                <strong>{totalFacultyDailyCO2.toFixed(1)} kg</strong>
                <p>{totalFacultyAnnualCO2Tonnes.toFixed(1)} tonnes / academic yr</p>
              </div>
            </div>

            {/* TABLE TOOLS & FILTERS */}
            <div className="panel">
              <div className="table-tools">
                <div className="filters-group">
                  <div className="searchbox">
                    <Search size={16} />
                    <input
                      value={facultyQuery}
                      onChange={(e) => {
                        setFacultyQuery(e.target.value);
                        setFacultyPageNum(1);
                      }}
                      placeholder="Search faculty, reg no, company, model, dept…"
                    />
                  </div>

                  <div className="filter-pills">
                    {(['All', '4-Wheeler', '2-Wheeler'] as const).map((cat) => (
                      <button
                        key={cat}
                        className={`filter-pill ${facultyCategoryFilter === cat ? 'active' : ''}`}
                        onClick={() => {
                          setFacultyCategoryFilter(cat);
                          setFacultyPageNum(1);
                        }}
                      >
                        {cat === 'All' ? `All (${facultyVehicles.length})` : cat === '4-Wheeler' ? `4-Wheelers (60)` : `2-Wheelers (155)`}
                      </button>
                    ))}
                  </div>

                  <select
                    className="select-filter"
                    value={facultyCompanyFilter}
                    onChange={(e) => {
                      setFacultyCompanyFilter(e.target.value);
                      setFacultyPageNum(1);
                    }}
                  >
                    <option value="All">All Companies ({distinctCompanies.length})</option>
                    {distinctCompanies.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>

                  <select
                    className="select-filter"
                    value={facultyFuelFilter}
                    onChange={(e) => {
                      setFacultyFuelFilter(e.target.value);
                      setFacultyPageNum(1);
                    }}
                  >
                    <option value="All">All Fuels</option>
                    <option value="Petrol">Petrol</option>
                    <option value="Diesel">Diesel</option>
                    <option value="CNG">CNG</option>
                    <option value="Electric">Electric</option>
                  </select>
                </div>

                <div style={{ fontSize: '11.5px', color: '#688070', fontWeight: 600 }}>
                  Showing {filteredFaculty.length} of {facultyVehicles.length} vehicles
                </div>
              </div>

              {/* DATA TABLE */}
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>S.No</th>
                      <th>Reg. Number</th>
                      <th>Faculty & Dept</th>
                      <th>Category</th>
                      <th>Company & Model</th>
                      <th>Engine Spec</th>
                      <th>Fuel</th>
                      <th>Age</th>
                      <th>Daily Commute</th>
                      <th>Mileage</th>
                      <th>Daily CO₂</th>
                      <th>Status</th>
                      <th>Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedFaculty.map((item) => (
                      <tr key={item.id}>
                        <td>{item.s_no}</td>
                        <td>
                          <span className="reg-badge">{item.vehicle_number}</span>
                        </td>
                        <td>
                          <div>
                            <strong style={{ fontSize: '12px' }}>{item.faculty_name}</strong>
                            <div style={{ fontSize: '10.5px', color: '#6d8274' }}>
                              {item.designation} · {item.department}
                            </div>
                          </div>
                        </td>
                        <td>
                          <span className={`badge ${item.vehicle_category === '4-Wheeler' ? 'badge-4w' : 'badge-2w'}`}>
                            {item.vehicle_category === '4-Wheeler' ? <Car size={11} /> : <Bike size={11} />}
                            {item.vehicle_category} ({item.sub_category})
                          </span>
                        </td>
                        <td>
                          <b>{item.company}</b> {item.model}
                        </td>
                        <td style={{ fontSize: '11px', color: '#556c5e' }}>{item.engine_model}</td>
                        <td>
                          <span
                            className={`badge ${
                              item.fuel_type === 'Petrol'
                                ? 'badge-petrol'
                                : item.fuel_type === 'Diesel'
                                ? 'badge-diesel'
                                : item.fuel_type === 'CNG'
                                ? 'badge-cng'
                                : 'badge-electric'
                            }`}
                          >
                            {item.fuel_type}
                          </span>
                        </td>
                        <td>{item.vehicle_age} yrs</td>
                        <td>{item.daily_commute_km} km</td>
                        <td>{item.mileage_kmpl ? `${item.mileage_kmpl} km/L` : '—'}</td>
                        <td>
                          <strong style={{ color: '#1f7a48' }}>{item.co2_emission_daily_kg} kg</strong>
                          <div style={{ fontSize: '9.5px', color: '#889e8f' }}>{item.co2_emission_per_km} kg/km</div>
                        </td>
                        <td>
                          <span className="badge badge-2w" style={{ fontSize: '9px' }}>
                            {item.data_status}
                          </span>
                        </td>
                        <td>
                          <button className="text-action" onClick={() => handleOpenEditFaculty(item)}>Edit</button>
                          <button className="text-action danger-text" onClick={() => handleDeleteFaculty(item)}>Delete</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* PAGINATION */}
              <div className="pagination">
                <div>
                  Page {facultyPageNum} of {totalFacultyPages}
                </div>
                <div className="pagination-controls">
                  <button
                    className="page-btn"
                    disabled={facultyPageNum <= 1}
                    onClick={() => setFacultyPageNum((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </button>
                  {Array.from({ length: Math.min(5, totalFacultyPages) }, (_, i) => {
                    const pageNo = i + 1;
                    return (
                      <button
                        key={pageNo}
                        className={`page-btn ${facultyPageNum === pageNo ? 'active' : ''}`}
                        onClick={() => setFacultyPageNum(pageNo)}
                      >
                        {pageNo}
                      </button>
                    );
                  })}
                  <button
                    className="page-btn"
                    disabled={facultyPageNum >= totalFacultyPages}
                    onClick={() => setFacultyPageNum((p) => Math.min(totalFacultyPages, p + 1))}
                  >
                    Next
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 3. GENERATORS DATA & GRAPHS BLOCK                              */}
        {/* ============================================================== */}
        {page === 'Generators' && (
          <div>
            {/* GENERATOR HEADER CARD */}
            <div className="generator-header-card">
              <div className="generator-header-info">
                <h3>
                  <Zap size={22} color="#f39c12" />
                  Aditya University Campus Power Generators
                </h3>
                <p>
                  The campus operates 3 high-capacity diesel generators to guarantee uninterrupted power supply across engineering laboratories, academic halls, and student residences. Diesel consumption rates vary according to load and capacity.
                </p>
              </div>

              <div className="generator-badge-box">
                <span>TOTAL STANDBY CAPACITY</span>
                <b>1,650 kVA</b>
              </div>
            </div>

            {/* THREE GENERATOR CARDS (MATCHING IMAGE 2 DATA) */}
            <div className="generator-cards-grid">
              {generators.map((gen, idx) => (
                <div key={gen.id} className={`gen-card gen-${gen.capacity_kva}`}>
                  <div className="gen-card-accent" />
                  <div className="gen-card-head">
                    <div className="gen-kva-pill">{gen.capacity_kva} kVA</div>
                    <span className="gen-share-pill">{gen.consumption_share_percent}% Share</span>
                  </div>

                  <div className="gen-card-title">{gen.name}</div>
                  <div className="gen-card-loc">
                    <Building2 size={13} /> {gen.location}
                  </div>

                  <div className="gen-metrics-list">
                    <div className="gen-metric-row">
                      <span>Fuel Type</span>
                      <b>{gen.fuel_type}</b>
                    </div>
                    <div className="gen-metric-row">
                      <span>Consumption Range</span>
                      <b style={{ color: '#1f7acb' }}>{gen.consumption_min_lh}–{gen.consumption_max_lh} litres/hour</b>
                    </div>
                    <div className="gen-metric-row">
                      <span>Midpoint Estimate</span>
                      <b style={{ color: '#155734', fontSize: '13px' }}>{gen.midpoint_lh} L/h</b>
                    </div>
                    <div className="gen-metric-row">
                      <span>Hourly CO₂ (at 2.68 kg/L)</span>
                      <b style={{ color: '#c0392b' }}>{gen.co2_emission_midpoint_kg_per_h} kg CO₂/h</b>
                    </div>
                    <div className="gen-metric-row">
                      <span>Manufacturer</span>
                      <b>{gen.make}</b>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* TWO GRAPHS MATCHING IMAGE 1 EXACTLY */}
            <div className="chart-grid two-col">
              {/* Graph 1: Diesel Consumption vs Generator Capacity (Midpoint Estimates) */}
              <div className="panel">
                <div className="panel-title">
                  <div>
                    <h3>Approximate Diesel Consumption vs Generator Capacity</h3>
                    <p>(Midpoint Estimates: 400 kVA: 70 L/h, 500 kVA: 90 L/h, 750 kVA: 110 L/h)</p>
                  </div>
                </div>

                <div className="chart-area tall">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={genBarData} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                      <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} label={{ value: 'Generator Capacity', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 10 }} />
                      <YAxis stroke="#5c6b63" domain={[0, 140]} label={{ value: 'Diesel Consumption (litres/hour)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 11 }} />
                      <Tooltip
                        formatter={(val: any) => [`${val} litres/hour`, 'Midpoint Diesel Consumption']}
                      />
                      <Bar dataKey="consumption" radius={[6, 6, 0, 0]}>
                        {genBarData.map((entry, index) => (
                          <Cell key={`genbar-${index}`} fill={entry.fill} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
                <div style={{ textAlign: 'center', fontSize: '11px', color: '#688070', marginTop: '10px' }}>
                  <b>Note:</b> Actual diesel consumption varies with electrical load and operating conditions.
                </div>
              </div>

              {/* Graph 2: Share of Total Estimated Diesel Consumption */}
              <div className="panel">
                <div className="panel-title">
                  <div>
                    <h3>Share of Total Estimated Diesel Consumption</h3>
                    <p>(Based on Midpoint Estimates · Total Midpoint = 270 L/h)</p>
                  </div>
                </div>

                <div className="donut-area" style={{ height: '260px' }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={genPieData}
                        dataKey="value"
                        innerRadius={50}
                        outerRadius={95}
                        paddingAngle={3}
                        label={({ name, percent }) => name ? `${String(name).split(' ')[0]} kVA: ${((percent || 0) * 100).toFixed(1)}%` : ''}
                      >
                        {genPieData.map((entry, index) => (
                          <Cell key={`genpie-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip formatter={(val: any) => [`${val}%`, 'Share of Total Consumption']} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="legend-list" style={{ justifyContent: 'center', marginTop: '16px' }}>
                  {genPieData.map((entry) => (
                    <span key={entry.name}>
                      <i style={{ background: entry.color }} /> {entry.name}: <b>{entry.value}%</b>
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* INTERACTIVE DIESEL & EMISSIONS SIMULATOR */}
            <div className="calc-card">
              <div className="calc-title">
                <Fuel size={18} />
                Campus Power Diesel & Emissions Scenario Simulator
              </div>
              <div className="calc-subtitle">
                Adjust annual operating hours (e.g. grid power outage frequency) to model fuel consumption and greenhouse gas footprint.
              </div>

              <div className="calc-slider-wrap">
                <span style={{ fontSize: '12px', fontWeight: 600 }}>Operational Hours:</span>
                <input
                  type="range"
                  min="20"
                  max="400"
                  step="10"
                  className="calc-slider"
                  value={genSimHours}
                  onChange={(e) => setGenSimHours(Number(e.target.value))}
                />
                <div className="calc-hours-badge">{genSimHours} Hours / Year</div>
              </div>

              <div className="calc-results-grid">
                <div className="calc-result-box">
                  <small>Combined Midpoint Consumption</small>
                  <strong>{totalGenMidpointLh * genSimHours} Litres</strong>
                  <div style={{ fontSize: '10.5px', color: '#748b7b', marginTop: '4px' }}>
                    Rate: {totalGenMidpointLh} L/hr across all 3 units
                  </div>
                </div>

                <div className="calc-result-box">
                  <small>Total Calculated CO₂ Footprint</small>
                  <strong>{(((totalGenMidpointLh * genSimHours) * 2.68) / 1000).toFixed(2)} Tonnes CO₂e</strong>
                  <div style={{ fontSize: '10.5px', color: '#748b7b', marginTop: '4px' }}>
                    IPCC Emission Factor: 2.68 kg CO₂/L Diesel
                  </div>
                </div>

                <div className="calc-result-box">
                  <small>Hourly Peak CO₂ Output</small>
                  <strong>{totalGenHourlyCO2.toFixed(1)} kg CO₂/hr</strong>
                  <div style={{ fontSize: '10.5px', color: '#748b7b', marginTop: '4px' }}>
                    750 kVA contributes {((294.8 / totalGenHourlyCO2) * 100).toFixed(1)}% of emissions
                  </div>
                </div>
              </div>
            </div>

            {/* REFERENCE SLIDES EMBEDDED MODAL/TOGGLE */}
            {showGenReferenceSlides && (
              <div className="panel" style={{ marginTop: '24px' }}>
                <div className="panel-title">
                  <div>
                    <h3>Institutional Reference Slides (Aditya University Audit)</h3>
                    <p>Archival documentation as supplied from university energy audit presentations</p>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px', marginTop: '16px' }}>
                  <div style={{ border: '1px solid #d5e6db', borderRadius: '12px', overflow: 'hidden' }}>
                    <div style={{ padding: '10px 14px', background: '#eaf4ee', fontWeight: 700, fontSize: '12px' }}>
                      Slide 1: Diesel Consumption vs Capacity & Share Charts
                    </div>
                    <img src="/generator-diesel-charts.png" alt="Generator Diesel Charts" style={{ width: '100%', display: 'block' }} />
                  </div>

                  <div style={{ border: '1px solid #d5e6db', borderRadius: '12px', overflow: 'hidden' }}>
                    <div style={{ padding: '10px 14px', background: '#eaf4ee', fontWeight: 700, fontSize: '12px' }}>
                      Slide 2: Aditya University Generators: 3 Table Specification
                    </div>
                    <img src="/aditya-generator-specs.png" alt="Aditya University Generator Specs" style={{ width: '100%', display: 'block' }} />
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* 4. BUS DATA BLOCK (PRESERVED & ENHANCED)                       */}
        {/* ============================================================== */}
        {page === 'Bus Data' && (
          <div className="panel">
            <div className="table-tools">
              <div className="searchbox">
                <Search size={16} />
                <input
                  value={busQuery}
                  onChange={(e) => setBusQuery(e.target.value)}
                  placeholder="Search bus plate, model, engine…"
                />
              </div>
              <div style={{ fontSize: '11.5px', color: '#688070', fontWeight: 600 }}>
                {filteredBuses.length} of {buses.length} buses registered
              </div>
            </div>

            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Registration</th>
                    <th>Vehicle Type</th>
                    <th>Engine Model</th>
                    <th>Vehicle Age</th>
                    <th>Fuel Consumption</th>
                    <th>CO₂ Emission</th>
                    <th>Data Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredBuses.slice(0, 50).map((bus, idx) => (
                    <tr key={`${bus.id}-${idx}`}>
                      <td>
                        <span className="reg-badge">{bus.vehicle_number || '—'}</span>
                      </td>
                      <td>{bus.vehicle_type || '—'}</td>
                      <td>{bus.engine_model || '—'}</td>
                      <td>{bus.vehicle_age != null ? `${bus.vehicle_age} yrs` : '—'}</td>
                      <td>{bus.fuel_consumption ?? '—'}</td>
                      <td>
                        <strong style={{ color: '#1f7a48' }}>{bus.co2_emission ?? '—'}</strong>
                      </td>
                      <td>
                        <span className="badge badge-2w" style={{ fontSize: '9px' }}>
                          {bus.data_status || 'verified'}
                        </span>
                      </td>
                      <td>
                        <button className="text-action" onClick={() => handleOpenEditBus(bus)}>Edit</button>
                        <button className="text-action danger-text" onClick={() => handleDeleteBus(bus)}>Delete</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredBuses.length > 50 && (
              <div style={{ textAlign: 'center', padding: '14px', fontSize: '12px', color: '#668070' }}>
                Showing first 50 records. Use search above or Export CSV to inspect full 240 bus fleet.
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* 5. ANALYTICS PAGE (ALL REQUIRED CHARTS)                        */}
        {/* ============================================================== */}
        {page === 'Analytics' && (
          <div>
            {/* SUB-TABS FOR ANALYTICS */}
            <div className="analytics-tab-row">
              <button
                className={`analytics-tab ${analyticsSection === 'faculty' ? 'active' : ''}`}
                onClick={() => setAnalyticsSection('faculty')}
              >
                <Car size={15} style={{ display: 'inline', marginRight: '6px' }} />
                Faculty Vehicles Analytics
              </button>
              <button
                className={`analytics-tab ${analyticsSection === 'generators' ? 'active' : ''}`}
                onClick={() => setAnalyticsSection('generators')}
              >
                <Zap size={15} style={{ display: 'inline', marginRight: '6px' }} />
                Generators Diesel Analytics
              </button>
              <button
                className={`analytics-tab ${analyticsSection === 'buses' ? 'active' : ''}`}
                onClick={() => setAnalyticsSection('buses')}
              >
                <BusFront size={15} style={{ display: 'inline', marginRight: '6px' }} />
                Bus Fleet Analytics
              </button>
              <button
                className={`analytics-tab ${analyticsSection === 'combined' ? 'active' : ''}`}
                onClick={() => setAnalyticsSection('combined')}
              >
                <LayoutDashboard size={15} style={{ display: 'inline', marginRight: '6px' }} />
                Cross-Sector Comparison
              </button>
            </div>

            {/* A. FACULTY VEHICLES ANALYTICS */}
            {analyticsSection === 'faculty' && (
              <div className="chart-grid two-col">
                {/* 1. 2-Wheelers vs 4-Wheelers Count */}
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>2-Wheelers vs 4-Wheelers Distribution</h3>
                      <p>Volume breakdown between faculty cars (60) and two-wheelers (155)</p>
                    </div>
                  </div>
                  <div className="donut-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={facultyCategorySplit} dataKey="value" innerRadius={45} outerRadius={75} paddingAngle={4}>
                          {facultyCategorySplit.map((entry, idx) => (
                            <Cell key={`split-${idx}`} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="donut-center">
                      <b>215</b>
                      <small>Total Fleet</small>
                    </div>
                  </div>
                  <div className="legend-list" style={{ justifyContent: 'center' }}>
                    {facultyCategorySplit.map((item) => (
                      <span key={item.name}>
                        <i style={{ background: item.color }} /> {item.name}: <b>{item.value}</b>
                      </span>
                    ))}
                  </div>
                </div>

                {/* 2. Vehicles Count by Company */}
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Vehicles by Company / Brand</h3>
                      <p>How many vehicles are owned by faculty per manufacturer</p>
                    </div>
                  </div>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={facultyCompanyData.slice(0, 8)} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={10} angle={-25} textAnchor="end" height={45} label={{ value: 'Company / Brand', position: 'insideBottom', offset: -28, fill: '#5c6b63', fontSize: 10 }} />
                        <YAxis stroke="#5c6b63" fontSize={11} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Vehicle Count', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="count" radius={[6, 6, 0, 0]} name="Vehicle Count">
                          {renderBarCells(facultyCompanyData.slice(0, 8), 'faculty-company-count')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 3. CO2 Emissions from Faculty Vehicles */}
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Daily CO₂ Emissions by Company (kg CO₂/day)</h3>
                      <p>Aggregate greenhouse gas output from faculty daily commute</p>
                    </div>
                  </div>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={facultyCompanyData.slice(0, 8)} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={10} angle={-25} textAnchor="end" height={45} label={{ value: 'Company / Brand', position: 'insideBottom', offset: -28, fill: '#5c6b63', fontSize: 10 }} />
                        <YAxis stroke="#5c6b63" fontSize={11} label={{ value: 'Daily CO₂ (kg/day)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip formatter={(val: any) => [`${val} kg/day`, 'Total Daily CO₂']} />
                        <Bar dataKey="totalDailyCo2" radius={[6, 6, 0, 0]} name="Daily CO₂ (kg)">
                          {renderBarCells(facultyCompanyData.slice(0, 8), 'faculty-company-co2')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 4. Faculty Vehicle Age Distribution */}
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Faculty Vehicle Age Distribution</h3>
                      <p>Age brackets of personal vehicles used by college faculty</p>
                    </div>
                  </div>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={facultyAgeDistribution} margin={{ top: 10, right: 10, left: 0, bottom: 10 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={11} label={{ value: 'Vehicle Age Bracket', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 10 }} />
                        <YAxis stroke="#5c6b63" fontSize={11} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Vehicle Count', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]} name="Vehicles Count">
                          {renderBarCells(facultyAgeDistribution, 'faculty-age')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 5. Average Age by Company */}
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Average Age of Vehicles by Company</h3>
                      <p>Fleet maturity and replacement cycle indicators across brands</p>
                    </div>
                  </div>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={facultyCompanyData.slice(0, 8)} margin={{ top: 10, right: 10, left: 0, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={10} angle={-25} textAnchor="end" height={45} label={{ value: 'Company / Brand', position: 'insideBottom', offset: -28, fill: '#5c6b63', fontSize: 10 }} />
                        <YAxis stroke="#5c6b63" fontSize={11} label={{ value: 'Years', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip formatter={(val: any) => [`${val} years`, 'Average Age']} />
                        <Bar dataKey="avgAge" radius={[6, 6, 0, 0]} name="Average Age">
                          {renderBarCells(facultyCompanyData.slice(0, 8), 'faculty-company-age')}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                {/* 6. Fuel Type Distribution */}
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Fuel Type Breakdown</h3>
                      <p>Adoption of Petrol, Diesel, CNG, and Electric mobility</p>
                    </div>
                  </div>
                  <div className="donut-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={facultyFuelDistribution} dataKey="value" innerRadius={40} outerRadius={70} paddingAngle={3}>
                          {facultyFuelDistribution.map((_, idx) => (
                            <Cell key={`fuel-${idx}`} fill={PALETTE[idx % PALETTE.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="legend-list" style={{ justifyContent: 'center' }}>
                    {facultyFuelDistribution.map((entry, idx) => (
                      <span key={entry.name}>
                        <i style={{ background: PALETTE[idx % PALETTE.length] }} /> {entry.name}: <b>{entry.value}</b>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* B. GENERATORS ANALYTICS */}
            {analyticsSection === 'generators' && (
              <div className="chart-grid two-col">
                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Diesel Consumption vs Generator Capacity (Midpoint)</h3>
                      <p>400 kVA (70 L/h), 500 kVA (90 L/h), 750 kVA (110 L/h)</p>
                    </div>
                  </div>
                  <div className="chart-area tall">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={genBarData} margin={{ top: 20, right: 20, left: 10, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} label={{ value: 'Generator Capacity', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" domain={[0, 140]} label={{ value: 'Diesel Consumption (L/h)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip formatter={(val: any) => [`${val} litres/hour`, 'Midpoint Consumption']} />
                        <Bar dataKey="consumption" radius={[6, 6, 0, 0]}>
                          {genBarData.map((e, idx) => (
                            <Cell key={`genbar-${idx}`} fill={e.fill} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="panel">
                  <div className="panel-title">
                    <div>
                      <h3>Share of Total Estimated Diesel Consumption</h3>
                      <p>Midpoint consumption proportions (25.9%, 33.3%, 40.7%)</p>
                    </div>
                  </div>
                  <div className="donut-area" style={{ height: '260px' }}>
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={genPieData}
                          dataKey="value"
                          innerRadius={50}
                          outerRadius={95}
                          paddingAngle={3}
                          label={({ name, percent }) => name ? `${String(name).split(' ')[0]} kVA: ${((percent || 0) * 100).toFixed(1)}%` : ''}
                        >
                          {genPieData.map((e, idx) => (
                            <Cell key={`genpie-${idx}`} fill={e.color} />
                          ))}
                        </Pie>
                        <Tooltip formatter={(val: any) => [`${val}%`, 'Consumption Share']} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="legend-list" style={{ justifyContent: 'center' }}>
                    {genPieData.map((entry) => (
                      <span key={entry.name}>
                        <i style={{ background: entry.color }} /> {entry.name}: <b>{entry.value}%</b>
                      </span>
                    ))}
                  </div>
                </div>

                <div className="panel span-2">
                  <div className="panel-title">
                    <div>
                      <h3>Hourly Greenhouse Gas Emissions (kg CO₂/hour)</h3>
                      <p>Standard IPCC factor: 2.68 kg CO₂ per litre of diesel burned</p>
                    </div>
                  </div>
                  <div className="chart-area">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={genBarData} margin={{ top: 15, right: 30, left: 10, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} label={{ value: 'Generator Capacity', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 11 }} />
                        <YAxis stroke="#5c6b63" label={{ value: 'Hourly CO₂ (kg/h)', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip formatter={(val: any) => [`${val} kg CO₂ / hour`, 'Hourly Carbon Output']} />
                        <Bar dataKey="co2Hourly" radius={[6, 6, 0, 0]} name="Hourly CO₂ (kg/h)">
                          {renderBarCells(genBarData, 'generator-analytics-co2', (entry) => entry.fill)}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}

            {/* C. BUSES FLEET ANALYTICS (PRESERVED) */}
            {analyticsSection === 'buses' && (
              <div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginBottom: '16px' }}>
                  {[
                    { id: 'combined', label: 'Vehicle Count, Age & CO₂' },
                    { id: 'vehicle_type_distribution', label: 'Vehicle Type Distribution' },
                    { id: 'vehicle_type_pie', label: 'Vehicle Type Share (Pie)' },
                    { id: 'vehicle_age_histogram', label: 'Vehicle Age Distribution' },
                    { id: 'vehicle_age_pie', label: 'Vehicle Age Share (Pie)' },
                    { id: 'avg_co2_vehicle', label: 'Average CO₂ by Vehicle Type' },
                    { id: 'avg_co2_engine', label: 'Average CO₂ by Engine Model' },
                    { id: 'engine_distribution', label: 'Engine Model Distribution' },
                    { id: 'age_distribution', label: 'Vehicle Age Brackets' },
                  ].map((btn) => (
                    <button
                      key={btn.id}
                      className={`filter-pill ${busChartId === btn.id ? 'active' : ''}`}
                      onClick={() => setBusChartId(btn.id)}
                    >
                      {btn.label}
                    </button>
                  ))}
                </div>

                <div className="panel">
                  {busChartId === 'combined' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Bus Fleet: Vehicle Count, Average Age & CO₂ Emission by Type</h3>
                        </div>
                      </div>
                      <div className="chart-area tall">
                        <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={busVehicleTypeMetrics} margin={{ top: 10, right: 25, left: 10, bottom: 35 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis dataKey="name" stroke="#5c6b63" fontSize={10} angle={-35} textAnchor="end" height={80} label={{ value: 'Vehicle Type', position: 'insideBottom', offset: -28, fill: '#5c6b63', fontSize: 10 }} />
                            <YAxis yAxisId="left" stroke="#1b6fbf" fontSize={11} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Bus Count', angle: -90, position: 'insideLeft', fill: '#1b6fbf', fontSize: 10 }} />
                            <YAxis yAxisId="right" orientation="right" stroke="#2d8a57" fontSize={11} label={{ value: 'Age (years) / CO₂ Index', angle: 90, position: 'insideRight', fill: '#2d8a57', fontSize: 10 }} />
                            <Tooltip />
                            <Legend />
                            <Bar yAxisId="left" dataKey="count" radius={[6, 6, 0, 0]} name="Vehicle Count">
                              {renderBarCells(busVehicleTypeMetrics, 'bus-analytics-count')}
                            </Bar>
                            <Line yAxisId="right" type="monotone" dataKey="avgAge" stroke="#f6a600" strokeWidth={3} dot={{ r: 4 }} name="Average Age (years)" />
                            <Line yAxisId="right" type="monotone" dataKey="co2Emission" stroke="#2e8a5b" strokeWidth={3} strokeDasharray="5 5" dot={{ r: 4 }} name="CO₂ Emission" />
                          </ComposedChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}

                  {busChartId === 'vehicle_type_distribution' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Vehicle Type Distribution</h3>
                          <p>Bus fleet counts by vehicle type</p>
                        </div>
                      </div>
                      <div
                        className="chart-area"
                        style={{ height: Math.max(420, busVehicleTypeMetrics.length * 28) }}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={busVehicleTypeMetrics}
                            layout="vertical"
                            margin={{ top: 15, right: 40, left: 10, bottom: 30 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis
                              type="number"
                              stroke="#5c6b63"
                              fontSize={11}
                              allowDecimals={false}
                              domain={[0, 'auto']}
                              label={{ value: 'Bus Count', position: 'insideBottom', offset: -18, fill: '#5c6b63', fontSize: 10 }}
                            />
                            <YAxis
                              dataKey="name"
                              type="category"
                              width={175}
                              interval={0}
                              stroke="#5c6b63"
                              fontSize={10}
                              label={{ value: 'Vehicle Type', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }}
                            />
                            <Tooltip formatter={(value: any) => [`${value} buses`, 'Number of Records']} />
                            <Bar dataKey="count" radius={[0, 6, 6, 0]} name="Number of Records">
                              {renderBarCells(busVehicleTypeMetrics, 'bus-type-distribution')}
                              <LabelList dataKey="count" position="right" fill="#425148" fontSize={10} />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}

                  {busChartId === 'vehicle_type_pie' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Vehicle Type Distribution</h3>
                          <p>Share of the bus fleet by vehicle model, with counts and percentage of total fleet</p>
                        </div>
                      </div>
                      <div className="bus-type-pie-layout">
                        <div className="bus-type-pie-chart">
                          <svg
                            viewBox="0 0 400 400"
                            role="img"
                            aria-label="Bus fleet vehicle type distribution pie chart"
                            preserveAspectRatio="xMidYMid meet"
                          >
                            {busVehicleTypeMetrics.length === 1 && (
                              <circle cx="200" cy="200" r="175" fill={BUS_TYPE_COLORS[0]}>
                                <title>{busVehicleTypeMetrics[0].name}: {busVehicleTypeMetrics[0].count} buses (100%)</title>
                              </circle>
                            )}
                            {busVehicleTypeMetrics.length > 1 && (() => {
                              const total = busVehicleTypeMetrics.reduce((sum, entry) => sum + entry.count, 0);
                              let previousValue = 0;
                              return busVehicleTypeMetrics.map((entry, index) => {
                                const startAngle = (previousValue / total) * Math.PI * 2 - Math.PI / 2;
                                previousValue += entry.count;
                                const endAngle = (previousValue / total) * Math.PI * 2 - Math.PI / 2;
                                const midAngle = (startAngle + endAngle) / 2;
                                const radius = 175;
                                const startX = 200 + radius * Math.cos(startAngle);
                                const startY = 200 + radius * Math.sin(startAngle);
                                const endX = 200 + radius * Math.cos(endAngle);
                                const endY = 200 + radius * Math.sin(endAngle);
                                const labelRadius = 112;
                                const labelX = 200 + labelRadius * Math.cos(midAngle);
                                const labelY = 200 + labelRadius * Math.sin(midAngle);
                                const percent = (entry.count / total) * 100;
                                return (
                                  <g key={`bus-type-pie-${entry.name}`}>
                                    <path
                                      d={`M 200 200 L ${startX} ${startY} A ${radius} ${radius} 0 ${endAngle - startAngle > Math.PI ? 1 : 0} 1 ${endX} ${endY} Z`}
                                      fill={BUS_TYPE_COLORS[index % BUS_TYPE_COLORS.length]}
                                      stroke="#ffffff"
                                      strokeWidth="1.5"
                                    >
                                      <title>{entry.name}: {entry.count} buses ({percent.toFixed(1)}%)</title>
                                    </path>
                                    {percent >= 2 && (
                                      <text
                                        x={labelX}
                                        y={labelY}
                                        fill="#ffffff"
                                        stroke="rgba(0, 0, 0, 0.35)"
                                        strokeWidth="2"
                                        paintOrder="stroke"
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        fontSize="11"
                                        fontWeight="700"
                                        pointerEvents="none"
                                      >
                                        {percent.toFixed(1)}%
                                      </text>
                                    )}
                                  </g>
                                );
                              });
                            })()}
                          </svg>
                        </div>
                        <div className="bus-type-pie-legend" aria-label="Vehicle type counts">
                          {busVehicleTypeMetrics.map((entry, index) => (
                            <div className="bus-type-pie-legend-item" key={`bus-type-legend-${entry.name}`}>
                              <i style={{ backgroundColor: BUS_TYPE_COLORS[index % BUS_TYPE_COLORS.length] }} />
                              <span>{entry.name} ({buses.length ? ((entry.count / buses.length) * 100).toFixed(1) : '0.0'}%)</span>
                              <strong>{entry.count}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {busChartId === 'vehicle_age_histogram' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Vehicle Age Distribution</h3>
                          <p>Number of buses at each recorded vehicle age</p>
                        </div>
                      </div>
                      <div className="chart-area extra-tall">
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart
                            data={busVehicleAgeData}
                            margin={{ top: 20, right: 25, left: 20, bottom: 35 }}
                          >
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis
                              dataKey="name"
                              stroke="#5c6b63"
                              fontSize={11}
                              label={{ value: 'Vehicle Age (years)', position: 'insideBottom', offset: -22, fill: '#5c6b63', fontSize: 10 }}
                            />
                            <YAxis
                              stroke="#5c6b63"
                              fontSize={11}
                              allowDecimals={false}
                              domain={[0, 'auto']}
                              label={{ value: 'Bus Count', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }}
                            />
                            <Tooltip formatter={(value: any) => [`${value} buses`, 'Vehicles at this age']} />
                            <Bar dataKey="value" radius={[5, 5, 0, 0]} name="Vehicles">
                              {renderBarCells(busVehicleAgeData, 'bus-age-histogram')}
                              <LabelList dataKey="value" position="top" fill="#425148" fontSize={10} />
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}

                  {busChartId === 'vehicle_age_pie' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Vehicle Age Distribution</h3>
                          <p>Bus counts and percentage of the fleet at each recorded vehicle age</p>
                        </div>
                      </div>
                      <div className="bus-type-pie-layout">
                        <div className="bus-type-pie-chart">
                          <svg
                            viewBox="0 0 400 400"
                            role="img"
                            aria-label="Bus fleet vehicle age distribution pie chart"
                            preserveAspectRatio="xMidYMid meet"
                          >
                            {busVehicleAgePieData.length === 1 && (
                              <circle cx="200" cy="200" r="175" fill={BUS_TYPE_COLORS[0]}>
                                <title>{busVehicleAgePieData[0].age} years: {busVehicleAgePieData[0].value} buses (100%)</title>
                              </circle>
                            )}
                            {busVehicleAgePieData.length > 1 && (() => {
                              const total = busVehicleAgePieData.reduce((sum, entry) => sum + entry.value, 0);
                              let previousValue = 0;
                              return busVehicleAgePieData.map((entry, index) => {
                                const startAngle = (previousValue / total) * Math.PI * 2 - Math.PI / 2;
                                previousValue += entry.value;
                                const endAngle = (previousValue / total) * Math.PI * 2 - Math.PI / 2;
                                const midAngle = (startAngle + endAngle) / 2;
                                const radius = 175;
                                const startX = 200 + radius * Math.cos(startAngle);
                                const startY = 200 + radius * Math.sin(startAngle);
                                const endX = 200 + radius * Math.cos(endAngle);
                                const endY = 200 + radius * Math.sin(endAngle);
                                const percent = (entry.value / total) * 100;
                                const labelX = 200 + 112 * Math.cos(midAngle);
                                const labelY = 200 + 112 * Math.sin(midAngle);
                                return (
                                  <g key={`bus-age-pie-${entry.age}`}>
                                    <path
                                      d={`M 200 200 L ${startX} ${startY} A ${radius} ${radius} 0 ${endAngle - startAngle > Math.PI ? 1 : 0} 1 ${endX} ${endY} Z`}
                                      fill={BUS_TYPE_COLORS[index % BUS_TYPE_COLORS.length]}
                                      stroke="#ffffff"
                                      strokeWidth="1.5"
                                    >
                                      <title>{entry.age} years: {entry.value} buses ({percent.toFixed(1)}%)</title>
                                    </path>
                                    {percent >= 2 && (
                                      <text
                                        x={labelX}
                                        y={labelY}
                                        fill="#ffffff"
                                        stroke="rgba(0, 0, 0, 0.35)"
                                        strokeWidth="2"
                                        paintOrder="stroke"
                                        textAnchor="middle"
                                        dominantBaseline="central"
                                        fontSize="11"
                                        fontWeight="700"
                                        pointerEvents="none"
                                      >
                                        {percent.toFixed(1)}%
                                      </text>
                                    )}
                                  </g>
                                );
                              });
                            })()}
                          </svg>
                        </div>
                        <div className="bus-type-pie-legend" aria-label="Vehicle age counts">
                          {busVehicleAgePieData.map((entry, index) => (
                            <div className="bus-type-pie-legend-item" key={`bus-age-legend-${entry.age}`}>
                              <i style={{ backgroundColor: BUS_TYPE_COLORS[index % BUS_TYPE_COLORS.length] }} />
                              <span>{entry.age} {entry.age === 1 ? 'year' : 'years'} ({buses.length ? ((entry.value / buses.length) * 100).toFixed(1) : '0.0'}%)</span>
                              <strong>{entry.value}</strong>
                            </div>
                          ))}
                        </div>
                      </div>
                    </>
                  )}

                  {busChartId === 'avg_co2_vehicle' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Average CO₂ Emission by Bus Model / Vehicle Type</h3>
                        </div>
                      </div>
                      <div
                        className="chart-area"
                        style={{ height: Math.max(420, busModelCo2Data.length * 44) }}
                      >
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={busModelCo2Data} layout="vertical" margin={{ top: 20, right: 35, bottom: 55, left: 20 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis type="number" stroke="#5c6b63" fontSize={11} domain={[0, 'auto']} label={{ value: 'Average CO₂ Emission', position: 'insideBottom', offset: -24, fill: '#5c6b63', fontSize: 10 }} />
                            <YAxis dataKey="name" type="category" width={165} interval={0} stroke="#5c6b63" fontSize={11} label={{ value: 'Vehicle Model', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                            <Tooltip formatter={(value, _name, item) => [`${Number(value).toFixed(2)} (average) · ${item.payload?.count ?? 0} buses`, 'CO₂ Emission']} />
                            <Bar dataKey="co2Emission" radius={[0, 6, 6, 0]}>
                              {renderBarCells(busModelCo2Data, 'bus-analytics-co2-model')}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}

                  {busChartId === 'avg_co2_engine' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Average CO₂ Emission by Engine Model</h3>
                        </div>
                      </div>
                      <div className="chart-area" style={{ height: 420 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={busEngineSummary} margin={{ top: 15, right: 25, left: 10, bottom: 45 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} tickMargin={8} interval={0} height={35} label={{ value: 'Engine Model', position: 'insideBottom', offset: -25, fill: '#5c6b63', fontSize: 11 }} />
                            <YAxis stroke="#5c6b63" fontSize={11} label={{ value: 'Average CO₂ Emission', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="avgCo2" radius={[6, 6, 0, 0]}>
                              {renderBarCells(busEngineSummary, 'bus-analytics-co2-engine')}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}

                  {busChartId === 'engine_distribution' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Bus Fleet Engine Model Distribution</h3>
                        </div>
                      </div>
                      <div className="chart-area" style={{ height: 420 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={busEngineSummary} margin={{ top: 15, right: 25, left: 10, bottom: 45 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} tickMargin={8} interval={0} height={35} label={{ value: 'Engine Model', position: 'insideBottom', offset: -25, fill: '#5c6b63', fontSize: 11 }} />
                            <YAxis stroke="#5c6b63" fontSize={11} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Bus Count', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                              {renderBarCells(busEngineSummary, 'bus-analytics-engine-count')}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}

                  {busChartId === 'age_distribution' && (
                    <>
                      <div className="panel-title">
                        <div>
                          <h3>Bus Fleet Age Distribution</h3>
                        </div>
                      </div>
                      <div className="chart-area" style={{ height: 420 }}>
                        <ResponsiveContainer width="100%" height="100%">
                          <BarChart data={busAgeData} margin={{ top: 15, right: 25, left: 10, bottom: 55 }}>
                            <CartesianGrid strokeDasharray="3 3" stroke="#eaeaea" />
                            <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} height={35} tickMargin={8} interval={0} label={{ value: 'Vehicle Age Bracket (years)', position: 'insideBottom', offset: -30, fill: '#5c6b63', fontSize: 11 }} />
                            <YAxis stroke="#5c6b63" fontSize={11} allowDecimals={false} domain={[0, 'auto']} label={{ value: 'Bus Count', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                            <Tooltip />
                            <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                              {renderBarCells(busAgeData, 'bus-analytics-age-bracket')}
                            </Bar>
                          </BarChart>
                        </ResponsiveContainer>
                      </div>
                    </>
                  )}
                </div>
              </div>
            )}

            {/* D. CROSS-SECTOR CAMPUS COMPARISON */}
            {analyticsSection === 'combined' && (
              <div className="chart-grid two-col">
                <div className="panel span-2">
                  <div className="panel-title">
                    <div>
                      <h3>Integrated Campus Carbon Profile: Mobility & Power Generation</h3>
                      <p>Estimated annual metric tonnes of CO₂ equivalent across monitored sources</p>
                    </div>
                  </div>
                  <div className="chart-area tall">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={campusSectorComparison} margin={{ top: 20, right: 30, left: 10, bottom: 20 }}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#eef3ee" />
                        <XAxis dataKey="name" stroke="#5c6b63" fontSize={12} label={{ value: 'Campus Sector', position: 'insideBottom', offset: -8, fill: '#5c6b63', fontSize: 10 }} />
                        <YAxis stroke="#5c6b63" label={{ value: 'Tonnes CO₂e / Year', angle: -90, position: 'insideLeft', fill: '#5c6b63', fontSize: 10 }} />
                        <Tooltip formatter={(val: any) => [`${val} Tonnes CO₂e / Year`, 'Estimated Footprint']} />
                        <Bar dataKey="annualCo2EstTonnes" radius={[6, 6, 0, 0]}>
                          {campusSectorComparison.map((_, idx) => (
                            <Cell key={`comb-${idx}`} fill={['#1f7a48', '#1f7acb', '#2ec4b6', '#f39c12'][idx % 4]} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ============================================================== */}
        {/* 6. PROJECT STAGES PAGE (4 DEFINED STAGES AS REQUESTED)         */}
        {/* ============================================================== */}
        {page === 'Project Stages' && (
          <div>
            {/* OVERALL ROADMAP PROGRESS */}
            <div className="stages-overview-bar">
              <div className="stages-overview-head">
                <div>
                  <h3>Campus GHG Decarbonization Roadmap: 4 Stages</h3>
                  <p className="muted" style={{ fontSize: '13px' }}>
                    Project tracking across institutional transportation, faculty commuting, diesel power generation, and future electronics.
                  </p>
                </div>
                <span className="stage-status-badge completed">
                  <CheckCircle2 size={16} /> 75% Completed (Stages 1, 2, 3 Active)
                </span>
              </div>
              <div className="stages-progress-track">
                <div className="stages-progress-fill" style={{ width: '75%' }} />
              </div>
            </div>

            {/* 4 STAGE CARDS */}
            <div className="stages-cards-grid">
              {/* STAGE 1: BUSES */}
              <div className="stage-card-modern is-completed">
                <div className="stage-card-top">
                  <div className="stage-num-badge">01</div>
                  <span className="stage-status-badge completed">
                    <CheckCircle2 size={14} /> Completed
                  </span>
                </div>
                <h4>Stage 1: College Buses & Transport Fleet</h4>
                <div className="stage-subtitle">Institutional Commute Fleet Monitoring</div>
                <p className="stage-desc">
                  Full registration and greenhouse gas assessment of 240 college passenger buses. Engine models, vehicle age brackets, fuel consumption values, and spreadsheet-reported CO₂ values have been systematically catalogued and analyzed.
                </p>
                <div className="stage-metrics-row">
                  <div className="stage-metric-col">
                    <small>Fleet Size</small>
                    <strong>240 Buses</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Dataset Coverage</small>
                    <strong>100% Audited</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Average Age</small>
                    <strong>{avgBusAge.toFixed(1)} Years</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Database Status</small>
                    <strong style={{ color: '#1f7a48' }}>Active & Exportable</strong>
                  </div>
                </div>
              </div>

              {/* STAGE 2: FACULTY VEHICLES */}
              <div className="stage-card-modern is-completed">
                <div className="stage-card-top">
                  <div className="stage-num-badge">02</div>
                  <span className="stage-status-badge completed">
                    <CheckCircle2 size={14} /> Completed
                  </span>
                </div>
                <h4>Stage 2: Faculty Personal Vehicles (Cars & Bikes)</h4>
                <div className="stage-subtitle">Faculty Commuting Carbon Footprint</div>
                <p className="stage-desc">
                  Detailed survey of 215 faculty vehicles comprising 60 four-wheelers (cars across Maruti, Hyundai, Tata, Honda, Toyota, Mahindra) and 155 two-wheelers (motorcycles & scooters across Hero, Honda, TVS, Bajaj, Royal Enfield). Analyzed by make, engine specification, vintage, daily commute distance, and CO₂ emissions.
                </p>
                <div className="stage-metrics-row">
                  <div className="stage-metric-col">
                    <small>Cars (4-Wheelers)</small>
                    <strong>60 Vehicles</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Bikes/Scooters (2W)</small>
                    <strong>155 Vehicles</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Est. Daily CO₂</small>
                    <strong>{totalFacultyDailyCO2.toFixed(1)} kg / day</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>CSV Data Block</small>
                    <strong style={{ color: '#1f7a48' }}>Created & Verified</strong>
                  </div>
                </div>
              </div>

              {/* STAGE 3: GENERATORS */}
              <div className="stage-card-modern is-completed">
                <div className="stage-card-top">
                  <div className="stage-num-badge">03</div>
                  <span className="stage-status-badge completed">
                    <CheckCircle2 size={14} /> Completed
                  </span>
                </div>
                <h4>Stage 3: Power Generators (Diesel Backup Systems)</h4>
                <div className="stage-subtitle">Stationary Combustion & Diesel Fuel Audit</div>
                <p className="stage-desc">
                  Benchmark analysis of Aditya University's 3 primary diesel generators (400 kVA, 500 kVA, and 750 kVA). Fuel consumption ranges (60–80, 80–100, 100–120 L/h), midpoint estimates (70, 90, 110 L/h), consumption shares, and hourly carbon output calibrated using IPCC standard diesel emission factors (2.68 kg CO₂/L).
                </p>
                <div className="stage-metrics-row">
                  <div className="stage-metric-col">
                    <small>Active Generators</small>
                    <strong>3 Industrial Units</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Total Capacity</small>
                    <strong>1,650 kVA</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Combined Midpoint</small>
                    <strong>270 Litres / Hour</strong>
                  </div>
                  <div className="stage-metric-col">
                    <small>Hourly Carbon Impact</small>
                    <strong style={{ color: '#c0392b' }}>723.6 kg CO₂ / hr</strong>
                  </div>
                </div>
              </div>

              {/* STAGE 4: ELECTRONIC DEVICES */}
              <div className="stage-card-modern is-pending">
                <div className="stage-card-top">
                  <div className="stage-num-badge">04</div>
                  <span className="stage-status-badge pending">
                    <Clock size={14} /> Pending Data Collection
                  </span>
                </div>
                <h4>Stage 4: Campus Electronic Devices & IT Infrastructure</h4>
                <div className="stage-subtitle">Electricity Consumption & Plug-Load Emissions</div>
                <p className="stage-desc">
                  This phase covers electricity consumption from academic computing laboratories, data center server racks, digital smart-boards, audio-visual systems, and administrative IT hardware.
                </p>
                <div className="stage-pending-note">
                  <strong>Notice: Data collection scheduled for future audit phase.</strong><br />
                  As per project planning instructions, detailed electrical sub-metering data is currently pending and will be integrated once smart power meters and lab audit logs are recorded.
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 7. GAS MEASUREMENTS PAGE                                       */}
        {/* ============================================================== */}
        {page === 'Gas Measurements' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '24px' }}>
            {/* Live Environmental & GHG Telemetry Widgets */}
            <GHGLiveWidgets />

            {/* Protocols and Instrumentation Verification Panel */}
            <div className="panel">
              <div className="panel-title">
                <div>
                  <h3>Gas Measurements & Sensor Verification Protocols</h3>
                  <p>Distinction between emission factor modeling and continuous exhaust gas measurement</p>
                </div>
              </div>

              <div style={{ lineHeight: 1.8, fontSize: '13px', color: '#3d5245', marginTop: '16px' }}>
                <p>
                  In standard greenhouse gas reporting (such as GHG Protocol Scope 1 and Scope 2), activity data (litres of diesel consumed, vehicle commute kilometres) is multiplied by standard IPCC / ARAI emission factors.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px', margin: '20px 0' }}>
                  <div style={{ background: '#f6faf7', padding: '16px', borderRadius: '12px', border: '1px solid #dceadc' }}>
                    <b style={{ color: '#175638' }}>1. NDIR CO₂ Sensors</b>
                    <p style={{ fontSize: '12px', color: '#688070', marginTop: '6px' }}>
                      Non-Dispersive Infrared optical sensors placed at exhaust sampling probes to record continuous real-time CO₂ concentrations (ppm).
                    </p>
                  </div>
                  <div style={{ background: '#f6faf7', padding: '16px', borderRadius: '12px', border: '1px solid #dceadc' }}>
                    <b style={{ color: '#175638' }}>2. Flue Gas Analyzers</b>
                    <p style={{ fontSize: '12px', color: '#688070', marginTop: '6px' }}>
                      Electrochemical multi-gas detectors evaluating carbon monoxide (CO), nitrogen oxides (NOx), and exhaust oxygen levels for generator efficiency tuning.
                    </p>
                  </div>
                  <div style={{ background: '#f6faf7', padding: '16px', borderRadius: '12px', border: '1px solid #dceadc' }}>
                    <b style={{ color: '#175638' }}>3. Laser Particle Counters</b>
                    <p style={{ fontSize: '12px', color: '#688070', marginTop: '6px' }}>
                      Monitoring PM2.5 and PM10 particulate matter in campus ambient zones adjacent to transit parking and generator substations.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* 8. REPORTS PAGE                                                */}
        {/* ============================================================== */}
        {page === 'Reports' && (
          <div className="panel">
            <div className="panel-title">
              <div>
                <h3>Project Downloadable Reports & Audit Exports</h3>
                <p>Generate CSV datasets and comprehensive summaries for institutional accreditation and sustainability audits</p>
              </div>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '20px' }}>
              {/* Report 1: Faculty Vehicles */}
              <div className="report-item">
                <div>
                  <strong style={{ fontSize: '15px' }}>Faculty Personal Vehicles Audit Report (CSV)</strong>
                  <small style={{ fontSize: '12px', color: '#6d8274', display: 'block', marginTop: '4px' }}>
                    Download complete dataset of 215 faculty vehicles (60 4-wheelers & 155 2-wheelers) with make, model, engine spec, vintage, mileage, and estimated carbon emissions.
                  </small>
                </div>
                <button className="btn btn-primary" onClick={() => downloadCsvFile('faculty')}>
                  <Download size={16} /> Download CSV
                </button>
              </div>

              {/* Report 2: Generators */}
              <div className="report-item">
                <div>
                  <strong style={{ fontSize: '15px' }}>Power Generators Fuel & Emissions Report (CSV)</strong>
                  <small style={{ fontSize: '12px', color: '#6d8274', display: 'block', marginTop: '4px' }}>
                    Specifications, midpoint fuel consumption benchmarks (400 kVA: 70 L/h, 500 kVA: 90 L/h, 750 kVA: 110 L/h), and hourly greenhouse gas emissions.
                  </small>
                </div>
                <button className="btn btn-primary" onClick={() => downloadCsvFile('generators')}>
                  <Download size={16} /> Download CSV
                </button>
              </div>

              {/* Report 3: Buses */}
              <div className="report-item">
                <div>
                  <strong style={{ fontSize: '15px' }}>Institutional Bus Fleet Register (CSV)</strong>
                  <small style={{ fontSize: '12px', color: '#6d8274', display: 'block', marginTop: '4px' }}>
                    Official spreadsheet register of 240 college transit buses with registration, engine models, vehicle age, and CO₂ metrics.
                  </small>
                </div>
                <button className="btn btn-primary" onClick={() => downloadCsvFile('buses')}>
                  <Download size={16} /> Download CSV
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* ADITYA UNIVERSITY EMISSION REDUCTION & EARTH SAVING SLOGANS   */}
        {/* ============================================================== */}
        <section className="aditya-slogans-section">
          <div className="slogans-header-box">
            <div className="slogans-header-copy">
              <h3>
                <Leaf size={22} color="#a3dfbf" />
                Aditya University Climate Action Pledge & Green Campus Vision
              </h3>
              <p>
                Guided by UN Sustainable Development Goal 13, Aditya University empowers students and faculty to reduce greenhouse gas emissions, optimize energy, and protect Mother Earth through data-driven AI innovation.
              </p>
            </div>
            <div className="slogans-header-badge">
              <b>Aditya University</b>
              <small>Surampalem · Dept of AI & ML</small>
            </div>
          </div>

          <div className="slogan-cards-grid">
            <div className="slogan-card">
              <div className="slogan-card-top">
                <div className="slogan-card-icon"><Leaf size={20} /></div>
                <h4>"Every Gram of Carbon Counts"</h4>
              </div>
              <p>Aditya University is committed to continuous carbon monitoring and targeted emissions reduction across institutional fleets and campus facilities.</p>
              <span className="slogan-card-tag"><Sparkles size={13} /> Aditya Green Audit Commitment</span>
            </div>

            <div className="slogan-card">
              <div className="slogan-card-top">
                <div className="slogan-card-icon"><Bike size={20} /></div>
                <h4>"Pedal, Pool, Preserve"</h4>
              </div>
              <p>Encouraging green faculty commuting, carpooling, and electric mobility adoption to reduce campus traffic emissions and save Earth one cleaner kilometre at a time.</p>
              <span className="slogan-card-tag"><Sparkles size={13} /> Sustainable Mobility Drive</span>
            </div>

            <div className="slogan-card">
              <div className="slogan-card-top">
                <div className="slogan-card-icon"><Wind size={20} /></div>
                <h4>"Clean Power, Pure Air"</h4>
              </div>
              <p>Optimizing backup diesel power generation and transitioning toward solar energy integration to eliminate unnecessary fuel burn and protect our air quality.</p>
              <span className="slogan-card-tag"><Sparkles size={13} /> Clean Energy Initiative</span>
            </div>

            <div className="slogan-card">
              <div className="slogan-card-top">
                <div className="slogan-card-icon"><Globe size={20} /></div>
                <h4>"Zero-Emission Dreams, Real-Time Action"</h4>
              </div>
              <p>Department of AI & Machine Learning harnesses intelligent analytics and sensor data to pioneer smart educational decarbonization aligned with SDG 13.</p>
              <span className="slogan-card-tag"><Sparkles size={13} /> AI & ML Green Campus Project</span>
            </div>

            <div className="slogan-card">
              <div className="slogan-card-top">
                <div className="slogan-card-icon"><ShieldCheck size={20} /></div>
                <h4>"Conserve Today, Breathe Tomorrow"</h4>
              </div>
              <p>Protecting the regional ecology of Surampalem and Andhra Pradesh through conscious energy conservation, waste reduction, and environmental stewardship.</p>
              <span className="slogan-card-tag"><Sparkles size={13} /> Ecological Preservation Pledge</span>
            </div>

            <div className="slogan-card">
              <div className="slogan-card-top">
                <div className="slogan-card-icon"><Zap size={20} /></div>
                <h4>"Measure to Mitigate, Lead to Inspire"</h4>
              </div>
              <p>Transforming campus greenhouse gas audits into actionable decarbonization benchmarks that inspire higher education institutions nationwide.</p>
              <span className="slogan-card-tag"><Sparkles size={13} /> Higher Education Sustainability</span>
            </div>
          </div>

          {/* Live Animated Ticker Ribbon */}
          <div className="slogan-ticker-wrap">
            <div className="slogan-ticker-label">CAMPUS MOTTO</div>
            <div className="slogan-ticker-track-container">
              <div className="slogan-ticker-track">
                <span>🌱 "Every Gram of Carbon Counts — Aditya University for a Greener Tomorrow"</span>
                <span>🚲 "Pedal, Pool, Preserve — Cutting Campus Commute Emissions"</span>
                <span>⚡ "Clean Power, Pure Air — Optimizing Backup Energy to Save Our Earth"</span>
                <span>🌍 "Zero-Emission Dreams, Real-Time Campus Action — Aditya University Department of AI & ML"</span>
                <span>🌳 "Conserve Today, Breathe Tomorrow — Protecting Our Planet"</span>
                <span>🔬 "Measure to Mitigate, Lead to Inspire — Institutional Climate Leadership"</span>
                <span>🌱 "Every Gram of Carbon Counts — Aditya University for a Greener Tomorrow"</span>
                <span>🚲 "Pedal, Pool, Preserve — Cutting Campus Commute Emissions"</span>
              </div>
            </div>
          </div>
        </section>

        {/* FOOTER */}
        <footer>
          <span>SDG 13 · Climate Action · Aditya University Department of AI & ML</span>
          <span>Scope 1 & 2 Emissions Monitoring System · Version 2.0</span>
        </footer>
      </main>

      <EcoBot sector={page} />

      {/* ============================================================== */}
      {/* MODAL: ADD / EDIT FACULTY VEHICLE                             */}
      {/* ============================================================== */}
      {showFacultyModal && (
        <div className="modal-backdrop" onClick={() => setShowFacultyModal(false)}>
          <form className="modal" onSubmit={handleSaveFaculty} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>{editingFaculty ? 'Edit Faculty Vehicle' : 'Add Faculty Vehicle'}</h3>
                <p>Register personal commuting vehicle for campus greenhouse gas monitoring.</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowFacultyModal(false)}>×</button>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Vehicle Number (Plate)</label>
                <input
                  required
                  value={facultyForm.vehicle_number}
                  onChange={(e) => setFacultyForm({ ...facultyForm, vehicle_number: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Faculty Owner Name</label>
                <input
                  required
                  value={facultyForm.faculty_name}
                  onChange={(e) => setFacultyForm({ ...facultyForm, faculty_name: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Academic Department</label>
                <input
                  required
                  value={facultyForm.department}
                  onChange={(e) => setFacultyForm({ ...facultyForm, department: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Designation</label>
                <input
                  value={facultyForm.designation}
                  onChange={(e) => setFacultyForm({ ...facultyForm, designation: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Vehicle Category</label>
                <select
                  value={facultyForm.vehicle_category}
                  onChange={(e) => {
                    const cat = e.target.value as '4-Wheeler' | '2-Wheeler';
                    setFacultyForm({
                      ...facultyForm,
                      vehicle_category: cat,
                      sub_category: cat === '4-Wheeler' ? 'Car' : 'Bike',
                      co2_emission_per_km: cat === '4-Wheeler' ? 0.13 : 0.045,
                    });
                  }}
                >
                  <option value="4-Wheeler">4-Wheeler (Car)</option>
                  <option value="2-Wheeler">2-Wheeler (Bike / Scooter)</option>
                </select>
              </div>

              <div className="form-field">
                <label>Sub-Category</label>
                <select
                  value={facultyForm.sub_category}
                  onChange={(e) => setFacultyForm({ ...facultyForm, sub_category: e.target.value as any })}
                >
                  {facultyForm.vehicle_category === '4-Wheeler' ? (
                    <option value="Car">Car</option>
                  ) : (
                    <>
                      <option value="Bike">Bike</option>
                      <option value="Scooter">Scooter</option>
                      <option value="Electric Scooter">Electric Scooter</option>
                    </>
                  )}
                </select>
              </div>

              <div className="form-field">
                <label>Company / Make</label>
                <input
                  required
                  value={facultyForm.company}
                  onChange={(e) => setFacultyForm({ ...facultyForm, company: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Model Name</label>
                <input
                  required
                  value={facultyForm.model}
                  onChange={(e) => setFacultyForm({ ...facultyForm, model: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Engine Specification</label>
                <input
                  value={facultyForm.engine_model}
                  onChange={(e) => setFacultyForm({ ...facultyForm, engine_model: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Fuel Type</label>
                <select
                  value={facultyForm.fuel_type}
                  onChange={(e) => setFacultyForm({ ...facultyForm, fuel_type: e.target.value })}
                >
                  <option value="Petrol">Petrol</option>
                  <option value="Diesel">Diesel</option>
                  <option value="CNG">CNG</option>
                  <option value="Electric">Electric</option>
                </select>
              </div>

              <div className="form-field">
                <label>Vehicle Age (Years)</label>
                <input
                  type="number"
                  min="0"
                  max="25"
                  value={facultyForm.vehicle_age}
                  onChange={(e) => setFacultyForm({ ...facultyForm, vehicle_age: Number(e.target.value) })}
                />
              </div>

              <div className="form-field">
                <label>Daily Commute (km)</label>
                <input
                  type="number"
                  min="1"
                  max="200"
                  value={facultyForm.daily_commute_km}
                  onChange={(e) => {
                    const km = Number(e.target.value);
                    const daily = Number((km * (facultyForm.co2_emission_per_km || 0.05)).toFixed(2));
                    setFacultyForm({
                      ...facultyForm,
                      daily_commute_km: km,
                      co2_emission_daily_kg: daily,
                      co2_emission_annual_kg: Number((daily * 240).toFixed(1)),
                    });
                  }}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShowFacultyModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: VIEW RAW CSV                                           */}
      {/* ============================================================== */}
      {showRawCsvModal && (
        <div className="modal-backdrop" onClick={() => setShowRawCsvModal(false)}>
          <div className="modal modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>
                  Raw CSV Data: {rawCsvType === 'faculty' ? 'Faculty Vehicles' : rawCsvType === 'generators' ? 'Generators' : 'Buses'}
                </h3>
                <p>Plain text comma-separated values view of the institutional data file</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowRawCsvModal(false)}>×</button>
            </div>

            <div className="raw-csv-viewer">
              {getRawCsvText(rawCsvType)}
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-light"
                onClick={() => {
                  navigator.clipboard.writeText(getRawCsvText(rawCsvType));
                  setNotice('Copied CSV contents to clipboard!');
                }}
              >
                Copy to Clipboard
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => downloadCsvFile(rawCsvType)}
              >
                <Download size={16} /> Download Full File
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: ADD / EDIT BUS                                         */}
      {/* ============================================================== */}
      {showBusModal && (
        <div className="modal-backdrop" onClick={() => setShowBusModal(false)}>
          <form className="modal" onSubmit={handleSaveBus} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>{editingBus ? 'Edit Bus Record' : 'Add Bus Record'}</h3>
                <p>Update college fleet transport vehicle parameters.</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowBusModal(false)}>×</button>
            </div>

            <div className="form-grid">
              <div className="form-field">
                <label>Vehicle Number</label>
                <input
                  required
                  value={busForm.vehicle_number || ''}
                  onChange={(e) => setBusForm({ ...busForm, vehicle_number: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Vehicle Type</label>
                <input
                  value={busForm.vehicle_type || ''}
                  onChange={(e) => setBusForm({ ...busForm, vehicle_type: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Engine Model</label>
                <input
                  value={busForm.engine_model || ''}
                  onChange={(e) => setBusForm({ ...busForm, engine_model: e.target.value })}
                />
              </div>

              <div className="form-field">
                <label>Vehicle Age (Years)</label>
                <input
                  type="number"
                  value={busForm.vehicle_age ?? ''}
                  onChange={(e) => setBusForm({ ...busForm, vehicle_age: e.target.value === '' ? null : Number(e.target.value) })}
                />
              </div>

              <div className="form-field">
                <label>Fuel Consumption</label>
                <input
                  type="number"
                  step="0.01"
                  value={busForm.fuel_consumption ?? ''}
                  onChange={(e) => setBusForm({ ...busForm, fuel_consumption: e.target.value === '' ? null : Number(e.target.value) })}
                />
              </div>

              <div className="form-field">
                <label>CO₂ Emission</label>
                <input
                  type="number"
                  step="0.01"
                  value={busForm.co2_emission ?? ''}
                  onChange={(e) => setBusForm({ ...busForm, co2_emission: e.target.value === '' ? null : Number(e.target.value) })}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button type="button" className="btn btn-light" onClick={() => setShowBusModal(false)}>
                Cancel
              </button>
              <button type="submit" className="btn btn-primary">
                Save Bus Record
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL: INPUT / IMPORT VEHICLES FROM CSV                        */}
      {/* ============================================================== */}
      {showImportCsvModal && (
        <div className="modal-backdrop" onClick={() => setShowImportCsvModal(false)}>
          <div className="modal modal-large" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>
                  Import Vehicle Data from CSV ({importCsvSector === 'faculty' ? 'Faculty Vehicles' : 'Campus Buses'})
                </h3>
                <p>
                  Upload a spreadsheet CSV file or paste raw vehicle rows to import into the campus greenhouse gas inventory.
                </p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowImportCsvModal(false)}>
                ×
              </button>
            </div>

            {/* SECTOR SWITCHER */}
            <div style={{ display: 'flex', gap: '10px', marginBottom: '16px' }}>
              <button
                type="button"
                className={`btn ${importCsvSector === 'faculty' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => {
                  setImportCsvSector('faculty');
                  setImportPreviewList([]);
                  setImportParsedCount(0);
                  setImportCsvText('');
                }}
              >
                <Car size={16} /> Faculty Vehicles (Cars & Bikes)
              </button>
              <button
                type="button"
                className={`btn ${importCsvSector === 'buses' ? 'btn-primary' : 'btn-light'}`}
                onClick={() => {
                  setImportCsvSector('buses');
                  setImportPreviewList([]);
                  setImportParsedCount(0);
                  setImportCsvText('');
                }}
              >
                <BusFront size={16} /> Campus Buses Fleet
              </button>
              <button
                type="button"
                className="btn btn-light"
                style={{ marginLeft: 'auto' }}
                onClick={() => handleDownloadSampleCsv(importCsvSector)}
                title="Download standard template with expected headers"
              >
                <Download size={15} /> Download Sample Template CSV
              </button>
            </div>

            {/* INPUT METHOD TABS */}
            <div style={{ display: 'flex', gap: '8px', marginBottom: '12px' }}>
              <button
                type="button"
                className={`btn ${importInputMethod === 'file' ? 'btn-light' : 'btn-light'}`}
                style={importInputMethod === 'file' ? { borderColor: '#1f7a48', color: '#1f7a48', fontWeight: 700 } : undefined}
                onClick={() => setImportInputMethod('file')}
              >
                <Upload size={14} /> Upload .CSV File
              </button>
              <button
                type="button"
                className={`btn ${importInputMethod === 'paste' ? 'btn-light' : 'btn-light'}`}
                style={importInputMethod === 'paste' ? { borderColor: '#1f7a48', color: '#1f7a48', fontWeight: 700 } : undefined}
                onClick={() => setImportInputMethod('paste')}
              >
                <FileSpreadsheet size={14} /> Paste CSV Text
              </button>
            </div>

            {/* FILE UPLOAD DROPZONE */}
            {importInputMethod === 'file' ? (
              <label className="csv-dropzone">
                <input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleFileUpload}
                  style={{ display: 'none' }}
                />
                <div className="csv-dropzone-icon">
                  <Upload size={22} />
                </div>
                <strong style={{ display: 'block', fontSize: '14px', color: '#14281e' }}>
                  Click to Browse or Drag & Drop Vehicle CSV
                </strong>
                <span style={{ fontSize: '12px', color: '#688070', marginTop: '4px', display: 'block' }}>
                  Accepts standard comma-separated vehicle exports (.csv)
                </span>
              </label>
            ) : (
              <div>
                <textarea
                  className="csv-paste-textarea"
                  placeholder={
                    importCsvSector === 'faculty'
                      ? 'vehicle_number,faculty_name,department,vehicle_category,company,model,engine_model,fuel_type,vehicle_age,daily_commute_km,mileage_kmpl\nAP31AK1410,Dr. K. Srinivas Rao,AI & ML,4-Wheeler,Maruti Suzuki,Swift,1.2L DualJet,Petrol,3,24,16.5'
                      : 'vehicle_number,vehicle_type,engine_model,vehicle_age,fuel_consumption,co2_emission\nAP05TA9523,TATA ULTRA,BS-IV,4,0.5,1.32'
                  }
                  value={importCsvText}
                  onChange={(e) => parseCsvVehicleText(e.target.value, importCsvSector)}
                />
              </div>
            )}

            {/* ERROR MESSAGE */}
            {importErrorMessage && (
              <div style={{ color: '#dc2626', fontSize: '12px', background: '#fee2e2', padding: '10px 14px', borderRadius: '8px', marginBottom: '12px' }}>
                <AlertTriangle size={15} style={{ display: 'inline', marginRight: 6 }} />
                {importErrorMessage}
              </div>
            )}

            {/* PARSED RECORDS PREVIEW */}
            {importParsedCount > 0 && (
              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', margin: '10px 0 6px' }}>
                  <span style={{ fontSize: '12.5px', color: '#176839', fontWeight: 700 }}>
                    <CheckCircle2 size={15} style={{ display: 'inline', marginRight: 6, verticalAlign: 'middle' }} />
                    Successfully parsed {importParsedCount} {importCsvSector === 'faculty' ? 'faculty vehicle' : 'bus'} records
                  </span>
                  <span style={{ fontSize: '11px', color: '#688070' }}>Showing first 5 rows for preview</span>
                </div>

                <div className="csv-preview-container">
                  <table className="csv-preview-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Vehicle No</th>
                        <th>Category / Type</th>
                        <th>Company / Make</th>
                        <th>Model</th>
                        <th>Engine</th>
                        {importCsvSector === 'faculty' ? <th>Daily Commute</th> : <th>CO₂ Emission</th>}
                      </tr>
                    </thead>
                    <tbody>
                      {importPreviewList.slice(0, 5).map((rec: any, idx: number) => (
                        <tr key={idx}>
                          <td>{idx + 1}</td>
                          <td><strong>{rec.vehicle_number}</strong></td>
                          <td>{rec.vehicle_category || rec.vehicle_type}</td>
                          <td>{rec.company || 'Tata'}</td>
                          <td>{rec.model || rec.vehicle_type}</td>
                          <td>{rec.engine_model}</td>
                          <td>
                            {importCsvSector === 'faculty'
                              ? `${rec.daily_commute_km} km (${rec.co2_emission_daily_kg} kg CO₂/d)`
                              : `${rec.co2_emission} index`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* IMPORT MODE SELECTOR */}
                <div className="csv-mode-selector">
                  <span>Import Mode:</span>
                  <label>
                    <input
                      type="radio"
                      name="importMode"
                      value="append"
                      checked={importCsvMode === 'append'}
                      onChange={() => setImportCsvMode('append')}
                    />
                    Append new records to existing dataset
                  </label>
                  <label>
                    <input
                      type="radio"
                      name="importMode"
                      value="replace"
                      checked={importCsvMode === 'replace'}
                      onChange={() => setImportCsvMode('replace')}
                    />
                    Replace current dataset completely
                  </label>
                </div>
              </div>
            )}

            <div className="modal-actions">
              <button
                type="button"
                className="btn btn-light"
                onClick={() => setShowImportCsvModal(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                disabled={importParsedCount === 0}
                onClick={handleApplyCsvImport}
              >
                <Upload size={16} /> Import {importParsedCount > 0 ? `${importParsedCount} Records` : 'CSV'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
