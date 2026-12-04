package com.cgdn.cinema.infrastructure.export;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.util.Map;
import com.google.zxing.BarcodeFormat;
import com.google.zxing.EncodeHintType;
import com.google.zxing.WriterException;
import com.google.zxing.client.j2se.MatrixToImageWriter;
import com.google.zxing.qrcode.QRCodeWriter;
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel;

/** Ảnh QR PNG cho vé in và email vé. */
public final class QrCodes {

    private QrCodes() {
    }

    public static byte[] png(String content, int sizePx) {
        Map<EncodeHintType, Object> hints = Map.of(
                EncodeHintType.CHARACTER_SET, "UTF-8",
                EncodeHintType.ERROR_CORRECTION, ErrorCorrectionLevel.M,
                EncodeHintType.MARGIN, 1);
        try (ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            MatrixToImageWriter.writeToStream(
                    new QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx, hints), "PNG", out);
            return out.toByteArray();
        } catch (WriterException ex) {
            throw new IllegalArgumentException("Không tạo được QR cho nội dung này", ex);
        } catch (IOException ex) {
            throw new UncheckedIOException(ex);
        }
    }
}
