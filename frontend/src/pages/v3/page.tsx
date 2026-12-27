"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Bot, CheckCircle2, Cpu, HelpCircle, ImagePlus, PlusCircle, RefreshCw,
  ScanEye, ScanFace, SearchCheck, ShieldCheck, Upload, UploadCloud,
} from "lucide-react";
import { useBestExperiments } from "../../hooks/useExperiments";
import { usePredictSingle, usePredictCompare } from "../../hooks/usePredictions";
import type { PredictionResponse } from "../../types/api";
import { formatClassLabel } from "../../utils/classLabels";

// SESUAIKAN dengan nilai predicted_label dari backend (huruf kecil, spasi/strip jadi "_")
const AI_LABELS = ["ai", "fake", "ai_generated"];
const REAL_LABELS = ["real", "human", "non_ai"];

const MAX_SIZE = 10 * 1024 * 1024;
const card = "bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 flex flex-col justify-between";
const secondaryButton =
  "mt-6 w-full py-3 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

function StepTitle({ icon: Icon, children }: { icon: React.ElementType; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 mb-5">
      <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </div>
      <h3 className="text-lg font-bold">{children}</h3>
    </div>
  );
}

type Kind = "real" | "ai" | "mixed" | "unknown";

const VERDICTS = {
  real: {
    title: "Gambar Asli",
    note: "Dinilai karya manusia (Non-AI). Tetap periksa sumbernya.",
    icon: ShieldCheck,
    box: "border-emerald-300 bg-emerald-50",
    solid: "bg-emerald-600",
    text: "text-emerald-800",
  },
  ai: {
    title: "Buatan AI",
    note: "Terindikasi hasil generator AI. Periksa dulu sebelum dibagikan.",
    icon: Bot,
    box: "border-rose-300 bg-rose-50",
    solid: "bg-rose-600",
    text: "text-rose-800",
  },
  mixed: {
    title: "Model tidak sepakat",
    note: "Hasil belum meyakinkan. Cek asal gambar secara manual.",
    icon: HelpCircle,
    box: "border-amber-300 bg-amber-50",
    solid: "bg-amber-500",
    text: "text-amber-800",
  },
  unknown: {
    title: "Belum bisa disimpulkan",
    note: "Lihat label dari tiap model di bawah.",
    icon: HelpCircle,
    box: "border-zinc-300 bg-zinc-50",
    solid: "bg-zinc-600",
    text: "text-zinc-800",
  },
};

function getKind(result: PredictionResponse): Kind {
  const key = String(result.predicted_label ?? "").toLowerCase().replace(/[\s-]+/g, "_");
  if (AI_LABELS.includes(key)) return "ai";
  if (REAL_LABELS.includes(key)) return "real";
  return "unknown";
}

