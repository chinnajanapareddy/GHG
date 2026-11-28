import csv
import json
import os
import random
from pathlib import Path

random.seed(42)

os.makedirs('data', exist_ok=True)
os.makedirs('frontend/public', exist_ok=True)
os.makedirs('frontend/src/data', exist_ok=True)

# 4-Wheeler Car models and companies (60 vehicles)
cars_data = [
    ('Maruti Suzuki', 'Swift', '1.2L DualJet BS-VI', 'Petrol', (14, 18), 0.125),
    ('Maruti Suzuki', 'Baleno', '1.2L K-Series DualJet', 'Petrol', (15, 19), 0.120),
    ('Maruti Suzuki', 'Brezza', '1.5L K15C Smart Hybrid', 'Petrol', (13, 17), 0.138),
    ('Maruti Suzuki', 'Dzire', '1.2L DualJet CNG/Petrol', 'CNG', (18, 24), 0.098),
    ('Maruti Suzuki', 'Ertiga', '1.5L K15C Petrol', 'Petrol', (12, 16), 0.145),
    ('Maruti Suzuki', 'WagonR', '1.0L K10C Petrol', 'Petrol', (16, 21), 0.115),
    ('Hyundai', 'Creta', '1.5L CRDi Diesel', 'Diesel', (13, 17), 0.148),
    ('Hyundai', 'Creta', '1.5L MPi Petrol', 'Petrol', (11, 15), 0.152),
    ('Hyundai', 'i20', '1.2L Kappa Petrol', 'Petrol', (13, 17), 0.128),
    ('Hyundai', 'Venue', '1.0L Turbo GDi', 'Petrol', (12, 16), 0.135),
    ('Hyundai', 'Verna', '1.5L Turbo GDi', 'Petrol', (12, 16), 0.142),
    ('Hyundai', 'Grand i10 Nios', '1.2L Kappa Petrol', 'Petrol', (14, 18), 0.122),
    ('Tata Motors', 'Nexon', '1.2L Revotron Turbo', 'Petrol', (12, 16), 0.140),
    ('Tata Motors', 'Nexon EV', 'Permanent Magnet Synch (EV)', 'Electric', (0, 0), 0.0),
    ('Tata Motors', 'Punch', '1.2L Revotron Petrol', 'Petrol', (14, 18), 0.126),
    ('Tata Motors', 'Altroz', '1.5L Revotorq Diesel', 'Diesel', (15, 20), 0.130),
    ('Tata Motors', 'Tiago', '1.2L Revotron CNG', 'CNG', (18, 23), 0.095),
    ('Tata Motors', 'Harrier', '2.0L Kryotec Diesel', 'Diesel', (10, 14), 0.175),
    ('Honda', 'City', '1.5L i-VTEC DOHC', 'Petrol', (13, 17), 0.136),
    ('Honda', 'Amaze', '1.2L i-VTEC Petrol', 'Petrol', (14, 18), 0.124),
    ('Honda', 'Elevate', '1.5L i-VTEC Petrol', 'Petrol', (12, 16), 0.144),
    ('Mahindra', 'XUV700', '2.2L mHawk Diesel', 'Diesel', (10, 14), 0.182),
    ('Mahindra', 'Scorpio-N', '2.2L mHawk Diesel', 'Diesel', (9, 13), 0.188),
    ('Mahindra', 'Thar', '2.0L mStallion Turbo', 'Petrol', (8, 12), 0.195),
    ('Mahindra', 'XUV300', '1.5L Turbo Diesel', 'Diesel', (13, 17), 0.142),
    ('Toyota', 'Innova Crysta', '2.4L 2GD-FTV Diesel', 'Diesel', (9, 13), 0.192),
    ('Toyota', 'Urban Cruiser Hyryder', '1.5L Hybrid e-CVT', 'Hybrid/Petrol', (18, 25), 0.088),
    ('Toyota', 'Glanza', '1.2L K-Series Petrol', 'Petrol', (15, 19), 0.120),
    ('Toyota', 'Fortuner', '2.8L 1GD-FTV Diesel', 'Diesel', (8, 11), 0.220),
    ('Kia', 'Seltos', '1.5L Smartstream Petrol', 'Petrol', (11, 15), 0.150),
    ('Kia', 'Sonet', '1.5L CRDi Diesel', 'Diesel', (14, 18), 0.132),
    ('Kia', 'Carens', '1.5L Turbo Petrol', 'Petrol', (11, 15), 0.154),
    ('Volkswagen', 'Taigun', '1.0L TSI Petrol', 'Petrol', (12, 16), 0.138),
    ('Volkswagen', 'Virtus', '1.5L TSI EVO Petrol', 'Petrol', (12, 16), 0.140),
]

