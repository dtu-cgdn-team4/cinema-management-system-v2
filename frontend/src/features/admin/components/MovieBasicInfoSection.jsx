import { FieldError, FieldLabel } from './MovieFormFields';

const AGE_RATING_OPTIONS = [
  { value: 'P', label: 'P — Phổ biến mọi lứa tuổi' },
  { value: 'K', label: 'K — Dưới 13 tuổi có người bảo hộ' },
  { value: 'T13', label: 'T13 — Từ 13 tuổi trở lên' },
  { value: 'T16', label: 'T16 — Từ 16 tuổi trở lên' },
  { value: 'T18', label: 'T18 — Từ 18 tuổi trở lên' },
];

/**
 * Khối nhập thông tin cơ bản của bộ phim (tên, ngày chiếu, diễn viên, đạo diễn, thể loại, nội dung...).
 */
export default function MovieBasicInfoSection({
  form,
  genres,
  isLoadingGenres,
  fieldErrors,
  onChange,
  onToggleGenre,
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
      <h2 className="border-b border-slate-100 pb-3 text-sm font-bold text-slate-900">
        Thông tin bộ phim
      </h2>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="tenPhim" label="Tên phim" required />
          <input
            id="tenPhim"
            type="text"
            value={form.tenPhim}
            onChange={(e) => onChange('tenPhim', e.target.value)}
            placeholder="VD: Dune: Hành Tinh Cát — Phần 2"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.tenPhim} />
        </div>

        <div>
          <FieldLabel htmlFor="ngayKhoiChieu" label="Từ ngày (Ngày khởi chiếu)" required />
          <input
            id="ngayKhoiChieu"
            type="date"
            value={form.ngayKhoiChieu}
            onChange={(e) => onChange('ngayKhoiChieu', e.target.value)}
            className="relative w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.ngayKhoiChieu} />
        </div>

        <div>
          <FieldLabel htmlFor="ngayKetThuc" label="Đến ngày (Ngày kết thúc)" required />
          <input
            id="ngayKetThuc"
            type="date"
            value={form.ngayKetThuc}
            min={form.ngayKhoiChieu || undefined}
            onChange={(e) => onChange('ngayKetThuc', e.target.value)}
            className="relative w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.ngayKetThuc} />
        </div>

        <div className="sm:col-span-2">
          <FieldLabel htmlFor="dienVien" label="Diễn viên" required />
          <input
            id="dienVien"
            type="text"
            value={form.dienVien}
            onChange={(e) => onChange('dienVien', e.target.value)}
            placeholder="VD: Timothée Chalamet, Zendaya, Rebecca Ferguson"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.dienVien} />
        </div>

        <div>
          <FieldLabel htmlFor="hangSanXuat" label="Hãng phim" required />
          <input
            id="hangSanXuat"
            type="text"
            value={form.hangSanXuat}
            onChange={(e) => onChange('hangSanXuat', e.target.value)}
            placeholder="VD: Warner Bros. Pictures"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.hangSanXuat} />
        </div>

        <div>
          <FieldLabel htmlFor="daoDien" label="Đạo diễn" required />
          <input
            id="daoDien"
            type="text"
            value={form.daoDien}
            onChange={(e) => onChange('daoDien', e.target.value)}
            placeholder="VD: Denis Villeneuve"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.daoDien} />
        </div>

        <div>
          <FieldLabel htmlFor="thoiLuong" label="Thời lượng (phút)" required />
          <input
            id="thoiLuong"
            type="number"
            min={1}
            max={600}
            value={form.thoiLuong}
            onChange={(e) => onChange('thoiLuong', e.target.value)}
            placeholder="VD: 130"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.thoiLuong} />
        </div>

        <div>
          <FieldLabel htmlFor="nhanTuoi" label="Nhãn độ tuổi" required />
          <select
            id="nhanTuoi"
            value={form.nhanTuoi}
            onChange={(e) => onChange('nhanTuoi', e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 focus:border-[#E11D48] focus:outline-none"
          >
            {AGE_RATING_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <FieldError message={fieldErrors.nhanTuoi} />
        </div>

        <div>
          <FieldLabel label="Phiên bản" required />
          <div className="flex items-center gap-6 pt-1.5">
            {['2D', '3D'].map((version) => (
              <label
                key={version}
                className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700"
              >
                <input
                  type="radio"
                  name="phienBan"
                  value={version}
                  checked={form.phienBan === version}
                  onChange={(e) => onChange('phienBan', e.target.value)}
                  className="h-4 w-4 accent-[#E11D48]"
                />
                <span>{version}</span>
              </label>
            ))}
          </div>
          <FieldError message={fieldErrors.phienBan} />
        </div>

        <div>
          <FieldLabel htmlFor="trailerUrl" label="Trailer (URL)" required />
          <input
            id="trailerUrl"
            type="url"
            value={form.trailerUrl}
            onChange={(e) => onChange('trailerUrl', e.target.value)}
            placeholder="https://www.youtube.com/watch?v=..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.trailerUrl} />
        </div>

        <div className="sm:col-span-2">
          <FieldLabel label="Thể loại" required />
          {isLoadingGenres ? (
            <p className="text-xs text-slate-400">Đang tải danh sách thể loại...</p>
          ) : genres.length === 0 ? (
            <p className="text-xs text-rose-500">Chưa có dữ liệu thể loại.</p>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 rounded-lg border border-slate-200 bg-slate-50/60 p-3 sm:grid-cols-4">
              {genres.map((genre) => {
                const checked = form.theLoaiIds.includes(Number(genre.id));
                return (
                  <label
                    key={genre.id}
                    className={`flex cursor-pointer items-center gap-2 rounded-md border px-2.5 py-1.5 text-xs font-medium transition ${
                      checked
                        ? 'border-rose-300 bg-rose-50 text-rose-700'
                        : 'border-transparent bg-white text-slate-700 hover:border-slate-200'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleGenre(genre.id)}
                      className="h-3.5 w-3.5 rounded accent-[#E11D48]"
                    />
                    <span className="truncate">{genre.name}</span>
                  </label>
                );
              })}
            </div>
          )}
          <FieldError message={fieldErrors.theLoaiIds} />
        </div>

        <div className="sm:col-span-2">
          <FieldLabel htmlFor="noiDung" label="Nội dung phim" required />
          <textarea
            id="noiDung"
            rows={4}
            value={form.noiDung}
            onChange={(e) => onChange('noiDung', e.target.value)}
            placeholder="Nhập mô tả tóm tắt nội dung bộ phim..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#E11D48] focus:outline-none"
          />
          <FieldError message={fieldErrors.noiDung} />
        </div>
      </div>
    </div>
  );
}
