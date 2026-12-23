package com.luv2code.springboot.cruddemo.rest;

import com.hankcs.hanlp.HanLP;
import com.luv2code.springboot.cruddemo.dto.PassageDto;
import com.luv2code.springboot.cruddemo.dto.PassageOnlyDto;
import com.luv2code.springboot.cruddemo.dto.PassageTitleOnlyDto;
import com.luv2code.springboot.cruddemo.dto.SegmentedWordDto;
import com.luv2code.springboot.cruddemo.dto.JapaneseSegmentedWordDto;
import com.luv2code.springboot.cruddemo.dto.CreatedPassageDto;
import com.luv2code.springboot.cruddemo.dto.KoreanSegmentedWordDto;
import com.luv2code.springboot.cruddemo.security.CurrentUser;
import com.luv2code.springboot.cruddemo.service.JapaneseSegmentationService;
import com.luv2code.springboot.cruddemo.service.KoreanSegmentationService;
import com.luv2code.springboot.cruddemo.service.PassageAccessService;
import com.luv2code.springboot.cruddemo.service.PassageService;
import com.luv2code.springboot.cruddemo.service.VocabularyProgressService;
import io.swagger.v3.oas.annotations.Operation;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.json.JsonMapper;

import java.util.List;

@RestController
@RequestMapping("/api")
public class PassageController {
    private PassageService passageService;
    private final JapaneseSegmentationService japaneseSegmentationService;
    private final KoreanSegmentationService koreanSegmentationService;
    private final VocabularyProgressService vocabularyProgressService;
    private final PassageAccessService passageAccessService;

    private JsonMapper jsonMapper;

    @Autowired
    public PassageController(PassageService thePassageService, JsonMapper theJsonMapper,
                             JapaneseSegmentationService japaneseSegmentationService,
                             KoreanSegmentationService koreanSegmentationService,
                             VocabularyProgressService vocabularyProgressService,
                             PassageAccessService passageAccessService) {
        passageService = thePassageService;
        jsonMapper = theJsonMapper;
        this.japaneseSegmentationService = japaneseSegmentationService;
        this.koreanSegmentationService = koreanSegmentationService;
        this.vocabularyProgressService = vocabularyProgressService;
        this.passageAccessService = passageAccessService;
    }

    private void requireReadable(HttpServletRequest request, long passageId, String language) {
        passageAccessService.requireReadable(
                passageId, language, CurrentUser.dbUserId(request).orElse(null));
    }

    @GetMapping("/passages")
    @Operation(description = "The shared library plus the caller's own imports in one language. "
            + "The language parameter defaults to Chinese when omitted.")
    public ResponseEntity<List<PassageTitleOnlyDto>> getAllPassage(
            @RequestParam(required = false) String language,
            HttpServletRequest request){
        List<PassageTitleOnlyDto> passages = passageAccessService.listVisible(
                language, CurrentUser.dbUserId(request).orElse(null));
        return ResponseEntity.ok(passages); // Returns HTTP 200
    }

    @GetMapping("/passage/{passageId}")
    @Operation(description = "Retrieve a Chinese or Japanese passage by ID. "
            + "The language parameter defaults to Chinese when omitted.")
    public  ResponseEntity<PassageOnlyDto> getPassageId(
            @PathVariable long passageId,
            @RequestParam(required = false) String language,
            HttpServletRequest request){
        requireReadable(request, passageId, language);
        PassageOnlyDto passage = passageService.findById(passageId, language);
        return  ResponseEntity.ok(passage);
    }

    @GetMapping("/passage/{passageId}/segmented")
    public ResponseEntity<List<String>> getSegmentedPassageId(@PathVariable int passageId,
                                                              HttpServletRequest request){
        requireReadable(request, passageId, "Chinese");
        List<String> words = passageService.getSegmentedPassageBy(passageId);
        return ResponseEntity.ok(words);
    }

    @GetMapping("/passage/{passageId}/segmented-with-pinyin")
    public ResponseEntity<List<SegmentedWordDto>> getSegmentedPassageWithPinyin(
            @PathVariable int passageId,
            @RequestParam(required = false) Long userId,
            HttpServletRequest request) {
        requireReadable(request, passageId, "Chinese");
        return ResponseEntity.ok(
                passageService.getSegmentedPassageWithPinyin(passageId, userId));
    }

    @GetMapping("/japanese-passage/{passageId}/segmented-with-furigana")
    public ResponseEntity<List<JapaneseSegmentedWordDto>> getJapanesePassageWithFurigana(
            @PathVariable long passageId,
            @RequestParam(name = "userId", required = false) Long userId,
            HttpServletRequest request) {
        requireReadable(request, passageId, "Japanese");
        List<JapaneseSegmentedWordDto> words = japaneseSegmentationService.segmentPassage(passageId);
        if (userId == null) return ResponseEntity.ok(words);
        var statuses = vocabularyProgressService.getStatusLevels(userId,
                words.stream().map(JapaneseSegmentedWordDto::word).toList(), "Japanese");
        return ResponseEntity.ok(words.stream()
                .map(word -> new JapaneseSegmentedWordDto(word.word(), word.furigana(), statuses.get(word.word())))
                .toList());
    }

    @GetMapping("/korean-passage/{passageId}/segmented-with-romanization")
    public ResponseEntity<List<KoreanSegmentedWordDto>> getKoreanPassageWithRomanization(
            @PathVariable long passageId,
            @RequestParam(name = "userId", required = false) Long userId,
            HttpServletRequest request) {
        requireReadable(request, passageId, "Korean");
        List<KoreanSegmentedWordDto> words = koreanSegmentationService.segmentPassage(passageId);
        if (userId == null) return ResponseEntity.ok(words);
        var statuses = vocabularyProgressService.getStatusLevels(userId,
                words.stream().map(KoreanSegmentedWordDto::lemma)
                        .filter(java.util.Objects::nonNull).distinct().toList(), "Korean");
        return ResponseEntity.ok(words.stream()
                .map(word -> word.lemma() == null ? word : new KoreanSegmentedWordDto(
                        word.word(), word.romanization(), word.lemma(), statuses.get(word.lemma())))
                .toList());
    }

    @PostMapping("/passage")
    @Operation(description = "Save a pasted passage in Chinese, Japanese or Korean "
            + "(the language field; Chinese when omitted), linked to the caller.")
    public ResponseEntity<CreatedPassageDto> addPassage(@RequestBody PassageDto thePassage,
                                              HttpServletRequest request) {
        // Imports belong to the caller, whatever the body says.
        thePassage.setUserId(CurrentUser.requireDbUserId(request));
        CreatedPassageDto dbPassage = passageService.create(thePassage);

        return new ResponseEntity<>(dbPassage, HttpStatus.CREATED);
    }
}