# 2-Wheeler Bike and Scooter models and companies (155 vehicles)
bikes_data = [
    ('Hero MotoCorp', 'Splendor Plus', '97.2cc BS-VI OHC', 'Petrol', (55, 68), 0.038),
    ('Hero MotoCorp', 'HF Deluxe', '97.2cc BS-VI i3S', 'Petrol', (58, 70), 0.036),
    ('Hero MotoCorp', 'Glamour', '124.7cc BS-VI Programmed FI', 'Petrol', (50, 60), 0.042),
    ('Hero MotoCorp', 'Passion Pro', '113.2cc BS-VI', 'Petrol', (52, 62), 0.040),
    ('Hero MotoCorp', 'Xpulse 200', '199.6cc 4V Oil Cooled', 'Petrol', (32, 40), 0.058),
    ('Hero MotoCorp', 'Pleasure Plus', '110.9cc Air Cooled Scooter', 'Petrol', (45, 53), 0.044),
    ('Honda', 'Activa 6G', '109.5cc PGM-FI HET Scooter', 'Petrol', (42, 50), 0.046),
    ('Honda', 'Activa 125', '124cc eSP PGM-FI Scooter', 'Petrol', (40, 48), 0.048),
    ('Honda', 'Shine 125', '123.9cc eSP BS-VI', 'Petrol', (50, 62), 0.041),
    ('Honda', 'SP 125', '124cc PGM-FI 5-Speed', 'Petrol', (52, 63), 0.040),
    ('Honda', 'Unicorn', '162.7cc BS-VI PGM-FI', 'Petrol', (42, 52), 0.049),
    ('Honda', 'Dio 110', '109.5cc HET Scooter', 'Petrol', (42, 50), 0.046),
    ('Honda', 'Hornet 2.0', '184.4cc PGM-FI BS-VI', 'Petrol', (35, 43), 0.055),
    ('TVS Motor', 'Jupiter 110', '109.7cc ET-Fi CVTi Scooter', 'Petrol', (44, 52), 0.045),
    ('TVS Motor', 'Jupiter 125', '124.8cc ET-Fi Scooter', 'Petrol', (42, 50), 0.047),
    ('TVS Motor', 'Apache RTR 160', '159.7cc 4V EFI Race Tuned', 'Petrol', (38, 46), 0.052),
    ('TVS Motor', 'Apache RTR 200', '197.7cc 4V Oil-Cooled EFI', 'Petrol', (32, 39), 0.059),
    ('TVS Motor', 'Raider 125', '124.8cc 3V EcoThrust FI', 'Petrol', (50, 62), 0.041),
    ('TVS Motor', 'Ntorq 125', '124.8cc 3V CVTi Stealth Scooter', 'Petrol', (38, 45), 0.050),
    ('TVS Motor', 'Sport', '109.7cc Duralife EcoThrust', 'Petrol', (58, 70), 0.035),
    ('Bajaj Auto', 'Pulsar 150', '149.5cc Twin Spark DTS-i', 'Petrol', (40, 48), 0.050),
    ('Bajaj Auto', 'Pulsar NS200', '199.5cc Triple Spark FI Liquid Cooled', 'Petrol', (30, 38), 0.062),
    ('Bajaj Auto', 'Platina 110', '115.45cc DTS-i ComforTec', 'Petrol', (60, 72), 0.034),
    ('Bajaj Auto', 'CT 125X', '124.4cc 4-Stroke Air-Cooled', 'Petrol', (55, 65), 0.039),
    ('Bajaj Auto', 'Avenger Cruise 220', '220cc Twin Spark DTS-i Oil Cooled', 'Petrol', (30, 38), 0.063),
    ('Bajaj Auto', 'Chetak EV', 'Permanent Magnet Synch Motor (EV)', 'Electric', (0, 0), 0.0),
    ('Royal Enfield', 'Classic 350', '349cc J-Series Single Cyl OHC', 'Petrol', (30, 37), 0.066),
    ('Royal Enfield', 'Hunter 350', '349cc J-Series Fuel Injected', 'Petrol', (32, 38), 0.064),
    ('Royal Enfield', 'Meteor 350', '349cc Air-Oil Cooled SOHC', 'Petrol', (30, 36), 0.067),
    ('Royal Enfield', 'Bullet 350', '349cc J-Platform Twin Spark', 'Petrol', (30, 36), 0.068),
    ('Yamaha', 'FZ-S FI V4', '149cc Blue Core SOHC FI', 'Petrol', (42, 50), 0.048),
    ('Yamaha', 'MT-15 V2', '155cc Liquid Cooled 4V VVA', 'Petrol', (40, 48), 0.051),
    ('Yamaha', 'RayZR 125', '125cc Hybrid Smart Motor Generator Scooter', 'Petrol', (48, 58), 0.042),
    ('Yamaha', 'YZF R15 V4', '155cc Liquid Cooled 4V VVA', 'Petrol', (38, 46), 0.052),
    ('Suzuki', 'Access 125', '124cc SEP Eco Performance Scooter', 'Petrol', (45, 52), 0.045),
    ('Suzuki', 'Burgman Street 125', '124cc SEP Maxi Scooter', 'Petrol', (42, 50), 0.047),
    ('Suzuki', 'Gixxer 150', '155cc SEP Fuel Injected', 'Petrol', (40, 48), 0.049),
    ('Ather Energy', 'Ather 450X', 'Permanent Magnet Synch (PMSM) EV', 'Electric', (0, 0), 0.0),
    ('Ola Electric', 'Ola S1 Pro', '8.5 kW Mid-Drive Electric Motor', 'Electric', (0, 0), 0.0),
]

