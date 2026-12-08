package com.finsafe.controller;

import com.finsafe.entity.Decision;
import com.finsafe.entity.User;
import com.finsafe.repository.DecisionRepository;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@RestController
@RequestMapping("/api/decisions")
@Tag(name = "Decisions & History", description = "Endpoints for reviewing past purchase decisions and Safety Validator audits")
public class DecisionController {

    private final DecisionRepository decisionRepository;

    public DecisionController(DecisionRepository decisionRepository) {
        this.decisionRepository = decisionRepository;
    }

    @GetMapping
    @Operation(summary = "List all purchase decisions for current user")
    public ResponseEntity<List<Decision>> getDecisions(@AuthenticationPrincipal User user) {
        Long userId = (user != null) ? user.getId() : 1L;
        return ResponseEntity.ok(decisionRepository.findByUserIdOrderByCreatedAtDesc(userId));
    }

    @GetMapping("/{decisionId}")
    @Operation(summary = "Get detailed audit breakdown for a specific decision")
    public ResponseEntity<Decision> getDecisionById(
            @PathVariable Long decisionId,
            @AuthenticationPrincipal User user) {
        Long userId = (user != null) ? user.getId() : 1L;
        Decision decision = decisionRepository.findById(decisionId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Decision not found with id: " + decisionId));
        if (!decision.getUserId().equals(userId)) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Not authorized to view this decision");
        }
        return ResponseEntity.ok(decision);
    }
}
