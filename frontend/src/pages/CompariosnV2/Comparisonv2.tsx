import React, { useEffect, useRef, useState } from "react";
import { useBestExperiments } from "../../hooks/useExperiments";
import {
  usePredictSingle,
  usePredictCompare,
} from "../../hooks/usePredictions";
import type { PredictionResponse } from "../../types/api";
import { SearchIcon, Crown, Book } from "lucide-react";

const dashboardImg = "/dashboard.jpeg";

const MAX_FILE_SIZE_MB = 10;
const MAX_IMAGE_DIMENSION = 4096;

/* =====================================================================
 * HELPERS (Live Check)
 * ===================================================================== */

// Mapping label kelas resmi dari backend
const CLASS_LABEL_MAP: Record<string, "Real" | "Generated"> = {
  "0": "Real",
  "1": "Generated",
};

const resolveClassLabel = (label: string | null | undefined): string => {
  if (label === null || label === undefined) return "Unknown";
  const key = String(label).trim();
  return CLASS_LABEL_MAP[key] ?? key;
};

const isGeneratedLabel = (label: string | null | undefined): boolean => {
  if (label === null || label === undefined) return false;
  const raw = String(label).trim().toLowerCase();
  return (
    raw === "1" ||
    raw.includes("generated") ||
    raw.includes("ai") ||
    raw.includes("fake") ||
    raw.includes("synth")
  );
};

// Penanda juara evaluasi dataset (ditampilkan di Step 2 saja sebagai "Top Benchmark")
const TOP_BENCHMARK_KEYWORD = "vgg_colorshift";

const isTopBenchmarkModel = (modelName: string, experimentId: string) => {
  const name = modelName.toLowerCase();
  const id = experimentId.toLowerCase();
  const key = TOP_BENCHMARK_KEYWORD.toLowerCase();
  return name.includes(key) || id.includes(key);
};

// Deteksi model klasik / SVM yang umumnya hanya mengeluarkan hard label (0 / 1)
const isClassicalSvmModel = (
  modelName: string,
  experimentId: string,
  modelCategory?: string,
) => {
  const name = modelName.toLowerCase();
  const id = experimentId.toLowerCase();
  const cat = (modelCategory ?? "").toLowerCase();
  return (
    name.includes("svm") ||
    id.includes("svm") ||
    cat.includes("classic") ||
    cat.includes("klasik") ||
    cat.includes("svm")
  );
};

/** Perkecil dimensi gambar jika melebihi batas (proporsional) */
const compressImageIfNeeded = (
  file: File,
  maxDimension = MAX_IMAGE_DIMENSION,
  quality = 0.9,
): Promise<File> =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const { width, height } = img;
      if (width <= maxDimension && height <= maxDimension) {
        resolve(file);
        return;
      }

      const scale = Math.min(maxDimension / width, maxDimension / height);
      const targetWidth = Math.round(width * scale);
      const targetHeight = Math.round(height * scale);

      const canvas = document.createElement("canvas");
      canvas.width = targetWidth;
      canvas.height = targetHeight;

      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas context is not available."));
        return;
      }

      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

      const outputType = file.type === "image/png" ? "image/png" : "image/jpeg";
      canvas.toBlob(
        (blob) => {
          if (!blob) {
            reject(new Error("Failed to compress image."));
            return;
          }
          resolve(
            new File([blob], file.name, {
              type: outputType,
              lastModified: Date.now(),
            }),
          );
        },
        outputType,
        quality,
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Failed to load image."));
    };

    img.src = objectUrl;
  });

const prettifyModelName = (name: string) =>
  name
    .replace(/\.(pt|pth|joblib|pkl|onnx|h5)$/i, "")
    .replace(/[_-]+/g, " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());

/* =====================================================================
 * ICONS
 * ===================================================================== */

const UploadIcon = () => (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    fill="none"
    stroke="#fff"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    className="shrink-0"
  >
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

const UploadCloudIcon = () => (
  <svg
    width="22"
    height="22"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <path d="M12 16V4M7 9l5-5 5 5" />
    <path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
  </svg>
);

const CheckBadge: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <circle cx="12" cy="12" r="11" fill="#22c55e" />
    <path
      d="M7 12.5l3.2 3.2L17 8.8"
      stroke="#fff"
      strokeWidth="2.6"
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

const WarnBadge: React.FC<{ size?: number; color?: string }> = ({
  size = 16,
  color = "#ea580c",
}) => (
  <svg width={size} height={size} viewBox="0 0 24 24" className="shrink-0">
    <path d="M12 2.5 23 21H1L12 2.5Z" fill={color} />
    <path d="M12 9v5.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="12" cy="17.6" r="1.4" fill="#fff" />
  </svg>
);

/* Overlay statis: lingkaran konsentris berlapis, berpusat di sudut kanan bawah */
const BannerOverlay: React.FC<{ colors: [string, string] }> = ({ colors }) => {
  // Diameter tiap lapis (px), dari terluar ke terdalam
  const rings = [320, 260, 200, 140, 80];

  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 overflow-hidden"
    >
      {/* Glow dasar, titik pusat di sudut kanan bawah */}
      <div
        className="absolute inset-0"
        style={{
          background: `radial-gradient(260px 200px at 100% 100%, ${colors[0]}66, transparent 70%)`,
        }}
      />

      {/* Lingkaran konsentris: pusat = sudut kanan bawah */}
      {rings.map((size, i) => (
        <div
          key={size}
          className="absolute rounded-full"
          style={{
            width: size,
            height: size,
            right: -size / 2,
            bottom: -size / 2,
            background: `radial-gradient(circle at 50% 50%, ${colors[i % 2 === 0 ? 0 : 1]}${
              ["22", "2e", "3d", "4d", "66"][i]
            }, ${colors[0]}0d 100%)`,
            border: "1.2px solid rgba(255,255,255,0.55)",
          }}
        />
      ))}

      {/* Inti putih lembut di pusat */}
      <div
        className="absolute rounded-full bg-white/40"
        style={{ width: 36, height: 36, right: -18, bottom: -18 }}
      />

      {/* Titik aksen kecil */}
      <span className="absolute bottom-[34px] right-[120px] h-[5px] w-[5px] rounded-full bg-white/80" />
      <span
        className="absolute right-[64px] top-[22px] h-[4px] w-[4px] rounded-full"
        style={{ backgroundColor: colors[1], opacity: 0.8 }}
      />

      {/* Kilau diagonal tipis */}
      <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(255,255,255,0.55)_0%,rgba(255,255,255,0)_38%)]" />
      {/* Highlight garis atas */}
      <div className="absolute inset-x-0 top-0 h-px bg-white/70" />
    </div>
  );
};

