import type {
  PatientData,
  Vitals,
  ScannedDocItem,
  IntakeSession,
  InsuranceInfo,
  EmergencyContact,
  Allergy,
  Medication,
  MedicalCondition,
} from '../types';
import {
  validateRequired,
  validatePhone,
  validateAge,
  validateBP,
  validateEmail,
  validateDate,
  ValidationResult,
} from './validation';

/**
 * Type guard to check if a value is a valid PatientData object.
 * Performs runtime validation of all required fields and nested objects.
 *
 * @param value - The value to validate
 * @returns True if value is a valid PatientData, false otherwise
 */
export function isPatientData(value: unknown): value is PatientData {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const data = value as Record<string, unknown>;

  // Required string fields
  if (!validateRequired(data.firstName) || typeof data.firstName !== 'string') {
    return false;
  }
  if (!validateRequired(data.lastName) || typeof data.lastName !== 'string') {
    return false;
  }
  if (!validateRequired(data.dateOfBirth) || !validateDate(data.dateOfBirth as string)) {
    return false;
  }

  // Age validation (derived from dateOfBirth)
  const age = calculateAge(data.dateOfBirth as string);
  if (!validateAge(age)) {
    return false;
  }

  // Gender validation
  if (
    !validateRequired(data.gender) ||
    !['male', 'female', 'other', 'prefer_not_to_say'].includes(data.gender as string)
  ) {
    return false;
  }

  // Phone validation
  if (!validateRequired(data.phone) || !validatePhone(data.phone as string)) {
    return false;
  }

  // Email validation (optional but must be valid if present)
  if (data.email !== undefined && data.email !== null && data.email !== '') {
    if (!validateEmail(data.email as string)) {
      return false;
    }
  }

  // Address validation (required object)
  if (!isAddress(data.address)) {
    return false;
  }

  // Insurance validation (optional but must be valid if present)
  if (data.insurance !== undefined && data.insurance !== null) {
    if (!isInsuranceInfo(data.insurance)) {
      return false;
    }
  }

  // Emergency contact validation (required)
  if (!isEmergencyContact(data.emergencyContact)) {
    return false;
  }

  // Arrays validation
  if (!Array.isArray(data.allergies) || !data.allergies.every(isAllergy)) {
    return false;
  }
  if (!Array.isArray(data.medications) || !data.medications.every(isMedication)) {
    return false;
  }
  if (!Array.isArray(data.medicalHistory) || !data.medicalHistory.every(isMedicalCondition)) {
    return false;
  }

  // Optional fields type checks
  if (data.preferredLanguage !== undefined && typeof data.preferredLanguage !== 'string') {
    return false;
  }
  if (data.consentGiven !== undefined && typeof data.consentGiven !== 'boolean') {
    return false;
  }
  if (data.consentTimestamp !== undefined && data.consentTimestamp !== null) {
    if (!validateDate(data.consentTimestamp as string)) {
      return false;
    }
  }

  return true;
}

/**
 * Type guard to check if a value is a valid Vitals object.
 * Validates all vital sign measurements with clinical range checks.
 *
 * @param value - The value to validate
 * @returns True if value is a valid Vitals, false otherwise
 */
export function isVitals(value: unknown): value is Vitals {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const data = value as Record<string, unknown>;

  // Blood pressure validation (required)
  if (!isBloodPressure(data.bloodPressure)) {
    return false;
  }

  // Heart rate validation (required, 30-220 bpm)
  if (
    typeof data.heartRate !== 'number' ||
    !Number.isInteger(data.heartRate) ||
    data.heartRate < 30 ||
    data.heartRate > 220
  ) {
    return false;
  }

  // Temperature validation (required, 90-110°F or 32-43°C)
  if (
    typeof data.temperature !== 'number' ||
    data.temperature < 90 ||
    data.temperature > 110
  ) {
    return false;
  }

  // Respiratory rate validation (required, 5-60 breaths/min)
  if (
    typeof data.respiratoryRate !== 'number' ||
    !Number.isInteger(data.respiratoryRate) ||
    data.respiratoryRate < 5 ||
    data.respiratoryRate > 60
  ) {
    return false;
  }

  // Oxygen saturation validation (required, 70-100%)
  if (
    typeof data.oxygenSaturation !== 'number' ||
    data.oxygenSaturation < 70 ||
    data.oxygenSaturation > 100
  ) {
    return false;
  }

  // Weight validation (optional, in kg, 0.5-500)
  if (data.weight !== undefined && data.weight !== null) {
    if (typeof data.weight !== 'number' || data.weight < 0.5 || data.weight > 500) {
      return false;
    }
  }

  // Height validation (optional, in cm, 30-300)
  if (data.height !== undefined && data.height !== null) {
    if (typeof data.height !== 'number' || data.height < 30 || data.height > 300) {
      return false;
    }
  }

  // Pain scale validation (optional, 0-10)
  if (data.painScale !== undefined && data.painScale !== null) {
    if (
      typeof data.painScale !== 'number' ||
      !Number.isInteger(data.painScale) ||
      data.painScale < 0 ||
      data.painScale > 10
    ) {
      return false;
    }
  }

  // Timestamp validation (required)
  if (!validateRequired(data.timestamp) || !validateDate(data.timestamp as string)) {
    return false;
  }

  return true;
}

