"use client";

import React, { useState, useRef } from "react";
import {
  Upload,
  ScanFace,
  CheckCircle2,
  ImagePlus,
  Cpu,
  SearchCheck,
  UploadCloud,
  RefreshCw,
  Globe,
  Bot,
  ShieldCheck,
  PlusCircle,
  ScanEye,
} from "lucide-react";
import { Source_Serif_4 } from "next/font/google";

const sourceSerif = Source_Serif_4({ subsets: ["latin"] });
const FONT_STACK = `${sourceSerif.style.fontFamily}, Georgia, serif`;

interface ModelOption {
  id: string;
  label: string;
  name: string;
  description: string;
  accuracy: string;
  recommended?: boolean;
}

const MODELS: ModelOption[] = [
  {
    id: "vit",
    label: "Model 1",
    name: "ViT (Vision Transformer)",
    description: "Deteksi artefak & tekstur",
    accuracy: "Akurasi 94.2%",
  },
  {
    id: "diffusion",
    label: "Model 2",
    name: "Diffusion & GAN Detector",
    description: "Analisis pola generatif",
    accuracy: "Akurasi 92.8%",
  },
  {
    id: "resnet",
    label: "Model 3",
    name: "CNN ResNet-101",
    description: "Deteksi piksel & frekuensi",
    accuracy: "Akurasi 89.5%",
  },
  {
    id: "ensemble",
    label: "Model 4",
    name: "Ensemble Multi-Model",
    description: "Konsensus & analisis menyeluruh",
    accuracy: "Akurasi 95.6%",
    recommended: true,
  },
];

interface AnalysisResult {
  isAI: boolean;
  label: string;
  aiPercent: number;
  humanPercent: number;
  modelName: string;
  confidenceText: string;
  indication: string;
}

