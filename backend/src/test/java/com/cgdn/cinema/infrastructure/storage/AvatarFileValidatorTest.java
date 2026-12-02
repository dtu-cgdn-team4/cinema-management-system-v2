package com.cgdn.cinema.infrastructure.storage;

import com.cgdn.cinema.exception.BusinessException;
import com.cgdn.cinema.exception.ErrorCode;
import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockMultipartFile;

import java.nio.charset.StandardCharsets;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class AvatarFileValidatorTest {

    private final AvatarFileValidator validator = new AvatarFileValidator();

    @Test
    void acceptsValidJpegPngAndWebpMagicBytes() {
        byte[] jpeg = new byte[]{(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0x00, 0x10};
        byte[] png = new byte[]{(byte) 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00};
        byte[] webp = "RIFF\u0024\u0000\u0000\u0000WEBPVP8 ".getBytes(StandardCharsets.US_ASCII);

        assertThat(validator.readAndValidate(new MockMultipartFile("avatar", "a.jpg", "image/jpeg", jpeg)))
                .isEqualTo(jpeg);
        assertThat(validator.readAndValidate(new MockMultipartFile("avatar", "a.png", "image/png", png)))
                .isEqualTo(png);
        assertThat(validator.readAndValidate(new MockMultipartFile("avatar", "a.webp", "image/webp", webp)))
                .isEqualTo(webp);
    }

    @Test
    void rejectsSpoofedImageExtensionOrWrongContent() {
        byte[] fakeBytes = "<html>not-an-image</html>".getBytes(StandardCharsets.UTF_8);
        MockMultipartFile spoofed = new MockMultipartFile("avatar", "evil.jpg", "image/jpeg", fakeBytes);

        assertThatThrownBy(() -> validator.readAndValidate(spoofed))
                .isInstanceOf(BusinessException.class)
                .satisfies(ex -> {
                    BusinessException biz = (BusinessException) ex;
                    assertThat(biz.getErrorCode()).isEqualTo(ErrorCode.VALIDATION_ERROR);
                    assertThat(biz.field()).isEqualTo("avatar");
                });
    }

    @Test
    void rejectsNullEmptyAndOversizedFiles() {
        assertThatThrownBy(() -> validator.readAndValidate(null))
                .isInstanceOf(BusinessException.class)
                .extracting("field").isEqualTo("avatar");

        MockMultipartFile empty = new MockMultipartFile("avatar", "empty.png", "image/png", new byte[0]);
        assertThatThrownBy(() -> validator.readAndValidate(empty))
                .isInstanceOf(BusinessException.class)
                .extracting("field").isEqualTo("avatar");

        byte[] oversized = new byte[(int) AvatarFileValidator.MAX_FILE_SIZE_BYTES + 1];
        oversized[0] = (byte) 0xFF;
        oversized[1] = (byte) 0xD8;
        oversized[2] = (byte) 0xFF;
        MockMultipartFile tooBig = new MockMultipartFile("avatar", "big.jpg", "image/jpeg", oversized);

        assertThatThrownBy(() -> validator.readAndValidate(tooBig))
                .isInstanceOf(BusinessException.class)
                .extracting("field").isEqualTo("avatar");
    }
}
