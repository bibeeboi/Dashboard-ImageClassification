import { MotionConfig, motion } from "framer-motion";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Cpu, ScanFace, ScanLine } from "lucide-react";
import { useBestExperiments } from "../../hooks/useExperiments";
import type { ExperimentDetail } from "../../types/api";

const sectionCard =
  "relative overflow-hidden rounded-3xl bg-white border border-zinc-200 shadow-sm p-6 md:p-7";
const startCard =
  "relative mx-auto max-w-2xl overflow-hidden rounded-3xl border-2 border-zinc-900 bg-white px-6 py-10 md:px-12 text-center shadow-sm";

const CATEGORY_BADGE: Record<string, string> = {
  Classical: "bg-zinc-900 text-white",
  CNN: "bg-emerald-600 text-white",
  "Transfer Learning": "bg-amber-500 text-zinc-900",
  LoRA: "bg-rose-500 text-white",
};

const DATA_VARIANTS = [
  {
    id: "original",
    title: "Original",
    desc: "Tanpa augmentasi (baseline)",
    share: "25%",
    color: "bg-zinc-900",
    text: "text-white",
    tag: "Baseline",
  },
  {
    id: "colorshift",
    title: "Color Shift",
    desc: "Pergeseran warna (hue/brightness)",
    share: "25%",
    color: "bg-zinc-700",
    text: "text-white",
    tag: "Augmentasi",
  },
  {
    id: "contrast",
    title: "Contrast",
    desc: "Penyesuaian kontras",
    share: "25%",
    color: "bg-emerald-600",
    text: "text-white",
    tag: "Augmentasi",
  },
  {
    id: "rotate",
    title: "Rotate",
    desc: "Rotasi citra",
    share: "25%",
    color: "bg-amber-400",
    text: "text-zinc-900",
    tag: "Augmentasi",
  },
];

const SAMPLE_VARIANTS = [
  {
    id: "original",
    tag: "Original",
    title: "Original",
    param: "Baseline, tanpa transformasi",
    src: "/arsitektur/original.png",
  },
  {
    id: "colorshift",
    tag: "Aug 1",
    title: "Color Shift",
    param: "Pergeseran warna (hue/brightness)",
    src: "/arsitektur/colorshift.png",
  },
  {
    id: "contrast",
    tag: "Aug 2",
    title: "Contrast",
    param: "Penyesuaian kontras",
    src: "/arsitektur/contrast.png",
  },
  {
    id: "rotate",
    tag: "Aug 3",
    title: "Rotate",
    param: "Rotasi citra",
    src: "/arsitektur/rotate.png",
  },
];

const APPROACHES = [
  {
    id: "classical",
    category: "Classical",
    title: "SVM + Fitur Manual",
    story:
      "Fitur tekstur dan warna diekstrak manual (HOG, histogram warna, LBP), lalu diklasifikasikan dengan SVM kernel linear.",
    facts: [
      ["Fitur HOG", "1.568 dimensi"],
      ["Histogram warna", "768 dimensi"],
      ["Fitur LBP", "10 dimensi"],
      ["Format model", ".joblib"],
    ],
  },
  {
    id: "cnn",
    category: "CNN",
    title: "CNN Kustom",
    story:
      "Tiga blok konvolusi (32 → 64 → 128) dengan BatchNorm, ReLU, dan MaxPool, diakhiri adaptive average pooling dan classifier linear 2 kelas.",
    facts: [
      ["Blok konvolusi", "3 (32 → 64 → 128)"],
      ["Pooling", "AdaptiveAvgPool 1×1"],
      ["Classifier", "Linear 128 → 2"],
      ["Format model", ".pt"],
    ],
  },
  {
    id: "transfer",
    category: "Transfer Learning",
    title: "ResNet18 & VGG11-BN",
    story:
      "Backbone ResNet18 dan VGG11-BN dengan kepala classifier baru untuk 2 kelas, dilatih dari inisialisasi acak dengan normalisasi 0,5.",
    facts: [
      ["ResNet18", "fc 512 → 2"],
      ["VGG11-BN", "512 → 256 → ReLU → Dropout → 2"],
      ["Normalisasi", "Mean/Std 0,5"],
      ["Format model", ".pt"],
    ],
  },
  {
    id: "lora",
    category: "LoRA",
    title: "Backbone + LoRA Head",
    story:
      "Backbone pretrained dengan kepala LoRA low-rank agar adaptasi parameter lebih hemat, memakai normalisasi ImageNet.",
    facts: [
      ["Rank (r) / Alpha", "8 / 16"],
      ["LoRA dropout", "0,1"],
      ["Normalisasi", "ImageNet"],
      ["Format model", ".pt"],
    ],
  },
];

