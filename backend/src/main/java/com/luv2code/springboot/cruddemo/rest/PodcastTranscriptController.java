package com.luv2code.springboot.cruddemo.rest;

import com.luv2code.springboot.cruddemo.dto.PodcastTranscriptDto;
import com.luv2code.springboot.cruddemo.dto.TextSegmentationRequest;
import com.luv2code.springboot.cruddemo.service.PodcastTranscriptionService;
import com.luv2code.springboot.cruddemo.service.TextSegmentationService;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RequestPart;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

@RestController
@RequestMapping("/api/podcasts")
public class PodcastTranscriptController {
    private final PodcastTranscriptionService transcriptionService;
    private final TextSegmentationService textSegmentationService;

    public PodcastTranscriptController(PodcastTranscriptionService transcriptionService,
                                       TextSegmentationService textSegmentationService) {
        this.transcriptionService = transcriptionService;
        this.textSegmentationService = textSegmentationService;
    }

    @PostMapping(
            value = "/transcript",
            consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public PodcastTranscriptDto transcribe(
            @RequestParam String episodeId,
            @RequestPart("audio") MultipartFile audio) {
        return transcriptionService.transcribe(episodeId, audio);
    }

    /** Splits each transcript line into words; the words of a line join back to the line. */
    @PostMapping(
            value = "/transcript/segments",
            consumes = MediaType.APPLICATION_JSON_VALUE)
    public List<List<String>> segmentTranscript(@RequestBody TextSegmentationRequest request) {
        return textSegmentationService.segment(request.texts(), request.language());
    }
}
