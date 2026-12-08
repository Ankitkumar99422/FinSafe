package com.finsafe.service;

import com.finsafe.config.JwtTokenProvider;
import com.finsafe.dto.AuthDtos.*;
import com.finsafe.entity.Account;
import com.finsafe.entity.User;
import com.finsafe.repository.AccountRepository;
import com.finsafe.repository.UserRepository;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;

@Service
public class UserService {

    private final UserRepository userRepository;
    private final AccountRepository accountRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider tokenProvider;

    public UserService(UserRepository userRepository,
                       AccountRepository accountRepository,
                       PasswordEncoder passwordEncoder,
                       JwtTokenProvider tokenProvider) {
        this.userRepository = userRepository;
        this.accountRepository = accountRepository;
        this.passwordEncoder = passwordEncoder;
        this.tokenProvider = tokenProvider;
    }

    @Transactional
    public AuthResponse register(RegisterRequest req) {
        if (userRepository.existsByEmail(req.getEmail())) {
            throw new IllegalArgumentException("User with email already exists");
        }

        User user = User.builder()
                .email(req.getEmail())
                .passwordHash(passwordEncoder.encode(req.getPassword()))
                .fullName(req.getFullName())
                .age(req.getAge())
                .occupation(req.getOccupation())
                .employmentStatus(req.getEmploymentStatus())
                .build();

        user = userRepository.save(user);

        // Create default account
        Account account = Account.builder()
                .userId(user.getId())
                .accountName("Primary Savings")
                .currentBalance(BigDecimal.ZERO)
                .currency("INR")
                .build();
        accountRepository.save(account);

        String token = tokenProvider.generateToken(user.getEmail(), user.getId());
        return AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .build();
    }

    public AuthResponse login(LoginRequest req) {
        User user = userRepository.findByEmail(req.getEmail())
                .orElseThrow(() -> new IllegalArgumentException("Invalid email or password"));

        if (!passwordEncoder.matches(req.getPassword(), user.getPasswordHash())) {
            throw new IllegalArgumentException("Invalid email or password");
        }

        String token = tokenProvider.generateToken(user.getEmail(), user.getId());
        return AuthResponse.builder()
                .token(token)
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .build();
    }

    @Transactional
    public AuthResponse updateAccountSettings(Long userId, AccountSettingsRequest req) {
        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "User not found"));

        if (req.getFullName() != null && !req.getFullName().isBlank()) {
            user.setFullName(req.getFullName().trim());
        }

        if (req.getEmail() != null && !req.getEmail().isBlank()) {
            String normalizedEmail = req.getEmail().trim().toLowerCase();
            if (!normalizedEmail.contains("@")) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please enter a valid email address.");
            }
            if (!normalizedEmail.equalsIgnoreCase(user.getEmail())) {
                if (userRepository.existsByEmail(normalizedEmail)) {
                    throw new ResponseStatusException(HttpStatus.CONFLICT, "That email is already registered to another account.");
                }
                user.setEmail(normalizedEmail);
            }
        }

        if (req.getNewPassword() != null && !req.getNewPassword().isBlank()) {
            if (req.getCurrentPassword() == null || !passwordEncoder.matches(req.getCurrentPassword(), user.getPasswordHash())) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Current password is incorrect.");
            }
            if (req.getNewPassword().trim().length() < 6) {
                throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "New password must be at least 6 characters.");
            }
            user.setPasswordHash(passwordEncoder.encode(req.getNewPassword().trim()));
        }

        user = userRepository.save(user);
        String refreshedToken = tokenProvider.generateToken(user.getEmail(), user.getId());
        return AuthResponse.builder()
                .token(refreshedToken)
                .userId(user.getId())
                .email(user.getEmail())
                .fullName(user.getFullName())
                .build();
    }
}