/* Ilustrasi kanan banner kesimpulan */
const RobotIllustration: React.FC<{ variant: "uncertain" | "generated" }> = ({
  variant,
}) => {
  const isUncertain = variant === "uncertain";
  return (
    <svg
      width={isUncertain ? 150 : 130}
      height={isUncertain ? 130 : 120}
      viewBox={isUncertain ? "0 0 150 130" : "0 0 130 120"}
      fill="none"
    >
      {isUncertain ? (
        <>
          {/* 3 tanda tanya di atas kepala */}
          <text
            x="30"
            y="34"
            fontSize="22"
            fontWeight="800"
            fill="#7a70ff"
            fillOpacity="0.65"
            transform="rotate(-14 36 28)"
          >
            ?
          </text>
          <text x="66" y="24" fontSize="30" fontWeight="800" fill="#6d62ff">
            ?
          </text>
          <text
            x="104"
            y="34"
            fontSize="22"
            fontWeight="800"
            fill="#7a70ff"
            fillOpacity="0.65"
            transform="rotate(14 110 28)"
          >
            ?
          </text>

          {/* Antena */}
          <rect x="73.5" y="36" width="3" height="9" rx="1.5" fill="#c9c3ff" />
          <circle cx="75" cy="34" r="3.5" fill="#7a70ff" />

          {/* Telinga */}
          <rect x="31" y="62" width="9" height="18" rx="4.5" fill="#c9c3ff" />
          <rect x="110" y="62" width="9" height="18" rx="4.5" fill="#c9c3ff" />

          {/* Badan */}
          <rect x="38" y="104" width="74" height="40" rx="20" fill="#c9c3ff" />

          {/* Kepala */}
          <rect x="40" y="44" width="70" height="56" rx="22" fill="#ede9ff" />
          <rect x="47" y="52" width="56" height="36" rx="14" fill="#3b3a86" />

          {/* Alis (miring, tanda berpikir) */}
          <path
            d="M57 58l13-3"
            stroke="#e5e7ff"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
          <path
            d="M80 55l13 3"
            stroke="#e5e7ff"
            strokeWidth="2.4"
            strokeLinecap="round"
          />

          {/* Mata melirik ke atas-kanan */}
          <circle cx="64" cy="68" r="6" fill="#e5e7ff" />
          <circle cx="86" cy="68" r="6" fill="#e5e7ff" />
          <circle cx="66" cy="66" r="2.8" fill="#3b3a86" />
          <circle cx="88" cy="66" r="2.8" fill="#3b3a86" />

          {/* Mulut miring */}
          <path
            d="M68 79q7-3 14 0"
            stroke="#e5e7ff"
            strokeWidth="2.2"
            strokeLinecap="round"
          />

          {/* Lengan + tangan menyentuh dagu */}
          <path
            d="M108 120Q124 106 100 98"
            stroke="#c9c3ff"
            strokeWidth="9"
            strokeLinecap="round"
            fill="none"
          />
          <circle
            cx="96"
            cy="98"
            r="6.5"
            fill="#ede9ff"
            stroke="#c9c3ff"
            strokeWidth="2"
          />
        </>
      ) : (
        <>
          <path
            d="M108 14l2.6 6.4 6.4 2.6-6.4 2.6-2.6 6.4-2.6-6.4-6.4-2.6 6.4-2.6z"
            fill="#f59e0b"
          />
          <rect x="62" y="22" width="4" height="12" rx="2" fill="#fdba74" />
          <rect x="32" y="32" width="64" height="52" rx="18" fill="#fb923c" />
          <circle cx="53" cy="56" r="6" fill="#fff" />
          <circle cx="75" cy="56" r="6" fill="#fff" />
          <rect x="22" y="48" width="8" height="18" rx="4" fill="#fdba74" />
          <rect x="98" y="48" width="8" height="18" rx="4" fill="#fdba74" />
          <rect x="28" y="92" width="72" height="40" rx="20" fill="#fdba74" />
        </>
      )}
    </svg>
  );
};

