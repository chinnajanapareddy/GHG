export interface Bus {
  id: string;
  serial_number?: number | null;
  vehicle_number?: string | null;
  vehicle_type?: string | null;
  engine_model?: string | null;
  vehicle_age?: number | null;
  fuel_consumption?: number | null;
  co2_emission?: number | null;
  data_status?: string | null;
  notes?: string | null;
}

export interface FacultyVehicle {
  id: string;
  s_no: number;
  vehicle_number: string;
  faculty_name: string;
  designation: string;
  department: string;
  vehicle_category: '4-Wheeler' | '2-Wheeler';
  sub_category: 'Car' | 'Bike' | 'Scooter' | 'Electric Scooter';
  company: string;
  model: string;
  engine_model: string;
  fuel_type: string;
  vehicle_age: number;
  daily_commute_km: number;
  mileage_kmpl: number;
  fuel_consumption_daily_l: number;
  co2_emission_per_km: number;
  co2_emission_daily_kg: number;
  co2_emission_annual_kg: number;
  data_status: string;
}

export interface Generator {
  id: string;
  name: string;
  location: string;
  capacity_kva: number;
  fuel_type: string;
  consumption_min_lh: number;
  consumption_max_lh: number;
  midpoint_lh: number;
  consumption_share_percent: number;
  co2_factor_kg_per_l: number;
  co2_emission_midpoint_kg_per_h: number;
  estimated_annual_hours: number;
  estimated_annual_diesel_litres: number;
  estimated_annual_co2_tonnes: number;
  status: string;
  make: string;
  notes: string;
}

export interface ProjectStage {
  id: number;
  title: string;
  subtitle: string;
  status: 'completed' | 'in_progress' | 'pending';
  badgeText: string;
  description: string;
  keyMetrics: { label: string; value: string }[];
  icon: string;
}
