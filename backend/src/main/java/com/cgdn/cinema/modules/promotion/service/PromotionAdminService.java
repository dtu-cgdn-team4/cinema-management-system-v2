package com.cgdn.cinema.modules.promotion.service;

import java.time.Clock;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import com.cgdn.cinema.common.constants.AppConstants;
import com.cgdn.cinema.common.enums.DiscountType;
import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cgdn.cinema.infrastructure.storage.MoviePosterValidator;
import com.cgdn.cinema.infrastructure.storage.PosterStorageService;
import com.cgdn.cinema.infrastructure.storage.PosterUploadResult;
import com.cgdn.cinema.modules.promotion.dto.request.PromotionAdminRequest;
import com.cgdn.cinema.modules.promotion.dto.response.PromotionAdminPageResponse;
import com.cgdn.cinema.modules.promotion.dto.response.PromotionAdminResponse;
import com.cgdn.cinema.modules.promotion.entity.Promotion;
import com.cgdn.cinema.modules.promotion.repository.PromotionRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

/**
 * Nghiệp vụ quản lý chương trình khuyến mãi và mã giảm giá dành cho Admin (Task 6.15).
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class PromotionAdminService {

    public static final int STATUS_ACTIVE = AppConstants.STATUS_ACTIVE;
    public static final int STATUS_INACTIVE = 2;

    public static final String DISPLAY_ONGOING = "DANG_DIEN_RA";
    public static final String DISPLAY_UPCOMING = "SAP_DIEN_RA";
    public static final String DISPLAY_ENDED = "DA_KET_THUC";
    public static final String DISPLAY_STOPPED = "DA_NGUNG";

    private static final Pattern CODE_PATTERN = Pattern.compile("^[A-Z0-9_-]{3,50}$");

    private final PromotionRepository promotionRepository;
    private final PosterStorageService posterStorageService;
    private final MoviePosterValidator imageValidator;
    private final Clock clock;

    /** Lấy danh sách khuyến mãi có tìm kiếm, lọc và thống kê số lượng theo từng tab trạng thái. */
    public PromotionAdminPageResponse getPromotions(
            String keyword,
            String status,
            String discountType,
            Boolean autoApplied,
            int page,
            int size) {
        LocalDateTime now = LocalDateTime.now(clock);
        List<Promotion> all = promotionRepository.findAllForAdmin();
        Map<Long, Long> usageMap = loadUsageMap();

        String normalizedKeyword = keyword == null ? "" : keyword.trim().toLowerCase(Locale.ROOT);
        String normalizedStatus = status == null || status.isBlank() ? "ALL" : status.trim().toUpperCase(Locale.ROOT);
        String normalizedDiscountType = discountType == null || discountType.isBlank()
                ? "ALL"
                : discountType.trim().toUpperCase(Locale.ROOT);

        // Tính tổng theo từng tab trạng thái dựa trên tập dữ liệu đã lọc theo từ khóa / loại giảm / hình thức
        List<PromotionAdminResponse> matchedBase = all.stream()
                .filter(p -> matchesKeyword(p, normalizedKeyword))
                .filter(p -> matchesDiscountType(p, normalizedDiscountType))
                .filter(p -> autoApplied == null || Boolean.TRUE.equals(p.getAutoApplied()) == autoApplied)
                .map(p -> toAdminResponse(p, now, usageMap.getOrDefault(p.getId(), 0L)))
                .toList();

        Map<String, Long> summaryCounts = new LinkedHashMap<>();
        summaryCounts.put("ALL", (long) matchedBase.size());
        summaryCounts.put(DISPLAY_ONGOING, matchedBase.stream().filter(p -> DISPLAY_ONGOING.equals(p.displayStatus())).count());
        summaryCounts.put(DISPLAY_UPCOMING, matchedBase.stream().filter(p -> DISPLAY_UPCOMING.equals(p.displayStatus())).count());
        summaryCounts.put(DISPLAY_ENDED, matchedBase.stream().filter(p -> DISPLAY_ENDED.equals(p.displayStatus())).count());
        summaryCounts.put(DISPLAY_STOPPED, matchedBase.stream().filter(p -> DISPLAY_STOPPED.equals(p.displayStatus())).count());

        List<PromotionAdminResponse> filtered = "ALL".equals(normalizedStatus)
                ? matchedBase
                : matchedBase.stream().filter(p -> normalizedStatus.equals(p.displayStatus())).toList();

        int safeSize = Math.max(1, Math.min(size, 100));
        int totalElements = filtered.size();
        int totalPages = totalElements == 0 ? 1 : (int) Math.ceil((double) totalElements / safeSize);
        int safePage = Math.max(0, Math.min(page, totalPages - 1));
        int fromIndex = Math.min(safePage * safeSize, totalElements);
        int toIndex = Math.min(fromIndex + safeSize, totalElements);

        return new PromotionAdminPageResponse(
                filtered.subList(fromIndex, toIndex),
                safePage,
                safeSize,
                totalElements,
                totalPages,
                summaryCounts);
    }

    /** Xem chi tiết một khuyến mãi dành cho Admin. */
    public PromotionAdminResponse getPromotionDetail(Long id) {
        Promotion promotion = promotionRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_FOUND));
        long usageCount = promotionRepository.countUsageByPromotionId(id);
        return toAdminResponse(promotion, LocalDateTime.now(clock), usageCount);
    }

    /** Tạo mới chương trình khuyến mãi / mã giảm giá (hỗ trợ upload ảnh lên Cloudinary). */
    @Transactional
    public PromotionAdminResponse createPromotion(PromotionAdminRequest request, MultipartFile imageFile) {
        boolean isAuto = Boolean.TRUE.equals(request.getAutoApplied());
        String normalizedCode = validateAndNormalizeCode(request.getCode(), isAuto);
        validateBusinessRules(request);

        if (normalizedCode != null && promotionRepository.existsByCodeIgnoreCase(normalizedCode)) {
            throw new BusinessException(ErrorCode.PROMOTION_CODE_EXISTS,
                    "Mã khuyến mãi '" + normalizedCode + "' đã tồn tại.");
        }

        String uploadedPublicId = null;
        String finalImageUrl = resolveImageUrl(request.getImageUrl(), imageFile, true);
        if (imageFile != null && !imageFile.isEmpty()) {
            PosterUploadResult upload = uploadBanner(imageFile);
            finalImageUrl = upload.url();
            uploadedPublicId = upload.publicId();
        }

        try {
            Promotion promotion = new Promotion();
            applyRequest(promotion, request, normalizedCode, finalImageUrl, isAuto);
            promotion.setStatus(normalizeStatus(request.getStatus()));
            Promotion saved = promotionRepository.save(promotion);
            return toAdminResponse(saved, LocalDateTime.now(clock), 0L);
        } catch (RuntimeException ex) {
            if (uploadedPublicId != null) {
                posterStorageService.deletePosterQuietly(uploadedPublicId);
            }
            throw ex;
        }
    }

    /** Cập nhật chương trình khuyến mãi / mã giảm giá. */
    @Transactional
    public PromotionAdminResponse updatePromotion(Long id, PromotionAdminRequest request, MultipartFile imageFile) {
        Promotion promotion = promotionRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_FOUND));

        boolean isAuto = Boolean.TRUE.equals(request.getAutoApplied());
        String normalizedCode = validateAndNormalizeCode(request.getCode(), isAuto);
        validateBusinessRules(request);

        if (normalizedCode != null && promotionRepository.existsByCodeIgnoreCaseAndIdNot(normalizedCode, id)) {
            throw new BusinessException(ErrorCode.PROMOTION_CODE_EXISTS,
                    "Mã khuyến mãi '" + normalizedCode + "' đã tồn tại.");
        }

        String uploadedPublicId = null;
        String finalImageUrl = StringUtils.hasText(request.getImageUrl())
                ? request.getImageUrl().trim()
                : promotion.getImageUrl();

        if (imageFile != null && !imageFile.isEmpty()) {
            PosterUploadResult upload = uploadBanner(imageFile);
            finalImageUrl = upload.url();
            uploadedPublicId = upload.publicId();
        } else if (!StringUtils.hasText(finalImageUrl)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR, "Vui lòng chọn ảnh banner hoặc nhập đường dẫn ảnh.");
        }

        try {
            applyRequest(promotion, request, normalizedCode, finalImageUrl, isAuto);
            if (request.getStatus() != null) {
                promotion.setStatus(normalizeStatus(request.getStatus()));
            }
            Promotion saved = promotionRepository.save(promotion);
            long usageCount = promotionRepository.countUsageByPromotionId(id);
            return toAdminResponse(saved, LocalDateTime.now(clock), usageCount);
        } catch (RuntimeException ex) {
            if (uploadedPublicId != null) {
                posterStorageService.deletePosterQuietly(uploadedPublicId);
            }
            throw ex;
        }
    }

    /** Ngừng áp dụng (xóa mềm) khuyến mãi để bảo toàn lịch sử đơn đặt vé. */
    @Transactional
    public PromotionAdminResponse deactivatePromotion(Long id) {
        Promotion promotion = promotionRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_FOUND));
        promotion.setStatus(STATUS_INACTIVE);
        Promotion saved = promotionRepository.save(promotion);
        long usageCount = promotionRepository.countUsageByPromotionId(id);
        return toAdminResponse(saved, LocalDateTime.now(clock), usageCount);
    }

    /** Kích hoạt lại chương trình khuyến mãi đã ngừng áp dụng. */
    @Transactional
    public PromotionAdminResponse restorePromotion(Long id) {
        Promotion promotion = promotionRepository.findAdminById(id)
                .orElseThrow(() -> new BusinessException(ErrorCode.PROMOTION_NOT_FOUND));
        promotion.setStatus(STATUS_ACTIVE);
        Promotion saved = promotionRepository.save(promotion);
        long usageCount = promotionRepository.countUsageByPromotionId(id);
        return toAdminResponse(saved, LocalDateTime.now(clock), usageCount);
    }

    private void applyRequest(
            Promotion promotion,
            PromotionAdminRequest request,
            String normalizedCode,
            String imageUrl,
            boolean isAuto) {
        promotion.setCode(normalizedCode);
        promotion.setTitle(request.getTitle().trim());
        promotion.setContent(request.getContent().trim());
        promotion.setImageUrl(imageUrl);
        promotion.setDiscountType(request.getDiscountType());
        promotion.setDiscountValue(request.getDiscountValue());
        promotion.setStartTime(request.getStartTime());
        promotion.setEndTime(request.getEndTime());
        promotion.setAutoApplied(isAuto);
        promotion.setDaysOfWeek(normalizeDaysOfWeek(request.getDaysOfWeek()));
    }

    private String validateAndNormalizeCode(String rawCode, boolean isAuto) {
        if (isAuto) {
            return null;
        }
        if (!StringUtils.hasText(rawCode)) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Vui lòng nhập mã giảm giá cho khuyến mãi không tự động áp dụng.");
        }
        String normalized = rawCode.trim().toUpperCase(Locale.ROOT);
        if (!CODE_PATTERN.matcher(normalized).matches()) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Mã giảm giá chỉ gồm chữ in hoa không dấu, số, dấu gạch ngang (-) hoặc gạch dưới (_), từ 3 đến 50 ký tự.");
        }
        return normalized;
    }

    private void validateBusinessRules(PromotionAdminRequest request) {
        if (!request.getEndTime().isAfter(request.getStartTime())) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Thời gian kết thúc phải sau thời gian bắt đầu.");
        }
        if (request.getDiscountType() == DiscountType.PHAN_TRAM
                && request.getDiscountValue().longValue() > 100) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Mức giảm giá theo phần trăm không được vượt quá 100%.");
        }
        if (request.getDaysOfWeek() != null) {
            for (Integer day : request.getDaysOfWeek()) {
                if (day == null || day < 1 || day > 7) {
                    throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                            "Thứ áp dụng không hợp lệ (chỉ nhận giá trị từ 1 đến 7).");
                }
            }
        }
    }

    private Set<Integer> normalizeDaysOfWeek(List<Integer> rawDays) {
        Set<Integer> result = new HashSet<>();
        if (rawDays != null) {
            for (Integer day : rawDays) {
                if (day != null && day >= 1 && day <= 7) {
                    result.add(day);
                }
            }
        }
        return result;
    }

    private String resolveImageUrl(String rawUrl, MultipartFile imageFile, boolean required) {
        if (imageFile != null && !imageFile.isEmpty()) {
            return null; // Sẽ được gán sau khi upload Cloudinary
        }
        if (StringUtils.hasText(rawUrl)) {
            return rawUrl.trim();
        }
        if (required) {
            throw new BusinessException(ErrorCode.VALIDATION_ERROR,
                    "Vui lòng tải lên ảnh banner hoặc nhập đường dẫn hình ảnh.");
        }
        return null;
    }

    private PosterUploadResult uploadBanner(MultipartFile imageFile) {
        byte[] content = imageValidator.readAndValidate(imageFile);
        return posterStorageService.uploadMoviePoster(content, imageFile.getOriginalFilename());
    }

    private int normalizeStatus(Integer status) {
        return (status != null && status == STATUS_INACTIVE) ? STATUS_INACTIVE : STATUS_ACTIVE;
    }

    private boolean matchesKeyword(Promotion p, String normalizedKeyword) {
        if (normalizedKeyword.isEmpty()) {
            return true;
        }
        String title = p.getTitle() == null ? "" : p.getTitle().toLowerCase(Locale.ROOT);
        String code = p.getCode() == null ? "" : p.getCode().toLowerCase(Locale.ROOT);
        return title.contains(normalizedKeyword) || code.contains(normalizedKeyword);
    }

    private boolean matchesDiscountType(Promotion p, String normalizedType) {
        if ("ALL".equals(normalizedType)) {
            return true;
        }
        return p.getDiscountType() != null && p.getDiscountType().name().equalsIgnoreCase(normalizedType);
    }

    private Map<Long, Long> loadUsageMap() {
        Map<Long, Long> map = new HashMap<>();
        for (PromotionRepository.PromotionUsageCount row : promotionRepository.countUsageGroupByPromotionId()) {
            if (row.getPromotionId() != null) {
                map.put(row.getPromotionId(), row.getUsageCount() == null ? 0L : row.getUsageCount());
            }
        }
        return map;
    }

    private String computeDisplayStatus(Promotion p, LocalDateTime now) {
        if (p.getStatus() == null || p.getStatus() != STATUS_ACTIVE) {
            return DISPLAY_STOPPED;
        }
        if (now.isBefore(p.getStartTime())) {
            return DISPLAY_UPCOMING;
        }
        if (now.isAfter(p.getEndTime())) {
            return DISPLAY_ENDED;
        }
        return DISPLAY_ONGOING;
    }

    private PromotionAdminResponse toAdminResponse(Promotion p, LocalDateTime now, long usageCount) {
        return new PromotionAdminResponse(
                p.getId(),
                p.getCode(),
                p.getTitle(),
                p.getContent(),
                p.getImageUrl(),
                p.getDiscountType(),
                p.getDiscountValue().longValue(),
                p.getStartTime(),
                p.getEndTime(),
                Boolean.TRUE.equals(p.getAutoApplied()),
                p.getStatus() == null ? STATUS_ACTIVE : p.getStatus(),
                computeDisplayStatus(p, now),
                p.getDaysOfWeek().stream().sorted().toList(),
                usageCount);
    }
}
