package com.luv2code.springboot.cruddemo.dto;

import java.util.List;

public record TextSegmentationRequest(String language, List<String> texts) {
}
