/**
 * Core domain data models and type contracts for patient intake flow.
 * Provides type-safe interfaces, branded types, and validation helpers.
 * @packageDocumentation
 */

/**
 * Branded type for UHID (Unique Health Identification Number)
 * Ensures compile-time distinction from plain strings
 */
export type UHID = string & { readonly __brand: unique symbol };

/**
 * Branded type for Phone numbers
 * Ensures compile-time distinction from plain strings
 */
export type Phone = string & { readonly __brand: unique symbol };

/**
 * Branded type for Queue Tokens
 * Ensures compile-time distinction from plain strings
 */
export type Token = string & { readonly __brand: unique symbol };

/**
 * Creates a branded UHID from a validated string
 * @param value - Raw UHID string (format: UHID-XXXXXX)
 * @returns Branded UHID type
 * @throws Error if format is invalid
 */
export function createUHID(value: string): UHID {
  if (!/^UHID-\d{6}$/.test(value)) {
    throw new Error(`Invalid UHID format: ${value}. Expected format: UHID-XXXXXX`);
  }
  return value as UHID;
}

/**
 * Creates a branded Phone from a validated string
 * @param value - Raw phone string (10-digit Indian mobile)
 * @returns Branded Phone type
 * @throws Error if format is invalid
 */
export function createPhone(value: string): Phone {
  const cleaned = value.replace(/\D/g, '');
  if (!/^[6-9]\d{9}$/.test(cleaned)) {
    throw new Error(`Invalid phone number: ${value}. Expected 10-digit Indian mobile starting with 6-9`);
  }
  return cleaned as Phone;
}

/**
 * Creates a branded Token from a validated string
 * @param value - Raw token string (format: TKN-XXXXXX)
 * @returns Branded Token type
 * @throws Error if format is invalid
 */
export function createToken(value: string): Token {
  if (!/^TKN-\d{6}$/.test(value)) {
    throw new Error(`Invalid token format: ${value}. Expected format: TKN-XXXXXX`);
  }
  return value as Token;
}

/**
 * Patient gender enumeration
 * Aligns with HL7/FHIR administrative gender codes
 */
export enum Gender {
  /** Male gender */
  MALE = 'M',
  /** Female gender */
  FEMALE = 'F',
  /** Other/Non-binary gender */
  OTHER = 'O',
  /** Prefer not to disclose */
  PREFER_NOT_TO_SAY = 'P',
}

/**
 * Supported languages for patient communication
 * ISO 639-1 codes with regional variants
 */
export enum Language {
  /** English */
  EN = 'en',
  /** Hindi (Devanagari) */
  HI = 'hi',
  /** Tamil */
  TA = 'ta',
  /** Telugu */
  TE = 'te',
  /** Kannada */
  KN = 'kn',
  /** Malayalam */
  ML = 'ml',
  /** Bengali */
  BN = 'bn',
  /** Marathi */
  MR = 'mr',
  /** Gujarati */
  GU = 'gu',
  /** Punjabi */
  PA = 'pa',
  /** Urdu */
  UR = 'ur',
  /** Odia */
  OR = 'or',
  /** Assamese */
  AS = 'as',
}

/**
 * Visit reason / Chief complaint categories
 * Used for triage and department routing
 */
export enum VisitReason {
  /** General consultation */
  GENERAL_CONSULTATION = 'GENERAL_CONSULTATION',
  /** Emergency / Urgent care */
  EMERGENCY = 'EMERGENCY',
  /** Follow-up visit */
  FOLLOW_UP = 'FOLLOW_UP',
  /** Preventive health checkup */
  PREVENTIVE_CHECKUP = 'PREVENTIVE_CHECKUP',
  /** Vaccination / Immunization */
  VACCINATION = 'VACCINATION',
  /** Chronic disease management */
  CHRONIC_DISEASE = 'CHRONIC_DISEASE',
  /** Maternal health */
  MATERNAL_HEALTH = 'MATERNAL_HEALTH',
  /** Pediatric care */
  PEDIATRIC = 'PEDIATRIC',
  /** Mental health */
  MENTAL_HEALTH = 'MENTAL_HEALTH',
  /** Dental care */
  DENTAL = 'DENTAL',
  /** Ophthalmology */
  OPHTHALMOLOGY = 'OPHTHALMOLOGY',
  /** Dermatology */
  DERMATOLOGY = 'DERMATOLOGY',
  /** Orthopedics */
  ORTHOPEDICS = 'ORTHOPEDICS',
  /** Cardiology */
  CARDIOLOGY = 'CARDIOLOGY',
  /** Neurology */
  NEUROLOGY = 'NEUROLOGY',
  /** Other specialty */
  OTHER = 'OTHER',
}