const RealImageIllustration = () => (
  <svg width="120" height="100" viewBox="0 0 120 100" fill="none">
    <rect
      x="14"
      y="18"
      width="80"
      height="62"
      rx="14"
      fill="#fff"
      opacity="0.9"
    />
    <rect x="20" y="24" width="68" height="50" rx="10" fill="#86efac" />
    <circle cx="72" cy="38" r="5" fill="#16a34a" />
    <path d="M24 70l20-24 14 16 10-10 16 18z" fill="#4ade80" />
    <circle
      cx="92"
      cy="74"
      r="14"
      fill="#22c55e"
      stroke="#fff"
      strokeWidth="3"
    />
    <path
      d="M85.5 74.5l4.5 4.5 8-9"
      stroke="#fff"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M96 12l4-6M104 20l7-3M88 8l1-6"
      stroke="#22c55e"
      strokeWidth="2.5"
      strokeLinecap="round"
    />
  </svg>
);

/* =====================================================================
 * HERO SECTION
 * ===================================================================== */

interface HeroSectionProps {
  onStart?: () => void;
}

const HeroSection: React.FC<HeroSectionProps> = ({ onStart }) => {
  return (
    <section className="relative w-full overflow-x-hidden bg-[radial-gradient(650px_420px_at_10%_32%,rgba(16,185,129,0.08),transparent_65%),radial-gradient(650px_420px_at_90%_34%,rgba(249,115,22,0.09),transparent_65%),radial-gradient(900px_500px_at_50%_0%,rgba(236,232,252,0.85),transparent_60%),linear-gradient(180deg,#f7f6fc_0%,#f2f2fa_50%,#e9effa_100%)] px-4 pb-24 font-['Inter',system-ui,-apple-system,'Segoe_UI',Roboto,sans-serif] text-[#151a2d] max-[1100px]:pb-16">
      <div className="relative mx-auto w-full max-w-[1040px]">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-[-10%] top-0 h-screen bg-[linear-gradient(to_right,rgba(21,26,45,0.045)_1px,transparent_1px),linear-gradient(to_bottom,rgba(21,26,45,0.045)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_at_center,black_25%,transparent_72%)]"
        />
        {/* Hero Header — tetap di tengah vertikal (100vh) */}
        <div className="flex min-h-screen flex-col items-center justify-center py-12 text-center max-[1100px]:min-h-[80vh]">
          <h1 className="text-[88px] font-extrabold leading-[1.02] tracking-[-3.2px] text-[#151a2d] max-[1280px]:text-[74px] max-[1100px]:text-[48px] max-[1100px]:tracking-[-1.6px]">
            Is it <span className="text-[#15803d]">real</span>, or
            <br />
            <span className="bg-gradient-to-r from-[#c2410c] via-[#d97706] to-[#5b50f0] bg-clip-text text-transparent">
              AI-generated?
            </span>
          </h1>

          <p className="mx-auto mt-6 max-w-[460px] text-[18px] font-normal leading-[1.6] text-[#4a5064] max-[1100px]:text-[16px]">
            Upload any image to instantly detect AI-generated visuals and pixel
            artifacts.
          </p>

          <button
            type="button"
            onClick={onStart}
            className="mt-8 inline-flex h-[52px] cursor-pointer items-center gap-2.5 rounded-[10px] border-none bg-[#5b50f0] px-8 text-[17px] font-semibold text-white shadow-[0_10px_24px_rgba(91,80,240,0.35)] transition-all duration-200 hover:-translate-y-0.5 hover:bg-[#4f44e6] hover:shadow-[0_14px_28px_rgba(91,80,240,0.42)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-[#5b50f0]/30 active:translate-y-0"
          >
            <UploadIcon />
            Let&apos;s try
          </button>
        </div>

        {/* Dashboard Preview — ditarik lebih ke atas */}
        <div className="relative z-10 mx-auto -mt-48 w-full max-w-[1000px] overflow-hidden rounded-2xl border border-[#dcdfe8]/90 bg-white ring-1 ring-black/[0.03] shadow-[0_24px_60px_rgba(60,60,110,0.14),0_4px_14px_rgba(60,60,110,0.06)] max-[1100px]:-mt-10 max-[768px]:hidden">
          <img
            src={dashboardImg}
            alt="RealCheck AI dashboard preview comparing real photo and AI-generated image"
            className="block h-auto w-full scale-[1.01] object-cover"
          />
        </div>
      </div>
    </section>
  );
};

/* =====================================================================
 * LIVE CHECK SECTION
 * ===================================================================== */

