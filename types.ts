
export interface ApiParameter {
  key: string;
  value: string;
  description: string;
  required: boolean;
}

export interface ApiEndpoint {
  id: string;
  name: string;
  path: string;
  description: string;
  defaultParams: ApiParameter[];
}

export interface AppConfig {
  apiKey: string;      // Public Data Portal Key (Nara Market)
  geminiApiKey: string; // Google Gemini API Key (AI Analysis)
  baseUrl: string;
  corsProxy: boolean;
  targetSheetUrl?: string; // Target Google Sheet URL for export
  googleSheetWebhookUrl?: string; // New: Google Apps Script Web App URL for auto-export
}

export interface SavedPreset {
  id: string;
  name: string;
  endpointIds: string[];
  params: ApiParameter[];
  timestamp: number;
}

export type ViewState = 'explorer' | 'settings' | 'history' | 'dashboard';

export interface ApiResponse {
  response?: {
    header?: {
      resultCode: string;
      resultMsg: string;
    };
    body?: {
      items?: any[] | any;
      totalCount?: number;
      pageNo?: number;
      numOfRows?: number;
    };
  };
  [key: string]: any; // Fallback for unexpected structures
}

export interface AiAnalysisResult {
  bidNtceNo: string;
  score: number;
  reason: string; 
  matchingTeam: string; 
  strategy: string; // New: Strategic Proposal based on company strengths
  risk: string;     // New: Risk Analysis
  keywords: string[];
  status: 'pending' | 'loading' | 'done' | 'error' | 'stopped';
  streamingText?: string; // For real-time display
  // Legacy support for older saved data
  swot?: {
      strength: string;
      weakness: string;
      opportunity: string;
      threat: string;
  };
}