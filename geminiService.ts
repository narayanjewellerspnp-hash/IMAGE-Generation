
import { GoogleGenAI, Type } from "@google/genai";
import { JewelleryAnalysis, BackgroundPrompt } from "./types";

const sanitizeJsonResponse = (text: string): string => {
  return text.replace(/```json|```/g, "").trim();
};

const withRetry = async <T>(fn: () => Promise<T>, retries = 3): Promise<T> => {
  try {
    return await fn();
  } catch (error: any) {
    const isRetryable = error.status === 500 || error.status === 503 || error.status === 429;
    if (retries > 0 && isRetryable) {
      await new Promise(r => setTimeout(r, 1000 * (4 - retries)));
      return withRetry(fn, retries - 1);
    }
    throw error;
  }
};

/**
 * Ultra-precise single-pass analysis using a token-compressed prompt.
 * Expected reduction from ~8000 tokens to ~1500 tokens.
 */
export const analyzeJewellery = async (base64Images: string[]): Promise<JewelleryAnalysis> => {
  if (!process.env.API_KEY) throw new Error("API_KEY_MISSING");
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const imageParts = base64Images.map(img => ({
    inlineData: {
      mimeType: 'image/jpeg',
      data: img.split(',')[1],
    },
  }));

  const analysisPrompt = `Analyze jewelry. Microscopic precision. Output terse JSON only. No prose.
Schema:
{
  "type": "ring|necklace|earring",
  "metal": {"type": "pt|18k|14k", "finish": ["polish|matte|brush"]},
  "stones": {
    "center": {"type": "dia|sapp|ruby", "cut": "rd|prin|emer", "mm": 0, "ct": 0, "setting": "prong|bezel", "prong_n": 0},
    "accent": {"n": 0, "mm": 0, "ct_ea": 0, "pattern": "halo|pave|channel"}
  },
  "dims": {"band_w_mm": 0, "band_t_mm": 0, "setting_h_mm": 0},
  "details": {
    "milgrain": {"present": true, "beads_per_cm": 0, "bead_d_mm": 0, "locs": []},
    "pave": {"coverage_pct": 0, "stone_mm": 0, "rows": 0},
    "engrave": {"present": false, "pattern": ""}
  },
  "gallery": {"style": "cathedral|basket", "h_mm": 0, "openwork": true},
  "aesthetic": {"style": "vintage|modern|art_deco", "bg_match": "studio|luxury_box"}
}
Measure to 0.1mm. Count every stone. No estimates.`;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: {
        parts: [...imageParts, { text: analysisPrompt }],
      },
      config: {
        thinkingConfig: { thinkingBudget: 8000 },
        systemInstruction: "Expert jeweler. Output: valid JSON only. No text outside JSON.",
        responseMimeType: "application/json"
      },
    });

    const rawText = response.text;
    if (!rawText) throw new Error("ANALYSIS_FAILED");
    return JSON.parse(sanitizeJsonResponse(rawText));
  });
};

/**
 * High-fidelity 1K studio render.
 * Supports aesthetic hero shots and 100% consistent technical angles on white BG.
 */
export const generateStudioImage = async (
  base64Reference: string,
  analysis: JewelleryAnalysis,
  bg: BackgroundPrompt,
  angleType: 'hero' | '0deg' | '90deg' | '45deg'
): Promise<string> => {
  const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
  
  const isWhiteBG = angleType !== 'hero';
  
  const anglePrompts = {
    hero: "Hero 45° angle view. Hyper-realistic background matching the selected environment aesthetic.",
    "0deg": "0° top-down view showing full symmetrical layout surface. Pure white background (#FFFFFF).",
    "90deg": "90° side profile showing height and gallery structure. Pure white background (#FFFFFF).",
    "45deg": "45° three-quarter view showing dimensionality. Pure white background (#FFFFFF)."
  };

  const structuralSpecs = `
    EXACT SPECS FOR 1:1 CONSISTENCY:
    Type: ${analysis.type}
    Metal: ${analysis.metal.type} (${analysis.metal.finish.join(', ')})
    Center: ${analysis.stones.center.ct}ct ${analysis.stones.center.type}, ${analysis.stones.center.cut} cut, ${analysis.stones.center.mm}mm, ${analysis.stones.center.prong_n}-prong ${analysis.stones.center.setting} setting.
    Accents: ${analysis.stones.accent.n} stones, ${analysis.stones.accent.mm}mm, pattern: ${analysis.stones.accent.pattern}.
    Band: Width ${analysis.dims.band_w_mm}mm, Thickness ${analysis.dims.band_t_mm}mm.
    Details: Milgrain ${analysis.details.milgrain.present ? 'Yes' : 'No'}, Pavé ${analysis.details.pave.coverage_pct}% coverage.
    Gallery: ${analysis.gallery.style}, ${analysis.gallery.h_mm}mm.
  `;

  const prompt = `
    Professional jewelry product photograph. 
    CRITICAL: Maintain the EXACT design from reference. DO NOT modify shape, structure, or stone count.
    
    ANGLE: ${anglePrompts[angleType]}
    
    ${structuralSpecs}
    
    ENVIRONMENT:
    ${isWhiteBG ? "Pure white seamless cyclorama background, infinite white void. Studio perfection." : bg.prompt_template}
    ${isWhiteBG ? "Even softbox studio lighting, no shadows on background." : bg.lighting_details}
    
    QUALITY:
    Hyper-realistic, 8K resolution, 1K size, extreme macro detail, sharp focus, professional color accuracy.
    
    NEGATIVE: distorted, low resolution, different proportions, extra stones, blurry.
  `;

  return withRetry(async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-image-preview',
      contents: {
        parts: [
          {
            inlineData: {
              mimeType: 'image/jpeg',
              data: base64Reference.split(',')[1],
            },
          },
          { text: prompt },
        ],
      },
      config: {
        imageConfig: {
          aspectRatio: "1:1",
          imageSize: "1K"
        }
      },
    });

    const part = response.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
    if (!part?.inlineData) throw new Error("GENERATION_FAILED");
    
    return `data:image/png;base64,${part.inlineData.data}`;
  });
};
