package com.cgdn.cinema.modules.user.dto.request;

import com.fasterxml.jackson.annotation.JsonAnySetter;
import com.fasterxml.jackson.annotation.JsonIgnore;
import com.fasterxml.jackson.annotation.JsonProperty;
import com.fasterxml.jackson.annotation.JsonSetter;
import com.fasterxml.jackson.annotation.Nulls;

import java.time.LocalDate;
import java.util.Collections;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.Set;

/**
 * Dữ liệu chỉnh sửa nhân viên cho PATCH /api/v1/admin/employees/{id}.
 * Từ chối mọi trường không được phép sửa như username, role, password hoặc avatarUrl tự do.
 */
public class UpdateEmployeeRequest {

    private String fullName;
    private String email;
    private String phoneNumber;
    private LocalDate dateOfBirth;
    private String gender;
    private String citizenId;
    private String address;
    private Long cinemaId;

    @JsonIgnore
    private final Set<String> presentFields = new HashSet<>();

    @JsonIgnore
    private final Map<String, Object> unknownFields = new LinkedHashMap<>();

    public String getFullName() {
        return fullName;
    }

    @JsonProperty("fullName")
    @JsonSetter(nulls = Nulls.SET)
    public void setFullName(String fullName) {
        this.fullName = fullName;
        this.presentFields.add("fullName");
    }

    public String getEmail() {
        return email;
    }

    @JsonProperty("email")
    @JsonSetter(nulls = Nulls.SET)
    public void setEmail(String email) {
        this.email = email;
        this.presentFields.add("email");
    }

    public String getPhoneNumber() {
        return phoneNumber;
    }

    @JsonProperty("phoneNumber")
    @JsonSetter(nulls = Nulls.SET)
    public void setPhoneNumber(String phoneNumber) {
        this.phoneNumber = phoneNumber;
        this.presentFields.add("phoneNumber");
    }

    public LocalDate getDateOfBirth() {
        return dateOfBirth;
    }

    @JsonProperty("dateOfBirth")
    @JsonSetter(nulls = Nulls.SET)
    public void setDateOfBirth(LocalDate dateOfBirth) {
        this.dateOfBirth = dateOfBirth;
        this.presentFields.add("dateOfBirth");
    }

    public String getGender() {
        return gender;
    }

    @JsonProperty("gender")
    @JsonSetter(nulls = Nulls.SET)
    public void setGender(String gender) {
        this.gender = gender;
        this.presentFields.add("gender");
    }

    public String getCitizenId() {
        return citizenId;
    }

    @JsonProperty("citizenId")
    @JsonSetter(nulls = Nulls.SET)
    public void setCitizenId(String citizenId) {
        this.citizenId = citizenId;
        this.presentFields.add("citizenId");
    }

    public String getAddress() {
        return address;
    }

    @JsonProperty("address")
    @JsonSetter(nulls = Nulls.SET)
    public void setAddress(String address) {
        this.address = address;
        this.presentFields.add("address");
    }

    public Long getCinemaId() {
        return cinemaId;
    }

    @JsonProperty("cinemaId")
    @JsonSetter(nulls = Nulls.SET)
    public void setCinemaId(Long cinemaId) {
        this.cinemaId = cinemaId;
        this.presentFields.add("cinemaId");
    }

    @JsonAnySetter
    public void handleUnknown(String name, Object value) {
        unknownFields.put(name, value);
    }

    public boolean isFullNamePresent() {
        return presentFields.contains("fullName");
    }

    public boolean isEmailPresent() {
        return presentFields.contains("email");
    }

    public boolean isPhoneNumberPresent() {
        return presentFields.contains("phoneNumber");
    }

    public boolean isDateOfBirthPresent() {
        return presentFields.contains("dateOfBirth");
    }

    public boolean isGenderPresent() {
        return presentFields.contains("gender");
    }

    public boolean isCitizenIdPresent() {
        return presentFields.contains("citizenId");
    }

    public boolean isAddressPresent() {
        return presentFields.contains("address");
    }

    public boolean isCinemaIdPresent() {
        return presentFields.contains("cinemaId");
    }

    public Map<String, Object> getUnknownFields() {
        return Collections.unmodifiableMap(unknownFields);
    }

    public boolean hasUnknownFields() {
        return !unknownFields.isEmpty();
    }
}
