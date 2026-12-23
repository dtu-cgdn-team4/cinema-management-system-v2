import { useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight } from 'lucide-react';

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];

function parseDateKey(value) {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day, 12);
}

function toDateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function formatDate(value) {
  const [year, month, day] = value.split('-');
  return `${day}/${month}/${year}`;
}

export default function StaffDatePicker({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const date = parseDateKey(value);
    return new Date(date.getFullYear(), date.getMonth(), 1);
  });
  const rootRef = useRef(null);
  const cells = useMemo(() => {
    const first = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), 1);
    const start = new Date(first);
    start.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, index) => {
      const date = new Date(start);
      date.setDate(start.getDate() + index);
      return date;
    });
  }, [visibleMonth]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOutside = (event) => {
      if (!rootRef.current?.contains(event.target)) setIsOpen(false);
    };
    const closeEscape = (event) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', closeEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', closeEscape);
    };
  }, [isOpen]);

  const changeMonth = (offset) => setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  const chooseDate = (date) => {
    onChange(toDateKey(date));
    setVisibleMonth(new Date(date.getFullYear(), date.getMonth(), 1));
    setIsOpen(false);
  };

  const isToday = value === toDateKey(new Date());

  return (
    <div ref={rootRef} className="relative mt-1.5">
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex h-[38px] w-full items-center justify-between gap-2 rounded-lg border border-[#e4e7ec] bg-white px-2.5 text-left text-xs font-medium text-[#202631] hover:border-slate-300 focus:border-red-400 focus:outline-none"
      >
        <span className="truncate">{formatDate(value)}{isToday ? ' (Hôm nay)' : ''}</span>
        <CalendarDays size={15} className="shrink-0 text-[#667085]" />
      </button>
      {isOpen && (
        <div role="dialog" aria-label="Chọn ngày chiếu" className="absolute top-full left-0 z-40 mt-1 w-[280px] max-w-[calc(100vw-2rem)] rounded-xl border border-[#e4e7ec] bg-white p-3 shadow-xl">
          <div className="flex items-center justify-between">
            <button type="button" aria-label="Tháng trước" onClick={() => changeMonth(-1)} className="grid h-8 w-8 place-items-center rounded-lg text-[#475467] hover:bg-slate-100"><ChevronLeft size={17} /></button>
            <p className="text-sm font-semibold text-[#202631]">Tháng {visibleMonth.getMonth() + 1}, {visibleMonth.getFullYear()}</p>
            <button type="button" aria-label="Tháng sau" onClick={() => changeMonth(1)} className="grid h-8 w-8 place-items-center rounded-lg text-[#475467] hover:bg-slate-100"><ChevronRight size={17} /></button>
          </div>
          <div className="mt-2 grid grid-cols-7 text-center text-[10px] font-semibold text-[#98a2b3]">
            {WEEKDAYS.map((day) => <span key={day} className="py-1.5">{day}</span>)}
          </div>
          <div className="grid grid-cols-7 gap-y-1 text-center">
            {cells.map((date) => {
              const key = toDateKey(date);
              const selected = key === value;
              const inMonth = date.getMonth() === visibleMonth.getMonth();
              return <button key={key} type="button" aria-pressed={selected} onClick={() => chooseDate(date)} className={`mx-auto grid h-8 w-8 place-items-center rounded-lg text-xs transition ${selected ? 'bg-[#dc2626] font-semibold text-white' : inMonth ? 'text-[#344054] hover:bg-rose-50 hover:text-[#dc2626]' : 'text-[#c0c5ce] hover:bg-slate-50'}`}>{date.getDate()}</button>;
            })}
          </div>
          <div className="mt-2 flex justify-end border-t border-[#f1f3f5] pt-2">
            <button type="button" onClick={() => chooseDate(new Date())} className="rounded-md px-2 py-1 text-xs font-semibold text-[#dc2626] hover:bg-rose-50">Hôm nay</button>
          </div>
        </div>
      )}
    </div>
  );
}
