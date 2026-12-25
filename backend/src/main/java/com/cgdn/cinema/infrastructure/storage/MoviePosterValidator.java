package com.cgdn.cinema.infrastructure.storage;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Kiểm tra tệp ảnh poster phim theo magic bytes, giới hạn 5 MB và chỉ cho phép JPG/PNG/WEBP.
 */
@Component
public class MoviePosterValidator {

    public static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;

    private static final byte[] PNG_SIGNATURE = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
    };
    private static final byte[] RIFF_BYTES = "RIFF".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] WEBP_BYTES = "WEBP".getBytes(StandardCharsets.US_ASCII);

    public byte[] readAndValidate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Vui lòng chọn ảnh poster (JPG, PNG hoặc WEBP, tối đa 5 MB).");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Ảnh poster không được vượt quá 5 MB.");
        }

        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException ex) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Không thể đọc tệp ảnh poster tải lên.");
        }

        if (content.length == 0) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Tệp ảnh poster rỗng.");
        }
        if (content.length > MAX_FILE_SIZE_BYTES) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Ảnh poster không được vượt quá 5 MB.");
        }
        if (!isSupportedImage(content)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "poster",
                    "Chỉ chấp nhận ảnh poster định dạng JPG, PNG hoặc WEBP hợp lệ.");
        }
        return content;
    }

    private boolean isSupportedImage(byte[] content) {
        return isJpeg(content) || isPng(content) || isWebp(content);
    }

    private boolean isJpeg(byte[] content) {
        return content.length >= 3
                && (content[0] & 0xFF) == 0xFF
                && (content[1] & 0xFF) == 0xD8
                && (content[2] & 0xFF) == 0xFF;
    }

    private boolean isPng(byte[] content) {
        return content.length >= PNG_SIGNATURE.length
                && Arrays.equals(content, 0, PNG_SIGNATURE.length, PNG_SIGNATURE, 0, PNG_SIGNATURE.length);
    }

    private boolean isWebp(byte[] content) {
        return content.length >= 12
                && Arrays.equals(content, 0, 4, RIFF_BYTES, 0, 4)
                && Arrays.equals(content, 8, 12, WEBP_BYTES, 0, 4);
    }
}
