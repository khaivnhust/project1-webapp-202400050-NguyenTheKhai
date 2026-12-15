package com.soict.project1.api.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record TraceRequest(
        @NotBlank(message = "Vui lòng chọn ngôn ngữ lập trình")
        String language,

        @NotBlank(message = "Vui lòng nhập mã nguồn")
        @Size(max = 20480, message = "Mã nguồn vượt quá giới hạn 20KB")
        String code,

        @Size(max = 65536, message = "Dữ liệu đầu vào (stdin) vượt quá giới hạn 64KB")
        String stdin
) {
}
