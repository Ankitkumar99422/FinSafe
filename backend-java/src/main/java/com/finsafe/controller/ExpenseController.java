package com.finsafe.controller;

import com.finsafe.entity.Expense;
import com.finsafe.entity.User;
import com.finsafe.repository.ExpenseRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/expenses")
@Tag(name = "Expenses", description = "Endpoints for logging and reviewing personal expenses")
public class ExpenseController {

    private final ExpenseRepository expenseRepository;

    public ExpenseController(ExpenseRepository expenseRepository) {
        this.expenseRepository = expenseRepository;
    }

    @GetMapping
    @Operation(summary = "List all recorded expenses for current user")
    public ResponseEntity<List<Expense>> getExpenses(@AuthenticationPrincipal User user) {
        Long userId = (user != null) ? user.getId() : 1L;
        return ResponseEntity.ok(expenseRepository.findByUserIdOrderByExpenseDateDesc(userId));
    }

    @PostMapping
    @Operation(summary = "Log a new expense transaction")
    public ResponseEntity<Expense> createExpense(
            @AuthenticationPrincipal User user,
            @RequestBody Expense request) {
        Long userId = (user != null) ? user.getId() : 1L;
        if (request.getAmount() == null || request.getAmount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Expense amount must be positive.");
        }
        Expense expense = Expense.builder()
                .userId(userId)
                .category((request.getCategory() != null && !request.getCategory().isBlank())
                        ? request.getCategory().trim() : "Other")
                .amount(request.getAmount())
                .description(request.getDescription() != null ? request.getDescription().trim() : "")
                .expenseDate(request.getExpenseDate() != null ? request.getExpenseDate() : LocalDate.now())
                .build();
        return ResponseEntity.ok(expenseRepository.save(expense));
    }

    @DeleteMapping("/{expenseId}")
    @Operation(summary = "Delete an expense transaction owned by the current user")
    public ResponseEntity<Map<String, Object>> deleteExpense(
            @PathVariable Long expenseId,
            @AuthenticationPrincipal User user) {
        Long userId = (user != null) ? user.getId() : 1L;
        Expense expense = expenseRepository.findById(expenseId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Expense not found"));
        if (!expense.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to delete this expense");
        }
        expenseRepository.delete(expense);
        return ResponseEntity.ok(Map.of("deleted", true, "id", expenseId));
    }
}
