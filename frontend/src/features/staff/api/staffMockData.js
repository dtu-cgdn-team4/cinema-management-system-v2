const STORAGE_KEY = 'galaxy_staff_mock_bookings_v1';
const MOCK_PASSWORD = '123456';
const cinemas = [{ id: 1, name: 'Galaxy Nguyễn Du', address: '116 Nguyễn Du, Quận 1, TP. Hồ Chí Minh' }];

function dateKey(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function shiftedDateKey(offset) {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return dateKey(date);
}

function atTime(date, time) {
  return `${date}T${time}:00`;
}

const movieRecords = [
  { id: 'mock-avatar', title: 'Avatar: Dòng chảy của nước', duration: 192, ageRating: 'T13', format: '2D', language: 'Phụ đề', posterCode: 'AVT' },
  { id: 'mock-doraemon', title: 'Doraemon: Cuộc phiêu lưu mới', duration: 105, ageRating: 'P', format: '2D', language: 'Lồng tiếng', posterCode: 'DRM' },
  { id: 'mock-mystery', title: 'Hành trình bí ẩn', duration: 120, ageRating: 'T16', format: '2D', language: 'Phụ đề', posterCode: 'HTB' },
];

const timesByMovie = {
  'mock-avatar': [['14:30', 'P03', 42], ['17:45', 'P02', 38], ['20:30', 'P03', 51]],
  'mock-doraemon': [['15:00', 'P01', 29], ['18:00', 'P01', 44]],
  'mock-mystery': [['16:20', 'P04', 35], ['19:00', 'P04', 48]],
};

const initialBookings = [
  { bookingCode: 'GLX-1222-4101', customerName: 'Nguyễn Minh Anh', customerPhone: '0901234567', movie: { title: movieRecords[0].title }, showtime: { startsAt: atTime(dateKey(), '14:30'), roomName: 'Phòng 03', cinemaName: cinemas[0].name }, seats: ['C05', 'C06'], totalAmount: 180000, pickupStatus: 'PENDING', channel: 'ONLINE', paidAt: atTime(dateKey(), '11:12'), collectedAt: null },
  { bookingCode: 'GLX-1222-4102', customerName: 'Trần Quốc Bảo', customerPhone: '0912345678', movie: { title: movieRecords[1].title }, showtime: { startsAt: atTime(dateKey(), '15:00'), roomName: 'Phòng 01', cinemaName: cinemas[0].name }, seats: ['D04'], totalAmount: 90000, pickupStatus: 'COLLECTED', channel: 'TAI_QUAY', paidAt: atTime(dateKey(), '10:30'), collectedAt: atTime(dateKey(), '10:48') },
  { bookingCode: 'GLX-1221-3987', customerName: 'Lê Thu Hà', customerPhone: '0987654321', movie: { title: movieRecords[2].title }, showtime: { startsAt: atTime(dateKey(), '19:00'), roomName: 'Phòng 04', cinemaName: cinemas[0].name }, seats: ['F07', 'F08', 'F09'], totalAmount: 270000, pickupStatus: 'PENDING', channel: 'ONLINE', paidAt: atTime(dateKey(), '09:20'), collectedAt: null },
  { bookingCode: 'GLX-1220-3852', customerName: 'Phạm Gia Huy', customerPhone: '0905110104', movie: { title: movieRecords[0].title }, showtime: { startsAt: atTime(shiftedDateKey(-1), '20:30'), roomName: 'Phòng 03', cinemaName: cinemas[0].name }, seats: ['B03'], totalAmount: 110000, pickupStatus: 'EXPIRED', channel: 'ONLINE', paidAt: atTime(shiftedDateKey(-1), '18:05'), collectedAt: null },
  { bookingCode: 'GLX-1219-3728', customerName: 'Đỗ Thu Trang', customerPhone: '0905110201', movie: { title: movieRecords[1].title }, showtime: { startsAt: atTime(shiftedDateKey(-1), '18:00'), roomName: 'Phòng 01', cinemaName: cinemas[0].name }, seats: ['A01', 'A02'], totalAmount: 180000, pickupStatus: 'COLLECTED', channel: 'ONLINE', paidAt: atTime(shiftedDateKey(-1), '12:15'), collectedAt: atTime(shiftedDateKey(-1), '12:40') },
  { bookingCode: 'GLX-1218-3650', customerName: 'Bùi Hoàng Phúc', customerPhone: '0905110204', movie: { title: movieRecords[2].title }, showtime: { startsAt: atTime(shiftedDateKey(-1), '16:20'), roomName: 'Phòng 04', cinemaName: cinemas[0].name }, seats: ['E05'], totalAmount: 90000, pickupStatus: 'PENDING', channel: 'ONLINE', paidAt: atTime(shiftedDateKey(-1), '09:05'), collectedAt: null },
].map((booking) => ({ ...booking, totalAmount: Number(booking.totalAmount) }));

function readBookings() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
  } catch {
    // Restore the bundled sample when local mock state is invalid.
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(initialBookings));
  return structuredClone(initialBookings);
}

