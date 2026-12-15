const classLabels: Record<string, string> = {
  '0': 'Real',
  '1': 'Generated',
};

export const formatClassLabel = (label: string): string => classLabels[label] ?? label;