/**
 * Vital signs measurement unit types
 */
export type VitalUnit =
  | 'mmHg'      // Blood pressure
  | 'bpm'       // Pulse rate
  | '°C'        // Temperature (Celsius)
  | '°F'        // Temperature (Fahrenheit)
  | '%'         // SpO2 percentage
  | 'cm'        // Height
  | 'kg'        // Weight
  | 'kg/m²';    // BMI

/**
 * Individual vital sign reading with metadata
 */
export interface VitalReading<T extends number = number> {
  /** The measured numeric value */
  value: T;
  /** Unit of measurement */
  unit: VitalUnit;
  /** When the reading was taken (ISO 8601) */
  timestamp: string;
  /** Optional: Device/source identifier */
  deviceId?: string;
  /** Optional: Clinician who recorded */
  recordedBy?: string;
  /** Optional: Notes about the reading */
  notes?: string;
}

/**
 * Complete vital signs snapshot
 */
export interface Vitals {
  /** Blood pressure - systolic/diastolic */
  bp?: {
    systolic: VitalReading;
    diastolic: VitalReading;
  };
  /** Heart rate / pulse */
  pulse?: VitalReading;
  /** Body temperature */
  temp?: VitalReading;
  /** Oxygen saturation */
  spo2?: VitalReading;
  /** Height in centimeters */
  height?: VitalReading;
  /** Weight in kilograms */
  weight?: VitalReading;
  /** Body Mass Index (calculated) */
  bmi?: VitalReading;
  /** When the full vitals set was recorded */
  recordedAt: string;
  /** Who recorded the vitals */
  recordedBy: string;
}

/**
 * Consent flags for patient data processing
 * Maps to regulatory requirements (DPDP Act, ABDM, etc.)
 */
export interface ConsentFlags {
  /** Consent for treatment and clinical procedures */
  treatment: boolean;
  /** Consent for sharing data with ABDM ecosystem */
  abdmSharing: boolean;
  /** Consent for research and analytics (anonymized) */
  research: boolean;
  /** Consent for marketing/communications */
  marketing: boolean;
  /** Consent for telemedicine consultations */
  telemedicine: boolean;
  /** Consent for SMS/WhatsApp notifications */
  notifications: boolean;
  /** Consent for AI-assisted diagnosis support */
  aiAssistance: boolean;
  /** Timestamp when consents were recorded (ISO 8601) */
  consentedAt: string;
  /** Version of consent form presented */
  consentVersion: string;
  /** Digital signature / consent reference ID */
  consentRefId?: string;
}

/**
 * Patient demographic and administrative data
 */
export interface PatientDemographics {
  /** Full legal name */
  name: string;
  /** Age in years */
  age: number;
  /** Date of birth (ISO 8601) - optional if age provided */
  dob?: string;
  /** Gender */
  gender: Gender;
  /** Contact phone number */
  phone: Phone;
  /** Alternate/emergency contact phone */
  alternatePhone?: Phone;
  /** Email address */
  email?: string;
  /** Full residential address */
  address: string;
  /** City */
  city?: string;
  /** State */
  state?: string;
  /** PIN code */
  pincode?: string;
  /** Country (default: India) */
  country?: string;
  /** Preferred communication language */
  language: Language;
  /** Emergency contact name */
  emergencyContactName?: string;
  /** Emergency contact relationship */
  emergencyContactRelation?: string;
  /** Emergency contact phone */
  emergencyContactPhone?: Phone;
  /** Blood group */
  bloodGroup?: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';
  /** Known allergies */
  allergies?: string[];
  /** Current medications */
  currentMedications?: string[];
  /** Past medical history summary */
  medicalHistory?: string;
  /** Family medical history */
  familyHistory?: string;
}

