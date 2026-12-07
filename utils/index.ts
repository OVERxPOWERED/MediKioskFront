/**
 * Core domain type contracts for the patient intake flow.
 * These types align with backend service payloads and OCR service output structures.
 * @packageDocumentation
 */

/**
 * Supported UI languages for the intake flow.
 * - 'en': English
 * - 'hi': Hindi (Devanagari)
 * - 'hinglish': Hindi written in Latin script (transliterated)
 */
export type Language = 'en' | 'hi' | 'hinglish';

/**
 * Enumeration of screen identifiers in the intake flow.
 * Must stay in sync with `screenCatalog.ts` screen definitions.
 */
export enum ScreenId {
  /** Language selection screen */
  LANGUAGE_SELECT = 'LANGUAGE_SELECT',
  /** Patient demographic and identification capture */
  PATIENT_DEMOGRAPHICS = 'PATIENT_DEMOGRAPHICS',
  /** Chief complaint and history of present illness capture */
  CHIEF_COMPLAINT_HPI = 'CHIEF_COMPLAINT_HPI',
  /** Vitals measurement entry */
  VITALS_ENTRY = 'VITALS_ENTRY',
  /** Document scanning and OCR review */
  DOCUMENT_SCAN = 'DOCUMENT_SCAN',
  /** Final review and confirmation before submission */
  REVIEW_CONFIRM = 'REVIEW_CONFIRM',
  /** Submission success / token issuance */
  COMPLETION = 'COMPLETION',
}

/**
 * Patient demographic and identification data.
 * Maps directly to the backend `/api/intake/patient` payload structure.
 */
export interface PatientData {
  /** Full legal name of the patient */
  name: string;
  /** Age in years */
  age: number;
  /** Gender identity: 'M' | 'F' | 'O' | 'P' (Prefer not to say) */
  gender: 'M' | 'F' | 'O' | 'P';
  /** Primary contact phone number (E.164 format preferred) */
  phone: string;
  /** Residential address */
  address: string;
  /** Unique Hospital Identification Number (UHID) */
  uhid: string;
  /** Ayushman Bharat Health Account (ABHA) ID - 14 digit */
  abha?: string;
  /** Queue token number assigned at registration */
  token: string;
  /** Primary reason for visit - chief complaint */
  chiefComplaint: string;
  /** History of Present Illness - free text narrative */
  hpi: string;
}

/**
 * Clinical vitals captured during intake.
 * BMI is a calculated field derived from height and weight.
 * Aligns with backend `/api/intake/vitals` payload.
 */
export interface Vitals {
  /** Blood pressure in "systolic/diastolic" format (mmHg), e.g., "120/80" */
  bp: string;
  /** Heart rate in beats per minute */
  pulse: number;
  /** Peripheral oxygen saturation percentage */
  spo2: number;
  /** Body temperature in Celsius */
  temperature: number;
  /** Height in centimeters */
  height: number;
  /** Weight in kilograms */
  weight: number;
  /** Body Mass Index (kg/m²) - calculated from height and weight */
  bmi: number;
  /** Respiratory rate in breaths per minute */
  respiratoryRate: number;
  /** Pain score on 0-10 numeric rating scale */
  painScore: number;
}

/**
 * Represents a single scanned document item after OCR processing.
 * Matches the structure returned by `ocrService.ts` and stored in IntakeSession.
 */
export interface ScannedDocItem {
  /** Document category: 'prescription' | 'lab_report' | 'discharge_summary' | 'referral' | 'other' */
  docType: 'prescription' | 'lab_report' | 'discharge_summary' | 'referral' | 'other';
  /** Document date in ISO 8601 format (YYYY-MM-DD) */
  date: string;
  /** Issuing clinician or facility name */
  signatory: string;
  /** Clinical impression or diagnosis summary from the document */
  impression: string;
  /** Extracted medication list */
  medications: Array<{
    /** Medication name */
    name: string;
    /** Dosage with units (e.g., "500mg") */
    dosage: string;
    /** Frequency (e.g., "BD", "TDS", "OD") */
    frequency: string;
    /** Duration (e.g., "5 days", "1 month") */
    duration: string;
    /** Route of administration */
    route?: string;
  }>;
  /** Extracted investigation/test results */
  investigations: Array<{
    /** Test name */
    name: string;
    /** Result value with units */
    value: string;
    /** Reference range */
    referenceRange?: string;
    /** Abnormal flag */
    isAbnormal?: boolean;
  }>;
}

/**
 * Complete intake session state aggregating all captured data.
 * Used for React context state management and final submission payload.
 */
export interface IntakeSession {
  /** Patient demographic and identification data */
  patientData: PatientData | null;
  /** Captured vitals */
  vitals: Vitals | null;
  /** Array of scanned and OCR-processed documents */
  scannedDocs: ScannedDocItem[];
  /** Current active screen in the flow */
  currentScreen: ScreenId;
  /** Selected UI language */
  language: Language;
  /** Whether all required steps are complete and ready for submission */
  isComplete: boolean;
}

/**
 * Payload structure for final backend submission.
 * Combines all session data into the shape expected by `/api/intake/submit`.
 */
export interface IntakeSubmissionPayload {
  patient: PatientData;
  vitals: Vitals;
  documents: ScannedDocItem[];
  language: Language;
  submittedAt: string; // ISO 8601 timestamp
}