const CONFIG_ROWS: string[][] = [
  ["Ukuran input", "224 × 224 (crop)", "128 × 128", "128 × 128", "128 × 128"],
  [
    "Backbone / fitur",
    "HOG, Histogram, LBP",
    "CNN 3 blok",
    "ResNet18, VGG11-BN",
    "ResNet18, VGG11-BN pretrained",
  ],
  ["Normalisasi", "Fitur 0–255", "Mean/Std 0,5", "Mean/Std 0,5", "ImageNet"],
  [
    "Classifier",
    "SVC (kernel linear)",
    "Linear 128 → 2",
    "fc 512 → 2 / 512 → 256 → ReLU → Dropout → 2",
    "LoRA 512 → 256 → 2",
  ],
  ["Regularisasi", "–", "BatchNorm", "Dropout 0,4 (VGG)", "LoRA dropout 0,1 · Dropout 0,4"],
  ["Format model", ".joblib", ".pt", ".pt", ".pt"],
  ["Confidence", "Tidak (hard label)", "Softmax", "Softmax", "Softmax"],
];

type BestModel = Pick<
  ExperimentDetail,
  | "experiment_id"
  | "model_name"
  | "model_category"
  | "architecture"
  | "data_variant"
  | "model_format"
>;

const FALLBACK_MODELS: BestModel[] = [
  {
    experiment_id: "svm_hist_original",
    model_name: "svm_hist.joblib",
    model_category: "Classical",
    architecture: "SVM",
    data_variant: "Original",
    model_format: "JOBLIB",
  },
  {
    experiment_id: "cnn_rotate",
    model_name: "cnn_rotate.pt",
    model_category: "CNN",
    architecture: "CNN",
    data_variant: "Rotate",
    model_format: "PT",
  },
  {
    experiment_id: "vgg_colorshift",
    model_name: "vgg_colorshift.pt",
    model_category: "Transfer Learning",
    architecture: "VGG",
    data_variant: "Color shift",
    model_format: "PT",
  },
  {
    experiment_id: "vgg_lora_contrast",
    model_name: "VGG_lora_contrast.pt",
    model_category: "LoRA",
    architecture: "VGG_lora",
    data_variant: "Contrast",
    model_format: "PT",
  },
];

function LogoMark() {
  return (
    <div className="relative flex items-center justify-center w-9 h-9 rounded-lg border-2 border-zinc-900 bg-white">
      <ScanFace className="w-5 h-5 text-zinc-900" strokeWidth={2.2} />
      <CheckCircle2 className="w-3.5 h-3.5 text-zinc-900 bg-white rounded-full absolute -bottom-1.5 -right-1.5" />
    </div>
  );
}

