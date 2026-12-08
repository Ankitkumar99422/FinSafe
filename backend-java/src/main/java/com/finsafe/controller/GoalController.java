package com.finsafe.controller;

import com.finsafe.entity.Goal;
import com.finsafe.entity.User;
import com.finsafe.repository.GoalRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/goals")
@Tag(name = "Goals", description = "Endpoints for managing protected savings goals")
public class GoalController {

    private final GoalRepository goalRepository;

    public GoalController(GoalRepository goalRepository) {
        this.goalRepository = goalRepository;
    }

    @GetMapping
    @Operation(summary = "List all active savings goals")
    public ResponseEntity<List<Goal>> getGoals(@AuthenticationPrincipal User user) {
        Long userId = (user != null) ? user.getId() : 1L;
        return ResponseEntity.ok(goalRepository.findByUserIdOrderByPriorityAsc(userId));
    }

    @PostMapping
    @Operation(summary = "Create a new savings goal")
    public ResponseEntity<Goal> createGoal(
            @AuthenticationPrincipal User user,
            @RequestBody Goal goal) {
        Long userId = (user != null) ? user.getId() : 1L;
        goal.setUserId(userId);
        if (goal.getSavedAmount() == null) goal.setSavedAmount(BigDecimal.ZERO);
        if (goal.getPriority() == null || goal.getPriority().isBlank()) goal.setPriority("HIGH");
        if (goal.getStatus() == null || goal.getStatus().isBlank()) {
            boolean reached = goal.getTargetAmount() != null
                    && goal.getSavedAmount().compareTo(goal.getTargetAmount()) >= 0;
            goal.setStatus(reached ? "REACHED" : "IN_PROGRESS");
        }
        return ResponseEntity.ok(goalRepository.save(goal));
    }

    @PutMapping("/{goalId}")
    @Operation(summary = "Update a savings goal or add saved progress")
    public ResponseEntity<Goal> updateGoal(
            @PathVariable Long goalId,
            @AuthenticationPrincipal User user,
            @RequestBody Goal updated) {
        Long userId = (user != null) ? user.getId() : 1L;
        Goal existing = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Goal not found"));
        if (!existing.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to update this goal");
        }

        if (updated.getGoalName() != null && !updated.getGoalName().isBlank()) {
            existing.setGoalName(updated.getGoalName().trim());
        }
        if (updated.getTargetAmount() != null && updated.getTargetAmount().compareTo(BigDecimal.ZERO) > 0) {
            existing.setTargetAmount(updated.getTargetAmount());
        }
        if (updated.getSavedAmount() != null && updated.getSavedAmount().compareTo(BigDecimal.ZERO) >= 0) {
            existing.setSavedAmount(updated.getSavedAmount());
        }
        if (updated.getTargetDate() != null) {
            existing.setTargetDate(updated.getTargetDate());
        }
        if (updated.getPriority() != null && !updated.getPriority().isBlank()) {
            existing.setPriority(updated.getPriority().trim().toUpperCase());
        }

        if (updated.getStatus() != null && !updated.getStatus().isBlank()) {
            existing.setStatus(updated.getStatus().trim().toUpperCase());
        } else {
            boolean reached = existing.getSavedAmount().compareTo(existing.getTargetAmount()) >= 0;
            existing.setStatus(reached ? "REACHED" : "IN_PROGRESS");
        }

        return ResponseEntity.ok(goalRepository.save(existing));
    }

    @DeleteMapping("/{goalId}")
    @Operation(summary = "Delete a savings goal owned by the current user")
    public ResponseEntity<Map<String, Object>> deleteGoal(
            @PathVariable Long goalId,
            @AuthenticationPrincipal User user) {
        Long userId = (user != null) ? user.getId() : 1L;
        Goal existing = goalRepository.findById(goalId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Goal not found"));
        if (!existing.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to delete this goal");
        }
        goalRepository.delete(existing);
        return ResponseEntity.ok(Map.of("deleted", true, "id", goalId));
    }
}
