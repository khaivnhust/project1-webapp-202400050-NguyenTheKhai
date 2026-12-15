import React from 'react';
import { Alert, AlertTitle, Box, Stack } from '@mui/material';

const ERROR_TITLES = {
  compile: 'Lỗi biên dịch',
  runtime: 'Lỗi thực thi',
  timeout: 'Quá thời gian chạy',
  validation: 'Dữ liệu không hợp lệ',
};

export default function ErrorBanner({ error, truncated }) {
  if (!error && !truncated) return null;

  return (
    <Stack spacing={1}>
      {error && (
        <Alert severity="error">
          <AlertTitle sx={{ fontWeight: 700 }}>
            {ERROR_TITLES[error.type] || 'Lỗi'}
            {error.line ? ` (dòng ${error.line})` : ''}
          </AlertTitle>
          <Box
            component="pre"
            sx={{
              m: 0,
              fontFamily: 'monospace',
              fontSize: '0.82rem',
              whiteSpace: 'pre-wrap',
              wordBreak: 'break-word',
            }}
          >
            {error.message}
          </Box>
        </Alert>
      )}
      {truncated && (
        <Alert severity="warning">
          Chương trình vượt quá giới hạn theo dõi (tối đa 5.000 bước hoặc giới hạn đầu ra); kết quả đã được cắt bớt để đảm bảo an toàn.
        </Alert>
      )}
    </Stack>
  );
}
