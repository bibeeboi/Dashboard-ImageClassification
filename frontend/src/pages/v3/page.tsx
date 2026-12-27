"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Bot,
  Check,
  CheckCircle2,
  Cpu,
  HelpCircle,
  ImagePlus,
  Loader2,
  RefreshCw,
  ScanEye,
  ScanFace,
  SearchCheck,
  ShieldCheck,
  Sparkles,
  Upload,
  UploadCloud,
} from "lucide-react";
import { useBestExperiments } from "../../hooks/useExperiments";
import {
  usePredictSingle,
  usePredictCompare,
} from "../../hooks/usePredictions";
import type { PredictionResponse } from "../../types/api";
import { formatClassLabel } from "../../utils/classLabels";

// Label resmi backend adalah "0" untuk Real dan "1" untuk Generated.
// Variasi teks tetap didukung untuk kompatibilitas dengan model lama.
const AI_LABELS = [
  "1",
  "ai",
  "fake",
  "synthetic",
  "generated",
  "ai_generated",
  "artificial",
];
const REAL_LABELS = ["0", "real", "human", "non_ai", "authentic", "original"];

const MAX_SIZE = 10 * 1024 * 1024;
const card =
  "bg-white rounded-2xl border border-zinc-200/80 shadow-[0_8px_30px_rgb(0,0,0,0.03)] p-6 flex flex-col justify-between";
const secondaryButton =
  "mt-5 w-full py-2.5 px-4 rounded-xl border border-zinc-200 bg-white hover:bg-zinc-50 text-xs sm:text-sm font-semibold text-zinc-700 flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed";

const STEP_ICONS: Record<string, React.ElementType> = {
  "1": ImagePlus,
  "2": Cpu,
  "3": SearchCheck,
};
const STEP_LABELS = ["Unggah Gambar", "Pilih Model Deteksi", "Hasil Analisis"];

function StepTitle({
  number,
  children,
  subtitle,
  badge,
}: {
  number: string;
  children: React.ReactNode;
  subtitle?: string;
  badge?: React.ReactNode;
}) {
  const Icon = STEP_ICONS[number];

  return (
    <div className="mb-4 flex items-center gap-3">
      <span className="w-10 h-10 shrink-0 rounded-xl bg-emerald-50 border border-emerald-200/70 text-emerald-600 flex items-center justify-center">
        <Icon className="w-5 h-5" />
      </span>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-base sm:text-lg font-bold text-zinc-900 tracking-tight">
            {number}. {children}
          </h3>
          {badge}
        </div>
        {subtitle && <p className="mt-0.5 text-xs text-zinc-400">{subtitle}</p>}
      </div>
    </div>
  );
}

const amber = {
  solid: "bg-amber-500",
  bar: "bg-amber-400",
  badge: "bg-amber-50 text-amber-700 border border-amber-200/60",
  text: "text-amber-700",
};

const VERDICTS = {
  real: {
    title: "Karya Manusia (Non-AI)",
    note: "100% Karya Manusia · Tetap hormati sumbernya.",
    icon: ShieldCheck,
    box: "border-emerald-200/80 bg-[#f2fbf7]",
    solid: "bg-emerald-600",
    bar: "bg-emerald-500",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200/60",
    text: "text-emerald-700",
  },
  ai: {
    ...amber,
    title: "Buatan AI (Generated)",
    note: "Terindikasi hasil generator AI. Periksa dulu sebelum dibagikan.",
    icon: Bot,
    box: "border-amber-200/80 bg-amber-50/60",
  },
  mixed: {
    ...amber,
    title: "Model Tidak Sepakat",
    note: "Hasil belum meyakinkan. Cek asal gambar secara manual.",
    icon: HelpCircle,
    box: "border-amber-200/80 bg-amber-50/50",
  },
  unknown: {
    title: "Belum Bisa Disimpulkan",
    note: "Lihat label dari tiap model di samping.",
    icon: HelpCircle,
    box: "border-zinc-200 bg-zinc-50",
    solid: "bg-zinc-600",
    bar: "bg-zinc-500",
    badge: "bg-zinc-100 text-zinc-700 border border-zinc-200",
    text: "text-zinc-700",
  },
};

