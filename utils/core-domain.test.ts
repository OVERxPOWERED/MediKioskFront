// src/types/patient.ts
export interface PatientData {
  id: string;
  uhid: string;
  name: string;
  age: number;
  gender: 'M' | 'F' | 'O';
  phone: string;
  email?: string;
  address?: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relation: string;
  };
  createdAt: Date;
  updatedAt: Date;
}

export interface VitalsData {
  patientId: string;
  temperature?: number;
  heartRate?: number;
  bloodPressure?: {
    systolic: number;
    diastolic: number;
  };
  respiratoryRate?: number;
  oxygenSaturation?: number;
  recordedAt: Date;
}

export type PatientGender = 'M' | 'F' | 'O';

export const PATIENT_GENDERS: PatientGender[] = ['M', 'F', 'O'];

export function isValidPatientData(data: unknown): data is PatientData {
  if (!data || typeof data !== 'object') return false;
  
  const obj = data as Record<string, unknown>;
  
  if (typeof obj.id !== 'string' || obj.id.trim() === '') return false;
  if (typeof obj.uhid !== 'string' || obj.uhid.trim() === '') return false;
  if (typeof obj.name !== 'string' || obj.name.trim() === '') return false;
  if (typeof obj.age !== 'number' || !Number.isInteger(obj.age) || obj.age < 0 || obj.age > 150) return false;
  if (!PATIENT_GENDERS.includes(obj.gender as PatientGender)) return false;
  if (typeof obj.phone !== 'string' || obj.phone.trim() === '') return false;
  if (obj.email !== undefined && (typeof obj.email !== 'string' || obj.email.trim() === '')) return false;
  if (obj.address !== undefined && (typeof obj.address !== 'string' || obj.address.trim() === '')) return false;
  if (obj.emergencyContact !== undefined) {
    if (!obj.emergencyContact || typeof obj.emergencyContact !== 'object') return false;
    const ec = obj.emergencyContact as Record<string, unknown>;
    if (typeof ec.name !== 'string' || ec.name.trim() === '') return false;
    if (typeof ec.phone !== 'string' || ec.phone.trim() === '') return false;
    if (typeof ec.relation !== 'string' || ec.relation.trim() === '') return false;
  }
  if (!(obj.createdAt instanceof Date) && typeof obj.createdAt !== 'string') return false;
  if (!(obj.updatedAt instanceof Date) && typeof obj.updatedAt !== 'string') return false;
  
  const createdAt = new Date(obj.createdAt);
  const updatedAt = new Date(obj.updatedAt);
  if (isNaN(createdAt.getTime()) || isNaN(updatedAt.getTime())) return false;
  
  return true;
}

export function assertPatientData(data: unknown): asserts data is PatientData {
  if (!isValidPatientData(data)) {
    throw new Error('Invalid PatientData: missing or invalid required fields');
  }
}

export function isValidVitalsData(data: unknown): data is VitalsData {
  if (!data || typeof data !== 'object') return false;
  
  const obj = data as Record<string, unknown>;
  
  if (typeof obj.patientId !== 'string' || obj.patientId.trim() === '') return false;
  if (obj.temperature !== undefined && (typeof obj.temperature !== 'number' || obj.temperature < 30 || obj.temperature > 45)) return false;
  if (obj.heartRate !== undefined && (typeof obj.heartRate !== 'number' || obj.heartRate < 20 || obj.heartRate > 250)) return false;
  if (obj.bloodPressure !== undefined) {
    if (!obj.bloodPressure || typeof obj.bloodPressure !== 'object') return false;
    const bp = obj.bloodPressure as Record<string, unknown>;
    if (typeof bp.systolic !== 'number' || bp.systolic < 50 || bp.systolic > 300) return false;
    if (typeof bp.diastolic !== 'number' || bp.diastolic < 30 || bp.diastolic > 200) return false;
  }
  if (obj.respiratoryRate !== undefined && (typeof obj.respiratoryRate !== 'number' || obj.respiratoryRate < 5 || obj.respiratoryRate > 60)) return false;
  if (obj.oxygenSaturation !== undefined && (typeof obj.oxygenSaturation !== 'number' || obj.oxygenSaturation < 50 || obj.oxygenSaturation > 100)) return false;
  if (!(obj.recordedAt instanceof Date) && typeof obj.recordedAt !== 'string') return false;
  
  const recordedAt = new Date(obj.recordedAt);
  if (isNaN(recordedAt.getTime())) return false;
  
  return true;
}

export function assertVitalsData(data: unknown): asserts data is VitalsData {
  if (!isValidVitalsData(data)) {
    throw new Error('Invalid VitalsData: missing or invalid required fields');
  }
}
```

```typescript
// src/utils/validation.ts
export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

export function validatePhone(phone: string): ValidationResult {
  if (!phone || typeof phone !== 'string') {
    return { isValid: false, error: 'Phone number is required' };
  }
  
  const cleaned = phone.replace(/[\s\-\(\)]/g, '');
  
  if (!/^\+?[1-9]\d{9,14}$/.test(cleaned)) {
    return { isValid: false, error: 'Invalid phone number format. Must be 10-15 digits with optional country code' };
  }
  
  return { isValid: true };
}

export function validateUHID(uhid: string): ValidationResult {
  if (!uhid || typeof uhid !== 'string') {
    return { isValid: false, error: 'UHID is required' };
  }
  
  const cleaned = uhid.trim().toUpperCase();
  
  if (!/^[A-Z0-9]{6,20}$/.test(cleaned)) {
    return { isValid: false, error: 'UHID must be 6-20 alphanumeric characters' };
  }
  
  return { isValid: true };
}

