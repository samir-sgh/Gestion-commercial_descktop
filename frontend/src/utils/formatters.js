import useSettingsStore from '../store/settingsStore';

export const getCurrencySymbol = () => {
  const { devise } = useSettingsStore.getState().general;
  return devise === 'EUR' ? '€' : devise === 'USD' ? '$' : 'DH';
};

export const formatMontant = (val) => {
  const symbol = getCurrencySymbol();
  const num = parseFloat(val || 0);
  // Default to fr-FR formatting to keep space-separated thousands
  const formattedNum = num.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${formattedNum} ${symbol}`;
};

export const formatDate = (dateStr, includeTime = false) => {
  if (!dateStr) return '—';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '—';

  const { format_date, format_heure } = useSettingsStore.getState().apparence;
  
  // Format based on preference
  let finalDate = '';
  if (format_date === 'MM/DD/YYYY') {
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      finalDate = `${month}/${day}/${d.getFullYear()}`;
  } else if (format_date === 'YYYY-MM-DD') {
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      finalDate = `${d.getFullYear()}-${month}-${day}`;
  } else {
      // Default DD/MM/YYYY
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      finalDate = `${day}/${month}/${d.getFullYear()}`;
  }

  if (includeTime || format_heure !== 'None' && d.getUTCHours() !== 0) { // Fallback basic check
      const timeStr = d.toLocaleTimeString(format_heure === '12h' ? 'en-US' : 'fr-FR', {
          hour: '2-digit',
          minute: '2-digit',
          hour12: format_heure === '12h'
      });
      // Just returning date if includeTime is explicitly false but previously checked if needed.
      return includeTime ? `${finalDate} ${timeStr}` : finalDate;
  }

  return finalDate;
};
