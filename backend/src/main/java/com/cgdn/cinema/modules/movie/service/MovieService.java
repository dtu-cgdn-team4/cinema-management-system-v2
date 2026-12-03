package com.cgdn.cinema.modules.movie.service;

import java.time.Clock;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.RecordStatus;
import com.cgdn.cinema.common.response.PageResponse;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.modules.movie.dto.request.MovieAdminPayload;
import com.cgdn.cinema.modules.movie.dto.request.MovieCreateRequest;
import com.cgdn.cinema.modules.movie.dto.request.MovieUpdateRequest;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminDetailResponse;
import com.cgdn.cinema.modules.movie.dto.response.MovieAdminResponse;
import com.cgdn.cinema.modules.movie.dto.response.MovieResponse;
import com.cgdn.cinema.modules.movie.entity.Genre;
import com.cgdn.cinema.modules.movie.entity.Movie;
import com.cgdn.cinema.modules.movie.mapper.MovieMapper;
import com.cgdn.cinema.modules.movie.repository.GenreRepository;
import com.cgdn.cinema.modules.movie.repository.MovieRepository;
import jakarta.persistence.criteria.Predicate;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class MovieService {

    private final MovieRepository movieRepository;
    private final GenreRepository genreRepository;
    private final Clock clock;

    /** Phim đang chiếu: hôm nay nằm trong [ngày khởi chiếu, ngày kết thúc] (Q&A #38). */
    public List<MovieResponse> getShowingMovies() {
        return movieRepository.findShowing(LocalDate.now(clock), AppConstants.STATUS_ACTIVE).stream()
                .map(MovieMapper::toResponse)
                .toList();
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
        validateScheduleDates(request.getNgayKhoiChieu(), request.getNgayKetThuc());
        Set<Genre> genres = resolveGenres(request.getTheLoaiIds());

        Movie movie = new Movie();
        applyPayload(movie, request, genres);
        movie.setStatus(RecordStatus.ACTIVE.getCode());

        Movie saved = movieRepository.save(movie);
        return mapToAdminDetailResponse(saved);
    }

    /** Cập nhật thông tin phim theo ID. */
    @Transactional
    public MovieAdminDetailResponse updateMovie(Long id, MovieUpdateRequest request) {
        Movie movie = movieRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(
                        ErrorCode.MOVIE_NOT_FOUND, "Không tìm thấy phim với ID: " + id));

        validateScheduleDates(request.getNgayKhoiChieu(), request.getNgayKetThuc());
        Set<Genre> genres = resolveGenres(request.getTheLoaiIds());

        applyPayload(movie, request, genres);
        if (request.getTrangThai() != null) {
            validateRecordStatus(request.getTrangThai());
            movie.setStatus(request.getTrangThai());
        }

        Movie saved = movieRepository.save(movie);
        return mapToAdminDetailResponse(saved);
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

    private void applyPayload(Movie movie, MovieAdminPayload payload, Set<Genre> genres) {
        movie.setTitle(payload.getTenPhim().trim());
        movie.setReleaseDate(payload.getNgayKhoiChieu());
        movie.setEndDate(payload.getNgayKetThuc());
        movie.setActors(payload.getDienVien().trim());
        movie.setProductionCompany(payload.getHangSanXuat().trim());
        movie.setDirector(payload.getDaoDien().trim());
        movie.setDuration(payload.getThoiLuong());
        movie.setAgeRating(payload.getNhanTuoi());
        movie.setTrailerUrl(payload.getTrailerUrl().trim());
        movie.setPosterUrl(payload.getPosterUrl().trim());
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
                .dinhDang("2D")
                .tongSuatChieu(tongSuatChieu)
                .trangThaiHienThi(resolveDisplayStatus(movie))
                .trangThai(movie.getStatus())
                .build();
    }

    private MovieAdminDetailResponse mapToAdminDetailResponse(Movie movie) {
        long tongSuatChieu = movieRepository.countShowtimesByMovieId(movie.getId());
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
                .tongSuatChieu(tongSuatChieu)
                .trangThaiHienThi(resolveDisplayStatus(movie))
                .trangThai(movie.getStatus())
                .build();
    }
}
