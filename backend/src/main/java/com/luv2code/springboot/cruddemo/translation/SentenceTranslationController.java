package com.luv2code.springboot.cruddemo.translation;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/users/{userId}")
public class SentenceTranslationController {

    /** {@code language} is the passage language; it defaults to the user's target language. */
    public record TranslationRequest(String text, String language) {
    }

    private final SentenceTranslationService translationService;

    public SentenceTranslationController(SentenceTranslationService translationService) {
        this.translationService = translationService;
    }

    @PostMapping("/translations")
    public SentenceTranslationService.Result translate(@PathVariable int userId,
                                                       @RequestBody TranslationRequest request) {
        return translationService.translate(userId, request.text(), request.language());
    }
}