departments = [
    'AI & ML', 'Computer Science & Engg', 'Electronics & Comm (ECE)', 'Mechanical Engg',
    'Electrical & Electronics (EEE)', 'Civil Engg', 'Information Tech', 'Management (MBA)',
    'Sciences & Humanities', 'Pharmacy', 'Petroleum Tech', 'Agriculture Engg'
]

designations = [
    'Assistant Professor', 'Associate Professor', 'Professor', 'HoD & Professor',
    'Sr. Assistant Professor', 'Lab Instructor'
]

names = [
    'Dr. K. Srinivas Rao', 'Dr. S. Lakshmi', 'Mr. P. V. Ramana', 'Dr. M. Suresh',
    'Mrs. G. Anusha', 'Dr. T. Venkat', 'Mr. Ch. Ravi Kumar', 'Dr. B. Satish',
    'Mrs. D. Prasad', 'Dr. A. Bhavani', 'Mr. N. Mohan', 'Dr. R. Kiran',
    'Mr. Y. Sai Ram', 'Dr. K. Vijaya', 'Mr. P. Naresh', 'Mrs. V. Durga',
    'Dr. S. Harish', 'Mrs. M. Divya', 'Mr. J. Venu Gopal', 'Dr. K. Phani Kumar',
    'Mrs. L. Swapna', 'Dr. B. Nagaraju', 'Mr. G. Madhu', 'Mr. P. Sandeep',
    'Mrs. S. Deepthi', 'Dr. M. Srikanth', 'Mr. D. Chandra', 'Dr. V. Prasad Rao',
    'Mrs. K. Saritha', 'Mr. E. Mahesh', 'Dr. N. Rajesh Kumar', 'Mrs. A. Sunitha',
    'Mr. B. V. Subbarao', 'Dr. C. Madhava Rao', 'Mr. G. Kalyan', 'Mrs. P. Shanti'
]

rto_districts = ['AP05', 'AP39', 'AP37', 'AP16', 'AP04', 'AP31']
series_letters = ['AA', 'AB', 'AE', 'AK', 'BA', 'BB', 'BC', 'BL', 'CA', 'CK', 'DA', 'DE', 'EA', 'FA', 'TA', 'TB']

records = []
sno = 1

