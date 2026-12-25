// [khung ghế, vạch đệm ghế] theo các kiểu ghế trong Figma "Trang chọn ghế"
const DARK_VARIANTS = {
  THUONG: ['border-muted bg-card font-semibold text-white/90', 'bg-muted'],
  VIP: ['border-[#b18a39] bg-warn/6 font-semibold text-warn', 'bg-[#b18a39]'],
  TAKEN: ['border-[#22242e] bg-[#22242e] font-semibold text-[#626471]', 'bg-[#626471]'],
  SELECTED: ['border-brand bg-brand font-extrabold text-white', 'bg-white/60'],
};

const LIGHT_VARIANTS = {
  THUONG: 'border-[#e4e7ec] bg-white font-medium text-[#181d27]',
  VIP: 'border-[#fde68a] bg-[#fffbeb] font-semibold text-[#b45309]',
  TAKEN: 'border-[#d0d5dd] bg-[#d0d5dd] font-medium text-[#667085]',
  SELECTED: 'border-[#ea384d] bg-[#ea384d] font-semibold text-white',
};

/** Ô ghế; `theme="dark"` giữ nguyên màn hình đặt vé khách, `theme="light"` dùng cho POS quầy vé. */
export default function SeatBox({ as: Tag = 'span', variant, theme = 'dark', className = '', children, ...props }) {
  if (theme === 'light') {
    return (
      <Tag
        className={`grid h-8 w-9 shrink-0 place-items-center rounded-[6px] border text-[12px] leading-none transition ${LIGHT_VARIANTS[variant]} ${className}`}
        {...props}
      >
        {children}
      </Tag>
    );
  }
  const [box, cushion] = DARK_VARIANTS[variant];
  return (
    <Tag
      className={`relative grid h-7 w-[clamp(24px,7vw,38px)] shrink-0 place-items-center rounded border text-[9px] leading-3 transition sm:h-8 sm:w-9.5 sm:text-[10px] ${box} ${className}`}
      {...props}
    >
      {children}
      <span aria-hidden className={`absolute inset-x-1.25 bottom-0.75 h-0.5 rounded-xs ${cushion}`} />
    </Tag>
  );
}
