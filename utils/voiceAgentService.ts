/**
 * Autonomous Hands-Free Voice Agent Service
 * Powered by Google Gemini AI & Native Audio
 * 
 * Enables 100% voice operability across the entire MediKiosk check-in:
 * - Kiosk asks questions aloud via NativeAudioService in English & pure Hindi
 * - Microphone continuously listens to patient speech in English & Hindi via Gemini Live
 * - Intelligent clinical symptom interview & adaptive triage powered by Gemini
 * - Multi-API key rotation and round-robin shuffling via ApiKeyManager
 * - Automatically skips unnecessary vitals screens (e.g. for Cold / minor complaints)
 * - Natural voice intent parsing for immediate hands-free navigation
 * - Preserves full touch and click compatibility
 */

import { ScreenId } from '../types';
import { apiKeyManager, VALID_GEMINI_MODELS } from './apiKeyManager';
import { nativeAudioService } from './nativeAudioService';
import { geminiLiveService, GeminiLiveCallbacks } from './geminiLiveService';
import { intakeFlowService } from './intakeFlowService';
import { languagePrompts, getScreenPrompt, type Language } from '../config/languagePrompts';

export interface VoiceAgentCallbacks {
  onTranscription?: (speaker: 'kiosk' | 'patient', text: string, isFinal?: boolean) => void;
  onStateChange?: (state: 'idle' | 'listening' | 'speaking' | 'processing') => void;
  onNavigate?: (screenId: ScreenId) => void;
  onLanguageSelect?: (lang: 'en' | 'hi') => void;
  onConsentGiven?: (agree: boolean) => void;
  onPatientTypeSelect?: (type: 'new' | 'existing') => void;
  onPhotoCaptureTrigger?: () => void;
  onClinicalComplaintExtracted?: (
    complaint: string, 
    duration?: string, 
    severity?: string, 
    redFlag?: boolean,
    skipMeasurements?: boolean
  ) => void;
  onMeasurementStart?: () => void;
  onDocumentScanTrigger?: () => void;
  onDocumentScanSkip?: () => void;
}

export class VoiceAgentService {
  private static instance: VoiceAgentService | null = null;
  
  private isListeningActive: boolean = false;
  private isSpeaking: boolean = false;
  private isProcessing: boolean = false;
  private currentLanguage: 'en' | 'hi' = 'en';
  private callbacks: VoiceAgentCallbacks = {};
  private activeScreen: ScreenId = '01_WELCOME';
  private clinicalTurnCount: number = 0;
  private skipMeasurements: boolean = false;
  private sessionInitialized: boolean = false;
  private geminiCallbacks: GeminiLiveCallbacks = {};

  private constructor() {
    this.setupGeminiCallbacks();
  }

  public static getInstance(): VoiceAgentService {
    if (!VoiceAgentService.instance) {
      VoiceAgentService.instance = new VoiceAgentService();
    }
    return VoiceAgentService.instance;
  }

  public setCallbacks(callbacks: VoiceAgentCallbacks) {
    this.callbacks = callbacks;
  }

  public setLanguage(lang: 'en' | 'hi') {
    this.currentLanguage = lang;
    nativeAudioService.setLanguage(lang);
    geminiLiveService.setLanguage(lang);
    this.callbacks.onLanguageSelect?.(lang);
  }

  public setActiveScreen(screen: ScreenId) {
    this.activeScreen = screen;
  }

  public setSkipMeasurements(skip: boolean) {
    this.skipMeasurements = skip;
  }

  public getSkipMeasurements(): boolean {
    return this.skipMeasurements;
  }

  public getCurrentLanguage(): 'en' | 'hi' {
    return this.currentLanguage;
  }

  public getActiveScreen(): ScreenId {
    return this.activeScreen;
  }

  public isSessionActive(): boolean {
    return this.sessionInitialized && geminiLiveService.isConnected();
  }

