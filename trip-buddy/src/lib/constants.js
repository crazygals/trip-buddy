export const EXPENSE_CATEGORIES = {
  food:       { label: 'Food',       emoji: '🍜', bg: 'bg-peach',    bar: '#ffb38f' },
  transport:  { label: 'Transport',  emoji: '🚗', bg: 'bg-sky',      bar: '#7cc2ff' },
  stay:       { label: 'Stay',       emoji: '🏨', bg: 'bg-lavender', bar: '#b39dff' },
  activities: { label: 'Activities', emoji: '🎟️', bg: 'bg-mint',     bar: '#6fd9ad' },
  shopping:   { label: 'Shopping',   emoji: '🛍️', bg: 'bg-rose',     bar: '#ff94b8' },
  other:      { label: 'Other',      emoji: '✨', bg: 'bg-butter',   bar: '#ffd84d' },
};
export const SETTLEMENT = { label: 'Settle up', emoji: '💸', bg: 'bg-mint' };

export const PACKING_CATEGORIES = {
  clothes:    { label: 'Clothes',    emoji: '👕', bg: 'bg-sky' },
  toiletries: { label: 'Toiletries', emoji: '🧴', bg: 'bg-mint' },
  tech:       { label: 'Tech',       emoji: '🔌', bg: 'bg-lavender' },
  documents:  { label: 'Documents',  emoji: '🛂', bg: 'bg-butter' },
  misc:       { label: 'Misc.',      emoji: '🎒', bg: 'bg-peach' },
};

export const PACKING_SUGGESTIONS = {
  clothes: ['T-shirts', 'Jacket', 'Sleepwear', 'Swimwear', 'Comfy shoes', 'Socks'],
  toiletries: ['Toothbrush', 'Sunscreen', 'Skincare', 'Medicine', 'Wet tissue'],
  tech: ['Phone charger', 'Power bank', 'Universal adapter', 'Earphones', 'Camera'],
  documents: ['Passport', 'IC', 'Boarding pass', 'Travel insurance', 'Hotel booking'],
  misc: ['Umbrella', 'Snacks', 'Water bottle', 'First aid kit', 'Ziplock bags'],
};

export const CURRENCIES = ['MYR', 'SGD', 'THB', 'IDR', 'JPY', 'KRW', 'CNY', 'HKD', 'TWD',
  'VND', 'PHP', 'USD', 'EUR', 'GBP', 'AUD', 'NZD', 'INR'];

export const TRIP_EMOJIS = ['✈️', '🏝️', '🏔️', '🗼', '🏯', '🌸', '🍜', '🎡', '🚗', '⛺', '🌊', '🎒'];
export const AVATAR_EMOJIS = ['😎', '🐼', '🦊', '🐸', '🐯', '🐨', '🦄', '🐙', '🐣', '🐻', '🐰', '🍓'];
export const ACTIVITY_EMOJIS = ['📍', '🍜', '☕', '🛫', '🏨', '🚆', '🏛️', '🛍️', '🌅', '🎢', '📸', '🍻'];

export const PASTELS = ['bg-peach', 'bg-sky', 'bg-mint', 'bg-lavender', 'bg-rose', 'bg-butter'];
export const pastelFor = (id = '') => {
  let h = 0;
  for (const c of String(id)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PASTELS[h % PASTELS.length];
};

export const REMINDER_TEMPLATES = [
  '🛂 Pack passport', '✈️ Flight check-in', '🏨 Pay hotel balance',
  '💱 Change money', '📸 Upload photos to the album',
];