/**
 * Type guard to check if a value is a valid ScannedDocItem object.
 * Validates document metadata and file references.
 *
 * @param value - The value to validate
 * @returns True if value is a valid ScannedDocItem, false otherwise
 */
export function isScannedDocItem(value: unknown): value is ScannedDocItem {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const data = value as Record<string, unknown>;

  // Required fields
  if (!validateRequired(data.id) || typeof data.id !== 'string') {
    return false;
  }
  if (!validateRequired(data.fileName) || typeof data.fileName !== 'string') {
    return false;
  }
  if (!validateRequired(data.mimeType) || typeof data.mimeType !== 'string') {
    return false;
  }
  if (!validateRequired(data.size) || typeof data.size !== 'number' || data.size < 0) {
    return false;
  }
  if (!validateRequired(data.uploadedAt) || !validateDate(data.uploadedAt as string)) {
    return false;
  }

  // Document type validation
  const validDocTypes = [
    'insurance_card',
    'photo_id',
    'referral',
    'lab_results',
    'imaging',
    'consent_form',
    'other',
  ];
  if (
    !validateRequired(data.documentType) ||
    !validDocTypes.includes(data.documentType as string)
  ) {
    return false;
  }

  // Optional fields
  if (data.description !== undefined && typeof data.description !== 'string') {
    return false;
  }
  if (data.ocrText !== undefined && typeof data.ocrText !== 'string') {
    return false;
  }
  if (data.thumbnailUrl !== undefined && typeof data.thumbnailUrl !== 'string') {
    return false;
  }

  return true;
}

/**
 * Type guard to check if a value is a valid IntakeSession object.
 * Validates session state, progress, and all nested data structures.
 *
 * @param value - The value to validate
 * @returns True if value is a valid IntakeSession, false otherwise
 */
export function isIntakeSession(value: unknown): value is IntakeSession {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const data = value as Record<string, unknown>;

  // Required fields
  if (!validateRequired(data.id) || typeof data.id !== 'string') {
    return false;
  }
  if (!validateRequired(data.patientId) || typeof data.patientId !== 'string') {
    return false;
  }

  // Status validation
  const validStatuses = [
    'started',
    'demographics',
    'insurance',
    'medical_history',
    'vitals',
    'documents',
    'review',
    'completed',
    'abandoned',
  ];
  if (!validateRequired(data.status) || !validStatuses.includes(data.status as string)) {
    return false;
  }

  // Current step validation
  if (typeof data.currentStep !== 'number' || data.currentStep < 0 || data.currentStep > 6) {
    return false;
  }

  // Patient data validation (required when past demographics step)
  if (data.currentStep > 0) {
    if (!isPatientData(data.patientData)) {
      return false;
    }
  } else if (data.patientData !== undefined && data.patientData !== null) {
    if (!isPatientData(data.patientData)) {
      return false;
    }
  }

  // Vitals validation (required when past vitals step)
  if (data.currentStep > 4) {
    if (!isVitals(data.vitals)) {
      return false;
    }
  } else if (data.vitals !== undefined && data.vitals !== null) {
    if (!isVitals(data.vitals)) {
      return false;
    }
  }

  // Documents validation
  if (!Array.isArray(data.documents) || !data.documents.every(isScannedDocItem)) {
    return false;
  }

  // Timestamps
  if (!validateRequired(data.startedAt) || !validateDate(data.startedAt as string)) {
    return false;
  }
  if (data.updatedAt !== undefined && data.updatedAt !== null) {
    if (!validateDate(data.updatedAt as string)) {
      return false;
    }
  }
  if (data.completedAt !== undefined && data.completedAt !== null) {
    if (!validateDate(data.completedAt as string)) {
      return false;
    }
  }

  // Metadata validation
  if (data.metadata !== undefined && data.metadata !== null) {
    if (!isSessionMetadata(data.metadata)) {
      return false;
    }
  }

  return true;
}

/**
 * Sanitizes patient data by stripping unknown fields and coercing types.
 * Returns a clean PatientData object safe for storage and processing.
 *
 * @param data - Raw patient data input
 * @returns Sanitized PatientData object
 * @throws Error if required fields are missing or invalid
 */
