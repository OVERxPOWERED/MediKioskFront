import { PatientData, VitalsData, ScannedDocItem } from '../types';

export type ScreenId = 
  | 'welcome'
  | 'demographics'
  | 'insurance'
  | 'medicalHistory'
  | 'medications'
  | 'allergies'
  | 'vitals'
  | 'consent'
  | 'review'
  | 'complete';

interface IntakeSessionState {
  sessionId: string;
  currentScreen: ScreenId;
  patientData: Partial<PatientData>;
  completedScreens: ScreenId[];
  startedAt: number;
  lastUpdatedAt: number;
  version: number;
}

const SCREEN_ORDER: ScreenId[] = [
  'welcome',
  'demographics',
  'insurance',
  'medicalHistory',
  'medications',
  'allergies',
  'vitals',
  'consent',
  'review',
  'complete'
];

const STORAGE_KEY = 'intake_session';
const STATE_VERSION = 1;

class IntakeFlowService {
  private state: IntakeSessionState | null = null;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.hydrateFromStorage();
  }

  private generateSessionId(): string {
    return `intake_${Date.now()}_${Math.random().toString(36).substring(2, 11)}`;
  }

  private getInitialPatientData(): Partial<PatientData> {
    return {
      demographics: {
        firstName: '',
        lastName: '',
        dateOfBirth: '',
        sex: '',
        genderIdentity: '',
        phone: '',
        email: '',
        address: {
          street: '',
          city: '',
          state: '',
          zipCode: '',
          country: 'USA'
        },
        preferredLanguage: 'English',
        race: '',
        ethnicity: ''
      },
      insurance: {
        primary: {
          provider: '',
          memberId: '',
          groupNumber: '',
          planName: '',
          subscriberName: '',
          subscriberDOB: '',
          relationship: 'Self',
          effectiveDate: '',
          expirationDate: '',
          copayAmount: 0,
          deductibleAmount: 0,
          deductibleMet: 0
        },
        secondary: null
      },
      medicalHistory: {
        conditions: [],
        surgeries: [],
        familyHistory: [],
        immunizations: [],
        socialHistory: {
          tobaccoUse: 'Never',
          alcoholUse: 'Never',
          drugUse: 'Never',
          exerciseFrequency: 'None',
          dietType: 'Standard'
        }
      },
      medications: [],
      allergies: [],
      vitals: {
        height: 0,
        weight: 0,
        bmi: 0,
        bloodPressure: { systolic: 0, diastolic: 0 },
        heartRate: 0,
        temperature: 0,
        respiratoryRate: 0,
        oxygenSaturation: 0,
        painScore: 0,
        recordedAt: new Date().toISOString(),
        recordedBy: ''
      },
      consents: {
        treatmentConsent: false,
        hipaaAcknowledgment: false,
        financialResponsibility: false,
        communicationConsent: false,
        signedAt: '',
        signedBy: '',
        witnessName: '',
        witnessSignature: ''
      },
      documents: [],
      metadata: {
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        completedAt: '',
        completedBy: '',
        version: 1
      }
    };
  }

  private hydrateFromStorage(): void {
    try {
      const stored = sessionStorage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as IntakeSessionState;
        if (parsed.version === STATE_VERSION && this.isValidState(parsed)) {
          this.state = parsed;
          this.notifyListeners();
          return;
        }
      }
    } catch (error) {
      console.warn('Failed to hydrate intake session from storage:', error);
    }
    this.state = null;
  }

  private isValidState(state: unknown): state is IntakeSessionState {
    if (!state || typeof state !== 'object') return false;
    const s = state as Record<string, unknown>;
    return (
      typeof s.sessionId === 'string' &&
      typeof s.currentScreen === 'string' &&
      SCREEN_ORDER.includes(s.currentScreen as ScreenId) &&
      typeof s.patientData === 'object' &&
      Array.isArray(s.completedScreens) &&
      typeof s.startedAt === 'number' &&
      typeof s.lastUpdatedAt === 'number' &&
      typeof s.version === 'number'
    );
  }

  private persistToStorage(): void {
    if (!this.state) return;
    try {
      this.state.lastUpdatedAt = Date.now();
      this.state.version = STATE_VERSION;
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(this.state));
    } catch (error) {
      console.error('Failed to persist intake session to storage:', error);
    }
  }

  private notifyListeners(): void {
    this.listeners.forEach(listener => listener());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  getState(): IntakeSessionState | null {
    return this.state ? { ...this.state } : null;
  }

  getCurrentScreen(): ScreenId | null {
    return this.state?.currentScreen ?? null;
  }

  getPatientData(): Partial<PatientData> {
    return this.state?.patientData ?? this.getInitialPatientData();
  }

  getCompletedScreens(): ScreenId[] {
    return this.state?.completedScreens ?? [];
  }

  getSessionId(): string | null {
    return this.state?.sessionId ?? null;
  }

  isScreenCompleted(screenId: ScreenId): boolean {
    return this.state?.completedScreens.includes(screenId) ?? false;
  }

  getProgress(): { current: number; total: number; percentage: number } {
    if (!this.state) return { current: 0, total: SCREEN_ORDER.length, percentage: 0 };
    const currentIndex = SCREEN_ORDER.indexOf(this.state.currentScreen);
    const completedCount = this.state.completedScreens.length;
    return {
      current: Math.max(currentIndex, completedCount),
      total: SCREEN_ORDER.length,
      percentage: Math.round((Math.max(currentIndex, completedCount) / SCREEN_ORDER.length) * 100)
    };
  }

  startNewSession(): IntakeSessionState {
    const sessionId = this.generateSessionId();
    const now = Date.now();
    const initialData = this.getInitialPatientData();

    this.state = {
      sessionId,
      currentScreen: 'welcome',
      patientData: initialData,
      completedScreens: [],
      startedAt: now,
      lastUpdatedAt: now,
      version: STATE_VERSION
    };

    this.persistToStorage();
    this.notifyListeners();
    return { ...this.state };
  }

  updatePatientField<K extends keyof PatientData>(field: K, value: PatientData[K]): void {
    if (!this.state) {
      this.startNewSession();
    }
    if (!this.state) return;

    this.state.patientData = {
      ...this.state.patientData,
      [field]: value,
      metadata: {
        ...this.state.patientData.metadata,
        updatedAt: new Date().toISOString(),
        version: (this.state.patientData.metadata?.version ?? 0) + 1
      }
    } as Partial<PatientData>;

    this.persistToStorage();
    this.notifyListeners();
  }

  updateNestedField<T>(path: string, value: T): void {
    if (!this.state) {
      this.startNewSession();
    }
    if (!this.state) return;

    const keys = path.split('.');
    const data = { ...this.state.patientData } as Record<string, unknown>;
    let current: Record<string, unknown> = data;

    for (let i = 0; i < keys.length - 1; i++) {
      const key = keys[i];
      current[key] = { ...(current[key] as Record<string, unknown> ?? {}) };
      current = current[key] as Record<string, unknown>;
    }

    current[keys[keys.length - 1]] = value;

    this.state.patientData = {
      ...data,
      metadata: {
        ...this.state.patientData.metadata,
        updatedAt: new Date().toISOString(),
        version: (this.state.patientData.metadata?.version ?? 0) + 1
      }
    } as Partial<PatientData>;

    this.persistToStorage();
    this.notifyListeners();
  }

  advanceScreen(): ScreenId | null {
    if (!this.state) return null;

    const currentIndex = SCREEN_ORDER.indexOf(this.state.currentScreen);
    if (currentIndex === -1 || currentIndex >= SCREEN_ORDER.length - 1) {
      return this.state.currentScreen;
    }

    if (!this.state.completedScreens.includes(this.state.currentScreen)) {
      this.state.completedScreens = [...this.state.completedScreens, this.state.currentScreen];
    }

    const nextScreen = SCREEN_ORDER[currentIndex + 1];
    this.state.currentScreen = nextScreen;

    this.persistToStorage();
    this.notifyListeners();
    return nextScreen;
  }

  goBack(): ScreenId | null {
    if (!this.state) return null;

    const currentIndex = SCREEN_ORDER.indexOf(this.state.currentScreen);
    if (currentIndex <= 0) return this.state.currentScreen;

    const previousScreen = SCREEN_ORDER[currentIndex - 1];
    this.state.currentScreen = previousScreen;

    this.persistToStorage();
    this.notifyListeners();
    return previousScreen;
  }

  goToScreen(screenId: ScreenId): boolean {
    if (!this.state) return false;
    if (!SCREEN_ORDER.includes(screenId)) return false;

    const currentIndex = SCREEN_ORDER.indexOf(this.state.currentScreen);
    const targetIndex = SCREEN_ORDER.indexOf(screenId);

    if (targetIndex < currentIndex) {
      this.state.currentScreen = screenId;
      this.persistToStorage();
      this.notifyListeners();
      return true;
    }

    for (let i = currentIndex; i < targetIndex; i++) {
      const screen = SCREEN_ORDER[i];
      if (!this.state.completedScreens.includes(screen)) {
        this.state.completedScreens = [...this.state.completedScreens, screen];
      }
    }

    this.state.currentScreen = screenId;
    this.persistToStorage();
    this.notifyListeners();
    return true;
  }

  completeIntake(): PatientData | null {
    if (!this.state) return null;

    const completedData = this.state.patientData as PatientData;
    completedData.metadata = {
      ...completedData.metadata,
      completedAt: new Date().toISOString(),
      completedBy: completedData.demographics?.firstName + ' ' + completedData.demographics?.lastName || 'Patient',
      version: (completedData.metadata?.version ?? 0) + 1
    };

    this.state.currentScreen = 'complete';
    if (!this.state.completedScreens.includes('review')) {
      this.state.completedScreens = [...this.state.completedScreens, 'review'];
    }

    this.persistToStorage();
    this.notifyListeners();
    return completedData;
  }

  getSessionData(): IntakeSessionState | null {
    return this.state ? { ...this.state } : null;
  }

  resetSession(): void {
    this.state = null;
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch (error) {
      console.warn('Failed to clear intake session from storage:', error);
    }
    this.notifyListeners();
  }

  markScreenCompleted(screenId: ScreenId): void {
    if (!this.state) return;
    if (!this.state.completedScreens.includes(screenId)) {
      this.state.completedScreens = [...this.state.completedScreens, screenId];
      this.persistToStorage();
      this.notifyListeners();
    }
  }

  updateVitals(vitals: Partial<VitalsData>): void {
    if (!this.state) {
      this.startNewSession();
    }
    if (!this.state) return;

    this.state.patientData.vitals = {
      ...this.state.patientData.vitals,
      ...vitals,
      recordedAt: new Date().toISOString()
    } as VitalsData;

    this.persistToStorage();
    this.notifyListeners();
  }

  addDocument(document: ScannedDocItem): void {
    if (!this.state) {
      this.startNewSession();
    }
    if (!this.state) return;

    const documents = this.state.patientData.documents ?? [];
    this.state.patientData.documents = [...documents, document];

    this.persistToStorage();
    this.notifyListeners();
  }

  removeDocument(documentId: string): void {
    if (!this.state) return;

    const documents = this.state.patientData.documents ?? [];
    this.state.patientData.documents = documents.filter(doc => doc.id !== documentId);

    this.persistToStorage();
    this.notifyListeners();
  }

  updateConsent(field: keyof PatientData['consents'], value: boolean): void {
    if (!this.state) {
      this.startNewSession();
    }
    if (!this.state) return;

    this.state.patientData.consents = {
      ...this.state.patientData.consents,
      [field]: value
    };

    this.persistToStorage();
    this.notifyListeners();
  }

  canAdvance(): boolean {
    if (!this.state) return false;
    const currentIndex = SCREEN_ORDER.indexOf(this.state.currentScreen);
    return currentIndex < SCREEN_ORDER.length - 1;
  }

  canGoBack(): boolean {
    if (!this.state) return false;
    const currentIndex = SCREEN_ORDER.indexOf(this.state.currentScreen);
    return currentIndex > 0;
  }

  isComplete(): boolean {
    return this.state?.currentScreen === 'complete' ?? false;
  }

  hasActiveSession(): boolean {
    return this.state !== null;
  }
}

export const intakeFlowService = new IntakeFlowService();
export default intakeFlowService;