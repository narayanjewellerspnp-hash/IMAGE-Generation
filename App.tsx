
import React, { useState, useEffect } from 'react';
import { AppStep, BackgroundPrompt, JewelleryAnalysis, GeneratedJob } from './types';
import { supabase } from './supabase';
import { analyzeJewellery, generateStudioImage } from './geminiService';

// Components
import UploadStep from './components/UploadStep';
import AnalysisStep from './components/AnalysisStep';
import BackgroundStep from './components/BackgroundStep';
import GenerationStep from './components/GenerationStep';
import DownloadStep from './components/DownloadStep';
import AdminSection from './components/AdminSection';

const Logo = () => (
  <div className="flex items-center gap-2 sm:gap-3">
    <div className="w-10 h-10 sm:w-12 sm:h-12 bg-emerald-600 rounded-[1rem] sm:rounded-[1.25rem] flex items-center justify-center shadow-[0_8px_30px_rgb(16,185,129,0.3)] border border-white/10 transition-transform hover:scale-105">
      <div className="w-5 h-5 sm:w-6 sm:h-6 border-[2px] sm:border-[2.5px] border-white rotate-45 rounded-sm"></div>
    </div>
    <span className="text-xl sm:text-2xl font-serif tracking-tight text-white leading-none">Jewelry Analysis</span>
  </div>
);