function VerdictSummary({ results, preview }: { results: PredictionResponse[]; preview: string | null }) {
  const kinds = results.filter((r) => r.status === "success").map(getKind);
  if (kinds.length === 0) return null;

  const kind: Kind = kinds.every((k) => k === kinds[0]) ? kinds[0] : "mixed";
  const v = VERDICTS[kind];
  const Icon = v.icon;
  const aiCount = kinds.filter((k) => k === "ai").length;
  const realCount = kinds.filter((k) => k === "real").length;

  return (
    <div className={`rounded-2xl border-2 overflow-hidden text-center ${v.box}`}>
      {preview && <img src={preview} alt="Gambar yang dianalisis" className="w-full h-56 object-contain bg-white" />}
      <div className="p-4">
        <div className={`mx-auto w-12 h-12 rounded-full text-white flex items-center justify-center ${v.solid}`}>
          <Icon className="w-6 h-6" />
        </div>
        <h4 className={`mt-2 text-2xl font-bold ${v.text}`}>{v.title}</h4>
        <p className="mt-1 text-sm text-zinc-600">{v.note}</p>
        {kinds.length > 1 && (
          <p className={`mt-2 text-xs font-semibold ${v.text}`}>
            Dari {kinds.length} model: {realCount} menilai asli, {aiCount} menilai AI
          </p>
        )}
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: PredictionResponse }) {
  if (result.status !== "success") {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
        <p className="font-semibold">{result.model_name}</p>
        <p>{result.error_message ?? "Model gagal memproses gambar."}</p>
      </div>
    );
  }

  const kind = getKind(result);
  const v = VERDICTS[kind];
  const label = kind === "ai" ? "AI" : kind === "real" ? "Asli" : formatClassLabel(result.predicted_label);
  const percent = result.confidence === null ? null : result.confidence * 100;

  return (
    <div className="rounded-2xl border border-zinc-200 p-3">
      <div className="flex justify-between gap-3 text-sm">
        <span className="font-semibold truncate">{result.model_name}</span>
        <span className={`font-bold shrink-0 ${v.text}`}>{label}</span>
      </div>
      {percent !== null && (
        <div className="mt-2 h-2 rounded-full bg-zinc-200 overflow-hidden">
          <div className={`h-full rounded-full ${v.solid}`} style={{ width: `${percent}%` }} />
        </div>
      )}
      <div className="mt-1.5 flex justify-between text-xs text-zinc-500">
        <span>{percent === null ? "Keyakinan tidak tersedia" : `Keyakinan ${percent.toFixed(2)}%`}</span>
        <span>{result.inference_time_ms.toFixed(0)} ms</span>
      </div>
    </div>
  );
}