export default function KlaifikiPage() {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [selectedModel, setSelectedModel] = useState<string>("vit");
  const [imagePreview, setImagePreview] = useState<string>(
    "/images/sample-portrait.jpg"
  );
  const [fileName, setFileName] = useState<string>(
    "Gemini_Generated_Image_8b89..."
  );
  const [fileSize, setFileSize] = useState<string>("3.89 MB");
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);

  const [result, setResult] = useState<AnalysisResult>({
    isAI: false,
    label: "Karya Manusia (Non-AI)",
    aiPercent: 2,
    humanPercent: 98,
    modelName: "ViT (Vision Transformer)",
    confidenceText: "98% (Karya Manusia)",
    indication:
      "Tekstur piksel alami, metadata kamera valid, tanpa artefak AI.",
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);
    setFileName(
      file.name.length > 26 ? `${file.name.slice(0, 24)}...` : file.name
    );
    setFileSize(`${(file.size / (1024 * 1024)).toFixed(2)} MB`);
  };

  const triggerFileInput = () => {
    fileInputRef.current?.click();
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  const handleAnalyze = () => {
    const currentModel =
      MODELS.find((m) => m.id === selectedModel) || MODELS[0];
    setIsAnalyzing(true);

    setTimeout(() => {
      const nextIsAI = !result.isAI;

      if (nextIsAI) {
        setResult({
          isAI: true,
          label: "Gambar buatan AI",
          aiPercent: 92,
          humanPercent: 8,
          modelName: currentModel.name,
          confidenceText: "92% (Buatan AI)",
          indication:
            "Ditemukan pola sintesis pada tekstur dan anomali pencahayaan.",
        });
      } else {
        setResult({
          isAI: false,
          label: "Karya Manusia (Non-AI)",
          aiPercent: 2,
          humanPercent: 98,
          modelName: currentModel.name,
          confidenceText: "98% (Karya Manusia)",
          indication:
            "Tekstur piksel alami, metadata kamera valid, tanpa artefak AI.",
        });
      }
      setIsAnalyzing(false);
    }, 800);
  };

  const handleReset = () => {
    triggerFileInput();
  };

  return (
    <div
      style={{ fontFamily: FONT_STACK }}
      className="min-h-screen bg-white text-zinc-900 overflow-x-hidden selection:bg-zinc-200 selection:text-zinc-900"
    >
      {/* Navbar */}
      <header className="w-full max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        {/* Logo */}
        <a href="/" className="flex items-center gap-2.5 group">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-lg border-2 border-zinc-900 bg-white">
            <ScanFace className="w-5 h-5 text-zinc-900" strokeWidth={2.2} />
            <CheckCircle2 className="w-3.5 h-3.5 text-zinc-900 bg-white rounded-full absolute -bottom-1.5 -right-1.5" />
          </div>
          <span className="text-xl font-bold tracking-tight text-zinc-900">
            Klaifiki
          </span>
        </a>

        {/* Nav Links */}
        <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-zinc-600">
          <a href="#produk" className="hover:text-zinc-900 transition-colors">
            Produk
          </a>
          <a
            href="#klasifikasi"
            className="hover:text-zinc-900 transition-colors"
          >
            Cara Kerja
          </a>
          <a
            href="#teknologi"
            className="hover:text-zinc-900 transition-colors"
          >
            Teknologi
          </a>
          <a href="#harga" className="hover:text-zinc-900 transition-colors">
            Harga
          </a>
          <a href="#faq" className="hover:text-zinc-900 transition-colors">
            FAQ
          </a>
        </nav>

        {/* Auth Actions */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-sm font-medium text-zinc-900 border border-zinc-200 rounded-full hover:bg-zinc-50 transition-colors cursor-pointer"
          >
            Masuk
          </button>
          <button
            type="button"
            onClick={() => scrollToSection("klasifikasi")}
            className="inline-flex items-center justify-center px-5 py-2 text-sm font-medium text-white bg-zinc-900 rounded-full hover:bg-black transition-colors cursor-pointer shadow-sm"
          >
            Coba Gratis
          </button>
        </div>
      </header>

      {/* SECTION 1: HERO */}
      <main id="produk" className="relative pt-10 md:pt-14 pb-0">
        {/* Subtle Background Gradient Glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[500px] md:h-[640px] -z-10"
          style={{
            background:
              "radial-gradient(circle at 25% 70%, rgba(167, 243, 208, 0.35) 0%, transparent 45%), radial-gradient(circle at 75% 65%, rgba(254, 205, 211, 0.35) 0%, transparent 45%), linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(249,250,251,0.6) 100%)",
          }}
        />

        <section className="max-w-4xl mx-auto px-6 text-center">
          {/* Headline */}
          <h1 className="text-4xl sm:text-5xl md:text-[56px] font-bold leading-[1.15] text-zinc-900">
            Cek Apakah Gambar AI atau
            <br className="hidden sm:block" /> Non-AI (Karya Manusia)
          </h1>

          {/* Subheadline */}
          <p className="mt-5 text-base sm:text-lg text-zinc-600 max-w-2xl mx-auto leading-relaxed">
            Klaifikasi keaslian setiap visual dalam hitungan detik. Deteksi foto
            otentik, ilustrasi buatan manusia, atau hasil generator AI dengan
            analisis forensik piksel dan metadata.
          </p>

          {/* CTA Buttons */}
          <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => scrollToSection("klasifikasi")}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2.5 px-7 py-3.5 text-[15px] font-medium text-white bg-zinc-900 rounded-full hover:bg-black transition-all shadow-md hover:shadow-lg cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>Unggah Gambar - Gratis!</span>
            </button>

            <a
              href="#klasifikasi"
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 text-[15px] font-medium text-zinc-900 hover:text-zinc-600 transition-colors"
            >
              Pelajari Cara Kerja
            </a>
          </div>
        </section>

        {/* Hero Visual Asset — Diperbesar */}
        <section className="mt-6 md:mt-8 w-full max-w-[1440px] mx-auto px-2 sm:px-4 flex justify-center pb-8 md:pb-16">
          <div className="w-full relative flex justify-center">
            <img
              src="/v2.png"
              alt="Pratinjau detektor gambar AI dan Non-AI Klaifiki"
              className="w-full max-w-[1380px] h-auto object-contain select-none scale-100 md:scale-105 lg:scale-110 origin-top"
            />
          </div>
        </section>
      </main>

      {/* SECTION 2: KLASIFIKASI 3 LANGKAH (MONOKROM ABU-ABU) */}
      <section
        id="klasifikasi"
        className="relative w-full bg-[#FAFAFA] text-zinc-900 py-20 px-4 sm:px-6 border-t border-zinc-200/70"
      >
        <div className="max-w-7xl mx-auto">
          {/* Header Title */}
          <div className="text-center mb-12">
            <h2 className="text-3xl sm:text-4xl md:text-[46px] font-bold text-zinc-900">
              Klasifikasi Gambar AI vs Non-AI
            </h2>
            <p className="mt-3 text-sm sm:text-base text-zinc-500 max-w-2xl mx-auto">
              Unggah gambar, pilih model deteksi, dan lihat hasil analisis dalam
              3 langkah mudah.
            </p>
          </div>

          {/* 3-Step Cards Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-stretch">
            {/* STEP 1: UNGGAH GAMBAR */}
            <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
                    <ImagePlus className="w-5 h-5" strokeWidth={2} />
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900">
                    1. Unggah Gambar
                  </h3>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={handleFileChange}
                />

                <button
                  type="button"
                  onClick={triggerFileInput}
                  className="w-full h-48 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 hover:bg-zinc-100 hover:border-zinc-400 transition-colors flex flex-col items-center justify-center px-6 text-center cursor-pointer"
                >
                  <div className="w-11 h-11 rounded-xl bg-zinc-200/80 text-zinc-700 flex items-center justify-center mb-3">
                    <UploadCloud className="w-5 h-5" />
                  </div>
                  <p className="text-sm font-semibold text-zinc-900">
                    Seret &amp; lepas gambar di sini
                    <br />
                    atau klik untuk unggah
                  </p>
                  <p className="mt-1.5 text-xs text-zinc-500">
                    JPG, PNG, atau WEBP • Maks. 10MB
                  </p>
                </button>

                <div className="mt-4 flex items-center justify-between gap-3 p-3 rounded-2xl border border-zinc-200 bg-white">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl overflow-hidden bg-zinc-100 shrink-0 border border-zinc-200">
                      <img
                        src={imagePreview}
                        alt="Pratinjau gambar unggahan"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-semibold text-zinc-900 truncate">
                        {fileName}
                      </p>
                      <p className="text-xs text-zinc-500">{fileSize}</p>
                    </div>
                  </div>
                  <CheckCircle2 className="w-5 h-5 text-zinc-800 shrink-0" />
                </div>
              </div>

              <button
                type="button"
                onClick={triggerFileInput}
                className="mt-6 w-full py-3 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-sm font-semibold text-zinc-900 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Ganti Gambar</span>
              </button>
            </div>

            {/* STEP 2: PILIH MODEL DETEKSI */}
            <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
                    <Cpu className="w-5 h-5" strokeWidth={2} />
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900">
                    2. Pilih Model Deteksi
                  </h3>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {MODELS.map((model) => {
                    const isSelected = selectedModel === model.id;
                    return (
                      <button
                        key={model.id}
                        type="button"
                        onClick={() => setSelectedModel(model.id)}
                        className={`text-left p-4 rounded-2xl border transition-all flex flex-col justify-between min-h-[168px] cursor-pointer ${
                          isSelected
                            ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900"
                            : "border-zinc-200 bg-white hover:border-zinc-400"
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="text-[11px] font-medium text-zinc-500">
                              {model.label}
                            </span>
                            {isSelected ? (
                              <span className="w-4.5 h-4.5 rounded-full bg-zinc-900 text-white flex items-center justify-center">
                                <CheckCircle2 className="w-3.5 h-3.5" />
                              </span>
                            ) : (
                              <span className="w-4 h-4 rounded-full border border-zinc-300" />
                            )}
                          </div>
                          <h4 className="text-sm font-bold text-zinc-900 leading-snug">
                            {model.name}
                          </h4>
                          <p className="mt-1 text-xs text-zinc-500 leading-relaxed">
                            {model.description}
                          </p>
                        </div>

                        <div className="mt-3 space-y-1.5">
                          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-md bg-zinc-100 text-[11px] font-semibold text-zinc-700">
                            <Globe className="w-3 h-3 text-zinc-500" />
                            <span>{model.accuracy}</span>
                          </div>
                          {model.recommended && (
                            <div>
                              <span className="inline-block px-2 py-0.5 rounded-md bg-zinc-200 text-[10px] font-semibold text-zinc-800">
                                Rekomendasi
                              </span>
                            </div>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={isAnalyzing}
                className="mt-6 w-full py-3.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-70"
              >
                <ScanEye className="w-4 h-4" />
                <span>
                  {isAnalyzing ? "Menganalisis..." : "Mulai Klasifikasi"}
                </span>
              </button>
            </div>

            {/* STEP 3: HASIL ANALISIS */}
            <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 flex flex-col justify-between">
              <div>
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center shadow-sm">
                    <SearchCheck className="w-5 h-5" strokeWidth={2} />
                  </div>
                  <h3 className="text-lg font-bold text-zinc-900">
                    3. Hasil Analisis
                  </h3>
                </div>

                <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4">
                  <p className="text-xs font-medium text-zinc-500">
                    Terdeteksi sebagai:
                  </p>

                  <div className="mt-1.5 flex items-center justify-between gap-3">
                    <h4 className="text-xl sm:text-2xl font-bold text-zinc-900 leading-tight">
                      {result.label}
                    </h4>

                    <div className="w-12 h-12 rounded-2xl bg-zinc-900 text-white flex items-center justify-center shadow-sm shrink-0">
                      {result.isAI ? (
                        <Bot className="w-6 h-6" strokeWidth={2} />
                      ) : (
                        <ShieldCheck className="w-6 h-6" strokeWidth={2} />
                      )}
                    </div>
                  </div>

                  <div className="mt-3.5 w-full h-2.5 rounded-full bg-zinc-200 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-zinc-800 transition-all duration-500"
                      style={{
                        width: `${
                          result.isAI ? result.aiPercent : result.humanPercent
                        }%`,
                      }}
                    />
                  </div>

                  <p className="mt-2 text-xs font-semibold text-zinc-800">
                    {result.isAI ? (
                      <>
                        {result.aiPercent}% AI • {result.humanPercent}% Asli
                        (Non-AI)
                      </>
                    ) : (
                      <>
                        {result.humanPercent}% Asli (Non-AI) •{" "}
                        {result.aiPercent}% AI
                      </>
                    )}
                  </p>
                </div>

                <div className="my-5 flex justify-center">
                  <div className="w-24 h-24 rounded-2xl overflow-hidden border border-zinc-200 shadow-sm bg-zinc-100">
                    <img
                      src={imagePreview}
                      alt="Gambar hasil analisis"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="space-y-2.5 text-xs sm:text-sm">
                  <div className="grid grid-cols-[110px_1fr] gap-2">
                    <span className="text-zinc-500">Jenis Model</span>
                    <span className="font-semibold text-zinc-900">
                      {result.modelName}
                    </span>
                  </div>
                  <div className="grid grid-cols-[110px_1fr] gap-2">
                    <span className="text-zinc-500">Skor Keyakinan</span>
                    <span className="font-semibold text-zinc-900">
                      {result.confidenceText}
                    </span>
                  </div>
                  <div className="grid grid-cols-[110px_1fr] gap-2">
                    <span className="text-zinc-500">Indikasi</span>
                    <span className="font-medium text-zinc-700 leading-relaxed">
                      {result.indication}
                    </span>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleReset}
                className="mt-6 w-full py-3 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-sm font-semibold text-zinc-900 flex items-center justify-center gap-2 transition-colors cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Klasifikasi Gambar Lain</span>
              </button>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}