  /**
   * Setup Gemini Live callbacks
   */
  private setupGeminiCallbacks() {
    this.geminiCallbacks = {
      onOpen: () => {
        console.log('[VoiceAgent] Gemini Live session opened');
        this.callbacks.onStateChange?.('listening');
      },
      onClose: () => {
        console.log('[VoiceAgent] Gemini Live session closed');
        this.callbacks.onStateChange?.('idle');
        this.sessionInitialized = false;
      },
      onError: (error: Error) => {
        console.error('[VoiceAgent] Gemini Live error:', error);
        this.callbacks.onStateChange?.('idle');
      },
      onAudioInput: (audioData: ArrayBuffer) => {
        // Audio input handled by Gemini Live internally
      },
      onAudioOutput: async (audioData: ArrayBuffer) => {
        this.isSpeaking = true;
        this.callbacks.onStateChange?.('speaking');
        try {
          await nativeAudioService.playAudio(audioData);
        } catch (error) {
          console.error('[VoiceAgent] Failed to play audio:', error);
        } finally {
          this.isSpeaking = false;
          if (this.isListeningActive) {
            this.callbacks.onStateChange?.('listening');
          }
        }
      },
      onTranscription: (speaker: 'user' | 'model', text: string, isFinal: boolean) => {
        const mappedSpeaker = speaker === 'user' ? 'patient' : 'kiosk';
        this.callbacks.onTranscription?.(mappedSpeaker, text, isFinal);
        
        if (speaker === 'user' && isFinal) {
          this.handlePatientResponse(text);
        }
      },
      onToolCall: (functionName: string, args: Record<string, any>) => {
        this.handleToolCall(functionName, args);
      },
      onTurnComplete: () => {
        this.isProcessing = false;
        this.callbacks.onStateChange?.('listening');
      }
    };
  }

  /**
   * Start voice session for a specific screen
   */
  public async startVoiceSession(screenId: ScreenId): Promise<void> {
    if (this.sessionInitialized && geminiLiveService.isConnected()) {
      await this.switchScreenContext(screenId);
      return;
    }

    this.activeScreen = screenId;
    this.sessionInitialized = true;

    try {
      const apiKey = apiKeyManager.getNextKey();
      const model = VALID_GEMINI_MODELS[0];
      
      const systemPrompt = this.buildSystemPrompt(screenId);
      
      await geminiLiveService.connect(apiKey, model, systemPrompt, this.geminiCallbacks);
      this.isListeningActive = true;
      
      // Speak initial prompt for the screen
      const initialPrompt = this.getInitialPrompt(screenId);
      if (initialPrompt) {
        await this.speakPrompt(initialPrompt, this.currentLanguage);
      }
    } catch (error) {
      console.error('[VoiceAgent] Failed to start voice session:', error);
      this.sessionInitialized = false;
      this.callbacks.onStateChange?.('idle');
      throw error;
    }
  }

  /**
   * Switch screen context within existing session
   */
  private async switchScreenContext(screenId: ScreenId): Promise<void> {
    this.activeScreen = screenId;
    const systemPrompt = this.buildSystemPrompt(screenId);
    
    // Send context update to Gemini
    await geminiLiveService.sendTextInput(`[SCREEN_CONTEXT_CHANGE] Now on screen: ${screenId}. ${systemPrompt}`);
    
    const initialPrompt = this.getInitialPrompt(screenId);
    if (initialPrompt) {
      await this.speakPrompt(initialPrompt, this.currentLanguage);
    }
  }

  /**
   * Build system prompt for current screen and language
   */
  private buildSystemPrompt(screenId: ScreenId): string {
    const lang: Language = this.currentLanguage;
    const screenPrompt = getScreenPrompt(screenId, lang);
    const basePrompt = languagePrompts[lang].systemBase;
    
    return `${basePrompt}\n\n${screenPrompt}\n\nCurrent screen: ${screenId}\nLanguage: ${lang}\nSkip measurements: ${this.skipMeasurements}`;
  }

