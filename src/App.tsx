import React, { useState, useEffect, useRef, useCallback, Component, ErrorInfo, ReactNode } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  Stethoscope, 
  X, 
  AlertTriangle, 
  FileCheck,
  Volume2,
  CheckCircle,
  Loader2,
  XCircle
} from 'lucide-react';

import { ScreenId, PatientData, IntakeScreen } from './types';
import { Header } from './components/common/Header';
import { VoiceOrb } from './components/common/VoiceOrb';
import { DualCaptions } from './components/common/DualCaptions';
import { CameraPipWidget } from './components/common/CameraPipWidget';
import { ScreenFooter } from './components/common/ScreenFooter';

import { 
  SCREEN_CATALOG, 
  ALL_51_SCREENS, 
  getScreenNum, 
  getScreenMeta 
} from './utils/screenCatalog';

import { ScreenGroup1to4 } from './components/screens/ScreenGroup1to4';
import { ScreenGroup5to11 } from './components/screens/ScreenGroup5to11';
import { ScreenGroup12to18 } from './components/screens/ScreenGroup12to18';
import { ScreenGroup19to27 } from './components/screens/ScreenGroup19to27';
import { ScreenGroup28to33 } from './components/screens/ScreenGroup28to33';
import { ScreenGroup34to43 } from './components/screens/ScreenGroup34to43';
import { ScreenGroup44to51 } from './components/screens/ScreenGroup44to51';

import { GeminiLiveService } from './services/geminiLiveService';
import { GeminiOCRService } from './services/ocrService';
import { submitPatientIntake, BackendSubmitResponse } from './services/backendService';
import { VoiceAgentService } from './services/voiceAgentService';
import { IntakeFlowService } from './services/intakeFlowService';

import './index.css';

interface AppState {
  currentScreenIndex: number;
  patientData: PatientData;
  isSubmitting: boolean;
  submitError: string | null;
  submitSuccess: BackendSubmitResponse | null;
  showDoctorModal: boolean;
  typedComplaint: string;
  hisPushStatus: 'idle' | 'pushing' | 'synced';
  isLiveListening: boolean;
  voiceState: 'idle' | 'listening' | 'speaking' | 'processing';
  liveTranscript: string;
  hasWokenAudio: boolean;
  skipMeasurements: boolean;
  currentTime: string;
  currentDate: string;
  selectedLanguage: string;
}

interface AppProps {}

class ErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { hasError: boolean; error: Error | null }> {
  constructor(props: { children: ReactNode; fallback: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('ErrorBoundary caught an error:', error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

const SuccessModal: React.FC<{ 
  data: BackendSubmitResponse; 
  onClose: () => void;
  onPrint: () => void;
}> = ({ data, onClose, onPrint }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="success-title"
    >
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100"
      >
        <div className="bg-gradient-to-r from-emerald-500 to-teal-600 px-6 py-4">
          <div className="flex items-center justify-center gap-3">
            <CheckCircle className="w-8 h-8 text-white" />
            <h2 id="success-title" className="text-xl font-semibold text-white">Intake Submitted Successfully</h2>
          </div>
        </div>
        
        <div className="p-6 space-y-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-3 text-emerald-800">
              <FileCheck className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-medium">Queue Token</p>
                <p className="text-2xl font-mono font-bold tracking-wider">{data.queue_token}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 text-emerald-800">
              <Sparkles className="w-5 h-5 flex-shrink-0" />
              <div>
                <p className="font-medium">UHID</p>
                <p className="text-xl font-mono font-bold">{data.uhid}</p>
              </div>
            </div>
            {data.estimated_wait_minutes && (
              <div className="flex items-center gap-3 text-emerald-800">
                <Loader2 className="w-5 h-5 flex-shrink-0 animate-spin" />
                <div>
                  <p className="font-medium">Estimated Wait</p>
                  <p className="text-xl font-bold">{data.estimated_wait_minutes} minutes</p>
                </div>
              </div>
            )}
          </div>

          <p className="text-center text-gray-600 text-sm">
            Please proceed to the waiting area. Your token will be displayed on the queue screen.
          </p>

          <div className="flex gap-3 pt-2">
            <button
              onClick={onPrint}
              className="flex-1 bg-gray-100 hover:bg-gray-200 text-gray-800 font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
            >
              <span className="text-lg">🖨</span>
              Print Token
            </button>
            <button
              onClick={onClose}
              className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-xl transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

const ErrorModal: React.FC<{ 
  message: string; 
  onClose: () => void;
  onRetry?: () => void;
}> = ({ message, onClose, onRetry }) => {
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.95 }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="error-title"
    >
      <motion.div
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="w-full max-w-md bg-white rounded-2xl shadow-2xl overflow-hidden border border-gray-100"
      >
        <div className="bg-gradient-to-r from-red-500 to-rose-600 px-6 py-4">
          <div className="flex items-center justify-center gap-3">
            <XCircle className="w-8 h-8 text-white" />
            <h2 id="error-title" className="text-xl font-semibold text-white">Submission Failed</h2>
          </div>
        </div>
        
        <div className="p-6 space-y-4">
          <div className="bg-red-50 border border-red-200 rounded-xl p-4 text-red-800">
            <AlertTriangle className="w-6 h-6 mb-2" />
            <p>{message}</p>
          </div>

          <div className="flex gap-3 pt-2">
            {onRetry && (
              <button
                onClick={onRetry}
                className="flex-1 bg-primary-600 hover:bg-primary-700 text-white font-medium py-3 px-4 rounded-xl transition-colors flex items-center justify-center gap-2"
              >
                <Loader2 className="w-5 h-5" />
                Retry
              </button>
            )}
            <button
              onClick={onClose}
              className={`flex-1 ${onRetry ? 'bg-gray-100 hover:bg-gray-200 text-gray-800' : 'bg-primary-600 hover:bg-primary-700 text-white'} font-medium py-3 px-4 rounded-xl transition-colors`}
            >
              {onRetry ? 'Cancel' : 'OK'}
            </button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  );
};

export default function App() {
  const [state, setState] = useState<AppState>({
    currentScreenIndex: 0,
    patientData: {
      name: 'Rohit Mehta',
      age: 38,
      gender: 'Male',
      phone: '+91 98765 43210',
      uhid: 'HSP123456',
      abha: '91-4521-8890-1234',
      address: 'Bengaluru, Karnataka',
      token: 'A1054',
      chiefComplaint: 'Cold and runny nose since 2 days',
      hpi: 'Patient reports runny nose and nasal congestion for 2 days. Mild scratchy throat.',
      vitals: {
        bp: '118/78 mmHg',
        bpSource: 'kiosk_device · Today 10:24 AM',
        spo2: '98%',
        pulse: '72 bpm',
        bloodGroup: 'B+ (Self-reported)'
      },
      ayush: {
        prakriti: 'Vata-Kapha',
        agni: 'Mandagni (Mildly impaired digestive fire)',
        koshtha: 'Madhyama'
      },
      redFlags: [
        { symptom: 'Runny nose with mild congestion', severity: 'Low Risk (OPD Routine)', badgeType: 'amber' }
      ],
      documents: [
        {
          docId: 'DOC-2026-8941',
          docType: 'Doctor Prescription (Prior Visit)',
          subtitle: 'General Medicine OPD · 2 Pages',
          pages: 2,
          date: '12 Aug 2026',
          impression: 'Acute upper respiratory tract infection. Cetirizine 10mg OD, Paracetamol 650mg TDS PRN, Steam inhalation.',
          signatory: 'Dr. Rajesh K. Mehta, MBBS, MD',
          previewUrl: '/assets/scanner_graphic.png'
        }
      ]
    },
    isSubmitting: false,
    submitError: null,
    submitSuccess: null,
    showDoctorModal: false,
    typedComplaint: 'Cold and runny nose',
    hisPushStatus: 'idle',
    isLiveListening: false,
    voiceState: 'idle',
    liveTranscript: '',
    hasWokenAudio: false,
    skipMeasurements: false,
    currentTime: '10:24 AM',
    currentDate: new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
    selectedLanguage: 'English'
  });

  const geminiLiveRef = useRef<GeminiLiveService | null>(null);
  const geminiOcrRef = useRef<GeminiOCRService | null>(null);
  const voiceAgentRef = useRef<VoiceAgentService | null>(null);
  const intakeFlowRef = useRef<IntakeFlowService | null>(null);

  const updateState = useCallback((partial: Partial<AppState>) => {
    setState(prev => ({ ...prev, ...partial }));
  }, []);

  const currentScreenId = ALL_51_SCREENS[state.currentScreenIndex] || 's1';
  const currentScreenMeta = getScreenMeta(currentScreenId);
  const currentScreenNum = getScreenNum(currentScreenId);

  useEffect(() => {
    const initServices = async () => {
      try {
        geminiLiveRef.current = new GeminiLiveService();
        geminiOcrRef.current = new GeminiOCRService();
        voiceAgentRef.current = new VoiceAgentService();
        intakeFlowRef.current = new IntakeFlowService({
          geminiLive: geminiLiveRef.current,
          geminiOcr: geminiOcrRef.current,
          voiceAgent: voiceAgentRef.current,
          onStateChange: updateState,
          patientData: state.patientData
        });

        await intakeFlowRef.current.initialize();
        
        const interval = setInterval(() => {
          updateState({
            currentTime: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
            currentDate: new Date().toLocaleDateString('en-IN', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })
          });
        }, 1000);

        return () => clearInterval(interval);
      } catch (error) {
        console.error('Failed to initialize services:', error);
        updateState({ submitError: 'Failed to initialize kiosk services. Please contact support.' });
      }
    };

    initServices();

    return () => {
      geminiLiveRef.current?.disconnect();
      voiceAgentRef.current?.cleanup();
      intakeFlowRef.current?.cleanup();
    };
  }, [updateState]);

  const navigateToScreen = useCallback((index: number) => {
    const clampedIndex = Math.max(0, Math.min(index, ALL_51_SCREENS.length - 1));
    updateState({ currentScreenIndex: clampedIndex });
    intakeFlowRef.current?.onScreenChange(ALL_51_SCREENS[clampedIndex]);
  }, [updateState]);

  const goNext = useCallback(() => {
    if (state.currentScreenIndex < ALL_51_SCREENS.length - 1) {
      navigateToScreen(state.currentScreenIndex + 1);
    }
  }, [state.currentScreenIndex, navigateToScreen]);

  const goPrevious = useCallback(() => {
    if (state.currentScreenIndex > 0) {
      navigateToScreen(state.currentScreenIndex - 1);
    }
  }, [state.currentScreenIndex, navigateToScreen]);

  const handlePatientDataUpdate = useCallback((updates: Partial<PatientData>) => {
    updateState({
      patientData: { ...state.patientData, ...updates }
    });
    intakeFlowRef.current?.updatePatientData(updates);
  }, [state.patientData, updateState]);

  const validatePatientData = useCallback((data: PatientData): string[] => {
    const errors: string[] = [];
    if (!data.name?.trim()) errors.push('Patient name is required');
    if (!data.age || data.age < 0 || data.age > 150) errors.push('Valid age is required');
    if (!data.gender?.trim()) errors.push('Gender is required');
    if (!data.phone?.trim()) errors.push('Phone number is required');
    if (!data.chiefComplaint?.trim()) errors.push('Chief complaint is required');
    return errors;
  }, []);

  const handleSubmit = useCallback(async () => {
    const validationErrors = validatePatientData(state.patientData);
    if (validationErrors.length > 0) {
      updateState({ submitError: validationErrors.join(', ') });
      return;
    }

    updateState({ isSubmitting: true, submitError: null });

    try {
      const response = await submitPatientIntake(state.patientData);
      updateState({ 
        isSubmitting: false,