/**
 * Clinical encounter data for the current visit
 */
export interface EncounterData {
  /** Unique encounter/visit ID */
  encounterId: string;
  /** Visit reason / chief complaint category */
  visitReason: VisitReason;
  /** Free-text chief complaint */
  chiefComplaint: string;
  /** History of Present Illness (HPI) */
  hpi: string;
  /** Review of systems (ROS) */
  reviewOfSystems?: string;
  /** Physical examination findings */
  physicalExam?: string;
  /** Assessment / Diagnosis */
  assessment?: string;
  /** Plan / Orders */
  plan?: string;
  /** Referral information if applicable */
  referral?: {
    fromFacility: string;
    fromDoctor: string;
    reason: string;
  };
  /** Visit start time (ISO 8601) */
  startedAt: string;
  /** Visit end time (ISO 8601) - set on checkout */
  endedAt?: string;
  /** Current visit status */
  status: 'CHECKED_IN' | 'TRIAGE' | 'CONSULTATION' | 'PROCEDURE' | 'BILLING' | 'COMPLETED' | 'CANCELLED';
  /** Assigned department */
  department?: string;
  /** Assigned doctor/provider */
  providerId?: string;
  /** Queue token for this visit */
  token?: Token;
  /** Estimated wait time in minutes */
  estimatedWaitMinutes?: number;
}

/**
 * ABHA (Ayushman Bharat Health Account) linkage data
 */
export interface ABHAData {
  /** ABHA number (14-digit) */
  abhaNumber: string;
  /** ABHA address (username@abdm) */
  abhaAddress?: string;
  /** Whether ABHA is verified/linked */
  isVerified: boolean;
  /** Verification timestamp (ISO 8601) */
  verifiedAt?: string;
  /** Consent artefact ID for health data sharing */
  consentArtefactId?: string;
  /** Linked health facility IDs */
  linkedFacilities?: string[];
}

/**
 * Complete patient record combining all domains
 * This is the primary type used throughout the intake flow
 */
export interface PatientData {
  /** Unique patient identifier (UHID) */
  uhid: UHID;
  /** ABHA linkage data */
  abha?: ABHAData;
  /** Demographic information */
  demographics: PatientDemographics;
  /** Current encounter data */
  encounter: EncounterData;
  /** Latest vital signs */
  vitals?: Vitals;
  /** Consent flags */
  consent: ConsentFlags;
  /** Record creation timestamp (ISO 8601) */
  createdAt: string;
  /** Last update timestamp (ISO 8601) */
  updatedAt: string;
  /** Soft delete flag */
  isArchived: boolean;
  /** Version for optimistic locking */
  version: number;
}

/**
 * Minimal patient data for queue/list views
 */
export interface PatientSummary {
  uhid: UHID;
  name: string;
  age: number;
  gender: Gender;
  phone: Phone;
  token?: Token;
  visitReason: VisitReason;
  chiefComplaint: string;
  status: EncounterData['status'];
  department?: string;
  estimatedWaitMinutes?: number;
  checkedInAt: string;
}

/**
 * Patient search/filter criteria
 */
export interface PatientSearchCriteria {
  /** Search by UHID */
  uhid?: string;
  /** Search by name (partial match) */
  name?: string;
  /** Search by phone */
  phone?: string;
  /** Search by ABHA number */
  abhaNumber?: string;
  /** Filter by visit status */
  status?: EncounterData['status'][];
  /** Filter by department */
  department?: string;
  /** Filter by date range */
  dateRange?: {
    from: string;
    to: string;
  };
  /** Pagination */
  page?: number;
  limit?: number;
  /** Sort field */
  sortBy?: 'name' | 'checkedInAt' | 'token' | 'status';
  /** Sort order */
  sortOrder?: 'asc' | 'desc';
}