function writeBookings(items) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

function bookingDetail(booking) {
  return {
    ...booking,
    cinema: cinemas[0],
    room: { name: booking.showtime.roomName },
    customer: { name: booking.customerName, phoneNumber: booking.customerPhone },
    payments: [{ method: booking.paymentMethod || 'CASH', amount: booking.amountPaid ?? booking.totalAmount }],
    discountAmount: 0,
    seats: booking.seats.map((seatCode, index) => ({ seatCode, price: booking.totalAmount / booking.seats.length, ticketCode: `${booking.bookingCode}-${index + 1}` })),
  };
}

function computeCounts(items) {
  const today = dateKey();
  return {
    all: items.length,
    pending: items.filter((item) => item.pickupStatus === 'PENDING').length,
    collected: items.filter((item) => item.pickupStatus === 'COLLECTED').length,
    expired: items.filter((item) => item.pickupStatus === 'EXPIRED').length,
    today: items.filter((item) => item.paidAt?.startsWith(today)).length,
  };
}

export function mockFetchStaffBookings({ keyword = '', status = 'ALL', page = 0, size = 6 } = {}) {
  const all = readBookings();
  const query = String(keyword).trim().toLocaleLowerCase('vi');
  const matches = all.filter((item) => {
    const keywordMatch = !query || [item.bookingCode, item.customerName, item.customerPhone].some((value) => value.toLocaleLowerCase('vi').includes(query));
    return keywordMatch && (status === 'ALL' || item.pickupStatus === status);
  });
  const offset = Math.max(0, Number(page) || 0) * Math.max(1, Number(size) || 6);
  return Promise.resolve({ bookings: { content: matches.slice(offset, offset + size), totalElements: matches.length, totalPages: Math.max(1, Math.ceil(matches.length / size)) }, counts: computeCounts(all) });
}

export function mockFetchStaffBookingDetail(code) {
  const booking = readBookings().find((item) => item.bookingCode.toLowerCase() === String(code).trim().toLowerCase());
  return booking ? Promise.resolve(bookingDetail(booking)) : Promise.reject({ response: { status: 404, data: { message: 'Không tìm thấy vé trong dữ liệu mẫu.' } } });
}

export function mockCollectStaffBooking(code) {
  const items = readBookings();
  const index = items.findIndex((item) => item.bookingCode === code);
  if (index < 0) return Promise.reject({ response: { status: 404, data: { message: 'Không tìm thấy vé trong dữ liệu mẫu.' } } });
  if (items[index].pickupStatus === 'EXPIRED') return Promise.reject({ response: { status: 409, data: { message: 'Vé đã quá hạn nhận.' } } });
  const collectedAt = new Date().toISOString();
  items[index] = { ...items[index], pickupStatus: 'COLLECTED', collectedAt };
  writeBookings(items);
  return Promise.resolve({ collectedAt });
}

