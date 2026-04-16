import React, { useState, useEffect, useRef } from 'react';
import { Upload, Send, RefreshCw, Image as ImageIcon, Wand2, X, History, ChevronRight, AlertCircle, Loader2 } from 'lucide-react';

/**
 * API Sleutel Configuratie
 * In deze omgeving wordt de sleutel automatisch afgehandeld.
 * Voor GitHub/Vercel: Zorg dat de variabele VITE_GEMINI_API_KEY is ingesteld.
 */
const getApiKey = () => {
  try {
    // Gebruik een indirecte check voor import.meta om build-errors te voorkomen
    const env = (import.meta && import.meta.env) ? import.meta.env.VITE_GEMINI_API_KEY : "";
    return env || "";
  } catch (e) {
    return "";
  }
};

const apiKey = getApiKey();

export default function App() {
  const [uploadedImage, setUploadedImage] = useState(null);
  const [instruction, setInstruction] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedImages, setGeneratedImages] = useState([]);
  const [currentImage, setCurrentImage] = useState(null);
  const [error, setError] = useState(null);

  const wait = (ms) => new Promise(resolve => setTimeout(resolve, ms));

  const handleFileUpload = (e) => {
    const file = e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setUploadedImage(reader.result);
        setError(null);
      };
      reader.readAsDataURL(file);
    }
  };

  const generateStyledImage = async (refinePrompt = null) => {
    if (!uploadedImage) {
      setError("Upload eerst een afbeelding om de stijl te bepalen.");
      return;
    }
    if (!instruction) {
      setError("Voer een basisonderwerp in.");
      return;
    }

    setIsGenerating(true);
    setError(null);

    const base64Data = uploadedImage.split(',')[1];
    
    let fullPrompt = "";
    if (refinePrompt) {
      fullPrompt = `Basis onderwerp: "${instruction}". 
      Pas de afbeelding aan met deze specifieke wijziging: "${refinePrompt}". 
      BELANGRIJK: Behoud het basis onderwerp ("${instruction}") en gebruik exact de artistieke stijl (kleuren, techniek, sfeer) van de bijgevoegde referentie-afbeelding.`;
    } else {
      fullPrompt = `Analyseer de artistieke stijl van de bijgevoegde afbeelding. 
      Genereer nu een volledig nieuwe afbeelding van: "${instruction}" in EXACT deze stijl.`;
    }

    const fetchWithRetry = async (attempt = 0) => {
      try {
        const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-image-preview:generateContent?key=${apiKey}`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [{
              parts: [
                { text: fullPrompt },
                { inlineData: { mimeType: "image/png", data: base64Data } }
              ]
            }],
            generationConfig: {
              responseModalities: ['TEXT', 'IMAGE']
            }
          })
        });

        if (!response.ok) throw new Error(`API Fout: ${response.status}`);

        const data = await response.json();
        const imagePart = data.candidates?.[0]?.content?.parts?.find(p => p.inlineData);
        
        if (imagePart) {
          const newImage = `data:image/png;base64,${imagePart.inlineData.data}`;
          setCurrentImage(newImage);
          setGeneratedImages(prev => [newImage, ...prev]);
        } else {
          throw new Error("De AI kon geen afbeelding genereren voor dit verzoek.");
        }
      } catch (err) {
        if (attempt < 5) {
          const delay = Math.pow(2, attempt) * 1000;
          await wait(delay);
          return fetchWithRetry(attempt + 1);
        }
        setError("Fout bij genereren. Controleer je internetverbinding of API-instellingen.");
      }
    };

    await fetchWithRetry();
    setIsGenerating(false);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 font-sans p-4 md:p-8">
      <div className="max-w-6xl mx-auto">
        <header className="mb-10 text-center">
          <h1 className="text-4xl font-extrabold tracking-tight text-white mb-2 flex items-center justify-center gap-3">
            <Wand2 className="text-indigo-400" /> Stijl-naar-Beeld Studio
          </h1>
          <p className="text-slate-400">Genereer nieuwe creaties in de stijl van jouw geüploade afbeelding.</p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-4 space-y-6">
            <div className="bg-slate-900 p-6 rounded-2xl shadow-xl border border-slate-800">
              <h2 className="text-lg font-semibold mb-4 text-slate-200 flex items-center gap-2">
                <ImageIcon size={20} className="text-indigo-400" /> 1. Stijl Referentie
              </h2>
              <div className={`relative border-2 border-dashed rounded-xl p-4 transition-all text-center ${uploadedImage ? 'border-indigo-500 bg-indigo-500/10' : 'border-slate-700 hover:border-indigo-500'}`}>
                {uploadedImage ? (
                  <div className="relative group">
                    <img src={uploadedImage} alt="Referentie" className="w-full h-48 object-cover rounded-lg shadow-inner" />
                    <button onClick={() => setUploadedImage(null)} className="absolute top-2 right-2 bg-slate-900/80 p-1.5 rounded-full text-white hover:bg-red-500 transition-colors shadow-lg"><X size={16} /></button>
                  </div>
                ) : (
                  <label className="cursor-pointer block py-8">
                    <Upload className="mx-auto text-slate-500 mb-2" size={32} />
                    <span className="text-sm font-medium text-slate-400">Upload stijl</span>
                    <input type="file" className="hidden" onChange={handleFileUpload} accept="image/*" />
                  </label>
                )}
              </div>
            </div>

            <div className="bg-slate-900 p-6 rounded-2xl shadow-xl border border-slate-800">
              <h2 className="text-lg font-semibold mb-4 text-slate-200 flex items-center gap-2">
                <Send size={20} className="text-indigo-400" /> 2. Onderwerp
              </h2>
              <textarea value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="Bijv: 'Een konijn'" className="w-full h-24 p-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 outline-none resize-none text-sm focus:ring-2 focus:ring-indigo-500" />
              <button onClick={() => generateStyledImage()} disabled={isGenerating || !uploadedImage || !instruction} className="w-full mt-4 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 text-white font-bold py-3 rounded-xl transition-all flex items-center justify-center gap-2 shadow-lg">
                {isGenerating ? <Loader2 className="animate-spin" /> : <RefreshCw size={20} />}
                {isGenerating ? "Genereren..." : "Genereer Beeld"}
              </button>
              {error && <div className="mt-4 p-3 bg-red-900/20 text-red-400 rounded-lg flex items-start gap-2 text-sm border border-red-900/50"><AlertCircle size={16} className="mt-0.5 shrink-0" /><span>{error}</span></div>}
            </div>
          </div>

          <div className="lg:col-span-8 space-y-6">
            <div className="bg-slate-900 p-8 rounded-2xl shadow-xl border border-slate-800 min-h-[500px] flex flex-col">
              <h2 className="text-xl font-bold text-white mb-6">Resultaat</h2>
              <div className="flex-grow flex items-center justify-center bg-slate-950 rounded-2xl overflow-hidden relative border border-slate-800 shadow-inner">
                {currentImage ? (
                  <img src={currentImage} alt="Resultaat" className="max-w-full max-h-[600px] object-contain shadow-2xl" />
                ) : isGenerating ? (
                  <div className="flex flex-col items-center gap-4 text-slate-400">
                    <Loader2 size={64} className="animate-spin text-indigo-500 opacity-40" />
                    <p className="font-medium animate-pulse">De AI past de stijl toe...</p>
                  </div>
                ) : (
                  <div className="text-center p-12 text-slate-600">
                    <ImageIcon size={64} className="mx-auto mb-4 opacity-10" />
                    <p>Genereer een afbeelding om hier te zien</p>
                  </div>
                )}
              </div>

              {currentImage && !isGenerating && (
                <div className="mt-6 pt-6 border-t border-slate-800">
                  <p className="text-sm font-semibold text-slate-400 mb-3 uppercase tracking-wider">Verfijn resultaat:</p>
                  <div className="flex gap-2">
                    <input type="text" id="refine-input" placeholder={`Pas aan (basis: ${instruction})...`} className="flex-grow p-3 rounded-xl bg-slate-800 border border-slate-700 text-slate-100 outline-none text-sm focus:ring-2 focus:ring-indigo-500" onKeyDown={(e) => { if (e.key === 'Enter') { generateStyledImage(e.target.value); e.target.value = ""; } }} />
                    <button onClick={() => { const input = document.getElementById('refine-input'); if (input.value) { generateStyledImage(input.value); input.value = ""; } }} className="bg-indigo-600 text-white p-3 rounded-xl hover:bg-indigo-500 transition-colors shadow-lg"><ChevronRight size={20} /></button>
                  </div>
                </div>
              )}
            </div>

            {generatedImages.length > 1 && (
              <div className="bg-slate-900 p-6 rounded-2xl shadow-xl border border-slate-800">
                <h3 className="text-xs font-bold uppercase tracking-widest text-slate-500 mb-4 flex items-center gap-2"><History size={16} /> Geschiedenis</h3>
                <div className="flex gap-4 overflow-x-auto pb-2">
                  {generatedImages.map((img, idx) => (
                    <img key={idx} src={img} onClick={() => setCurrentImage(img)} className={`h-24 w-24 object-cover rounded-xl cursor-pointer transition-all border-2 ${currentImage === img ? 'border-indigo-500 scale-105' : 'border-slate-800 opacity-50 hover:opacity-100'}`} />
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
