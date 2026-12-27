const classLabels: Record<string, string> = {
  '0': 'Real',
  '1': 'Generated',
};

export const formatClassLabel = (label: string | null | undefined): string => {
  if (label === null || label === undefined) return "Tidak diketahui";
  const key = String(label).trim();
  return classLabels[key] ?? key;
};
