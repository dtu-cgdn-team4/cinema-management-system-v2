import screenArc from '../../../assets/screen-arc.svg';
import screenLight from '../../../assets/screen-light.svg';
import SeatBox from './SeatBox';

const SEAT_WIDTH = 'clamp(24px, 7vw, 38px)';
// Lối đi rộng 26px như Figma: cột trống 10px cộng hai khoảng cách 8px
const AISLE_WIDTH = 'clamp(6px, 2vw, 10px)';

/**
 * Màn chiếu và các hàng ghế. `rows` từ API sơ đồ ghế; `column` là vị trí trên lưới, cột không có ghế là lối đi.
 * Tên hàng lấy từ dữ liệu (business-rules: thiết kế nhảy từ H sang J).
 */
export default function SeatMap({ rows, isTaken, selectedIds, onToggle, theme = 'dark' }) {
  const isLight = theme === 'light';
  const columns = new Set(rows.flatMap((row) => row.seats.map((seat) => seat.column)));
  const seatWidth = isLight ? '36px' : SEAT_WIDTH;
  const aisleWidth = isLight ? '10px' : AISLE_WIDTH;
  const template = Array.from({ length: Math.max(...columns) }, (_, i) =>
    columns.has(i + 1) ? seatWidth : aisleWidth,
  ).join(' ');

  return (
    <div className="overflow-x-auto">
      <div className={`mx-auto flex flex-col items-center ${isLight ? 'w-max min-w-full gap-5' : 'w-max gap-4'}`}>
        {isLight ? (
          <div className="flex w-full max-w-[708px] flex-col items-center gap-2">
            <div className="h-[6px] w-full rounded-full bg-[#ea384d]" />
            <p className="text-[12px] font-semibold tracking-wide text-[#667085]">MÀN HÌNH CHIẾU</p>
          </div>
        ) : (
          <div className="relative h-14 w-[min(84vw,580px)] sm:h-16.5 sm:w-145">
            <img src={screenLight} alt="" className="absolute top-0 left-0 h-full w-full object-fill" />
            <img src={screenArc} alt="" className="absolute top-[1.5px] left-[5%] h-auto w-[90%]" />
            <p className="absolute inset-x-0 top-7 text-center text-[10px] leading-3.75 text-muted">MÀN HÌNH</p>
          </div>
        )}

        <div className="flex flex-col gap-2.5">
          {rows.map((row) => {
            const isVipRow = isLight && row.seats.some((seat) => seat.type === 'VIP');
            const rowLabelClass = isLight
              ? `w-5 text-center text-xs font-semibold ${isVipRow ? 'text-[#b45309]' : 'text-[#667085]'}`
              : 'w-4 text-center text-[10px] font-bold text-muted sm:w-5 sm:text-xs';
            return (
              <div key={row.name} className={`flex items-center ${isLight ? 'gap-3 sm:gap-5' : 'gap-2 sm:gap-5'}`}>
                <span className={rowLabelClass}>{row.name}</span>
                <div className={`grid ${isLight ? 'gap-2' : 'gap-1 sm:gap-2'}`} style={{ gridTemplateColumns: template }}>
                  {row.seats.map((seat) => {
                    const taken = isTaken(seat);
                    const selected = selectedIds.has(seat.id);
                    return (
                      <SeatBox
                        key={seat.id}
                        as="button"
                        type="button"
                        theme={theme}
                        variant={taken ? 'TAKEN' : selected ? 'SELECTED' : seat.type}
                        disabled={taken}
                        onClick={() => onToggle(seat)}
                        aria-pressed={selected}
                        aria-label={`Ghế ${seat.label}${seat.type === 'VIP' ? ' VIP' : ''}${taken ? ', đã đặt' : ''}`}
                        style={{ gridColumn: seat.column }}
                        className={isLight
                          ? 'enabled:cursor-pointer enabled:hover:brightness-95 disabled:cursor-not-allowed'
                          : 'enabled:cursor-pointer enabled:hover:brightness-125 disabled:cursor-not-allowed'}
                      >
                        {String(seat.number).padStart(2, '0')}
                      </SeatBox>
                    );
                  })}
                </div>
                <span className={rowLabelClass}>{row.name}</span>
              </div>
            );
          })}
        </div>

        {!isLight && (
          <div className="flex w-full justify-between text-[10px] leading-3.75 text-zinc-500">
            <span>← LỐI RA</span>
            <span>LỐI RA →</span>
          </div>
        )}
      </div>
    </div>
  );
}
