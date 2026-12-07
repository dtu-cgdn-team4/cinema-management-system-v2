import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { BarElement, CategoryScale, Chart as ChartJS, LinearScale, Tooltip } from 'chart.js';
import { Bar } from 'react-chartjs-2';
import {
  AlertTriangle,
  Armchair,
  Bell,
  Calendar,
  ChartNoAxesCombined,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  ContactRound,
  HelpCircle,
  Info,
  LayoutDashboard,
  LogOut,
  Menu,
  Search,
  Ticket,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { formatVnd } from '@/utils/format';
import {
  buildMovieReportParams,
  downloadMovieReportExcel,
  extractErrorMessage,
  fetchMovieReportFilterOptions,
  fetchMovieStatistics,
  formatReportPeriodLabel,
  getDefaultReportPeriod,
  normalizeText,
} from '../api/adminMovieApi';

const NAV_ITEMS = [
  { label: 'Tổng quan', icon: LayoutDashboard },
  { label: 'Phim', icon: Clapperboard, path: '/admin/movies' },
  { label: 'Đặt vé', icon: Ticket },
  { label: 'Phòng chiếu', icon: Armchair },
  { label: 'Thành viên', icon: Users },
  { label: 'Nhân viên', icon: ContactRound, path: '/admin/employees' },
  { label: 'Thống kê', icon: ChartNoAxesCombined, active: true },
];

const REPORT_MODES = [
  { key: 'NGAY', label: 'Ngày' },
  { key: 'TUAN', label: 'Tuần' },
  { key: 'THANG', label: 'Tháng' },
];

const numFmt = new Intl.NumberFormat('vi-VN');
const decFmt = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 });
const pctFmt = new Intl.NumberFormat('vi-VN', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

const formatNum = (v) => numFmt.format(Number(v) || 0);
const formatPct = (v) => `${pctFmt.format(Number(v) || 0)}%`;
const occupancyColor = (v) =>
  (Number(v) || 0) >= 50 ? 'text-[#15965f]' : (Number(v) || 0) >= 25 ? 'text-[#b7791f]' : 'text-[#dc2626]';

ChartJS.register(CategoryScale, LinearScale, BarElement, Tooltip);

const barValueLabelPlugin = {
  id: 'barValueLabel',
  afterDatasetsDraw(chart) {
    const labels = chart.config.options?.plugins?.barValueLabel?.labels;
    if (!labels?.length) return;
    const { ctx } = chart;
    const meta = chart.getDatasetMeta(0);
    ctx.save();
    ctx.font = '500 10px Inter, system-ui, sans-serif';
    ctx.fillStyle = '#475569';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    meta.data.forEach((bar, index) => {
      const text = labels[index];
      if (text) ctx.fillText(text, bar.x, bar.y - 5);
    });
    ctx.restore();
  },
};

function wrapChartLabel(title, maxChars = 15) {
  const words = String(title ?? '').trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  const lines = [];
  let current = '';
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (candidate.length <= maxChars || !current) {
      current = candidate;
    } else {
      lines.push(current);
      current = word;
      if (lines.length === 2) break;
    }
  }
  if (current && lines.length < 2) lines.push(current);
  if (lines.length === 2 && words.join(' ').length > lines.join(' ').length) {
    lines[1] = `${lines[1].slice(0, Math.max(1, maxChars - 1))}…`;
  }
  return lines;
}

function formatCompactVnd(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1e9) return `${decFmt.format(n / 1e9)} tỷ đ`;
  if (Math.abs(n) >= 1e6) return `${decFmt.format(n / 1e6)} triệu đ`;
  return formatVnd(n);
}

function formatChartRevenue(value) {
  const n = Number(value) || 0;
  if (Math.abs(n) >= 1e9) return `${decFmt.format(n / 1e9)} tỷ`;
  if (Math.abs(n) >= 1e6) return `${decFmt.format(n / 1e6)} triệu`;
  return formatNum(n);
}

function formatGrowth(rate) {
  const n = Number(rate);
  if (rate == null || !Number.isFinite(n)) return { text: 'Chưa có dữ liệu kỳ trước', cls: 'text-[#687385]' };
  if (n > 0) return { text: `▲ ${formatPct(n)} so với kỳ trước`, cls: 'text-[#15965f]' };
  if (n < 0) return { text: `▼ ${formatPct(Math.abs(n))} so với kỳ trước`, cls: 'text-[#dc2626]' };
  return { text: 'Không đổi so với kỳ trước', cls: 'text-[#687385]' };
}