function DatasetCard() {
  return (
    <section className={startCard}>
      <div className="mx-auto flex items-center justify-center gap-2.5">
        <LogoMark />
        <span className="text-xl font-bold tracking-tight">Klaifiki</span>
      </div>
      <h2 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight text-zinc-900">
        Mulai: Dataset Citra AI vs Non-AI
      </h2>
      <p className="mt-2 text-sm text-zinc-500">
        Klasifikasi biner: Real (0) vs Generated (1) · GenImage subset
      </p>
      <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
        {[
          { value: "2.161", label: "citra uji — 1.391 Real · 770 Generated" },
          { value: "4", label: "model terbaik — satu per kategori" },
        ].map((item) => (
          <div
            key={item.label}
            className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-2"
          >
            <p className="text-3xl font-bold text-zinc-900">{item.value}</p>
            <p className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-semibold text-zinc-600">
              {item.label}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Arrow() {
  return (
    <div className="border-x-[6px] border-t-8 border-x-transparent border-t-zinc-500" />
  );
}

function Connector({ label }: { label?: string }) {
  return (
    <div className="flex flex-col items-center py-1">
      <div className="h-3 w-0.5 bg-zinc-300" />
      {label && (
        <span className="rounded-full border border-zinc-200 bg-white px-3 py-0.5 text-[11px] font-medium text-zinc-600">
          {label}
        </span>
      )}
      <div className="h-3 w-0.5 bg-zinc-300" />
      <Arrow />
    </div>
  );
}

function Fork({ n, show }: { n: number; show: string }) {
  const edge = `${50 / n}%`;
  return (
    <div aria-hidden="true" className={show}>
      <div className="mx-auto h-3 w-0.5 bg-zinc-300" />
      <div
        className="h-0.5 bg-zinc-300"
        style={{ marginLeft: edge, marginRight: edge }}
      />
      <div className="flex">
        {Array.from({ length: n }, (_, i) => (
          <div key={i} className="flex flex-1 flex-col items-center">
            <div className="h-3 w-0.5 bg-zinc-300" />
            <Arrow />
          </div>
        ))}
      </div>
    </div>
  );
}

const PREPROCESS_PATHS = [
  {
    id: "classical",
    title: "Jalur Classical (SVM)",
    icon: ScanLine,
    steps: [
      { label: "Resize", value: "256 × 256 px" },
      { label: "Center Crop", value: "224 × 224 px" },
      {
        label: "Ekstraksi Fitur",
        value: "HOG 1.568-d · Histogram 768-d · LBP 10-d",
      },
    ],
  },
  {
    id: "dl",
    title: "Jalur Deep Learning (CNN, Transfer, LoRA)",
    icon: Cpu,
    steps: [
      { label: "Resize", value: "144 px (sisi terpendek)" },
      { label: "Center Crop", value: "128 × 128 px" },
      { label: "Normalisasi", value: "Mean/Std 0,5 atau ImageNet" },
    ],
  },
];

export default function ArsitekturPage() {
  const { data: bestData, isLoading, isError } = useBestExperiments();
  const models: ExperimentDetail[] = bestData?.data ?? [];
  const bestAccuracy = models.reduce(
    (max, model) => Math.max(max, model.test_accuracy ?? 0),
    0,
  );
  const finalModels: BestModel[] = models.length > 0 ? models : FALLBACK_MODELS;

  return (
    <MotionConfig reducedMotion="user">
      <div
        className="relative min-h-screen overflow-x-clip bg-[#FAFAFA] pt-12 md:pt-16 text-zinc-900 selection:bg-zinc-200 selection:text-zinc-900"
        style={{ fontFamily: "Inter, sans-serif" }}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
          style={{
            background:
              "radial-gradient(circle at 25% 55%, rgba(167, 243, 208, 0.35) 0%, transparent 45%), radial-gradient(circle at 75% 50%, rgba(254, 205, 211, 0.35) 0%, transparent 45%), linear-gradient(180deg, rgba(255,255,255,1) 0%, rgba(250,250,250,0) 100%)",
          }}
        />

        <div className="relative z-10 max-w-6xl mx-auto px-4 md:px-8 pt-10 pb-16">
          <nav
            aria-label="Breadcrumb"
            className="mb-6 flex items-center gap-2 text-sm"
          >
            <Link
              to="/v3"
              className="inline-flex items-center gap-1.5 text-zinc-500 hover:text-zinc-900 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              Klaifiki
            </Link>
            <span className="text-zinc-300" aria-hidden="true">
              /
            </span>
            <span className="font-medium text-zinc-900">Arsitektur</span>
          </nav>
          <header className="space-y-3 mb-8">
            <div className="inline-flex items-center gap-2.5">
              <LogoMark />
              <span className="text-xl font-bold tracking-tight">Klaifiki</span>
            </div>
            <h1 className="text-4xl sm:text-5xl md:text-[56px] font-bold leading-[1.12] tracking-tight">
              Arsitektur &amp; Pipeline Klasifikasi
            </h1>
            <p className="text-sm sm:text-base text-zinc-500 max-w-2xl leading-relaxed">
              Alur pra-pemrosesan citra, varian data, arsitektur model, dan
              evaluasi klasifikasi gambar AI vs Non-AI.
            </p>
          </header>

          <DatasetCard />
          <Connector />

          <section className={sectionCard}>
            <div className="pr-10">
              <h2 className="text-lg md:text-xl font-bold text-zinc-900">
                1. Varian Data &amp; Augmentasi
              </h2>
              <p className="text-sm text-zinc-500 mt-0.5">
                Empat kondisi data: Original, Color shift, Contrast, dan Rotate
              </p>
            </div>

            <div className="mt-4 w-full h-9 rounded-lg overflow-hidden flex border border-zinc-200">
              {DATA_VARIANTS.map((variant, idx) => (
                <motion.div
                  key={variant.id}
                  initial={{ width: 0 }}
                  animate={{ width: variant.share }}
                  transition={{
                    duration: 0.7,
                    delay: 0.1 * idx,
                    ease: "easeOut",
                  }}
                  className={`h-full ${variant.color} ${variant.text} text-xs md:text-sm font-semibold flex items-center justify-center px-2 whitespace-nowrap`}
                >
                  {variant.title}
                </motion.div>
              ))}
            </div>

            <div className="flex items-stretch my-1.5" aria-hidden="true">
              <div className="w-full flex flex-col items-center">
                <div className="w-[96%] h-2.5 border-x-2 border-b-2 border-zinc-300 rounded-b-lg" />
                <div className="flex flex-col items-center -mt-[1px]">
                  <div className="w-0.5 h-3 bg-zinc-300" />
                  <svg
                    viewBox="0 0 12 8"
                    className="w-3 h-2 text-zinc-400 -mt-0.5"
                    fill="currentColor"
                  >
                    <path d="M6 8L0 0h12L6 8z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs md:text-sm font-semibold text-zinc-900">
                  Empat Varian Augmentasi Data
                </p>
                <span className="text-[11px] font-medium text-zinc-500">
                  4 varian data
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                {DATA_VARIANTS.map((variant) => (
                  <div
                    key={variant.id}
                    className="flex items-center justify-between gap-3 rounded-xl bg-white border border-zinc-200 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 min-w-0">
                      <span
                        className={`h-2.5 w-2.5 rounded-full shrink-0 ${variant.color}`}
                      />
                      <span className="font-semibold text-zinc-900 truncate">
                        {variant.title}
                      </span>
                      <span className="text-zinc-500 truncate hidden sm:inline">
                        · {variant.desc}
                      </span>
                    </span>
                    <span className="text-[10px] font-semibold text-zinc-500 shrink-0">
                      {variant.tag}
                    </span>
                  </div>
                ))}
              </div>

              <p className="text-[11px] leading-relaxed text-zinc-500">
                Setiap varian menyiapkan citra dengan transformasi berbeda untuk
                menguji ketahanan model terhadap perubahan warna, kontras, dan
                rotasi.
              </p>
            </div>
          </section>

          <Connector label="pra-pemrosesan citra" />

          <section className={sectionCard}>
            <div className="pr-10">
              <h2 className="text-lg md:text-xl font-bold text-zinc-900">
                2. Pra-pemrosesan Citra
              </h2>
              <p className="text-sm text-zinc-500 mt-0.5">
                Jalur berbeda untuk fitur klasik dan model deep learning
              </p>
            </div>

            <div className="mt-4 grid grid-cols-1 lg:grid-cols-2 gap-3">
              {PREPROCESS_PATHS.map((path) => {
                const Icon = path.icon;
                return (
                  <div
                    key={path.id}
                    className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <span className="w-9 h-9 rounded-xl bg-zinc-900 text-white flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4" aria-hidden="true" />
                      </span>
                      <h3 className="text-sm font-bold text-zinc-900">
                        {path.title}
                      </h3>
                    </div>

                    <div className="space-y-2">
                      {path.steps.map((step, idx) => (
                        <div key={step.label}>
                          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-200 bg-white px-3 py-2">
                            <span className="text-xs font-semibold text-zinc-900">
                              {step.label}
                            </span>
                            <span className="text-[11px] text-zinc-500 text-right">
                              {step.value}
                            </span>
                          </div>
                          {idx < path.steps.length - 1 && (
                            <p
                              className="text-center text-zinc-400 text-xs leading-none py-0.5"
                              aria-hidden="true"
                            >
                              ↓
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              Saat inference tidak ada augmentasi acak — hanya resize, center
              crop, konversi tensor, dan normalisasi piksel.
            </p>
          </section>

          <Connector />

          <section className={sectionCard}>
            <div className="flex flex-wrap items-end justify-between gap-2 pr-10">
              <div>
                <h2 className="text-lg md:text-xl font-bold text-zinc-900">
                  3. Contoh Varian Data
                </h2>
                <p className="text-sm text-zinc-500 mt-0.5">
                  Ilustrasi perbandingan citra asli dengan variasi transformasi
                  sebelum masuk ke model
                </p>
              </div>
              <span className="text-[11px] font-medium text-zinc-600 bg-zinc-100 border border-zinc-200 px-2.5 py-1 rounded-full">
                Pratinjau Transformasi
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {SAMPLE_VARIANTS.map((sample) => (
                <article
                  key={sample.id}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-2.5 flex flex-col gap-2"
                >
                  <div
                    className={`relative aspect-square w-full overflow-hidden rounded-xl bg-zinc-100 border ${
                      sample.id === "original"
                        ? "border-2 border-zinc-900"
                        : "border-zinc-200"
                    }`}
                  >
                    <img
                      src={sample.src}
                      alt={`Contoh ${sample.title}`}
                      loading="lazy"
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={`absolute top-1.5 left-1.5 text-[10px] font-bold px-2 py-0.5 rounded-full ${
                        sample.id === "original"
                          ? "bg-zinc-900 text-white"
                          : "bg-white/95 text-zinc-600 border border-zinc-200"
                      }`}
                    >
                      {sample.tag}
                    </span>
                  </div>

                  <div className="space-y-0.5">
                    <p className="text-xs font-bold text-zinc-900 truncate">
                      {sample.title}
                    </p>
                    <p className="text-[11px] text-zinc-500 truncate">
                      {sample.param}
                    </p>
                  </div>
                </article>
              ))}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              Contoh citra asli diambil dari dataset, sedangkan Color Shift,
              Contrast, dan Rotate diambil dari folder augmented.
            </p>
          </section>

          <Connector />

          <section className={sectionCard}>
            <div className="pr-10">
              <h2 className="text-lg md:text-xl font-bold text-zinc-900">
                4. Pendekatan &amp; Arsitektur Model
              </h2>
              <p className="text-sm text-zinc-500 mt-0.5">
                Empat pendekatan — dari fitur klasik hingga LoRA
              </p>
            </div>

            <Fork n={4} show="hidden lg:block mt-4" />
            <div className="mt-4 lg:mt-0 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {APPROACHES.map((approach) => (
                <article
                  key={approach.id}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-3"
                >
                  <span
                    className={`inline-flex text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      CATEGORY_BADGE[approach.category] ?? "bg-zinc-900 text-white"
                    }`}
                  >
                    {approach.category}
                  </span>
                  <h3 className="text-sm font-bold text-zinc-900">
                    {approach.title}
                  </h3>
                  <p className="text-xs leading-relaxed text-zinc-600">
                    {approach.story}
                  </p>
                  <dl className="divide-y divide-zinc-200 text-[11px]">
                    {approach.facts.map(([label, value]) => (
                      <div
                        key={label}
                        className="flex justify-between gap-2 py-1.5"
                      >
                        <dt className="text-zinc-500">{label}</dt>
                        <dd className="font-semibold text-right text-zinc-900">
                          {value}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </article>
              ))}
            </div>

            <p className="mt-3 text-[11px] leading-relaxed text-zinc-500">
              Model deep learning mengeluarkan skor confidence softmax, sedangkan
              model SVM mengeluarkan label keras karena bukan probabilitas
              terkalibrasi.
            </p>
          </section>

          <Connector />

          <section className={sectionCard}>
            <div className="flex flex-wrap items-end justify-between gap-2 pr-10">
              <div>
                <h2 className="text-lg md:text-xl font-bold text-zinc-900">
                  5. Konfigurasi Model &amp; Training
                </h2>
                <p className="text-sm text-zinc-500 mt-0.5">
                  Perbandingan hyperparameter dan arsitektur tiap pendekatan
                </p>
              </div>
              <span className="text-[11px] font-medium text-zinc-600 bg-zinc-100 border border-zinc-200 px-2.5 py-1 rounded-full">
                Transfer Learning &amp; LoRA
              </span>
            </div>

            <div className="mt-4 overflow-x-auto rounded-2xl border border-zinc-200 bg-white">
              <table className="w-full min-w-[720px] text-xs text-zinc-900">
                <thead className="bg-zinc-900 text-white">
                  <tr>
                    <th className="px-3 py-2 text-left font-semibold">
                      Parameter
                    </th>
                    <th className="px-2 py-2 font-semibold">Classical</th>
                    <th className="px-2 py-2 font-semibold">CNN</th>
                    <th className="px-2 py-2 font-semibold">Transfer Learning</th>
                    <th className="px-2 py-2 font-semibold">LoRA</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-200">
                  {CONFIG_ROWS.map(([label, ...values]) => (
                    <tr key={label}>
                      <th className="px-3 py-2 text-left font-medium text-zinc-500 whitespace-nowrap">
                        {label}
                      </th>
                      {values.map((value, i) => (
                        <td
                          key={i}
                          className="px-2 py-2 text-center font-semibold"
                        >
                          {value}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <Connector />

          <div className="text-center">
            <h2 className="text-lg md:text-xl font-bold text-zinc-900">
              6. Evaluasi Model
            </h2>
            <p className="text-sm text-zinc-500 mt-0.5">
              Empat model terbaik — satu per kategori, sama seperti di halaman v3
            </p>
          </div>
          <Fork n={4} show="hidden md:block" />

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {isLoading && (
              <p className="col-span-full text-center text-sm text-zinc-500">
                Memuat model...
              </p>
            )}
            {isError && (
              <p className="col-span-full text-center text-sm text-red-700">
                Gagal memuat model. Muat ulang halaman.
              </p>
            )}
            {!isLoading && !isError && models.length === 0 && (
              <p className="col-span-full text-center text-sm text-zinc-500">
                Belum ada model tersedia.
              </p>
            )}

            {models.map((model) => {
              const isBest =
                bestAccuracy > 0 && model.test_accuracy === bestAccuracy;
              const accuracy =
                model.test_accuracy === null
                  ? "N/A"
                  : `${(model.test_accuracy * 100).toFixed(2)}%`;
              const f1 = model.macro_avg?.f1;

              return (
                <section
                  key={model.experiment_id}
                  className={`relative overflow-hidden rounded-2xl bg-white border shadow-sm px-5 py-6 flex flex-col items-center text-center gap-2.5 ${
                    isBest
                      ? "border-emerald-300 ring-1 ring-emerald-200"
                      : "border-zinc-200"
                  }`}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                      CATEGORY_BADGE[model.model_category] ??
                      "bg-zinc-900 text-white"
                    }`}
                  >
                    {model.model_category}
                  </span>
                  <h3 className="text-lg font-bold text-zinc-900 break-words leading-tight">
                    {model.model_name}
                  </h3>
                  <p className="text-xs text-zinc-500">
                    {model.architecture} · {model.data_variant}
                  </p>
                  <div className="inline-flex items-center px-3 py-1 rounded-full bg-zinc-900 text-white text-xs md:text-sm font-bold">
                    Akurasi: {accuracy}
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    {f1 === null || f1 === undefined
                      ? "Macro F1 N/A"
                      : `Macro F1: ${(f1 * 100).toFixed(2)}%`}
                  </p>
                  <p className="text-[10px] font-medium text-zinc-400">
                    Format .{(model.model_format ?? "model").toLowerCase()}
                  </p>
                  {isBest && (
                    <span className="inline-flex items-center rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-semibold text-emerald-700">
                      Rekomendasi
                    </span>
                  )}
                </section>
              );
            })}
          </div>

          <p className="mt-4 mx-auto max-w-3xl text-center text-[11px] leading-relaxed text-zinc-500">
            Dievaluasi pada data uji 2.161 citra (1.391 Real · 770 Generated).
            Keempat model ini adalah model terbaik per kategori yang juga
            ditampilkan di halaman v3.
          </p>

          <Connector />

          <section className={startCard}>
            <div className="mx-auto flex items-center justify-center gap-2.5">
              <LogoMark />
              <span className="text-xl font-bold tracking-tight">Klaifiki</span>
            </div>
            <h2 className="mt-4 text-3xl md:text-4xl font-bold tracking-tight text-zinc-900">
              4 Model Terbaik Siap Pakai
            </h2>
            <p className="mt-2 text-sm text-zinc-500">
              Empat model terpilih — satu dari tiap kategori
            </p>
            <Fork n={4} show="hidden sm:block mt-3" />
            <div className="mt-4 sm:mt-0 grid grid-cols-1 sm:grid-cols-2 gap-3">
              {finalModels.map((model) => (
                <div
                  key={model.experiment_id}
                  className="rounded-2xl border border-zinc-200 bg-zinc-50 p-4 space-y-2 text-center"
                >
                  <span
                    className={`inline-flex text-[10px] font-bold uppercase tracking-wide px-2 py-0.5 rounded-full ${
                      CATEGORY_BADGE[model.model_category] ??
                      "bg-zinc-900 text-white"
                    }`}
                  >
                    {model.model_category}
                  </span>
                  <p className="text-sm font-bold text-zinc-900 break-all">
                    {model.model_name}
                  </p>
                  <p className="rounded-full bg-zinc-100 px-3 py-1 text-[11px] font-semibold text-zinc-600">
                    {model.architecture} · {model.data_variant} ·{" "}
                    {model.model_format ?? "-"}
                  </p>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>
    </MotionConfig>
  );
}