  /**
   * Get initial prompt text for screen
   */
  private getInitialPrompt(screenId: ScreenId): string {
    const prompts = languagePrompts[this.currentLanguage];
    
    switch (screenId) {
      case '01_WELCOME':
        return prompts.welcome;
      case '02_LANGUAGE':
        return prompts.languageSelect;
      case '03_CONSENT':
        return prompts.consent;
      case '04_PATIENT_TYPE':
        return prompts.patientType;
      case '05_PHOTO_CAPTURE':
        return prompts.photoCapture;
      case '06_CHIEF_COMPLAINT':
        return prompts.chiefComplaint;
      case '07_SYMPTOM_DETAILS':
        return prompts.symptomDetails;
      case '08_RED_FLAGS':
        return prompts.redFlags;
      case '09_VITALS_CONFIRMATION':
        return this.skipMeasurements ? prompts.skipVitals : prompts.vitalsConfirmation;
      case '10_VITALS_MEASUREMENT':
        return prompts.vitalsMeasurement;
      case '11_DOCUMENT_SCAN':
        return prompts.documentScan;
      case '12_QUEUE_TICKET':
        return prompts.queueTicket;
      default:
        return '';
    }
  }

  /**
   * Speak prompt using NativeAudioService
   */
  public async speakPrompt(text: string, lang: 'en' | 'hi'): Promise<void> {
    if (!text || this.isSpeaking) return;
    
    this.isSpeaking = true;
    this.callbacks.onStateChange?.('speaking');
    
    try {
      await nativeAudioService.speak(text, lang);
    } catch (error) {
      console.error('[VoiceAgent] Failed to speak prompt:', error);
    } finally {
      this.isSpeaking = false;
      if (this.isListeningActive) {
        this.callbacks.onStateChange?.('listening');
      }
    }
  }

  /**
   * Handle patient response transcription
   */
  private handlePatientResponse(text: string): void {
    // Log patient response
    console.log('[VoiceAgent] Patient response:', text);
    
    // Forward to Gemini for processing
    if (this.sessionInitialized) {
      this.isProcessing = true;
      this.callbacks.onStateChange?.('processing');
      geminiLiveService.sendTextInput(text);
    }
  }

  /**
   * Handle tool calls from Gemini
   */
  public async handleToolCall(functionName: string, args: Record<string, any>): Promise<void> {
    console.log('[VoiceAgent] Tool call:', functionName, args);
    
    try {
      switch (functionName) {
        case 'chiefComplaint':
          await this.handleChiefComplaintTool(args);
          break;
        case 'redFlags':
          await this.handleRedFlagsTool(args);
          break;
        case 'vitalsConfirmation':
          await this.handleVitalsConfirmationTool(args);
          break;
        case 'navigateToScreen':
          await this.handleNavigateTool(args);
          break;
        case 'selectLanguage':
          await this.handleLanguageSelectTool(args);
          break;
        case 'giveConsent':
          await this.handleConsentTool(args);
          break;
        case 'selectPatientType':
          await this.handlePatientTypeTool(args);
          break;
        case 'triggerPhotoCapture':
          this.callbacks.onPhotoCaptureTrigger?.();
          break;
        case 'triggerDocumentScan':
          this.callbacks.onDocumentScanTrigger?.();
          break;
        case 'skipDocumentScan':
          this.callbacks.onDocumentScanSkip?.();
          break;
        case 'startMeasurements':
          this.callbacks.onMeasurementStart?.();
          break;
        default:
          console.warn('[VoiceAgent] Unknown tool:', functionName);
      }
    } catch (error) {
      console.error('[VoiceAgent] Tool call error:', error);
    }
  }

  /**
   * Handle chiefComplaint tool
   */
  private async handleChiefComplaintTool(args: Record<string, any>): Promise<void> {
    const { complaint, duration, severity } = args;
    
    intakeFlowService.updatePatientField('chiefComplaint', complaint);
    if (duration) intakeFlowService.updatePatientField('complaintDuration', duration);
    if (severity) intakeFlowService.updatePatientField('severity', severity);
    
    // Check for red flags in complaint
    const redFlag = this.detectRedFlags(complaint);
    if (redFlag) {
      intakeFlowService.updatePatientField('hasRedFlags', true);
    }
    
    // Determine if measurements can be skipped
    const skipMeasurements = this.shouldSkipMeasurements(complaint);
    this.setSkipMeasurements(skipMeasurements);
    intakeFlowService.updatePatientField('skipMeasurements', skipMeasurements);
    
    this.callbacks.onClinicalComplaintExtracted?.(
      complaint,
      duration,
      severity,
      redFlag,
      skipMeasurements
    );
    
    // Navigate to next screen based on red flags
    if (redFlag) {
      await this.navigateToScreen('08_RED_FLAGS');
    } else if (skipMeasurements) {
      await this.navigateToScreen('11_DOCUMENT_SCAN');
    } else {
      await this.navigateToScreen('09_VITALS_CONFIRMATION');
    }
  }

