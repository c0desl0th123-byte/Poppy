package com.luv2code.springboot.cruddemo.rest;

import com.luv2code.springboot.cruddemo.dto.ActivitySummaryDto;
import com.luv2code.springboot.cruddemo.dto.ListeningTimeRequest;
import com.luv2code.springboot.cruddemo.service.ActivityService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import java.time.LocalDate;
import java.util.Map;

@RestController
@RequestMapping("/api/users/{userId}")
public class ActivityController {

    private final ActivityService activityService;

    public ActivityController(ActivityService activityService) {
        this.activityService = activityService;
    }

    @PostMapping("/listening")
    public Map<String, Object> recordListening(@PathVariable int userId,
                                               @RequestBody ListeningTimeRequest request) {
        if (request.seconds() == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Seconds are required.");
        }
        int total = activityService.recordListening(userId, request.day(), request.seconds());
        return Map.of("listeningSecondsToday", total);
    }

    @GetMapping("/activity-summary")
    public ActivitySummaryDto summary(
            @PathVariable int userId,
            @RequestParam(name = "today", required = false)
            @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate today) {
        return activityService.summary(userId, today);
    }
}
