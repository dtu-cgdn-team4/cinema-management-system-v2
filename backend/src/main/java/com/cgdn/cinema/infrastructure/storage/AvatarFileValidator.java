package com.cgdn.cinema.infrastructure.storage;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.springframework.stereotype.Component;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

/**
 * Kiểm tra tệp ảnh đại diện theo nội dung (magic bytes), giới hạn 5 MB và chỉ cho phép JPG/PNG/WEBP.
 */
@Component
public class AvatarFileValidator {

    public static final long MAX_FILE_SIZE_BYTES = 5L * 1024L * 1024L;

    private static final byte[] PNG_SIGNATURE = new byte[]{
            (byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A
    };
    private static final byte[] RIFF_BYTES = "RIFF".getBytes(StandardCharsets.US_ASCII);
    private static final byte[] WEBP_BYTES = "WEBP".getBytes(StandardCharsets.US_ASCII);

    /**
     * Đọc và xác thực tệp ảnh tải lên; trả về mảng byte nếu hợp lệ.
     */
    public byte[] readAndValidate(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Vui lòng chọn ảnh đại diện (JPG, PNG hoặc WEBP, tối đa 5 MB).");
        }
        if (file.getSize() > MAX_FILE_SIZE_BYTES) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Ảnh đại diện không được vượt quá 5 MB.");
        }

        byte[] content;
        try {
            content = file.getBytes();
        } catch (IOException ex) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Không thể đọc tệp ảnh đại diện tải lên.");
        }

        // Kiểm tra lại kích thước byte thực tế phòng trường hợp MultipartFile báo sai getSize().
        if (content.length == 0) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Tệp ảnh đại diện rỗng.");
        }
        if (content.length > MAX_FILE_SIZE_BYTES) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Ảnh đại diện không được vượt quá 5 MB.");
        }
        // Xác thực theo magic bytes thay vì tin vào đuôi file hoặc Content-Type client gửi lên.
        if (!isSupportedImage(content)) {
            throw new BusinessException(
                    ErrorCode.VALIDATION_ERROR,
                    "avatar",
                    "Chỉ chấp nhận ảnh định dạng JPG, PNG hoặc WEBP hợp lệ.");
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
