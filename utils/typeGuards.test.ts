import { describe, it, expect, vi } from 'vitest';
import {
  isPatientData,
  isVitals,
  isScannedDocItem,
  sanitizePatientData,
  validateIntakeSessionComplete,
} from './typeGuards';
import type { PatientData, Vitals, ScannedDocItem, IntakeSession } from '../types';

describe('typeGuards', () => {
  describe('isPatientData', () => {
    describe('happy paths', () => {
      it('returns true for valid PatientData with all required fields', () => {
        const validPatient: PatientData = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567',
          email: 'john.doe@example.com',
          address: '123 Main St',
          city: 'Anytown',
          state: 'CA',
          zipCode: '12345',
          emergencyContactName: 'Jane Doe',
          emergencyContactPhone: '555-987-6543',
          insuranceProvider: 'Blue Cross',
          insuranceMemberId: 'BC123456',
          insuranceGroupNumber: 'GRP789',
        };

        expect(isPatientData(validPatient)).toBe(true);
      });

      it('returns true for valid PatientData with minimal required fields', () => {
        const minimalPatient: PatientData = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567',
        };

        expect(isPatientData(minimalPatient)).toBe(true);
      });

      it('returns true for PatientData with optional fields as empty strings', () => {
        const patientWithEmptyOptionals: PatientData = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567',
          email: '',
          address: '',
          city: '',
          state: '',
          zipCode: '',
          emergencyContactName: '',
          emergencyContactPhone: '',
          insuranceProvider: '',
          insuranceMemberId: '',
          insuranceGroupNumber: '',
        };

        expect(isPatientData(patientWithEmptyOptionals)).toBe(true);
      });
    });

    describe('missing required fields', () => {
      it('returns false when firstName is missing', () => {
        const patient = {
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false when lastName is missing', () => {
        const patient = {
          firstName: 'John',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false when dateOfBirth is missing', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false when phone is missing', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for null input', () => {
        expect(isPatientData(null)).toBe(false);
      });

      it('returns false for undefined input', () => {
        expect(isPatientData(undefined)).toBe(false);
      });

      it('returns false for empty object', () => {
        expect(isPatientData({})).toBe(false);
      });

      it('returns false for array input', () => {
        expect(isPatientData([])).toBe(false);
      });

      it('returns false for string input', () => {
        expect(isPatientData('not an object')).toBe(false);
      });

      it('returns false for number input', () => {
        expect(isPatientData(123)).toBe(false);
      });
    });

    describe('invalid phone formats', () => {
      it('returns false for phone with letters', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-ABC-DEFG',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for phone too short', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '123',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for phone too long', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567-890-123',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for empty phone string', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for phone with only special characters', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '---',
        };

        expect(isPatientData(patient)).toBe(false);
      });
    });

    describe('invalid age/dateOfBirth formats', () => {
      it('returns false for invalid date format', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '01-15-1990',
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for future date of birth', () => {
        const futureDate = new Date();
        futureDate.setFullYear(futureDate.getFullYear() + 1);
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: futureDate.toISOString().split('T')[0],
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for date of birth indicating age > 150', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1850-01-15',
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for non-string dateOfBirth', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: new Date('1990-01-15'),
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });

      it('returns false for empty dateOfBirth string', () => {
        const patient = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '',
          phone: '555-123-4567',
        };

        expect(isPatientData(patient)).toBe(false);
      });
    });

    describe('extra fields handling', () => {
      it('returns true for PatientData with extra fields (non-strict)', () => {
        const patientWithExtra = {
          firstName: 'John',
          lastName: 'Doe',
          dateOfBirth: '1990-01-15',
          phone: '555-123-4567',
          extraField: 'should be ignored',
          anotherExtra: 123,
        };

        expect(isPatientData(patientWithExtra)).toBe(true);
      });
    });
  });

  describe('isVitals', () => {
    describe('happy paths', () => {
      it('returns true for valid Vitals with all fields', () => {
        const validVitals: Vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
          painScore: 3,
          weight: 70.5,
          height: 175,
          bmi: 23.0,
        };

        expect(isVitals(validVitals)).toBe(true);
      });

      it('returns true for Vitals with only required fields', () => {
        const minimalVitals: Vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(minimalVitals)).toBe(true);
      });
    });

    describe('blood pressure boundary values', () => {
      it('returns true for minimum valid BP (60/40)', () => {
        const vitals: Vitals = {
          systolicBP: 60,
          diastolicBP: 40,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(true);
      });

      it('returns true for maximum valid BP (250/150)', () => {
        const vitals: Vitals = {
          systolicBP: 250,
          diastolicBP: 150,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(true);
      });

      it('returns false for systolic BP below minimum (59)', () => {
        const vitals = {
          systolicBP: 59,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false for systolic BP above maximum (251)', () => {
        const vitals = {
          systolicBP: 251,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false for diastolic BP below minimum (39)', () => {
        const vitals = {
          systolicBP: 120,
          diastolicBP: 39,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false for diastolic BP above maximum (151)', () => {
        const vitals = {
          systolicBP: 120,
          diastolicBP: 151,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false when diastolic >= systolic', () => {
        const vitals = {
          systolicBP: 100,
          diastolicBP: 100,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false when diastolic > systolic', () => {
        const vitals = {
          systolicBP: 90,
          diastolicBP: 100,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });
    });

    describe('SpO2 boundary values', () => {
      it('returns true for minimum valid SpO2 (50)', () => {
        const vitals: Vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 50,
        };

        expect(isVitals(vitals)).toBe(true);
      });

      it('returns true for maximum valid SpO2 (100)', () => {
        const vitals: Vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 100,
        };

        expect(isVitals(vitals)).toBe(true);
      });

      it('returns false for SpO2 below minimum (49)', () => {
        const vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 49,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false for SpO2 above maximum (101)', () => {
        const vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 101,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false for non-integer SpO2', () => {
        const vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 37.0,
          spo2: 98.5,
        };

        expect(isVitals(vitals)).toBe(false);
      });
    });

    describe('temperature boundary values', () => {
      it('returns true for minimum valid temperature (30°C)', () => {
        const vitals: Vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 30.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(true);
      });

      it('returns true for maximum valid temperature (45°C)', () => {
        const vitals: Vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 45.0,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(true);
      });

      it('returns false for temperature below minimum (29.9°C)', () => {
        const vitals = {
          systolicBP: 120,
          diastolicBP: 80,
          heartRate: 72,
          respiratoryRate: 16,
          temperature: 29.9,
          spo2: 98,
        };

        expect(isVitals(vitals)).toBe(false);
      });

      it('returns false for temperature above maximum (45.1°C)', () => {
        const vit