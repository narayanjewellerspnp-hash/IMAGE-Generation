export interface BackgroundPrompt {
  id?: string;
  name: string;
  description: string;
  prompt_template: string;
  lighting_details: string;
  camera_settings: string;
  preview_image_url: string;
  created_at?: string;
}

export interface JewelleryAnalysis {
  type: string;
  metal: {
    type: string;
    finish: string[];
    wt_g?: number;
  };
  stones: {
    center: {
      type: string;
      cut: string;
      mm: number;
      ct: number;
      setting: string;
      prong_n: number;
    };
    accent: {
      n: number;
      mm: number;
      ct_ea: number;
      pattern: string;
    };
  };
  dims: {
    band_w_mm: number;
    band_t_mm: number;
    setting_h_mm: number;
  };
  details: {
    milgrain: {
      present: boolean;
      beads_per_cm: number;
      bead_d_mm: number;
      locs: string[];
    };
    pave: {
      coverage_pct: number;
      stone_mm: number;
      rows: number;
    };
    engrave: {
      present: boolean;
      pattern: string;
    };
  };
  gallery: {
    style: string;
    h_mm: number;
    openwork: boolean;
  };
  aesthetic: {
    style: string;
    bg_match: string;
  };
}

export interface GeneratedJob {
  id: string;
  originalImages: string[];
  analysis: JewelleryAnalysis;
  selectedBackground: BackgroundPrompt;
  generatedImages: string[]; 
  status: 'idle' | 'analyzing' | 'generating' | 'completed' | 'error';
}

export enum AppStep {
  UPLOAD = 'upload',
  ANALYSIS = 'analysis',
  BACKGROUND = 'background',
  GENERATION = 'generation',
  DOWNLOAD = 'download',
  ADMIN = 'admin'
}