function makePdfBlob(code) {
  const booking = readBookings().find((item) => item.bookingCode === code);
  const ascii = (value) => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[đĐ]/g, (char) => char === 'đ' ? 'd' : 'D');
  const escape = (value) => String(value ?? '').replace(/[()\\]/g, '\\$&');
  const lines = [`GALAXY CINEMA - VE MAU`, `Ma ve: ${booking?.bookingCode || code}`, `Khach hang: ${ascii(booking?.customerName)}`, `Phim: ${ascii(booking?.movie.title)}`, `Ghe: ${booking?.seats.join(', ') || ''}`];
  const stream = `BT /F1 12 Tf 48 780 Td ${lines.map((line, index) => `${index ? '0 -24 Td ' : ''}(${escape(line)}) Tj`).join(' ')} ET`;
  const objects = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>', '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => { offsets.push(pdf.length); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
  const xref = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.slice(1).map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export function mockFetchStaffBookingPdf(code) {
  return Promise.resolve(makePdfBlob(code));
}

export function mockCreateCounterBooking({ movie, showtime, seats, customerPhone = '', paymentMethod = 'CASH', amountPaid = 0 }) {
  const now = new Date();
  const stamp = `${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
  const bookingCode = `POS-${stamp}-${String(now.getTime()).slice(-6)}`;
  const totalAmount = seats.reduce((sum, seat) => sum + Number(seat.price || 0), 0);
  const item = {
    bookingCode,
    customerName: customerPhone ? 'Khách tại quầy' : 'Khách lẻ',
    customerPhone,
    movie: { title: movie.title },
    showtime: { startsAt: showtime.startTime, roomName: showtime.room?.name || showtime.roomName || 'Phòng chiếu', cinemaName: cinemas[0].name },
    seats: seats.map((seat) => seat.label),
    totalAmount,
    paymentMethod,
    amountPaid: Number(amountPaid) || totalAmount,
    pickupStatus: 'COLLECTED',
    channel: 'TAI_QUAY',
    paidAt: now.toISOString(),
    collectedAt: now.toISOString(),
    payments: [{ method: paymentMethod, amount: Number(amountPaid) || totalAmount }],
    discountAmount: 0,
  };
  writeBookings([item, ...readBookings()]);
  return Promise.resolve(bookingDetail(item));
}

export function mockGetCinemas() {
  return Promise.resolve(cinemas);
}

export function mockGetMovies() {
  return Promise.resolve(movieRecords.map(({ id, title, duration, ageRating }) => ({ id, title, duration, ageRating, releaseDate: '2020-01-01', endDate: '2099-12-31' })));
}

export function mockGetShowtimes(movieId, { date = dateKey() } = {}) {
  const movie = movieRecords.find((item) => item.id === movieId);
  return Promise.resolve((timesByMovie[movieId] || []).map(([time, roomName, availableSeats], index) => {
    const [hours, minutes] = time.split(':').map(Number);
    const end = new Date(`${date}T${time}:00`);
    end.setMinutes(end.getMinutes() + (movie?.duration || 110));
    return { id: `mockshow|${movieId}|${index + 1}|${date}`, startTime: atTime(date, time), endTime: `${date}T${String(end.getHours()).padStart(2, '0')}:${String(end.getMinutes()).padStart(2, '0')}:00`, availableSeats, cinemaId: 1, room: { id: index + 1, name: roomName }, roomName, format: movie?.format || '2D', _startMinute: hours * 60 + minutes };
  }));
}

export function mockGetSeatMap(showtimeId) {
  const [kind, movieId, rowIndex, datePart] = String(showtimeId).split('|');
  const movie = movieRecords.find((item) => item.id === movieId) || movieRecords[0];
  const rowNo = Number(rowIndex) || 1;
  const timeEntry = (timesByMovie[movie.id] || [])[rowNo - 1] || timesByMovie[movie.id][0];
  const [time, roomName] = timeEntry;
  const date = kind === 'mockshow' ? datePart : dateKey();
  const rows = Array.from({ length: 8 }, (_, rowIndex) => {
    const name = String.fromCharCode(65 + rowIndex);
    const seats = Array.from({ length: 8 }, (_, seatIndex) => {
      const number = seatIndex + 1;
      const isTaken = ((rowIndex * 7 + seatIndex * 3 + rowNo) % 11) < 3;
      const type = rowIndex >= 5 && seatIndex >= 2 && seatIndex <= 5 ? 'VIP' : 'THUONG';
      const seatCode = `${name}${String(number).padStart(2, '0')}`;
      return { id: `mock-seat-${showtimeId}-${seatCode}`, label: seatCode, rowName: name, number, column: seatIndex < 4 ? seatIndex + 1 : seatIndex + 3, type, price: type === 'VIP' ? 130000 : 90000, status: isTaken ? 'TAKEN' : 'AVAILABLE' };
    });
    return { name, seats };
  });
  const taken = rows.reduce((sum, row) => sum + row.seats.filter((seat) => seat.status === 'TAKEN').length, 0);
  return Promise.resolve({ movie: { id: movie.id, title: movie.title, duration: movie.duration, ageRating: movie.ageRating }, showtime: { id: showtimeId, startTime: atTime(date, time), room: { name: roomName }, cinemaId: 1 }, rows, maxSeats: 8, prices: { THUONG: 90000, VIP: 130000 }, availableSeats: rows.flatMap((row) => row.seats).length - taken });
}

const staffAccounts = {
  staff_landmark: { fullName: 'Trần Văn Long', username: 'staff_landmark' },
  staff_sales01: { fullName: 'Nguyễn Hải Yến', username: 'staff_sales01' },
  staff_sales02: { fullName: 'Trần Quốc Bảo', username: 'staff_sales02' },
};

export function isMockStaffUsername(username) {
  return Object.hasOwn(staffAccounts, String(username || '').trim().toLowerCase());
}

export function mockLoginStaff({ username, password }) {
  const accounts = staffAccounts;
  const account = accounts[String(username || '').trim().toLowerCase()];
  if (!account || password !== MOCK_PASSWORD) {
    return Promise.reject({ response: { status: 401, data: { message: 'Tài khoản hoặc mật khẩu mẫu không chính xác.' } } });
  }
  return Promise.resolve({ accessToken: `mock-staff-token-${account.username}`, user: { ...account, role: 'NHAN_VIEN', roleCode: 'NHAN_VIEN', email: `${account.username}@galaxy.test` } });
}