type Kind = "real" | "ai" | "mixed" | "unknown";

function getKind(result: PredictionResponse): Kind {
  const key = String(result.predicted_label ?? "")
    .toLowerCase()
    .replace(/[\s-]+/g, "_");
  if (AI_LABELS.includes(key)) return "ai";
  if (REAL_LABELS.includes(key)) return "real";
  return "unknown";
}

const pulse = "animate-pulse motion-reduce:animate-none";

function ResultSkeleton({
  preview,
  count,
}: {
  preview: string | null;
  count: number;
}) {
  return (
    <div>
      <style>{`
        @keyframes klaifiki-scan {
          0%, 100% { top: 0; }
          50% { top: calc(100% - 4px); }
        }
        .klaifiki-scan { animation: klaifiki-scan 2s ease-in-out infinite; }
        @media (prefers-reduced-motion: reduce) {
          .klaifiki-scan { display: none; }
        }
      `}</style>

      <p className="mb-4 flex items-center justify-center gap-2 text-sm font-semibold text-zinc-700">
        <Loader2 className="w-4 h-4 animate-spin" />
        Menganalisis gambar dengan {count} model...
      </p>

      <div aria-hidden="true" className="grid gap-4 md:grid-cols-2 items-start">
        {/* Skeleton kesimpulan, gambar asli sambil "dipindai" */}
        <div className="rounded-2xl border-2 border-zinc-200 bg-white overflow-hidden">
          <div className="relative h-56 bg-zinc-100 overflow-hidden">
            {preview && (
              <img
                src={preview}
                alt=""
                className="w-full h-full object-contain opacity-70"
              />
            )}
            <div className="klaifiki-scan absolute inset-x-0 top-0 h-1 bg-emerald-400 shadow-[0_0_18px_6px_rgba(52,211,153,0.55)]" />
          </div>
          <div className={`p-4 flex flex-col items-center ${pulse}`}>
            <div className="w-12 h-12 rounded-full bg-zinc-200" />
            <div className="mt-3 h-7 w-40 rounded-md bg-zinc-200" />
            <div className="mt-2 h-4 w-3/4 rounded-md bg-zinc-200" />
            {count > 1 && (
              <div className="mt-3 h-3 w-1/2 rounded bg-zinc-200" />
            )}
          </div>
        </div>

        {/* Skeleton kartu per model, muncul bergantian */}
        <div className="space-y-3">
          {Array.from({ length: count }, (_, i) => (
            <div
              key={i}
              className={`rounded-2xl border border-zinc-200 bg-white p-3 ${pulse}`}
              style={{ animationDelay: `${i * 200}ms` }}
            >
              <div className="flex justify-between">
                <div className="h-4 w-32 rounded-md bg-zinc-200" />
                <div className="h-4 w-10 rounded-md bg-zinc-200" />
              </div>
              <div className="mt-3 h-2 rounded-full bg-zinc-200" />
              <div className="mt-2 flex justify-between">
                <div className="h-3 w-28 rounded bg-zinc-200" />
                <div className="h-3 w-12 rounded bg-zinc-200" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function VerdictSummary({
  results,
  preview,
}: {
  results: PredictionResponse[];
  preview: string | null;
}) {
  const kinds = results.filter((r) => r.status === "success").map(getKind);
  if (kinds.length === 0) return null;

  const kind: Kind = kinds.every((k) => k === kinds[0]) ? kinds[0] : "mixed";
  const v = VERDICTS[kind];
  const Icon = v.icon;
  const aiCount = kinds.filter((k) => k === "ai").length;
  const realCount = kinds.filter((k) => k === "real").length;
  const unknownCount = kinds.filter((k) => k === "unknown").length;

  return (
    <div className="flex flex-col h-full">
      <p className="text-xs font-semibold text-zinc-700 mb-2.5">
        Gambar Teranalisis
      </p>
      <div
        className={`rounded-xl border overflow-hidden text-center flex-1 flex flex-col justify-between ${v.box}`}
      >
        {preview && (
          <div className="bg-white p-2.5 border-b border-zinc-100/80">
            <img
              src={preview}
              alt="Gambar yang dianalisis"
              className="w-full h-44 sm:h-48 object-contain rounded-lg"
            />
          </div>
        )}
        <div className="p-4 flex flex-col items-center justify-center flex-1">
          <div className="flex items-center gap-1.5">
            <span
              className={`w-5 h-5 rounded-full text-white flex items-center justify-center shrink-0 ${v.solid}`}
            >
              <Icon className="w-3.5 h-3.5" />
            </span>
            <h4 className={`text-base sm:text-lg font-bold ${v.text}`}>
              {v.title}
            </h4>
          </div>
          <p className="mt-1 text-xs text-zinc-600">{v.note}</p>
          {kinds.length > 1 && (
            <p className="mt-1.5 text-[11px] font-medium text-zinc-500">
              Dari {kinds.length} model: {realCount} mendeteksi asli, {aiCount}{" "}
              mendeteksi AI
              {unknownCount > 0 ? `, ${unknownCount} tidak dikenali` : ""}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function ResultCard({ result }: { result: PredictionResponse }) {
  if (result.status !== "success") {
    return (
      <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">
        <p className="font-semibold">{result.model_name}</p>
        <p>{result.error_message ?? "Model gagal memproses gambar."}</p>
      </div>
    );
  }

  const kind = getKind(result);
  const v = VERDICTS[kind];
  const label =
    kind === "ai"
      ? "Terdeteksi AI"
      : kind === "real"
        ? "Asli (Non-AI)"
        : formatClassLabel(result.predicted_label);
  const percent = result.confidence === null ? null : result.confidence * 100;

  return (
    <div className="rounded-xl border border-zinc-100 bg-zinc-50/40 px-3.5 py-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <span className="font-semibold text-zinc-800 truncate">
            {result.model_name}
          </span>
          <span
            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold shrink-0 ${v.badge}`}
          >
            {label}
          </span>
        </div>
        <span className="text-[11px] font-semibold text-zinc-600 shrink-0">
          {percent !== null ? `${percent.toFixed(1)}%` : "-"}
        </span>
      </div>
      {percent !== null && (
        <div className="mt-2 h-1.5 rounded-full bg-zinc-200/70 overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ${v.bar}`}
            style={{ width: `${percent}%` }}
          />
        </div>
      )}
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
        const response = await predictCompare.mutateAsync({
          experimentIds: selectedIds,
          image: file,
        });
        setResults(response.data);
      } else {
        const response = await predictSingle.mutateAsync({
          experimentId: selectedIds[0],
          image: file,
        });
        setResults([response.data]);
      }
    } catch (err) {
      console.error("Prediction failed:", err);
      setError("Analisis gagal. Periksa koneksi ke server, lalu coba lagi.");
    }
  };

  const bestAccuracy = Math.max(...models.map((m) => m.test_accuracy ?? 0));
  const successResults = results.filter((r) => r.status === "success");
  const consensusKind: Kind | null =
    successResults.length === 0
      ? null
      : successResults.map(getKind).every((k, _, arr) => k === arr[0])
        ? getKind(successResults[0])
        : "mixed";

  return (
    <section
      id="klasifikasi"
      className="relative isolate overflow-hidden w-full bg-[#f8fbf9] text-zinc-900 py-16 sm:py-20 px-4 sm:px-6 border-t border-zinc-200/60"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -z-10"
        style={{
          background:
            "radial-gradient(ellipse 45% 45% at 43% 50%, rgba(167, 243, 208, 0.5) 0%, transparent 70%), radial-gradient(ellipse 45% 45% at 57% 50%, rgba(254, 205, 211, 0.42) 0%, transparent 70%)",
        }}
      />

      <div className="max-w-5xl mx-auto">
        <div className="text-center mb-10">
          <h2 className="text-3xl sm:text-4xl md:text-[42px] font-bold tracking-tight text-zinc-900">
            Klasifikasi Gambar AI vs Non-AI
          </h2>
          <p className="mt-2.5 text-sm sm:text-[15px] text-zinc-500 max-w-2xl mx-auto">
            Unggah gambar, pilih model deteksi, dan lihat hasil analisis dalam 3
            langkah mudah.
          </p>

          <div className="mt-6 hidden sm:flex items-center justify-center gap-4 text-xs font-medium text-zinc-600">
            {STEP_LABELS.map((label, i) => {
              const Icon = STEP_ICONS[String(i + 1)];
              return (
                <React.Fragment key={label}>
                  {i > 0 && <ArrowRight className="w-4 h-4 text-zinc-300" />}
                  <span className="inline-flex items-center gap-2">
                    <span className="w-6 h-6 rounded-md bg-emerald-50 text-emerald-600 flex items-center justify-center">
                      <Icon className="w-3.5 h-3.5" />
                    </span>
                    {label}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="mb-6 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700 text-center"
          >
            {error}
          </p>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-stretch">
          {/* Card 1: Unggah Gambar */}
          <div className={card}>
            <div>
              <StepTitle number="1">Unggah Gambar</StepTitle>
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
                className="w-full h-44 rounded-xl border border-dashed border-zinc-300/90 bg-zinc-50/60 hover:bg-zinc-50 hover:border-zinc-400 transition-colors flex flex-col items-center justify-center px-6 cursor-pointer group"
              >
                <UploadCloud className="w-7 h-7 text-zinc-600 mb-2.5 group-hover:scale-105 transition-transform" />
                <span className="text-xs sm:text-sm font-semibold text-zinc-800">
                  Seret &amp; lepas gambar di sini atau klik untuk unggah
                </span>
                <span className="mt-1 text-[11px] text-zinc-400">
                  Mendukung JPG, PNG · Maksimal 10MB
                </span>
              </button>

              {file && preview && (
                <div className="mt-3.5 flex items-center gap-3 p-2.5 rounded-xl border border-zinc-200/80 bg-white">
                  <img
                    src={preview}
                    alt="Pratinjau gambar unggahan"
                    className="w-10 h-10 rounded-lg object-cover border border-zinc-100"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-zinc-900 truncate">
                      {file.name}
                    </p>
                    <p className="text-[11px] text-zinc-400">
                      {(file.size / (1024 * 1024)).toFixed(2)} MB
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-semibold shrink-0">
                    <Check className="w-3 h-3" />
                    File Siap
                  </span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={openPicker}
              disabled={isPredicting}
              className={secondaryButton}
            >
              <RefreshCw className="w-3.5 h-3.5" />
              {file ? "Ganti Gambar" : "Pilih Gambar"}
            </button>
          </div>

          {/* Card 2: Pilih Model Deteksi */}
          <div className={card}>
            <div>
              <StepTitle
                number="2"
                subtitle={
                  models.length > 0
                    ? `Pilih model yang digunakan (${selectedIds.length} model aktif)`
                    : undefined
                }
              >
                Pilih Model Deteksi
              </StepTitle>
              {isLoading && (
                <p className="text-xs text-zinc-500">Memuat model...</p>
              )}
              {isError && (
                <p className="text-xs text-red-700">
                  Gagal memuat model. Muat ulang halaman.
                </p>
              )}
              {!isLoading && !isError && models.length === 0 && (
                <p className="text-xs text-zinc-500">
                  Belum ada model tersedia.
                </p>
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
                      className={`text-left p-3.5 rounded-xl border transition-all min-w-0 cursor-pointer flex flex-col justify-between ${
                        isSelected
                          ? "border-emerald-400/70 bg-white shadow-[0_2px_10px_rgba(16,185,129,0.06)]"
                          : "border-zinc-200/80 bg-zinc-50/40 hover:border-zinc-300"
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-xs font-bold text-zinc-900">
                            {m.model_category}
                          </span>
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 transition-colors ${
                              isSelected
                                ? "bg-emerald-500 text-white"
                                : "border border-zinc-300 bg-white"
                            }`}
                          >
                            {isSelected && <Check className="w-2.5 h-2.5" />}
                          </span>
                        </div>
                        <span className="block mt-0.5 text-[11px] text-zinc-400 break-words">
                          {m.model_name}
                        </span>
                      </div>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-zinc-600">
                          {m.test_accuracy === null
                            ? "Akurasi N/A"
                            : `Akurasi ${(m.test_accuracy * 100).toFixed(1)}%`}
                        </span>
                        <span
                          className={`inline-flex items-center gap-0.5 text-[10px] font-semibold ${
                            isSelected ? "text-emerald-600" : "text-zinc-400"
                          }`}
                        >
                          {isSelected && <Check className="w-3 h-3" />}
                          {isSelected ? "Aktif" : "Nonaktif"}
                        </span>
                      </div>
                      {bestAccuracy > 0 && m.test_accuracy === bestAccuracy && (
                        <span className="mt-1 text-[10px] font-medium text-emerald-700">
                          Rekomendasi
                        </span>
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
              className="mt-5 w-full py-3 px-4 rounded-xl bg-gradient-to-r from-zinc-900 to-zinc-800 hover:from-black hover:to-zinc-900 text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-all shadow-sm cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ScanEye className="w-4 h-4" />
              {isPredicting ? "Menganalisis..." : "Mulai Klasifikasi"}
            </button>
          </div>

          {/* Card 3: Hasil Analisis */}
          <div className={`${card} lg:col-span-2`}>
            <div aria-live="polite">
              <StepTitle
                number="3"
                subtitle={
                  results.length > 0 && file
                    ? `Format: ${file.type === "image/png" ? "PNG" : "JPG"} · ${(
                        file.size /
                        (1024 * 1024)
                      ).toFixed(2)} MB · ${results.length} Model Digunakan`
                    : undefined
                }
                badge={
                  results.length > 0 ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/70 text-[10px] font-semibold">
                      <CheckCircle2 className="w-3 h-3" />
                      Analisis Selesai
                    </span>
                  ) : undefined
                }
              >
                Hasil Analisis
              </StepTitle>

              {isPredicting ? (
                <ResultSkeleton preview={preview} count={selectedIds.length} />
              ) : results.length === 0 ? (
                <div className="rounded-xl border border-dashed border-zinc-200 bg-zinc-50/50 p-10 text-center">
                  <SearchCheck className="w-7 h-7 text-zinc-300 mx-auto mb-2" />
                  <p className="text-xs sm:text-sm font-medium text-zinc-500">
                    Unggah gambar lalu klik Mulai Klasifikasi untuk melihat
                    hasil analisis.
                  </p>
                </div>
              ) : (
                <div className="grid gap-6 md:grid-cols-2 items-stretch">
                  <VerdictSummary results={results} preview={preview} />
                  <div className="flex flex-col">
                    <p className="text-xs font-semibold text-zinc-700 mb-2.5">
                      Rincian Analisis Per Model
                    </p>
                    <div className="space-y-2.5 flex-1">
                      {results.map((r) => (
                        <ResultCard key={r.experiment_id} result={r} />
                      ))}
                    </div>
                    {consensusKind && (
                      <div className="mt-3.5 rounded-xl border border-zinc-200/80 bg-zinc-50/80 px-3.5 py-2.5 flex items-center gap-2 text-xs text-zinc-600">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${VERDICTS[consensusKind].text}`}
                        />
                        <span>
                          Hasil Konsensus:{" "}
                          <strong className={VERDICTS[consensusKind].text}>
                            {VERDICTS[consensusKind].title}
                          </strong>
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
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
            <a
              key={href}
              href={href}
              className="hover:text-zinc-900 transition-colors"
            >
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

      {/* Section atas: murni putih bersih tanpa glow */}
      <main id="produk" className="relative bg-white pt-10 md:pt-14 pb-0">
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
          </div>
        </section>

        <section className="mt-6 md:mt-8 w-full max-w-[1440px] mx-auto px-2 sm:px-4 flex justify-center pb-8 md:pb-16">
          <div className="w-full relative flex justify-center">
            <img
              src="/v4.png"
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