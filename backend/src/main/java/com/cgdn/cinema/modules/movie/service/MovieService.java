package com.cgdn.cinema.modules.movie.service;

import java.time.Clock;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.AgeRating;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.storage.MoviePosterValidator;
import com.cgdn.cinema.infrastructure.storage.PosterStorageService;
import com.cgdn.cinema.infrastructure.storage.PosterUploadResult;
import com.cgdn.cinema.modules.movie.dto.request.MovieAdminPayload;
import com.cgdn.cinema.modules.movie.dto.request.MovieCreateRequest;
import com.cgdn.cinema.modules.movie.dto.request.MovieUpdateRequest;
import com.cgdn.cinema.modules.movie.dto.request.RoomScheduleItem;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminDetailResponse;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminResponse;
import com.cgdn.cinema.modules.movie.dto.response.MovieResponse;
import com.cgdn.cinema.modules.movie.dto.response.RoomOptionResponse;
import com.cgdn.cinema.modules.movie.dto.response.RoomShowtimeSlotResponse;
import com.cgdn.cinema.modules.movie.entity.Genre;
import com.cgdn.cinema.modules.movie.entity.Movie;
import com.cgdn.cinema.modules.movie.mapper.MovieMapper;
import com.cgdn.cinema.modules.movie.repository.GenreRepository;
import com.cgdn.cinema.modules.movie.repository.MovieRepository;
import com.cgdn.cinema.modules.room.entity.Room;
import com.cgdn.cinema.modules.room.repository.RoomRepository;
import com.cgdn.cinema.modules.showtime.entity.Showtime;
import com.cgdn.cinema.modules.showtime.repository.ShowtimeRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MovieService {

    private static final DateTimeFormatter TIME_DISPLAY_FORMATTER = DateTimeFormatter.ofPattern("HH:mm");
    private static final DateTimeFormatter DATE_DISPLAY_FORMATTER = DateTimeFormatter.ofPattern("dd/MM/yyyy");
    private static final int DEFAULT_FEATURED_LIMIT = 6;
    private static final int MAX_FEATURED_LIMIT = 12;

    private final MovieRepository movieRepository;
    private final GenreRepository genreRepository;
    private final RoomRepository roomRepository;
    private final ShowtimeRepository showtimeRepository;
    private final PosterStorageService posterStorageService;
    private final MoviePosterValidator moviePosterValidator;
    private final Clock clock;

    /** Phim đang chiếu: hôm nay nằm trong [ngày khởi chiếu, ngày kết thúc] (Q&A #38). */
    public List<MovieResponse> getShowingMovies() {
        return movieRepository.findShowing(LocalDate.now(clock), AppConstants.STATUS_ACTIVE).stream()
                .map(MovieMapper::toResponse)
                .toList();
    }

    /** Phim nổi bật đang chiếu xếp theo tổng doanh thu vé đã thanh toán giảm dần. */
    public List<MovieResponse> getFeaturedMovies(int limit) {
        int safeLimit = limit < 1 ? DEFAULT_FEATURED_LIMIT : Math.min(limit, MAX_FEATURED_LIMIT);
        List<Long> orderedIds = movieRepository.findTopRevenueShowingMovieIds(
                LocalDate.now(clock), AppConstants.STATUS_ACTIVE, safeLimit);
        if (orderedIds.isEmpty()) {
            return List.of();
        }
        Map<Long, Movie> byId = movieRepository.findByIdIn(orderedIds).stream()
                .collect(Collectors.toMap(Movie::getId, Function.identity()));
        List<MovieResponse> result = new ArrayList<>(orderedIds.size());
        for (Long id : orderedIds) {
            Movie movie = byId.get(id);
            if (movie != null) {
                result.add(MovieMapper.toResponse(movie));
            }
        }
        return result;
    }

    /** Phim đang chiếu theo id, không có thì ném MOVIE_NOT_FOUND. */
    public Movie getShowingMovie(Long id) {
        return movieRepository.findShowingById(id, LocalDate.now(clock), AppConstants.STATUS_ACTIVE)
                .orElseThrow(() -> new BusinessException(ErrorCode.MOVIE_NOT_FOUND));
    }

    /** Phim theo id, không xét ngày chiếu (dùng khi đã có suất chiếu hợp lệ). */
    public MovieResponse getMovie(Long id) {
        return movieRepository.findById(id)
                .map(MovieMapper::toResponse)
                .orElseThrow(() -> new BusinessException(ErrorCode.MOVIE_NOT_FOUND));
    }

    public PageResponse<MovieResponse> getNowShowingMovies(int page, int size, Long genreId, String keyword) {
        Page<Movie> movies = movieRepository.findShowing(LocalDate.now(clock), AppConstants.STATUS_ACTIVE,
                genreId, keywordPattern(keyword), moviePageRequest(page, size, Sort.Direction.DESC));
        return PageResponse.from(movies.map(MovieMapper::toResponse));
    }

    public PageResponse<MovieResponse> getComingSoonMovies(int page, int size, Long genreId, String keyword) {
        Page<Movie> movies = movieRepository.findComingSoon(LocalDate.now(clock), AppConstants.STATUS_ACTIVE,
                genreId, keywordPattern(keyword), moviePageRequest(page, size, Sort.Direction.ASC));
        return PageResponse.from(movies.map(MovieMapper::toResponse));
    }

    public PageResponse<MovieResponse> searchMovies(String keyword, int page, int size, Long genreId) {
        String pattern = keywordPattern(keyword);
        if (pattern == null) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST, "Vui lòng nhập từ khóa tìm phim");
        }
        Page<Movie> movies = movieRepository.searchVisible(LocalDate.now(clock), AppConstants.STATUS_ACTIVE,
                genreId, pattern, moviePageRequest(page, size, Sort.Direction.DESC));
        return PageResponse.from(movies.map(MovieMapper::toResponse));
    }

    private String keywordPattern(String keyword) {
        if (keyword == null || keyword.isBlank()) {
            return null;
        }
        // Tìm chuỗi con; %, _ và ! trong từ khóa được xem là ký tự thông thường.
        String normalized = keyword.strip().toLowerCase(Locale.ROOT)
                .replace("!", "!!").replace("%", "!%").replace("_", "!_");
        return "%" + normalized + "%";
    }

    public List<MovieRepository.GenreOption> getGenres() {
        return movieRepository.findGenreOptions();
    }

    private Pageable moviePageRequest(int page, int size, Sort.Direction direction) {
        if (page < 0) {
            throw new BusinessException(ErrorCode.INVALID_REQUEST);
        }
        int pageSize = size < 1 ? 10 : Math.min(size, 100);
        return PageRequest.of(page, pageSize, Sort.by(direction, "releaseDate").and(Sort.by("id")));
    }

    /**
     * Lấy danh sách phim theo từ khóa, thể loại và trạng thái, có hỗ trợ phân trang.
     */
    public PageResponse<MovieAdminResponse> getMovies(
            String keyword, Long theLoaiId, String status, Pageable pageable) {
        LocalDate today = LocalDate.now(clock);

        Specification<Movie> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();

            if (keyword != null && !keyword.isBlank()) {
                predicates.add(cb.like(
                        cb.lower(root.get("title")),
                        "%" + keyword.trim().toLowerCase(Locale.ROOT) + "%"));
            }

            if (theLoaiId != null) {
                predicates.add(cb.equal(root.join("genres").get("id"), theLoaiId));
            }

            if (status != null && !status.isBlank()) {
                // Trạng thái chiếu được xác định từ trạng thái lưu và khoảng ngày chiếu của phim.
                switch (status.trim().toUpperCase(Locale.ROOT)) {
                    case "DANG_CHIEU" -> predicates.add(cb.and(
                            cb.equal(root.get("status"), AppConstants.STATUS_ACTIVE),
                            cb.lessThanOrEqualTo(root.get("releaseDate"), today),
                            cb.greaterThanOrEqualTo(root.get("endDate"), today)
                    ));
                    case "SAP_CHIEU" -> predicates.add(cb.and(
                            cb.equal(root.get("status"), AppConstants.STATUS_ACTIVE),
                            cb.greaterThan(root.get("releaseDate"), today)
                    ));
                    case "NGUNG_CHIEU" -> predicates.add(cb.or(
                            cb.equal(root.get("status"), RecordStatus.DELETED.getCode()),
                            cb.lessThan(root.get("endDate"), today)
                    ));
                    default -> {
                    }
                }
            }

            if (query != null) {
                // Một phim có thể thuộc nhiều thể loại, nên cần loại kết quả trùng.
                query.distinct(true);
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<Movie> moviePage = movieRepository.findAll(spec, pageable);
        return PageResponse.from(moviePage.map(this::mapToAdminResponse));
    }

    /** Lấy danh sách phòng chiếu đang hoạt động cho dropdown chọn phòng của Admin. */
    public List<RoomOptionResponse> getActiveRoomOptions() {
        return roomRepository.findAllActiveWithCinema(AppConstants.STATUS_ACTIVE).stream()
                .map(room -> RoomOptionResponse.builder()
                        .id(room.getId())
                        .tenPhong(room.getName())
                        .rapId(room.getCinema() != null ? room.getCinema().getId() : null)
                        .tenRap(room.getCinema() != null ? room.getCinema().getName() : "")
                        .thanhPho(room.getCinema() != null ? room.getCinema().getCity() : "")
                        .build())
                .toList();
    }

    /** Lấy các suất chiếu đã có của một phòng trong khoảng ngày để Admin xem khung giờ bận. */
    public List<RoomShowtimeSlotResponse> getRoomShowtimes(Long roomId, LocalDate fromDate, LocalDate toDate) {
        requireActiveRoom(roomId);
        LocalDate startDay = fromDate != null ? fromDate : LocalDate.now(clock);
        LocalDate endDay = (toDate != null && !toDate.isBefore(startDay)) ? toDate : startDay.plusDays(7);

        List<Showtime> showtimes = showtimeRepository.findActiveByRoomAndRange(
                roomId,
                startDay.atStartOfDay(),
                endDay.plusDays(1).atStartOfDay(),
                AppConstants.STATUS_ACTIVE);
        if (showtimes.isEmpty()) {
            return List.of();
        }

        List<Long> movieIds = showtimes.stream().map(Showtime::getMovieId).distinct().toList();
        Map<Long, String> titleByMovieId = movieRepository.findAllById(movieIds).stream()
                .collect(Collectors.toMap(Movie::getId, Movie::getTitle));

        return showtimes.stream()
                .map(s -> RoomShowtimeSlotResponse.builder()
                        .id(s.getId())
                        .phimId(s.getMovieId())
                        .tenPhim(titleByMovieId.getOrDefault(s.getMovieId(), "Phim #" + s.getMovieId()))
                        .batDau(s.getStartTime())
                        .ketThuc(s.getEndTime())
                        .build())
                .toList();
    }

    /** Lấy chi tiết phim cho Admin để hiển thị hoặc đổ dữ liệu vào form chỉnh sửa. */
    public MovieAdminDetailResponse getMovieAdminDetail(Long id) {
        Movie movie = movieRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.MOVIE_NOT_FOUND, "Không tìm thấy phim với ID: " + id));
        return mapToAdminDetailResponse(movie);
    }

    /** Thêm phim mới vào hệ thống (trạng thái mặc định: 1 - Hoạt động). */
    @Transactional
    public MovieAdminDetailResponse createMovie(MovieCreateRequest request) {
        return createMovie(request, null);
    }

    /** Thêm phim mới kèm upload ảnh poster lên Cloudinary và tạo suất chiếu cho 1 hoặc nhiều phòng (kiểm tra trùng lịch). */
    @Transactional
    public MovieAdminDetailResponse createMovie(MovieCreateRequest request, MultipartFile posterFile) {
        validateScheduleDates(request.getNgayKhoiChieu(), request.getNgayKetThuc());
        Set<Genre> genres = resolveGenres(request.getTheLoaiIds());

        Map<Long, List<String>> requestedByRoom = resolveRequestedRoomSchedules(
                request.getPhongChieuId(), request.getLichChieu(), request.getLichChieuTheoPhong());

        int totalSlotMinutes = request.getThoiLuong() + AppConstants.CLEANING_BUFFER_MINUTES;
        Map<Room, List<LocalDateTime>> validatedSchedules = new LinkedHashMap<>();
        for (Map.Entry<Long, List<String>> entry : requestedByRoom.entrySet()) {
            Room room = requireActiveRoom(entry.getKey());
            List<LocalDateTime> startTimes = parseShowtimeStarts(
                    entry.getValue(), request.getNgayKhoiChieu(), request.getNgayKetThuc());
            validateNoShowtimeOverlap(room, startTimes, totalSlotMinutes);
            validatedSchedules.put(room, startTimes);
        }

        PosterUploadResult uploadedPoster = null;
        String resolvedPosterUrl;
        if (posterFile != null && !posterFile.isEmpty()) {
            byte[] posterBytes = moviePosterValidator.readAndValidate(posterFile);
            uploadedPoster = posterStorageService.uploadMoviePoster(posterBytes, posterFile.getOriginalFilename());
            resolvedPosterUrl = uploadedPoster.url();
        } else if (StringUtils.hasText(request.getPosterUrl())) {
            resolvedPosterUrl = request.getPosterUrl().trim();
        } else {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Vui lòng chọn tệp ảnh poster hoặc nhập đường dẫn poster");
        }

        try {
            Movie movie = new Movie();
            applyPayload(movie, request, genres, resolvedPosterUrl);
            movie.setStatus(RecordStatus.ACTIVE.getCode());

            Movie savedMovie = movieRepository.save(movie);

            List<Showtime> showtimesToSave = new ArrayList<>();
            for (Map.Entry<Room, List<LocalDateTime>> entry : validatedSchedules.entrySet()) {
                Room room = entry.getKey();
                for (LocalDateTime start : entry.getValue()) {
                    showtimesToSave.add(buildShowtime(savedMovie.getId(), room, start, totalSlotMinutes));
                }
            }
            showtimeRepository.saveAll(showtimesToSave);

            return mapToAdminDetailResponse(savedMovie);
        } catch (RuntimeException ex) {
            if (uploadedPoster != null) {
                posterStorageService.deletePosterQuietly(uploadedPoster.publicId());
            }
            throw ex;
        }
    }

    private Map<Long, List<String>> resolveRequestedRoomSchedules(
            Long singleRoomId, List<String> singleTimes, List<RoomScheduleItem> multiSchedules) {
        Map<Long, List<String>> byRoom = new LinkedHashMap<>();
        if (multiSchedules != null && !multiSchedules.isEmpty()) {
            for (RoomScheduleItem item : multiSchedules) {
                if (item == null || item.getPhongChieuId() == null) {
                    throw new BusinessException(
                            ErrorCode.VALIDATION_ERROR, "phongChieuId", "Vui lòng chọn phòng chiếu");
                }
                List<String> times = item.getLichChieu() != null
                        ? item.getLichChieu().stream().filter(StringUtils::hasText).toList()
                        : List.of();
                if (times.isEmpty()) {
                    throw new BusinessException(
                            ErrorCode.VALIDATION_ERROR, "lichChieu", "Vui lòng thêm ít nhất một giờ chiếu cho phòng đã chọn");
                }
                byRoom.computeIfAbsent(item.getPhongChieuId(), k -> new ArrayList<>()).addAll(times);
            }
            return byRoom;
        }

        boolean hasRoom = singleRoomId != null;
        boolean hasTimes = singleTimes != null && singleTimes.stream().anyMatch(StringUtils::hasText);
        if (!hasRoom && !hasTimes) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "lichChieu",
                    "Vui lòng chọn phòng chiếu và thêm ít nhất một giờ chiếu");
        }
        if (!hasRoom) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "phongChieuId", "Vui lòng chọn phòng chiếu");
        }
        if (!hasTimes) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR, "lichChieu", "Vui lòng thêm ít nhất một giờ chiếu");
        }
        byRoom.put(singleRoomId, singleTimes.stream().filter(StringUtils::hasText).toList());
        return byRoom;
    }

    /** Cập nhật thông tin phim theo ID (JSON). */
    @Transactional
    public MovieAdminDetailResponse updateMovie(Long id, MovieUpdateRequest request) {
        return updateMovie(id, request, null);
    }

    /** Cập nhật thông tin phim theo ID (hỗ trợ đổi poster qua Cloudinary và cập nhật lịch chiếu có kiểm tra trùng phòng). */
    @Transactional
    public MovieAdminDetailResponse updateMovie(Long id, MovieUpdateRequest request, MultipartFile posterFile) {
        Movie movie = movieRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.MOVIE_NOT_FOUND, "Không tìm thấy phim với ID: " + id));

        validateScheduleDates(request.getNgayKhoiChieu(), request.getNgayKetThuc());
        Set<Genre> genres = resolveGenres(request.getTheLoaiIds());
        if (request.getTrangThai() != null) {
            validateRecordStatus(request.getTrangThai());
        }

        boolean hasMultiSchedule = request.getLichChieuTheoPhong() != null && !request.getLichChieuTheoPhong().isEmpty();
        boolean hasSingleRoom = request.getPhongChieuId() != null;
        boolean hasSingleSchedule = request.getLichChieu() != null
                && request.getLichChieu().stream().anyMatch(StringUtils::hasText);
        if (!hasMultiSchedule && hasSingleRoom != hasSingleSchedule) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    hasSingleRoom ? "lichChieu" : "phongChieuId",
                    "Vui lòng chọn đầy đủ cả phòng chiếu và lịch chiếu khi cập nhật suất chiếu");
        }

        boolean shouldUpdateSchedules = hasMultiSchedule || hasSingleRoom;
        Map<Room, List<LocalDateTime>> validatedSchedules = new LinkedHashMap<>();
        int totalSlotMinutes = request.getThoiLuong() + AppConstants.CLEANING_BUFFER_MINUTES;
        if (shouldUpdateSchedules) {
            Map<Long, List<String>> requestedByRoom = resolveRequestedRoomSchedules(
                    request.getPhongChieuId(), request.getLichChieu(), request.getLichChieuTheoPhong());

            // Ngừng chiếu (xóa mềm) các suất cũ chưa có vé/ghế giữ của phim trước khi kiểm tra trùng phòng.
            List<Showtime> existingActive = showtimeRepository
                    .findByMovieIdAndStatusOrderByStartTimeAsc(movie.getId(), AppConstants.STATUS_ACTIVE);
            if (!existingActive.isEmpty()) {
                Set<Long> referencedIds = Set.copyOf(
                        showtimeRepository.findReferencedShowtimeIdsByMovieId(movie.getId()));
                List<Showtime> replaceable = existingActive.stream()
                        .filter(s -> !referencedIds.contains(s.getId()))
                        .toList();
                if (!replaceable.isEmpty()) {
                    replaceable.forEach(s -> s.setStatus(RecordStatus.DELETED.getCode()));
                    showtimeRepository.saveAll(replaceable);
                    showtimeRepository.flush();
                }
            }

            for (Map.Entry<Long, List<String>> entry : requestedByRoom.entrySet()) {
                Room room = requireActiveRoom(entry.getKey());
                List<LocalDateTime> starts = parseShowtimeStarts(
                        entry.getValue(), request.getNgayKhoiChieu(), request.getNgayKetThuc());
                validateNoShowtimeOverlap(room, starts, totalSlotMinutes);
                validatedSchedules.put(room, starts);
            }
        }

        PosterUploadResult uploadedPoster = null;
        String resolvedPosterUrl;
        if (posterFile != null && !posterFile.isEmpty()) {
            byte[] posterBytes = moviePosterValidator.readAndValidate(posterFile);
            uploadedPoster = posterStorageService.uploadMoviePoster(posterBytes, posterFile.getOriginalFilename());
            resolvedPosterUrl = uploadedPoster.url();
        } else if (StringUtils.hasText(request.getPosterUrl())) {
            resolvedPosterUrl = request.getPosterUrl().trim();
        } else {
            resolvedPosterUrl = movie.getPosterUrl();
        }

        try {
            applyPayload(movie, request, genres, resolvedPosterUrl);
            if (request.getTrangThai() != null) {
                movie.setStatus(request.getTrangThai());
            }

            Movie saved = movieRepository.save(movie);

            if (shouldUpdateSchedules) {
                List<Showtime> showtimesToSave = new ArrayList<>();
                for (Map.Entry<Room, List<LocalDateTime>> entry : validatedSchedules.entrySet()) {
                    Room room = entry.getKey();
                    for (LocalDateTime start : entry.getValue()) {
                        showtimesToSave.add(buildShowtime(saved.getId(), room, start, totalSlotMinutes));
                    }
                }
                showtimeRepository.saveAll(showtimesToSave);
            }

            return mapToAdminDetailResponse(saved);
        } catch (RuntimeException ex) {
            if (uploadedPoster != null) {
                posterStorageService.deletePosterQuietly(uploadedPoster.publicId());
            }
            throw ex;
        }
    }

    /** Ngừng chiếu phim bằng cách cập nhật trạng thái, không xóa bản ghi khỏi cơ sở dữ liệu. */
    @Transactional
    public void deleteMovie(Long id) {
        Movie movie = movieRepository.findById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.MOVIE_NOT_FOUND, "Không tìm thấy phim với ID: " + id));
        movie.setStatus(RecordStatus.DELETED.getCode());
        movieRepository.save(movie);
    }

    private Room requireActiveRoom(Long roomId) {
        Room room = roomRepository.findById(roomId)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.ROOM_NOT_FOUND,
                        "Không tìm thấy phòng chiếu với ID: " + roomId));
        if (!Integer.valueOf(AppConstants.STATUS_ACTIVE).equals(room.getStatus())) {
            throw new BusinessException(ErrorCode.ROOM_INACTIVE);
        }
        return room;
    }

    private Showtime buildShowtime(Long movieId, Room room, LocalDateTime start, int totalSlotMinutes) {
        Showtime showtime = new Showtime();
        showtime.setMovieId(movieId);
        showtime.setRoom(room);
        showtime.setStartTime(start);
        showtime.setEndTime(start.plusMinutes(totalSlotMinutes));
        showtime.setStatus(AppConstants.STATUS_ACTIVE);
        return showtime;
    }

    private void validateScheduleDates(LocalDate releaseDate, LocalDate endDate) {
        if (endDate.isBefore(releaseDate)) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST, "Ngày kết thúc phải lớn hơn hoặc bằng ngày khởi chiếu");
        }
    }

    private void validateRecordStatus(Integer status) {
        if (status != RecordStatus.ACTIVE.getCode() && status != RecordStatus.DELETED.getCode()) {
            throw new BusinessException(
                    ErrorCode.INVALID_REQUEST, "Trạng thái phim không hợp lệ (chỉ chấp nhận 1 hoặc 2)");
        }
    }

    private Set<Genre> resolveGenres(List<Long> genreIds) {
        List<Long> distinctIds = genreIds.stream().distinct().toList();
        List<Genre> found = genreRepository.findAllById(distinctIds);
        if (found.size() != distinctIds.size()) {
            throw new BusinessException(ErrorCode.GENRE_NOT_FOUND);
        }
        Map<Long, Genre> byId = found.stream()
                .collect(Collectors.toMap(Genre::getId, Function.identity()));
        Set<Genre> ordered = new LinkedHashSet<>();
        for (Long genreId : distinctIds) {
            ordered.add(byId.get(genreId));
        }
        return ordered;
    }

    private List<LocalDateTime> parseShowtimeStarts(
            List<String> rawShowtimes, LocalDate releaseDate, LocalDate endDate) {
        List<LocalDateTime> starts = new ArrayList<>();
        for (String raw : rawShowtimes) {
            if (!StringUtils.hasText(raw)) {
                continue;
            }
            String trimmed = raw.trim();
            LocalTime parsedTime = tryParseLocalTime(trimmed);
            if (parsedTime != null) {
                for (LocalDate date = releaseDate; !date.isAfter(endDate); date = date.plusDays(1)) {
                    starts.add(LocalDateTime.of(date, parsedTime));
                }
                continue;
            }
            LocalDateTime parsedDateTime = tryParseLocalDateTime(trimmed);
            if (parsedDateTime != null) {
                LocalDate showDate = parsedDateTime.toLocalDate();
                if (showDate.isBefore(releaseDate) || showDate.isAfter(endDate)) {
                    throw new BusinessException(
                            ErrorCode.INVALID_REQUEST,
                            "Giờ chiếu " + trimmed + " phải nằm trong khoảng từ ngày khởi chiếu đến ngày kết thúc");
                }
                starts.add(parsedDateTime);
                continue;
            }
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "lichChieu",
                    "Định dạng giờ chiếu không hợp lệ: '" + trimmed + "' (hỗ trợ HH:mm hoặc yyyy-MM-ddTHH:mm)");
        }
        if (starts.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "lichChieu",
                    "Vui lòng thêm ít nhất một giờ chiếu hợp lệ");
        }
        starts.sort(Comparator.naturalOrder());
        return starts;
    }

    private LocalTime tryParseLocalTime(String value) {
        try {
            return LocalTime.parse(value, DateTimeFormatter.ISO_LOCAL_TIME);
        } catch (DateTimeParseException ex) {
            try {
                return LocalTime.parse(value, DateTimeFormatter.ofPattern("H:mm"));
            } catch (DateTimeParseException ignored) {
                return null;
            }
        }
    }

    private LocalDateTime tryParseLocalDateTime(String value) {
        try {
            return LocalDateTime.parse(value, DateTimeFormatter.ISO_LOCAL_DATE_TIME);
        } catch (DateTimeParseException ex) {
            return null;
        }
    }

    private void validateNoShowtimeOverlap(Room room, List<LocalDateTime> sortedStarts, int totalSlotMinutes) {
        // Kiểm tra trùng lặp giữa các khung giờ trong cùng request.
        LocalDateTime previousStart = null;
        LocalDateTime previousEnd = null;
        for (LocalDateTime start : sortedStarts) {
            LocalDateTime end = start.plusMinutes(totalSlotMinutes);
            if (previousEnd != null && start.isBefore(previousEnd)) {
                throw new BusinessException(
                        ErrorCode.SHOWTIME_CONFLICT,
                        String.format(
                                "Các giờ chiếu bị trùng nhau trong phòng %s: %s–%s và %s–%s ngày %s",
                                room.getName(),
                                previousStart.format(TIME_DISPLAY_FORMATTER),
                                previousEnd.format(TIME_DISPLAY_FORMATTER),
                                start.format(TIME_DISPLAY_FORMATTER),
                                end.format(TIME_DISPLAY_FORMATTER),
                                start.format(DATE_DISPLAY_FORMATTER)));
            }
            previousStart = start;
            previousEnd = end;
        }

        // Kiểm tra trùng với các suất chiếu đang hoạt động đã có trong phòng đó.
        for (LocalDateTime start : sortedStarts) {
            LocalDateTime end = start.plusMinutes(totalSlotMinutes);
            List<Showtime> conflicts = showtimeRepository.findOverlappingShowtimes(
                    room.getId(), start, end, AppConstants.STATUS_ACTIVE);
            if (!conflicts.isEmpty()) {
                Showtime conflict = conflicts.get(0);
                throw new BusinessException(
                        ErrorCode.SHOWTIME_CONFLICT,
                        String.format(
                                "Phòng %s đã có suất chiếu từ %s đến %s ngày %s",
                                room.getName(),
                                conflict.getStartTime().format(TIME_DISPLAY_FORMATTER),
                                conflict.getEndTime().format(TIME_DISPLAY_FORMATTER),
                                conflict.getStartTime().format(DATE_DISPLAY_FORMATTER)));
            }
        }
    }

    private void applyPayload(Movie movie, MovieAdminPayload payload, Set<Genre> genres, String posterUrl) {
        movie.setTitle(payload.getTenPhim().trim());
        movie.setReleaseDate(payload.getNgayKhoiChieu());
        movie.setEndDate(payload.getNgayKetThuc());
        movie.setActors(payload.getDienVien().trim());
        movie.setProductionCompany(payload.getHangSanXuat().trim());
        movie.setDirector(payload.getDaoDien().trim());
        movie.setDuration(payload.getThoiLuong());
        movie.setFormat(payload.getPhienBan());
        movie.setAgeRating(payload.getNhanTuoi() != null
                ? payload.getNhanTuoi()
                : (movie.getAgeRating() != null ? movie.getAgeRating() : AgeRating.P));
        movie.setTrailerUrl(payload.getTrailerUrl().trim());
        movie.setPosterUrl(posterUrl);
        movie.setDescription(payload.getNoiDung().trim());
        movie.setGenres(genres);
    }

    private String resolveDisplayStatus(Movie movie) {
        LocalDate today = LocalDate.now(clock);
        if (movie.getStatus() == RecordStatus.DELETED.getCode() || today.isAfter(movie.getEndDate())) {
            return "NGUNG_CHIEU";
        }
        if (today.isBefore(movie.getReleaseDate())) {
            return "SAP_CHIEU";
        }
        return "DANG_CHIEU";
    }

    /** Chuyển entity sang response Admin và xác định trạng thái hiển thị theo lịch chiếu. */
    private MovieAdminResponse mapToAdminResponse(Movie movie) {
        long tongSuatChieu = movieRepository.countShowtimesByMovieId(movie.getId());
        List<String> theLoaiNames = movie.getGenres() != null
                ? movie.getGenres().stream().map(Genre::getName).toList()
                : List.of();

        return MovieAdminResponse.builder()
                .id(movie.getId())
                .tenPhim(movie.getTitle())
                .posterUrl(movie.getPosterUrl())
                .theLoai(theLoaiNames)
                .thoiLuong(movie.getDuration())
                .nhanTuoi(movie.getAgeRating().name())
                .ngayKhoiChieu(movie.getReleaseDate())
                .ngayKetThuc(movie.getEndDate())
                .dinhDang(movie.getFormat())
                .tongSuatChieu(tongSuatChieu)
                .trangThaiHienThi(resolveDisplayStatus(movie))
                .trangThai(movie.getStatus())
                .build();
    }

    private MovieAdminDetailResponse mapToAdminDetailResponse(Movie movie) {
        List<Showtime> activeShowtimes = showtimeRepository
                .findByMovieIdAndStatusOrderByStartTimeAsc(movie.getId(), AppConstants.STATUS_ACTIVE);
        Long phongChieuId = activeShowtimes.isEmpty() ? null : activeShowtimes.get(0).getRoom().getId();
        List<LocalDateTime> lichChieu = activeShowtimes.stream()
                .map(Showtime::getStartTime)
                .toList();
        Map<Long, List<LocalDateTime>> groupedByRoom = new LinkedHashMap<>();
        for (Showtime showtime : activeShowtimes) {
            groupedByRoom.computeIfAbsent(showtime.getRoom().getId(), k -> new ArrayList<>())
                    .add(showtime.getStartTime());
        }
        List<MovieAdminDetailResponse.RoomScheduleResponse> lichChieuTheoPhong = groupedByRoom.entrySet().stream()
                .map(entry -> MovieAdminDetailResponse.RoomScheduleResponse.builder()
                        .phongChieuId(entry.getKey())
                        .lichChieu(entry.getValue())
                        .build())
                .toList();

        List<Long> theLoaiIds = movie.getGenres() != null
                ? movie.getGenres().stream().map(Genre::getId).toList()
                : List.of();
        List<String> theLoaiNames = movie.getGenres() != null
                ? movie.getGenres().stream().map(Genre::getName).toList()
                : List.of();

        return MovieAdminDetailResponse.builder()
                .id(movie.getId())
                .tenPhim(movie.getTitle())
                .posterUrl(movie.getPosterUrl())
                .trailerUrl(movie.getTrailerUrl())
                .daoDien(movie.getDirector())
                .dienVien(movie.getActors())
                .hangSanXuat(movie.getProductionCompany())
                .noiDung(movie.getDescription())
                .theLoaiIds(theLoaiIds)
                .theLoai(theLoaiNames)
                .thoiLuong(movie.getDuration())
                .nhanTuoi(movie.getAgeRating().name())
                .ngayKhoiChieu(movie.getReleaseDate())
                .ngayKetThuc(movie.getEndDate())
                .dinhDang("2D")
                .phongChieuId(phongChieuId)
                .lichChieu(lichChieu)
                .lichChieuTheoPhong(lichChieuTheoPhong)
                .tongSuatChieu((long) activeShowtimes.size())
                .trangThaiHienThi(resolveDisplayStatus(movie))
                .trangThai(movie.getStatus())
                .build();
    }
}
