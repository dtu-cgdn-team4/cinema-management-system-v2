package com.cgdn.cinema.modules.payment.repository;

import java.util.Optional;
import com.cgdn.cinema.common.enums.PaymentMethod;
import com.cgdn.cinema.modules.payment.entity.Payment;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface PaymentRepository extends JpaRepository<Payment, Long> {

    /** Khóa giao dịch: IPN và Return URL của VNPAY, hay hai lần gọi capture, không xử lý chồng nhau. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<Payment> findByMethodAndTransactionCode(PaymentMethod method, String transactionCode);
}
