package com.cgdn.cinema.infrastructure.storage;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import com.cloudinary.Cloudinary;
import com.cloudinary.utils.ObjectUtils;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.io.IOException;
import java.util.Map;

/**
 * Triển khai lưu trữ ảnh poster phim qua Cloudinary (thư mục cinema/movies/posters).
 */
@Service
public class CloudinaryPosterStorageService implements PosterStorageService {

    private static final Logger log = LoggerFactory.getLogger(CloudinaryPosterStorageService.class);
    private static final String MOVIE_POSTER_FOLDER = "cinema/movies/posters";

    private final ObjectProvider<Cloudinary> cloudinaryProvider;
    private final String cloudName;
    private final String apiKey;
    private final String apiSecret;

    public CloudinaryPosterStorageService(
            ObjectProvider<Cloudinary> cloudinaryProvider,
            @Value("${cloudinary.cloud-name:}") String cloudName,
            @Value("${cloudinary.api-key:}") String apiKey,
            @Value("${cloudinary.api-secret:}") String apiSecret) {
        this.cloudinaryProvider = cloudinaryProvider;
        this.cloudName = cloudName;
        this.apiKey = apiKey;
        this.apiSecret = apiSecret;
    }

    @Override
    public PosterUploadResult uploadMoviePoster(byte[] content, String originalFilename) {
        Cloudinary cloudinary = requireConfiguredCloudinary();
        try {
            Map<?, ?> result = cloudinary.uploader().upload(
                    content,
                    ObjectUtils.asMap(
                            "folder", MOVIE_POSTER_FOLDER,
                            "resource_type", "image"
                    )
            );
            String secureUrl = asString(result.get("secure_url"));
            String url = StringUtils.hasText(secureUrl) ? secureUrl : asString(result.get("url"));
            String publicId = asString(result.get("public_id"));
            if (!StringUtils.hasText(url) || !StringUtils.hasText(publicId)) {
                throw new BusinessException(ErrorCode.IMAGE_UPLOAD_FAILED, "Tải ảnh poster lên hệ thống thất bại.");
            }
            return new PosterUploadResult(url, publicId);
        } catch (BusinessException ex) {
            throw ex;
        } catch (IOException | RuntimeException ex) {
            log.error("Failed to upload movie poster to Cloudinary: {}", ex.getMessage());
            throw new BusinessException(ErrorCode.IMAGE_UPLOAD_FAILED, "Tải ảnh poster lên hệ thống thất bại, vui lòng thử lại.");
        }
    }

    @Override
    public void deletePosterQuietly(String publicId) {
        if (!StringUtils.hasText(publicId)) {
            return;
        }
        Cloudinary cloudinary = getConfiguredCloudinaryOrNull();
        if (cloudinary == null) {
            return;
        }
        try {
            cloudinary.uploader().destroy(publicId, ObjectUtils.asMap("resource_type", "image"));
        } catch (IOException | RuntimeException ex) {
            log.warn("Failed to clean up Cloudinary poster publicId={}: {}", publicId, ex.getMessage());
        }
    }

    private Cloudinary requireConfiguredCloudinary() {
        Cloudinary cloudinary = getConfiguredCloudinaryOrNull();
        if (cloudinary == null) {
            throw new BusinessException(
                    ErrorCode.IMAGE_UPLOAD_FAILED,
                    "Dịch vụ lưu trữ ảnh poster (Cloudinary) chưa được cấu hình trên hệ thống.");
        }
        return cloudinary;
    }

    private Cloudinary getConfiguredCloudinaryOrNull() {
        Cloudinary cloudinary = cloudinaryProvider.getIfAvailable();
        return (cloudinary != null && isCredentialsConfigured()) ? cloudinary : null;
    }

    private boolean isCredentialsConfigured() {
        return StringUtils.hasText(cloudName)
                && StringUtils.hasText(apiKey)
                && StringUtils.hasText(apiSecret);
    }

    private String asString(Object value) {
        return value == null ? null : String.valueOf(value);
    }
}