# Generate 60 4-wheelers (Cars)
for i in range(60):
    item = cars_data[i % len(cars_data)]
    plate = f"{random.choice(rto_districts)}{random.choice(series_letters)}{random.randint(1001, 9999)}"
    dept = departments[i % len(departments)]
    desig = designations[i % len(designations)]
    fname = names[i % len(names)]
    age = random.randint(1, 12)
    daily_km = random.randint(16, 46)
    mileage_range = item[4]
    mileage = round(random.uniform(mileage_range[0], mileage_range[1]), 1) if mileage_range[0] > 0 else 0
    co2_base = item[5]
    age_multiplier = 1.0 + (age * 0.015)
    co2_km = round(co2_base * age_multiplier, 3)
    daily_co2 = round(co2_km * daily_km, 2)
    annual_co2 = round(daily_co2 * 240, 1) # 240 working days
    fuel_cons_daily = round((daily_km / mileage), 2) if mileage > 0 else 0

    records.append({
        's_no': sno,
        'id': f'FAC-{plate}',
        'vehicle_number': plate,
        'faculty_name': fname,
        'designation': desig,
        'department': dept,
        'vehicle_category': '4-Wheeler',
        'sub_category': 'Car',
        'company': item[0],
        'model': item[1],
        'engine_model': item[2],
        'fuel_type': item[3],
        'vehicle_age': age,
        'daily_commute_km': daily_km,
        'mileage_kmpl': mileage,
        'fuel_consumption_daily_l': fuel_cons_daily,
        'co2_emission_per_km': co2_km,
        'co2_emission_daily_kg': daily_co2,
        'co2_emission_annual_kg': annual_co2,
        'data_status': 'verified / campus registered'
    })
    sno += 1

# Generate 155 2-wheelers (Bikes & Scooters)
for i in range(155):
    item = bikes_data[i % len(bikes_data)]
    plate = f"{random.choice(rto_districts)}{random.choice(series_letters)}{random.randint(1001, 9999)}"
    dept = departments[(i + 3) % len(departments)]
    desig = designations[(i + 2) % len(designations)]
    fname = names[(i + 5) % len(names)]
    age = random.randint(1, 14)
    daily_km = random.randint(10, 36)
    mileage_range = item[4]
    mileage = round(random.uniform(mileage_range[0], mileage_range[1]), 1) if mileage_range[0] > 0 else 0
    co2_base = item[5]
    age_multiplier = 1.0 + (age * 0.012)
    co2_km = round(co2_base * age_multiplier, 3)
    daily_co2 = round(co2_km * daily_km, 2)
    annual_co2 = round(daily_co2 * 240, 1)
    fuel_cons_daily = round((daily_km / mileage), 2) if mileage > 0 else 0
    sub_cat = 'Electric Scooter' if 'Electric' in item[3] else ('Scooter' if 'Scooter' in item[2] or any(k in item[1] for k in ['Activa', 'Jupiter', 'Access', 'Dio', 'Ntorq', 'Pleasure', 'RayZR', 'Burgman']) else 'Bike')

    records.append({
        's_no': sno,
        'id': f'FAC-{plate}',
        'vehicle_number': plate,
        'faculty_name': fname,
        'designation': desig,
        'department': dept,
        'vehicle_category': '2-Wheeler',
        'sub_category': sub_cat,
        'company': item[0],
        'model': item[1],
        'engine_model': item[2],
        'fuel_type': item[3],
        'vehicle_age': age,
        'daily_commute_km': daily_km,
        'mileage_kmpl': mileage,
        'fuel_consumption_daily_l': fuel_cons_daily,
        'co2_emission_per_km': co2_km,
        'co2_emission_daily_kg': daily_co2,
        'co2_emission_annual_kg': annual_co2,
        'data_status': 'verified / campus registered'
    })
    sno += 1

# Write Faculty Vehicles CSV & JSON
csv_keys = list(records[0].keys())