const App: React.FC = () => {
  const [currentStep, setCurrentStep] = useState<AppStep>(AppStep.UPLOAD);
  const [backgrounds, setBackgrounds] = useState<BackgroundPrompt[]>([]);
  const [job, setJob] = useState<GeneratedJob>({
    id: crypto.randomUUID(),
    originalImages: [],
    analysis: { 
      type: '',
      metal: { type: '', finish: [] },
      stones: {
        center: { type: '', cut: '', mm: 0, ct: 0, setting: '', prong_n: 0 },
        accent: { n: 0, mm: 0, ct_ea: 0, pattern: '' }
      },
      dims: { band_w_mm: 0, band_t_mm: 0, setting_h_mm: 0 },
      details: {
        milgrain: { present: false, beads_per_cm: 0, bead_d_mm: 0, locs: [] },
        pave: { coverage_pct: 0, stone_mm: 0, rows: 0 },
        engrave: { present: false, pattern: '' }
      },
      gallery: { style: '', h_mm: 0, openwork: true },
      aesthetic: { style: '', bg_match: '' }
    },
    selectedBackground: { name: '', description: '', prompt_template: '', lighting_details: '', camera_settings: '', preview_image_url: '' },
    generatedImages: [],
    status: 'idle'
  });
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchBackgrounds();
  }, []);

  const fetchBackgrounds = async () => {
    try {
      const { data, error } = await supabase.from('background_prompts').select('*').order('created_at', { ascending: true });
      if (error) throw error;
      setBackgrounds(data || []);
    } catch (err) {
      console.error('Supabase fetch failed:', err);
    }
  };

  const handleUpload = async (files: string[]) => {
    setJob(prev => ({ ...prev, originalImages: files, status: 'analyzing' }));
    setCurrentStep(AppStep.ANALYSIS);
    setError(null);
    try {
      const analysis = await analyzeJewellery(files);
      setJob(prev => ({ ...prev, analysis, status: 'idle' }));
    } catch (err: any) {
      console.error(err);
      setError("High-precision analysis failed. Please ensure the jewelry is well-lit and in focus.");
      setJob(prev => ({ ...prev, status: 'error' }));
    }
  };

  const handleSelectBackground = async (bg: BackgroundPrompt) => {
    setJob(prev => ({ ...prev, selectedBackground: bg }));
    setCurrentStep(AppStep.GENERATION);
    startGeneration(bg);
  };

  const startGeneration = async (bg: BackgroundPrompt) => {
    setJob(prev => ({ ...prev, status: 'generating', generatedImages: [] }));
    setError(null);
    try {
      const heroImg = await generateStudioImage(job.originalImages[0], job.analysis, bg, 'hero');
      let currentGenerated = [heroImg];
      setJob(prev => ({ ...prev, generatedImages: [...currentGenerated] }));

      const technicalAngles: ('0deg' | '90deg' | '45deg')[] = ['0deg', '90deg', '45deg'];
      
      for (const angle of technicalAngles) {
        try {
          const img = await generateStudioImage(job.originalImages[0], job.analysis, bg, angle);
          currentGenerated = [...currentGenerated, img];
          setJob(prev => ({ ...prev, generatedImages: [...currentGenerated] }));
        } catch (innerErr) {
          console.error(`Failed to generate angle ${angle}:`, innerErr);
        }
      }
      
      setJob(prev => ({ ...prev, status: 'completed' }));
      setCurrentStep(AppStep.DOWNLOAD);
    } catch (err: any) {
      console.error(err);
      setError("Image generation pipeline failed. Please try a different reference or environment.");
      setJob(prev => ({ ...prev, status: 'error' }));
    }
  };

  const resetJob = () => {
    setCurrentStep(AppStep.UPLOAD);
    setJob({
      id: crypto.randomUUID(),
      originalImages: [],
      analysis: { 
        type: '',
        metal: { type: '', finish: [] },
        stones: {
          center: { type: '', cut: '', mm: 0, ct: 0, setting: '', prong_n: 0 },
          accent: { n: 0, mm: 0, ct_ea: 0, pattern: '' }
        },
        dims: { band_w_mm: 0, band_t_mm: 0, setting_h_mm: 0 },
        details: {
          milgrain: { present: false, beads_per_cm: 0, bead_d_mm: 0, locs: [] },
          pave: { coverage_pct: 0, stone_mm: 0, rows: 0 },
          engrave: { present: false, pattern: '' }
        },
        gallery: { style: '', h_mm: 0, openwork: true },
        aesthetic: { style: '', bg_match: '' }
      },
      selectedBackground: { name: '', description: '', prompt_template: '', lighting_details: '', camera_settings: '', preview_image_url: '' },
      generatedImages: [],
      status: 'idle'
    });
    setError(null);
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-950 selection:bg-emerald-500/30">
      <header className="border-b border-white/5 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-20 sm:h-24 flex items-center justify-between">
          <button onClick={resetJob} className="hover:opacity-80 transition-opacity"><Logo /></button>
          <nav className="flex gap-4 sm:gap-8">
            <button onClick={() => setCurrentStep(AppStep.ADMIN)} className="text-[10px] font-bold text-slate-500 hover:text-emerald-400 uppercase tracking-widest transition-all">Admin</button>
            <button onClick={resetJob} className="px-4 py-2 border border-slate-800 rounded-lg text-[10px] font-bold text-slate-400 hover:text-white uppercase tracking-widest transition-all">New Project</button>
          </nav>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-8 sm:py-12">
        {error && (
          <div className="mb-8 p-5 bg-red-950/30 border border-red-500/40 text-red-200 rounded-2xl flex items-center justify-between shadow-xl backdrop-blur-md animate-in fade-in slide-in-from-top-2">
            <div className="flex items-center gap-4">
               <svg className="w-5 h-5 text-red-400 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>
               <span className="text-xs font-bold uppercase tracking-widest">{error}</span>
            </div>
            <button onClick={() => setError(null)} className="p-2 hover:bg-red-500/20 rounded-lg transition-colors">&times;</button>
          </div>
        )}

        <div className="animate-in fade-in duration-700">
          {currentStep === AppStep.UPLOAD && <UploadStep onUpload={handleUpload} />}
          {currentStep === AppStep.ANALYSIS && <AnalysisStep job={job} onNext={() => setCurrentStep(AppStep.BACKGROUND)} />}
          {currentStep === AppStep.BACKGROUND && <BackgroundStep backgrounds={backgrounds} onSelect={handleSelectBackground} />}
          {currentStep === AppStep.GENERATION && <GenerationStep job={job} />}
          {currentStep === AppStep.DOWNLOAD && <DownloadStep job={job} onRestart={resetJob} />}
          {currentStep === AppStep.ADMIN && <AdminSection onBack={() => setCurrentStep(AppStep.UPLOAD)} onUpdate={fetchBackgrounds} />}
        </div>
      </main>

      <footer className="border-t border-white/5 py-10 bg-slate-950 safe-bottom">
        <div className="max-w-7xl mx-auto px-6 flex flex-col sm:flex-row justify-between items-center gap-6">
          <div className="space-y-1 text-center sm:text-left">
            <p className="text-[9px] text-slate-500 font-bold uppercase tracking-[0.3em]">Jewelry Analysis Suite • Production v4.0</p>
            <p className="text-[8px] text-slate-600 uppercase tracking-widest">Single-Pass Diffusion Logic • Vercel Ready</p>
          </div>
          <div className="flex items-center gap-6">
             <div className="flex items-center gap-2">
                <div className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-pulse shadow-[0_0_8px_#10b981]"></div>
                <span className="text-[9px] text-emerald-500 font-bold uppercase tracking-widest">System Operational</span>
             </div>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default App;
