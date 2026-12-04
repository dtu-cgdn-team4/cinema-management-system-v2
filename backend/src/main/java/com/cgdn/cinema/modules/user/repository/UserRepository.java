package com.cgdn.cinema.modules.user.repository;

import com.cgdn.cinema.modules.user.entity.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/**
 * Spring Data JPA repository thao tác với bảng nguoi_dung.
 */
public interface UserRepository extends JpaRepository<User, Long>, JpaSpecificationExecutor<User> {

    Optional<User> findByUsername(String username);

    Optional<User> findByUsernameOrEmail(String username, String email);

    Optional<User> findByEmailIgnoreCase(String email);

    Optional<User> findByPhoneNumber(String phoneNumber);

    Optional<User> findByGoogleId(String googleId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findByIdForUpdate(@Param("id") Long id);

    /** Cộng thẳng trong SQL để hai đơn cùng lúc không ghi đè điểm của nhau. */
    @Modifying
    @Query("update User u set u.loyaltyPoints = u.loyaltyPoints + :points where u.id = :id")
    int addLoyaltyPoints(@Param("id") Long id, @Param("points") int points);

    boolean existsByUsername(String username);

    boolean existsByEmail(String email);

    /** Kiểm tra email đã thuộc tài khoản khác; loại ID hiện tại để gửi lại email cũ vẫn hợp lệ. */
    boolean existsByEmailAndIdNot(String email, Long id);

    boolean existsByPhoneNumber(String phoneNumber);

    /** Kiểm tra số điện thoại đã thuộc tài khoản khác; không coi giá trị của chính mình là trùng. */
    boolean existsByPhoneNumberAndIdNot(String phoneNumber, Long id);

    boolean existsByCitizenId(String citizenId);

    /** Kiểm tra CCCD đã thuộc tài khoản khác; loại ID hiện tại khi cập nhật hoặc nâng cấp. */
    boolean existsByCitizenIdAndIdNot(String citizenId, Long id);
}
