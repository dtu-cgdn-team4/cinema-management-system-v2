export const MOVIE_STATUS = {
  DANG_CHIEU: 'DANG_CHIEU',
  SAP_CHIEU: 'SAP_CHIEU',
  NGUNG_CHIEU: 'NGUNG_CHIEU',
};

export const MOVIE_STATUS_META = {
  [MOVIE_STATUS.DANG_CHIEU]: { label: 'Đang chiếu', code: 1, badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  [MOVIE_STATUS.SAP_CHIEU]: { label: 'Sắp chiếu', code: 1, badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  [MOVIE_STATUS.NGUNG_CHIEU]: { label: 'Ngừng chiếu', code: 2, badgeClass: 'bg-slate-100 text-slate-600 border-slate-200' },
};

export const AGE_RATING_META = {
  P: { label: 'P', badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  K: { label: 'K', badgeClass: 'bg-sky-50 text-sky-700 border-sky-200' },
  T13: { label: 'T13', badgeClass: 'bg-amber-50 text-amber-700 border-amber-200' },
  T16: { label: 'T16', badgeClass: 'bg-orange-50 text-orange-700 border-orange-200' },
  T18: { label: 'T18', badgeClass: 'bg-rose-50 text-rose-700 border-rose-200' },
};
