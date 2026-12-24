// src/utils/environment.ts

export interface EnvironmentConfig {
  VITE_BACKEND_URL: string;
  VITE_GEMINI_API_KEY: string;
  VITE_OCR_API_KEY: string;
  VITE_APP_MODE: 'kiosk' | 'dev';
  VITE_LOG_LEVEL: 'debug' | 'info' | 'warn' | 'error';
}

const REQUIRED_VARS: (keyof EnvironmentConfig)[] = [
  'VITE_BACKEND_URL',
  'VITE_GEMINI_API_KEY',
  'VITE_OCR_API_KEY',
  'VITE_APP_MODE',
  'VITE_LOG_LEVEL',
];

const VALID_APP_MODES = ['kiosk', 'dev'] as const;
const VALID_LOG_LEVELS = ['debug', 'info', 'warn', 'error'] as const;

function validateAppMode(value: string): value is 'kiosk' | 'dev' {
  return VALID_APP_MODES.includes(value as 'kiosk' | 'dev');
}

function validateLogLevel(value: string): value is 'debug' | 'info' | 'warn' | 'error' {
  return VALID_LOG_LEVELS.includes(value as 'debug' | 'info' | 'warn' | 'error');
}

function validateUrl(value: string): boolean {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
}

export function validateEnvironment(): EnvironmentConfig {
  const errors: string[] = [];
  const config: Partial<EnvironmentConfig> = {};

  for (const key of REQUIRED_VARS) {
    const value = import.meta.env[key];

    if (value === undefined || value === '') {
      errors.push(`Missing required environment variable: ${key}`);
      continue;
    }

    switch (key) {
      case 'VITE_APP_MODE':
        if (!validateAppMode(value)) {
          errors.push(`Invalid VITE_APP_MODE: "${value}". Must be one of: ${VALID_APP_MODES.join(', ')}`);
        } else {
          config[key] = value;
        }
        break;

      case 'VITE_LOG_LEVEL':
        if (!validateLogLevel(value)) {
          errors.push(`Invalid VITE_LOG_LEVEL: "${value}". Must be one of: ${VALID_LOG_LEVELS.join(', ')}`);
        } else {
          config[key] = value;
        }
        break;

      case 'VITE_BACKEND_URL':
        if (!validateUrl(value)) {
          errors.push(`Invalid VITE_BACKEND_URL: "${value}". Must be a valid URL.`);
        } else {
          config[key] = value;
        }
        break;

      case 'VITE_GEMINI_API_KEY':
      case 'VITE_OCR_API_KEY':
        if (value.length < 10) {
          errors.push(`${key} appears to be invalid (too short)`);
        } else {
          config[key] = value;
        }
        break;

      default:
        config[key] = value;
    }
  }

  if (errors.length > 0) {
    const errorMessage = [
      'Environment validation failed:',
      ...errors.map((e) => `  - ${e}`),
      '',
      'Please check your .env file and ensure all required variables are set correctly.',
    ].join('\n');

    throw new Error(errorMessage);
  }

  return config as EnvironmentConfig;
}

let cachedConfig: EnvironmentConfig | null = null;

export function getEnv(): EnvironmentConfig {
  if (cachedConfig === null) {
    cachedConfig = validateEnvironment();
  }
  return cachedConfig;
}

export function isDevelopment(): boolean {
  return getEnv().VITE_APP_MODE === 'dev';
}

export function isKioskMode(): boolean {
  return getEnv().VITE_APP_MODE === 'kiosk';
}

export function getLogLevel(): 'debug' | 'info' | 'warn' | 'error' {
  return getEnv().VITE_LOG_LEVEL;
}

export function getBackendUrl(): string {
  return getEnv().VITE_BACKEND_URL;
}

export function getGeminiApiKey(): string {
  return getEnv().VITE_GEMINI_API_KEY;
}

export function getOcrApiKey(): string {
  return getEnv().VITE_OCR_API_KEY;
}

export function resetEnvironmentCache(): void {
  cachedConfig = null;
}
```