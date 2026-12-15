import React from 'react';
import { Alert, AlertTitle, Box, Button, Stack } from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';

const ERROR_TITLES = {
  compile: 'Lỗi biên dịch',
  runtime: 'Lỗi thực thi',
  timeout: 'Quá thời gian chạy',
  validation: 'Dữ liệu không hợp lệ',
};

export default function ErrorBanner({ error, truncated, totalSteps = 0, locked = false, onEditCode }) {
  if (!error && !truncated) return null;

  return (
    <Stack spacing={1}>
      {error && (
        <Alert
          severity="error"
          action={
            locked && onEditCode ? (
              <Button
                color="inherit"
                size="small"
                startIcon={<EditIcon fontSize="small" />}
                onClick={onEditCode}
                sx={{ whiteSpace: 'nowrap' }}
              >
                Sửa mã
              </Button>
            ) : null
          }
        >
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
          Chương trình vượt quá giới hạn theo dõi ({totalSteps > 0 ? `${totalSteps} bước đã ghi lại, ` : ''}tối đa 5.000 bước hoặc giới hạn bộ nhớ/đầu ra). Kết quả đã được cắt bớt để tránh treo trình duyệt.
        </Alert>
      )}
    </Stack>
  );
}
