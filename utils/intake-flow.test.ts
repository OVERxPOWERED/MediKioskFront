import { describe, it, expect, vi, beforeEach, afterEach, beforeAll, afterAll } from 'vitest';
import { setupServer } from 'msw/node';
import { http, HttpResponse, delay } from 'msw';
import { render, screen, waitFor, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import React from 'react';

// Types and interfaces
interface PatientData {
  firstName: string;
  lastName: string;
  dateOfBirth: string;
  gender: 'male' | 'female' | 'other';
  phone: string;
  email?: string;
  address?: string;
  emergencyContact?: {
    name: string;
    phone: string;
    relationship: string;
  };
  insurance?: {
    provider: string;
    policyNumber: string;
    groupNumber?: string;
  };
  medicalHistory?: string[];
  allergies?: string[];
  currentMedications?: string[];
  documents?: File[];
}

interface IntakeResponse {
  queueToken: string;
  uhid: string;
  status: 'pending' | 'processing' | 'completed';
  estimatedWaitTime: number;
}

interface ValidationError {
  field: string;
  message: string;
  code: string;
}

interface ApiError {
  status: number;
  message: string;
  errors?: ValidationError[];
}

// Mock service implementations
const mockGeminiLiveService = {
  initialize: vi.fn(),
  startSession: vi.fn(),
  endSession: vi.fn(),
  sendMessage: vi.fn(),
  onTranscript: vi.fn(),
  isAvailable: vi.fn(() => true),
};

const mockOCRService = {
  scanDocument: vi.fn(),
  extractText: vi.fn(),
  processImage: vi.fn(),
  isAvailable: vi.fn(() => true),
};

const mockOfflineQueue = {
  enqueue: vi.fn(),
  dequeue: vi.fn(),
  getAll: vi.fn(() => []),
  clear: vi.fn(),
  size: vi.fn(() => 0),
  persist: vi.fn(),
  restore: vi.fn(),
};

// MSW Handlers
const intakeHandlers = [
  http.post('/api/v1/doctor/patients/intake/', async ({ request }) => {
    await delay(100);
    
    const body = await request.json() as PatientData;
    
    // Validation
    const errors: ValidationError[] = [];
    
    if (!body.firstName || body.firstName.trim().length === 0) {
      errors.push({ field: 'firstName', message: 'First name is required', code: 'REQUIRED' });
    }
    if (!body.lastName || body.lastName.trim().length === 0) {
      errors.push({ field: 'lastName', message: 'Last name is required', code: 'REQUIRED' });
    }
    if (!body.dateOfBirth) {
      errors.push({ field: 'dateOfBirth', message: 'Date of birth is required', code: 'REQUIRED' });
    } else {
      const dob = new Date(body.dateOfBirth);
      const today = new Date();
      const age = today.getFullYear() - dob.getFullYear();
      const monthDiff = today.getMonth() - dob.getMonth();
      const dayDiff = today.getDate() - dob.getDate();
      const actualAge = monthDiff < 0 || (monthDiff === 0 && dayDiff < 0) ? age - 1 : age;
      
      if (actualAge < 0) {
        errors.push({ field: 'dateOfBirth', message: 'Date of birth cannot be in the future', code: 'INVALID_DATE' });
      }
      if (actualAge > 150) {
        errors.push({ field: 'dateOfBirth', message: 'Age cannot exceed 150 years', code: 'MAX_AGE_EXCEEDED' });
      }
      if (actualAge < 0) {
        errors.push({ field: 'dateOfBirth', message: 'Patient must be at least 0 years old', code: 'MIN_AGE_NOT_MET' });
      }
    }
    if (!body.gender || !['male', 'female', 'other'].includes(body.gender)) {
      errors.push({ field: 'gender', message: 'Valid gender is required', code: 'INVALID_GENDER' });
    }
    if (!body.phone || !/^\+?[\d\s\-\(\)]{10,}$/.test(body.phone)) {
      errors.push({ field: 'phone', message: 'Valid phone number is required', code: 'INVALID_PHONE' });
    }
    if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
      errors.push({ field: 'email', message: 'Invalid email format', code: 'INVALID_EMAIL' });
    }
    
    if (errors.length > 0) {
      return HttpResponse.json(
        { status: 400, message: 'Validation failed', errors },
        { status: 400 }
      );
    }
    
    // Simulate network error for testing retry logic
    const shouldFail = request.headers.get('x-test-failure') === 'true';
    if (shouldFail) {
      return HttpResponse.json(
        { status: 503, message: 'Service temporarily unavailable' },
        { status: 503 }
      );
    }
    
    // Success response
    const queueToken = `QT-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
    const uhid = `UHID-${Date.now()}-${Math.random().toString(36).substr(2, 6).toUpperCase()}`;
    
    return HttpResponse.json({
      queueToken,
      uhid,
      status: 'pending',
      estimatedWaitTime: Math.floor(Math.random() * 30) + 5,
    } as IntakeResponse);
  }),
  
  http.get('/api/v1/doctor/patients/intake/:queueToken/status', async ({ params }) => {
    await delay(50);
    return HttpResponse.json({
      queueToken: params.queueToken,
      status: 'completed',
      position: 0,
    });
  }),
];

// Test server setup
const server = setupServer(...intakeHandlers);

beforeAll(() => server.listen({ onUnhandledRequest: 'error' }));
afterAll(() => server.close());
afterEach(() => {
  server.resetHandlers();
  vi.clearAllMocks();
  mockOfflineQueue.clear();
});

// Mock React components for testing
const IntakeForm: React.FC<{
  onSubmit: (data: PatientData) => Promise<IntakeResponse>;
  onError: (error: ApiError) => void;
  isLoading?: boolean;
}> = ({ onSubmit, onError, isLoading }) => {
  const [formData, setFormData] = React.useState<PatientData>({
    firstName: '',
    lastName: '',
    dateOfBirth: '',
    gender: 'male',
    phone: '',
  });
  
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const result = await onSubmit(formData);
      return result;
    } catch (err) {
      onError(err as ApiError);
    }
  };
  
  return (
    <form onSubmit={handleSubmit} data-testid="intake-form">
      <input
        data-testid="first-name"
        value={formData.firstName}
        onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
        placeholder="First Name"
        required
      />
      <input
        data-testid="last-name"
        value={formData.lastName}
        onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
        placeholder="Last Name"
        required
      />
      <input
        data-testid="date-of-birth"
        type="date"
        value={formData.dateOfBirth}
        onChange={(e) => setFormData({ ...formData, dateOfBirth: e.target.value })}
        required
      />
      <select
        data-testid="gender"
        value={formData.gender}
        onChange={(e) => setFormData({ ...formData, gender: e.target.value as 'male' | 'female' | 'other' })}
      >
        <option value="male">Male</option>
        <option value="female">Female</option>
        <option value="other">Other</option>
      </select>
      <input
        data-testid="phone"
        value={formData.phone}
        onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
        placeholder="Phone"
        required
      />
      <input
        data-testid="email"
        value={formData.email || ''}
        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
        placeholder="Email"
      />
      <button type="submit" disabled={isLoading} data-testid="submit-btn">
        {isLoading ? 'Submitting...' : 'Submit'}
      </button>
    </form>
  );
};

const IntakeFlow: React.FC = () => {
  const [result, setResult] = React.useState<IntakeResponse | null>(null);
  const [error, setError] = React.useState<ApiError | null>(null);
  const [isLoading, setIsLoading] = React.useState(false);
  const [retryCount, setRetryCount] = React.useState(0);
  
  const submitIntake = async (data: PatientData): Promise<IntakeResponse> => {
    setIsLoading(true);
    setError(null);
    
    const maxRetries = 3;
    let lastError: ApiError | null = null;
    
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const response = await fetch('/api/v1/doctor/patients/intake/', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });
        
        if (!response.ok) {
          const errorData = await response.json();
          throw { status: response.status, message: errorData.message, errors: errorData.errors };
        }
        
        const intakeResult = await response.json();
        setResult(intakeResult);
        setIsLoading(false);
        return intakeResult;
      } catch (err) {
        lastError = err as ApiError;
        if (attempt < maxRetries && (err as ApiError).status >= 500) {
          setRetryCount(attempt + 1);
          await new Promise(resolve => setTimeout(resolve, 1000 * Math.pow(2, attempt)));
          continue;
        }
        break;
      }
    }
    
    // Offline queue fallback
    if (lastError && lastError.status >= 500) {
      await mockOfflineQueue.enqueue(data);
      mockOfflineQueue.persist();
    }
    
    setError(lastError);
    setIsLoading(false);
    throw lastError;
  };
  
  const handleGeminiFallback = async () => {
    if (!mockGeminiLiveService.isAvailable()) {
      // Fallback to text-based intake
      return { mode: 'text', available: false };
    }
    await mockGeminiLiveService.initialize();
    return { mode: 'voice', available: true };
  };
  
  const handleOCRScan = async (file: File) => {
    if (!mockOCRService.isAvailable()) {
      throw new Error('OCR service unavailable');
    }
    const result = await mockOCRService.scanDocument(file);
    return mockOCRService.extractText(result);
  };
  
  return (
    <div data-testid="intake-flow">
      <IntakeForm
        onSubmit={submitIntake}
        onError={setError}
        isLoading={isLoading}
      />
      {result && (
        <div data-testid="success-result">
          <span data-testid="queue-token">{result.queueToken}</span>
          <span data-testid="uhid">{result.uhid}</span>
          <span data-testid="status">{result.status}</span>
        </div>
      )}
      {error && (
        <div data-testid="error-display" role="alert">
          <span data-testid="error-message">{error.message}</span>
          {error.errors?.map((e, i) => (
            <span key={i} data-testid={`error-${e.field}`}>{e.message}</span>
          ))}
        </div>
      )}
      {retryCount > 0 && (
        <span data-testid="retry-count">Retries: {retryCount}</span>
      )}
      <button 
        data-testid="gemini-fallback-btn" 
        onClick={handleGeminiFallback}
      >
        Try Gemini Live
      </button>
      <input
        type="file"
        data-testid="ocr-file-input"
        onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) {
            try {
              await handleOCRScan(file);
            } catch (err) {
              setError({ status: 500, message: (err as Error).message });
            }
          }
        }}
      />
    </div>
  );
};

describe('Intake Flow Integration Tests', () => {
  const validPatientData: PatientData = {
    firstName: 'John',
    lastName: 'Doe',
    dateOfBirth: '1990-01-15',
    gender: 'male',
    phone: '+1-555-123-4567',
    email: 'john.doe@example.com',
    address: '123 Main St, City, State 12345',
    emergencyContact: {
      name: 'Jane Doe',
      phone: '+1-555-987-6543',
      relationship: 'spouse',
    },
    insurance: {
      provider: 'Blue Cross',
      policyNumber: 'BC123456789',
      groupNumber: 'GRP001',
    },
    medicalHistory: ['Hypertension', 'Diabetes Type 2'],
    allergies: ['Penicillin', 'Latex'],
    currentMedications: ['Metformin', 'Lisinopril'],
  };

  describe('Successful Intake Submission', () => {
    it('should return queue_token and uhid on successful submission', async () => {
      const user = userEvent.setup();
      render(<IntakeFlow />);
      
      await user.type(screen.getByTestId('first-name'), validPatientData.firstName);
      await user.type(screen.getByTestId('last-name'), validPatientData.lastName);
      await user.type(screen.getByTestId('date-of-birth'), validPatientData.dateOfBirth);
      await user.selectOptions(screen.getByTestId('gender'), validPatientData.gender);
      await user.type(screen.getByTestId('phone'), validPatientData.phone);
      await user.type(screen.getByTestId('email'), validPatientData.email || '');
      
      await user.click(screen.getByTestId('submit-btn'));
      
      await waitFor(() => {
        expect(screen.getByTestId('queue-token')).toHaveTextContent(/^QT-/);
        expect(screen.getByTestId('uhid')).toHaveTextContent(/^UHID-/);
        expect(screen.getByTestId('status')).toHaveTextContent('pending');
      });
    });

    it('should handle minimal required fields only', async () => {
      const user = userEvent.setup();
      render(<IntakeFlow />);
      
      const minimalData = {
        firstName: 'Jane',
        lastName: 'Smith',
        dateOfBirth: '1985-06-20',
        gender: 'female' as const,
        phone: '+15551112222',
      };
      
      await user.type(screen.getByTestId('first-name'), minimalData.firstName);
      await user.type(screen.getByTestId('last-name'), minimalData.lastName);
      await user.type(screen.getByTestId('date-of-birth'), minimalData.dateOfBirth);
      await user.selectOptions(screen.getByTestId('gender'), minimalData.gender);
      await user.type(screen.getByTestId('phone'), minimalData.phone);
      
      await user.click(screen.getByTestId('submit-btn'));
      
      await waitFor(() => {
        expect(screen.getByTestId('queue-token')).toBeInTheDocument();
        expect(screen.getByTestId('uhid')).toBeInTheDocument();
      });
    });
  });

  describe('Validation Errors', () => {
    it('should show validation errors for missing required fields', async () => {
      const user = userEvent.setup();
      render(<IntakeFlow />);
      
      await user.click(screen.getByTestId('submit-btn'));
      
      await waitFor(() => {
        expect(screen.getByTestId('error-display')).toBeInTheDocument();
        expect(screen.getByTestId