const LiveCheckSection: React.FC = () => {
  const { data: bestData, isLoading } = useBestExperiments();
  const models = bestData?.data ?? [];

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [deselected, setDeselected] = useState<Set<string>>(new Set());
  const [results, setResults] = useState<PredictionResponse[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const predictSingle = usePredictSingle();
  const predictCompare = usePredictCompare();

  // Peta kategori model berdasarkan experiment_id untuk deteksi model klasik/SVM
  const modelCategoryMap = new Map(
    models.map((m) => [m.experiment_id, m.model_category]),
  );

  const selectedIds = models
    .filter((m) => !deselected.has(m.experiment_id))
    .map((m) => m.experiment_id);

  const handleFileSelect = async (file: File) => {
    setErrorMsg(null);
    if (!file.type.startsWith("image/")) {
      setErrorMsg("Please select a valid image file (JPG, PNG, or WEBP).");
      return;
    }

    try {
      const processedFile = await compressImageIfNeeded(file);

      if (processedFile.size > MAX_FILE_SIZE_MB * 1024 * 1024) {
        setErrorMsg(`File size exceeds ${MAX_FILE_SIZE_MB}MB limit.`);
        return;
      }

      setSelectedFile(processedFile);
      setResults([]);

      const reader = new FileReader();
      reader.onloadend = () => setPreview(reader.result as string);
      reader.readAsDataURL(processedFile);
    } catch (err) {
      console.error("Image compression failed:", err);
      setErrorMsg("Failed to process image. Please try another file.");
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragActive(false);
    const file = e.dataTransfer.files[0];
    if (file) void handleFileSelect(file);
  };

  const clearFile = () => {
    setSelectedFile(null);
    setPreview(null);
    setResults([]);
    setErrorMsg(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const toggleModel = (id: string) => {
    if (!selectedFile) return;
    setDeselected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const toggleAll = () => {
    if (!selectedFile) return;

    if (selectedIds.length === models.length) {
      setDeselected(new Set(models.map((m) => m.experiment_id)));
      clearFile();
    } else {
      setDeselected(new Set());
    }
  };

  const handlePredict = async () => {
    if (!selectedFile || selectedIds.length === 0) return;
    setResults([]);
    setErrorMsg(null);
    try {
      if (selectedIds.length > 1) {
        const response = await predictCompare.mutateAsync({
          experimentIds: selectedIds,
          image: selectedFile,
        });
        setResults(response.data);
      } else {
        const response = await predictSingle.mutateAsync({
          experimentId: selectedIds[0],
          image: selectedFile,
        });
        setResults([response.data]);
      }
    } catch (error) {
      console.error("Prediction failed:", error);
      setErrorMsg(
        "Prediction failed. Please make sure the API server is running and try again.",
      );
    }
  };

  const isPredicting = predictSingle.isPending || predictCompare.isPending;

  // Auto-scroll sedikit ke bawah saat analisis dimulai, agar section hasil
  // (skeleton -> hasil) langsung terlihat tanpa scroll manual.
  useEffect(() => {
    if (isPredicting) {
      resultsRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "nearest",
      });
    }
  }, [isPredicting]);

  // Setelah scan selesai, scroll halus ke bagian hasil (Conclusion di paling atas)
  useEffect(() => {
    if (!isPredicting && results.length > 0) {
      const timer = setTimeout(() => {
        resultsRef.current?.scrollIntoView({
          behavior: "smooth",
          block: "start",
        });
      }, 150);
      return () => clearTimeout(timer);
    }
  }, [isPredicting, results.length]);

  // Klasifikasi jenis output per hasil prediksi
  const classifyResult = (r: PredictionResponse) => {
    if (r.status !== "success") {
      return { isProbabilistic: false, isBinaryOutput: false, isNA: false };
    }
    const isClassical = isClassicalSvmModel(
      r.model_name,
      r.experiment_id,
      modelCategoryMap.get(r.experiment_id),
    );
    const hasConfidence = r.confidence !== null && r.confidence !== undefined;
    const isHardBinaryValue =
      !hasConfidence || r.confidence === 0 || r.confidence === 1;

    if (isClassical && isHardBinaryValue) {
      return { isProbabilistic: false, isBinaryOutput: true, isNA: false };
    }
    if (!hasConfidence) {
      return { isProbabilistic: false, isBinaryOutput: false, isNA: true };
    }
    return { isProbabilistic: true, isBinaryOutput: false, isNA: false };
  };

  // Urutan sorting:
  // 0: Berprobabilitas (confidence tinggi kiri -> rendah kanan)
  // 1: Binary Output / Label Only (SVM)
  // 2: N/A (tanpa skor, non-SVM)
  // 3: Error
  const getSortGroup = (r: PredictionResponse) => {
    if (r.status !== "success") return 3;
    const meta = classifyResult(r);
    if (meta.isProbabilistic) return 0;
    if (meta.isBinaryOutput) return 1;
    return 2;
  };

  const sortedResults = [...results].sort((a, b) => {
    const groupA = getSortGroup(a);
    const groupB = getSortGroup(b);
    if (groupA !== groupB) return groupA - groupB;

    if (groupA === 0) {
      return (b.confidence as number) - (a.confidence as number);
    }
    return 0;
  });

  const successResults = sortedResults.filter((r) => r.status === "success");
  const generatedCount = successResults.filter((r) =>
    isGeneratedLabel(r.predicted_label),
  ).length;
  const realCount = successResults.length - generatedCount;
  const isTie = generatedCount === realCount;
  const consensusIsGenerated = generatedCount > realCount;

  // Rata-rata confidence dari model berprobabilitas (untuk pill "Confidence is low")
  const probabilisticResults = successResults.filter(
    (r) => classifyResult(r).isProbabilistic,
  );
  const avgConfidencePct =
    probabilisticResults.length > 0
      ? Math.round(
          (probabilisticResults.reduce(
            (sum, r) => sum + (r.confidence as number),
            0,
          ) /
            probabilisticResults.length) *
            1000,
        ) / 10
      : null;

  // Tema banner kesimpulan: Uncertain / AI-generated / Not AI-generated
  const conclusionTheme = isTie
    ? {
        headline: "This photo is Uncertain",
        subtitle:
          "Our system is not confident whether this image was created using AI tools or not.",
        wrap: "border-[#fcd98a] bg-gradient-to-r from-[#fff7e6] via-[#fff3dc] to-[#f1eaff]",
        divider: "bg-[#f59e0b]",
        title: "text-[#1f2540]",
        subtitleColor: "text-[#6b7184]",
        overlay: ["#c4b5fd", "#fbbf24"] as [string, string],
      }
    : consensusIsGenerated
      ? {
          headline: "This photo is AI-generated",
          subtitle:
            "Our system detected signs that this image was created using AI tools.",
          wrap: "border-[#fcd9a8] bg-gradient-to-r from-[#fff3e2] to-[#ffedd5]",
          divider: "bg-[#ea580c]",
          title: "text-[#7c2d12]",
          subtitleColor: "text-[#6b7184]",
          overlay: ["#fdba74", "#fbbf24"] as [string, string],
        }
      : {
          headline: "This photo is Not AI-generated",
          subtitle:
            "Our system detected no signs that this image was created using AI tools.",
          wrap: "border-[#86efac] bg-gradient-to-r from-[#dcfce7] to-[#bbf7d0]/60",
          divider: "bg-[#16a34a]",
          title: "text-[#166534]",
          subtitleColor: "text-[#4a5a50]",
          overlay: ["#4ade80", "#bef264"] as [string, string],
        };

  const step1Done = Boolean(selectedFile);
  const step2Done = selectedIds.length > 0;
  const step3Done = sortedResults.length > 0;
  const showResultsSection = isPredicting || step3Done;
  const isStep2Locked = !step1Done;
  const skeletonCount = Math.max(selectedIds.length, 1);

  return (
    <section
      id="live-check"
      className="relative w-full bg-[linear-gradient(180deg,#e9effa_0%,#f4f5fc_35%,#f7f6fc_100%)] px-4 pb-24 pt-14 font-['Inter',system-ui,-apple-system,'Segoe_UI',Roboto,sans-serif] text-[#151a2d]"
    >
      <div className="mx-auto w-full max-w-[1040px]">
        {/* Section Header */}
        <div className="mb-10 text-center">
          <h2 className="text-[42px] font-extrabold leading-[1.08] tracking-[-1.6px] text-[#151a2d] max-[768px]:text-[30px]">
            Test your own image
          </h2>
          <p className="mx-auto mt-3 max-w-[460px] text-[15.5px] leading-[1.6] text-[#555b70]">
            Upload an image and select models to compare authenticity scores.
          </p>
        </div>

        {/* Main Workspace Shell */}
        <div className="flex flex-col gap-5">
          {/* TOP ROW: Step 1 (Left) & Step 2 (Right) */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {/* STEP 1: Upload Image */}
            <div className="flex flex-col rounded-[20px] border border-white/80 bg-white p-6 shadow-[0_12px_32px_-12px_rgba(40,45,95,0.14),0_2px_8px_rgba(40,45,95,0.04)] ring-1 ring-[#151a2d]/[0.06] sm:p-7">
              <div className="mb-4 flex items-center gap-3">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[12px] font-bold transition-colors ${
                    step1Done
                      ? "bg-[#16a34a] text-white"
                      : "bg-[#5b50f0] text-white"
                  }`}
                >
                  {step1Done ? "✓" : "1"}
                </span>
                <div>
                  <h3 className="text-[15px] font-bold text-[#151a2d]">
                    Upload Image
                  </h3>
                  <p className="text-[12px] text-[#73798c]">
                    JPG, PNG, or WEBP • Max {MAX_FILE_SIZE_MB}MB (auto-resized
                    above {MAX_IMAGE_DIMENSION}px)
                  </p>
                </div>
              </div>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/jpg,image/webp"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFileSelect(file);
                  e.target.value = "";
                }}
                className="hidden"
              />

              {!preview ? (
                <div
                  onDrop={handleDrop}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragActive(true);
                  }}
                  onDragLeave={() => setIsDragActive(false)}
                  onClick={() => fileInputRef.current?.click()}
                  className={`group flex min-h-[230px] flex-1 cursor-pointer flex-col items-center justify-center rounded-2xl border border-dashed p-7 text-center transition-all duration-200 ${
                    isDragActive
                      ? "border-[#5b50f0] bg-[#f2f0ff] ring-4 ring-[#5b50f0]/10"
                      : "border-[#cbd2e3] bg-[#f8f9fd] hover:border-[#5b50f0]/60 hover:bg-[#f4f3ff]"
                  }`}
                >
                  <div className="mb-3.5 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-[#5b50f0] shadow-[0_6px_16px_rgba(91,80,240,0.14)] ring-1 ring-[#5b50f0]/15 transition-transform duration-200 group-hover:-translate-y-0.5">
                    <UploadCloudIcon />
                  </div>
                  <p className="text-[15px] font-semibold text-[#151a2d]">
                    Drop an image here, or{" "}
                    <span className="text-[#5b50f0] underline decoration-[#5b50f0]/30 underline-offset-4">
                      browse
                    </span>
                  </p>
                </div>
              ) : (
                <div className="flex flex-1 flex-col overflow-hidden rounded-2xl bg-[#f5f6fb] p-3 ring-1 ring-[#e3e6f0]">
                  <div className="relative flex-1 overflow-hidden rounded-xl bg-white">
                    <img
                      src={preview}
                      alt="Selected preview"
                      className="h-[210px] w-full object-contain"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute right-2.5 top-2.5 cursor-pointer rounded-lg border-none bg-[#5b50f0] px-3 py-1.5 text-[12px] font-semibold text-white shadow-sm transition-colors hover:bg-[#4e43e5]"
                    >
                      Change
                    </button>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between px-1 text-[12px]">
                    <span className="truncate font-semibold text-[#151a2d]">
                      {selectedFile?.name}
                    </span>
                    <span className="ml-3 shrink-0 font-mono text-[#6b7184]">
                      {((selectedFile?.size || 0) / 1024).toFixed(1)} KB
                    </span>
                  </div>
                </div>
              )}

              {errorMsg && (
                <div className="mt-3 rounded-xl border border-[#fed7aa] bg-[#fff7ed] px-4 py-2.5 text-[13px] font-medium text-[#9a3412]">
                  {errorMsg}
                </div>
              )}
            </div>

            {/* STEP 2: Select Models & Analyze (locked until Step 1 done) */}
            <div
              className={`flex flex-col rounded-[20px] border border-white/80 p-6 shadow-[0_12px_32px_-12px_rgba(40,45,95,0.14),0_2px_8px_rgba(40,45,95,0.04)] ring-1 ring-[#151a2d]/[0.06] transition-all sm:p-7 ${
                isStep2Locked ? "bg-[#fafbfe]" : "bg-white"
              }`}
            >
              <div className="mb-4 flex items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg font-mono text-[12px] font-bold transition-colors ${
                      step1Done && step2Done
                        ? "bg-[#5b50f0] text-white"
                        : "bg-[#eef0f6] text-[#8a90a2]"
                    }`}
                  >
                    2
                  </span>
                  <div>
                    <h3
                      className={`text-[15px] font-bold ${
                        isStep2Locked ? "text-[#6b7184]" : "text-[#151a2d]"
                      }`}
                    >
                      Select Models
                    </h3>
                    <p className="text-[12px] text-[#73798c]">
                      {isStep2Locked
                        ? "Upload an image first to unlock"
                        : `${selectedIds.length}/${models.length} selected for comparison`}
                    </p>
                  </div>
                </div>
                {models.length > 0 && (
                  <button
                    type="button"
                    onClick={toggleAll}
                    disabled={isStep2Locked}
                    className={`border-none bg-transparent text-[12px] font-semibold transition-colors ${
                      isStep2Locked
                        ? "cursor-not-allowed text-[#a2a8b9]"
                        : "cursor-pointer text-[#5b50f0] hover:text-[#4338ca]"
                    }`}
                  >
                    {selectedIds.length === models.length
                      ? "Clear all"
                      : "Select all"}
                  </button>
                )}
              </div>

              <div className="flex-1">
                {isLoading ? (
                  <div className="flex h-[156px] items-center justify-center rounded-2xl bg-[#f8f9fd]">
                    <div className="h-5 w-5 animate-spin rounded-full border-2 border-[#5b50f0] border-t-transparent" />
                  </div>
                ) : (
                  <div
                    className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 ${
                      isStep2Locked ? "opacity-55" : "opacity-100"
                    }`}
                  >
                    {models.map((m) => {
                      const isSelected = selectedIds.includes(m.experiment_id);
                      const isTopBenchmark = isTopBenchmarkModel(
                        m.model_name,
                        m.experiment_id,
                      );

                      return (
                        <button
                          key={m.experiment_id}
                          type="button"
                          disabled={isStep2Locked}
                          onClick={() => toggleModel(m.experiment_id)}
                          className={`flex items-center gap-3 rounded-xl border p-3.5 text-left transition-all ${
                            isStep2Locked
                              ? isTopBenchmark
                                ? "cursor-not-allowed border-[#eab308]/50 bg-[#fefce8]/70"
                                : "cursor-not-allowed border-[#e6e9f2] bg-[#f4f5f9]"
                              : isTopBenchmark
                                ? isSelected
                                  ? "cursor-pointer border-[#eab308] bg-gradient-to-br from-[#fffbeb] via-[#fef9c3]/70 to-white shadow-[0_4px_14px_rgba(234,179,8,0.20)]"
                                  : "cursor-pointer border-[#eab308]/60 bg-[#fffbeb]/50 hover:border-[#eab308]"
                                : isSelected
                                  ? "cursor-pointer border-[#5b50f0]/50 bg-[#f6f5ff] shadow-[0_2px_10px_rgba(91,80,240,0.08)]"
                                  : "cursor-pointer border-[#e6e9f2] bg-white hover:border-[#c9c6fb]"
                          }`}
                        >
                          <span
                            className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-[5px] border transition-colors ${
                              isStep2Locked
                                ? "border-[#cbd2e3] bg-[#e5e8f0] text-[#9298ab]"
                                : isSelected
                                  ? isTopBenchmark
                                    ? "border-[#ca8a04] bg-[#eab308] text-white"
                                    : "border-[#5b50f0] bg-[#5b50f0] text-white"
                                  : isTopBenchmark
                                    ? "border-[#eab308]/70 bg-white"
                                    : "border-[#cbd2e3] bg-white"
                            }`}
                          >
                            {isSelected && (
                              <svg
                                width="10"
                                height="10"
                                viewBox="0 0 12 12"
                                fill="none"
                              >
                                <path
                                  d="M2.5 6.2L5 8.7L9.5 3.5"
                                  stroke="currentColor"
                                  strokeWidth="2"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            )}
                          </span>
                          <span className="min-w-0 flex-1">
                            {isTopBenchmark && (
                              <span className="mb-1 inline-flex items-center gap-0.5 rounded-full bg-[#fef08a] px-1.5 py-[1px] text-[8.5px] font-bold uppercase leading-tight tracking-[0.3px] text-[#854d0e] ring-1 ring-[#eab308]/40">
                                <Crown className="h-2 w-2" />
                                Top Benchmark
                              </span>
                            )}
                            <span
                              className={`block truncate text-[13px] font-semibold ${
                                isStep2Locked
                                  ? isTopBenchmark
                                    ? "text-[#854d0e]/80"
                                    : "text-[#6b7184]"
                                  : isTopBenchmark
                                    ? "text-[#713f12]"
                                    : "text-[#151a2d]"
                              }`}
                            >
                              {prettifyModelName(m.model_name)}
                            </span>
                            <span className="block truncate text-[11px] text-[#808699]">
                              {m.model_category} • {m.data_variant}
                            </span>
                          </span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handlePredict}
                disabled={
                  isStep2Locked || selectedIds.length === 0 || isPredicting
                }
                className={`mt-5 inline-flex h-[48px] w-full items-center justify-center gap-2 rounded-xl border-none text-[15px] font-semibold transition-all ${
                  isStep2Locked || selectedIds.length === 0 || isPredicting
                    ? "cursor-not-allowed bg-[#eef0f6] text-[#9298ab]"
                    : "cursor-pointer bg-[#5b50f0] text-white shadow-[0_12px_24px_-6px_rgba(91,80,240,0.45)] hover:-translate-y-0.5 hover:bg-[#4e43e5]"
                }`}
              >
                {isPredicting ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white border-t-transparent" />
                    Analyzing image...
                  </>
                ) : (
                  <>
                    <SearchIcon className="h-[17px] w-[17px]" />
                    Analyze Image
                  </>
                )}
              </button>
            </div>
          </div>

          {/* BOTTOM ROW: Step 3 (Hidden until analyzing or results exist) */}
          {showResultsSection && (
            <div
              ref={resultsRef}
              className="scroll-mt-6 rounded-[20px] border border-white/80 bg-[#f8f9fd] p-6 shadow-[0_12px_32px_-12px_rgba(40,45,95,0.14),0_2px_8px_rgba(40,45,95,0.04)] ring-1 ring-[#151a2d]/[0.06] sm:p-7"
            >
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#5b50f0] text-white">
                    <Book className="h-3.5 w-3.5" />
                  </span>
                  <div>
                    <h3 className="text-[15px] font-bold text-[#151a2d]">
                      Prediction Results
                    </h3>
                    <p className="text-[12px] text-[#73798c]">
                      {isPredicting
                        ? `Analyzing with ${skeletonCount} model${skeletonCount > 1 ? "s" : ""}...`
                        : ``}
                    </p>
                  </div>
                </div>

                {/* Skeleton Consensus Pill saat loading */}
                {isPredicting && (
                  <div className="h-8 w-44 animate-pulse rounded-full bg-[#e6e9f2]" />
                )}
              </div>

              {/* Conclusion — Uncertain / AI-generated / Not AI-generated */}
              {!isPredicting && successResults.length > 0 && (
                <div
                  className={`relative isolate mb-5 overflow-hidden rounded-2xl border px-5 py-5 sm:px-6 ${conclusionTheme.wrap}`}
                >
                  <BannerOverlay colors={conclusionTheme.overlay} />

                  <div className="relative z-10 flex items-center gap-4 sm:gap-5 sm:pr-36">
                    <div className="shrink-0">
                      {isTie ? (
                        <WarnBadge size={56} color="#f59e0b" />
                      ) : consensusIsGenerated ? (
                        <WarnBadge size={56} color="#fb923c" />
                      ) : (
                        <CheckBadge size={56} />
                      )}
                    </div>

                    <div
                      className={`h-14 w-[2px] shrink-0 rounded-full ${conclusionTheme.divider}`}
                    />

                    <div className="min-w-0">
                      <h4
                        className={`text-[22px] font-extrabold leading-tight tracking-[-0.4px] sm:text-[26px] ${conclusionTheme.title}`}
                      >
                        {conclusionTheme.headline}
                      </h4>
                      <p
                        className={`mt-1 max-w-[420px] text-[13.5px] leading-[1.5] ${conclusionTheme.subtitleColor}`}
                      >
                        {conclusionTheme.subtitle}
                      </p>

                      {isTie && avgConfidencePct !== null && (
                        <span className="mt-3 inline-flex items-center gap-2 rounded-full bg-[#fde8c4] px-3.5 py-1.5 text-[13px] font-medium text-[#3b3f55]">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#f97316] text-[11px] font-bold text-white">
                            i
                          </span>
                          Confidence is low:{" "}
                          <span className="font-bold text-[#ea580c]">
                            {avgConfidencePct.toFixed(1)}%
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Ilustrasi kanan (disembunyikan di mobile) */}
                  <div className="pointer-events-none absolute bottom-0 right-4 z-10 hidden items-end sm:flex">
                    {isTie ? (
                      <RobotIllustration variant="uncertain" />
                    ) : consensusIsGenerated ? (
                      <RobotIllustration variant="generated" />
                    ) : (
                      <RealImageIllustration />
                    )}
                  </div>
                </div>
              )}

              {isPredicting ? (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {Array.from({ length: skeletonCount }).map((_, idx) => (
                    <div
                      key={`skeleton-${idx}`}
                      className="rounded-xl bg-white p-4 shadow-[0_2px_10px_rgba(15,23,42,0.03)] ring-1 ring-[#e6e9f2]"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1 space-y-2">
                          <div className="h-3.5 w-3/4 animate-pulse rounded-md bg-[#e6e9f2]" />
                          <div className="h-2.5 w-1/3 animate-pulse rounded-md bg-[#eef0f6]" />
                        </div>
                        <div className="h-5 w-12 shrink-0 animate-pulse rounded-full bg-[#e6e9f2]" />
                      </div>
                      <div className="mt-4 space-y-2">
                        <div className="flex items-center justify-between">
                          <div className="h-2.5 w-16 animate-pulse rounded-md bg-[#eef0f6]" />
                          <div className="h-2.5 w-10 animate-pulse rounded-md bg-[#e6e9f2]" />
                        </div>
                        <div className="h-1.5 w-full animate-pulse rounded-full bg-[#eef0f6]" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {sortedResults.map((result, index) => {
                    const isSuccess = result.status === "success";
                    const { isProbabilistic, isBinaryOutput, isNA } =
                      classifyResult(result);
                    const isGenerated =
                      isSuccess && isGeneratedLabel(result.predicted_label);
                    const displayLabel = resolveClassLabel(
                      result.predicted_label,
                    );
                    const confidencePct =
                      isProbabilistic && result.confidence !== null
                        ? Math.round(result.confidence * 1000) / 10
                        : null;

                    return (
                      <div
                        key={`${result.experiment_id}-${index}`}
                        className={`rounded-xl p-4 ring-1 transition-all ${
                          isNA
                            ? "bg-[#f1f3f8] opacity-80 ring-[#dde1ec]"
                            : isBinaryOutput
                              ? "bg-[#f8fafc] ring-[#e2e8f0]"
                              : "bg-white shadow-[0_2px_10px_rgba(15,23,42,0.03)] ring-[#e6e9f2]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p
                              className={`truncate text-[13.5px] font-bold ${
                                isNA ? "text-[#6b7184]" : "text-[#151a2d]"
                              }`}
                            >
                              {prettifyModelName(result.model_name)}
                            </p>
                            <p className="truncate font-mono text-[10.5px] text-[#808699]">
                              {result.inference_time_ms.toFixed(1)} ms
                            </p>
                          </div>
                          {isSuccess ? (
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                                isNA
                                  ? "bg-[#e2e5ee] text-[#6b7184]"
                                  : isBinaryOutput
                                    ? isGenerated
                                      ? "bg-[#ffedd5]/80 text-[#9a3412] ring-1 ring-[#fed7aa]/70"
                                      : "bg-[#dcfce7]/80 text-[#166534] ring-1 ring-[#bbf7d0]/70"
                                    : isGenerated
                                      ? "bg-[#ffedd5] text-[#9a3412]"
                                      : "bg-[#dcfce7] text-[#166534]"
                              }`}
                            >
                              {isNA ? "N/A" : displayLabel}
                            </span>
                          ) : (
                            <span className="shrink-0 rounded-full bg-[#fee2e2] px-2.5 py-0.5 text-[11px] font-bold text-[#991b1b]">
                              Error
                            </span>
                          )}
                        </div>

                        {isSuccess ? (
                          isBinaryOutput ? null : (
                            <div className="mt-3">
                              <div className="mb-1.5 flex items-center justify-between text-[11.5px]">
                                <span
                                  className={
                                    isNA ? "text-[#808699]" : "text-[#73798c]"
                                  }
                                >
                                  {displayLabel}
                                </span>
                                <span
                                  className={`font-mono font-bold ${
                                    isNA
                                      ? "text-[#808699]"
                                      : isGenerated
                                        ? "text-[#c2410c]"
                                        : "text-[#15803d]"
                                  }`}
                                >
                                  {confidencePct !== null
                                    ? `${confidencePct.toFixed(1)}%`
                                    : "N/A"}
                                </span>
                              </div>
                              {confidencePct !== null ? (
                                <div className="h-1.5 overflow-hidden rounded-full bg-[#eef0f6]">
                                  <div
                                    className={`h-full rounded-full transition-all duration-500 ${
                                      isGenerated
                                        ? "bg-gradient-to-r from-[#f59e0b] to-[#ea580c]"
                                        : "bg-gradient-to-r from-[#22c55e] to-[#15803d]"
                                    }`}
                                    style={{
                                      width: `${Math.min(100, Math.max(0, confidencePct))}%`,
                                    }}
                                  />
                                </div>
                              ) : (
                                <div className="h-1.5 overflow-hidden rounded-full bg-[#e2e5ee]" />
                              )}
                            </div>
                          )
                        ) : (
                          <p className="mt-2.5 text-[12px] text-[#b91c1c]">
                            {result.error_message}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

/* =====================================================================
 * PAGE (Hero + Live Check)
 * ===================================================================== */

const RealCheckPage: React.FC = () => {
  // Tombol "Let's try" di hero men-scroll halus ke section Live Check
  const handleStart = () => {
    document
      .getElementById("live-check")
      ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <main className="w-full">
      <HeroSection onStart={handleStart} />
      <LiveCheckSection />
    </main>
  );
};

export default RealCheckPage;