/**
 * Validation result for patient data
 */
export interface ValidationResult<T = unknown> {
  /** Whether validation passed */
  isValid: boolean;
  /** Validated data (if valid) */
  data?: T;
  /** Validation errors (if invalid) */
  errors?: ValidationError[];
}

/**
 * Individual validation error
 */
export interface ValidationError {
  /** Field path (e.g., 'demographics.phone') */
  field: string;
  /** Error code */
  code: string;
  /** Human-readable message */
  message: string;
  /** Invalid value that caused the error */
  value?: unknown;
}

/**
 * Type guard to check if a value is a valid UHID format
 */
export function isValidUHID(value: string): value is UHID {
  return /^UHID-\d{6}$/.test(value);
}

/**
 * Type guard to check if a value is a valid Phone format
 */
export function isValidPhone(value: string): value is Phone {
  const cleaned = value.replace(/\D/g, '');
  return /^[6-9]\d{9}$/.test(cleaned);
}

/**
 * Type guard to check if a value is a valid Token format
 */
export function isValidToken(value: string): value is Token {
  return /^TKN-\d{6}$/.test(value);
}

/**
 * Type guard for Gender enum
 */
export function isValidGender(value: string): value is Gender {
  return Object.values(Gender).includes(value as Gender);
}

/**
 * Type guard for Language enum
 */
export function isValidLanguage(value: string): value is Language {
  return Object.values(Language).includes(value as Language);
}

/**
 * Type guard for VisitReason enum
 */
export function isValidVisitReason(value: string): value is VisitReason {
  return Object.values(VisitReason).includes(value as VisitReason);
}

/**
 * Calculates BMI from height (cm) and weight (kg)
 */
export function calculateBMI(heightCm: number, weightKg: number): number {
  if (heightCm <= 0 || weightKg <= 0) return 0;
  const heightM = heightCm / 100;
  return Math.round((weightKg / (heightM * heightM)) * 10) / 10;
}

/**
 * BMI category classification
 */
export type BMICategory = 'UNDERWEIGHT' | 'NORMAL' | 'OVERWEIGHT' | 'OBESE_CLASS_I' | 'OBESE_CLASS_II' | 'OBESE_CLASS_III';

/**
 * Gets BMI category from BMI value
 */
export function getBMICategory(bmi: number): BMICategory {
  if (bmi < 18.5) return 'UNDERWEIGHT';
  if (bmi < 25) return 'NORMAL';
  if (bmi < 30) return 'OVERWEIGHT';
  if (bmi < 35) return 'OBESE_CLASS_I';
  if (bmi < 40) return 'OBESE_CLASS_II';
  return 'OBESE_CLASS_III';
}

/**
 * Blood pressure category classification
 */
export type BPCategory = 'NORMAL' | 'ELEVATED' | 'HYPERTENSION_STAGE_1' | 'HYPERTENSION_STAGE_2' | 'HYPERTENSIVE_CRISIS';

/**
 * Gets BP category from systolic/diastolic
 */
export function getBPCategory(systolic: number, diastolic: number): BPCategory {
  if (systolic >= 180 || diastolic >= 120) return 'HYPERTENSIVE_CRISIS';
  if (systolic >= 140 || diastolic >= 90) return 'HYPERTENSION_STAGE_2';
  if (systolic >= 130 || diastolic >= 80) return 'HYPERTENSION_STAGE_1';
  if (systolic >= 120 && diastolic < 80) return 'ELEVATED';
  return 'NORMAL';
}

/**
 * Default consent flags (all false except treatment)
 */
export const DEFAULT_CONSENT_FLAGS: Omit<ConsentFlags, 'consentedAt' | 'consentVersion'> = {
  treatment: true,
  abdmSharing: false,
  research: false,
  marketing: false,
  telemedicine: false,
  notifications: true,
  aiAssistance: false,
};

/**
 * Creates a new PatientData with defaults
 */
export function createPatientData(partial: Partial<PatientData> & { demographics: PatientDemographics; encounter: EncounterData }): PatientData {
  const now = new Date().toISOString();