function KlasifikasiSection() {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { data: bestData, isLoading, isError } = useBestExperiments();
  const models = bestData?.data ?? [];
  const predictSingle = usePredictSingle();
  const predictCompare = usePredictCompare();
  const isPredicting = predictSingle.isPending || predictCompare.isPending;

  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<PredictionResponse[]>([]);
  const [error, setError] = useState<string | null>(null);

  // Semua model terpilih secara default: yang dicatat hanya yang dilepas
  const selectedIds = models
    .filter((m) => !deselected.has(m.experiment_id))
    .map((m) => m.experiment_id);
  const bestAccuracy = Math.max(...models.map((m) => m.test_accuracy ?? 0));
  const canAnalyze = !!file && selectedIds.length > 0 && !isPredicting;

  useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  const selectFile = (next?: File) => {
    if (!next || isPredicting) return;
    if (!["image/jpeg", "image/png"].includes(next.type)) {
      return setError("Format tidak didukung. Gunakan JPG atau PNG.");
    }
    if (next.size > MAX_SIZE) return setError("Ukuran file melebihi 10MB.");
    setFile(next);
    setPreview(URL.createObjectURL(next));
    setResults([]);
    setError(null);
  };

  const openPicker = () => fileInputRef.current?.click();

  const toggleModel = (id: string) =>
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleAnalyze = async () => {
    if (!file || !canAnalyze) return;
    setResults([]);
    setError(null);
    try {
      if (selectedIds.length > 1) {
        const response = await predictCompare.mutateAsync({ experimentIds: selectedIds, image: file });
        setResults(response.data);
      } else {
        const response = await predictSingle.mutateAsync({ experimentId: selectedIds[0], image: file });
        setResults([response.data]);
      }
    } catch (err) {
      console.error("Prediction failed:", err);
      setError("Analisis gagal. Periksa koneksi ke server, lalu coba lagi.");
    }
  };

  return (
    <section id="klasifikasi" className="w-full bg-[#FAFAFA] text-zinc-900 py-20 px-4 sm:px-6 border-t border-zinc-200/70">
      <div className="max-w-6xl mx-auto">
        <div className="text-center mb-12">
          <h2 className="text-3xl sm:text-4xl md:text-[46px] font-bold">Klasifikasi Gambar AI vs Non-AI</h2>
          <p className="mt-3 text-sm sm:text-base text-zinc-500">
            Unggah gambar, pilih model deteksi, dan lihat hasil analisis dalam 3 langkah mudah.
          </p>
        </div>

        {error && (
          <p role="alert" className="mb-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 text-center">
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
          <div className={card}>
            <div>
              <StepTitle icon={ImagePlus}>1. Unggah Gambar</StepTitle>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png"
                className="hidden"
                onChange={(e) => {
                  selectFile(e.target.files?.[0]);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={openPicker}
                disabled={isPredicting}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  selectFile(e.dataTransfer.files[0]);
                }}
                className="w-full h-48 rounded-2xl border-2 border-dashed border-zinc-200 bg-zinc-50 hover:border-zinc-400 flex flex-col items-center justify-center px-6 cursor-pointer"
              >
                <UploadCloud className="w-6 h-6 mb-3 text-zinc-700" />
                <span className="text-sm font-semibold">Seret &amp; lepas gambar di sini atau klik untuk unggah</span>
                <span className="mt-1.5 text-xs text-zinc-500">JPG atau PNG, maks. 10MB</span>
              </button>

              {file && preview && (
                <div className="mt-4 flex items-center gap-3 p-3 rounded-2xl border border-zinc-200">
                  <img src={preview} alt="Pratinjau gambar unggahan" className="w-11 h-11 rounded-xl object-cover" />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold truncate">{file.name}</p>
                    <p className="text-xs text-zinc-500">{(file.size / (1024 * 1024)).toFixed(2)} MB</p>
                  </div>
                  <CheckCircle2 className="w-5 h-5 shrink-0" />
                </div>
              )}
            </div>
            <button type="button" onClick={openPicker} disabled={isPredicting} className={secondaryButton}>
              <RefreshCw className="w-4 h-4" />
              {file ? "Ganti Gambar" : "Pilih Gambar"}
            </button>
          </div>

          <div className={card}>
            <div>
              <StepTitle icon={Cpu}>2. Pilih Model Deteksi</StepTitle>
              {isLoading && <p className="text-sm text-zinc-500">Memuat model...</p>}
              {isError && <p className="text-sm text-red-700">Gagal memuat model. Muat ulang halaman.</p>}
              {!isLoading && !isError && models.length === 0 && (
                <p className="text-sm text-zinc-500">Belum ada model tersedia.</p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {models.map((m) => {
                  const isSelected = selectedIds.includes(m.experiment_id);
                  return (
                    <button
                      key={m.experiment_id}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => toggleModel(m.experiment_id)}
                      disabled={isPredicting}
                      className={`text-left p-4 rounded-2xl border min-w-0 cursor-pointer ${
                        isSelected ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900" : "border-zinc-200 hover:border-zinc-400"
                      }`}
                    >
                      <span className="flex justify-between text-[11px] text-zinc-500">
                        {m.model_category}
                        {isSelected && <CheckCircle2 className="w-4 h-4 text-zinc-900" />}
                      </span>
                      <span className="block mt-1 text-sm font-bold break-words">{m.model_name}</span>
                      <span className="block mt-1 text-xs text-zinc-500">{m.architecture}</span>
                      <span className="inline-block mt-3 px-2 py-1 rounded-md bg-zinc-100 text-[11px] font-semibold">
                        {m.test_accuracy === null ? "Akurasi N/A" : `Akurasi ${(m.test_accuracy * 100).toFixed(1)}%`}
                      </span>
                      {bestAccuracy > 0 && m.test_accuracy === bestAccuracy && (
                        <span className="block mt-1.5 text-[10px] font-semibold">Rekomendasi</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
            <button
              type="button"
              onClick={handleAnalyze}
              disabled={!canAnalyze}
              className="mt-6 w-full py-3.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ScanEye className="w-4 h-4" />
              {isPredicting ? "Menganalisis..." : "Mulai Klasifikasi"}
            </button>
          </div>

          <div className={`${card} lg:col-span-2`}>
            <div aria-live="polite">
              <StepTitle icon={SearchCheck}>3. Hasil Analisis</StepTitle>
              {results.length === 0 ? (
                <p className="rounded-2xl border border-dashed border-zinc-200 p-8 text-center text-sm text-zinc-500">
                  {isPredicting ? "Menganalisis gambar..." : "Unggah gambar lalu klik Mulai Klasifikasi."}
                </p>
              ) : (
                <div className="grid gap-4 md:grid-cols-2 items-start">
                  <VerdictSummary results={results} preview={preview} />
                  <div className="space-y-3">
                    {results.map((r) => (
                      <ResultCard key={r.experiment_id} result={r} />
                    ))}
                  </div>
                </div>
              )}
            </div>
            <button type="button" onClick={openPicker} disabled={isPredicting} className={secondaryButton}>
              <PlusCircle className="w-4 h-4" />
              Klasifikasi Gambar Lain
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

const NAV_LINKS = [
  ["#produk", "Produk"],
  ["#klasifikasi", "Cara Kerja"],
  ["#teknologi", "Teknologi"],
  ["#harga", "Harga"],
  ["#faq", "FAQ"],
];

export default function KlaifikiPage() {
  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div
      style={{ fontFamily: "Inter, sans-serif" }}
      className="min-h-screen bg-white text-zinc-900 overflow-x-hidden selection:bg-zinc-200 selection:text-zinc-900"
    >
      <header className="w-full max-w-7xl mx-auto px-6 h-20 flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5 group">
          <div className="relative flex items-center justify-center w-9 h-9 rounded-lg border-2 border-zinc-900 bg-white">
            <ScanFace className="w-5 h-5 text-zinc-900" strokeWidth={2.2} />
            <CheckCircle2 className="w-3.5 h-3.5 text-zinc-900 bg-white rounded-full absolute -bottom-1.5 -right-1.5" />
          </div>
          <span className="text-xl font-bold tracking-tight">Klaifiki</span>
        </a>

        <nav className="hidden md:flex items-center gap-8 text-[15px] font-medium text-zinc-600">
          {NAV_LINKS.map(([href, text]) => (
            <a key={href} href={href} className="hover:text-zinc-900 transition-colors">
              {text}
            </a>
          ))}
        </nav>

        <div className="flex items-center gap-3">
          <button
            type="button"
            className="hidden sm:inline-flex items-center justify-center px-5 py-2 text-sm font-medium border border-zinc-200 rounded-full hover:bg-zinc-50 transition-colors cursor-pointer"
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

      <main id="produk" className="relative pt-10 md:pt-14 pb-0">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[500px] md:h-[640px] -z-10"
          style={{
            background:
              "radial-gradient(circle at 25% 70%, rgba(167, 243, 208, 0.35) 0%, transparent 45%), radial-gradient(circle at 75% 65%, rgba(254, 205, 211, 0.35) 0%, transparent 45%), linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(249,250,251,0.6) 100%)",
          }}
        />

        <section className="max-w-4xl mx-auto px-6 text-center">
          <h1 className="text-4xl sm:text-5xl md:text-[56px] font-bold leading-[1.15]">
            Cek Apakah Gambar AI atau
            <br className="hidden sm:block" /> Non-AI (Karya Manusia)
          </h1>
          <p className="mt-5 text-base sm:text-lg text-zinc-600 max-w-2xl mx-auto leading-relaxed">
            Klaifikasi keaslian setiap visual dalam hitungan detik. Deteksi foto
            otentik, ilustrasi buatan manusia, atau hasil generator AI dengan
            analisis forensik piksel dan metadata.
          </p>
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
              className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-3.5 text-[15px] font-medium hover:text-zinc-600 transition-colors"
            >
              Pelajari Cara Kerja
            </a>
          </div>
        </section>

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

      <KlasifikasiSection />
    </div>
  );
}