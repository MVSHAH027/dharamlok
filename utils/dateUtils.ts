
export const getThursdays = (count: number, offset: number = 0): string[] => {
  const dates: string[] = [];
  let current = new Date();
  
  // Find the most recent Thursday
  while (current.getDay() !== 4) {
    current.setDate(current.getDate() - 1);
  }

  // Apply offset (moving back by weeks)
  current.setDate(current.getDate() - (offset * 7));

  for (let i = 0; i < count; i++) {
    dates.push(current.toISOString().split('T')[0]);
    current.setDate(current.getDate() - 7);
  }

  return dates;
};

export const formatDate = (dateStr: string, locale: string = 'en-US'): string => {
  return new Date(dateStr).toLocaleDateString(locale, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
};
