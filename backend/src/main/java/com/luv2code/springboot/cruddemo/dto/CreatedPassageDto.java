package com.luv2code.springboot.cruddemo.dto;

/** A passage just saved by "Add your own text", in any language. */
public record CreatedPassageDto(long id, String title, String passage, String imageUrl, String language) {
}
