export const PRINT_LAYOUTS = ['standard', 'compact', 'premium'];

export const DEFAULT_PRINT_BLOCKS = {
  company: true,
  client: true,
  meta: true,
  notes: true,
  table: true,
  totals: true,
  footer: true,
  bank: true,
  reference: true,
};

export function normalizePrintBlocks(value) {
  if (!value) return { ...DEFAULT_PRINT_BLOCKS };

  if (typeof value === 'string') {
    try {
      return { ...DEFAULT_PRINT_BLOCKS, ...JSON.parse(value) };
    } catch {
      return { ...DEFAULT_PRINT_BLOCKS };
    }
  }

  if (typeof value === 'object') {
    return { ...DEFAULT_PRINT_BLOCKS, ...value };
  }

  return { ...DEFAULT_PRINT_BLOCKS };
}

export function getPrintableDocConfig(company, docType) {
  return {
    layout: company?.[`print_template_${docType}`] || 'standard',
    logoPosition: company?.print_logo_position || 'left',
    blocks: normalizePrintBlocks(company?.[`print_blocks_${docType}`]),
  };
}