  /**
   * Handle redFlags tool
   */
  private async handleRedFlagsTool(args: Record<string, any>): Promise<void> {
    const { hasRedFlags, redFlagDetails } = args;
    
    intakeFlowService.updatePatientField('hasRedFlags', hasRedFlags);
    if (redFlagDetails) {
      intakeFlowService.updatePatientField('redFlagDetails', redFlagDetails);
    }
    
    // Red flags always require measurements
    this.setSkipMeasurements(false);
    intakeFlowService.updatePatientField('skipMeasurements', false);
    
    await this.navigateToScreen('09_VITALS_CONFIRMATION');
  }

  /**
   * Handle vitalsConfirmation tool
   */
  private async handleVitalsConfirmationTool(args: Record<string, any>): Promise<void> {
    const { confirmed } = args;
    
    intakeFlowService.updatePatientField('vitalsConfirmed', confirmed);
    
    if (confirmed) {
      await this.navigateToScreen('10_VITALS_MEASUREMENT');
    } else {
      // Skip to document scan
      await this.navigateToScreen('11_DOCUMENT_SCAN');
    }
  }

  /**
   * Handle navigateToScreen tool
   */
  private async handleNavigateTool(args: Record<string, any>): Promise<void> {
    const { screenId } = args;
    if (screenId) {
      await this.navigateToScreen(screenId as ScreenId);
    }
  }

  /**
   * Handle language selection tool
   */
  private async handleLanguageSelectTool(args: Record<string, any>): Promise<void> {
    const { language } = args;
    if (language === 'en' || language === 'hi') {
      this.setLanguage(language);
    }
  }

  /**
   * Handle consent tool
   */
  private async handleConsentTool(args: Record<string, any>): Promise<void> {
    const { agree } = args;
    intakeFlowService.updatePatientField('consentGiven', agree);
    this.callbacks.onConsentGiven?.(agree);
    
    if (agree) {
      await this.navigateToScreen('04_PATIENT_TYPE');
    }
  }

  /**
   * Handle patient type tool
   */
  private async handlePatientTypeTool(args: Record<string, any>): Promise<void> {
    const { type } = args;
    if (type === 'new' || type === 'existing') {
      intakeFlowService.updatePatientField('patientType', type);
      this.callbacks.onPatientTypeSelect?.(type);
      await this.navigateToScreen('05_PHOTO_CAPTURE');
    }
  }

  /**
   * Navigate to a screen
   */
  public async navigateToScreen(screenId: ScreenId): Promise<void> {
    this.activeScreen = screenId;
    this.callbacks.onNavigate?.(screenId);
    
    if (this.sessionInitialized) {
      await this.switchScreenContext(screenId);
    }
  }

  /**
   * Detect red flags in complaint text
   */
  private detectRedFlags(complaint: string): boolean {
    const redFlagKeywords = [
      'chest pain', 'difficulty breathing', 'shortness of breath',
      'unconscious', 'severe bleeding', 'heart attack', 'stroke',
      'severe headache', 'vision loss', 'weakness', 'numbness',
      'severe abdominal pain', 'coughing blood', 'suicidal'
    ];
    
    const lowerComplaint = complaint.toLowerCase();
    return redFlagKeywords.some(keyword => lowerComplaint.includes(keyword));
  }

  /**
   * Determine if measurements should be skipped based on complaint
   */
  private shouldSkipMeasurements(complaint: string): boolean {
    const minorComplaints = [
      'cold', 'cough', 'runny nose', 'sore throat', 'mild fever',
      'headache', 'minor cut', 'bruise', 'rash', 'allergy',
      'hay fever', 'sinus', 'congestion'
    ];
    
    const