function SidebarContent({ movieCount, onNavigate, onClose }) {
  return (
    <div className="flex h-full flex-col justify-between bg-[#14151a] text-slate-300">
      <div>
        <div className="flex h-16 items-center justify-between gap-2.5 border-b border-white/10 px-4">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-[#dc2626] text-white">
              <Clapperboard className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="font-display text-sm font-bold tracking-wider text-white">GALAXY</p>
              <p className="truncate text-[9px] font-medium tracking-[0.12em] text-slate-400 uppercase">
                Cinema Management
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng menu"
              className="rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white lg:hidden"
            >
              <X className="h-5 w-5" />
            </button>
          )}
        </div>

        <div className="px-3 py-5">
          <p className="px-3 text-[10px] font-bold tracking-wider text-slate-500 uppercase">
            Không gian quản trị
          </p>
          <nav className="mt-3 space-y-1" aria-label="Menu quản trị">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onNavigate(item)}
                  aria-current={item.active ? 'page' : undefined}
                  className={`flex h-11 w-full items-center justify-between rounded-lg px-3 text-left text-[13px] transition ${
                    item.active
                      ? 'bg-[#dc2626] font-semibold text-white'
                      : 'font-medium text-slate-400 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span>{item.label}</span>
                  </span>
                  {item.label === 'Phim' && movieCount > 0 && (
                    <span className="rounded-full bg-white/10 px-1.5 py-0.5 text-[11px] font-semibold text-slate-300">
                      {movieCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <div className="border-t border-white/10 p-4 text-[11px] text-slate-400">
        <div className="flex items-center gap-2 text-slate-300">
          <HelpCircle className="h-4 w-4 shrink-0" />
          <span>Trung tâm hỗ trợ</span>
        </div>
        <div className="mt-3 flex items-center gap-2">
          <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400" />
          <span>Hệ thống hoạt động ổn định</span>
        </div>
        <p className="mt-1 pl-4 text-[10px] text-slate-500">Galaxy Admin</p>
      </div>
    </div>
  );
}

function RankChartCard({
  title,
  subtitle,
  rightNote,
  rows,
  isLoading,
  hasSearch,
  barColor,
  maxBarThickness = 44,
  minBarLength = 0,
  ySuggestedMax,
  getValue,
  formatBarLabel,
  formatYTick,
  formatTooltipValue,
}) {
  const chartData = useMemo(
    () => ({
      labels: rows.map((item) => wrapChartLabel(item.movieTitle)),
      datasets: [
        {
          data: rows.map((item) => Number(getValue(item)) || 0),
          backgroundColor: barColor,
          hoverBackgroundColor: barColor,
          borderRadius: { topLeft: 4, topRight: 4 },
          borderSkipped: false,
          maxBarThickness,
          minBarLength,
        },
      ],
    }),
    [rows, barColor, maxBarThickness, minBarLength, getValue],
  );

  const chartOptions = useMemo(() => {
    const values = rows.map((item) => Number(getValue(item)) || 0);
    const maxVal = Math.max(0, ...values);
    return {
      responsive: true,
      maintainAspectRatio: false,
      layout: { padding: { top: 22, left: 0, right: 4, bottom: 0 } },
      plugins: {
        legend: { display: false },
        barValueLabel: { labels: rows.map((item) => formatBarLabel(item)) },
        tooltip: {
          backgroundColor: '#14151a',
          padding: 10,
          cornerRadius: 8,
          displayColors: false,
          callbacks: {
            title: (items) => rows[items[0]?.dataIndex ?? 0]?.movieTitle ?? '',
            label: (item) => formatTooltipValue(rows[item.dataIndex]),
          },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          border: { color: '#cbd5e1' },
          ticks: {
            color: '#475569',
            font: { size: 10 },
            maxRotation: 0,
            minRotation: 0,
            autoSkip: false,
          },
        },
        y: {
          beginAtZero: true,
          suggestedMax: ySuggestedMax ?? (maxVal > 0 ? maxVal * 1.15 : 10),
          border: { display: false },
          grid: { color: '#e5e7eb', drawTicks: false },
          ticks: {
            color: '#687385',
            font: { size: 10 },
            maxTicksLimit: 5,
            padding: 6,
            callback: (value) => formatYTick(value, maxVal),
          },
        },
      },
    };
  }, [rows, getValue, formatBarLabel, formatTooltipValue, formatYTick, ySuggestedMax]);

  return (
    <div className="flex min-h-[265px] min-w-0 flex-col rounded-xl border border-[#e3e7ec] bg-white p-4 sm:px-[19px] sm:pt-[18px] sm:pb-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold text-[#202632] sm:truncate sm:text-base">{title}</h2>
          <p className="mt-1 text-[11px] leading-snug text-[#687385]">{subtitle}</p>
        </div>
        {rightNote && <span className="shrink-0 pt-0.5 text-[11px] text-[#687385]">{rightNote}</span>}
      </div>

      {isLoading ? (
        <div className="mt-4 flex h-[190px] items-end justify-around gap-3 px-4 pt-6 pb-4">
          {[85, 72, 60, 48, 34].map((h, i) => (
            <div key={i} className="flex flex-1 flex-col items-center gap-2">
              <div className="w-full max-w-[44px] animate-pulse rounded-t bg-slate-200" style={{ height: `${h}%` }} />
              <div className="h-2.5 w-12 animate-pulse rounded bg-slate-100" />
            </div>
          ))}
        </div>
      ) : rows.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-8 text-center sm:py-10">
          <p className="text-xs font-semibold text-[#202632]">
            {hasSearch ? 'Không có phim khớp từ khóa' : 'Chưa có dữ liệu xếp hạng'}
          </p>
          <p className="mt-1.5 max-w-xs text-[11px] text-[#687385]">
            {hasSearch ? 'Thử từ khóa khác hoặc xóa ô tìm kiếm.' : 'Chưa có giao dịch thành công trong kỳ đã chọn.'}
          </p>
        </div>
      ) : (
        <div className="mt-2 h-[205px] w-full min-w-0">
          <Bar data={chartData} options={chartOptions} plugins={[barValueLabelPlugin]} />
        </div>
      )}
    </div>
  );
}

export default function AdminMovieReportPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const initialPeriod = useMemo(() => getDefaultReportPeriod('ALL'), []);

  const [draft, setDraft] = useState(() => ({ mode: 'ALL', ...initialPeriod, cinemaId: 'ALL', movieId: 'ALL' }));
  const [appliedParams, setAppliedParams] = useState(
    () => buildMovieReportParams({ mode: 'ALL', ...initialPeriod, cinemaId: 'ALL', movieId: 'ALL' }).params,
  );
  const [filterOptions, setFilterOptions] = useState({ cinemas: [], movies: [] });
  const [reloadKey, setReloadKey] = useState(0);
  const [reportState, setReportState] = useState({ key: '', data: null, error: '' });
  const [rangeError, setRangeError] = useState('');
  const [isPeriodOpen, setIsPeriodOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isMobileSearchOpen, setIsMobileSearchOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [keyword, setKeyword] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [toast, setToast] = useState(null);

  const popoverRef = useRef(null);
  const userMenuRef = useRef(null);
  const desktopSearchRef = useRef(null);
  const mobileSearchRef = useRef(null);
  const toastTimerRef = useRef(null);

  const displayName = user?.fullName || user?.username || 'Quản trị viên';
  const avatarInitial = displayName.trim().charAt(0).toUpperCase() || 'A';

  useEffect(() => () => window.clearTimeout(toastTimerRef.current), []);

  useEffect(() => {
    let active = true;
    fetchMovieReportFilterOptions()
      .then((opts) => active && setFilterOptions(opts))
      .catch(() => active && setFilterOptions({ cinemas: [], movies: [] }));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        if (window.innerWidth < 768) {
          setIsMobileSearchOpen(true);
          window.setTimeout(() => mobileSearchRef.current?.focus(), 0);
        } else {
          desktopSearchRef.current?.focus();
        }
      } else if (e.key === 'Escape') {
        setIsPeriodOpen(false);
        setIsMobileMenuOpen(false);
        setIsUserMenuOpen(false);
      }
    };
    const onDown = (e) => {
      if (popoverRef.current && !popoverRef.current.contains(e.target)) setIsPeriodOpen(false);
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) setIsUserMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    document.addEventListener('mousedown', onDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('mousedown', onDown);
    };
  }, []);

  const paramsKey = rangeError || !appliedParams ? '' : JSON.stringify(appliedParams);
  const requestKey = paramsKey ? `${paramsKey}::${reloadKey}` : '';

  useEffect(() => {
    if (!paramsKey || !requestKey) return undefined;
    const controller = new AbortController();
    fetchMovieStatistics(JSON.parse(paramsKey), { signal: controller.signal })
      .then((data) => !controller.signal.aborted && setReportState({ key: requestKey, data, error: '' }))
      .catch(async (err) => {
        if (controller.signal.aborted || err?.code === 'ERR_CANCELED') return;
        const msg = await extractErrorMessage(err);
        if (!controller.signal.aborted) setReportState({ key: requestKey, data: null, error: msg });
      });
    return () => controller.abort();
  }, [paramsKey, requestKey]);

  const isCurrent = Boolean(requestKey) && reportState.key === requestKey;
  const isLoading = Boolean(requestKey) && !isCurrent;
  const statistics = isCurrent ? reportState.data : null;
  const error = isCurrent ? reportState.error : '';

  const showToast = useCallback((type, message) => {
    setToast({ type, message });
    window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 4000);
  }, []);

  const handleNavigate = (item) => {
    setIsMobileMenuOpen(false);
    if (item.active) return;
    if (item.path) navigate(item.path);
    else showToast('info', `Phân hệ "${item.label}" thuộc phạm vi task khác.`);
  };

  const applyFilter = useCallback((nextDraft) => {
    const res = buildMovieReportParams(nextDraft);
    if (res.error) return setRangeError(res.error);
    setRangeError('');
    setAppliedParams(res.params);
  }, []);

  const handleModeChange = (mode) => {
    const next = { ...draft, mode, ...getDefaultReportPeriod(mode) };
    setDraft(next);
    setIsPeriodOpen(false);
    applyFilter(next);
  };

  const handleExportExcel = async () => {
    const res = buildMovieReportParams(draft);
    if (res.error) {
      setRangeError(res.error);
      return showToast('error', res.error);
    }
    setRangeError('');
    setAppliedParams(res.params);
    setIsExporting(true);
    try {
      const blob = await downloadMovieReportExcel(res.params);
      const url = URL.createObjectURL(blob instanceof Blob ? blob : new Blob([blob]));
      const link = Object.assign(document.createElement('a'), {
        href: url,
        download: `ThongKePhim_${res.params.fromDate}_${res.params.toDate}.xlsx`,
      });
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      showToast('success', 'Đã xuất báo cáo thống kê phim ra file Excel (.xlsx).');
    } catch (err) {
      showToast('error', await extractErrorMessage(err));
    } finally {
      setIsExporting(false);
    }
  };

  const q = useMemo(() => normalizeText(keyword), [keyword]);
  const filterRows = useCallback(
    (list = []) => (q ? list.filter((m) => normalizeText(m.movieTitle).includes(q)) : list),
    [q],
  );
  const revenueRows = useMemo(() => filterRows(statistics?.topRevenueMovies).slice(0, 5), [filterRows, statistics?.topRevenueMovies]);
  const ticketRows = useMemo(() => filterRows(statistics?.topTicketMovies).slice(0, 5), [filterRows, statistics?.topTicketMovies]);
  const performanceRows = useMemo(() => filterRows(statistics?.moviePerformances), [filterRows, statistics?.moviePerformances]);

  const summary = statistics?.summary;
  const ticketGrowth = formatGrowth(summary?.ticketGrowthRate);
  const revenueGrowth = formatGrowth(summary?.revenueGrowthRate);
  const topTickets = summary?.topMovieTicketCount ?? 0;
  const isZeroSalesPeriod = !isLoading && (summary?.totalTickets ?? 0) === 0 && performanceRows.length > 0;
  const totalShowtimesInPeriod = useMemo(
    () => performanceRows.reduce((sum, item) => sum + (Number(item.showtimeCount) || 0), 0),
    [performanceRows],
  );
  const zeroChartRows = useMemo(() => performanceRows.slice(0, 5), [performanceRows]);

  const kpiCards = isZeroSalesPeriod
    ? [
        { label: 'Tổng vé bán ra', value: '0 vé', caption: 'Đã tải dữ liệu kỳ báo cáo', cls: 'text-[#687385]' },
        { label: 'Tổng doanh thu', value: '0 ₫', caption: 'Chưa có doanh thu vé bán ra', cls: 'text-[#687385]' },
        {
          label: 'Số phim có suất chiếu',
          value: `${formatNum(performanceRows.length)} phim`,
          caption: `Tổng ${formatNum(totalShowtimesInPeriod)} suất chiếu trong kỳ`,
          cls: 'text-[#687385]',
        },
        { label: 'Tỷ lệ lấp đầy trung bình', value: '0,0%', caption: 'Tất cả suất chiếu đều 0 ghế đặt', cls: 'text-[#687385]' },
      ]
    : [
        {
          label: 'Vé đã thanh toán',
          value: formatNum(summary?.totalTickets),
          caption: draft.mode === 'ALL' ? `Tổng trong năm ${draft.from.slice(0, 4)}` : ticketGrowth.text,
          cls: draft.mode === 'ALL' ? 'text-[#15965f]' : ticketGrowth.cls,
        },
        {
          label: 'Doanh thu thuần',
          value: formatCompactVnd(summary?.netRevenue),
          title: `${formatVnd(summary?.netRevenue ?? 0)} (${revenueGrowth.text})`,
          caption: 'Sau khi trừ các ưu đãi',
          cls: 'text-[#15965f]',
        },
        { label: 'Phim có vé bán', value: formatNum(summary?.moviesWithSalesCount), caption: 'Chỉ từ thanh toán thành công', cls: 'text-[#15965f]' },
        {
          label: 'Phim bán nhiều vé nhất',
          value: summary?.topMovieTitle || '—',
          caption: topTickets > 0 ? `${formatNum(topTickets)} vé đã thanh toán` : 'Chưa có vé thanh toán thành công',
          cls: topTickets > 0 ? 'text-[#15965f]' : 'text-[#687385]',
        },
      ];

  const inputType = draft.mode === 'THANG' ? 'month' : 'date';
  const periodUnitLabel = draft.mode === 'THANG' ? 'tháng' : 'ngày';
  const isSearchEmpty = Boolean(q) && (statistics?.moviePerformances?.length ?? 0) > 0;
  const ToastIcon = toast?.type === 'error' ? XCircle : toast?.type === 'success' ? CheckCircle2 : Info;

  return (
    <div className="flex min-h-screen w-full overflow-x-hidden bg-[#f5f6f8] font-sans text-[#202632] lg:h-screen lg:overflow-hidden">
      {/* Sidebar cố định trên Desktop (lg+) */}
      <aside className="hidden h-full w-52 shrink-0 lg:block xl:w-[208px]">
        <SidebarContent movieCount={filterOptions.movies.length} onNavigate={handleNavigate} />
      </aside>

      {/* Drawer menu trượt trên Điện thoại & Tablet (< lg) */}
      {isMobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true" aria-label="Menu quản trị">
          <div className="fixed inset-0 bg-black/55 backdrop-blur-[1px]" onClick={() => setIsMobileMenuOpen(false)} />
          <div className="relative z-10 h-full w-64 max-w-[82vw] shadow-2xl">
            <SidebarContent
              movieCount={filterOptions.movies.length}
              onNavigate={handleNavigate}
              onClose={() => setIsMobileMenuOpen(false)}
            />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col lg:min-h-0 lg:overflow-hidden">
        {/* Thanh đầu trang responsive cho mọi kích thước điện thoại (320px+) */}
        <header className="sticky top-0 z-30 shrink-0 border-b border-[#e7e9ed] bg-white">
          <div className="flex h-14 items-center justify-between gap-2 px-3.5 sm:h-16 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                aria-label="Mở menu quản trị"
                className="-ml-1 rounded-lg p-1.5 text-[#202631] hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>
              <nav className="flex min-w-0 items-center gap-1.5 text-xs sm:text-[13px]" aria-label="Breadcrumb">
                <span className="hidden text-[#667080] min-[380px]:inline">Thống kê</span>
                <ChevronRight className="hidden h-3.5 w-3.5 shrink-0 text-[#667080] min-[380px]:inline" />
                <span className="truncate font-semibold text-[#202631]">Thống kê phim</span>
              </nav>
            </div>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
              {/* Ô tìm kiếm trên Tablet/Desktop */}
              <div className="relative hidden md:block">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#667080]" />
                <input
                  ref={desktopSearchRef}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Tìm kiếm toàn hệ thống..."
                  aria-label="Tìm kiếm phim"
                  className="h-9 w-56 rounded-lg border border-[#d9d9d9] bg-white pr-10 pl-8 text-xs text-[#202631] outline-none placeholder:text-[#667080] focus:border-[#dc2626] lg:w-64"
                />
                {keyword ? (
                  <button
                    type="button"
                    onClick={() => setKeyword('')}
                    aria-label="Xóa tìm kiếm"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-[#667080] hover:text-[#202631]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-[10px] text-[#667080]">
                    ⌘ K
                  </span>
                )}
              </div>

              {/* Nút bật ô tìm kiếm trên Điện thoại (< md) */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileSearchOpen((open) => {
                    const next = !open;
                    if (next) window.setTimeout(() => mobileSearchRef.current?.focus(), 0);
                    return next;
                  });
                }}
                aria-label="Tìm kiếm phim"
                className={`rounded-lg p-2 transition md:hidden ${
                  isMobileSearchOpen || keyword ? 'bg-rose-50 text-[#dc2626]' : 'text-[#202631] hover:bg-slate-100'
                }`}
              >
                <Search className="h-4 w-4" />
              </button>

              <button
                type="button"
                onClick={() => showToast('info', 'Hiện chưa có thông báo hệ thống mới.')}
                aria-label="Thông báo"
                className="relative rounded-lg p-2 text-[#202631] transition hover:bg-slate-100"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#dc2626]" />
              </button>

              <div className="relative border-l border-[#e7e9ed] pl-2 sm:pl-3" ref={userMenuRef}>
                <button
                  type="button"
                  aria-expanded={isUserMenuOpen}
                  onClick={() => setIsUserMenuOpen((o) => !o)}
                  className="flex items-center gap-2 rounded-lg py-1 text-left hover:bg-slate-50"
                >
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-[#2c2c2c] text-xs font-semibold text-white">
                    {avatarInitial}
                  </span>
                  <span className="hidden leading-tight sm:block">
                    <span className="block max-w-[120px] truncate text-xs font-semibold text-[#202631]">{displayName}</span>
                    <span className="text-[10px] text-[#667080]">Quản trị viên</span>
                  </span>
                  <ChevronDown className="hidden h-3.5 w-3.5 text-[#667080] sm:block" />
                </button>
                {isUserMenuOpen && (
                  <div className="absolute right-0 z-40 mt-2 w-40 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                    <button
                      type="button"
                      onClick={() => {
                        logout();
                        navigate('/login', { replace: true });
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Đăng xuất</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Thanh tìm kiếm mở rộng trên Điện thoại */}
          {(isMobileSearchOpen || keyword) && (
            <div className="border-t border-slate-100 px-3.5 py-2 md:hidden">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-[#667080]" />
                <input
                  ref={mobileSearchRef}
                  value={keyword}
                  onChange={(e) => setKeyword(e.target.value)}
                  placeholder="Tìm nhanh theo tên phim..."
                  aria-label="Tìm nhanh theo tên phim"
                  className="h-9 w-full rounded-lg border border-[#d9d9d9] bg-slate-50 pr-8 pl-8 text-xs text-[#202631] outline-none focus:border-[#dc2626] focus:bg-white"
                />
                {keyword && (
                  <button
                    type="button"
                    onClick={() => setKeyword('')}
                    aria-label="Xóa từ khóa"
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-0.5 text-[#667080]"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          )}
        </header>

        <main className="flex-1 space-y-3.5 px-3.5 py-4 sm:space-y-4 sm:px-6 sm:py-6 lg:min-h-0 lg:overflow-y-auto lg:px-8">
          {/* Tiêu đề + Nút Xuất Excel */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0">
              <h1 className="text-xl font-semibold tracking-tight text-[#202632] sm:text-2xl">Thống kê phim</h1>
              <p className="mt-1 text-xs text-[#687385] sm:mt-1.5 sm:text-[13px]">
                Chỉ tính giao dịch thanh toán thành công · Doanh thu
              </p>
            </div>

            <button
              type="button"
              onClick={handleExportExcel}
              disabled={isExporting || Boolean(rangeError)}
              className="inline-flex h-10 w-full shrink-0 items-center justify-center rounded-lg bg-[#dc2626] px-4 text-[13px] font-semibold text-white transition hover:bg-red-700 disabled:opacity-60 sm:w-auto sm:min-w-[158px]"
            >
              {isExporting ? 'Đang xuất Excel...' : 'Xuất Excel'}
            </button>
          </div>

          {/* Bộ lọc responsive: xếp gọn trên mọi điện thoại 320px–430px, dàn ngang trên Desktop */}
          <section
            aria-label="Bộ lọc thống kê"
            className="flex flex-col gap-2 rounded-xl border border-[#e3e7ec] bg-white p-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:px-3 sm:py-2"
          >
            <div
              role="tablist"
              aria-label="Chế độ thời gian thống kê"
              className="grid h-10 w-full grid-cols-3 gap-0.5 rounded-[9px] bg-[#f3f4f6] p-[3px] sm:inline-flex sm:w-auto sm:shrink-0"
            >
              {REPORT_MODES.map((m) => (
                <button
                  key={m.key}
                  type="button"
                  role="tab"
                  aria-selected={draft.mode === m.key}
                  onClick={() => handleModeChange(m.key)}
                  className={`h-[34px] rounded-[7px] px-2 text-xs transition sm:w-[77px] sm:px-3 ${
                    draft.mode === m.key
                      ? 'bg-[#dc2626] font-semibold text-white'
                      : 'bg-white font-medium text-[#687385] hover:text-[#202632]'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:min-w-[200px] sm:flex-1 lg:max-w-[320px]" ref={popoverRef}>
              <button
                type="button"
                onClick={() => setIsPeriodOpen((o) => !o)}
                className={`flex h-10 w-full items-center justify-between gap-2 rounded-lg border bg-white px-3 text-xs font-medium ${
                  rangeError ? 'border-[#dc2626] bg-[#fff5f5] text-[#dc2626]' : 'border-[#e3e7ec] text-[#202632]'
                }`}
              >
                <span className="truncate">{formatReportPeriodLabel(draft.mode, draft.from, draft.to)}</span>
                <ChevronDown className={`h-4 w-4 shrink-0 transition ${isPeriodOpen ? 'rotate-180' : ''}`} />
              </button>

              {isPeriodOpen && (
                <div className="absolute right-0 left-0 z-30 mt-1.5 rounded-xl border border-[#e3e7ec] bg-white p-3.5 shadow-xl sm:right-auto sm:w-72 sm:p-4">
                  {draft.mode === 'TUAN' ? (
                    <div className="space-y-2">
                      <label className="block min-w-0">
                        <span className="mb-1 block text-[11px] font-medium text-[#687385]">
                          Chọn ngày bắt đầu tuần (tự động +6 ngày)
                        </span>
                        <div className="relative">
                          <input
                            type="date"
                            value={draft.from}
                            onChange={(e) => {
                              const nextFrom = e.target.value;
                              const resolved = buildMovieReportParams({
                                ...draft,
                                mode: 'TUAN',
                                from: nextFrom,
                                to: nextFrom,
                              });
                              setDraft((cur) => ({
                                ...cur,
                                from: nextFrom,
                                to: resolved.params?.toDate ?? nextFrom,
                              }));
                              if (rangeError) setRangeError('');
                            }}
                            className="h-9 w-full rounded-lg border border-[#e3e7ec] bg-white pr-8 pl-2.5 text-xs text-[#202632] focus:border-[#dc2626] focus:outline-none"
                          />
                          <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#687385]" />
                        </div>
                      </label>
                      <p className="rounded-lg bg-[#f8f9fb] px-2.5 py-1.5 text-[11px] font-medium text-[#202632]">
                        Tuần 7 ngày: <span className="font-semibold text-[#dc2626]">{formatReportPeriodLabel('TUAN', draft.from, draft.to)}</span>
                      </p>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2.5 min-[360px]:grid-cols-2">
                      {[
                        ['from', `Từ ${periodUnitLabel}`],
                        ['to', `Đến ${periodUnitLabel}`],
                      ].map(([field, label]) => (
                        <label key={field} className="block min-w-0">
                          <span className="mb-1 block text-[11px] font-medium text-[#687385]">{label}</span>
                          <div className="relative">
                            <input
                              type={inputType}
                              value={draft[field]}
                              onChange={(e) => {
                                const val = e.target.value;
                                setDraft((cur) => ({
                                  ...cur,
                                  mode: cur.mode === 'ALL' ? 'NGAY' : cur.mode,
                                  [field]: val,
                                }));
                                if (rangeError) setRangeError('');
                              }}
                              className={`h-9 w-full rounded-lg border border-[#e3e7ec] bg-white pl-2.5 text-xs text-[#202632] focus:border-[#dc2626] focus:outline-none ${
                                inputType === 'date' ? 'pr-8' : 'pr-2.5'
                              }`}
                            />
                            {inputType === 'date' && (
                              <Calendar className="pointer-events-none absolute top-1/2 right-2.5 h-3.5 w-3.5 -translate-y-1/2 text-[#687385]" />
                            )}
                          </div>
                        </label>
                      ))}
                    </div>
                  )}
                  <div className="mt-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsPeriodOpen(false);
                        handleModeChange('ALL');
                      }}
                      className="rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-[#dc2626] hover:bg-rose-50"
                    >
                      Trong năm
                    </button>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setIsPeriodOpen(false)}
                        className="rounded-lg px-3 py-1.5 text-xs font-medium text-[#687385] hover:bg-slate-100"
                      >
                        Đóng
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setIsPeriodOpen(false);
                          applyFilter(draft);
                        }}
                        className="rounded-lg bg-[#202632] px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        Xác nhận
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="grid w-full grid-cols-1 gap-2 min-[420px]:grid-cols-2 sm:contents">
              {[
                { key: 'cinemaId', label: 'Rạp áp dụng', allText: 'Tất cả rạp', width: 'sm:min-w-[160px]', items: filterOptions.cinemas },
                { key: 'movieId', label: 'Phim áp dụng', allText: 'Tất cả phim', width: 'sm:min-w-[180px]', items: filterOptions.movies },
              ].map((sel) => (
                <div key={sel.key} className={`relative min-w-0 sm:flex-1 ${sel.width}`}>
                  <select
                    aria-label={sel.label}
                    value={draft[sel.key]}
                    onChange={(e) => setDraft((cur) => ({ ...cur, [sel.key]: e.target.value }))}
                    className="h-10 w-full appearance-none truncate rounded-lg border border-[#e3e7ec] bg-white pr-8 pl-3 text-xs font-medium text-[#202632] focus:border-[#dc2626] focus:outline-none"
                  >
                    <option value="ALL">{sel.allText}</option>
                    {sel.items.map((opt) => (
                      <option key={opt.id} value={String(opt.id)}>
                        {opt.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute top-1/2 right-2.5 h-4 w-4 -translate-y-1/2 text-[#687385]" />
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={() => applyFilter(draft)}
              disabled={isLoading}
              className="h-10 w-full shrink-0 rounded-lg bg-[#202632] px-6 text-xs font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 sm:w-auto sm:min-w-[140px] lg:min-w-[158px]"
            >
              {isLoading ? 'Đang tải...' : 'Áp dụng'}
            </button>
          </section>

          {rangeError ? (
            <>
              <div role="alert" className="flex items-start gap-2 rounded-lg border border-rose-200 bg-[#fff5f5] px-3.5 py-2.5 text-xs font-medium text-[#dc2626]">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{rangeError}</span>
              </div>
              <div className="flex min-h-[300px] flex-col items-center justify-center rounded-xl border border-[#e3e7ec] bg-white px-5 py-10 text-center sm:min-h-[400px]">
                <p className="text-sm font-semibold text-[#202632] sm:text-base">Khoảng thời gian thống kê chưa hợp lệ</p>
                <p className="mt-2 max-w-md text-xs text-[#687385]">
                  Vui lòng chọn lại mốc bắt đầu nhỏ hơn hoặc bằng mốc kết thúc rồi bấm &ldquo;Áp dụng&rdquo;.
                </p>
                <button type="button" onClick={() => setIsPeriodOpen(true)} className="mt-4 h-9 rounded-lg bg-[#202632] px-4 text-xs font-semibold text-white">
                  Chỉnh lại thời gian
                </button>
              </div>
            </>
          ) : error ? (
            <section role="alert" className="flex min-h-[320px] flex-col items-center justify-center rounded-xl border border-[#e3e7ec] bg-white px-5 py-10 text-center sm:min-h-[420px]">
              <div className="grid h-12 w-12 place-items-center rounded-full bg-[#feecec] text-lg font-bold text-[#dc2626] sm:h-14 sm:w-14 sm:text-xl">!</div>
              <h2 className="mt-3.5 text-base font-semibold text-[#202632] sm:text-lg">Không thể tải dữ liệu thống kê</h2>
              <p className="mt-2 max-w-lg text-xs text-[#687385]">{error}</p>
              <button type="button" onClick={() => setReloadKey((k) => k + 1)} className="mt-5 h-10 min-w-[120px] rounded-lg bg-[#dc2626] px-5 text-xs font-semibold text-white">
                Thử lại
              </button>
            </section>
          ) : (
            <>
              {/* 4 thẻ KPI: 1 cột trên điện thoại dọc (<480px), 2x2 trên phablet/tablet, 4 cột trên Desktop */}
              <section aria-label="Bốn chỉ số nổi bật" className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:gap-4 xl:grid-cols-4">
                {isLoading
                  ? Array.from({ length: 4 }).map((_, i) => (
                      <div key={i} className="flex h-[104px] animate-pulse flex-col justify-between rounded-xl border border-[#e3e7ec] bg-white p-4 sm:h-[116px] sm:px-[18px] sm:pt-[15px] sm:pb-3">
                        <div className="h-3.5 w-28 rounded bg-slate-200" />
                        <div className="h-7 w-36 rounded bg-slate-200 sm:h-8" />
                        <div className="h-3 w-40 rounded bg-slate-100" />
                      </div>
                    ))
                  : kpiCards.map((card) => (
                      <div
                        key={card.label}
                        className="flex min-h-[102px] min-w-0 flex-col justify-between rounded-xl border border-[#e3e7ec] bg-white p-3.5 sm:min-h-[116px] sm:px-[18px] sm:pt-[15px] sm:pb-3"
                      >
                        <p className="truncate text-xs font-medium text-[#687385]">{card.label}</p>
                        <p
                          title={card.title || card.value}
                          className="truncate text-2xl leading-tight font-semibold tracking-tight text-[#202632] tabular-nums sm:text-[28px]"
                        >
                          {card.value}
                        </p>
                        <p className={`truncate text-[11px] font-medium ${card.cls}`}>{card.caption}</p>
                      </div>
                    ))}
              </section>

              {/* 2 biểu đồ cột đứng Chart.js Top 5 (hoặc trạng thái 0 vé khi có suất chiếu theo Figma 2186:3962) */}
              <section aria-label="Biểu đồ phân tích phim" className="grid grid-cols-1 gap-3.5 sm:gap-4 xl:grid-cols-[minmax(0,720fr)_minmax(0,432fr)]">
                <RankChartCard
                  title={isZeroSalesPeriod ? 'Doanh thu theo phim (triệu đ)' : 'Top 5 phim theo doanh thu thuần'}
                  subtitle={isZeroSalesPeriod ? 'Tất cả phim có giá trị 0 đ trong kỳ đã chọn' : 'Doanh thu sau giảm giá · triệu VNĐ'}
                  rightNote={isZeroSalesPeriod ? undefined : 'Theo kỳ'}
                  rows={isZeroSalesPeriod ? zeroChartRows : revenueRows}
                  isLoading={isLoading}
                  hasSearch={Boolean(q)}
                  barColor="#dc2626"
                  maxBarThickness={isZeroSalesPeriod ? 14 : 52}
                  minBarLength={isZeroSalesPeriod ? 4 : 0}
                  ySuggestedMax={isZeroSalesPeriod ? 4 : undefined}
                  getValue={(m) => (isZeroSalesPeriod ? 0 : m.revenue)}
                  formatBarLabel={(m) => (isZeroSalesPeriod ? '0 đ' : formatChartRevenue(m.revenue))}
                  formatYTick={(val, maxVal) => {
                    if (isZeroSalesPeriod) return Number(val) === 0 ? '0' : '';
                    return maxVal >= 1e6 ? decFmt.format(Number(val) / 1e6) : formatNum(val);
                  }}
                  formatTooltipValue={(m) => `Doanh thu: ${formatVnd(m?.revenue ?? 0)}`}
                />
                <RankChartCard
                  title={isZeroSalesPeriod ? 'Số vé bán ra theo phim' : 'Top 5 phim theo số vé bán'}
                  subtitle={isZeroSalesPeriod ? 'Giá trị thực tế: 0 vé cho mọi phim' : 'Chỉ vé đã thanh toán thành công (bao gồm vé đổi điểm 0đ)'}
                  rows={isZeroSalesPeriod ? zeroChartRows : ticketRows}
                  isLoading={isLoading}
                  hasSearch={Boolean(q)}
                  barColor="#2563eb"
                  maxBarThickness={isZeroSalesPeriod ? 14 : 34}
                  minBarLength={isZeroSalesPeriod ? 4 : 0}
                  ySuggestedMax={isZeroSalesPeriod ? 4 : undefined}
                  getValue={(m) => (isZeroSalesPeriod ? 0 : m.ticketCount)}
                  formatBarLabel={(m) => (isZeroSalesPeriod ? '0 vé' : formatNum(m.ticketCount))}
                  formatYTick={(val) => {
                    if (isZeroSalesPeriod) return Number(val) === 0 ? '0' : '';
                    return Number.isInteger(Number(val)) ? formatNum(val) : '';
                  }}
                  formatTooltipValue={(m) => `Số vé: ${formatNum(m?.ticketCount)} vé`}
                />
              </section>

              {/* Hiệu quả kinh doanh theo phim: Thẻ dọc trên điện thoại (< md), Bảng 5 cột trên Tablet/Desktop (md+) */}
              <section aria-label="Bảng hiệu suất theo phim" className="overflow-hidden rounded-xl border border-[#e3e7ec] bg-white">
                <div className="flex min-h-[43px] flex-wrap items-center justify-between gap-2 border-b border-[#edf0f3] px-4 py-2.5 md:border-b-0 md:py-0">
                  <h2 className="text-[15px] font-semibold text-[#202632] sm:text-base">Hiệu quả kinh doanh theo phim</h2>
                  <span className="shrink-0 text-[11px] text-[#687385] sm:text-xs">
                    {q
                      ? `${performanceRows.length} phim phù hợp`
                      : performanceRows.length <= 5
                        ? 'Top 5 theo doanh thu'
                        : `${performanceRows.length} phim theo doanh thu`}
                  </span>
                </div>

                {isLoading ? (
                  <div className="divide-y divide-[#edf0f3] p-3.5 md:p-0">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <div key={i} className="animate-pulse py-3 first:pt-0 last:pb-0 md:flex md:h-[43px] md:items-center md:px-4 md:py-0">
                        <div className="h-4 w-48 rounded bg-slate-200" />
                        <div className="mt-2 grid grid-cols-3 gap-2 md:mt-0 md:ml-auto md:flex md:gap-10">
                          <div className="h-3.5 w-16 rounded bg-slate-100" />
                          <div className="h-3.5 w-20 rounded bg-slate-100" />
                          <div className="h-3.5 w-14 rounded bg-slate-100" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : performanceRows.length === 0 ? (
                  <div className="px-4 py-12 text-center">
                    <p className="text-sm font-semibold text-[#202632]">
                      {isSearchEmpty
                        ? 'Không tìm thấy bộ phim phù hợp với từ khóa tìm kiếm'
                        : 'Chưa có dữ liệu thống kê trong khoảng thời gian đã chọn'}
                    </p>
                    <button
                      type="button"
                      onClick={() => (isSearchEmpty ? setKeyword('') : setIsPeriodOpen(true))}
                      className="mt-3 h-9 rounded-lg border border-[#e3e7ec] bg-white px-4 text-xs font-semibold text-[#202632] hover:bg-slate-50"
                    >
                      {isSearchEmpty ? 'Xóa bộ lọc' : 'Chọn lại thời gian'}
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Giao diện Thẻ tối ưu cho mọi dòng điện thoại (< md: 320px – 767px) */}
                    <div className="divide-y divide-[#edf0f3] md:hidden">
                      {performanceRows.map((m, idx) => (
                        <article key={m.movieId ?? m.movieTitle} className="space-y-2.5 p-3.5">
                          <div className="flex items-start justify-between gap-2.5">
                            <div className="flex min-w-0 items-start gap-2">
                              <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[10px] font-bold text-[#687385]">
                                {idx + 1}
                              </span>
                              <h3 className="line-clamp-2 text-[13px] leading-snug font-semibold text-[#202632]">
                                {m.movieTitle}
                              </h3>
                            </div>
                            <span className={`shrink-0 rounded-md bg-slate-50 px-2 py-0.5 text-xs font-semibold ${occupancyColor(m.occupancyRate)}`}>
                              {formatPct(m.occupancyRate)}
                            </span>
                          </div>

                          <div className="grid grid-cols-3 gap-2 rounded-lg bg-[#f8f9fb] px-2.5 py-2 text-[11px]">
                            <div className="min-w-0">
                              <p className="text-[10px] text-[#687385]">Vé đã bán</p>
                              <p className="mt-0.5 truncate font-semibold text-[#202632]">{formatNum(m.ticketsSold)}</p>
                            </div>
                            <div className="min-w-0">
                              <p className="text-[10px] text-[#687385]">Suất chiếu</p>
                              <p className="mt-0.5 truncate font-semibold text-[#202632]">{formatNum(m.showtimeCount)}</p>
                            </div>
                            <div className="min-w-0 text-right">
                              <p className="text-[10px] text-[#687385]">Doanh thu</p>
                              <p className="mt-0.5 truncate font-semibold text-[#202632]" title={formatVnd(m.netRevenue ?? 0)}>
                                {formatCompactVnd(m.netRevenue)}
                              </p>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>

                    {/* Bảng 5 cột chuẩn Figma trên Tablet & Desktop (md+) */}
                    <div className="hidden overflow-x-auto md:block">
                      <table className="w-full border-collapse text-left">
                        <thead>
                          <tr className="h-9 bg-[#f8f9fb] text-[11px] font-semibold text-[#687385]">
                            <th className="w-[32%] pr-3 pl-4 font-semibold">Tên phim</th>
                            <th className="w-[14%] px-3 font-semibold">Vé đã bán</th>
                            <th className="w-[18%] px-3 font-semibold">Doanh thu thuần</th>
                            <th className="w-[15%] px-3 font-semibold">Suất chiếu</th>
                            <th className="w-[21%] pr-4 pl-3 font-semibold">Lấp đầy</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#edf0f3] text-xs">
                          {performanceRows.map((m, idx) => (
                            <tr key={m.movieId ?? m.movieTitle} className="h-[43px] transition hover:bg-slate-50/70">
                              <td className="pr-3 pl-4 font-medium text-[#202632]">
                                <span className="flex items-center gap-2.5">
                                  {isZeroSalesPeriod && (
                                    <span className="w-4 shrink-0 text-[11px] font-semibold text-[#687385]">{idx + 1}</span>
                                  )}
                                  <span className="line-clamp-1" title={m.movieTitle}>
                                    {m.movieTitle}
                                  </span>
                                </span>
                              </td>
                              <td className="px-3 font-medium text-[#202632]">
                                {isZeroSalesPeriod ? `${formatNum(m.ticketsSold)} vé` : formatNum(m.ticketsSold)}
                              </td>
                              <td className="px-3 font-medium text-[#202632]">{formatVnd(m.netRevenue ?? 0)}</td>
                              <td className="px-3 font-medium text-[#202632]">
                                {isZeroSalesPeriod ? `${formatNum(m.showtimeCount)} suất chiếu` : formatNum(m.showtimeCount)}
                              </td>
                              <td className={`pr-4 pl-3 font-semibold ${isZeroSalesPeriod ? 'text-[#687385]' : occupancyColor(m.occupancyRate)}`}>
                                {formatPct(m.occupancyRate)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </>
                )}

                <div className="border-t border-[#edf0f3] px-4 py-2">
                  <p className="text-[10px] leading-relaxed text-[#687385]">
                    {isZeroSalesPeriod
                      ? `Hiển thị ${performanceRows.length}/${statistics?.moviePerformances?.length ?? performanceRows.length} phim có lịch chiếu trong kỳ (tất cả có số vé bán và doanh thu bằng 0)`
                      : 'Chỉ giao dịch thành công · Doanh thu đã trừ mọi giảm giá, ưu đãi và điểm đổi.'}
                  </p>
                </div>
              </section>
            </>
          )}
        </main>
      </div>

      {toast && (
        <div
          role="status"
          className={`fixed right-3.5 bottom-4 left-3.5 z-50 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-semibold shadow-lg sm:top-20 sm:right-5 sm:bottom-auto sm:left-auto sm:max-w-sm ${
            toast.type === 'error'
              ? 'border-rose-200 bg-rose-50 text-rose-800'
              : toast.type === 'success'
                ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                : 'border-sky-200 bg-sky-50 text-sky-800'
          }`}
        >
          <ToastIcon className="h-4 w-4 shrink-0" />
          <span className="min-w-0 flex-1">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
