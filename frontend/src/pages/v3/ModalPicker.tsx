import React from "react";
import {
  FaChartColumn,
  FaCircleCheck,
  FaLayerGroup,
  FaMagnifyingGlass,
  FaMicrochip,
  FaRightLeft,
  FaSliders,
  FaSpinner,
  FaStar,
} from "react-icons/fa6";

const WORDS: Record<string, string> = {
  svm: "SVM",
  cnn: "CNN",
  vgg: "VGG",
  lora: "LoRA",
  hist: "Histogram",
  rotate: "Rotasi",
  colorshift: "Color Shift",
  contrast: "Kontras",
};

// "VGG_lora_contrast.pt" -> "VGG LoRA Kontras"
export function normalizeName(raw: string) {
  return raw
    .replace(/\.(joblib|pkl|pt|pth|h5|onnx)$/i, "")
    .split(/[_\s-]+/)
    .filter(Boolean)
    .map((w) => WORDS[w.toLowerCase()] ?? w[0].toUpperCase() + w.slice(1))
    .join(" ");
}

// Urutan penting: "lora" dicek lebih dulu
const CATEGORIES = [
  {
    match: "lora",
    label: "LoRA",
    Icon: FaSliders,
    soft: "bg-amber-100 text-amber-700",
    solid: "bg-amber-500",
    active: "border-amber-500 bg-amber-50/70",
  },
  {
    match: "transfer",
    label: "Transfer Learning",
    Icon: FaRightLeft,
    soft: "bg-emerald-100 text-emerald-700",
    solid: "bg-emerald-600",
    active: "border-emerald-500 bg-emerald-50/70",
  },
  {
    match: "cnn",
    label: "CNN",
    Icon: FaLayerGroup,
    soft: "bg-violet-100 text-violet-700",
    solid: "bg-violet-600",
    active: "border-violet-500 bg-violet-50/70",
  },
  {
    match: "classic",
    label: "Classical",
    Icon: FaChartColumn,
    soft: "bg-sky-100 text-sky-700",
    solid: "bg-sky-600",
    active: "border-sky-500 bg-sky-50/70",
  },
];

const FALLBACK = {
  label: "",
  Icon: FaMicrochip,
  soft: "bg-zinc-100 text-zinc-700",
  solid: "bg-zinc-800",
  active: "border-zinc-900 bg-zinc-50",
};

type Model = {
  experiment_id: string;
  model_name: string;
  model_category: string;
  architecture: string;
  test_accuracy: number | null;
};

type Props = {
  models: Model[];
  selectedIds: string[];
  isLoading: boolean;
  isError: boolean;
  isPredicting: boolean;
  canAnalyze: boolean;
  onToggle: (id: string) => void;
  onAnalyze: () => void;
};

export default function ModelPicker({
  models,
  selectedIds,
  isLoading,
  isError,
  isPredicting,
  canAnalyze,
  onToggle,
  onAnalyze,
}: Props) {
  const best = Math.max(0, ...models.map((m) => m.test_accuracy ?? 0));

  return (
    <div className="bg-white rounded-3xl border border-zinc-200 shadow-sm p-6 flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 rounded-xl bg-zinc-900 text-white flex items-center justify-center">
            <FaMicrochip className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-lg font-bold">2. Pilih Model Deteksi</h3>
            <p className="text-xs text-zinc-500">
              {selectedIds.length} dari {models.length} model dipilih
            </p>
          </div>
        </div>

        {isLoading && <p className="text-sm text-zinc-500">Memuat model...</p>}
        {isError && (
          <p className="text-sm text-red-700">
            Gagal memuat model. Muat ulang halaman.
          </p>
        )}
        {!isLoading && !isError && models.length === 0 && (
          <p className="text-sm text-zinc-500">Belum ada model tersedia.</p>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 auto-rows-fr gap-4">
          {models.map((m) => {
            const category = String(m.model_category);
            const s =
              CATEGORIES.find((c) => category.toLowerCase().includes(c.match)) ??
              FALLBACK;
            const selected = selectedIds.includes(m.experiment_id);
            const percent =
              m.test_accuracy === null ? null : m.test_accuracy * 100;

            return (
              <button
                key={m.experiment_id}
                type="button"
                aria-pressed={selected}
                disabled={isPredicting}
                onClick={() => onToggle(m.experiment_id)}
                className={`relative flex flex-col text-left p-4 rounded-2xl border-2 min-w-0 cursor-pointer transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-zinc-900 disabled:cursor-not-allowed disabled:opacity-60 ${
                  selected ? s.active : "border-zinc-200 hover:border-zinc-400"
                }`}
              >
                {best > 0 && m.test_accuracy === best && (
                  <span className="absolute -top-2.5 right-3 flex items-center gap-1 rounded-full bg-zinc-900 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                    <FaStar className="text-amber-300" />
                    Rekomendasi
                  </span>
                )}

                <span className="flex items-start justify-between">
                  <span
                    className={`w-11 h-11 rounded-xl flex items-center justify-center ${
                      selected ? `${s.solid} text-white` : s.soft
                    }`}
                  >
                    <s.Icon className="w-5 h-5" />
                  </span>
                  {selected ? (
                    <FaCircleCheck className="w-5 h-5 text-zinc-900" />
                  ) : (
                    <span className="w-5 h-5 rounded-full border-2 border-zinc-300" />
                  )}
                </span>

                <span className="block mt-3 text-base font-bold leading-tight">
                  {s.label || category}
                </span>
                <span className="block mt-1 text-sm text-zinc-700 break-words">
                  {normalizeName(m.model_name)}
                </span>
                <span className="block text-xs text-zinc-500">
                  Arsitektur {normalizeName(m.architecture)}
                </span>

                <span className="block mt-auto pt-4">
                  <span className="flex justify-between text-xs">
                    <span className="text-zinc-500">Akurasi</span>
                    <span className="font-bold">
                      {percent === null ? "N/A" : `${percent.toFixed(1)}%`}
                    </span>
                  </span>
                  <span className="block mt-1.5 h-1.5 rounded-full bg-zinc-200 overflow-hidden">
                    <span
                      className={`block h-full rounded-full ${s.solid}`}
                      style={{ width: `${percent ?? 0}%` }}
                    />
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <button
        type="button"
        onClick={onAnalyze}
        disabled={!canAnalyze}
        className="mt-6 w-full py-3.5 px-4 rounded-xl bg-zinc-900 hover:bg-zinc-800 text-white text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
      >
        {isPredicting ? (
          <FaSpinner className="animate-spin" />
        ) : (
          <FaMagnifyingGlass />
        )}
        {isPredicting ? "Menganalisis..." : "Mulai Klasifikasi"}
      </button>
    </div>
  );
}