export function validateAge(age: number): ValidationResult {
  if (typeof age !== 'number' || !Number.isInteger(age)) {
    return { isValid: false, error: 'Age must be an integer' };
  }
  
  if (age < 0) {
    return { isValid: false, error: 'Age cannot be negative' };
  }
  
  if (age > 150) {
    return { isValid: false, error: 'Age cannot exceed 150' };
  }
  
  return { isValid: true };
}

export function validateVitals(vitals: {
  temperature?: number;
  heartRate?: number;
  bloodPressure?: { systolic: number; diastolic: number };
  respiratoryRate?: number;
  oxygenSaturation?: number;
}): ValidationResult {
  const errors: string[] = [];
  
  if (vitals.temperature !== undefined) {
    if (typeof vitals.temperature !== 'number' || vitals.temperature < 30 || vitals.temperature > 45) {
      errors.push('Temperature must be between 30°C and 45°C');
    }
  }
  
  if (vitals.heartRate !== undefined) {
    if (typeof vitals.heartRate !== 'number' || vitals.heartRate < 20 || vitals.heartRate > 250) {
      errors.push('Heart rate must be between 20 and 250 bpm');
    }
  }
  
  if (vitals.bloodPressure !== undefined) {
    if (!vitals.bloodPressure || typeof vitals.bloodPressure !== 'object') {
      errors.push('Blood pressure must be an object with systolic and diastolic');
    } else {
      const { systolic, diastolic } = vitals.bloodPressure;
      if (typeof systolic !== 'number' || systolic < 50 || systolic > 300) {
        errors.push('Systolic pressure must be between 50 and 300 mmHg');
      }
      if (typeof diastolic !== 'number' || diastolic < 30 || diastolic > 200) {
        errors.push('Diastolic pressure must be between 30 and 200 mmHg');
      }
      if (systolic <= diastolic) {
        errors.push('Systolic pressure must be greater than diastolic');
      }
    }
  }
  
  if (vitals.respiratoryRate !== undefined) {
    if (typeof vitals.respiratoryRate !== 'number' || vitals.respiratoryRate < 5 || vitals.respiratoryRate > 60) {
      errors.push('Respiratory rate must be between 5 and 60 breaths/min');
    }
  }
  
  if (vitals.oxygenSaturation !== undefined) {
    if (typeof vitals.oxygenSaturation !== 'number' || vitals.oxygenSaturation < 50 || vitals.oxygenSaturation > 100) {
      errors.push('Oxygen saturation must be between 50% and 100%');
    }
  }
  
  if (errors.length > 0) {
    return { isValid: false, error: errors.join('; ') };
  }
  
  return { isValid: true };
}

export function validateEmail(email: string): ValidationResult {
  if (!email || typeof email !== 'string') {
    return { isValid: false, error: 'Email is required' };
  }
  
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return { isValid: false, error: 'Invalid email format' };
  }
  
  return { isValid: true };
}

export function validateRequiredFields<T extends Record<string, unknown>>(
  data: T,
  requiredFields: (keyof T)[]
): ValidationResult {
  const missingFields = requiredFields.filter(field => {
    const value = data[field];
    return value === undefined || value === null || (typeof value === 'string' && value.trim() === '');
  });
  
  if (missingFields.length > 0) {
    return { isValid: false, error: `Missing required fields: ${missingFields.join(', ')}` };
  }
  
  return { isValid: true };
}
```

```typescript
// src/utils/env.ts
export interface EnvConfig {
  VITE_API_BASE_URL: string;
  VITE_APP_NAME: string;
  VITE_APP_VERSION: string;
  VITE_ENABLE_MOCK_API: string;
  VITE_LOG_LEVEL: 'debug' | 'info' | 'warn' | 'error';
}

const REQUIRED_ENV_VARS = [
  'VITE_API_BASE_URL',
  'VITE_APP_NAME',
  'VITE_APP_VERSION',
] as const;

const OPTIONAL_ENV_VARS = {
  VITE_ENABLE_MOCK_API: 'false',
  VITE_LOG_LEVEL: 'info',
} as const;

export function validateEnv(): EnvConfig {
  const missing: string[] = [];
  const config: Partial<EnvConfig> = {};
  
  for (const key of REQUIRED_ENV_VARS) {
    const value = import.meta.env[key];
    if (!value || value.trim() === '') {
      missing.push(key);
    } else {
      config[key] = value.trim();
    }
  }
  
  for (const [key, defaultValue] of Object.entries(OPTIONAL_ENV_VARS)) {
    const value = import.meta.env[key];
    config[key as keyof EnvConfig] = (value && value.trim() !== '') ? value.trim() : defaultValue;
  }
  
  if (missing.length > 0) {
    throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
  }
  
  const logLevel = config.VITE_LOG_LEVEL;
  if (logLevel && !['debug', 'info', 'warn', 'error'].includes(logLevel)) {
    throw new Error(`Invalid VITE_LOG_LEVEL: ${logLevel}. Must be one of: debug, info, warn, error`);
  }
  
  return config as EnvConfig;
}

export function getEnvConfig(): EnvConfig {
  try {
    return validateEnv();
  } catch {
    return {
      VITE_API_BASE_URL: import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api',
      VITE_APP_NAME: import.meta.env.VITE_APP_NAME || 'MediTrack',
      VITE_APP_VERSION: import.meta.env.VITE_APP_VERSION || '1.0.0',
      VITE_ENABLE_MOCK_API: import.meta.env.VITE_ENABLE_MOCK_API || 'false',
      VITE_LOG_LEVEL: (import.meta.env.VITE_LOG_LEVEL as EnvConfig['VITE_LOG_LEVEL']) || 'info',
    };
  }
}
```