export function sanitizePatientData(data: unknown): PatientData {
  if (!data || typeof data !== 'object') {
    throw new Error('Patient data must be an object');
  }

  const raw = data as Record<string, unknown>;
  const sanitized: Partial<PatientData> = {};

  // Required string fields - coerce to string and trim
  sanitized.firstName = String(raw.firstName ?? '').trim();
  sanitized.lastName = String(raw.lastName ?? '').trim();

  // Date of birth - validate and normalize
  if (!validateRequired(raw.dateOfBirth) || !validateDate(raw.dateOfBirth as string)) {
    throw new Error('Valid date of birth is required');
  }
  sanitized.dateOfBirth = normalizeDate(raw.dateOfBirth as string);

  // Gender - validate against enum
  const gender = String(raw.gender ?? '').toLowerCase();
  const validGenders = ['male', 'female', 'other', 'prefer_not_to_say'];
  if (!validGenders.includes(gender)) {
    throw new Error('Invalid gender value');
  }
  sanitized.gender = gender as PatientData['gender'];

  // Phone - sanitize and validate
  const phone = String(raw.phone ?? '').replace(/\D/g, '');
  if (!validatePhone(phone)) {
    throw new Error('Valid phone number is required');
  }
  sanitized.phone = formatPhone(phone);

  // Email - optional, sanitize if present
  if (raw.email !== undefined && raw.email !== null && raw.email !== '') {
    const email = String(raw.email).trim().toLowerCase();
    if (!validateEmail(email)) {
      throw new Error('Invalid email format');
    }
    sanitized.email = email;
  }

  // Address - sanitize nested object
  sanitized.address = sanitizeAddress(raw.address);

  // Insurance - optional, sanitize if present
  if (raw.insurance !== undefined && raw.insurance !== null) {
    sanitized.insurance = sanitizeInsuranceInfo(raw.insurance);
  }

  // Emergency contact - required
  sanitized.emergencyContact = sanitizeEmergencyContact(raw.emergencyContact);

  // Arrays - sanitize each item
  sanitized.allergies = Array.isArray(raw.allergies)
    ? raw.allergies.map(sanitizeAllergy).filter(Boolean) as Allergy[]
    : [];

  sanitized.medications = Array.isArray(raw.medications)
    ? raw.medications.map(sanitizeMedication).filter(Boolean) as Medication[]
    : [];

  sanitized.medicalHistory = Array.isArray(raw.medicalHistory)
    ? raw.medicalHistory.map(sanitizeMedicalCondition).filter(Boolean) as MedicalCondition[]
    : [];

  // Optional fields
  if (raw.preferredLanguage !== undefined && raw.preferredLanguage !== null) {
    sanitized.preferredLanguage = String(raw.preferredLanguage).trim();
  }

  if (raw.consentGiven !== undefined) {
    sanitized.consentGiven = Boolean(raw.consentGiven);
  }

  if (raw.consentTimestamp !== undefined && raw.consentTimestamp !== null) {
    if (!validateDate(raw.consentTimestamp as string)) {
      throw new Error('Invalid consent timestamp');
    }
    sanitized.consentTimestamp = normalizeDate(raw.consentTimestamp as string);
  }

  // Final validation
  if (!isPatientData(sanitized)) {
    throw new Error('Sanitized patient data failed validation');
  }

  return sanitized;
}

/**
 * Validates that an intake session is complete per clinical rules.
 * Checks all required fields based on session status and step progression.
 *
 * @param session - The intake session to validate
 * @returns ValidationResult with success status and any error messages
 */
export function validateIntakeSessionComplete(session: IntakeSession): ValidationResult {
  const errors: string[] = [];

  // Basic session validation
  if (!isIntakeSession(session)) {
    return { isValid: false, errors: ['Invalid session structure'] };
  }

  // Status must be completed or review for final validation
  if (session.status !== 'completed' && session.status !== 'review') {
    errors.push(`Session cannot be validated in status: ${session.status}`);
  }

  // Patient data completeness
  if (!session.patientData) {
    errors.push('Patient data is required');
  } else {
    const patientErrors = validatePatientDataComplete(session.patientData);
    errors.push(...patientErrors);
  }

  // Vitals completeness (required for clinical intake)
  if (!session.vitals) {
    errors.push('Vitals are required for clinical intake');
  } else {
    const vitalsErrors = validateVitalsComplete(session.vitals);
    errors.push(...vitalsErrors);
  }

  // Document requirements
  const requiredDocTypes = ['insurance_card', 'photo_id', 'consent_form'];
  const uploadedDocTypes = session.documents.map((d) => d.documentType);
  for (const requiredType of requiredDocTypes) {
    if (!uploadedDocTypes.includes(requiredType)) {
      errors.push(`Required document missing: ${requiredType}`);
    }
  }

  // Consent verification
  if (session.patientData && !session.patientData.consentGiven) {
    errors.push('Patient consent is required');
  }

  // Session timing validation
  if (session.completedAt && session.startedAt) {
    const duration = new Date(session.completedAt).getTime() - new Date(session.startedAt).getTime();
    if (duration < 60000) {
      // Less than 1 minute
      errors.push('Session completed too quickly - possible data integrity issue');
    }
  }

  return {
    isValid: errors.length === 0,
    errors: errors.length > 0 ? errors : undefined,
  };
}

// ============================================================================
// Helper type guards for nested objects