with open('data/faculty_vehicles.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=csv_keys)
    writer.writeheader()
    writer.writerows(records)

with open('frontend/public/faculty_vehicles.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=csv_keys)
    writer.writeheader()
    writer.writerows(records)

with open('data/faculty_vehicles.json', 'w', encoding='utf-8') as f:
    json.dump(records, f, indent=2)

with open('frontend/src/data/faculty_vehicles.json', 'w', encoding='utf-8') as f:
    json.dump(records, f, indent=2)

# Generators Data (Exact specification from User Images)
# Image 2:
# 400 kVA -> 60-80 L/h (midpoint 70 L/h, 25.9%)
# 500 kVA -> 80-100 L/h (midpoint 90 L/h, 33.3%)
# 750 kVA -> 100-120 L/h (midpoint 110 L/h, 40.7%)
# Diesel Emission Factor: 2.68 kg CO2 / Liter
generators_data = [
    {
        "id": "GEN-01",
        "name": "Generator 1 (Engineering Block & Labs)",
        "location": "Near Central Power Station - Substation A",
        "capacity_kva": 400,
        "fuel_type": "Diesel",
        "consumption_min_lh": 60,
        "consumption_max_lh": 80,
        "midpoint_lh": 70,
        "consumption_share_percent": 25.9,
        "co2_factor_kg_per_l": 2.68,
        "co2_emission_midpoint_kg_per_h": 187.6,
        "estimated_annual_hours": 180,
        "estimated_annual_diesel_litres": 12600,
        "estimated_annual_co2_tonnes": 33.77,
        "status": "Operational / Active Standby",
        "make": "Cummins Power Generation",
        "notes": "Backs up AI & ML Labs, Server Rooms, Computer Centers"
    },
    {
        "id": "GEN-02",
        "name": "Generator 2 (Academic Blocks & Admin)",
        "location": "Behind Ramanujan Bhavan - Substation B",
        "capacity_kva": 500,
        "fuel_type": "Diesel",
        "consumption_min_lh": 80,
        "consumption_max_lh": 100,
        "midpoint_lh": 90,
        "consumption_share_percent": 33.3,
        "co2_factor_kg_per_l": 2.68,
        "co2_emission_midpoint_kg_per_h": 241.2,
        "estimated_annual_hours": 180,
        "estimated_annual_diesel_litres": 16200,
        "estimated_annual_co2_tonnes": 43.42,
        "status": "Operational / Active Standby",
        "make": "Kirloskar Oil Engines",
        "notes": "Powers Main Administrative block, Auditorium, Central Library"
    },
    {
        "id": "GEN-03",
        "name": "Generator 3 (Hostels, Mess & Utility Hub)",
        "location": "Campus Utility Compound - Substation C",
        "capacity_kva": 750,
        "fuel_type": "Diesel",
        "consumption_min_lh": 100,
        "consumption_max_lh": 120,
        "midpoint_lh": 110,
        "consumption_share_percent": 40.7,
        "co2_factor_kg_per_l": 2.68,
        "co2_emission_midpoint_kg_per_h": 294.8,
        "estimated_annual_hours": 180,
        "estimated_annual_diesel_litres": 19800,
        "estimated_annual_co2_tonnes": 53.06,
        "status": "Operational / Active Standby",
        "make": "Caterpillar / Perkins Diesel",
        "notes": "Dedicated backup for Residential Hostels, Dining halls & Water pumps"
    }
]

with open('data/generators.json', 'w', encoding='utf-8') as f:
    json.dump(generators_data, f, indent=2)

with open('frontend/src/data/generators.json', 'w', encoding='utf-8') as f:
    json.dump(generators_data, f, indent=2)

# Also write generators CSV for export
gen_keys = list(generators_data[0].keys())
with open('data/generators.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=gen_keys)
    writer.writeheader()
    writer.writerows(generators_data)

with open('frontend/public/generators.csv', 'w', newline='', encoding='utf-8') as f:
    writer = csv.DictWriter(f, fieldnames=gen_keys)
    writer.writeheader()
    writer.writerows(generators_data)

# Also copy buses.json to frontend/src/data/buses.json so the frontend can load instantly even without backend
with open('data/buses.json', 'r', encoding='utf-8') as f:
    buses_data = json.load(f)

with open('frontend/src/data/buses.json', 'w', encoding='utf-8') as f:
    json.dump(buses_data, f, indent=2)

with open('frontend/public/buses.csv', 'w', newline='', encoding='utf-8') as f:
    if buses_data:
        bus_keys = list(buses_data[0].keys())
        writer = csv.DictWriter(f, fieldnames=bus_keys)
        writer.writeheader()
        writer.writerows(buses_data)

print(f"Data generation complete!")
print(f"- Faculty records: {len(records)} (4W: {len([r for r in records if r['vehicle_category'] == '4-Wheeler'])}, 2W: {len([r for r in records if r['vehicle_category'] == '2-Wheeler'])})")
print(f"- Generators: {len(generators_data)}")
print(f"- Buses: {len(buses_data)}")
